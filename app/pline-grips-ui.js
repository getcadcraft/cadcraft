/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pline-grips-ui.js — the polyline grip menu, typed radius and length, and the radius shown at the pointer (0.14 MW.191).
 * The geometry is pline-grips.js; the menu uses the same list and CS.dynMenu slot as the block grips' menus
 * (cadui-cycle-grips.js), and a chosen action becomes the `mode` of the ordinary hot grip (CS.gripEdit).
 *
 * installPlineGrips(ctx) → { commit(g, p), preview(g, p), typed(text), typing(), hide(), note(selection) }
 */
import { grips } from './geom.js';
import { MAX_MIDDLE, gripModes, applyGrip, applyTyped, typedValue, segRadius } from './pline-grips.js';

const HOVER_MS = 600;
/** Actions that need no point: done at once from the menu. */
const AT_ONCE = new Set(['toline', 'removev']);

export function installPlineGrips({ CS, ui, view, doc, host, engine, el, t, print, status, focusCommandLine, parseL, fmtL, refreshGrips, scheduleProps, updateCursorMode, refreshCursor, gripAt, closeMenu }) {
  let timer = 0, over = null, tag = null;
  const told = new Set();

  /** The polyline whose grips are ours (a wall or an add-on object answers with its own grips), or null. */
  function plain(id) {
    const e = doc.get(id);
    return e && e.type === 'poly' && doc.editable(e) && grips(e)[0]?.pl ? e : null;
  }
  const why = (r) => t('plgrip.no.' + r.why, r.why === 'radius' ? { min: fmtL(r.min) } : {});
  const redraw = () => { refreshGrips(); scheduleProps(); view.invalidate(); };

  function showRadius(e, key, at) {
    const i = +key.slice(1), r = key[0] === 'm' && at ? segRadius(e, i) : null;
    if (r === null) { hideTag(); return; }
    if (!tag) { tag = el('div', { className: 'cc-plgrip-tag', 'aria-hidden': 'true' }); tag.style.cssText = 'position:absolute;z-index:30;pointer-events:none;white-space:nowrap;padding:.1rem .35rem;border-radius:.2rem;font-size:.75rem;background:var(--sheet-2,#fff);color:var(--ink,#111);border:1px solid currentColor'; ui.stage.append(tag); }
    tag.textContent = t('plgrip.radius', { r: fmtL(r) });
    place(tag, at, 14, -26);
  }
  function hideTag() { tag?.remove(); tag = null; }
  function place(node, at, dx, dy) {
    const s = view.toScreen(at.x, at.y), cr = ui.over.getBoundingClientRect(), sr = ui.stage.getBoundingClientRect();
    node.style.left = Math.round(cr.left - sr.left + view.x0 + s.x + dx) + 'px';
    node.style.top = Math.round(cr.top - sr.top + view.y0 + s.y + dy) + 'px';
  }

  function write(e, r) {
    if (r.why) { status(why(r)); print(why(r)); return false; }
    if (r.e !== e) doc.change(t('app.grip_edit'), () => doc.update(e.id, r.e));
    return true;
  }

  /** A click or a drag's release with a polyline grip hot. → false when the grip is not a polyline's. */
  function commit(g, p) {
    hideTag();
    const e = plain(g.id);
    if (!e) return false;
    write(e, applyGrip(e, g.key, g.mode || 'stretch', p));
    return true;
  }

  function preview(g, p) {
    const e = plain(g.id);
    if (!e) { hideTag(); return null; }
    const mode = g.mode || 'stretch';
    const r = applyGrip(e, g.key, mode, p);
    if (!r.e || AT_ONCE.has(mode)) { hideTag(); return []; }
    if (mode === 'stretch' || mode === 'toarc') showRadius(r.e, g.key, p); else hideTag();
    return [r.e];
  }

  /** A number typed with an arc side hot is its radius; with an end being lengthened, the length to add. */
  function typing() {
    const g = CS.gripEdit, e = g && plain(g.id);
    return e ? typedValue(e, g.key, g.mode || 'stretch') : null;
  }
  function typed(text) {
    const kind = typing(), v = String(text || '').trim();
    if (!kind || !v) return false;
    const n = parseL(v);
    if (!Number.isFinite(n)) return false;
    const g = CS.gripEdit, e = plain(g.id);
    const r = applyTyped(e, g.key, g.mode || 'stretch', n, host.cursor);
    print(t(kind === 'radius' ? 'plgrip.typed.radius' : 'plgrip.typed.length', { v }));
    if (r.why) { status(why(r)); print(why(r)); return true; }   // the grip stays hot: type another
    CS.gripEdit = null; view.state.hotGrip = null; view.state.preview = []; hideTag();
    write(e, r);
    updateCursorMode(); redraw();
    return true;
  }

  const hintFor = (e, key, mode) => {
    const kind = typedValue(e, key, mode);
    return t('plgrip.hint.' + (mode === 'stretch' ? (key[0] === 'v' ? 'vertex' : kind ? 'arc' : 'side') : mode));
  };
  const nameOf = (e, key, mode) => t('plgrip.menu.' + (mode === 'stretch' && key[0] === 'v' ? 'stretchv' : mode));

  function choose(g, mode) {
    closeMenu();
    const e = plain(g.id);
    if (!e) return;
    if (AT_ONCE.has(mode)) {
      if (write(e, applyGrip(e, g.key, mode, g))) redraw();
    } else {
      CS.gripEdit = { id: g.id, key: g.key, from: { x: g.x, y: g.y }, mode };
      view.state.hotGrip = g; view.state.preview = [];
      updateCursorMode(); status(hintFor(e, g.key, mode)); view.invalidate();
    }
    focusCommandLine();
  }

  function openMenu(g) {
    const e = plain(g.id);
    if (!e) return;
    closeMenu();
    const menu = el('div', { className: 'cc-menu-list cc-dynvis', role: 'menu', 'aria-label': t('plgrip.menu.label'), dataset: { plMenu: g.key } },
      ...gripModes(e, g.key).map((mode) => {
        const b = el('button', { type: 'button', role: 'menuitem', dataset: { plMode: mode } }, nameOf(e, g.key, mode));
        b.addEventListener('click', () => choose(g, mode));
        return b;
      }));
    menu.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') { ev.stopPropagation(); closeMenu(); focusCommandLine(); } });
    CS.dynMenu = menu;
    place(menu, g, 12, 10);
    ui.stage.append(menu);
    const outside = (ev) => {
      if (CS.dynMenu !== menu) { document.removeEventListener('pointerdown', outside, true); return; }
      if (!menu.contains(ev.target)) { closeMenu(); document.removeEventListener('pointerdown', outside, true); }
    };
    document.addEventListener('pointerdown', outside, true);
  }

  const idle = () => !CS.gripEdit && !CS.down && !CS.drag && !CS.panning && !CS.pendingBox && !engine.busy && !host.ws3d?.active;
  function stopHover() { clearTimeout(timer); over = null; }
  ui.over.addEventListener('pointermove', (ev) => {
    if (ev.pointerType === 'touch' || !CS.lastRaw) return;
    const s = view.toScreen(CS.lastRaw.x, CS.lastRaw.y);
    const mine = CS.dynMenu?.dataset.plMenu !== undefined;
    if (mine && over) { const q = view.toScreen(over.x, over.y); if (Math.hypot(q.x - s.x, q.y - s.y) > 48) { closeMenu(); stopHover(); } return; }
    if (!idle() || CS.dynMenu) { stopHover(); return; }
    const g = gripAt(s);
    if (!g || !g.pl) { stopHover(); return; }
    if (over && over.id === g.id && over.key === g.key) return;
    stopHover();
    over = g;
    timer = setTimeout(() => { if (idle() && !CS.dynMenu && over === g && view.state.grips.includes(g)) openMenu(g); }, HOVER_MS);
  });
  ui.over.addEventListener('pointerdown', stopHover);
  ui.over.addEventListener('pointerleave', () => { clearTimeout(timer); if (!CS.dynMenu) over = null; });

  // Ctrl on a hot grip steps through what the grip can do (the click then does it)
  document.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Control' || ev.repeat || ev.altKey || !CS.gripEdit) return;
    const g = CS.gripEdit, e = plain(g.id);
    if (!e) return;
    const modes = gripModes(e, g.key), mode = modes[(modes.indexOf(g.mode || 'stretch') + 1) % modes.length];
    g.mode = mode;
    status(t('plgrip.step', { name: nameOf(e, g.key, mode), hint: hintFor(e, g.key, mode) }));
    refreshCursor();
  }, true);

  /** Said once for each polyline too large for middle grips. */
  function note(selection) {
    for (const id of selection) {
      if (told.has(id)) continue;
      const e = doc.get(id);
      if (e?.type === 'poly' && e.pts.length > MAX_MIDDLE && plain(id)) { told.add(id); print(t('plgrip.many', { n: e.pts.length, max: MAX_MIDDLE })); }
    }
  }

  return { commit, preview, typed, typing, hide: hideTag, note };
}
