/* SPDX-License-Identifier: Apache-2.0 */
/**
 * layer-ui.js — the Layer manager dialog (0.9.1; commands LAYER / LA; asked by email: "one icon that opens a dialog box, that
 * takes care of all layer work"). One table with every layer: status (current), name (type to rename), on, freeze, lock,
 * plot, colour, linetype, lineweight and "frozen in new viewports"; above it New layer, Delete, Set current and a search box.
 * Every change is the document's own (doc.setLayer / layertools.js deleteLayer), and the Layers panel follows because it
 * listens to the same document. The dialog runs inside the LAYER command, so the engine squashes a visit into ONE undo step. The panel stays; this is the same work in one place.
 *
 *   layerRows(doc, needle)   the table's rows, DOM-free: [{ name, current, on, frozen, locked, plot, color, linetype, lineweight, newVpFrozen, objects }]
 *   nextLayerName(doc)       "Layer 2" for a drawing with layer 0 only: the layers there are + 1, raised until no layer has the name
 *   layerRefusal(doc, name, patch)  why a change cannot be made (a key under layermgr.err.*), or null
 *   installLayerManager({ root, doc, host, el, t, print, focusCommandLine, swatch, toHex6, nearestBasic, colorLabel })
 *                            sets host.layerManager() → Promise<void>
 */
import { deleteLayer } from './layertools.js';
import { newLayerName } from './layernames.js';
import { BLEND_MODES } from './vectorfx/blend.js';   // VX.6
import { colorButton } from './color-dialog.js';   // FX.843
import { bookOf, bookLabel } from './book-color.js';   // FX.860
import { matchingLayers, getActive, onActive } from './layerfilters.js';   // ORS2.2
import { buildFilterBar } from './layerfilters-ui.js';
import { buildStatesBar } from './layerstates-ui.js';   // ORS3.8
import { activeNamedTable, styleNames } from './stb.js';   // ORS3.2: a Plot style column while a named table is in use
import { linetypeNames, LINEWEIGHTS, ltLabel, lwLabel } from './linetypes.js';
import { overrideCells, clearAllButton, keysFor } from './vplayer-ovr-ui.js';   // MW.198

const sortLayers = (a, b) => (a.name === '0' ? -1 : b.name === '0' ? 1 : a.name.localeCompare(b.name, undefined, { numeric: true }));

/** How many objects sit on each layer: model, sheets and block definitions. */
export function layerCounts(doc) {
  const n = new Map();
  const add = (e) => n.set(e.layer, (n.get(e.layer) || 0) + 1);
  for (const map of [doc.model, ...doc.layouts.map((x) => x.entities)]) for (const e of map.values()) add(e);
  for (const b of doc.blocks.values()) for (const e of b.entities) add(e);
  return n;
}

export function layerRows(doc, needle = '', filter = null) {   // ORS2.2: filter = a saved filter's name (layerfilters.js)
  const q = String(needle || '').trim().toLowerCase(), counts = layerCounts(doc), inFilter = filter ? new Set(matchingLayers(doc, filter)) : null;
  return [...doc.layers.values()].sort(sortLayers).filter((l) => (!q || l.name.toLowerCase().includes(q)) && (!inFilter || inFilter.has(l.name))).map((l) => ({
    name: l.name, current: l.name === doc.current.layer, on: l.on !== false, frozen: !!l.frozen, locked: !!l.locked, plot: l.plot !== false,
    pstyle: l.pstyle || '', color: l.color, ...(bookOf(l) ? { bookColor: l.bookColor } : {}), linetype: l.linetype || 'Continuous', lineweight: Number.isFinite(l.lineweight) ? l.lineweight : -3, newVpFrozen: !!l.newVpFrozen, bm: l.bm || '',   // VX.6: the layer's blend mode
    objects: counts.get(l.name) || 0,
  }));
}

export const nextLayerName = (doc) => newLayerName(doc);   // 0.15 VX.3: "Layer N", N = the layers there are + 1 (layernames.js: one rule for every place)

const BAD_NAME = /[<>/\\":;?*|=`,]/;
export function layerRefusal(doc, name, patch = {}) {
  if (!doc.layers.has(name)) return 'none';
  const cur = name === doc.current.layer;
  if (patch.name !== undefined && patch.name !== name) {
    const to = String(patch.name).trim();
    if (name === '0') return 'rename0';
    if (!to || to.length > 255 || BAD_NAME.test(to)) return 'badname';
    if ([...doc.layers.keys()].some((n) => n !== name && n.toLowerCase() === to.toLowerCase())) return 'taken';
  }
  if (cur && patch.on === false) return 'current_off';
  if (cur && patch.frozen === true) return 'current_frozen';
  return null;
}

export function installLayerManager({ root, doc, host, el, t, print, focusCommandLine, swatch, toHex6, nearestBasic, colorLabel }) {
  let open = null;
  host.layerManager = () => {
    if (open) { open.focus(); return open.done; }
    let done;
    const promise = new Promise((r) => { done = r; });
    let sel = doc.current.layer, needle = '', renameNext = null;
    const note = el('p', { className: 'cc-note cc-lm-note', role: 'status', 'aria-live': 'polite', dataset: { lmNote: '' } });
    const say = (s) => { note.textContent = s; if (s) print(s); };
    const refuse = (why, name) => say(t('layermgr.err.' + why, { name }));
    const curLine = el('span', { className: 'cc-lm-current', dataset: { lmCurrent: '' } });
    const search = el('input', { type: 'search', className: 'cc-input cc-lm-search', placeholder: t('layermgr.search'), 'aria-label': t('layermgr.search'), autocomplete: 'off', dataset: { lmSearch: '' } });
    search.addEventListener('input', () => { needle = search.value; render(); });
    const body = el('tbody', { dataset: { lmRows: '' } });
    const fbar = buildFilterBar({ doc, el, t, print, linetypeNames: (d) => linetypeNames(d), onChange: () => { if (dlg.open) render(); } });   // ORS2.2: saved filters by rule
    const sbar = buildStatesBar({ doc, el, t, print, manage: (o) => host.layerStates?.(o) });   // ORS3.8: layer states
    const namedTbl = activeNamedTable(doc);   // ORS3.2: the plot style column shows only while the drawing plots with a named table
    const th = (key, title) => el('th', { scope: 'col', title: title || '' }, t('layermgr.col.' + key));
    const vpAtOpen = host.layerViewport?.() || null;   // MW.198: a viewport is selected or entered: four more columns for it
    const clearHere = el('span', { dataset: { lmVpClear: '' } });
    const vpThs = vpAtOpen ? ['ovr_color', 'ovr_lt', 'ovr_lw', 'ovr_tr', ...(keysFor(doc, vpAtOpen.map.get(vpAtOpen.vp.id) || vpAtOpen.vp).length > 4 ? ['ovr_hcolor', 'ovr_hlt'] : [])].map((k) => th(k, t('layermgr.col.ovr.title'))) : [];
    const table = el('table', { className: 'cc-lm-table', dataset: { lmTable: '' } },
      el('thead', {}, el('tr', {}, th('status', t('layermgr.col.status.title')), th('name'), th('on'), th('freeze'), th('lock'), th('plot'), th('color'), th('linetype'), th('lineweight'), th('vpfreeze', t('layermgr.col.vpfreeze.title')), ...vpThs, ...(namedTbl ? [th('pstyle', t('layermgr.col.pstyle.title'))] : []), th('bm', t('layermgr.col.bm.title')), th('objects', t('layermgr.col.objects.title')))),
      body);
    const sub = el('div', { className: 'cc-ds-sub', hidden: true, dataset: { lmConfirm: '' } });
    const closeSub = () => { sub.hidden = true; sub.replaceChildren(); };

    const change = (name, patch, opts) => {
      const why = layerRefusal(doc, name, patch);
      if (why) { refuse(why, name); render(); return false; }
      doc.setLayer(name, patch, opts);
      if (patch.name && sel === name) sel = patch.name;
      say('');
      return true;
    };
    const flag = (r, key, on, icon, offIcon, label) => {
      const b = el('button', { type: 'button', className: 'cc-flag', 'aria-pressed': String(on), title: label, 'aria-label': t('app.layer.flag', { label, name: r.name }), dataset: { lmFlag: key } }, el('i', { className: 'bi bi-' + (on ? icon : offIcon), 'aria-hidden': 'true' }));   // i18n-ignore: icon class
      return b;
    };

    function render() {
      const rows = layerRows(doc, needle, getActive(doc));   // ORS2.2
      fbar.refresh();
      if (!doc.layers.has(sel)) sel = doc.current.layer;
      curLine.textContent = t('layermgr.current', { name: doc.current.layer });
      const lts = linetypeNames(doc);
      body.replaceChildren(...rows.map((r) => {
        const name = el('input', { type: 'text', className: 'cc-input cc-lm-name', value: r.name, maxLength: 255, readOnly: r.name === '0', 'aria-label': t('layermgr.name.aria', { name: r.name }), title: r.name === '0' ? t('layermgr.err.rename0', { name: '0' }) : t('layermgr.name.title'), dataset: { lmName: r.name } });
        name.addEventListener('focus', () => pick(r.name, false));
        name.addEventListener('change', () => { const to = name.value.trim(); if (to === r.name) { name.value = r.name; return; } if (change(r.name, { name: to })) say(t('layermgr.renamed', { from: r.name, to })); });
        name.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); name.blur(); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); name.value = r.name; name.blur(); } });
        const status = el('button', { type: 'button', className: 'cc-lm-status', title: r.current ? t('app.current_layer') : t('app.make_current'), 'aria-label': t(r.current ? 'app.layer.current_aria' : 'app.layer.make_current_aria', { name: r.name }), 'aria-pressed': String(r.current), dataset: { lmStatus: r.name } },
          // i18n-ignore: CSS, selector, class name or search keywords: no words a person reads (words-11)
          el('i', { className: 'bi bi-' + (r.current ? 'check-lg' : 'dash'), 'aria-hidden': 'true' }));
        status.addEventListener('click', () => { sel = r.name; act.current(); });
        const colorIn = colorButton({ value: r.color, label: t('app.layer.colour', { name: r.name }), doc, dataset: { lmColor: '' }, books: true, book: r.bookColor });   // FX.843: our own color dialog (index or true color); FX.860: color books
        colorIn.addEventListener('change', () => change(r.name, { color: colorIn.colorValue, ...(colorIn.bookColor ? { bookColor: colorIn.bookColor } : {}) }));
        const ltSel = el('select', { className: 'cc-select cc-lm-sel', 'aria-label': t('layermgr.linetype.aria', { name: r.name }), dataset: { lmLinetype: '' } },
          ...[...new Set([...lts, r.linetype])].map((n) => el('option', { value: n, selected: n.toLowerCase() === r.linetype.toLowerCase() }, ltLabel(n))));
        ltSel.addEventListener('change', () => change(r.name, { linetype: ltSel.value }));
        const lwSel = el('select', { className: 'cc-select cc-lm-sel', 'aria-label': t('layermgr.lineweight.aria', { name: r.name }), dataset: { lmLineweight: '' } },
          ...[-3, ...LINEWEIGHTS].map((w) => el('option', { value: String(w), selected: w === r.lineweight }, lwLabel(w))));
        lwSel.addEventListener('change', () => change(r.name, { lineweight: Number(lwSel.value) }));
        // VX.6: the layer's blend mode (lib/vectorfx/blend.js): every object on the layer with no mode of its own blends with it
        const bmSel = el('select', { className: 'cc-select cc-lm-sel', 'aria-label': t('layermgr.bm.aria', { name: r.name }), dataset: { lmBlend: '' } },
          ...BLEND_MODES.map((m) => el('option', { value: m === 'normal' ? '' : m, selected: (m === 'normal' ? '' : m) === r.bm }, t('props.bm.' + m))));
        bmSel.value = r.bm || '';
        bmSel.addEventListener('change', () => change(r.name, { bm: bmSel.value || undefined }));
        const psSel = (row) => {   // ORS3.2: the layer's named plot style
          const sNames = styleNames(namedTbl);
          const s2 = el('select', { className: 'cc-select cc-lm-sel', 'aria-label': t('layermgr.pstyle.aria', { name: row.name }), dataset: { lmPstyle: '' } },
            el('option', { value: '' }, t('layermgr.pstyle.normal')), ...[...new Set([...sNames, ...(row.pstyle ? [row.pstyle] : [])])].filter((n) => n.toLowerCase() !== 'normal').map((n) => el('option', { value: n, selected: n === row.pstyle }, n)));
          s2.value = row.pstyle || '';
          s2.addEventListener('change', () => change(row.name, { pstyle: s2.value }));
          return s2;
        };
        const sw = (key, on, icon, offIcon, label, patch) => { const b = flag(r, key, on, icon, offIcon, label); b.addEventListener('click', () => change(r.name, patch)); return el('td', { className: 'cc-lm-c' }, b); };
        const tr = el('tr', { className: (r.name === sel ? 'is-sel ' : '') + (r.current ? 'is-current ' : '') + (!r.on || r.frozen ? 'is-off' : ''), 'aria-selected': String(r.name === sel), dataset: { lmRow: r.name } },
          el('td', { className: 'cc-lm-c' }, status),
          el('td', {}, name),
          sw('on', !r.on, 'eye-slash', 'eye', r.on ? t('app.turn_off') : t('app.turn_on'), { on: !r.on }),
          sw('frozen', r.frozen, 'snow', 'sun', r.frozen ? t('app.layer.thaw') : t('app.layer.freeze'), { frozen: !r.frozen }),
          sw('locked', r.locked, 'lock', 'unlock', r.locked ? t('app.layer.unlock') : t('app.layer.lock'), { locked: !r.locked }),
          sw('plot', !r.plot, 'printer', 'printer', r.plot ? t('app.do_not_plot_layer') : t('app.plot_layer'), { plot: !r.plot }),
          el('td', { className: 'cc-lm-c' }, el('span', { className: 'cc-swatch', style: 'background:' + swatch(r.color), title: r.bookColor ? bookLabel(r.bookColor) : colorLabel(r.color) }, colorIn)),
          el('td', {}, ltSel),
          el('td', {}, lwSel),
          sw('newVpFrozen', r.newVpFrozen, 'snow2', 'window', r.newVpFrozen ? t('layermgr.vpfreeze.off') : t('layermgr.vpfreeze.on'), { newVpFrozen: !r.newVpFrozen }),
          ...(vpAtOpen ? overrideCells({ doc, el, t, vctx: vpAtOpen, layer: doc.layers.get(r.name), say }).map((cell) => el('td', {}, cell)) : []),   // MW.198
          ...(namedTbl ? [el('td', {}, psSel(r))] : []),   // ORS3.2
          el('td', {}, bmSel),   // VX.6
          el('td', { className: 'cc-lm-n' }, String(r.objects)));
        tr.addEventListener('click', (e) => { if (!e.target.closest('button, input, select')) pick(r.name, true); });
        tr.addEventListener('dblclick', (e) => { if (!e.target.closest('button, input, select')) { sel = r.name; act.current(); } });
        return tr;
      }));
      if (!rows.length) body.append(el('tr', {}, el('td', { colSpan: (namedTbl ? 13 : 12) + vpThs.length, className: 'cc-note' }, t('layermgr.none'))));
      if (vpAtOpen) clearHere.replaceChildren(clearAllButton({ doc, el, t, vctx: vpAtOpen, say }));   // MW.198
      if (renameNext) { const inp = [...body.querySelectorAll('[data-lm-name]')].find((x) => x.dataset.lmName === renameNext); renameNext = null; if (inp) { inp.focus(); inp.select(); } }
    }
    function pick(name, redraw) {
      if (sel === name) return;
      sel = name;
      if (redraw) render(); else for (const tr of body.children) { const on = tr.dataset.lmRow === sel; tr.classList.toggle('is-sel', on); tr.setAttribute('aria-selected', String(on)); }
    }

    const act = {
      new: () => {
        closeSub();
        if (needle) { needle = ''; search.value = ''; }
        const from = doc.layers.get(sel) || {}, name = nextLayerName(doc);
        doc.setLayer(name, { color: from.color ?? 7, ...(from.bookColor ? { bookColor: from.bookColor } : {}), linetype: from.linetype || 'Continuous', lineweight: Number.isFinite(from.lineweight) ? from.lineweight : -3 });   // as the picked layer, one undo step
        sel = name; renameNext = name;
        say(t('layermgr.made', { name }));
        render();
      },
      current: () => {
        closeSub();
        if (!doc.layers.has(sel)) return;
        if (sel !== doc.current.layer) { doc.setLayer(sel, {}, { current: true }); say(t('app.layer.current_status', { name: sel })); }
        render();
      },
      delete: () => {
        closeSub();
        const name = sel, n = layerCounts(doc).get(name) || 0;
        const go = () => { const r = deleteLayer(doc, name); if (r.error) say(r.error); else { say(t('layermgr.deleted', { name, n: r.erased })); sel = doc.current.layer; } render(); };
        if (name === '0' || /^defpoints$/i.test(name) || name === doc.current.layer || !n) { go(); return; }
        // a layer with objects: say so first (deleting it erases them; Undo brings both back)
        const yes = el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { lmYes: '' }, onclick: () => { closeSub(); go(); } }, t('layermgr.delete.yes'));
        const no = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { lmNo: '' }, onclick: closeSub }, t('layermgr.cancel'));
        sub.replaceChildren(el('span', {}, t('layermgr.delete.ask', { name, n })), yes, no);
        sub.hidden = false; no.focus();
      },
    };
    const btn = (key, icon, label, title) => el('button', { type: 'button', className: 'btn-line btn-sm-cc' + (key === 'delete' ? ' btn-danger' : ''), title, dataset: { lmAct: key }, onclick: () => act[key]() }, el('i', { className: 'bi bi-' + icon, 'aria-hidden': 'true' }), ' ', label);   // i18n-ignore: icon class
    const dlg = el('dialog', { className: 'cc-dialog cc-ask cc-lmdlg' + (vpAtOpen ? ' is-vp' : ''), 'aria-labelledby': 'cc-lm-title', dataset: { layerManager: '' } },
      el('div', { className: 'cc-plot-head dlg-head-cc' }, el('h2', { className: 'cc-h', id: 'cc-lm-title' }, t('layermgr.title')), curLine),
      el('div', { className: 'cc-lm-body' },
        el('div', { className: 'cc-lm-bar', role: 'toolbar', 'aria-label': t('layermgr.title') },
          btn('new', 'plus-lg', t('layermgr.act.new'), t('layermgr.act.new.title')), btn('delete', 'x-lg', t('layermgr.act.delete'), t('layermgr.act.delete.title')), btn('current', 'check2-circle', t('layermgr.act.current'), t('layermgr.act.current.title')), search),
        fbar.el, sbar.el, el('div', { className: 'cc-lm-scroll' }, table), vpAtOpen ? clearHere : null, sub, note),   // ORS2.2
      el('div', { className: 'cc-plot-foot dlg-foot-cc' }, el('span', { className: 'cc-note' }, t('layermgr.hint')), el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { lmClose: '' }, onclick: () => dlg.close() }, t('layermgr.close'))));
    dlg.addEventListener('keydown', (e) => e.stopPropagation());
    let queued = false;
    const off = doc.on((kind) => {   // undo, a layer tool, another window: the table follows the document
      if (kind !== 'layers' && kind !== 'change') return;
      if (queued) return;
      queued = true;
      queueMicrotask(() => { queued = false; const a = document.activeElement; if (dlg.open && !(a && body.contains(a) && a.matches('input[type="text"]') && !renameNext)) render(); else if (dlg.open) curLine.textContent = t('layermgr.current', { name: doc.current.layer }); });
    });
    dlg.addEventListener('close', () => { off(); fbar.destroy(); sbar.destroy(); open = null; dlg.remove(); focusCommandLine(); done(); });
    render();
    root.append(dlg);
    dlg.showModal();
    open = { focus: () => search.focus(), done: promise };
    return promise;
  };
}
