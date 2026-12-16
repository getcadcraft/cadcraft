/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pointer-grab.js — press, drag and release for commands and for add-on pointer tools (VX.4).
 *
 * The drawing's own pointer code (cadcraft.js) only knows a click: a point prompt resolves when the button goes UP. This file adds the
 * missing half without touching what a click does. It listens on the drawing's overlay canvas in the capture phase, looks at the
 * engine (commands.js) and, only when a command is waiting for one of these, tells it the press, the moves and the release:
 *
 *   c.drag(prompt, opts)          kind 'drag'   resolves { down, up, dragged, option? } when the button goes up (a click: dragged false, up = down)
 *   c.raw({ press: true })        kind 'raw'    besides move / pick / key: { type: 'down' | 'up', point, screen, buttons, shift, ctrl, alt, meta, dragged }
 *   c.grab({ snap, onEvent, onText })  kind 'grab'   the pointer tool: stays until Escape; onEvent('down' | 'move' | 'up', ev) runs for each
 *
 * The drawing's own pan (middle button), the wheel, a second finger (pinch) and the right button keep working as they do: this file only
 * takes the primary button (and the first finger), and the app's click for it is dropped while one of these waits (cadui-cycle-grips.js).
 * A second finger ends a drag with `cancelled: true`.
 *
 *   installPointerGrab({ over, view, engine, CS, host, pos, paneFromEvent, pointFor, touchPts }) → { runTool(spec) → { stop(), active() }, off() }
 *
 * A tool runs as a command (Engine.runTool), so it is "the running command": Escape or any other command ends it, no undo step is
 * made for the tool itself (what it changes goes through doc.change, one step each).
 */
import { Cancel } from './commands.js';

const WIGGLE = 4, WIGGLE_TOUCH = 10, CLICK_MS = 450;

export function installPointerGrab(ctx) {
  const { over, view, engine, CS, host } = ctx;
  let g = null;            // the press in progress: { id, sx, sy, down: {x, y}, dragged, detail }
  let last = null;         // the last pointer event seen over the drawing
  let clicks = { at: 0, x: 0, y: 0, n: 0 };
  const offs = [];
  const on = (target, type, fn, opts) => { target.addEventListener(type, fn, opts); offs.push(() => target.removeEventListener(type, fn, opts)); };

  /** What is waiting for the pointer: 'grab' | 'drag' | 'rawpress' | null. */
  const mode = () => {
    const w = engine.waiting;
    if (!w) return engine.rawMode && engine.rawPress ? 'rawpress' : null;
    if (w.kind === 'grab') return 'grab';
    if (w.kind === 'drag') return 'drag';
    if (w.kind === 'raw' && w.opts.press) return 'rawpress';
    return null;
  };
  const snapWanted = () => { const w = engine.waiting; return w?.kind === 'drag' || (w?.kind === 'grab' && !!w.opts.snap); };

  const screenOf = (e) => ctx.pos(e);
  const detailsOf = (e) => ({ buttons: e?.buttons ?? 0, shift: !!e?.shiftKey, ctrl: !!e?.ctrlKey, alt: !!e?.altKey, meta: !!e?.metaKey, pointerType: e?.pointerType || 'mouse', pressure: e?.pressure ?? 0 });
  const point = (raw, snap) => {
    if (!snap) return { x: raw.x, y: raw.y };
    const q = ctx.pointFor(raw);
    return { x: q.x, y: q.y };
  };
  const evOf = (e, raw, q, extra = {}) => {
    const s = view.toScreen(raw.x, raw.y);
    return { x: q.x, y: q.y, raw: { x: raw.x, y: raw.y }, sx: s.x, sy: s.y, ...detailsOf(e), down: !!g, dragged: !!g?.dragged, detail: g?.detail ?? 0, ...extra };
  };

  function dispatch(kind, ev) {
    const w = engine.waiting, m = mode();
    if (m === 'grab') { try { w.opts.onEvent?.(kind, ev); } catch (err) { console.warn('pointer tool:', err); } }   // i18n-ignore (developer message)
    else if (m === 'rawpress' && kind !== 'move') {
      if (engine.rawLastMove) { engine.rawEvent({ type: 'move', point: engine.rawLastMove }); engine.rawLastMove = null; }   // a move that is still waiting goes first
      engine.rawEvent({ type: kind, point: { x: ev.raw.x, y: ev.raw.y }, screen: { x: ev.sx, y: ev.sy }, buttons: ev.buttons, shift: ev.shift, ctrl: ev.ctrl, alt: ev.alt, meta: ev.meta, dragged: ev.dragged });
    }
  }

  function begin(e) {
    const m = mode();
    if (!m || e.button !== 0) return;
    last = e;
    // a second finger: the drawing pinches; a drag in progress ends (the first finger's press was ours)
    if (e.pointerType === 'touch' && ctx.touchPts && ctx.touchPts.size >= 1 && !ctx.touchPts.has(e.pointerId)) { finish(e, true); return; }
    const p = screenOf(e);
    if (view.entered && !view.insideEntered(p.x, p.y)) return;
    if (ctx.paneFromEvent(e)) return;   // the first click into another pane only makes it the active one
    const raw = view.toWorld(p.x, p.y), q = point(raw, snapWanted());
    const now = e.timeStamp || performance.now();
    clicks = now - clicks.at < CLICK_MS && Math.hypot(clicks.x - p.x, clicks.y - p.y) < 6 ? { at: now, x: p.x, y: p.y, n: clicks.n + 1 } : { at: now, x: p.x, y: p.y, n: 1 };
    g = { id: e.pointerId, sx: p.x, sy: p.y, down: { x: q.x, y: q.y }, dragged: false, detail: clicks.n };
    const w = engine.waiting;
    if (m === 'drag') { engine.dragState = { down: { ...g.down }, dragged: false }; if (w.opts.fromDown) engine.base = { ...g.down }; }
    dispatch('down', evOf(e, raw, q));
  }

  function wiggle(e) {
    last = e;
    if (!g || g.id !== e.pointerId || g.dragged) return;
    const p = screenOf(e);
    if (Math.hypot(p.x - g.sx, p.y - g.sy) > (e.pointerType === 'touch' ? WIGGLE_TOUCH : WIGGLE)) { g.dragged = true; if (engine.dragState) engine.dragState.dragged = true; }
  }

  /** The button went up (or the press was cancelled by a second finger / the browser). */
  function finish(e, cancelled) {
    if (!g || (e.pointerId !== undefined && g.id !== e.pointerId && !cancelled)) return;
    const gesture = g;
    g = null;
    const m = mode();
    if (!m) { engine.dragState = null; return; }
    const p = screenOf(e), raw = view.toWorld(p.x, p.y);
    cancelled = cancelled || !CS.down;   // the drawing let go of the press itself (a second finger, a long press)
    const q = gesture.dragged ? point(raw, snapWanted()) : { ...gesture.down };
    g = gesture;   // evOf reads the press
    const ev = evOf(e, raw, q, { down: false, dragged: gesture.dragged, cancelled: !!cancelled });
    g = null;
    if (m === 'drag') {
      const w = engine.waiting;
      engine.dragState = null;
      if (!cancelled && w?.kind === 'drag') engine.resolve({ down: { ...gesture.down }, up: { x: q.x, y: q.y }, dragged: gesture.dragged });
      return;
    }
    dispatch('up', ev);
  }

  on(over, 'pointerdown', begin, true);
  on(over, 'pointermove', wiggle, true);
  on(over, 'pointerup', (e) => finish(e, false), true);
  on(over, 'pointercancel', (e) => finish(e, true), true);

  // the moves come through the drawing's own pointer update (snap, tracking, preview all done): Engine.rawMove(p)
  engine.moveHook = (p) => {
    if (mode() !== 'grab') return;
    const raw = view.state.cursor || p;
    dispatch('move', evOf(last, raw, p));
  };

  // keys while a tool runs: the tool may take one (return true); Escape and typing into a field are always the app's
  const keys = ctx.keyTarget || (typeof window !== 'undefined' ? window : null);
  if (keys) on(keys, 'keydown', (e) => {
    const w = engine.waiting;
    if (w?.kind !== 'grab' || !w.opts.onKey || e.key === 'Escape' || (typeof document !== 'undefined' && document.querySelector('dialog[open]'))) return;
    const n = e.target;
    if (n && n.tagName && /^(INPUT|TEXTAREA|SELECT)$/.test(n.tagName) && n.getClientRects().length > 0) return;
    let took = false;
    try { took = w.opts.onKey({ key: e.key, code: e.code, shift: e.shiftKey, ctrl: e.ctrlKey, alt: e.altKey, meta: e.metaKey, repeat: e.repeat, type: 'keydown' }) === true; } catch (err) { console.warn('pointer tool:', err); }   // i18n-ignore (developer message)
    if (took) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);

  /** Run a pointer tool: { id, cursor?, snap?, onEvent(kind, ev), onKey?(ev), onText?(text), onCancel?() }. */
  function runTool(spec) {
    let running = false, stopped = false;
    const api = {
      active: () => running,
      start() {
        if (running) return;
        running = true; stopped = false;
        const hadCrosshair = view.state.crosshair;
        engine.runTool('tool:' + spec.id, async (c) => {
          if (spec.cursor) { if (over.style) over.style.cursor = spec.cursor; view.state.crosshair = false; view.invalidate(); }
          try {
            if (stopped) return;
            await c.grab({ snap: !!spec.snap, onEvent: spec.onEvent, onKey: spec.onKey, onText: spec.onText });
          } catch (err) {
            if (!(err instanceof Cancel)) throw err;
            if (!stopped) try { spec.onCancel?.(); } catch (e2) { console.warn('pointer tool:', e2); }   // i18n-ignore (developer message)
          } finally {
            running = false; g = null; engine.dragState = null;
            if (spec.cursor) { if (over.style) over.style.cursor = ''; view.state.crosshair = hadCrosshair; view.invalidate(); }
          }
        });
      },
      stop() {
        if (!running) return;
        stopped = true;
        if (engine.waiting?.kind === 'grab') engine.escape();
      },
    };
    return api;
  }

  return { runTool, off() { while (offs.length) offs.pop()(); engine.moveHook = null; } };
}
