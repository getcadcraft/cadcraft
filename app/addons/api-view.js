/* SPDX-License-Identifier: Apache-2.0 */
/**
 * api-view.js — api.view and api.overlay for add-ons (VX.4, add-on API 1.8; docs/ADDONS-SPEC.md §5.4).
 *
 *   api.view      the drawing area as an add-on sees it: toScreen / toWorld / scale / box / size / space / units / onChange / cursor / onCursor
 *   api.overlay   add({ id, draw(ctx, v) }) → remove() · redraw()   drawing on the overlay canvas, above the drawing
 *
 * Frames: "screen" is CSS pixels from the top-left corner of the drawing area (of the active pane in a split screen), y down; "drawing
 * units" are the world units of the space being viewed (a sheet: paper units). A turned view (twist) is handled by toScreen / toWorld.
 *
 * One implementation for the add-on API and for the tests: nothing here is DOM-bound except the pointer listener of onCursor, which
 * needs view.over. A host without a view (a headless run) gets harmless answers.
 */

const MM = { millimeters: 1, centimeters: 10, meters: 1000, inches: 25.4, feet: 304.8, decimeters: 100, kilometers: 1e6, miles: 1609344, yards: 914.4, microns: 0.001, ussurveyfeet: 1200000 / 3937 };
const NAME = { millimeters: 'mm', centimeters: 'cm', meters: 'm', inches: 'in', feet: 'ft', decimeters: 'dm', kilometers: 'km', miles: 'mi', yards: 'yd', microns: 'um', ussurveyfeet: 'ft' };

/**
 * The length unit of the space being viewed → { unit, mmPerUnit }. A sheet: its paper's unit ('mm' → 1, 'in' → 25.4). The model: the
 * drawing's units (doc.meta.units, UNITS / INSUNITS: 'millimeters', 'inches', …); a feet-and-inches drawing without units counts in
 * inches; a drawing that says nothing: { unit: '', mmPerUnit: 1 } (one unit = one millimeter, the convention vector art uses).
 */
export function spaceUnits(doc) {
  const paper = doc?.layout?.paper;
  if (paper) return paper.unit === 'in' ? { unit: 'in', mmPerUnit: 25.4 } : { unit: 'mm', mmPerUnit: 1 };
  const u = String(doc?.meta?.units || '').toLowerCase();
  if (MM[u]) return { unit: NAME[u], mmPerUnit: MM[u] };
  const lu = doc?.meta?.lunits;
  if (lu === 3 || lu === 4) return { unit: 'in', mmPerUnit: 25.4 };   // engineering / architectural: inches
  return { unit: '', mmPerUnit: 1 };
}

/** 'model' or the open sheet's name. */
export const spaceName = (doc) => (!doc || doc.inModel ? 'model' : doc.layout?.name || 'model');

const num = (v) => Number.isFinite(v);
const pt = (p, what) => {
  if (!p || !num(p.x) || !num(p.y)) throw new Error(what + ': a point { x, y } with finite numbers');   // i18n-ignore (developer error)
  return p;
};

/** What the view says now, as a read-only helper: also what an overlay's draw(ctx, v) gets. */
export function viewReader(view, doc = view?.doc) {
  const r = {
    toScreen(p) { pt(p, 'view.toScreen'); const s = view.toScreen(p.x, p.y); return { x: s.x, y: s.y }; },
    toWorld(p) { pt(p, 'view.toWorld'); const w = view.toWorld(p.x, p.y); return { x: w.x, y: w.y }; },
    scale() { return view.zoom; },
    size() { return { w: view.w, h: view.h }; },
    box() {
      const c = [view.toWorld(0, 0), view.toWorld(view.w, 0), view.toWorld(view.w, view.h), view.toWorld(0, view.h)];
      const xs = c.map((q) => q.x), ys = c.map((q) => q.y);
      return { min: { x: Math.min(...xs), y: Math.min(...ys) }, max: { x: Math.max(...xs), y: Math.max(...ys) } };
    },
    space() { return spaceName(view.doc || doc); },
    units() { return spaceUnits(view.doc || doc); },
    twist() { return view.tw || 0; },
  };
  return r;
}

/** { view, overlay } for one add-on; `track(fn)` registers what is taken away when the add-on is switched off. */
export function makeViewApis({ ctx, track, addonId = '' }) {
  const view = () => ctx.view || null;
  const live = (fn, otherwise) => (...a) => { const v = view(); return v ? fn(v, ...a) : otherwise; };
  const rd = (v) => viewReader(v, ctx.doc);
  const snapshot = (v) => { const r = rd(v); return { scale: r.scale(), center: { x: v.cx, y: v.cy }, size: r.size(), space: r.space(), twist: r.twist() }; };
  const keyOf = (v) => [v.cx, v.cy, v.zoom, v.tw || 0, v.w, v.h, v.x0, v.y0, v.W, v.H, spaceName(v.doc || ctx.doc), v.panes?.active ?? -1, v.panes?.list?.length ?? 0].join('|');

  const own = [];   // removers of this add-on's listeners
  const keep = (off) => { own.push(off); return () => { const i = own.indexOf(off); if (i >= 0) own.splice(i, 1); off(); }; };
  track(() => { while (own.length) { try { own.pop()(); } catch { /* gone anyway */ } } });

  const viewApi = {
    toScreen: live((v, p) => rd(v).toScreen(p), null),
    toWorld: live((v, p) => rd(v).toWorld(p), null),
    scale: live((v) => v.zoom, 1),
    box: live((v) => rd(v).box(), null),
    size: live((v) => rd(v).size(), { w: 0, h: 0 }),
    space: () => spaceName(ctx.doc),
    units: () => spaceUnits(ctx.doc),
    /** fn({ scale, center, size, space, twist }) after a pan, zoom, resize, space or pane change; at most once per frame; → off. */
    onChange(fn) {
      if (typeof fn !== 'function') throw new Error('view.onChange: a function');   // i18n-ignore (developer error)
      const v = view();
      if (!v || typeof v.onAfterFrame !== 'function') return () => {};
      let was = keyOf(v);
      const off = v.onAfterFrame(() => {
        const k = keyOf(v);
        if (k === was) return;
        was = k;
        try { fn(snapshot(v)); } catch (err) { console.warn('add-on ' + addonId + ': view.onChange failed:', err); }   // i18n-ignore (developer message)
      });
      return keep(off);
    },
    /** The pointer over the drawing in drawing units ({ x, y }), or null when it is not over it. */
    cursor() {
      const v = view();
      if (!v || !pointer.at) return null;
      return rd(v).toWorld(pointer.at);
    },
    /** fn({ x, y } | null) when the pointer moved over the drawing or left it; at most once per frame; → off. */
    onCursor(fn) {
      if (typeof fn !== 'function') throw new Error('view.onCursor: a function');   // i18n-ignore (developer error)
      listeners.add(fn);
      pointer.attach();
      return keep(() => { listeners.delete(fn); if (!listeners.size) pointer.detach(); });
    },
  };

  // the pointer over the drawing (screen position kept, so a pan under a resting pointer still gives the right drawing point)
  const listeners = new Set();
  const pointer = {
    at: null, offs: [], raf: 0,
    attach() {
      const v = view(), over = v?.over;
      if (this.offs.length || !over?.addEventListener) return;
      const place = (e) => { const r = over.getBoundingClientRect(); this.at = { x: e.clientX - r.left - (v.x0 || 0), y: e.clientY - r.top - (v.y0 || 0) }; this.tick(); };
      const leave = () => { this.at = null; this.tick(); };
      over.addEventListener('pointermove', place, { passive: true });
      over.addEventListener('pointerleave', leave, { passive: true });
      this.offs.push(() => over.removeEventListener('pointermove', place), () => over.removeEventListener('pointerleave', leave));
    },
    tick() {
      if (this.raf) return;
      const go = () => {
        this.raf = 0;
        const c = viewApi.cursor();
        for (const f of [...listeners]) { try { f(c); } catch (err) { console.warn('add-on ' + addonId + ': view.onCursor failed:', err); } }   // i18n-ignore (developer message)
      };
      this.raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame(go) : (go(), 0);
    },
    detach() { while (this.offs.length) this.offs.pop()(); if (this.raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(this.raf); this.raf = 0; this.at = null; },
  };
  track(() => { listeners.clear(); pointer.detach(); });

  // ---- the overlay ----
  const items = new Map();   // id → { draw, bad: last logged ms }
  let off = null;
  const logged = new Map();
  function paint(c2d, v) {
    const r = rd(v), vv = { ...r, pane: { x: 0, y: 0, w: v.w, h: v.h }, dpr: v.dpr || 1 };
    for (const [id, it] of [...items]) {
      c2d.save();
      try {
        c2d.beginPath(); c2d.rect(0, 0, v.w, v.h); c2d.clip();   // never outside the pane
        c2d.beginPath();
        it.draw(c2d, vv);
      } catch (err) {
        const now = Date.now();
        if (now - (logged.get(id) || 0) > 1000) { logged.set(id, now); console.warn('add-on ' + addonId + ': overlay "' + id + '" failed:', err); }   // i18n-ignore (developer message)
      } finally { c2d.restore(); }
    }
  }
  function install() {
    const v = view();
    if (off || !v) return;
    const prev = v.extraOverlay;
    const gen = { alive: true };
    const mine = (c2d, vw) => { if (typeof prev === 'function') prev(c2d, vw); if (gen.alive && items.size) paint(c2d, vw); };
    v.extraOverlay = mine;
    off = () => {
      gen.alive = false;
      // others chained over ours (fields-ui, selection sets …): they call it, so it stays in the chain and just draws nothing
      if (v.extraOverlay === mine) v.extraOverlay = prev;
      off = null;
    };
  }
  const overlayApi = {
    /** Add a drawing on the overlay: { id, draw(ctx, v) } → remove(). The same id again replaces the first. */
    add(spec) {
      if (!spec || typeof spec.id !== 'string' || !spec.id || typeof spec.draw !== 'function') throw new Error('overlay.add: ({ id, draw(ctx, v) })');   // i18n-ignore (developer error)
      install();
      items.set(spec.id, { draw: spec.draw });
      overlayApi.redraw();
      const mine = items.get(spec.id);
      return keep(() => { if (items.get(spec.id) === mine) items.delete(spec.id); overlayApi.redraw(); });
    },
    /** Ask for an overlay repaint only (the drawing itself is not redrawn). */
    redraw() { view()?.invalidate?.(); },
  };
  track(() => { items.clear(); if (off) off(); overlayApi.redraw(); });

  return { view: viewApi, overlay: overlayApi };
}
