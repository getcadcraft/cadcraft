/* SPDX-License-Identifier: Apache-2.0 */
/**
 * model.js — the weapons you hold in Blueprint Arena, built as little 3D CAD models: boxes and prisms (a receiver, a barrel, a magazine, a stock,
 * sights, a scope, the hands), turned, moved and shown in perspective with the faces that point away left out and the rest shaded by a light,
 * then outlined, so a barrel runs off toward the crosshair as it does in your own hands. No DOM: draws on any 2D canvas context.
 *
 * Model space: x to the right, y up, z away from you (metres, a rifle is about 0.9 long). A part is
 *   { k: 'box', c: [x, y, z], s: [w, h, d], rx?: pitch of the part }  or  { k: 'cyl', c: [x, y, z], r, l, n?: sides }  (a cylinder lies along z)
 * with `m` the material: 0 the body, 1 metal (lighter), 2 a hand.
 */
const P = (k, c, s, m = 0, extra = {}) => ({ k, c, s, m, ...extra });
const box = (c, s, m = 0, rx = 0) => ({ k: 'box', c, s, m, rx });
const cyl = (c, r, l, m = 1, n = 10) => ({ k: 'cyl', c, r, l, m, n });
void P;

export const MODELS = {
  knife: {
    parts: [
      box([0, 0.012, 0.20], [0.006, 0.050, 0.20], 1), box([0, 0.020, 0.335], [0.006, 0.034, 0.07], 1), box([0, 0.030, 0.38], [0.006, 0.014, 0.03], 1),
      box([0, 0, 0.075], [0.030, 0.034, 0.12], 0), box([0, 0, 0.125], [0.014, 0.075, 0.016], 1), box([0.003, -0.012, 0.05], [0.058, 0.060, 0.09], 2),
    ],
    pose: { pos: [0.10, -0.14, 0.36], yaw: -0.22, pitch: -0.05 }, muzzle: null,
  },
  pistol: {
    parts: [
      box([0, 0.040, 0.16], [0.034, 0.040, 0.22], 1), box([0, 0.008, 0.145], [0.032, 0.032, 0.19], 0), box([0, -0.050, 0.085], [0.032, 0.105, 0.052], 0, -0.2),
      box([0, -0.012, 0.155], [0.010, 0.008, 0.05], 1), cyl([0, 0.040, 0.285], 0.0085, 0.05, 1, 8),
      box([0, 0.064, 0.25], [0.005, 0.012, 0.008], 1), box([0, 0.064, 0.065], [0.020, 0.010, 0.008], 1),
      box([0.004, -0.058, 0.078], [0.050, 0.080, 0.078], 2, -0.2), box([-0.004, 0.012, 0.03], [0.040, 0.030, 0.05], 2),
    ],
    pose: { pos: [0.085, -0.125, 0.31], yaw: -0.10, pitch: 0.02 }, muzzle: [0, 0.040, 0.31],
  },
  smg: {
    parts: [
      box([0, 0.030, 0.18], [0.050, 0.070, 0.30], 0), box([0, 0.073, 0.18], [0.022, 0.012, 0.27], 1), cyl([0, 0.035, 0.38], 0.016, 0.14, 1, 10), cyl([0, 0.035, 0.46], 0.008, 0.04, 1, 8),
      box([0, -0.062, 0.17], [0.026, 0.130, 0.050], 1, 0.10), box([0, -0.040, 0.075], [0.034, 0.100, 0.050], 0, -0.25), box([0, 0.020, -0.03], [0.030, 0.045, 0.14], 0),
      box([0, -0.030, 0.31], [0.028, 0.080, 0.035], 0), box([0.004, -0.050, 0.07], [0.052, 0.080, 0.075], 2, -0.25), box([-0.01, -0.055, 0.31], [0.056, 0.075, 0.075], 2),
      box([0, 0.082, 0.30], [0.006, 0.020, 0.008], 1),
    ],
    pose: { pos: [0.105, -0.155, 0.40], yaw: -0.10, pitch: 0.03 }, muzzle: [0, 0.035, 0.48],
  },
  rifle: {
    parts: [
      box([0, 0.035, 0.19], [0.052, 0.075, 0.34], 0), box([0, 0.030, 0.43], [0.058, 0.060, 0.22], 0), cyl([0, 0.036, 0.64], 0.009, 0.20, 1, 8),
      box([0, 0.068, 0.71], [0.006, 0.030, 0.008], 1), box([0, 0.050, 0.69], [0.014, 0.022, 0.022], 1),
      box([0, 0.078, 0.22], [0.016, 0.010, 0.28], 1), box([0, 0.092, 0.16], [0.012, 0.035, 0.05], 1),
      box([0, -0.062, 0.22], [0.032, 0.140, 0.055], 1, 0.22), box([0, -0.050, 0.085], [0.036, 0.100, 0.052], 0, -0.22),
      box([0, 0.030, -0.10], [0.040, 0.080, 0.22], 0), box([0.005, -0.056, 0.078], [0.056, 0.082, 0.078], 2, -0.22), box([-0.008, -0.030, 0.43], [0.062, 0.062, 0.095], 2),
    ],
    pose: { pos: [0.11, -0.165, 0.42], yaw: -0.09, pitch: 0.03 }, muzzle: [0, 0.036, 0.75],
  },
  shotgun: {
    parts: [
      box([0, 0.030, 0.14], [0.050, 0.065, 0.24], 0), cyl([0, 0.046, 0.50], 0.014, 0.52, 1, 10), cyl([0, 0.012, 0.48], 0.012, 0.44, 1, 10),
      box([0, 0.006, 0.44], [0.052, 0.046, 0.14], 0), box([0, 0.010, -0.10], [0.042, 0.085, 0.24], 0), box([0, -0.040, 0.07], [0.034, 0.090, 0.050], 0, -0.2),
      box([0, 0.066, 0.74], [0.005, 0.008, 0.008], 1), box([0.004, -0.050, 0.07], [0.054, 0.080, 0.075], 2, -0.2), box([-0.006, -0.006, 0.44], [0.060, 0.062, 0.105], 2),
      box([0, 0.066, 0.30], [0.010, 0.006, 0.45], 1),
    ],
    pose: { pos: [0.11, -0.16, 0.42], yaw: -0.09, pitch: 0.03 }, muzzle: [0, 0.046, 0.78],
  },
  sniper: {
    parts: [
      box([0, 0.030, 0.12], [0.044, 0.065, 0.30], 0), cyl([0, 0.040, 0.62], 0.011, 0.62, 1, 10),
      cyl([0, 0.100, 0.16], 0.022, 0.22, 1, 12), cyl([0, 0.100, 0.285], 0.030, 0.045, 1, 12), cyl([0, 0.100, 0.035], 0.028, 0.04, 1, 12),
      box([0, 0.072, 0.10], [0.012, 0.025, 0.020], 1), box([0, 0.072, 0.22], [0.012, 0.025, 0.020], 1),
      box([0.038, 0.045, 0.085], [0.045, 0.012, 0.012], 1), box([0.062, 0.045, 0.085], [0.012, 0.022, 0.022], 1),
      box([0, 0.010, -0.12], [0.040, 0.085, 0.28], 0), box([0, 0.058, -0.05], [0.036, 0.020, 0.12], 0),
      box([-0.02, -0.02, 0.62], [0.008, 0.07, 0.008], 1, 0.35), box([0.02, -0.02, 0.62], [0.008, 0.07, 0.008], 1, 0.35),
      box([0, -0.040, 0.06], [0.034, 0.090, 0.050], 0, -0.2), box([0.004, -0.048, 0.055], [0.054, 0.080, 0.075], 2, -0.2), box([-0.01, -0.02, 0.32], [0.060, 0.060, 0.10], 2),
    ],
    pose: { pos: [0.105, -0.165, 0.44], yaw: -0.08, pitch: 0.03 }, muzzle: [0, 0.040, 0.95],
  },
};

const BASE = [[24, 66, 128], [58, 112, 176], [16, 46, 96]];   // body, metal, hand
const LIGHT = (() => { const l = [-0.35, 0.85, -0.4], n = Math.hypot(...l); return l.map((v) => v / n); })();

function rotX(p, a) { const c = Math.cos(a), s = Math.sin(a); return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c]; }
function rotY(p, a) { const c = Math.cos(a), s = Math.sin(a); return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c]; }
function rotZ(p, a) { const c = Math.cos(a), s = Math.sin(a); return [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]]; }

const BOX_FACES = [[[4, 5, 6, 7], [0, 0, 1]], [[1, 0, 3, 2], [0, 0, -1]], [[5, 1, 2, 6], [1, 0, 0]], [[0, 4, 7, 3], [-1, 0, 0]], [[3, 7, 6, 2], [0, 1, 0]], [[0, 1, 5, 4], [0, -1, 0]]];

/** The faces of a part in model space: [{ pts: [[x, y, z]…], n: [nx, ny, nz], m }]. */
function facesOf(part) {
  const out = [], rx = part.rx || 0, [cx, cy, cz] = part.c;
  const place = (p) => { const q = rotX(p, rx); return [q[0] + cx, q[1] + cy, q[2] + cz]; };
  const turn = (n) => rotX(n, rx);
  if (part.k === 'box') {
    const k2 = part.m === 2 ? 0.78 : 1, [w, h, d] = part.s.map((v) => (v * k2) / 2);   // a hand is a little slimmer than the box that stands for it
    const V = [[-w, -h, -d], [w, -h, -d], [w, h, -d], [-w, h, -d], [-w, -h, d], [w, -h, d], [w, h, d], [-w, h, d]].map(place);
    for (const [idx, n] of BOX_FACES) out.push({ pts: idx.map((i) => V[i]), n: turn(n), m: part.m });
  } else {
    const n = part.n || 10, r = part.r, z0 = -part.l / 2, z1 = part.l / 2, ring = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; ring.push([r * Math.cos(a), r * Math.sin(a)]); }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, mid = ((i + 0.5) / n) * Math.PI * 2;
      out.push({ pts: [[ring[i][0], ring[i][1], z0], [ring[j][0], ring[j][1], z0], [ring[j][0], ring[j][1], z1], [ring[i][0], ring[i][1], z1]].map(place), n: turn([Math.cos(mid), Math.sin(mid), 0]), m: part.m });
    }
    out.push({ pts: ring.map((q) => place([q[0], q[1], z1])), n: turn([0, 0, 1]), m: part.m });
    out.push({ pts: ring.map((q) => place([q[0], q[1], z0])).reverse(), n: turn([0, 0, -1]), m: part.m });
  }
  return out;
}

const CACHE = new Map();
const facesFor = (key) => { let f = CACHE.get(key); if (!f) { f = MODELS[key].parts.flatMap(facesOf); CACHE.set(key, f); } return f; };

/**
 * Draw the weapon `key` in the lower right of a W by H picture. st: { kick (0..2), reload (0..1: how far through), swap (0..1), step, moving, t, flash,
 * swing (0..1, the knife), hurt }. Returns the muzzle's place on the picture ({ x, y } or null) so a flash can be put there.
 */
export function drawWeaponModel(ctx, W, H, u, key, st) {
  const M = MODELS[key]; if (!M) return null;
  const bob = st.moving ? Math.sin(st.step * 2.3) : Math.sin(st.t * 1.4) * 0.2, sway = st.moving ? Math.cos(st.step * 1.15) : 0;
  const reloadDip = st.reload > 0 ? Math.sin(st.reload * Math.PI) : 0;
  const pose = M.pose;
  const yaw = pose.yaw + (st.swing ? -st.swing * 0.9 : 0) + sway * 0.01 + reloadDip * 0.4, pitch = pose.pitch + st.kick * 0.045 + reloadDip * 0.5 + st.swap * 0.7, roll = (st.swing ? st.swing * 0.5 : 0) + reloadDip * 0.2;
  const tx = pose.pos[0] + sway * 0.006 - (st.swing ? st.swing * 0.1 : 0), ty = pose.pos[1] + bob * 0.006 - reloadDip * 0.12 - st.swap * 0.16 + (st.hurt ? (Math.random() - 0.5) * 0.01 : 0), tz = pose.pos[2] - st.kick * 0.035 + (st.swing ? st.swing * 0.06 : 0);
  const f = Math.max(H, W * 0.5) * 1.0, cx = W / 2, cy = H / 2;
  const tf = (p) => { let q = rotZ(rotX(rotY(p, yaw), pitch), roll); q = [q[0] + tx, q[1] + ty, q[2] + tz]; return q; };
  const faces = [];
  for (const fc of facesFor(key)) {
    const pts = fc.pts.map(tf), n = rotZ(rotX(rotY(fc.n, yaw), pitch), roll);
    let mx = 0, my = 0, mz = 0; for (const q of pts) { mx += q[0]; my += q[1]; mz += q[2]; } mx /= pts.length; my /= pts.length; mz /= pts.length;
    if (n[0] * mx + n[1] * my + n[2] * mz >= 0) continue;   // facing away from you
    if (pts.some((q) => q[2] < 0.04)) continue;
    faces.push({ pts, n, mz, m: fc.m });
  }
  faces.sort((a, b) => b.mz - a.mz);
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  for (const fc of faces) {
    const tone = 0.42 + 0.58 * Math.max(0, fc.n[0] * LIGHT[0] + fc.n[1] * LIGHT[1] + fc.n[2] * LIGHT[2]), b = BASE[fc.m];
    ctx.fillStyle = `rgb(${Math.round(b[0] * tone)},${Math.round(b[1] * tone)},${Math.round(b[2] * tone)})`;
    ctx.beginPath();
    fc.pts.forEach((q, i) => { const x = cx + (f * q[0]) / q[2], y = cy - (f * q[1]) / q[2]; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = fc.m === 2 ? 'rgba(160,215,250,0.55)' : 'rgba(215,240,255,0.95)'; ctx.lineWidth = Math.max(1, u * (fc.m === 1 ? 1.4 : 1.8)); ctx.stroke();
  }
  ctx.restore();
  if (!M.muzzle) return null;
  const q = tf(M.muzzle);
  return q[2] > 0.04 ? { x: cx + (f * q[0]) / q[2], y: cy - (f * q[1]) / q[2] } : null;
}
