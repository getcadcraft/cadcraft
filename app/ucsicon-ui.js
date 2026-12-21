/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ucsicon-ui.js — the UCS icon you can click: select it, drag its grips, right-click it (UCSICON, Selectable).
 * The geometry is ucsicon.js (DOM-free); the picture is view.js (paintUcsIcon, in the overlay while selected).
 *
 *   installUcsIcon(ctx) → ctl, also host.ucsIcon:
 *     ctl.state()                      { on, origin, selectable }  (on = the corner setting is not 'none')
 *     ctl.setOn(on) / setOrigin(b) / setSelectable(b)             the one state behind UCSICON, the Settings radio and the "UCS icon" tick
 *     ctl.select(on) / ctl.selected()  the selected icon
 *     ctl.menu(cx, cy)                 the icon's right-click menu
 *
 * Nothing here edits the drawing: a grip drag ends in setUcs() once (so UCS Previous works), with no undo step.
 * The state is kept with the app's settings (settings.cornerLast, iconOrigin, iconSelectable), not in the file.
 */
import { iconHit, gripPoints, dragUcs } from './ucsicon.js';
import { setUcs } from './ucs.js';
import { afterUcs } from './commands.js';
import { normAngle } from './geom.js';

export function installUcsIcon({ ui, view, doc, host, engine, settings, persist, CS, setRadio, applyCorner, pointFor, rightMenu, submit, print, t, focusCommandLine, status }) {
  const shown = () => settings.corner === 'axes' || settings.corner === 'auto';
  const state = () => ({ on: settings.corner !== 'none', origin: !!settings.iconOrigin, selectable: settings.iconSelectable !== false });
  const sync = () => { view.iconOpts = state(); view.invalidate(true); };
  /** The icon takes part in clicks: on the Model tab, shown, selectable. */
  const live = () => shown() && state().selectable && doc.inModel && view.spaceLayout == null && !view.entered && !host.ws3d?.active && !view.panes;
  let drag = null;

  function select(on) {
    if (on === !!view.state.ucsIcon) return;
    view.state.ucsIcon = on ? { sel: true, hot: null } : null;
    view.invalidate(true);   // the picture leaves the icon out while the overlay draws it
  }
  function end() {
    if (drag) { CS.gripEdit = null; view.state.snap = view.state.track = null; view.state.preview = []; drag = null; }
    if (view.state.ucsIcon) { view.state.ucsIcon.preview = undefined; view.state.ucsIcon.hot = null; }
    view.invalidate();
  }
  function setOn(on) {
    const cur = settings.corner;
    if (on && cur === 'none') setRadio('ccCorner', ['axes', 'cube', 'auto'].includes(settings.cornerLast) ? settings.cornerLast : 'auto');
    else if (!on && cur !== 'none') { settings.cornerLast = cur; setRadio('ccCorner', 'none'); }
    if (!on) select(false);
    applyCorner(); persist(); sync();
  }
  const setOrigin = (b) => { settings.iconOrigin = !!b; persist(); sync(); };
  const setSelectable = (b) => { settings.iconSelectable = !!b; if (!b) { end(); select(false); } persist(); sync(); };

  const pane = (e) => {
    const r = ui.over.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    return { x: x - view.x0 - view.mirrorShift(x, y), y: y - view.y0 };
  };
  const over = (e) => {
    if (!live() || engine.busy || CS.gripEdit && !drag || CS.pendingBox || CS.drag) return null;
    const pl = view.ucsIconPlace();
    return { pl, hit: iconHit(pane(e), pl, { grips: !!view.state.ucsIcon, r: view.coarse || e.pointerType === 'touch' ? 18 : 9, body: view.coarse || e.pointerType === 'touch' ? 12 : 6 }) };
  };

  function menu(cx, cy) {
    const s = state();
    return rightMenu.open(cx, cy, [
      { label: t('ucsicon.menu.world'), icon: 'bi-globe2', text: 'UCS W' },
      { label: t('ucsicon.menu.previous'), icon: 'bi-skip-backward', text: 'UCS P' },
      { label: t('ucsicon.menu.save'), icon: 'bi-bookmark-plus', run: async () => host.ucsMan?.({ focusName: true }), ids: [] },
      { label: t('ucsicon.menu.manager'), icon: 'bi-list-ul', run: async () => host.ucsMan?.({}), ids: [] },
      'sep',
      { label: t(s.origin ? 'ucsicon.menu.corner' : 'ucsicon.menu.origin'), icon: s.origin ? 'bi-box-arrow-in-down-left' : 'bi-bullseye', run: async () => setOrigin(!s.origin), ids: [] },
    ]);
  }

  const stage = ui.over.parentElement || ui.stage;
  let rmenu = false;
  stage.addEventListener('pointerdown', (e) => {
    if (e.target !== ui.over) return;
    const o = over(e);
    if (!o || !o.hit) { if (view.state.ucsIcon && !drag) select(false); return; }
    if (e.button !== 0 && e.button !== 2) return;
    e.stopImmediatePropagation(); e.preventDefault();
    try { ui.over.setPointerCapture(e.pointerId); } catch { /* a synthetic pointer */ }
    if (e.button === 2) { rmenu = true; return; }
    if (!view.state.ucsIcon) { select(true); return; }
    if (o.hit === 'body') return;
    const cur = doc.ucs || { x: 0, y: 0, ang: 0 };
    drag = { kind: o.hit, from: cur };
    CS.gripEdit = { id: -1, key: 'ucsicon', from: { x: cur.x, y: cur.y } };   // the pointer pipeline (snap, polar, ortho) reads its base from here
    view.state.ucsIcon.hot = o.hit;
    view.state.preview = [];
    view.invalidate();
  }, true);
  stage.addEventListener('pointermove', (e) => {
    if (view.state.ucsIcon && !drag && (engine.busy || !live())) select(false);
    if (!drag || e.target !== ui.over) return;
    const raw = view.toWorld(pane(e).x, pane(e).y), p = pointFor(raw);
    view.state.ucsIcon.preview = dragUcs(drag.kind, drag.from, p);
    view.state.ucsIcon.at = p;
    view.invalidate();
  }, true);
  stage.addEventListener('pointerup', (e) => {
    if (rmenu && e.button === 2) { rmenu = false; e.stopImmediatePropagation(); e.preventDefault(); menu(e.clientX, e.clientY); return; }
    if (!drag || e.button !== 0) return;
    e.stopImmediatePropagation(); e.preventDefault();
    if (!CS.gripEdit) { end(); return; }   // Esc or a cancel somewhere else let go of it
    const raw = view.toWorld(pane(e).x, pane(e).y), p = pointFor(raw), kind = drag.kind, from = drag.from;
    end();
    commit(dragUcs(kind, from, p));
  }, true);

  function commit(u) {
    setUcs(doc, u);
    afterUcs({ doc, host, print, engine });
  }
  /** A number typed at the command line while a grip is held: the angle of the X axis (or of Y for its grip), in degrees. */
  document.addEventListener('keydown', (e) => {
    if (!view.state.ucsIcon) return;
    if (e.key === 'Escape') {
      if (document.querySelector('dialog[open]')) return;
      e.stopImmediatePropagation(); e.preventDefault();
      if (drag) end(); else select(false);
      focusCommandLine?.();
      return;
    }
    if (e.key === 'Enter' && drag && e.target === ui.input) {
      const n = parseFloat(String(ui.input.value).replace(',', '.'));
      if (!Number.isFinite(n) || !/^\s*[-+]?[\d.,]+\s*$/.test(ui.input.value)) return;
      e.stopImmediatePropagation(); e.preventDefault();
      ui.input.value = '';
      const a = n * Math.PI / 180, o = drag.from;
      const kind = drag.kind;
      end();
      commit(kind === 'origin' ? { ...o } : { ...o, ang: normAngle(kind === 'y' ? a - Math.PI / 2 : a) });
    }
  }, true);

  const ctl = { state, setOn, setOrigin, setSelectable, select, selected: () => !!view.state.ucsIcon, menu, live, place: () => view.ucsIconPlace(), gripPoints: () => gripPoints(view.ucsIconPlace()), sync, dragging: () => !!drag };
  host.ucsIcon = ctl;
  sync();
  return ctl;
}
