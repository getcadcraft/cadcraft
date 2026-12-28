/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — message names and storage keys. */
/**
 * tiled-picture.js — a large TIFF shown and plotted by its tiles (0.16, MW.1432). Such a picture is never decoded whole:
 * the view asks for the tiles of the level nearest the screen's pixels (from above), a plot for the plotted window at the
 * paper's dots per inch, in bands. Decoded tiles are kept up to a memory limit (the IMAGECACHE command), least recently
 * used first out; decoding runs in tiled-worker.js where the page has workers.
 *
 * Levels: level k is the picture 2^k times smaller. Where the file has a reduced copy that is fine enough it is read;
 * else the finer pixels are averaged as they are read. The coarsest level (at most OVERVIEW pixels a side) is made once
 * and always kept, so there is something to show while tiles arrive.
 *
 *   isTiledLayout(page)                       → should a TIFF page be a tiled picture?
 *   tiledOf(rec)                              → the TiledPicture of a stored record { tiled, bytes | blob, w, h }
 *   await renderRect(tiff, rect)              → { rgba, w, h }   rect = { x, y, w, h (file pixels, y down), outW, outH }
 *   plotWindow(place, clips)                  → the file pixels of a placed picture that fall inside every clip box
 */
import { openTiff, bytesSource, blobSource } from './raster/tiff.js';
import { adjustPixels, colourNeutral, adjustKey } from './picture-adjust.js';

export const TILED_PIXELS = 40e6;      // a TIFF with more pixels is read by its tiles
export const TILE = 512, OVERVIEW = 1024, BAND = 512;
export const DEFAULT_CACHE_MB = 256, MIN_CACHE_MB = 64, MAX_CACHE_MB = 4096;
const STORE = 'cadcraft.pictures.cacheMB';
const SOURCE_BAND = 2e6;               // file pixels read for one piece of an average
const MAX_SIDE = 4096;                 // the widest piece put together for one draw

export const isTiledLayout = (p) => !!p && (p.w * p.h > TILED_PIXELS || (p.tiled && p.levels.length > 1));

let limitMB = 0;
export function cacheLimitMB() {
  if (!limitMB) { let v = 0; try { v = +globalThis.localStorage?.getItem(STORE); } catch { /* no storage */ } limitMB = v >= MIN_CACHE_MB && v <= MAX_CACHE_MB ? v : DEFAULT_CACHE_MB; }
  return limitMB;
}
export function setCacheLimitMB(mb) {
  limitMB = Math.max(MIN_CACHE_MB, Math.min(MAX_CACHE_MB, Math.round(mb) || DEFAULT_CACHE_MB));
  try { globalThis.localStorage?.setItem(STORE, String(limitMB)); } catch { /* no storage */ }
  trim();
  return limitMB;
}
/** The reader's own store of decoded strips and tiles, out of the same limit. */
export const readerBytes = () => Math.min(96, Math.max(32, cacheLimitMB() / 4)) * 1024 * 1024;

/** A window of the file (file pixels, y down) averaged to outW × outH, read from the coarsest level that is fine enough. */
export async function renderRect(tiff, { x, y, w, h, outW, outH }) {
  const page = tiff.pages[0], want = Math.min(w / outW, h / outH);
  let level = 0;
  page.levels.forEach((l, i) => { if (page.w / l.w <= want * 1.01) level = i; });
  const lv = page.levels[level], fx = page.w / lv.w, fy = page.h / lv.h;
  const edges = (start, step, n, size) => {
    const a = new Int32Array(n), b = new Int32Array(n);
    for (let i = 0; i < n; i++) {
      a[i] = Math.min(size - 1, Math.max(0, Math.floor(start + i * step + 1e-6)));
      b[i] = Math.min(size, Math.max(a[i] + 1, Math.floor(start + (i + 1) * step + 1e-6)));
    }
    return [a, b];
  };
  const [xa, xb] = edges(x / fx, w / outW / fx, outW, lv.w), [ya, yb] = edges(y / fy, h / outH / fy, outH, lv.h);
  const left = xa[0], width = xb[outW - 1] - left, rows = Math.max(1, Math.floor(SOURCE_BAND / width));
  const rgba = new Uint8ClampedArray(outW * outH * 4);
  for (let j = 0; j < outH;) {
    const top = ya[j];
    let end = j + 1;
    while (end < outH && yb[end] - top <= rows) end++;
    const r = await tiff.readRegion(0, level, left, top, width, yb[end - 1] - top);
    for (; j < end; j++) {
      for (let i = 0; i < outW; i++) {
        let rr = 0, g = 0, b = 0, a = 0, n = 0;
        for (let sy = ya[j] - top; sy < yb[j] - top; sy++) for (let sx = xa[i] - left; sx < xb[i] - left; sx++) {
          const k = sy * r.w + sx;
          rr += r.rgb[k * 3]; g += r.rgb[k * 3 + 1]; b += r.rgb[k * 3 + 2]; a += r.alpha ? r.alpha[k] : 255; n++;
        }
        const o = (j * outW + i) * 4;
        rgba[o] = rr / n; rgba[o + 1] = g / n; rgba[o + 2] = b / n; rgba[o + 3] = a / n;
      }
    }
  }
  return { rgba, w: outW, h: outH, level };
}

/**
 * The part of a placed picture a plot needs: `place` = { x, y (its lower-left corner), ux, uy, vx, vy (one pixel along and up),
 * w, h }, `boxes` = [{ x0, y0, x1, y1 }] in the same space. → { x, y, w, h } in file pixels (y down), or null (none of it).
 */
export function plotWindow(place, boxes) {
  const b = { x0: -Infinity, y0: -Infinity, x1: Infinity, y1: Infinity };
  for (const c of boxes) { b.x0 = Math.max(b.x0, c.x0); b.y0 = Math.max(b.y0, c.y0); b.x1 = Math.min(b.x1, c.x1); b.y1 = Math.min(b.y1, c.y1); }
  const det = place.ux * place.vy - place.uy * place.vx;
  if (!(b.x1 > b.x0 && b.y1 > b.y0) || !(Math.abs(det) > 1e-300)) return null;
  let x0 = 0, x1 = place.w, y0 = 0, y1 = place.h;
  if (Number.isFinite(b.x0 + b.x1 + b.y0 + b.y1)) {
    const pts = [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]].map(([px, py]) => {
      const dx = px - place.x, dy = py - place.y;
      return [(dx * place.vy - dy * place.vx) / det, place.h - (place.ux * dy - place.uy * dx) / det];
    });
    x0 = Math.max(0, Math.floor(Math.min(...pts.map((p) => p[0])) + 1e-6)); x1 = Math.min(place.w, Math.ceil(Math.max(...pts.map((p) => p[0])) - 1e-6));
    y0 = Math.max(0, Math.floor(Math.min(...pts.map((p) => p[1])) + 1e-6)); y1 = Math.min(place.h, Math.ceil(Math.max(...pts.map((p) => p[1])) - 1e-6));
  }
  return x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
}

// ---------------------------------------------------------------------------------------------- where the decoding runs

let worker = null, jobs = 0, pictures = 0;
const waiting = new Map();
const inline = new WeakMap();   // no worker (Node, or it could not start): the file is read here
function startWorker() {
  if (worker !== null) return worker;
  worker = false;
  if (typeof Worker === 'function' && typeof window !== 'undefined') {
    try {
      const w = new Worker(new URL('./tiled-worker.js', import.meta.url), { type: 'module' });
      w.onmessage = (e) => { const j = waiting.get(e.data.id); if (!j) return; waiting.delete(e.data.id); if (e.data.error) j.no(Object.assign(new Error(e.data.error), { key: e.data.error })); else j.ok(e.data); };
      w.onerror = () => { worker = false; for (const j of waiting.values()) j.no(new Error('worker')); waiting.clear(); };
      worker = w;
    } catch { worker = false; }
  }
  return worker;
}

/** A large picture of a drawing: its page table, its coarsest level and what was asked of it (`stats`). */
export class TiledPicture {
  constructor(rec) {
    this.rec = rec;
    this.id = ++pictures;
    this.w = rec.w; this.h = rec.h;
    this.top = Math.max(0, Math.ceil(Math.log2(Math.max(rec.w, rec.h) / OVERVIEW)));   // the coarsest level
    this.over = null;            // its pixels, a canvas (or { rgba, w, h } where there is none)
    this.stats = { level: null, asked: [], file: { reads: 0, bytes: 0, tiles: 0 } };
  }
  size(k) { return { w: Math.ceil(this.w / 2 ** k), h: Math.ceil(this.h / 2 ** k) }; }
  blob() { return (this._blob ||= this.rec.blob || new Blob([this.rec.bytes], { type: 'image/tiff' })); }
  async render(rect) {
    const w = startWorker();
    if (w) {
      const id = ++jobs;
      const got = await new Promise((ok, no) => { waiting.set(id, { ok, no }); w.postMessage({ id, pic: this.id, blob: this.blob(), cacheBytes: readerBytes(), rect }); });
      this.stats.file = got.stats;
      return got;
    }
    let p = inline.get(this);
    if (!p) inline.set(this, (p = openTiff(this.rec.blob ? blobSource(this.rec.blob) : bytesSource(this.rec.bytes), { cacheBytes: readerBytes() })));
    const tiff = await p, out = await renderRect(tiff, rect);
    this.stats.file = { ...tiff.stats };
    return out;
  }
  /** The coarsest level, made once. */
  overview() {
    return (this._over ||= (async () => {
      const s = this.size(this.top), got = await this.render({ x: 0, y: 0, w: this.w, h: this.h, outW: s.w, outH: s.h });
      this.over = canvasOf(got) || got;
      this.pixels = got;
      return got;
    })().catch((e) => { this.failed = e.key || e.message; return null; }));
  }
  tileRect(k, tx, ty) {
    const s = 2 ** k, size = this.size(k), outW = Math.min(TILE, size.w - tx * TILE), outH = Math.min(TILE, size.h - ty * TILE);
    return { x: tx * TILE * s, y: ty * TILE * s, w: outW * s, h: outH * s, outW, outH };
  }
}

const known = new WeakMap();
export const all = new Set();   // for tests and the memory report
export function tiledOf(rec) {
  let t = known.get(rec);
  if (!t) { known.set(rec, (t = new TiledPicture(rec))); all.add(t); if (all.size > 64) all.delete(all.values().next().value); }
  return t;
}

function canvasOf({ rgba, w, h }) {
  if (typeof ImageData !== 'function') return null;
  const cv = newCanvas(w, h);
  if (!cv) return null;
  cv.getContext('2d').putImageData(new ImageData(rgba, w, h), 0, 0);
  return cv;
}
const newCanvas = (w, h) => (typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(w, h) : typeof document !== 'undefined' ? Object.assign(document.createElement('canvas'), { width: w, height: h }) : null);

// ---------------------------------------------------------------------------------------------- the tile cache (all pictures)

const cache = new Map();   // key → { img: ImageData, bytes }, least recently used first
let held = 0;
export const cacheHeld = () => held;
const tileLimit = () => cacheLimitMB() * 1024 * 1024 - readerBytes();
function trim(keep = null) {
  for (const [k, v] of cache) { if (held <= tileLimit()) break; if (keep?.has(k)) continue; cache.delete(k); held -= v.bytes; }
}
const queue = new Map();   // key → { pic, k, tx, ty, onReady }, the newest wants last
const busy = new Set();
let visible = new Set();
function pump() {
  while (busy.size < 2 && queue.size) {
    const [key, q] = [...queue].pop();
    queue.delete(key);
    if (cache.has(key) || busy.has(key)) continue;
    busy.add(key);
    const rect = q.pic.tileRect(q.k, q.tx, q.ty);
    q.pic.stats.asked.push(key.slice(key.indexOf('/') + 1));
    if (q.pic.stats.asked.length > 4000) q.pic.stats.asked.splice(0, 2000);
    q.pic.render(rect).then((got) => {
      const img = new ImageData(got.rgba, got.w, got.h);
      cache.set(key, { img, bytes: got.rgba.length }); held += got.rgba.length;
      trim(visible);
      later(q.onReady);
    }, (e) => { q.pic.failed = e.key || e.message; }).finally(() => { busy.delete(key); pump(); });
  }
}
const calls = new Set();
/** Redraws are gathered to one a frame: many tiles arrive close together. */
function later(fn) {
  if (!fn) return;
  calls.add(fn);
  if (calls.size === 1) (typeof requestAnimationFrame === 'function' ? requestAnimationFrame : setTimeout)(() => { const list = [...calls]; calls.clear(); for (const f of list) f(); });
}
export const idle = () => !busy.size && !queue.size;

/**
 * Draw one placement on a canvas. `m` = [a, b, c, d, e, f] takes file pixels (y down) to CSS pixels; `dpr` device pixels
 * per CSS pixel. The caller has set the clip, alpha and blend. `adj` = the colour change. Nothing is waited for: what is
 * there is drawn (coarse under what is missing), the rest asked for, and `onReady` called when more can be drawn.
 */
export function drawTiled(ctx, rec, m, { dpr = 1, adj = null, onReady } = {}) {
  const pic = tiledOf(rec);
  if (!pic.over) { if (!pic.failed) pic.overview().then((got) => { if (got) later(onReady); }); return; }
  const [a, b, c, d, e, f] = m.map((v) => v * dpr);
  const det = a * d - b * c;
  if (!(Math.abs(det) > 1e-300)) return;
  // the part of the picture the canvas shows
  const cw = ctx.canvas.width, ch = ctx.canvas.height;
  const pts = [[0, 0], [cw, 0], [cw, ch], [0, ch]].map(([x, y]) => [((x - e) * d - (y - f) * c) / det, (a * (y - f) - b * (x - e)) / det]);
  const x0 = Math.max(0, Math.min(...pts.map((p) => p[0]))), x1 = Math.min(pic.w, Math.max(...pts.map((p) => p[0])));
  const y0 = Math.max(0, Math.min(...pts.map((p) => p[1]))), y1 = Math.min(pic.h, Math.max(...pts.map((p) => p[1])));
  if (!(x1 > x0 && y1 > y0)) return;
  let k = Math.max(0, Math.min(pic.top, Math.floor(Math.log2(1 / Math.max(Math.hypot(a, b), Math.hypot(c, d))) + 1e-9)));
  let span, tx0, tx1, ty0, ty1, W, H;
  for (;; k++) {
    span = TILE * 2 ** k;
    const size = pic.size(k);
    tx0 = Math.floor(x0 / span); tx1 = Math.ceil(x1 / span) - 1; ty0 = Math.floor(y0 / span); ty1 = Math.ceil(y1 / span) - 1;
    W = Math.min(size.w, (tx1 + 1) * TILE) - tx0 * TILE; H = Math.min(size.h, (ty1 + 1) * TILE) - ty0 * TILE;
    if (k >= pic.top || (W <= MAX_SIDE && H <= MAX_SIDE)) break;
  }
  pic.stats.level = k;
  const s = 2 ** k, have = [], want = [];
  if (k < pic.top) {
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      const key = pic.id + '/' + k + '/' + tx + '/' + ty, got = cache.get(key);
      if (got) { cache.delete(key); cache.set(key, got); have.push([key, tx, ty, got.img]); } else want.push([key, tx, ty]);
    }
  }
  visible = new Set(have.map((h) => h[0]));
  // the piece put together for this window: kept while the same tiles and settings are asked for
  const tone = adj && !colourNeutral(adj) ? adj : null;
  const sig = [k, tx0, ty0, tx1, ty1, have.length, tone ? adjustKey(tone) : ''].join(',');
  if (pic.piece?.sig !== sig) {
    const cv = pic.piece?.cv?.width === W && pic.piece.cv.height === H ? pic.piece.cv : newCanvas(W, H), g = cv.getContext('2d', { willReadFrequently: !!tone });
    g.clearRect(0, 0, W, H);
    if (k >= pic.top || want.length) {   // coarse under what is not there yet
      const os = 2 ** pic.top / s;
      g.drawImage(pic.over, -tx0 * TILE, -ty0 * TILE, pic.over.width * os, pic.over.height * os);
    }
    for (const [, tx, ty, img] of have) g.putImageData(img, (tx - tx0) * TILE, (ty - ty0) * TILE);
    if (tone) { const id = g.getImageData(0, 0, W, H); adjustPixels(id.data, tone); g.putImageData(id, 0, 0); }
    pic.piece = { sig, cv };
  }
  ctx.save();
  ctx.setTransform(a, b, c, d, e, f);
  ctx.beginPath(); ctx.rect(0, 0, pic.w, pic.h); ctx.clip();
  ctx.drawImage(pic.piece.cv, tx0 * span, ty0 * span, W * s, H * s);
  ctx.restore();
  if (want.length && !pic.failed) {
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, far = ([, tx, ty]) => Math.hypot((tx + 0.5) * span - mx, (ty + 0.5) * span - my);
    want.sort((p, q) => far(q) - far(p));   // the middle last: it is taken first
    for (const [key, tx, ty] of want) { queue.delete(key); queue.set(key, { pic, k, tx, ty, onReady }); }
    while (queue.size > 96) queue.delete(queue.keys().next().value);
    pump();
  }
}

/**
 * A window of the picture at the paper's resolution, in bands: `dpmm` = dots per millimetre on the paper, `mmPx` =
 * the size of one file pixel there (never finer than the file). `band(rgba, top, rows)` is awaited for each; `overlap`
 * output rows are added under each band but the last (a PDF's pieces then leave no seam). → { outW, outH }
 */
export async function plotBands(rec, win, { dpmm, mmPxX, mmPxY, overlap = 0, adj = null }, band) {
  const pic = tiledOf(rec);
  const outW = Math.max(1, Math.round(win.w * Math.min(1, mmPxX * dpmm))), outH = Math.max(1, Math.round(win.h * Math.min(1, mmPxY * dpmm)));
  const step = win.h / outH, tone = adj && !colourNeutral(adj) ? adj : null;
  for (let top = 0; top < outH; top += BAND) {
    const rows = Math.min(BAND + overlap, outH - top);
    const got = await pic.render({ x: win.x, y: win.y + top * step, w: win.w, h: rows * step, outW, outH: rows });
    pic.stats.plot = { level: got.level, outW, outH, window: win };
    if (tone) adjustPixels(got.rgba, tone);
    await band(got.rgba, top, rows);
  }
  return { outW, outH };
}

if (typeof window !== 'undefined') window.ccTiled = { pictures: all, held: cacheHeld, idle, limitMB: cacheLimitMB, readerBytes };
