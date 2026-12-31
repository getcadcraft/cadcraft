/* SPDX-License-Identifier: Apache-2.0 */
/**
 * geomclean-ui.js — MW.25 CLEANUP: the review window. Not modal: the command line, zoom and pan keep working while it is open.
 *
 *   installGeomCleanUi({ root, doc, host, view, engine, el, t, print, focusCommandLine }) → sets host.geomClean()
 *
 * Scan looks through the drawing (geomclean.js scanGeometry) and changes nothing: no undo step, the drawing is not marked
 * changed. The list is grouped by kind; a click zooms to the finding and shows the repair as a preview on the view's overlay
 * (view.extraOverlay: never saved, never plotted, never in Undo). Fix ticked / Fix all / one repair is one undo step; the list is
 * scanned again after a repair. The markers go when the window closes.
 */
import { scanGeometry, planGeomClean, applyGeomClean, defaultTolerances, KINDS, MAX_ANGLE } from './geomclean.js';
import { typedNumber } from './decimalcomma.js';

const fmtN = (n) => String(Number(Number(n).toPrecision(5)));

export function installGeomCleanUi({ root, doc, host, view, engine, el, t, print, focusCommandLine }) {
  let open = null;
  let shared = null;                    // { findings, sel, choice } the overlay draws; null = nothing to draw
  let hooked = false;
  const hook = () => {
    if (hooked) return;
    hooked = true;
    const prev = view.extraOverlay;
    view.extraOverlay = (ctx, v) => {
      if (prev) prev(ctx, v);
      if (!shared) return;
      ctx.save();
      shared.findings.forEach((f, i) => {
        if (f.hidden) return;
        const p = v.toScreen(f.at.x, f.at.y), sel = i === shared.sel;
        ctx.lineWidth = sel ? 3 : 2; ctx.strokeStyle = sel ? '#d6336c' : f.locked ? '#868e96' : '#f08c00'; ctx.setLineDash([]);
        ctx.beginPath(); ctx.arc(p.x, p.y, sel ? 12 : 9, 0, Math.PI * 2); ctx.stroke();
      });
      const f = shared.findings[shared.sel];
      if (f && !f.locked && shared.preview) {
        ctx.strokeStyle = '#2f9e44'; ctx.lineWidth = 3; ctx.setLineDash([6, 4]);
        for (const u of shared.preview.updates) { ctx.beginPath(); try { v.traceEntity(ctx, u.entity); } catch { /* not drawable */ } ctx.stroke(); }
        ctx.setLineDash([]); ctx.fillStyle = '#2f9e44';
        for (const q of shared.preview.points) { const s = v.toScreen(q.x, q.y); ctx.beginPath(); ctx.moveTo(s.x, s.y - 5); ctx.lineTo(s.x + 5, s.y); ctx.lineTo(s.x, s.y + 5); ctx.lineTo(s.x - 5, s.y); ctx.closePath(); ctx.fill(); }
      }
      ctx.restore();
    };
  };

  host.geomClean = () => {
    if (open) { open.focus(); return; }
    hook();
    const S = (engine.geomClean ??= { gap: null, angle: null, kinds: new Set(KINDS) });
    let scan = null, findings = [], sel = -1, ticked = new Set(), scanVersion = -1;
    const picks = new Map();            // finding → choice
    const note = el('p', { className: 'cc-note', role: 'status', 'aria-live': 'polite', dataset: { gcNote: '' } });
    const say = (s) => { note.textContent = s; if (s) print(s); };
    const d0 = defaultTolerances(doc);
    const gapIn = el('input', { type: 'text', inputMode: 'decimal', className: 'cc-input', autocomplete: 'off', value: S.gap != null ? fmtN(S.gap) : '', placeholder: t('geomclean.placeholder', { v: fmtN(d0.gap) }), 'aria-label': t('geomclean.gap.label'), dataset: { gcGap: '' } });
    const angIn = el('input', { type: 'text', inputMode: 'decimal', className: 'cc-input', autocomplete: 'off', value: S.angle != null ? fmtN(S.angle) : '', placeholder: t('geomclean.placeholder', { v: fmtN(d0.angle) }), 'aria-label': t('geomclean.angle.label'), dataset: { gcAngle: '' } });
    const list = el('div', { className: 'cc-gc-list', role: 'listbox', tabIndex: 0, 'aria-label': t('geomclean.title'), dataset: { gcList: '' } });
    const bScan = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { gcScan: '' } }, t('geomclean.scan'));
    const bTicked = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { gcFixTicked: '' } }, t('geomclean.fix.ticked'));
    const bAll = el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { gcFixAll: '' } }, t('geomclean.fix.all'));
    const bSkip = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { gcSkip: '' } }, t('geomclean.skip'));
    const bClose = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { gcClose: '' } }, t('geomclean.close'));

    const parse = (inp, max) => {
      const s = inp.value.trim();
      if (!s) return { v: null };
      const v = typedNumber(s);
      return Number.isFinite(v) && v > 0 && (max == null || v <= max) ? { v } : { bad: true };
    };
    const choiceLabel = (f, c) => t(f.kind === 'level' || f.kind === 'plumb' ? { mid: 'geomclean.fix.turnmid', a: 'geomclean.fix.hold1', b: 'geomclean.fix.hold2' }[c] : 'geomclean.fix.' + c);
    const pickOf = (f) => picks.get(f) || f.fix.def;
    const visible = () => findings.filter((f) => !f.hidden);
    const fixable = (f) => !f.locked && !f.hidden;

    function publish() {
      const f = findings[sel];
      let preview = null;
      if (f && !f.locked) {
        const plan = planGeomClean(doc, [f], { 0: pickOf(f) }, { gap: scan?.gap });
        const points = [];
        const i = f.info;
        if (f.kind === 'gap') { const c = pickOf(f); const x = c === 'corner' ? i.corner : c === 'mid' ? f.at : c === 'a' ? i.b : i.a; if (x) points.push({ x: x.x, y: x.y }); }
        else if ((f.kind === 'short' || f.kind === 'over') && i.to) points.push({ x: i.to.x, y: i.to.y });
        preview = { updates: plan.updates, points };
      }
      shared = findings.length ? { findings, sel, preview } : null;
      view.invalidate(false);
    }
    function zoomTo(f) {
      let b = null;
      const grow = (x, y) => { b = b ? { minX: Math.min(b.minX, x), minY: Math.min(b.minY, y), maxX: Math.max(b.maxX, x), maxY: Math.max(b.maxY, y) } : { minX: x, minY: y, maxX: x, maxY: y }; };
      grow(f.at.x, f.at.y);
      const r = Math.max(f.size * 6, (scan?.gap || 0.1) * 6);
      if (f.kind === 'level' || f.kind === 'plumb' || f.kind === 'parallel' || f.kind === 'square') {
        for (const id of f.ids.slice(0, 1)) { const e = doc.get(id); if (e?.type === 'line') { grow(e.x1, e.y1); grow(e.x2, e.y2); } else if (e?.type === 'poly') { const q = e.pts[f.info.i ?? 0], n = e.pts[((f.info.i ?? 0) + 1) % e.pts.length]; grow(q.x, q.y); grow(n.x, n.y); } }
      } else { grow(f.at.x - r, f.at.y - r); grow(f.at.x + r, f.at.y + r); }
      view.fitPoints([{ x: b.minX, y: b.minY }, { x: b.maxX, y: b.maxY }], 0.7);
    }
    const sizeText = (f) => t(f.kind === 'gap' ? 'geomclean.row.gap' : f.kind === 'short' ? 'geomclean.row.short' : f.kind === 'over' ? 'geomclean.row.over' : 'geomclean.row.angle', { size: fmtN(f.size) });

    function render() {
      const rows = [];
      let n = 0;
      for (const kind of KINDS) {
        const group = findings.filter((f) => f.kind === kind && !f.hidden);
        if (!group.length) continue;
        rows.push(el('div', { className: 'cc-gc-head', role: 'presentation', dataset: { gcGroup: kind } }, t('geomclean.group', { kind: t('geomclean.kind.' + kind), n: group.length })));
        for (const f of group) {
          const idx = findings.indexOf(f); n++;
          const tick = el('input', { type: 'checkbox', checked: ticked.has(f), disabled: !fixable(f), tabIndex: -1, 'aria-label': t('geomclean.tick', { n }), dataset: { gcTick: String(idx) } });
          tick.addEventListener('click', (e) => e.stopPropagation());
          tick.addEventListener('change', () => { if (tick.checked) ticked.add(f); else ticked.delete(f); buttons(); });
          const bits = [el('span', {}, sizeText(f))];
          if (f.locked) bits.push(el('span', { className: 'cc-note', dataset: { gcReason: f.reason } }, ' · ' + t('geomclean.reason.' + (f.reason === 'locked' ? 'locked' : 'noedit'))));
          const row = el('div', { role: 'option', className: 'cc-gc-item' + (idx === sel ? ' is-sel' : '') + (f.locked ? ' is-locked' : ''), 'aria-selected': String(idx === sel), dataset: { gcItem: String(idx), gcKind: f.kind, gcLocked: f.locked ? '1' : '0' } }, tick, el('span', { className: 'cc-gc-text' }, ...bits));
          if (f.fix.choices.length > 1 && !f.locked) {
            const selc = el('select', { className: 'cc-input cc-gc-choice', 'aria-label': t('geomclean.choice', { n }), dataset: { gcChoice: String(idx) } },
              ...f.fix.choices.map((c) => el('option', { value: c, selected: c === pickOf(f) }, choiceLabel(f, c))));
            selc.addEventListener('click', (e) => e.stopPropagation());
            selc.addEventListener('change', () => { picks.set(f, selc.value); if (findings[sel] === f) publish(); });
            row.append(selc);
          }
          row.addEventListener('click', () => choose(idx));
          rows.push(row);
        }
      }
      list.replaceChildren(...rows);
      buttons();
    }
    function buttons() {
      const anyFix = visible().some(fixable);
      bAll.disabled = !anyFix || scanVersion !== doc.version; bTicked.disabled = !ticked.size || scanVersion !== doc.version; bSkip.disabled = sel < 0;
    }
    function choose(idx) { sel = idx; const f = findings[idx]; if (f) zoomTo(f); publish(); render(); }

    function doScan(keepNote) {
      const g = parse(gapIn), a = parse(angIn, MAX_ANGLE);
      if (g.bad || a.bad) { say(t('geomclean.status.bad', { max: MAX_ANGLE })); return false; }
      S.gap = g.v; S.angle = a.v;
      scan = scanGeometry(doc, null, { gap: S.gap, angle: S.angle, kinds: [...S.kinds] });
      scanVersion = doc.version;
      findings = scan.findings; sel = -1; ticked = new Set(); picks.clear();
      const nc = scan.notChecked;
      const ncList = [nc.splines + nc.ellipses ? t('geomclean.nc.curves', { n: nc.splines + nc.ellipses }) : '', nc.blocks ? t('geomclean.nc.blocks', { n: nc.blocks }) : '', nc.linked ? t('geomclean.nc.linked', { n: nc.linked }) : ''].filter(Boolean).join(', ');
      if (!keepNote) say((findings.length ? t('geomclean.status.found', { n: findings.length, looked: scan.looked }) : t('geomclean.status.none', { looked: scan.looked })) + (ncList ? ' ' + t('geomclean.status.nc', { list: ncList }) : ''));
      publish(); render();
      return true;
    }
    function fix(items) {
      if (!items.length) return;
      if (scanVersion !== doc.version) { say(t('geomclean.status.stale')); return; }
      const plan = planGeomClean(doc, items, Object.fromEntries(items.map((f, k) => [k, pickOf(f)])), { gap: scan.gap });
      applyGeomClean(doc, plan, 'CLEANUP');
      const left = plan.skipped.length;
      doScan(true);
      say(t('geomclean.status.fixed', { n: plan.fixed.length, left }) + (plan.skipped[0] ? ' ' + t('geomclean.reason.' + (plan.skipped[0].reason === 'locked' ? 'locked' : plan.skipped[0].reason === 'changed' ? 'changed' : plan.skipped[0].reason === 'arcs' ? 'arcs' : plan.skipped[0].reason === 'arc' ? 'arc' : plan.skipped[0].reason === 'noedit' ? 'noedit' : 'none')) : ''));
    }
    bScan.addEventListener('click', () => doScan(false));
    for (const inp of [gapIn, angIn]) inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); doScan(false); } });
    bAll.addEventListener('click', () => fix(visible().filter(fixable)));
    bTicked.addEventListener('click', () => fix(visible().filter((f) => ticked.has(f) && fixable(f))));
    bSkip.addEventListener('click', () => { const f = findings[sel]; if (!f) return; f.hidden = true; ticked.delete(f); sel = -1; publish(); render(); });
    function step(dir) {
      const vis = visible(); if (!vis.length) return;
      const cur = vis.indexOf(findings[sel]);
      choose(findings.indexOf(vis[Math.max(0, Math.min(vis.length - 1, cur < 0 ? (dir > 0 ? 0 : vis.length - 1) : cur + dir))]));
    }
    list.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); step(e.key === 'ArrowDown' ? 1 : -1); }
      else if (e.key === ' ' && sel >= 0) { e.preventDefault(); const f = findings[sel]; if (fixable(f)) { if (ticked.has(f)) ticked.delete(f); else ticked.add(f); render(); list.focus(); } }
    });

    function close() {
      if (!panel.isConnected) return;
      shared = null; view.invalidate(false);
      off(); open = null; panel.remove(); focusCommandLine();
    }
    bClose.addEventListener('click', close);
    const panel = el('div', { className: 'cc-geomclean', role: 'dialog', 'aria-label': t('geomclean.title'), dataset: { geomClean: '' } },
      el('div', { className: 'cc-lw-head' }, el('strong', {}, t('geomclean.title'))),
      el('div', { className: 'cc-gc-tol' },
        el('label', {}, t('geomclean.gap.label'), ' ', gapIn), el('label', {}, t('geomclean.angle.label'), ' ', angIn), bScan),
      list,
      el('div', { className: 'cc-lf-actions' }, bTicked, bAll, bSkip),
      note,
      el('div', { className: 'cc-lf-actions' }, el('span', { className: 'cc-note' }, t('geomclean.hint')), bClose));
    panel.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      if (e.key !== 'F1') e.stopPropagation();
    });
    const off = doc.on((kind) => {   // the drawing changed after the scan: the list is old
      if (kind !== 'change' && kind !== 'load') return;
      if (!panel.isConnected || scanVersion < 0 || scanVersion === doc.version) return;
      if (kind === 'load') { findings = []; sel = -1; shared = null; view.invalidate(false); }
      note.textContent = t('geomclean.status.stale');
      shared = null; view.invalidate(false);
      bAll.disabled = true; bTicked.disabled = true;
    });
    render();
    root.append(panel);
    gapIn.focus();
    open = { focus: () => gapIn.focus() };
  };
}
