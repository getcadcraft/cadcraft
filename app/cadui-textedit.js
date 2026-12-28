/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cadui-textedit.js: cadcraft.js's 7 bindings for this topic, moved out of init() unchanged (0.11 PERF.71 round two, perf-finish-11 cadcraft; no behaviour change).
 * mountCadTextEdit(ctx) is called once by init(); ctx carries what the closure shared with this code: values by name, and
 * accessors for the variables init() assigns (read and written as ctx.<name>, exactly as the closure's own variable was).
 */
import { isoState, isoSnap, isoPoint } from './isodraft.js';
import { trackPoint, polarTrack } from './tracking.js';
import { activeUcs, toUcs } from './ucs.js';
import { t } from './i18n.js';
import { tAngle, fmtAngle } from './units.js';
import { deg, normAngle, gripMove } from './geom.js';
import { wallGripGhost, wallGripPreview } from './walls-cmd.js';
import { dragPreview } from './gcons.js';
import { snapCycleNext } from './snapcycle.js';
import { SNAP_LABELS } from './view.js';   // MW.530: constrained geometry follows in the preview

export function mountCadTextEdit(ctx) {
  const { CS, settings, doc, view, pointerRested, autoGhosts, withNextGhost, fmtL } = ctx;

  function canSelectNow() { return !ctx.engine.busy || ctx.engine.expects === 'select'; }
  function wantsPoint() { return CS.gripEdit || ['point', 'distance', 'angle', 'drag'].includes(ctx.engine.expects) || (ctx.engine.expects === 'grab' && !!ctx.engine.waiting.opts.snap); }   // VX.4: a drag, and a pointer tool that asked for snap

  function updateCursorMode() {
    if (!wantsPoint()) view.state.cue = null;   // MW.849
    view.state.cursorMode = wantsPoint() || ctx.engine.expects === 'grab' ? 'point' : (ctx.engine.expects === 'select' || ctx.engine.expects === 'entity') ? 'select' : 'both';
    view.invalidate();
  }

  /** MW.200: the + marks: the acquired points and the temporary tracking points (TT). */
  const trackMarks = () => (CS.tempTrack?.length ? [...ctx.acquired, ...CS.tempTrack] : ctx.acquired);

  /** The point a click or a move stands for; TRACKING (TK) holds it level or plumb with its last point. */
  function pointFor(raw) {
    const p = pointFound(raw);
    return ctx.engine.trackingLock && !CS.gripEdit ? ctx.engine.trackingLock(p) : p;
  }

  /** Object snap, then object snap tracking, polar tracking, else ortho from the base point. */
  function pointFound(raw) {
    const base = CS.gripEdit ? CS.gripEdit.from : ctx.engine.base;
    view.state.track = trackMarks().length ? { rays: [], acquired: trackMarks() } : null;
    ctx.host.track = null;   // 0.12 (#1976): the tracking line the pointer is on, for a typed distance (commands.js point())
    if (CS.snapOnceKind === 'none') view.state.snap = view.state.cue = null;   // FX.34: typed "none" for this pick
    else if ((settings.osnap || CS.snapOnceKind) && !ctx.host.shift) {
      const w = ctx.engine.waiting;   // MW.200: a deferred perpendicular only where the prompt takes one (LINE)
      const defer = !CS.gripEdit && !!w?.opts?.defers && !w.from && !w.tt && !w.tk && !w.filter;
      const kinds = CS.snapOnceKind ? new Set([CS.snapOnceKind]) : settings.kinds;
      view.hoverCue?.(raw, { kinds, from: base ? base.x + ',' + base.y : '' });   // MW.849: the centre of the outline under the pointer
      const sc = CS.snapCycle;   // MW.1108: Tab stopped on one of several snaps: it holds while the pointer stays within the aperture
      if (sc && Math.hypot(sc.at.x - raw.x, sc.at.y - raw.y) > 10 / view.zoom) CS.snapCycle = null;
      const s = CS.snapCycle ? CS.snapCycle.list[CS.snapCycle.i] : view.snap(raw, { kinds, base, defer });
      view.state.snap = s;
      if (s && CS.snapCycle) {   // never acquired as a tracking point by cycling alone
        watchAcquire(null);
        return s.defer ? { x: s.x, y: s.y, [s.kind === 'perp' ? 'per' : 'tan']: { c: s.defer, near: { x: raw.x, y: raw.y } } } : { x: s.x, y: s.y };
      }
      if (s) {
        const per = s.defer && s.kind === 'perp';
        watchAcquire(per ? null : s);   // a deferred perpendicular is not a point yet: nothing to track from
        return s.defer ? { x: s.x, y: s.y, [per ? 'per' : 'tan']: { c: s.defer, near: { x: raw.x, y: raw.y } } } : { x: s.x, y: s.y }; }   // a deferred tangent travels with the point (DR.3)
    } else view.state.snap = view.state.cue = null;
    watchAcquire(null);
    if (isoState.on && settings.gsnap && !ctx.host.shift && view.gridStep) raw = isoSnap(raw, view.gridStep, view.ucsOrigin()); else   // ORS.10: the isometric grid's points
    if (settings.gsnap && !ctx.host.shift && view.gridStep) {   // FX: snap to grid (F9): the nearest grid point of the UCS, when no object snap took the point
      const a = view.ucsAngle(), o = view.ucsOrigin(), c = Math.cos(a), s = Math.sin(a), g = view.gridStep;
      const dx = raw.x - o.x, dy = raw.y - o.y, u = Math.round((c * dx + s * dy) / g) * g, v = Math.round((-s * dx + c * dy) / g) * g;
      raw = { x: o.x + c * u - s * v, y: o.y + s * u + c * v };
    }
    const tol = 8 / view.zoom;
    const pool = settings.otrack && settings.osnap ? trackMarks() : CS.tempTrack || [];   // TT tracks with OTRACK off too
    if (!ctx.host.shift && pool.length) {
      const r = trackPoint(pool, raw, { inc: settings.polarInc, tol, base, polarAll: settings.polar, start: activeUcs(doc)?.ang || 0 });
      if (r) {
        const from = r.rays[0].from;
        if (r.kind === 'one') ctx.host.track = { from: { x: from.x, y: from.y }, ang: r.rays[0].ang };
        view.state.track = { rays: r.rays, acquired: trackMarks(), label: r.kind === 'two' ? t('track.two') : tAngle('track.one', { d: fmtL(Math.hypot(r.x - from.x, r.y - from.y)) }, doc.meta, deg(normAngle(r.rays[0].ang - (activeUcs(doc)?.ang || 0)))) };
        return { x: r.x, y: r.y };
      }
    }
    if (isoState.on && base && (settings.ortho || (settings.polar && !ctx.host.shift))) { const q = isoPoint(raw, base, { ortho: settings.ortho, polar: settings.polar && !ctx.host.shift, tol }); return q ? { x: q.x, y: q.y } : raw; }   // ORS.10: Ortho and polar follow the isometric plane's axes
    const ua = activeUcs(doc)?.ang || 0;   // polar rays and ortho follow the UCS (DR.8)
    if (settings.polar && base && !ctx.host.shift) {
      const r = polarTrack(base, raw, { inc: settings.polarInc, tol, start: ua });
      if (r) { view.state.track = { rays: [r.ray], acquired: trackMarks(), label: tAngle('track.polar', { d: fmtL(r.d) }, doc.meta, deg(normAngle(r.ang - ua))) }; return { x: r.x, y: r.y }; }
    }
    if (settings.ortho && base) {
      const c = Math.cos(ua), s = Math.sin(ua), dx = raw.x - base.x, dy = raw.y - base.y, u = c * dx + s * dy, v = -s * dx + c * dy;
      return Math.abs(u) >= Math.abs(v) ? { x: base.x + c * u, y: base.y + s * u } : { x: base.x - s * v, y: base.y + c * v };
    }
    return raw;
  }

  /** MW.1108: Tab (dir 1) or Shift+Tab (dir -1) steps the marker through every object snap at the pointer. → true when a step was taken. */
  function snapTab(dir) {
    if (!wantsPoint() || !CS.lastRaw || ctx.host.shift || CS.snapOnceKind === 'none' || !(settings.osnap || CS.snapOnceKind)) return false;
    let sc = CS.snapCycle;
    if (sc && Math.hypot(sc.at.x - CS.lastRaw.x, sc.at.y - CS.lastRaw.y) > 10 / view.zoom) sc = CS.snapCycle = null;
    if (!sc) {
      const base = CS.gripEdit ? CS.gripEdit.from : ctx.engine.base;
      const w = ctx.engine.waiting;
      const defer = !CS.gripEdit && !!w?.opts?.defers && !w.from && !w.tt && !w.tk && !w.filter;
      const list = view.snap(CS.lastRaw, { kinds: CS.snapOnceKind ? new Set([CS.snapOnceKind]) : settings.kinds, base, defer, all: true });
      if (list.length < 2) return false;
      sc = { at: { x: CS.lastRaw.x, y: CS.lastRaw.y }, list, i: 0 };
    }
    sc.i = snapCycleNext(sc.i, sc.list.length, dir);
    CS.snapCycle = sc;
    const c = sc.list[sc.i];
    ctx.status?.(t('snap.cycle', { i: sc.i + 1, n: sc.list.length, kind: c.label || SNAP_LABELS[c.kind] || c.kind }));
    moveCursor(CS.lastRaw);
    return true;
  }

  function watchAcquire(sn) {
    if (!settings.otrack || !settings.osnap || !wantsPoint()) sn = null;
    if (CS.acq && sn && Math.abs(CS.acq.x - sn.x) < 1e-9 && Math.abs(CS.acq.y - sn.y) < 1e-9) return;
    if (CS.acq) { clearTimeout(CS.acq.timer); CS.acq = null; }
    if (!sn) return;
    CS.acq = { x: sn.x, y: sn.y };
    CS.acq.timer = setTimeout(() => {
      const i = ctx.acquired.findIndex((p) => Math.abs(p.x - CS.acq.x) < 1e-9 && Math.abs(p.y - CS.acq.y) < 1e-9);
      if (i >= 0) ctx.acquired.splice(i, 1); else { ctx.acquired.push({ x: CS.acq.x, y: CS.acq.y }); if (ctx.acquired.length > 7) ctx.acquired.shift(); }
      view.state.track = trackMarks().length ? { rays: [], acquired: trackMarks() } : null;
      view.invalidate();
    }, 400);
  }

  function moveCursor(raw) {
    const tm = performance.now();
    try { moveCursorNow(raw); } finally { const ms = performance.now() - tm; if (ms > 30) view.logFrame?.('pointer', tm, ms, { pick: Math.round(view.pickMs || 0) }); }
  }
  function moveCursorNow(raw) {
    view.pickMs = 0;
    view.state.cursor = raw;
    let p = raw;
    if (wantsPoint()) p = ctx.dynPoint(pointFor(raw)); else { view.state.snap = view.state.cue = null; CS.snapCycle = null; }
    ctx.host.cursor = p;
    ctx.engine.rawMove?.(p);   // MW.411: a LISP routine's grread follows the pointer
    if (view.state.box) view.state.box.b = raw;
    if (CS.cycle) { const a = view.toScreen(CS.cycle.at.x, CS.cycle.at.y), b = view.toScreen(raw.x, raw.y); if (Math.hypot(a.x - b.x, a.y - b.y) > 3) CS.cycle = null; }
    // the light pointer (pointer-perf.js): what is under a moving pointer is looked up when it rests, not on every move
    const light = ctx.governor.light, was = light ? [view.state.hover, view.state.preview, view.state.snap, view.state.track] : null;
    const idle = !wantsPoint() && !view.state.box && ctx.engine.expects !== 'grab';
    if (light && idle && !CS.cycle && !CS.ptrResting) { view.state.hover = null; clearTimeout(CS.ptrRestTimer); CS.ptrRestTimer = setTimeout(pointerRested, 90); }
    else { const tp = performance.now(); view.state.hover = idle ? (CS.cycle ? CS.cycle.ids[CS.cycle.i] : view.pick(raw)) : null; view.pickMs = performance.now() - tp; }
    const acted = CS.gripEdit ? CS.ga?.preview(p) : null;   // MW.1217: Move, Rotate, Scale, Mirror show the whole selection
    if (acted) view.state.preview = acted;
    else if (CS.gripEdit) {
      const e = doc.get(CS.gripEdit.id);
      const own = CS.plg?.preview(CS.gripEdit, p);   // MW.191: a polyline's grip, in the mode chosen from its menu
      const moved = e && !own ? gripMove(e, CS.gripEdit.key, p) : null;
      view.state.preview = own || (moved ? (wallGripGhost(doc, CS.gripEdit, p, { selection: ctx.host.selection, free: !!ctx.host.alt }) || wallGripPreview(moved) || [moved]) : []);   // a wall: what the joined walls will do too (FX.63)
      if (moved && !own && settings.solveDrag !== 'off' && doc.constraints.length && view.state.preview.length === 1 && view.state.preview[0] === moved) {   // MW.530: the rest follows while you drag (nothing is written until the click)
        const f = dragPreview(doc, [{ id: e.id, entity: moved }], CS.gripEdit.solve || (CS.gripEdit.solve = {}), (s) => ctx.status?.(s));
        if (f) { view.state.preview = f; CS.plg?.readDrag(CS.gripEdit, p, f.find((x) => x.id === e.id)); }   // the tag says what the solved drag gives
      }
    } else if (ctx.engine.busy) view.state.preview = withNextGhost(ctx.engine.preview(p), raw);
    else view.state.preview = autoGhosts(raw);
    const base = CS.gripEdit ? CS.gripEdit.from : ctx.engine.base;
    const uc = activeUcs(doc), q = toUcs(uc, p);   // the readout is in the UCS (DR.8)
    ctx.setCoords(fmtL(q.x) + ', ' + fmtL(q.y) + (base ? '   Δ ' + fmtL(Math.hypot(p.x - base.x, p.y - base.y)) + ' < ' + fmtAngle(doc.meta, deg(normAngle(Math.atan2(p.y - base.y, p.x - base.x) - (uc?.ang || 0)))) : ''));
    ctx.renderDyn();
    // the light pointer draws no crosshair, so a move that changed nothing on the overlay asks for no frame at all
    if (!light || !idle || CS.gripEdit || ctx.engine.busy || CS.drag || was[0] !== view.state.hover || was[1] !== view.state.preview || was[2] || was[3] || view.state.snap || view.state.track) view.invalidate();
  }
  function refreshCursor() { if (CS.lastRaw) moveCursor(CS.lastRaw); }

  return { canSelectNow, wantsPoint, updateCursorMode, pointFor, moveCursor, refreshCursor, snapTab };
}
