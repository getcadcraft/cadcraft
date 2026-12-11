/* SPDX-License-Identifier: Apache-2.0 */
/**
 * laywalk-ui.js — MW.24 LAYWALK: the layer walk window. Not modal: the command line, zoom and pan keep working while it is open.
 *
 *   installLayerWalk({ root, doc, host, view, engine, el, t, print, focusCommandLine }) → sets host.layerWalk() and host.layerWalkMark(names)
 *
 * The list shows every layer with its object count; Up / Down walk (the drawing shows that one layer), Ctrl/Cmd or Shift click and
 * Shift+arrows pick several. The walk is a view override (view.setPeek): the layer table, the undo steps and the file are not touched.
 * "Restore on exit" (on) drops the override on close; off, the shown layers are turned on and the others off as one undo step.
 * Engine: laywalk.js.
 */
import { layerCounts, matchLayers, walkSet, applyKeep, purgeable, purgeLayers } from './laywalk.js';

export function installLayerWalkUi({ root, doc, host, view, engine, el, t, print, focusCommandLine }) {
  let open = null;
  host.layerWalk = () => {
    if (open) { open.focus(); return; }
    let shown = [];          // layer names the walk shows, in list order
    let anchor = null;       // the row a Shift range starts from
    let ticked = new Set();  // empty layers ticked for Purge
    let filter = '';
    const note = el('p', { className: 'cc-note', role: 'status', 'aria-live': 'polite', dataset: { lwNote: '' } });
    const say = (s) => { note.textContent = s; if (s) print(s); };
    const list = el('div', { className: 'cc-lw-list', role: 'listbox', 'aria-multiselectable': 'true', tabIndex: 0, 'aria-label': t('laywalk.title'), dataset: { lwList: '' } });
    const filt = el('input', { type: 'text', className: 'cc-input', autocomplete: 'off', 'aria-label': t('laywalk.filter'), placeholder: t('laywalk.filter.ph'), dataset: { lwFilter: '' } });
    const restore = el('input', { type: 'checkbox', checked: true, dataset: { lwRestore: '' } });
    const bSel = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { lwSelect: '' } }, t('laywalk.select'));
    const bPurge = el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-danger', dataset: { lwPurge: '' } }, t('laywalk.purge'));
    const bClose = el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { lwClose: '' } }, t('laywalk.close'));

    const names = () => [...doc.layers.keys()];
    const visibleNames = () => matchLayers(names(), filter);
    const apply = () => { view.setPeek(shown.length ? walkSet(shown) : null); };
    const show = (arr, keepAnchor) => {
      const have = new Set(names());
      shown = names().filter((n) => arr.includes(n) && have.has(n));
      if (!keepAnchor) anchor = shown[shown.length - 1] ?? anchor;
      apply(); render();
    };

    function render() {
      const counts = layerCounts(doc), empty = new Set(purgeable(doc));
      for (const n of [...ticked]) if (!empty.has(n)) ticked.delete(n);
      shown = shown.filter((n) => doc.layers.has(n));
      const rows = visibleNames().map((n) => {
        const c = counts.get(n) || { model: 0, blocks: 0, sheets: 0 };
        const isEmpty = c.model + c.blocks + c.sheets === 0;
        const tick = el('input', { type: 'checkbox', checked: ticked.has(n), disabled: !empty.has(n), tabIndex: -1, 'aria-label': t('laywalk.tick', { layer: n }), dataset: { lwTick: n } });
        tick.addEventListener('click', (e) => e.stopPropagation());
        tick.addEventListener('change', () => { if (tick.checked) ticked.add(n); else ticked.delete(n); bPurge.disabled = !ticked.size; });
        const row = el('div', { role: 'option', className: 'cc-lw-item' + (shown.includes(n) ? ' is-sel' : '') + (isEmpty ? ' is-empty' : ''), 'aria-selected': String(shown.includes(n)), dataset: { lwItem: n, lwCount: String(c.model), lwEmpty: isEmpty ? '1' : '0' } },
          tick, el('span', { className: 'cc-lw-name' }, n),
          el('span', { className: 'cc-note' }, t('laywalk.count', { n: c.model, blocks: c.blocks, sheets: c.sheets }) + (isEmpty ? ' · ' + t('laywalk.empty') : '')));
        row.addEventListener('click', (e) => pick(n, e));
        return row;
      });
      list.replaceChildren(...rows);
      if (!rows.length) list.append(el('p', { className: 'cc-note' }, t('laywalk.nomatch')));
      bPurge.disabled = !ticked.size;
      note.textContent = shown.length ? t('laywalk.shown', { n: shown.length, list: shown.slice(0, 4).join(', ') + (shown.length > 4 ? ' …' : '') }) : t('laywalk.none');
    }
    function pick(n, e) {
      const vis = visibleNames();
      if (e.shiftKey && anchor && vis.includes(anchor)) {
        const a = vis.indexOf(anchor), b = vis.indexOf(n);
        show(vis.slice(Math.min(a, b), Math.max(a, b) + 1), true);
      } else if (e.ctrlKey || e.metaKey) {
        show(shown.includes(n) ? shown.filter((x) => x !== n) : [...shown, n]);
        anchor = n;
      } else { anchor = n; show([n]); }
      list.focus();
    }
    function step(dir, extend) {
      const vis = visibleNames();
      if (!vis.length) return;
      const cur = anchor && vis.includes(anchor) ? vis.indexOf(anchor) : -1;
      const next = vis[Math.max(0, Math.min(vis.length - 1, cur < 0 ? (dir > 0 ? 0 : vis.length - 1) : cur + dir))];
      if (extend && cur >= 0) { const set = new Set(shown); set.add(next); shown = names().filter((x) => set.has(x)); anchor = next; apply(); render(); }
      else { anchor = next; show([next]); }
      list.querySelector('[data-lw-item="' + CSS.escape(next) + '"]')?.scrollIntoView?.({ block: 'nearest' });
    }
    list.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); step(e.key === 'ArrowDown' ? 1 : -1, e.shiftKey); }
      else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); const v = visibleNames(); if (v.length) { anchor = v[e.key === 'Home' ? 0 : v.length - 1]; show([anchor]); } }
    });
    filt.addEventListener('input', () => { filter = filt.value; render(); });
    filt.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); list.focus(); step(1, false); } });
    bSel.addEventListener('click', () => { engine.run('LAYWALKSEL'); });
    bPurge.addEventListener('click', () => {
      const r = purgeLayers(doc, [...ticked]);
      ticked = new Set();
      say(t('laywalk.purged', { n: r.purged.length }));
      show(shown, true);
      list.focus();
    });

    function close() {
      if (!panel.isConnected) return;
      if (restore.checked || !shown.length) { view.setPeek(null); }
      else {
        const { changed, plan } = applyKeep(doc, shown);
        view.setPeek(null);
        print(t('laywalk.kept', { on: plan.on.length, off: plan.off.length }));
        void changed;
      }
      off(); open = null; panel.remove(); focusCommandLine();
    }
    bClose.addEventListener('click', close);
    const panel = el('div', { className: 'cc-laywalk', role: 'dialog', 'aria-label': t('laywalk.title'), dataset: { layWalk: '' } },
      el('div', { className: 'cc-lw-head' }, el('strong', {}, t('laywalk.title'))),
      filt, list,
      el('div', { className: 'cc-lf-actions' }, bSel, bPurge),
      el('label', { className: 'cc-ls-prop', title: t('laywalk.restore.title') }, restore, ' ', t('laywalk.restore')),
      note,
      el('div', { className: 'cc-lf-actions' }, el('span', { className: 'cc-note' }, t('laywalk.hint')), bClose));
    // keys typed in the window stay in the window (the drawing's shortcuts and the command line do not see them); Esc closes it
    panel.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      if (e.key !== 'F1') e.stopPropagation();
    });
    let queued = false;
    const off = doc.on((kind) => {   // the list follows the drawing (undo, new objects, layer changes)
      if (kind !== 'layers' && kind !== 'change' && kind !== 'load') return;
      if (queued) return;
      queued = true;
      queueMicrotask(() => { queued = false; if (panel.isConnected) { const was = shown.length; render(); if (shown.length !== was) apply(); } });
    });
    render();
    root.append(panel);
    list.focus();
    open = { focus: () => list.focus(), mark: (arr) => { filt.value = ''; filter = ''; show(arr); } };
  };
  host.layerWalkMark = (arr) => { if (!open) host.layerWalk(); open.mark(arr); };
}
