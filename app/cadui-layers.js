/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cadui-layers.js: cadcraft.js's 8 bindings for this topic, moved out of init() unchanged (0.11 PERF.71 round two, perf-finish-11 cadcraft; no behaviour change).
 * mountCadLayers(ctx) is called once by init(); ctx carries what the closure shared with this code: values by name, and
 * accessors for the variables init() assigns (read and written as ctx.<name>, exactly as the closure's own variable was).
 */
import { aciHex } from './doc.js';
import { colorButton } from './color-dialog.js';   // FX.843
import { bookOf, bookLabel } from './book-color.js';   // FX.860
import { t } from './i18n.js';
import { grouped, groupsOf, groupSwitch, setGroupOpen, renameGroup, deleteGroup, setLayerGroup } from './layergroups.js';
import { el } from './ui-util.js';
import { buildFilterBar } from './layerfilters-ui.js';   // ORS2.2
import { visibleByFilter } from './layerfilters.js';
import { buildStatesBar } from './layerstates-ui.js';   // ORS3.8
import { linetypeNames } from './linetypes.js';
import { overrideCells, clearAllButton, overrideStamp, keysFor } from './vplayer-ovr-ui.js';   // MW.198
import { mountLayerMove } from './layermove-ui.js';   // 0.15 VX.2: move the selection to a layer, drop on a row, a row's objects

export function mountCadLayers(mc) {
  const { CS, ui, doc, view, print, status, host, ACI_NAMES, scheduleProps, root, toHex6, nearestBasic } = mc;

  const swatch = (c) => (typeof c === 'string' ? c : aciHex(c) === 'ink' ? view.colors.ink : aciHex(c));
  /** The viewport the Layers panel's "freeze in this viewport" column works on (0.5 VP.2): the one entered, else the one selected on the open sheet. */
  function viewportContext() {
    const ev = view.enteredViewport?.();
    if (ev) return { vp: ev.vp, map: ev.lay.entities };
    if (!doc.layout || host.selection.size !== 1) return null;
    const e = doc.get([...host.selection][0]);
    return e?.type === 'viewport' ? { vp: e, map: doc.entities } : null;
  }
  const frozenHere = (vp, name) => (vp.frz || []).some((n) => n.toUpperCase() === String(name).toUpperCase());
  function toggleVpFreeze(ctx, name) {
    const vp = ctx.map.get(ctx.vp.id);
    if (!vp) return;
    const on = frozenHere(vp, name);
    const frz = on ? (vp.frz || []).filter((n) => n.toUpperCase() !== name.toUpperCase()) : [...(vp.frz || []), name];
    doc.change(t(on ? 'vp.frz.thaw.undo' : 'vp.frz.freeze.undo'), () => doc.update(vp.id, { ...vp, frz }, ctx.map));
    status(t(on ? 'vp.frz.thawed' : 'vp.frz.frozen', { name }));
  }
  const LM = mountLayerMove({ doc, host, view, print, el, root, swatch, render: () => renderLayers() });
  host.layerMove = LM;   // the drawing's right-click entry opens the same chooser
  host.layerViewport = viewportContext;   // MW.198: the Layer manager shows the same viewport's columns
  const vpKey = (c) => (c ? c.vp.id + ':' + (c.vp.frz || []).join('\n') + ':' + overrideStamp(c.vp) : '');
  /** Re-draw the Layers panel when what the viewport columns work on changes (selection, entering, an edit). */
  function layersForViewport() {
    if (vpKey(viewportContext()) !== CS.vpCtxKey) renderLayers();
    else if (ui.layers) { LM.markSelection(ui.layers); if (CS.lmOpenVersion !== doc.version && ui.layers.querySelector('.cc-layer-objs')) renderLayers(); }   // VX.2: selection markers and counts in place; an open layer's lines follow a change
  }
  // PERF.76: a layer's row is made again only when something it shows changed; the others stay in the list as they are.
  // The signature holds everything layerRow() reads. Inside a viewport (the per-viewport cells) nothing is kept.
  const kept = new Map();   // name → { sig, li }
  function setRows(list, rows) {
    rows.forEach((r, i) => { if (list.childNodes[i] !== r) list.insertBefore(r, list.childNodes[i] || null); });
    while (list.childNodes.length > rows.length) list.lastChild.remove();
  }
  function renderLayers() {
    const vctx = viewportContext();
    CS.vpCtxKey = vpKey(vctx);
    root.querySelector('[data-vpfrz-note]')?.toggleAttribute('hidden', !vctx);
    const list = [...doc.layers.values()].sort((a, b) => (a.name === '0' ? -1 : b.name === '0' ? 1 : a.name.localeCompare(b.name, undefined, { numeric: true })));
    const byName = new Map(list.map((l) => [l.name, l]));
    const needle = (ui.layerFilter?.value || '').trim().toLowerCase();
    if (!CS.lfBar && ui.layerFilter) { CS.lfBar = buildFilterBar({ doc, el, t, print, linetypeNames, onChange: () => renderLayers() }); ui.layerFilter.after(CS.lfBar.el); }   // ORS2.2: saved filters by rule
    CS.lfBar?.refresh();
    if (!CS.lsBar && CS.lfBar) { CS.lsBar = buildStatesBar({ doc, el, t, print, manage: (o) => host.layerStates?.(o) }); CS.lfBar.el.after(CS.lsBar.el); }   // ORS3.8: layer states
    const shownNames = visibleByFilter(doc, list.map((l) => l.name).filter((n) => !needle || n.toLowerCase().includes(needle)));   // ORS2.2
    const rows = [];
    for (const { group, names } of grouped(doc, shownNames)) {
      if (group) {
        if (needle && !names.length) continue;
        rows.push(groupRow(group, names));
        if (!group.open && !needle) continue;
      }
      for (const n of names) { rows.push(keptRow(byName.get(n), !!group)); if (LM.isOpen(n)) rows.push(LM.objectsRow(n)); }
    }
    if (vctx) {   // MW.198: the headings of the four per-viewport cells, and the button that clears them all
      rows.unshift(el('li', { className: 'cc-vpo-head', dataset: { vpoHead: '' } }, el('span', { className: 'cc-vpo-title' }, t('vp.ovr.head')),
        el('span', { className: 'cc-vpo-line' }, ...['vp.ovr.color', 'vp.ovr.lt', 'vp.ovr.lw', 'vp.ovr.tr.short', ...(keysFor(doc, vctx.map.get(vctx.vp.id) || vctx.vp).length > 4 ? ['vp.ovr.hcolor', 'vp.ovr.hlt'] : [])].map((k) => el('span', {}, t(k))))));
      rows.push(el('li', { className: 'cc-vpo-foot' }, clearAllButton({ doc, el, t, vctx, say: status })));
    }
    setRows(ui.layers, rows);
    for (const n of kept.keys()) if (!byName.has(n)) kept.delete(n);
    CS.lmOpenVersion = doc.version;
    LM.markSelection(ui.layers, true);
    if (ui.layerGroupPick) {   // which group the current layer is in; rows can also be dragged onto a group
      const on = groupsOf(doc).length > 0;
      ui.layerGroupPick.parentElement.hidden = !on;
      if (on) {
        ui.layerGroupPick.replaceChildren(el('option', { value: '' }, t('plan2d.group.none')), ...groupsOf(doc).map((g) => el('option', { value: g.name }, g.name)));
        ui.layerGroupPick.value = groupsOf(doc).find((g) => g.layers.includes(doc.current.layer))?.name || '';
      }
    }
    function groupRow(g, names) {
      const members = names.map((n) => byName.get(n));
      const allOff = members.length > 0 && members.every((m) => !m.on), allFrozen = members.length > 0 && members.every((m) => m.frozen), allLocked = members.length > 0 && members.every((m) => m.locked);
      const sw = (key, on, icon, offIcon, label, value) => {
        const b = el('button', { type: 'button', className: 'cc-flag', 'aria-pressed': String(on), title: label, 'aria-label': t('plan2d.group.flag', { label, name: g.name }), dataset: { groupFlag: key } }, el('i', { className: 'bi bi-' + (on ? icon : offIcon), 'aria-hidden': 'true' }));   // i18n-ignore: an icon class (moved from cadcraft.js, where the baseline listed it)
        b.addEventListener('click', () => { groupSwitch(doc, g.name, key, value); renderLayers(); });
        return b;
      };
      const name = el('button', { type: 'button', className: 'cc-layer-gname', 'aria-expanded': String(g.open), title: g.name, dataset: { layerGroup: g.name }, onClick: (ev) => { if (ev.detail >= 2) return; ui._groupFold = { name: g.name, open: g.open, at: Date.now() }; setGroupOpen(doc, g.name, !g.open); renderLayers(); } },   // cmp-integration: fold at once; a double click (rename) puts the fold back, see the dblclick below
        // i18n-ignore: CSS, selector, class name or search keywords: no words a person reads (words-11)
        el('i', { className: 'bi bi-chevron-' + (g.open ? 'down' : 'right'), 'aria-hidden': 'true' }), el('i', { className: 'bi bi-folder2' + (g.open ? '-open' : ''), 'aria-hidden': 'true' }), ' ', g.name, ' ', el('span', { className: 'cc-muted' }, String(g.layers.filter((n) => doc.layers.has(n)).length)));
      // FX.401 (lab pass 29): double-click or F2 on a group's name renames it (one undo step, layergroups.js renameGroup)
      const rename = () => {
        const inp = el('input', { type: 'text', className: 'cc-input cc-layer-grename', value: g.name, maxLength: 64, 'aria-label': t('plan2d.group.rename', { name: g.name }), dataset: { groupRename: g.name } });
        let done = false;
        const finish = (keep) => { if (done) return; done = true; const to = inp.value.trim(); if (keep && to && to !== g.name && !renameGroup(doc, g.name, to)) print(t('plan2d.group.rename_bad', { name: to })); renderLayers(); };
        inp.addEventListener('keydown', (ev) => { ev.stopPropagation(); if (ev.key === 'Enter') { ev.preventDefault(); finish(true); } else if (ev.key === 'Escape') { ev.preventDefault(); finish(false); } });
        inp.addEventListener('blur', () => finish(true));
        name.replaceWith(inp); inp.focus(); inp.select();
      };
      name.title = t('plan2d.group.rename', { name: g.name });
      name.addEventListener('dblclick', (ev) => { ev.preventDefault(); const f = ui._groupFold; if (f && f.name === g.name && Date.now() - f.at < 1000) { setGroupOpen(doc, g.name, f.open); ui._groupFold = null; } rename(); });   // cmp-integration: the first click of a double click folded at once; undo that without a redraw
      name.addEventListener('keydown', (ev) => { if (ev.key === 'F2') { ev.preventDefault(); ev.stopPropagation(); rename(); } });
      const del = el('button', { type: 'button', className: 'cc-flag', title: t('plan2d.group.delete'), 'aria-label': t('plan2d.group.delete') + ' ' + g.name, dataset: { groupDelete: g.name } }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }));
      del.addEventListener('click', () => { deleteGroup(doc, g.name); renderLayers(); });
      const dropIn = (ev) => { ev.preventDefault(); const n = ev.dataTransfer.getData('application/x-cc-layer'); if (n) { setLayerGroup(doc, n, g.name); renderLayers(); } };
      return el('li', { className: 'cc-layer-grp' + (allOff || allFrozen ? ' is-off' : ''), dataset: { groupRow: g.name }, onDragover: (ev) => ev.preventDefault(), onDrop: dropIn }, name,
        el('span', { className: 'cc-layer-flags' },
          sw('on', allOff, 'eye-slash', 'eye', allOff ? t('plan2d.group.on') : t('plan2d.group.off'), allOff),
          sw('frozen', allFrozen, 'snow', 'snow', allFrozen ? t('plan2d.group.thaw') : t('plan2d.group.freeze'), !allFrozen),
          sw('locked', allLocked, 'lock', 'unlock', allLocked ? t('plan2d.group.unlock') : t('plan2d.group.lock'), !allLocked), del));
    }
    function keptRow(l, grouped) {
      const sig = vctx ? '' : JSON.stringify([l, doc.current.layer === l.name, LM.isOpen(l.name), grouped, swatch(l.color)]);
      const had = sig && kept.get(l.name);
      if (had && had.sig === sig) return had.li;
      const li = layerRow(l);
      if (grouped) li.classList.add('is-grouped');
      if (sig) kept.set(l.name, { sig, li }); else kept.delete(l.name);
      return li;
    }
    function layerRow(l) {
      const cur = doc.current.layer === l.name;
      const colorIn = colorButton({ value: l.color, label: t('app.layer.colour', { name: l.name }), doc, dataset: { layerColor: l.name }, books: true, book: l.bookColor });   // FX.843: our own color dialog; FX.860: color books
      colorIn.addEventListener('change', () => doc.setLayer(l.name, { color: colorIn.colorValue, ...(colorIn.bookColor ? { bookColor: colorIn.bookColor } : {}) }));
      const flag = (key, on, icon, offIcon, label) => {
        const b = el('button', { type: 'button', className: 'cc-flag' + (key === 'frozen' || key === 'plot' ? ' cc-flag-fold' : ''), 'aria-pressed': String(on), title: label, 'aria-label': t('app.layer.flag', { label, name: l.name }) }, el('i', { className: 'bi bi-' + (on ? icon : offIcon), 'aria-hidden': 'true' }));   // i18n-ignore: icon class
        b.addEventListener('click', () => {
          const now = doc.layers.get(l.name) || l;   // the row may be older than the layer's object (PERF.76)
          if (key === 'on' && l.name === doc.current.layer && now.on) { status(t('app.current_layer_make_another')); return; }
          doc.setLayer(l.name, { [key]: !now[key] });
        });
        return b;
      };
      const parts = LM.rowParts(l);
      const li = el('li', { className: (cur ? 'is-current ' : '') + (!l.on || l.frozen ? 'is-off' : ''), dataset: { layerRow: l.name }, draggable: 'true', onDragover: (ev) => LM.dropOn(ev, l.name), onDragleave: (ev) => LM.dropOn(ev, l.name), onDrop: (ev) => LM.dropOn(ev, l.name), onContextmenu: (ev) => LM.rowMenu(ev, l.name), onDragstart: (ev) => { ev.dataTransfer.setData('application/x-cc-layer', l.name); const ids = []; for (const [id, e] of doc.entities) if (e.layer === l.name && ids.length < 50000) ids.push(id); if (ids.length) ev.dataTransfer.setData('application/x-cadcraft-ids', JSON.stringify(ids)); ev.dataTransfer.effectAllowed = 'copyMove'; } },   // MW.379: the layer's objects can be dropped on a selection set (selsets-ui.js DRAG_TYPE)
        el('button', { type: 'button', className: 'cc-layer-cur', title: cur ? t('app.current_layer') : t('app.make_current'), 'aria-label': t(cur ? 'app.layer.current_aria' : 'app.layer.make_current_aria', { name: l.name }), onClick: () => setCurrent(l.name) }),
        el('span', { className: 'cc-swatch', style: 'background:' + swatch(l.color), title: bookOf(l) ? bookLabel(bookOf(l)) : colorLabel(l.color) }, colorIn),
        el('span', { className: 'cc-layer-nm' }, parts.caret, el('span', { className: 'cc-layer-nmw' }, el('button', { type: 'button', className: 'cc-layer-name', title: l.name, onClick: () => setCurrent(l.name) }, l.name), parts.ov), parts.marker),   // VX.2: caret, object count, selection marker, "move selection here"
        el('span', { className: 'cc-layer-flags' },
          flag('on', !l.on, 'eye-slash', 'eye', l.on ? t('app.turn_off') : t('app.turn_on')),
          flag('frozen', l.frozen, 'snow', 'snow', l.frozen ? t('app.layer.thaw') : t('app.layer.freeze')),
          flag('locked', l.locked, 'lock', 'unlock', l.locked ? t('app.layer.unlock') : t('app.layer.lock')),
          flag('plot', l.plot === false, 'printer', 'printer', l.plot === false ? t('app.plot_layer') : t('app.do_not_plot_layer')),
          ...(vctx ? [(() => {   // VP.2: frozen in this viewport only
            const on = frozenHere(vctx.vp, l.name), label = t(on ? 'vp.frz.thaw' : 'vp.frz.freeze');
            const b = el('button', { type: 'button', className: 'cc-flag cc-flag-vp', 'aria-pressed': String(on), title: label, 'aria-label': t('app.layer.flag', { label, name: l.name }), dataset: { vpfrz: l.name } }, el('i', { className: 'bi bi-' + (on ? 'snow2' : 'window'), 'aria-hidden': 'true' }));   // i18n-ignore: icon class
            b.addEventListener('click', () => toggleVpFreeze(vctx, l.name));
            return b;
          })()] : [])),
        vctx ? el('span', { className: 'cc-vpo-line' }, ...overrideCells({ doc, el, t, vctx, layer: l, say: status })) : null,   // MW.198
      );
      return li;
    }
  }
  function setCurrent(name) {
    doc.setLayer(name, {}, { current: true });   // turns it on and thaws it too; one undo step
    status(t('app.layer.current_status', { name }));
    renderLayers();
    scheduleProps();
  }

  function colorLabel(c) {
    if (c === null || c === undefined) return t('app.by_layer');
    if (c === 0) return t('app.by_block');
    if (typeof c === 'string') return c;
    return ACI_NAMES[c] ? ACI_NAMES[c] + ' (' + c + ')' : t('colordlg.index', { n: c });
  }

  return { swatch, layersForViewport, renderLayers, setCurrent, colorLabel };
}
