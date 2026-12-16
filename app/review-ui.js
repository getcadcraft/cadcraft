/* SPDX-License-Identifier: Apache-2.0 */
/**
 * review-ui.js — the window of REVIEWCHANGES (MW.449): the review rules run on a compare, the findings list with Zoom and Accept,
 * the rule editor with rule set files, the CSV and the report page. The rules and the data are review-rules.js / review-file.js;
 * the findings are kept in doc.meta.standards.review. Text through t(); names of files and layers only through text nodes.
 *
 *   installReviewUi({ root, el, t, doc, host, view, print, download, userName, focusCommandLine, standardLayers, compareOpen }) → { open(session?), run(), saved() }
 *   session = { result, blocks: { a, b }, newerDoc, hereIsNewer, otherName, otherDate }   (the compare that is open, if any)
 *
 * Test hooks: dialog[data-rev-panel] ([data-rev-counts] [data-rev-run] [data-rev-rules] [data-rev-csv] [data-rev-report];
 * li[data-rev-finding=key] with [data-rev-go] [data-rev-accept] [data-rev-reason] [data-rev-accept-ok]);
 * dialog[data-rev-rules-dlg] (li[data-rev-rule=id] [data-rev-on] [data-rev-weight] [data-rev-set=name]; [data-rev-save] [data-rev-open] [data-rev-reset]).
 */
import { defaultTitleRegion, defaultSet, cleanSet, setToText, setFromText, runReview, acceptFinding, counts, carryAccepted, findingsCsv, findingsReportHtml, KINDS } from './review-rules.js';
import { cleanRecord as cleanStandards } from './standards-file.js';
import { markPrims } from './drawing-compare.js';
import { defaultGap, textSize, boxOf } from './compare-clouds.js';

const STORE = 'cadcraft.review.rules';
const CSS = `
.cc-rev-panel { width: min(32rem, calc(100vw - 2rem)); position: fixed; inset: auto 1rem auto auto; top: 5.5rem; margin: 0; z-index: 60; }
.cc-rev-dlg { width: min(40rem, calc(100vw - 2rem)); max-width: none; }
.cc-rev-body { padding: .6rem 1rem; max-height: min(70vh, calc(100vh - 12rem)); overflow: auto; }
.cc-rev ul { list-style: none; margin: 0; padding: 0; }
.cc-rev-row { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; padding: .3rem 0; border-bottom: var(--pen-1) solid var(--grid); }
.cc-rev-what { flex: 1 1 12rem; min-width: 0; overflow-wrap: anywhere; }
.cc-rev-w { font-weight: 700; min-width: 3.2rem; }
.cc-rev-w.is-stop { color: var(--bad, #b00020); }
.cc-rev-row.is-accepted { opacity: .55; }
.cc-rev-row.is-accepted .cc-rev-what { text-decoration: line-through; }
.cc-rev-counts { display: flex; gap: 1rem; font-weight: 600; margin: 0 0 .5rem; }
.cc-rev-rule { display: grid; gap: .3rem; padding: .5rem 0; border-bottom: var(--pen-1) solid var(--grid); }
.cc-rev-rule label { display: flex; gap: .45rem; align-items: center; margin: 0; flex-wrap: wrap; }
.cc-rev-rule input[type=text], .cc-rev-rule input[type=number] { width: auto; flex: 1 1 8rem; min-width: 0; }
`;
const kb = (k) => k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());   // language keys are lower case: layerChange → layer-change
const TYPES = ['line', 'dim', 'text', 'insert', 'poly', 'circle', 'arc', 'many'];
const today = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };

export function installReviewUi({ root, el, t, doc, host, view: theView, print, download, userName, focusCommandLine, standardLayers, compareOpen }) {
  if (!document.querySelector('style[data-rev-css]')) { const st = el('style', { 'data-rev-css': '' }); st.textContent = CSS; document.head.append(st); }
  const button = (label, onclick, data, cls = 'btn-line') => el('button', { type: 'button', className: cls + ' btn-sm-cc', onclick, ...(data || {}) }, label);
  const closeX = (dlg) => el('button', { type: 'button', 'aria-label': t('rev.close'), onclick: () => dlg().close() }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }));
  const say = (dlg, s) => { const n = dlg?.querySelector('[data-rev-status]'); if (n) n.textContent = s; else print(s); };

  // ---- the active rule set: the person's own, kept on this computer
  let set = (() => { try { return cleanSet(JSON.parse(localStorage.getItem(STORE) || 'null')) || defaultSet(); } catch { return defaultSet(); } })();
  const keepSet = () => { try { localStorage.setItem(STORE, JSON.stringify(set)); } catch { /* a closed store: it lasts for this page */ } };

  // ---- the findings the drawing keeps
  const review = () => doc.meta.standards?.review || null;
  const findings = () => review()?.findings || [];
  const writeReview = (next, label) => {
    const r = cleanStandards({ ...(doc.meta.standards || { files: [], ignored: [] }), review: next });
    doc.change(label, () => doc.setMeta({ standards: r || undefined }));
  };

  let session = null, panel = null, rulesDlg = null, off = null, litSpace = null;
  const spaceName = () => (doc.layout ? doc.layout.name : '');

  // ---- words for a finding
  function words(f) {
    const d = { ...f.detail };
    if (d.type !== undefined) d.type = t('rev.type.' + (TYPES.includes(d.type) ? d.type : 'other'));   // an object kind in words
    if (f.kind === 'dimValue') return t('rev.f.dim-value.' + d.way, d);
    if (f.kind === 'titleText' && d.block) return t('rev.f.title-text.block', d);
    if (f.kind === 'layerChange') return t('rev.f.layer-change.' + d.change, d);
    return t('rev.f.' + kb(f.kind), d);
  }
  const outWords = () => ({
    head: [t('rev.col.weight'), t('rev.col.rule'), t('rev.col.what'), 'x1', 'y1', 'x2', 'y2', t('rev.col.accepted')],
    weight: (w) => t('rev.w.' + w), rule: (k) => t('rev.rule.' + kb(k)), detail: words, accepted: t('rev.accepted'),
  });
  const reportWords = () => ({ ...outWords(), head: [t('rev.col.weight'), t('rev.col.rule'), t('rev.col.what'), t('rev.col.place'), t('rev.col.accepted')], title: t('rev.report.title', { name: doc.meta.name || '' }),
    other: t('rev.report.other', { name: review()?.other?.name || '', date: review()?.other?.date || '', ran: review()?.ran || '' }), counts: (c) => t('rev.counts', c) });

  // ---- lighting and zoom
  function clearLit() {
    if (!view().compareMarks) return;
    if (compareOpen?.()) { for (const m of view().compareMarks.values()) delete m.lit; } else view().compareMarks = null;
    view().invalidate(true);
  }
  const view = () => theView;
  function light(f) {
    const v = view();
    const key = f.space || '';
    const marks = v.compareMarks || new Map();
    let prims = [];
    if (session) {
      const sp = session.result.spaces.find((s) => s.name === key);
      const ents = [];
      if (sp) {
        for (const c of sp.changed) { if (f.ids.includes(c.b.id)) ents.push([c.b, session.blocks.b]); if (f.idsOld.includes(c.a.id)) ents.push([c.a, session.blocks.a]); }
        for (const e of sp.added) if (f.ids.includes(e.id)) ents.push([e, session.blocks.b]);
        for (const e of sp.removed) if (f.idsOld.includes(e.id)) ents.push([e, session.blocks.a]);
      }
      prims = ents.flatMap(([e, b]) => markPrims(e, b));
    }
    if (!prims.length) { const b = f.box, g = textSize(doc); const L = [[b.minX - g, b.minY - g, b.maxX + g, b.minY - g], [b.maxX + g, b.minY - g, b.maxX + g, b.maxY + g], [b.maxX + g, b.maxY + g, b.minX - g, b.maxY + g], [b.minX - g, b.maxY + g, b.minX - g, b.minY - g]]; prims = L.map(([x1, y1, x2, y2]) => ({ k: 'L', x1, y1, x2, y2 })); }
    const m = marks.get(key) || { added: [], removed: [], oldChanged: [], newChanged: [] };
    m.lit = prims;
    marks.set(key, m);
    v.compareMarks = marks;
    litSpace = key;
    v.invalidate(true);
  }
  function go(f) {
    const here = spaceName();
    if (f.space !== here) {
      const l = f.space ? doc.layouts.find((x) => x.name === f.space) : null;
      if (f.space && !l) { say(panel, t('rev.go.nospace', { name: f.space })); return; }
      host.showSpace(l);
    }
    const b = f.box, pad = Math.max((b.maxX - b.minX) * 0.5, (b.maxY - b.minY) * 0.5, textSize(doc) * 4);
    const share = panel ? Math.min(0.5, panel.offsetWidth / Math.max(1, window.innerWidth)) : 0;
    const w = b.maxX - b.minX + 2 * pad;
    host.zoomWindow({ x: b.minX - pad, y: b.minY - pad }, { x: b.maxX + pad + w * share / (1 - share), y: b.maxY + pad });
    light(f);
    say(panel, t('rev.go.done'));
  }

  // ---- the run
  /** The paper of a sheet, or the extents of the model's objects (the newer drawing). */
  function extentsOf(space, newerDoc, ents) {
    const p = space ? newerDoc.layouts.find((l) => l.name === space)?.paper : null;
    if (p && p.w > 0 && p.h > 0) return { minX: p.x0 || 0, minY: p.y0 || 0, maxX: (p.x0 || 0) + p.w, maxY: (p.y0 || 0) + p.h };
    let b = null;
    for (const e of ents) { const x = boxOf(e, newerDoc.blocks); if (x) b = b ? { minX: Math.min(b.minX, x.minX), minY: Math.min(b.minY, x.minY), maxX: Math.max(b.maxX, x.maxX), maxY: Math.max(b.maxY, x.maxY) } : x; }
    return b;
  }
  async function run() {
    if (!session) { say(panel, t('rev.needcompare')); return; }
    const space = spaceName();
    const sp = session.newerDoc;
    const spaceEnts = (d) => (space ? [...(d.layouts.find((l) => l.name === space)?.entities?.values() || [])] : [...d.model.values()]);
    let newer = spaceEnts(sp);
    // FX.1096: the clouds are drawn into the open drawing. When it is the newer side, `sp` is the copy read when the compare opened, so clouds
    // drawn since are only in the live drawing: its clouds stand for the copy's. The other objects stay the copy's, so the ids of the changes still match.
    const isCloud = (e) => String(e.layer).toUpperCase() === 'REV-CLOUD';
    if (session.hereIsNewer) newer = newer.filter((e) => !isCloud(e));
    newer = newer.concat(spaceEnts(doc).filter(isCloud));
    let allowed = [];
    try { allowed = (await standardLayers?.()) || []; } catch { allowed = []; }
    const ctx = { space, blocksA: session.blocks.a, blocksB: session.blocks.b, newer, allowedLayers: allowed,
      titleRegion: defaultTitleRegion(extentsOf(space, sp, newer)),
      lockedLayers: [...sp.layers.values()].filter((l) => l.locked).map((l) => l.name), gap: defaultGap(doc) };
    const old = findings();
    const fresh = carryAccepted(runReview(session.result, ctx, set), old);
    const rest = old.filter((f) => f.space !== space);
    writeReview({ other: { name: session.otherName, date: session.otherDate || today() }, ran: today(), findings: rest.concat(fresh) }, 'REVIEWCHANGES');
    paint();
    const c = counts(fresh);
    say(panel, fresh.length ? t('rev.ran', { n: fresh.length, stop: c.stop }) : t('rev.ran.none'));
  }

  // ---- the list
  function row(f) {
    const li = el('li', { className: 'cc-rev-row' + (f.accepted ? ' is-accepted' : ''), 'data-rev-finding': f.key, 'data-rev-weight': f.weight, ...(f.accepted ? { 'data-rev-accepted': '' } : {}) },
      el('span', { className: 'cc-rev-w is-' + f.weight }, t('rev.w.' + f.weight)),
      el('span', { className: 'cc-rev-what' }, el('strong', {}, t('rev.rule.' + kb(f.kind))), ' ', words(f),
        f.accepted ? el('span', { className: 'cc-muted' }, el('br'), t('rev.accepted.by', { reason: f.accepted.reason, user: f.accepted.user, date: f.accepted.date })) : null),
      button(t('rev.zoom'), () => go(f), { 'data-rev-go': '' }));
    if (!f.accepted) li.append(button(t('rev.accept'), () => {
      const input = el('input', { type: 'text', className: 'cc-input', maxLength: 300, placeholder: t('rev.reason'), 'aria-label': t('rev.reason'), 'data-rev-reason': '' });
      const ok = () => {
        if (!input.value.trim()) { say(panel, t('rev.reason.need')); input.focus(); return; }
        writeReview({ ...review(), findings: acceptFinding(findings(), f.key, input.value, userName(), today()) }, 'REVIEWCHANGES');
        paint(); say(panel, t('rev.accepted.done'));
      };
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); ok(); } });
      const box = el('div', { className: 'cc-rev-row', style: 'flex: 1 1 100%; border: 0' }, input, button(t('rev.accept.ok'), ok, { 'data-rev-accept-ok': '' }, 'btn-plot'), button(t('rev.cancel'), () => box.remove()));
      li.append(box); input.focus();
    }, { 'data-rev-accept': '' }));
    return li;
  }
  function paint() {
    if (!panel) return;
    const r = review(), list = findings().filter((f) => f.space === spaceName()), c = counts(list);
    const out = [];
    if (r) out.push(el('p', { className: 'cc-note', 'data-rev-other': '' }, t('rev.against', { name: r.other.name, date: r.other.date, ran: r.ran })));
    out.push(el('p', { className: 'cc-rev-counts', 'data-rev-counts': `${c.stop},${c.warn},${c.note}` },
      el('span', { 'data-rev-n': 'stop' }, t('rev.count.stop', { n: c.stop })), el('span', { 'data-rev-n': 'warn' }, t('rev.count.warn', { n: c.warn })), el('span', { 'data-rev-n': 'note' }, t('rev.count.note', { n: c.note }))));
    if (!r) out.push(el('p', {}, t(session ? 'rev.press' : 'rev.needcompare')));
    else if (!list.length) out.push(el('p', {}, t('rev.clean')));
    out.push(el('ul', {}, ...list.map(row)));
    panel.querySelector('.cc-rev-body').replaceChildren(...out);
    panel.querySelector('[data-rev-run]').disabled = !session;
  }

  function csv() {
    const list = findings().filter((f) => f.space === spaceName());
    if (!list.length) { say(panel, t('rev.out.none')); return; }
    download(t('rev.file.csv') + '.csv', findingsCsv(list, outWords()), 'text/csv');
    say(panel, t('rev.out.csv', { n: list.length }));
  }
  function reportPage() {
    const list = findings().filter((f) => f.space === spaceName());
    if (!list.length) { say(panel, t('rev.out.none')); return; }
    download(t('rev.file.report') + '.html', findingsReportHtml(list, reportWords()), 'text/html');
    say(panel, t('rev.out.report', { n: list.length }));
  }

  // ---- the rule editor
  const SETTING_KINDS = (k, v) => (Array.isArray(v) ? 'list' : typeof v === 'boolean' ? 'bool' : typeof v === 'number' ? 'num' : k === 'region' ? 'region' : 'text');
  function ruleRow(r, rerender) {
    const change = (fn) => { set = set.map((x) => (x.id === r.id ? fn(x) : x)); keepSet(); };
    const on = el('input', { type: 'checkbox', checked: r.on, 'data-rev-on': '' });
    on.addEventListener('change', () => change((x) => ({ ...x, on: on.checked })));
    const w = el('select', { className: 'cc-select', 'aria-label': t('rev.col.weight'), 'data-rev-weight-sel': '' }, ...['stop', 'warn', 'note'].map((k) => el('option', { value: k, selected: r.weight === k }, t('rev.w.' + k))));
    w.addEventListener('change', () => change((x) => ({ ...x, weight: w.value })));
    const fields = Object.entries(r.settings).map(([k, v]) => {
      const kind = SETTING_KINDS(k, v === null ? 'region' : v);
      const label = t('rev.set.' + kb(r.kind) + '.' + k);
      if (kind === 'bool') {
        const i = el('input', { type: 'checkbox', checked: v, 'data-rev-set': k });
        i.addEventListener('change', () => change((x) => ({ ...x, settings: { ...x.settings, [k]: i.checked } })));
        return el('label', {}, i, el('span', {}, label));
      }
      const val = kind === 'list' ? v.join(', ') : kind === 'region' ? (v ? [v.minX, v.minY, v.maxX, v.maxY].join(', ') : '') : String(v);
      const i = el('input', { type: kind === 'num' ? 'number' : 'text', className: 'cc-input', value: val, min: kind === 'num' ? '0' : undefined, step: kind === 'num' ? 'any' : undefined, 'data-rev-set': k, ...(kind === 'region' ? { placeholder: t('rev.region.ph') } : {}) });
      i.addEventListener('change', () => change((x) => {
        let nv;
        if (kind === 'list') nv = i.value.split(',').map((s) => s.trim()).filter(Boolean);
        else if (kind === 'num') nv = Math.max(0, Number(i.value) || 0);
        else if (kind === 'region') { const p = i.value.split(/[\s,;]+/).filter(Boolean).map(Number); nv = p.length === 4 && p.every(Number.isFinite) ? { minX: p[0], minY: p[1], maxX: p[2], maxY: p[3] } : null; }
        else nv = i.value;
        return { ...x, settings: { ...x.settings, [k]: nv } };
      }));
      return el('label', {}, el('span', {}, label), i);
    });
    return el('li', { className: 'cc-rev-rule', 'data-rev-rule': r.id },
      el('label', {}, on, el('strong', {}, t('rev.rule.' + kb(r.kind))), w), el('span', { className: 'cc-muted' }, t('rev.rule.' + kb(r.kind) + '.about')), ...fields);
  }
  function openRules() {
    if (rulesDlg) return;
    const body = el('div', { className: 'cc-rev-body' });
    const fill = () => body.replaceChildren(el('ul', {}, ...set.map((r) => ruleRow(r))));
    rulesDlg = el('dialog', { className: 'cc-dialog cc-rev cc-rev-dlg', 'aria-labelledby': 'cc-rev-rh', 'data-rev-rules-dlg': '' },
      el('div', { className: 'cc-plot-head dlg-head-cc' }, el('h2', { className: 'cc-h', id: 'cc-rev-rh' }, t('rev.rules.title')), closeX(() => rulesDlg)), body,
      el('div', { className: 'cc-plot-foot dlg-foot-cc' }, el('p', { className: 'cc-note', 'aria-live': 'polite', 'data-rev-status': '' }),
        button(t('rev.set.reset'), () => { set = defaultSet(); keepSet(); fill(); say(rulesDlg, t('rev.set.reset.done')); }, { 'data-rev-reset': '' }),
        button(t('rev.set.open'), () => {
          const input = el('input', { type: 'file', accept: '.json,.ccreview', hidden: true });
          input.addEventListener('change', async () => {
            const f = input.files[0]; input.remove();
            if (!f) return;
            const s = setFromText(await f.text());
            if (!s) { say(rulesDlg, t('rev.set.bad', { file: f.name })); return; }
            set = s; keepSet(); fill(); say(rulesDlg, t('rev.set.opened', { file: f.name }));
          });
          rulesDlg.append(input); input.click();
        }, { 'data-rev-open': '' }),
        button(t('rev.set.save'), () => { keepSet(); download(t('rev.file.rules') + '.json', setToText(set), 'application/json'); say(rulesDlg, t('rev.set.saved')); }, { 'data-rev-save': '' }),
        button(t('rev.close'), () => rulesDlg.close(), {}, 'btn-plot')));
    rulesDlg.addEventListener('keydown', (e) => e.stopPropagation());
    rulesDlg.addEventListener('close', () => { rulesDlg.remove(); rulesDlg = null; });
    root.append(rulesDlg);
    fill();
    rulesDlg.showModal();
  }

  // ---- the window
  /** FX.1201: the compare bar sits at the top of the drawing; the window opens under it (and follows it when the window is resized), never over its buttons. */
  function placeBelowBar() {
    if (!panel) return;
    const bar = document.querySelector('.cc-cmpbar');
    if (!bar) { panel.style.top = ''; return; }
    const b = bar.getBoundingClientRect(), h = panel.getBoundingClientRect().height;
    let top = b.bottom + 8;
    if (top + Math.min(h, 240) > innerHeight && b.top - 8 - h >= 8) top = b.top - 8 - h;   // no room under the bar: above it
    else if (top + Math.min(h, 240) > innerHeight) top = Math.max(8, innerHeight - Math.min(h, 240) - 8);
    panel.style.top = Math.round(top) + 'px';
  }
  window.addEventListener('resize', placeBelowBar);
  function open(s) {
    if (s) session = s;
    if (panel) { placeBelowBar(); paint(); return; }
    panel = el('dialog', { className: 'cc-dialog cc-rev cc-rev-panel', 'aria-labelledby': 'cc-rev-h', 'data-rev-panel': '' },
      el('div', { className: 'cc-plot-head dlg-head-cc' }, el('h2', { className: 'cc-h', id: 'cc-rev-h' }, t('rev.title')), closeX(() => panel)),
      el('div', { className: 'cc-rev-body' }),
      el('div', { className: 'cc-plot-foot dlg-foot-cc' }, el('p', { className: 'cc-note', 'aria-live': 'polite', 'data-rev-status': '' }),
        button(t('rev.rules'), openRules, { 'data-rev-rules': '' }), button(t('rev.csv'), csv, { 'data-rev-csv': '' }), button(t('rev.report'), reportPage, { 'data-rev-report': '' }),
        button(t('rev.run'), run, { 'data-rev-run': '' }, 'btn-plot')));
    panel.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); panel.close(); }
      else if (e.target.matches('input, select')) e.stopPropagation();
    });
    off = doc.on((kind) => { if (kind === 'space' || kind === 'load') paint(); });
    panel.addEventListener('close', () => { off?.(); off = null; panel.remove(); panel = null; clearLit(); focusCommandLine(); });
    root.append(panel);
    panel.show();   // not modal: the drawing stays in reach beside it
    placeBelowBar(); requestAnimationFrame(() => requestAnimationFrame(placeBelowBar));   // once more after the shell has placed the dialog
    paint();
  }
  /** The compare it belongs to ended (or a drawing came in). */
  function end() { session = null; if (panel) paint(); }
  /** What an assistant reads: the findings the drawing keeps (it can run the review, never accept a finding). */
  const current = () => { const r = review(); return { other: r?.other || null, ran: r?.ran || null, counts: counts(findings()), findings: findings().map((f) => ({ key: f.key, rule: f.kind, weight: f.weight, space: f.space, box: f.box, detail: f.detail, accepted: f.accepted ? { reason: f.accepted.reason } : null })) }; };
  return { open, run, end, current, hasCompare: () => !!session, isOpen: () => !!panel, saved: () => findings().length };
}
