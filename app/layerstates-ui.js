/* SPDX-License-Identifier: Apache-2.0 */
/**
 * layerstates-ui.js — ORS3.8: layer states in the Layers panel and the Layer manager. The engine is layerstates.js.
 *
 *   buildStatesBar({ doc, el, t, print, manage }) → { el, refresh(), destroy() }
 *        one drop-down: "Layer states", then every saved state (choose one to restore it with the properties last chosen in the
 *        Layer states dialog), then "Save current layers as…" and "Manage states…". manage({ focusName }) opens the dialog.
 *   installLayerStates({ root, doc, host, el, t, print, focusCommandLine }) → sets host.layerStates({ focusName }) → Promise<void>
 *        the Layer states dialog: the list, save (name and note), rename, delete, restore (which properties; turn off layers
 *        that are not in the state). LAYERSTATE opens it.
 *   restoreChoice  { props: [...], offOthers }  what a restore takes now (shared by the drop-down, the dialog and the command)
 */
import { statesOf, getState, saveState, restoreState, renameState, deleteState, planRestore, stateSummary, RESTORE_KEYS, DEFAULT_KEYS } from './layerstates.js';

export const restoreChoice = { props: [...DEFAULT_KEYS], offOthers: false };

/** The sentence that says what a restore did (one text key set, shared by the drop-down, the dialog and the command line). */
export function restoreMessage(t, name, r) {
  let s = t('layerstate.restored', { name, n: r.restored, changed: r.changed });
  if (r.missing.length) s += ' ' + t('layerstate.missing', { n: r.missing.length });
  if (r.off.length) s += ' ' + t('layerstate.turnedoff', { n: r.off.length });
  if (r.kept.length) s += ' ' + t('layerstate.kept', { name: r.kept[0] });
  return s;
}

export function buildStatesBar({ doc, el, t, print = () => {}, manage = () => {} }) {
  const pick = el('select', { className: 'cc-select cc-ls-pick', 'aria-label': t('layerstate.pick'), title: t('layerstate.pick.title'), dataset: { lsPick: '' } });
  const btn = el('button', { type: 'button', className: 'cc-flag cc-ls-manage', title: t('layerstate.manage'), 'aria-label': t('layerstate.manage'), dataset: { lsManage: '' } }, el('i', { className: 'bi bi-bookmarks', 'aria-hidden': 'true' }));
  const wrap = el('div', { className: 'cc-ls', dataset: { layerStateBar: '' } }, el('div', { className: 'cc-lf-row' }, pick, btn));
  function refresh() {
    const list = statesOf(doc);
    pick.replaceChildren(
      el('option', { value: '' }, t('layerstate.pick.head', { n: list.length })),
      ...list.map((s) => el('option', { value: 'r:' + s.name, title: s.description || '' }, t('layerstate.pick.restore', { name: s.name }))),
      el('option', { value: '#save' }, t('layerstate.pick.save')),
      el('option', { value: '#manage' }, t('layerstate.pick.manage')));
    pick.value = '';
  }
  pick.addEventListener('change', () => {
    const v = pick.value;
    pick.value = '';
    if (v === '#save') manage({ focusName: true });
    else if (v === '#manage') manage({});
    else if (v.startsWith('r:')) {
      const name = v.slice(2), r = restoreState(doc, name, restoreChoice);
      print(r.ok ? restoreMessage(t, name, r) : t('layerstate.err.missing', { name }));
    }
  });
  btn.addEventListener('click', () => manage({}));
  const off = doc.on((kind) => { if (kind === 'change' || kind === 'load' || kind === 'layers') refresh(); });
  refresh();
  return { el: wrap, refresh, destroy: off };
}

export function installLayerStates({ root, doc, host, el, t, print, focusCommandLine }) {
  let open = null;
  host.layerStates = ({ focusName = false } = {}) => {
    if (open) { open.focus(); return open.done; }
    let done;
    const promise = new Promise((r) => { done = r; });
    let sel = '';
    const note = el('p', { className: 'cc-note cc-lm-note', role: 'status', 'aria-live': 'polite', dataset: { lsNote: '' } });
    const say = (s) => { note.textContent = s; if (s) print(s); };
    const list = el('div', { className: 'cc-ls-list', role: 'listbox', 'aria-label': t('layerstate.title'), dataset: { lsList: '' } });
    const name = el('input', { type: 'text', className: 'cc-input', maxLength: 255, autocomplete: 'off', 'aria-label': t('layerstate.name'), placeholder: t('layerstate.name.ph'), dataset: { lsName: '' } });
    const desc = el('input', { type: 'text', className: 'cc-input', maxLength: 1000, autocomplete: 'off', 'aria-label': t('layerstate.desc'), placeholder: t('layerstate.desc.ph'), dataset: { lsDesc: '' } });
    const sub = el('div', { className: 'cc-ds-sub', hidden: true, dataset: { lsConfirm: '' } });
    const closeSub = () => { sub.hidden = true; sub.replaceChildren(); };
    const ask = (text, yesLabel, go) => {
      const yes = el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { lsYes: '' }, onclick: () => { closeSub(); go(); } }, yesLabel);
      const no = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { lsNo: '' }, onclick: closeSub }, t('layerstate.cancel'));
      sub.replaceChildren(el('span', {}, text), yes, no); sub.hidden = false; no.focus();
    };
    const props = {};
    const propBox = (k) => {
      const cb = el('input', { type: 'checkbox', checked: restoreChoice.props.includes(k), dataset: { lsProp: k } });
      cb.addEventListener('change', () => { restoreChoice.props = RESTORE_KEYS.filter((x) => (x === k ? cb.checked : restoreChoice.props.includes(x))); showPreview(); });
      props[k] = cb;
      return el('label', { className: 'cc-ls-prop' }, cb, ' ', t('layerstate.prop.' + k));
    };
    const offBox = el('input', { type: 'checkbox', checked: restoreChoice.offOthers, dataset: { lsOff: '' } });
    offBox.addEventListener('change', () => { restoreChoice.offOthers = offBox.checked; showPreview(); });
    const previewEl = el('span', { className: 'cc-note', dataset: { lsPreview: '' } });
    function showPreview() {
      const p = sel ? planRestore(doc, sel, restoreChoice) : null;
      previewEl.textContent = p ? t('layerstate.preview', { changed: p.changed, missing: p.missing.length }) : '';
    }
    const btn = (key, icon, label, onclick, cls = 'btn-line') => el('button', { type: 'button', className: cls + ' btn-sm-cc', dataset: { lsAct: key }, onclick }, el('i', { className: 'bi bi-' + icon, 'aria-hidden': 'true' }), ' ', label);   // i18n-ignore: icon class
    const bRestore = btn('restore', 'arrow-counterclockwise', t('layerstate.act.restore'), () => doRestore(), 'btn-plot');
    const bRename = btn('rename', 'pencil', t('layerstate.act.rename'), () => doRename());
    const bDelete = btn('delete', 'x-lg', t('layerstate.act.delete'), () => doDelete(), 'btn-line btn-danger');
    const bSave = btn('save', 'bookmark-plus', t('layerstate.act.save'), () => doSave(), 'btn-plot');

    function render() {
      const states = statesOf(doc);
      if (sel && !getState(doc, sel)) sel = '';
      list.replaceChildren(...states.map((s) => {
        const sm = stateSummary(s);
        const row = el('button', { type: 'button', role: 'option', className: 'cc-ls-item' + (s.name === sel ? ' is-sel' : ''), 'aria-selected': String(s.name === sel), dataset: { lsItem: s.name } },
          el('strong', {}, s.name), el('span', { className: 'cc-note' }, t('layerstate.item', { n: sm.layers, frozen: sm.frozen, locked: sm.locked })), ...(s.description ? [el('span', { className: 'cc-note' }, s.description)] : []));
        row.addEventListener('click', () => { sel = s.name; name.value = s.name; desc.value = s.description || ''; render(); });
        row.addEventListener('dblclick', () => { sel = s.name; doRestore(); });
        return row;
      }));
      if (!states.length) list.append(el('p', { className: 'cc-note', dataset: { lsNone: '' } }, t('layerstate.none')));
      for (const b of [bRestore, bRename, bDelete]) b.disabled = !sel;
      showPreview();
    }
    function doSave() {
      closeSub();
      const n = name.value.trim();
      if (!n) { say(t('layerstate.err.name')); name.focus(); return; }
      const go = (overwrite) => {
        const r = saveState(doc, n, { description: desc.value, overwrite });
        if (!r.ok) { say(t('layerstate.err.' + r.error, { name: r.name || n })); return; }
        sel = r.name; say(t(r.replaced ? 'layerstate.replaced' : 'layerstate.saved', { name: r.name, n: r.n })); render();
      };
      const ex = getState(doc, n);
      if (ex) ask(t('layerstate.replace.ask', { name: ex.name }), t('layerstate.replace.yes'), () => go(true)); else go(false);
    }
    function doRestore() {
      closeSub();
      if (!sel) return;
      const r = restoreState(doc, sel, restoreChoice);
      say(r.ok ? restoreMessage(t, sel, r) : t('layerstate.err.missing', { name: sel }));
      render();
    }
    function doRename() {
      closeSub();
      const to = name.value.trim();
      if (!sel || !to) { say(t('layerstate.err.name')); return; }
      const from = sel;
      if (!renameState(doc, from, to)) { say(t('layerstate.err.taken', { name: to })); return; }
      sel = to; say(t('layerstate.renamed', { from, to })); render();
    }
    function doDelete() {
      closeSub();
      if (!sel) return;
      const n = sel;
      ask(t('layerstate.delete.ask', { name: n }), t('layerstate.delete.yes'), () => { deleteState(doc, n); sel = ''; name.value = ''; desc.value = ''; say(t('layerstate.deleted', { name: n })); render(); });
    }
    for (const inp of [name, desc]) inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); doSave(); } else if (e.key === 'Escape') { e.preventDefault(); dlg.close(); } });

    const dlg = el('dialog', { className: 'cc-dialog cc-ask cc-lsdlg', 'aria-labelledby': 'cc-ls-title', dataset: { layerStates: '' } },
      el('div', { className: 'cc-plot-head dlg-head-cc' }, el('h2', { className: 'cc-h', id: 'cc-ls-title' }, t('layerstate.title'))),
      el('div', { className: 'cc-lm-body' },
        list,
        el('div', { className: 'cc-ls-form' },
          el('label', { className: 'cc-lf-field' }, el('span', {}, t('layerstate.name')), name),
          el('label', { className: 'cc-lf-field' }, el('span', {}, t('layerstate.desc')), desc),
          el('div', { className: 'cc-lf-actions' }, bSave, bRename, bDelete)),
        el('fieldset', { className: 'cc-ls-restore' },
          el('legend', { className: 'cc-note' }, t('layerstate.restore.legend')),
          el('div', { className: 'cc-ls-props' }, ...RESTORE_KEYS.map(propBox)),
          el('label', { className: 'cc-ls-prop' }, offBox, ' ', t('layerstate.offothers')),
          el('div', { className: 'cc-lf-actions' }, bRestore, previewEl)),
        sub, note),
      el('div', { className: 'cc-plot-foot dlg-foot-cc' }, el('span', { className: 'cc-note' }, t('layerstate.hint')), el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { lsClose: '' }, onclick: () => dlg.close() }, t('layerstate.close'))));
    dlg.addEventListener('keydown', (e) => e.stopPropagation());
    let queued = false;
    const off = doc.on((kind) => {   // undo or a layer tool: the list and the preview follow the drawing
      if (kind !== 'layers' && kind !== 'change' && kind !== 'load') return;
      if (queued) return;
      queued = true;
      queueMicrotask(() => { queued = false; if (dlg.open) render(); });
    });
    dlg.addEventListener('close', () => { off(); open = null; dlg.remove(); focusCommandLine(); done(); });
    render();
    root.append(dlg);
    dlg.showModal();
    (focusName || !statesOf(doc).length ? name : list.querySelector('button') || name).focus();
    open = { focus: () => name.focus(), done: promise };
    return promise;
  };
}
