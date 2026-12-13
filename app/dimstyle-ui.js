/* SPDX-License-Identifier: Apache-2.0 */
/**
 * dimstyle-ui.js — the Dimension Style Manager (0.7 D7.14; command DIMSTYLE). The styles and their sums are dimstyles.js's
 * (DOM-free); this file builds the dialog: the drawing's styles with their uses, Set current, New…, Modify…, Rename…, Delete,
 * Compare…, and Apply to the selected dimensions. Modify… shows the same fields as the Properties panel's dimension sections
 * (props.js `dimStyleForm`), edited on a working copy: OK changes the style and the dimensions that use it in one undo step.
 *
 *   installDimStyles({ root, doc, host, el, t, print, props, focusCommandLine })
 *     sets host.dimStyleManager() → Promise<void> (resolves when the manager is closed)
 */
import { cleanMech, FORMATS, MULTS, PLACES } from './chamfernote.js';
import { cleanHole, cleanThread, cleanCm, HOLE_ORDERS, HOLE_SEPS, SYMBOLS, THRU_WORDS } from './holenote.js';   // MW.609
import { updateNotes } from './holenote-cmd.js';
import { listStyles, currentName, styleOf, setCurrent, newFrom, renameStyle, deleteStyle, applyStyle, modifyStyle, differences, findName, STANDARD, usersNotAnnotative, makeUsersAnnotative } from './dimstyles.js';

export function installDimStyles({ root, doc, host, el, t, print, props, focusCommandLine }) {
  const why = (r) => t('dimstyle.err.' + r.error, { uses: r.uses });
  const keyLabel = (k) => { const s = t('props.dim.' + k); return s === 'props.dim.' + k ? k : s; };

  host.dimStyleManager = () => new Promise((done) => {
    let sel = currentName(doc);
    const list = el('ul', { className: 'cc-ds-list', role: 'listbox', 'aria-label': t('dimstyle.list'), dataset: { dsList: '' } });
    const note = el('p', { className: 'cc-note', role: 'status', 'aria-live': 'polite', dataset: { dsNote: '' } });
    const say = (s) => { note.textContent = s; print(s); };
    const detail = el('div', { className: 'cc-ds-detail', dataset: { dsDetail: '' } });
    const btn = (key, label, fn, title = '') => el('button', { type: 'button', className: 'btn-line btn-sm-cc' + (key === 'delete' ? ' btn-danger' : ''), dataset: { dsAct: key }, title, onclick: () => fn() }, label);
    const sub = el('div', { className: 'cc-ds-sub', hidden: true });   // New / Rename / Compare take their input here

    const annIn = el('input', { type: 'checkbox', id: 'cc-ds-ann', dataset: { dsAnn: '' } });   // MW.568
    const annField = el('label', { className: 'cc-ts-field', title: t('dimstyle.ann.title') }, annIn, el('span', {}, t('dimstyle.ann')));
    annIn.addEventListener('change', () => {   // turning it on for a style in use asks once; turning it off never changes objects
      const on = annIn.checked, name = sel;
      const r = modifyStyle(doc, name, { ann: on ? true : undefined });
      after(r, '');
      const n = on && !r.error ? usersNotAnnotative(doc, name) : 0;
      if (!n) return;
      const yes = el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { dsAnnYes: '' } }, t('dimstyle.ann.yes'));
      const no = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { dsAnnNo: '' } }, t('dimstyle.ann.no'));
      const close = () => { sub.hidden = true; sub.replaceChildren(); };
      yes.addEventListener('click', () => { const m = makeUsersAnnotative(doc, name); close(); say(t('dimstyle.ann.done', { n: m.n || 0 })); render(); });
      no.addEventListener('click', close);
      sub.replaceChildren(el('p', { dataset: { dsAnnAsk: '' } }, t('dimstyle.ann.ask', { n })), yes, no);
      sub.hidden = false; yes.focus();
    });

    function render() {
      const rows = listStyles(doc);
      if (!rows.some((r) => r.name === sel)) sel = currentName(doc);
      list.replaceChildren(...rows.map((r) => {
        const li = el('li', { role: 'option', 'aria-selected': String(r.name === sel), tabIndex: 0, className: 'cc-ds-row' + (r.name === sel ? ' is-sel' : ''), dataset: { dsName: r.name } },
          el('span', { className: 'cc-ds-name' }, r.name),
          r.current ? el('span', { className: 'cc-al-tag' }, t('dimstyle.current')) : null,
          r.ann ? el('span', { className: 'cc-al-tag', title: t('dimstyle.ann.mark'), dataset: { dsAnnMark: '' } }, 'A') : null,
          el('span', { className: 'cc-note' }, t('dimstyle.uses', { n: r.uses })));
        li.addEventListener('click', () => { sel = r.name; render(); });
        li.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sel = r.name; render(); } e.stopPropagation(); });
        return li;
      }));
      const st = styleOf(doc, sel) || {};
      annIn.checked = !!st.ann;
      detail.textContent = t('dimstyle.summary', { name: sel, txt: st.txt, asz: st.asz, dec: st.dec, scale: st.scale });
    }
    const after = (r, ok) => { if (r.error) say(why(r)); else if (ok) say(ok); render(); };

    function ask(label, value, go, extra = null) {
      const input = el('input', { type: 'text', className: 'cc-input', maxLength: 255, value, 'aria-label': label, dataset: { dsInput: '' } });
      const ok = el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { dsOk: '' } }, t('dimstyle.ok'));
      const cancel = el('button', { type: 'button', className: 'btn-line btn-sm-cc' }, t('dimstyle.cancel'));
      const close = () => { sub.hidden = true; sub.replaceChildren(); };
      const run = () => { const v = input.value.trim(); if (!v) return; close(); go(v, extra?.value); };
      ok.addEventListener('click', run); cancel.addEventListener('click', close);
      input.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); run(); } else if (e.key === 'Escape') { e.preventDefault(); close(); } });
      sub.replaceChildren(el('label', {}, label), input, ...(extra ? [extra.label, extra.el] : []), ok, cancel);
      sub.hidden = false;
      input.focus(); input.select();
    }
    const styleSelect = (id, value) => el('select', { className: 'cc-select', id, dataset: { dsStart: '' } }, ...listStyles(doc).map((r) => el('option', { value: r.name, selected: r.name === value }, r.name)));

    const act = {
      current: () => { const r = setCurrent(doc, sel); after(r, t('dimstyle.now_current', { name: sel })); },
      new: () => {
        const start = styleSelect('cc-ds-start', sel);
        ask(t('dimstyle.new.name'), '', (name) => { const r = newFrom(doc, name, start.value); after(r, t('dimstyle.made', { name })); if (!r.error) sel = name; render(); }, { label: el('label', { htmlFor: 'cc-ds-start' }, t('dimstyle.new.start')), el: start, get value() { return start.value; } });
      },
      modify: () => modify(sel),
      rename: () => {
        if (sel === STANDARD) { say(why({ error: 'standard' })); return; }
        ask(t('dimstyle.rename.name'), sel, (name) => { const r = renameStyle(doc, sel, name); after(r, t('dimstyle.renamed', { name })); if (!r.error) sel = name; render(); });
      },
      delete: () => { const r = deleteStyle(doc, sel); after(r, t('dimstyle.deleted', { name: sel })); },
      compare: () => {
        const other = styleSelect('cc-ds-other', listStyles(doc).find((r) => r.name !== sel)?.name || sel);
        const out = el('ul', { className: 'cc-ds-diff', dataset: { dsDiff: '' } });
        const show = () => {
          const a = styleOf(doc, sel), b = styleOf(doc, other.value), keys = differences(a, b);
          out.replaceChildren(...(keys.length ? keys.map((k) => el('li', {}, t('dimstyle.diff', { key: keyLabel(k), a: String(a[k] ?? ''), b: String(b[k] ?? '') }))) : [el('li', {}, t('dimstyle.same'))]), el('li', {}, t('dimstyle.mech.cmp', { fmt: t('chamfer.fmt.' + cleanMech(doc.meta?.mech).fmt), mult: cleanMech(doc.meta?.mech).mult })));
        };
        other.addEventListener('change', show);
        sub.replaceChildren(el('label', { htmlFor: 'cc-ds-other' }, t('dimstyle.compare.with', { name: sel })), other, out, btn('cmp-close', t('dimstyle.close'), () => { sub.hidden = true; sub.replaceChildren(); }));
        sub.hidden = false; show();
      },
      /** The Mechanical page: how chamfer notes are written (chamfernote.js). Kept with the drawing (doc.meta.mech), the same for every style. */
      mechanical: () => {
        const cur = cleanMech(doc.meta?.mech);
        const own = cur.scope === 'style' ? cur.styles?.[sel] : null, grp = own || cur;   // MW.609: this style's own, or the drawing's
        const hole = cleanHole(grp.hole), thr = cleanThread(grp.thread), cm = cleanCm(grp.cm);
        const sel1 = (id, label, value, items) => [el('label', { htmlFor: id }, label), el('select', { className: 'cc-select', id, dataset: { dsMech: id.replace('cc-dsm-', '') } }, ...items.map(([v, l]) => el('option', { value: String(v), selected: String(v) === String(value) }, l)))];
        const f = sel1('cc-dsm-fmt', t('chamfer.set.fmt'), cur.fmt, FORMATS.map((k) => [k, t('chamfer.fmt.' + k)]));
        const m = sel1('cc-dsm-mult', t('chamfer.set.mult'), cur.mult, MULTS.map((k, i) => [k, t('chamfer.mult.' + (i ? 'times' : 'x'))]));
        const pl = sel1('cc-dsm-place', t('chamfer.set.place'), cur.place, PLACES.map((k) => [k, t('chamfer.place.' + k)]));
        const dc = sel1('cc-dsm-dec', t('dimstyle.mech.dec'), Number.isInteger(cur.dec) ? cur.dec : '', [['', t('dimstyle.mech.dec.same')], ...[0, 1, 2, 3, 4, 5, 6].map((n) => [n, String(n)])]);
        const cnt = el('input', { type: 'checkbox', id: 'cc-dsm-count', checked: !!cur.count, dataset: { dsMech: 'count' } });
        // MW.609: hole note, thread note, centre mark, and where they are kept
        const scope = sel1('cc-dsm-scope', t('dimstyle.mech.scope'), cur.scope === 'style' ? 'style' : 'drawing', [['drawing', t('dimstyle.mech.scope.drawing')], ['style', t('dimstyle.mech.scope.style', { name: sel })]]);
        const ho = sel1('cc-dsm-hord', t('dimstyle.mech.hole.ord'), hole.ord, HOLE_ORDERS.map((k) => [k, t('dimstyle.mech.hole.ord.' + k)]));
        const hs = sel1('cc-dsm-hsep', t('dimstyle.mech.hole.sep'), hole.sep, HOLE_SEPS.map((k) => [k, t('dimstyle.mech.sep.' + HOLE_SEPS.indexOf(k))]));
        const hy = sel1('cc-dsm-hsym', t('dimstyle.mech.hole.sym'), hole.sym, SYMBOLS.map((k) => [k, t('dimstyle.mech.sym.' + k)]));
        const ht = sel1('cc-dsm-hthru', t('dimstyle.mech.hole.thru'), hole.thru, THRU_WORDS.map((k) => [k, k]));
        const hu = el('input', { type: 'checkbox', id: 'cc-dsm-hup', checked: hole.up, dataset: { dsMech: 'hup' } });
        const tp = el('input', { type: 'checkbox', id: 'cc-dsm-tpitch', checked: thr.pitch, dataset: { dsMech: 'tpitch' } });
        const td = sel1('cc-dsm-tdw', t('dimstyle.mech.thread.dw'), thr.dword, SYMBOLS.map((k) => [k, t('dimstyle.mech.sym.' + k)]));
        const cs = el('input', { type: 'number', id: 'cc-dsm-cmsize', min: '0', step: 'any', value: String(cm.size), dataset: { dsMech: 'cmsize' } });
        const cl = el('input', { type: 'checkbox', id: 'cc-dsm-cmlines', checked: cm.lines, dataset: { dsMech: 'cmlines' } });
        const co = el('input', { type: 'number', id: 'cc-dsm-cmover', min: '0', step: 'any', value: String(cm.over), dataset: { dsMech: 'cmover' } });
        const cp = sel1('cc-dsm-cmpct', t('dimstyle.mech.cm.unit'), cm.pct ? 'pct' : 'len', [['len', t('dimstyle.mech.cm.len')], ['pct', t('dimstyle.mech.cm.pct')]]);
        const ok = el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { dsMechOk: '' } }, t('dimstyle.ok'));
        const up = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { dsMechUpdate: '' } }, t('dimstyle.mech.update'));
        const no = el('button', { type: 'button', className: 'btn-line btn-sm-cc' }, t('dimstyle.cancel'));
        const close = () => { sub.hidden = true; sub.replaceChildren(); };
        const read = () => {
          const q = (k) => sub.querySelector('[data-ds-mech="' + k + '"]');
          const groups = { hole: cleanHole({ ord: q('hord').value, sep: q('hsep').value, sym: q('hsym').value, thru: q('hthru').value, up: q('hup').checked }), thread: cleanThread({ pitch: q('tpitch').checked, dword: q('tdw').value, sep: ' ' }), cm: cleanCm({ size: Number(q('cmsize').value), lines: q('cmlines').checked, over: Number(q('cmover').value), pct: q('cmpct').value === 'pct' }) };
          const base = { fmt: q('fmt').value, mult: q('mult').value, place: q('place').value, dec: q('dec').value === '' ? null : Number(q('dec').value), count: q('count').checked };
          if (q('scope').value === 'style') return cleanMech({ ...base, scope: 'style', hole: cur.hole, thread: cur.thread, cm: cur.cm, styles: { ...(cur.styles || {}), [sel]: groups } });
          return cleanMech({ ...base, ...groups, styles: cur.styles });
        };
        ok.addEventListener('click', () => { doc.meta.mech = read(); doc.touch?.(); close(); say(t('dimstyle.mech.saved')); });
        up.addEventListener('click', () => { doc.meta.mech = read(); doc.touch?.(); const n = updateNotes(doc, true); close(); say(t('hole.updated', { n })); });
        no.addEventListener('click', close);
        const lab = (id, text) => el('label', { htmlFor: id }, text);
        sub.replaceChildren(el('div', { style: 'flex:0 0 100%' }, el('strong', {}, t('dimstyle.mech.title'))), ...f, ...m, ...pl, ...dc, cnt, lab('cc-dsm-count', t('dimstyle.mech.count')), el('br'),
          el('div', { className: 'cc-note', style: 'flex:0 0 100%;margin-top:.6em' }, el('strong', {}, t('dimstyle.mech.hole.title'))), ...ho, ...hs, ...hy, ...ht, hu, lab('cc-dsm-hup', t('dimstyle.mech.hole.up')),
          el('div', { className: 'cc-note', style: 'flex:0 0 100%;margin-top:.6em' }, el('strong', {}, t('dimstyle.mech.thread.title'))), tp, lab('cc-dsm-tpitch', t('dimstyle.mech.thread.pitch')), ...td,
          el('div', { className: 'cc-note', style: 'flex:0 0 100%;margin-top:.6em' }, el('strong', {}, t('dimstyle.mech.cm.title'))), lab('cc-dsm-cmsize', t('dimstyle.mech.cm.size')), cs, cl, lab('cc-dsm-cmlines', t('dimstyle.mech.cm.lines')), lab('cc-dsm-cmover', t('dimstyle.mech.cm.over')), co, ...cp,
          ...scope, el('p', { className: 'cc-note' }, t('dimstyle.mech.note2')), ok, up, no);
        sub.hidden = false;
      },
      apply: () => {
        const ids = [...host.selection];
        if (!ids.length) { say(t('dimstyle.apply.none')); return; }
        const r = applyStyle(doc, ids, sel);
        after(r, t('dimstyle.applied', { n: r.n, name: sel }));
      },
    };

    /** Modify: the Properties panel's dimension fields on a working copy of the style. */
    function modify(name) {
      const base = styleOf(doc, name);
      if (!base || !props?.dimStyleForm) { say(t('dimstyle.err.missing')); return; }
      let working = { ...base };
      const form = props.dimStyleForm(working, (st) => { working = st; });
      const head = el('div', { className: 'cc-plot-head dlg-head-cc' }, el('h2', { className: 'cc-h', id: 'cc-dsm-title' }, t('dimstyle.modify.title', { name })));
      const foot = el('div', { className: 'cc-plot-foot dlg-foot-cc' },
        el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { key: 'cancel' } }, t('dimstyle.cancel')),
        el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { key: 'ok' } }, t('dimstyle.ok')));
      const m = el('dialog', { className: 'cc-dialog cc-ask cc-dsmod', 'aria-labelledby': 'cc-dsm-title', dataset: { dsModify: '' } }, head, el('div', { className: 'cc-ds-form' }, form.el), foot);
      m.addEventListener('keydown', (e) => e.stopPropagation());
      m.addEventListener('click', (e) => {
        const b = e.target.closest('button[data-key]');
        if (!b) return;
        if (b.dataset.key === 'ok') {
          const patch = {};
          for (const k of differences(base, working)) patch[k] = working[k];
          const r = modifyStyle(doc, name, patch);
          after(r, r.changed ? t('dimstyle.modified', { name, n: r.dims }) : t('dimstyle.unchanged', { name }));
        }
        m.close();
      });
      m.addEventListener('close', () => { form.dispose?.(); m.remove(); dlg.querySelector('[data-ds-act="modify"]')?.focus(); });
      root.append(m);
      m.showModal();
    }

    const actions = el('div', { className: 'cc-ds-actions' },
      btn('current', t('dimstyle.act.current'), act.current), btn('new', t('dimstyle.act.new'), act.new), btn('modify', t('dimstyle.act.modify'), act.modify),
      btn('rename', t('dimstyle.act.rename'), act.rename), btn('delete', t('dimstyle.act.delete'), act.delete), btn('compare', t('dimstyle.act.compare'), act.compare),
      btn('mechanical', t('dimstyle.act.mechanical'), act.mechanical, t('dimstyle.act.mechanical.title')), btn('apply', t('dimstyle.act.apply'), act.apply, t('dimstyle.act.apply.title')));
    const dlg = el('dialog', { className: 'cc-dialog cc-ask cc-dsdlg', 'aria-labelledby': 'cc-ds-title', dataset: { dimstyle: '' } },
      el('div', { className: 'cc-plot-head dlg-head-cc' }, el('h2', { className: 'cc-h', id: 'cc-ds-title' }, t('dimstyle.title'))),
      el('div', { className: 'cc-ds-body' }, list, detail, annField, actions, sub, note),
      el('div', { className: 'cc-plot-foot dlg-foot-cc' }, el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { dsClose: '' }, onclick: () => dlg.close() }, t('dimstyle.close'))));
    dlg.addEventListener('keydown', (e) => e.stopPropagation());
    dlg.addEventListener('close', () => { dlg.remove(); focusCommandLine(); done(); });
    render();
    root.append(dlg);
    dlg.showModal();
  });
}
