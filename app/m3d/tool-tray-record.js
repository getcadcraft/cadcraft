/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — data fields. */
/**
 * tool-tray-record.js — the Tool tray's settings and tools as they are kept and read back (0.16 MW.1532): starting values and
 * cleaning. Read from model files, so untrusted. No imports: component-made.js reads it with every file.
 */
export const TRAY = {
  l: 220, w: 120, h: 25, radius: 4, floor: 2, u: 5, v: 3, n: 4, clearance: 0.5, depth: 15, gap: 5, recessD: 22,
  // holes under the feet of a grid block (MW.1589): the grid bin's names, starting sizes and limits
  holes: 'none', magnetD: 6.5, magnetH: 2.4, screwD: 3.0, screwH: 6.0,
  edge: 0.8,   // the least wall left between a pocket and the outside of the body
  maxSide: 600, maxHeight: 150, maxTools: 40, maxPoints: 4000,
};
export const HOLES = ['none', 'magnet', 'screw', 'both'];
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const num = (v, d) => (v !== '' && v !== null && v !== undefined && Number.isFinite(Number(v)) ? Number(v) : d);

export function cleanSettings(j = {}) {
  const x = j && typeof j === 'object' ? j : {};
  const f = (k, lo, hi) => clamp(num(x[k], TRAY[k]), lo, hi);
  return {
    kind: x.kind === 'block' ? 'block' : 'tray',
    l: f('l', 20, TRAY.maxSide), w: f('w', 20, TRAY.maxSide), h: f('h', 3, TRAY.maxHeight), radius: f('radius', 0, 60), floor: f('floor', 0.4, 40),
    u: Math.round(f('u', 1, 8)), v: Math.round(f('v', 1, 8)), n: Math.round(f('n', 2, 20)),
    clearance: f('clearance', 0, 5), depth: f('depth', 0.4, TRAY.maxHeight), gap: f('gap', 0, 50), recessD: f('recessD', 6, 60),
    holes: HOLES.includes(x.holes) ? x.holes : 'none', magnetD: f('magnetD', 2, 12), magnetH: f('magnetH', 0.5, 6), screwD: f('screwD', 1.5, 6), screwH: f('screwH', 1, 12),
  };
}

export function cleanItem(j) {
  if (!j || typeof j !== 'object' || !Array.isArray(j.pts) || j.pts.length < 3 || j.pts.length > TRAY.maxPoints) return null;
  const pts = [];
  for (const p of j.pts) {
    const a = num(p?.[0], NaN), b = num(p?.[1], NaN);
    if (!(Math.abs(a) <= 2000 && Math.abs(b) <= 2000)) return null;
    pts.push([a, b]);
  }
  const at = [0, 1].map((k) => { const v = num(j.at?.[k], NaN); return v >= 0 && v <= 1 ? v : null; });
  const depth = num(j.depth, NaN);
  return {
    name: String(j.name ?? '').replace(/[\u0000-\u001f]/g, ' ').slice(0, 60), pts,
    x: clamp(num(j.x, 0), -2000, 2000), y: clamp(num(j.y, 0), -2000, 2000), angle: num(j.angle, 0) % 360, mirror: !!j.mirror,
    depth: depth > 0 ? Math.min(depth, TRAY.maxHeight) : null, recess: [0, 1, 2].includes(Number(j.recess)) ? Number(j.recess) : 1, at, cut: !!j.cut,
  };
}

/** The record of a placed tray (def.made.tray): {settings, tools, source, sig: what the shape was like when it was made}. */
export function cleanTray(j) {
  if (!j || typeof j !== 'object' || !Array.isArray(j.items)) return null;
  const items = j.items.slice(0, TRAY.maxTools).map(cleanItem).filter(Boolean);
  if (!items.length) return null;
  const sig = j.sig && typeof j.sig === 'object' ? { f: num(j.sig.f, 0), v: num(j.sig.v, 0), c: num(j.sig.c, 0) } : { f: 0, v: 0, c: 0 };
  return { settings: cleanSettings(j.settings), items, source: String(j.source ?? '').replace(/[\u0000-\u001f]/g, ' ').slice(0, 120), sig };
}
