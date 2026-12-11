/* SPDX-License-Identifier: Apache-2.0 */
/**
 * floors-ui.js — the Floors panel (0.9 PLAN2D.3; docked beside Layers from 0.12 PLAN2D.8). It lives in the left panel under Layers
 * (the section [data-floors-sec] in ui.inc), so it is always where the Layers list is, and a status-bar button names the floor you draw
 * on and brings the panel to the front. One row per floor, like a layers list, with three states: on (the floor you draw on),
 * pass-through (faded, snappable) and off. Drag a row's handle to put a floor in another place; click a name to rename it.
 * Move or copy the selection to a floor. The rules are in floors.js.
 */
import { floorLabel, floorsOf, floorOf, floorState, setFloorState, enableFloors, addFloor, renameFloor, setFloorElev, moveFloor, moveFloorTo, deleteFloor, setFloorOf, copyToFloor, floorsToLayers } from './floors.js';

export function installFloorsPanel({ section, statusBtn, stage, doc, host, el, t, print, ask, focusCommandLine }) {
  let node = section || null, body = null, timer = 0, dragId = null;
  const nm = (f) => floorLabel(f, t);
  const L = t('plan2d.floors.undo');
  const count = () => { const m = new Map(); if (floorsOf(doc)) for (const e of doc.model.values()) { const id = floorOf(doc, e); m.set(id, (m.get(id) || 0) + 1); } return m; };
  const selection = () => [...(host.selection || [])].filter((id) => doc.model.get(id));
  const STATES = [['on', 'bi-pencil-fill'], ['pass', 'bi-layers-half'], ['off', 'bi-eye-slash']];

  function stateButtons(f, F) {
    const cur = floorState(doc, f.id), active = F.active === f.id;
    return el('span', { className: 'cc-flr-states', role: 'group', 'aria-label': t('plan2d.floors.states') + ' ' + nm(f) },
      ...STATES.map(([k, icon]) => el('button', {
        type: 'button', className: 'cc-flr-st' + (cur === k ? ' is-set' : ''), 'aria-pressed': String(cur === k), disabled: active && k !== 'on',
        title: t('plan2d.floors.state.' + k + '.title'), 'aria-label': t('plan2d.floors.state.' + k) + ' ' + nm(f), dataset: { floorState: k, floorId: f.id },
        onclick: () => { if (setFloorState(doc, f.id, k, L) && k === 'on') print(t('plan2d.floor.now', { name: nm(f) })); },
      }, el('i', { className: 'bi ' + icon, 'aria-hidden': 'true' }))));
  }

  function row(f, F, uses, i) {
    const active = F.active === f.id, st = floorState(doc, f.id);
    const li = el('li', { className: 'cc-flr-row is-' + st + (active ? ' is-active' : ''), draggable: false, dataset: { floor: f.id, floorIndex: String(i) } },
      el('span', {
        className: 'cc-flr-grip', tabIndex: 0, role: 'button', title: t('plan2d.floors.drag'), 'aria-label': t('plan2d.floors.drag') + ' ' + nm(f), dataset: { floorGrip: f.id },
        onpointerdown: () => { li.draggable = true; },
        onkeydown: (ev) => { if (ev.altKey && (ev.key === 'ArrowUp' || ev.key === 'ArrowDown')) { ev.preventDefault(); moveFloor(doc, f.id, ev.key === 'ArrowUp' ? -1 : 1, L); } },
      }, el('i', { className: 'bi bi-grip-vertical', 'aria-hidden': 'true' })),
      stateButtons(f, F),
      el('input', { type: 'text', className: 'cc-input cc-flr-name', value: nm(f), maxLength: 64, 'aria-label': t('plan2d.floors.name'), dataset: { floorName: f.id }, onchange: (ev) => { if (!renameFloor(doc, f.id, ev.target.value, L)) ev.target.value = nm(f); } }),
      el('span', { className: 'cc-cls-n tabular', title: t('plan2d.floors.count', { n: uses.get(f.id) || 0 }) }, String(uses.get(f.id) || 0)),
      el('button', { type: 'button', className: 'cc-cls-eye', title: t('plan2d.floors.delete'), 'aria-label': t('plan2d.floors.delete') + ' ' + nm(f), dataset: { floorDelete: f.id }, onclick: async () => {
        const k = await ask({ title: t('plan2d.floors.delete'), text: t('plan2d.floors.delete.text', { name: nm(f), n: uses.get(f.id) || 0 }), buttons: [['cancel', t('plan2d.floors.cancel'), 'btn-line'], ['ok', t('plan2d.floors.delete'), 'btn-plot btn-danger']] });
        if (k === 'ok') deleteFloor(doc, f.id, L);
      } }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' })));
    li.addEventListener('dragstart', (ev) => { dragId = f.id; ev.dataTransfer.effectAllowed = 'move'; try { ev.dataTransfer.setData('text/plain', f.id); } catch { /* some engines refuse */ } li.classList.add('is-dragging'); });
    li.addEventListener('dragend', () => { dragId = null; li.draggable = false; li.classList.remove('is-dragging'); for (const x of body.querySelectorAll('.is-drop')) x.classList.remove('is-drop'); });
    li.addEventListener('dragover', (ev) => { if (!dragId || dragId === f.id) return; ev.preventDefault(); ev.dataTransfer.dropEffect = 'move'; li.classList.add('is-drop'); });
    li.addEventListener('dragleave', () => li.classList.remove('is-drop'));
    li.addEventListener('drop', (ev) => { ev.preventDefault(); li.classList.remove('is-drop'); const id = dragId || ev.dataTransfer.getData('text/plain'); dragId = null; if (id && id !== f.id) moveFloorTo(doc, id, i, L); });
    return li;
  }

  function status() {
    if (!statusBtn) return;
    const F = floorsOf(doc), a = F?.list.find((f) => f.id === F.active);
    statusBtn.hidden = !F;
    if (a) statusBtn.querySelector('[data-floors-status-name]').textContent = nm(a);
  }

  /** The panel is drawn again from the drawing: the control that had the cursor gets it back (found by its data attributes). */
  function render() {
    const f = body && body.contains(document.activeElement) ? document.activeElement : null;
    const sel = f && Object.entries(f.dataset).length ? Object.entries(f.dataset).map(([k, v]) => `[data-${k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())}="${String(v).replace(/"/g, '\\"')}"]`).join('') : '';
    draw();
    if (sel) { try { body.querySelector(sel)?.focus(); } catch { /* an odd value: leave the focus */ } }
  }
  function draw() {
    status();
    if (!node || !body) return;
    const F = floorsOf(doc);
    const add = node.querySelector('[data-floors-add]');
    if (add) add.hidden = !F;
    if (!F) {
      body.replaceChildren(
        el('p', { className: 'cc-note' }, t('plan2d.floors.intro')),
        el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { floorsOn: '' }, onclick: () => enableFloors(doc, [t('plan2d.floors.ground'), t('plan2d.floors.first')], L) }, t('plan2d.floors.start')));
      return;
    }
    const uses = count(), n = selection().length;
    const nameIn = el('input', { type: 'text', className: 'cc-input', maxLength: 64, placeholder: t('plan2d.floors.new.ph'), 'aria-label': t('plan2d.floors.new.ph'), dataset: { floorNew: '' } });
    const pick = el('select', { className: 'cc-select', 'aria-label': t('plan2d.floors.to'), dataset: { floorTo: '' } }, ...F.list.map((f) => el('option', { value: f.id }, nm(f))));
    const active = F.list.find((f) => f.id === F.active);
    body.replaceChildren(
      el('ul', { className: 'cc-flr-list', dataset: { floorList: '' }, 'aria-label': t('plan2d.floors.title') }, ...F.list.map((f, i) => row(f, F, uses, i))),
      el('form', { className: 'cc-cls-new', dataset: { floorForm: '' }, onsubmit: (ev) => { ev.preventDefault(); const f = addFloor(doc, nameIn.value, L); if (f) print(t('plan2d.floor.now', { name: nm(f) })); } }, nameIn, el('button', { type: 'submit', className: 'btn-line btn-sm-cc' }, t('plan2d.floors.add'))),
      el('p', { className: 'cc-note' }, t('plan2d.floors.note')),
      el('details', { className: 'cc-cls-design' }, el('summary', {}, t('plan2d.floors.more')),
        el('label', { className: 'cc-cls-f' }, el('span', {}, t('plan2d.floors.elev', { name: nm(active) })),
          el('input', { type: 'number', step: 'any', className: 'cc-input', value: active.elev, dataset: { floorElev: '' }, onchange: (ev) => setFloorElev(doc, active.id, Number(ev.target.value), L) })),
        el('h3', {}, t('plan2d.floors.sel', { n })),
        el('div', { className: 'cc-cls-actions' }, pick,
          el('button', { type: 'button', className: 'btn-line btn-sm-cc', disabled: !n, dataset: { floorMove: '' }, onclick: () => print(t('plan2d.floor.moved', { n: setFloorOf(doc, selection(), pick.value, L), name: pick.selectedOptions[0].textContent })) }, t('plan2d.floors.move')),
          el('button', { type: 'button', className: 'btn-line btn-sm-cc', disabled: !n, dataset: { floorCopy: '' }, onclick: () => print(t('plan2d.floor.moved', { n: copyToFloor(doc, selection(), pick.value, L).length, name: pick.selectedOptions[0].textContent })) }, t('plan2d.floors.copy'))),
        el('h3', {}, t('plan2d.floors.out.h')), el('p', { className: 'cc-note' }, t('plan2d.floors.out.note')),
        el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { floorLayers: '' }, onclick: () => print(t('plan2d.floorlayers.done', { n: floorsToLayers(doc, L) })) }, t('plan2d.floors.out.btn'))));
  }
  function schedule() { clearTimeout(timer); timer = setTimeout(render, 40); }
  doc.on(() => { status(); if (!(body && body.contains(document.activeElement) && document.activeElement.matches('input[type="text"], input[type="number"]'))) schedule(); });   // the status-bar name follows at once; the rows wait while a name is typed
  const setSel = host.setSelection;
  host.setSelection = function (s) { const r = setSel.call(this, s); schedule(); return r; };

  if (node) {
    body = node.querySelector('[data-floors-body]');
    body.addEventListener('focusout', (ev) => { if (!ev.relatedTarget || !body.contains(ev.relatedTarget)) schedule(); });   // a name or elevation that was being typed: draw the rows again once the cursor leaves the panel
    node.querySelector('[data-floors-add]')?.addEventListener('click', () => { open(); body.querySelector('[data-floor-new]')?.focus(); });
  }
  statusBtn?.addEventListener('click', () => open());
  /** Bring the panel to the front: unfold its section, scroll it into view, put the cursor on the active floor's name. */
  function open() {
    if (!node) return;
    node.querySelector('.cc-sec-head[data-af="closed"]')?.click();   // the shell's fold (app-settings.js): a closed section opens
    node.hidden = false;
    render();
    node.scrollIntoView?.({ block: 'nearest' });
    (body.querySelector('.is-active [data-floor-name]') || body.querySelector('[data-floors-on]'))?.focus();
  }
  const api = { open, close() { focusCommandLine?.(); }, render, get node() { return node; } };
  render();
  return api;
}
