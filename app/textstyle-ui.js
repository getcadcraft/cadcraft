/* SPDX-License-Identifier: Apache-2.0 */
/**
 * textstyle-ui.js — the Text Style dialog (0.9 FX.92; command STYLE). The styles are textstyles.js's (DOM-free): the list with
 * the text that uses each, Set current, New…, Delete, and the font, height, width factor and oblique angle of the picked style
 * (a change lands when the field is left, and the text that uses the style follows, in one undo step), and Apply to the
 * selected text. The font is picked from font-picker.js's dropdown (the whole list: built-in, SHX fonts in the drawing, common fonts, this
 * computer's, and Other… for any name); a name the computer lacks falls back to the built-in face.
 *
 *   installTextStyles({ root, doc, host, el, t, print, focusCommandLine })  sets host.textStyleManager() → Promise<void>
 */
import { listStyles, currentName, styleOf, setCurrent, newStyle, modifyStyle, deleteStyle, applyStyle, makeUsersAnnotative, usersNotAnnotative } from './textstyles.js';
import { familyOf } from './font.js';
import { createFontPicker } from './font-picker.js';
import { deg, rad } from './geom.js';
import { typedNumber } from './decimalcomma.js';
const fmt = (n) => (Math.abs(n) < 1e-10 ? '0' : Number(n.toFixed(4)).toString());

export function installTextStyles({ root, doc, host, el, t, print, focusCommandLine }) {
  const why = (r) => t('tstyle.err.' + r.error, { uses: r.uses });
  host.textStyleManager = () => new Promise((done) => {
    let sel = currentName(doc);
    const list = el('ul', { className: 'cc-ds-list', role: 'listbox', 'aria-label': t('tstyle.list'), dataset: { tsList: '' } });
    const note = el('p', { className: 'cc-note', role: 'status', 'aria-live': 'polite', dataset: { tsNote: '' } });
    const say = (s) => { note.textContent = s; print(s); };
    const sample = el('p', { className: 'cc-ts-sample', dataset: { tsSample: '' } }, t('tstyle.sample'));
    const field = (key, label, input) => el('label', { className: 'cc-ts-field' }, el('span', {}, label), input);
    const fontPick = createFontPicker({ el, t, value: '', builtinValue: '', label: t('tstyle.font'), id: 'cc-ts-fontpick', hook: 'tsFont', onPick: (v) => change({ font: v }) });
    const fontField = el('div', { className: 'cc-ts-field', role: 'group', 'aria-labelledby': 'cc-ts-fontlbl' }, el('span', { id: 'cc-ts-fontlbl' }, t('tstyle.font')), fontPick.root);
    const hIn = el('input', { type: 'text', inputMode: 'decimal', className: 'cc-input', dataset: { tsHeight: '' }, title: t('tstyle.height.title') });
    const wIn = el('input', { type: 'text', inputMode: 'decimal', className: 'cc-input', dataset: { tsWidth: '' } });
    const oIn = el('input', { type: 'text', inputMode: 'decimal', className: 'cc-input', dataset: { tsOblique: '' } });
    const annIn = el('input', { type: 'checkbox', id: 'cc-ts-ann', dataset: { tsAnn: '' } });   // MW.568
    const annField = el('label', { className: 'cc-ts-field', title: t('tstyle.ann.title') }, annIn, el('span', {}, t('tstyle.ann')));
    const num = (v) => { const n = typedNumber(v); return Number.isFinite(n) ? n : NaN; };
    const btn = (key, label, fn, title = '') => el('button', { type: 'button', className: 'btn-line btn-sm-cc' + (key === 'delete' ? ' btn-danger' : ''), dataset: { tsAct: key }, title, onclick: () => fn() }, label);
    const sub = el('div', { className: 'cc-ds-sub', hidden: true });

    function render() {
      const rows = listStyles(doc);
      if (!rows.some((r) => r.name === sel)) sel = currentName(doc);
      list.replaceChildren(...rows.map((r) => {
        const li = el('li', { role: 'option', 'aria-selected': String(r.name === sel), tabIndex: 0, className: 'cc-ds-row' + (r.name === sel ? ' is-sel' : ''), dataset: { tsName: r.name } },
          el('span', { className: 'cc-ds-name' }, r.name),
          r.current ? el('span', { className: 'cc-al-tag' }, t('tstyle.current')) : null,
          r.ann ? el('span', { className: 'cc-al-tag', title: t('tstyle.ann.mark'), dataset: { tsAnnMark: '' } }, 'A') : null,
          el('span', { className: 'cc-note' }, t('tstyle.uses', { n: r.uses })));
        li.addEventListener('click', () => { sel = r.name; render(); });
        li.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sel = r.name; render(); } e.stopPropagation(); });
        return li;
      }));
      const st = styleOf(doc, sel) || {};
      fontPick.setValue(st.font || '');
      hIn.value = st.h ? fmt(st.h) : '0'; wIn.value = fmt(st.wf || 1); oIn.value = fmt(deg(st.obl || 0));
      annIn.checked = !!st.ann;
      sample.style.fontFamily = familyOf(st.font) || '';
      sample.style.fontStyle = st.obl ? 'italic' : '';
    }
    const after = (r, ok) => { if (r.error) say(why(r)); else if (ok) say(ok); render(); };
    function change(patch) { const r = modifyStyle(doc, sel, patch); after(r, r.n ? t('tstyle.modified', { name: sel, n: r.n }) : ''); }
    annIn.addEventListener('change', () => {   // MW.568: turning it on for a style in use asks once; turning it off never changes objects
      const on = annIn.checked, name = sel;
      const r = modifyStyle(doc, name, { ann: on });
      after(r, '');
      const n = on && !r.error ? usersNotAnnotative(doc, name) : 0;
      if (!n) return;
      const yes = el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { tsAnnYes: '' } }, t('tstyle.ann.yes'));
      const no = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { tsAnnNo: '' } }, t('tstyle.ann.no'));
      const close = () => { sub.hidden = true; sub.replaceChildren(); };
      yes.addEventListener('click', () => { const m = makeUsersAnnotative(doc, name); close(); say(t('tstyle.ann.done', { n: m.n || 0 })); render(); });
      no.addEventListener('click', close);
      sub.replaceChildren(el('p', { dataset: { tsAnnAsk: '' } }, t('tstyle.ann.ask', { n })), yes, no);
      sub.hidden = false; yes.focus();
    });
    hIn.addEventListener('change', () => { const v = num(hIn.value); if (v >= 0) change({ h: v }); else render(); });
    wIn.addEventListener('change', () => { const v = num(wIn.value); if (v >= 0.1 && v <= 10) change({ wf: v }); else render(); });
    oIn.addEventListener('change', () => { const v = num(oIn.value); if (Math.abs(v) <= 85) change({ obl: rad(v) }); else render(); });

    function ask(label, go) {
      const input = el('input', { type: 'text', className: 'cc-input', maxLength: 255, 'aria-label': label, dataset: { tsInput: '' } });
      const ok = el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { tsOk: '' } }, t('tstyle.ok'));
      const cancel = el('button', { type: 'button', className: 'btn-line btn-sm-cc' }, t('tstyle.cancel'));
      const close = () => { sub.hidden = true; sub.replaceChildren(); };
      const run = () => { const v = input.value.trim(); if (!v) return; close(); go(v); };
      ok.addEventListener('click', run); cancel.addEventListener('click', close);
      input.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); run(); } else if (e.key === 'Escape') { e.preventDefault(); close(); } });
      sub.replaceChildren(el('label', {}, label), input, ok, cancel);
      sub.hidden = false; input.focus();
    }
    const act = {
      current: () => { const r = setCurrent(doc, sel); after(r, t('tstyle.now_current', { name: sel })); },
      new: () => ask(t('tstyle.new.name'), (name) => { const r = newStyle(doc, name, sel); if (!r.error) sel = r.name; after(r, t('tstyle.made', { name })); }),
      delete: () => { const r = deleteStyle(doc, sel); after(r, t('tstyle.deleted', { name: sel })); },
      apply: () => {
        const ids = [...host.selection];
        if (!ids.length) { say(t('tstyle.apply.none')); return; }
        const r = applyStyle(doc, ids, sel);
        after(r, t('tstyle.applied', { n: r.n, name: sel }));
      },
    };
    const dlg = el('dialog', { className: 'cc-dialog cc-ask cc-dsdlg', 'aria-labelledby': 'cc-ts-title', dataset: { textStyle: '' } },
      el('div', { className: 'cc-plot-head dlg-head-cc' }, el('h2', { className: 'cc-h', id: 'cc-ts-title' }, t('tstyle.title'))),
      el('div', { className: 'cc-ds-body' }, list,
        el('div', { className: 'cc-ts-form' }, fontField, field('h', t('tstyle.height'), hIn), field('w', t('tstyle.width'), wIn), field('o', t('tstyle.oblique'), oIn), annField, sample),
        el('div', { className: 'cc-ds-actions' }, btn('current', t('tstyle.act.current'), act.current), btn('new', t('tstyle.act.new'), act.new), btn('delete', t('tstyle.act.delete'), act.delete), btn('apply', t('tstyle.act.apply'), act.apply, t('tstyle.act.apply.title'))),
        sub, note),
      el('div', { className: 'cc-plot-foot dlg-foot-cc' }, el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { tsClose: '' }, onclick: () => dlg.close() }, t('tstyle.close'))));
    dlg.addEventListener('keydown', (e) => e.stopPropagation());
    dlg.addEventListener('close', () => { dlg.remove(); focusCommandLine(); done(); });
    render();
    root.append(dlg);
    dlg.showModal();
  });
}
