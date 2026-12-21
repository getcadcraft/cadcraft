/**
 * hatch-capture.js — a hatch pattern made from lines drawn in the drawing (DOM-free).
 *
 *   tileToLines(segments, tile, { maxLines = 64 }) → { lines, turned, dropped, warnings, count, refused }
 *     segments  straight pieces [x0, y0, x1, y1] in drawing units
 *     tile      { x, y, w, h }: one repeat of the pattern
 *     lines     pattern lines { angle, x, y, dx, dy, dashes } as hatch.js draws them (angle in counterclockwise degrees;
 *               dx is the shift ALONG the line from one line to the next, dy the distance ACROSS: the line's own turned frame)
 *
 * The idea: each piece, cut to the tile and moved so the tile's lower left corner is the origin, is one pattern line that
 * repeats with the tile. The lattice of repeats is (i·w, j·h). A line in direction (q·w, p·h) (p, q small whole numbers, no
 * common factor) is met again by the copies of itself at the lattice points; its neighbors lie wh/L apart (L = hypot(q·w, p·h)),
 * and the copy for step k is found from the whole numbers (i, j) with j·q − i·p = 1: its shift along is (i·q·w² + j·p·h²)/L.
 */

export const MAX_PQ = 12;
export const MAX_TURN_REFUSE = 2;     // degrees: a piece that would turn more than this is not taken
export const MAX_TURN_REPORT = 0.05;  // degrees: a turn below this is not worth saying

const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) { [a, b] = [b, a % b]; } return a; };
const DEG = 180 / Math.PI;

/** A piece cut to the rectangle (Liang–Barsky); null when nothing is left. */
export function clipToTile(seg, tile) {
  let [x0, y0, x1, y1] = seg;
  const dx = x1 - x0, dy = y1 - y0;
  let t0 = 0, t1 = 1;
  const eps = 1e-9 * Math.max(tile.w, tile.h);
  const edges = [[-dx, x0 - tile.x], [dx, tile.x + tile.w - x0], [-dy, y0 - tile.y], [dy, tile.y + tile.h - y0]];
  for (const [p, q] of edges) {
    if (Math.abs(p) < 1e-15) { if (q < -eps) return null; continue; }
    const r = q / p;
    if (p < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; }
  }
  if (t1 < t0) return null;
  return [x0 + t0 * dx, y0 + t0 * dy, x0 + t1 * dx, y0 + t1 * dy];
}

/** The directions that repeat exactly on this tile: [{ p, q, ang }] with ang in [0, 180). */
export function directions(w, h, maxPQ = MAX_PQ) {
  const out = [{ p: 0, q: 1, ang: 0 }, { p: 1, q: 0, ang: 90 }];
  for (let p = 1; p <= maxPQ; p++) for (let q = -maxPQ; q <= maxPQ; q++) {
    if (!q || gcd(p, q) !== 1) continue;
    out.push({ p, q, ang: Math.atan2(p * h, q * w) * DEG });
  }
  return out;
}

/** Whole numbers (i, j) with j·q − i·p = 1 (the lattice step that moves one line over). */
function step(p, q) {
  for (let r = 0; r <= 2 * MAX_PQ + 2; r++) for (const i of r ? [r, -r] : [0]) for (let j = -2 * MAX_PQ - 2; j <= 2 * MAX_PQ + 2; j++) {
    if (j * q - i * p === 1) return { i, j };
  }
  return null;
}

const round = (v, k = 6) => Math.round(v * 10 ** k) / 10 ** k;

export function tileToLines(segments, tile, { maxLines = 64 } = {}) {
  const { w, h } = tile;
  const out = { lines: [], turned: [], dropped: 0, warnings: [], count: 0, refused: false, pieces: 0 };
  if (!(w > 0 && h > 0)) { out.warnings.push({ key: 'hatchlib.capture.flat', vars: {} }); out.refused = true; return out; }
  const dirs = directions(w, h);
  const minLen = Math.min(w, h) / 1000;
  const seen = new Map();
  (segments || []).forEach((s, idx) => {
    const c = clipToTile(s, tile);
    if (!c) return;
    let [x0, y0, x1, y1] = c;
    x0 -= tile.x; x1 -= tile.x; y0 -= tile.y; y1 -= tile.y;
    let len = Math.hypot(x1 - x0, y1 - y0);
    if (len < minLen) { out.dropped++; return; }
    out.pieces++;
    let ang = Math.atan2(y1 - y0, x1 - x0) * DEG;
    if (ang < 0 || ang >= 180 - 1e-12) { ang = ((ang % 180) + 180) % 180; [x0, y0, x1, y1] = [x1, y1, x0, y0]; }
    let best = null, bd = Infinity;
    for (const d of dirs) {
      const diff = Math.min(Math.abs(d.ang - ang), 180 - Math.abs(d.ang - ang));
      if (diff < bd - 1e-12) { bd = diff; best = d; }
    }
    // the angle nearest, counting 180 as 0
    const signed = ((best.ang - ang + 540) % 360) - 180;
    if (bd > MAX_TURN_REFUSE) {
      out.warnings.push({ key: 'hatchlib.capture.w.far', vars: { piece: idx + 1, angle: round(ang, 2), near: round(best.ang, 2), off: round(bd, 2) } });
      out.dropped++; out.pieces--;
      return;
    }
    let sx = x0, sy = y0;
    if (bd > 1e-9) {
      // turn about the piece's middle
      const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, a = best.ang / DEG;
      sx = mx - Math.cos(a) * len / 2; sy = my - Math.sin(a) * len / 2;
      if (bd > MAX_TURN_REPORT) out.turned.push({ from: round(ang, 4), to: round(best.ang, 4), piece: idx + 1, by: round(Math.abs(signed), 4) });
    }
    const { p, q } = best;
    const L = Math.hypot(q * w, p * h);
    const st = step(p, q);
    const along = (st.i * q * w * w + st.j * p * h * h) / L;
    const dy = w * h / L;
    const dx = ((along % L) + L) % L;
    // the start moved into the first tile (any lattice copy is the same line)
    const ux = best.ang === 0 ? 1 : (q * w) / L, uy = (p * h) / L;
    sx = ((sx % w) + w) % w; sy = ((sy % h) + h) % h;
    if (Math.abs(sx - w) < 1e-9 * w) sx = 0;
    if (Math.abs(sy - h) < 1e-9 * h) sy = 0;
    const dashes = len >= L - 1e-9 * L ? [] : [len, -(L - len)];
    void ux; void uy;
    const key = [round(best.ang, 5), round(sx, 5), round(sy, 5), round(len, 5)].join('|');
    if (seen.has(key)) return;
    const line = { angle: best.ang, x: sx, y: sy, dx, dy, dashes };
    seen.set(key, line);
    out.lines.push(line);
  });
  out.count = out.lines.length;
  if (out.lines.length > maxLines) {
    out.warnings.push({ key: 'hatchlib.capture.toomany', vars: { n: out.lines.length, max: maxLines } });
    out.lines = []; out.refused = true;
  }
  return out;
}

const SKIPPED = new Set(['hatch', 'text', 'mtext', 'dim', 'mleader', 'picture', 'image', 'point', 'viewport', 'xline', 'ray', 'attdef', 'table', 'wipeout', 'underlay', 'solid3d']);

/**
 * The straight pieces of the objects that cross the tile.
 *   objects   the drawing's objects already limited to visible, thawed layers
 *   primsOf   (object) → primitives { k: 'L', x1, y1, x2, y2 } and { k: 'A', cx, cy, r, a0, a1 } (geom.js prims)
 * Curves become chords within a 200th of the tile's smaller side. Hatches, text, dimensions and pictures are skipped and counted.
 * → { segments, objects, skipped, curved }   curved: how many short pieces came from curves
 */
export function piecesFromObjects(objects, primsOf, tile) {
  const tol = Math.min(tile.w, tile.h) / 200;
  const x0 = tile.x, y0 = tile.y, x1 = tile.x + tile.w, y1 = tile.y + tile.h;
  const res = { segments: [], objects: 0, skipped: 0, curved: 0 };
  for (const e of objects) {
    if (SKIPPED.has(e.type)) { res.skipped++; continue; }
    let ps;
    try { ps = primsOf(e) || []; } catch { ps = []; }
    let used = false;
    for (const p of ps) {
      if (p.box) continue;
      const pieces = [];
      if (p.k === 'L') pieces.push([p.x1, p.y1, p.x2, p.y2]);
      else if (p.k === 'A' && p.r > 0) {
        const sweep = Math.abs(p.a1 - p.a0);
        const step = p.r > tol ? 2 * Math.acos(Math.max(-1, Math.min(1, 1 - tol / p.r))) : Math.PI / 2;
        const n = Math.max(2, Math.ceil(sweep / Math.max(step, 1e-3)));
        if (n > 4000) continue;
        let prev = null;
        for (let i = 0; i <= n; i++) {
          const a = p.a0 + (p.a1 - p.a0) * i / n, pt = [p.cx + p.r * Math.cos(a), p.cy + p.r * Math.sin(a)];
          if (prev) pieces.push([prev[0], prev[1], pt[0], pt[1]]);
          prev = pt;
        }
        res.curved += 0;   // counted below, for the pieces that stay
      } else continue;
      for (const s of pieces) {
        if (Math.max(s[0], s[2]) < x0 || Math.min(s[0], s[2]) > x1 || Math.max(s[1], s[3]) < y0 || Math.min(s[1], s[3]) > y1) continue;
        if (!clipToTile(s, tile)) continue;
        res.segments.push(s); used = true;
        if (p.k === 'A') res.curved++;
      }
    }
    if (used) res.objects++;
  }
  return res;
}
