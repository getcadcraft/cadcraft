/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ucsman-ui.js — UCSMAN (MW.1203): the dialog of saved coordinate systems. It works on doc.ucsNamed through the same functions as
 * the UCS command's Named options (ucs.js saveNamed, restoreNamed, renameNamed, deleteNamed), so a system saved here is there for
 * UCS NA Restore and the reverse. Pointing at or focusing a row shows that system's axes in the drawing (view.state.ucsPreview, a
 * transient the view draws, never an object); it is removed when the dialog closes by any door.
 *
 *   installUcsMan({ root, doc, host, view, engine, el, t, print, focusCommandLine, fmtL, fmtA }) → sets host.ucsMan({ focusName }) → Promise<void>
 */
import { findNamed, saveNamed, restoreNamed, renameNamed, deleteNamed, setUcs, cleanUcs, ucsData, UCS_NAME_RE } from './ucs.js';
import { afterUcs } from './commands.js';
import { normAngle, deg } from './geom.js';

const same = (a, b) => {
  const p = ucsData(a) || { x: 0, y: 0, ang: 0 }, q = ucsData(b) || { x: 0, y: 0, ang: 0 };
  const d = Math.abs(normAngle(p.ang) - normAngle(q.ang));
  return Math.abs(p.x - q.x) < 1e-9 && Math.abs(p.y - q.y) < 1e-9 && Math.min(d, 2 * Math.PI - d) < 1e-9;
};

/** The rows of the list: World, Previous (when there is one), then every saved system. Pure; tested in Node. */
export function ucsRows(doc) {
  const rows = [{ kind: 'world', key: '#world', ucs: null }];
  const prev = doc.ucsPrev?.length ? doc.ucsPrev[doc.ucsPrev.length - 1] : undefined;
  if (prev !== undefined) rows.push({ kind: 'prev', key: '#prev', ucs: prev ? ucsData(prev) : null });
  for (const n of doc.ucsNamed || []) rows.push({ kind: 'named', key: n.name, name: n.name, ucs: cleanUcs(n) });
  const cur = doc.ucs || null;
  let found = false;
  for (const r of rows) { r.current = !found && (r.kind === 'named' || r.kind === 'world') && same(cur, r.ucs) && (found = true); }
  return rows;
}

export function installUcsMan({ root, doc, host, view, engine, el, t, print, focusCommandLine, fmtL, fmtA }) {
  let open = null;
  host.ucsMan = ({ focusName = false } = {}) => {
    if (open) { open.focus(); return open.done; }
    let done;
    const promise = new Promise((r) => { done = r; });
    let sel = '';
    const note = el('p', { className: 'cc-note cc-lm-note', role: 'status', 'aria-live': 'polite', dataset: { umNote: '' } });
    const say = (s) => { note.textContent = s; if (s) print(s); };
    const list = el('div', { className: 'cc-ls-list', role: 'listbox', 'aria-label': t('ucsman.list'), dataset: { umList: '' } });
    const name = el('input', { type: 'text', className: 'cc-input', maxLength: 255, autocomplete: 'off', 'aria-label': t('ucsman.name'), placeholder: t('ucsman.name.ph'), dataset: { umName: '' } });
    const sub = el('div', { className: 'cc-ds-sub', hidden: true, dataset: { umConfirm: '' } });
    const closeSub = () => { sub.hidden = true; sub.replaceChildren(); };
    const ask = (text, yesLabel, go) => {
      const yes = el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { umYes: '' }, onclick: () => { closeSub(); go(); } }, yesLabel);
      const no = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { umNo: '' }, onclick: closeSub }, t('ucsman.cancel'));
      sub.replaceChildren(el('span', {}, text), yes, no); sub.hidden = false; no.focus();
    };
    const preview = (u) => { view.state.ucsPreview = u === undefined ? null : { x: u ? u.x : 0, y: u ? u.y : 0, ang: u ? u.ang : 0 }; view.invalidate(); };
    const clearPreview = () => { view.state.ucsPreview = null; view.invalidate(); };
    const btn = (key, label, onclick, cls = 'btn-line') => el('button', { type: 'button', className: cls + ' btn-sm-cc', dataset: { umAct: key }, onclick }, label);
    const bCur = btn('current', t('ucsman.act.current'), () => doCurrent(), 'btn-plot');
    const bSave = btn('save', t('ucsman.act.save'), () => doSave(), 'btn-plot');
    const bRename = btn('rename', t('ucsman.act.rename'), () => doRename());
    const bDelete = btn('delete', t('ucsman.act.delete'), () => doDelete(), 'btn-line btn-danger');
    const rowOf = (key) => ucsRows(doc).find((r) => r.key === key);

    function describe(r) {
      const u = r.ucs || { x: 0, y: 0, ang: 0 };
      return t('ucsman.row', { x: fmtL(u.x), y: fmtL(u.y), ang: fmtA ? fmtA(deg(normAngle(u.ang))) : String(Math.round(deg(normAngle(u.ang)) * 1000) / 1000) + '°' });
    }
    function render() {
      const rows = ucsRows(doc);
      if (sel && !rows.some((r) => r.key === sel)) sel = '';
      list.replaceChildren(...rows.map((r) => {
        const label = r.kind === 'world' ? t('ucsman.world') : r.kind === 'prev' ? t('ucsman.previous') : r.name;
        const row = el('button', { type: 'button', role: 'option', className: 'cc-ls-item' + (r.key === sel ? ' is-sel' : '') + (r.current ? ' is-current' : ''), 'aria-selected': String(r.key === sel), dataset: { umItem: r.key } },
          el('strong', {}, label + (r.current ? ' ✓' : '')), el('span', { className: 'cc-note' }, describe(r) + (r.current ? ' — ' + t('ucsman.current') : '')));
        row.addEventListener('click', () => { sel = r.key; if (r.kind === 'named') name.value = r.name; render(); });
        row.addEventListener('dblclick', () => { sel = r.key; doCurrent(); });
        row.addEventListener('mouseenter', () => preview(r.ucs));
        row.addEventListener('focus', () => preview(r.ucs));
        row.addEventListener('mouseleave', clearPreview);
        row.addEventListener('blur', clearPreview);
        return row;
      }));
      if (!(doc.ucsNamed || []).length) list.append(el('p', { className: 'cc-note', dataset: { umNone: '' } }, t('ucsman.none')));
      const r = sel ? rowOf(sel) : null;
      bCur.disabled = !r; bRename.disabled = !r || r.kind !== 'named'; bDelete.disabled = !r || r.kind !== 'named';
    }
    function changed() { host.ucsChanged?.(); render(); }
    function doCurrent() {
      closeSub();
      const r = sel ? rowOf(sel) : null;
      if (!r) return;
      if (r.kind === 'world') setUcs(doc, null);
      else if (r.kind === 'prev') { if (!doc.ucsPrev?.length) return; setUcs(doc, doc.ucsPrev.pop(), { remember: false }); }
      else restoreNamed(doc, r.name);
      afterUcs({ doc, host, print, engine });
      render();
    }
    function doSave() {
      closeSub();
      const n = name.value.trim();
      if (!n || !UCS_NAME_RE.test(n)) { say(t('ucsman.err.name')); name.focus(); return; }
      const go = () => { const r = saveNamed(doc, n); if (!r.ok) { say(t('ucsman.err.name')); return; } sel = r.name; say(t('cmd.ucs.saved', { name: r.name })); render(); };
      if (findNamed(doc, n) >= 0) ask(t('ucsman.replace.ask', { name: n }), t('ucsman.replace.yes'), go); else go();
    }
    function doRename() {
      closeSub();
      const r = sel ? rowOf(sel) : null;
      const to = name.value.trim();
      if (!r || r.kind !== 'named') return;
      if (!to) { say(t('ucsman.err.name')); name.focus(); return; }
      const res = renameNamed(doc, r.name, to);
      if (!res.ok) { say(t(res.error === 'taken' ? 'ucsman.err.taken' : 'ucsman.err.name', { name: to })); return; }
      sel = res.name; say(t('ucsman.renamed', { from: r.name, to: res.name })); render();
    }
    function doDelete() {
      closeSub();
      const r = sel ? rowOf(sel) : null;
      if (!r || r.kind !== 'named') return;
      ask(t('ucsman.delete.ask', { name: r.name }), t('ucsman.delete.yes'), () => { deleteNamed(doc, r.name); sel = ''; name.value = ''; say(t('cmd.ucs.deleted', { name: r.name })); clearPreview(); changed(); });
    }
    name.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); doSave(); } else if (e.key === 'Escape') { e.preventDefault(); dlg.close(); } });

    const dlg = el('dialog', { className: 'cc-dialog cc-ask cc-lsdlg', 'aria-labelledby': 'cc-um-title', dataset: { ucsMan: '' } },
      el('div', { className: 'cc-plot-head dlg-head-cc' }, el('h2', { className: 'cc-h', id: 'cc-um-title' }, t('ucsman.title'))),
      el('div', { className: 'cc-lm-body' },
        list,
        el('div', { className: 'cc-ls-form' },
          el('label', { className: 'cc-lf-field' }, el('span', {}, t('ucsman.name')), name),
          el('div', { className: 'cc-lf-actions' }, bCur, bSave, bRename, bDelete)),
        sub, note),
      el('div', { className: 'cc-plot-foot dlg-foot-cc' }, el('span', { className: 'cc-note' }, t('ucsman.hint')), el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { umClose: '' }, onclick: () => dlg.close() }, t('ucsman.close'))));
    dlg.addEventListener('keydown', (e) => e.stopPropagation());
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });   // a click outside
    const off = doc.on((kind) => { if (kind === 'change' || kind === 'load') queueMicrotask(() => { if (dlg.open) render(); }); });
    dlg.addEventListener('close', () => { off(); open = null; clearPreview(); dlg.remove(); focusCommandLine(); done(); });
    dlg.addEventListener('cancel', clearPreview);
    render();
    root.append(dlg);
    dlg.showModal();
    (focusName ? name : list.querySelector('button') || name).focus();
    if (focusName) clearPreview();
    open = { focus: () => name.focus(), done: promise };
    return promise;
  };
}
