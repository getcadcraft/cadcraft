/* SPDX-License-Identifier: Apache-2.0 */
/**
 * render.js — Blueprint Arena's picture, all of it drawn as vectors on blueprint paper:
 *   drawFrame  the first-person view: hidden-line walls with seams and a dado line, a perspective floor grid, glass and low cover you see
 *              through, jointed line figures, pickups, grenades, tracers, sparks, bullet marks, seven weapon models, the sniper scope,
 *              and a CAD-style heads-up display with a compass, a kill feed, a plan minimap and a scoreboard
 *   drawPlan   the top-down view laid over the REAL drawing (the caller hands it the drawing's own world-to-screen function): a sight cone
 *              that lights what you can see and dims the rest, the people in it, pickups, shots and blasts
 * Draws on any 2D canvas context it is handed; no DOM of its own (bin/test-arena.mjs draws on a recording stand-in).
 */
import { castRay } from './world.js';
import { WEAPONS, GRENADE, summary, scoreboard } from './game.js';
import { drawWeaponModel } from './model.js';

export const FOV = 66;                 // degrees across the screen
const EYE = 1.6, NEAR = 0.15, BOT_H = 1.8;
const LINE = '#a6e3ff', DIM = 'rgba(166,227,255,';
const norm = (a) => { a %= Math.PI * 2; if (a > Math.PI) a -= Math.PI * 2; if (a < -Math.PI) a += Math.PI * 2; return a; };

/** The view as slices: [{ depth (straight ahead, metres), seg, u, hits: see-through surfaces in front, nearest last }] for n columns. */
export function columns(game, n, fov = FOV) {
  const p = game.player, half = Math.tan((fov * Math.PI) / 360), out = new Array(n);
  for (let i = 0; i < n; i++) {
    const off = Math.atan((((i + 0.5) / n) * 2 - 1) * half), ang = p.a - off, cs = Math.cos(off);
    const hits = [];
    const hit = castRay(game.world, p.x, p.y, Math.cos(ang), Math.sin(ang), 400, hits);
    for (const h of hits) h.depth = Math.max(0.05, h.t * cs);
    hits.reverse();   // far to near
    out[i] = hit ? { depth: Math.max(0.05, hit.t * cs), seg: hit.seg, u: hit.u, hits } : { depth: 400, seg: null, u: 0, hits };
  }
  return out;
}

// ---- colors ---------------------------------------------------------------------------------------------------------------------------

const WALL_BASE = [[16, 54, 112], [11, 40, 88], [24, 70, 130]];   // north-south, east-west, the edge of the world
const SHADES = WALL_BASE.map((b) => Array.from({ length: 40 }, (_, i) => { const k = Math.max(0.16, 1 - i / 26); return `rgb(${Math.round(b[0] * k)},${Math.round(b[1] * k)},${Math.round(b[2] * k)})`; }));

function colorOf(game, a) {
  if (game.mode === 'dm') return a === game.player ? '#6fe0a0' : `hsl(${(a.id * 67 + 8) % 360},90%,64%)`;
  return a.team === game.player.team ? '#55e6c1' : '#ff6b57';
}
const rgba = (hex, al) => { const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex); return m ? `rgba(${parseInt(m[1], 16)},${parseInt(m[2], 16)},${parseInt(m[3], 16)},${al})` : hex; };
const PICK = { health: '#56e08a', armor: '#5aa9ff', ammo: '#ffc84a' };

// ---- the camera -----------------------------------------------------------------------------------------------------------------------

function camera(game, W, H, fov) {
  const p = game.player, focal = W / 2 / Math.tan((fov * Math.PI) / 360);
  const bob = p.moving && p.alive ? Math.sin(p.step * 2.3) * 0.035 : 0;
  const eye = p.alive ? EYE + bob : 0.5;
  const horizon = Math.round(H * 0.5 + bob * focal * 0.25 + p.kick * H * 0.006);
  return { x: p.x, y: p.y, a: p.a, fx: Math.cos(p.a), fy: Math.sin(p.a), rx: Math.sin(p.a), ry: -Math.cos(p.a), W, H, focal, horizon, eye, fov };
}
/** World point (metres, height z) → screen { x, y, d (depth) }, or null when it is behind the camera. */
function proj(cam, x, y, z) {
  const dx = x - cam.x, dy = y - cam.y, d = dx * cam.fx + dy * cam.fy;
  if (d < NEAR) return null;
  return { x: cam.W / 2 + ((dx * cam.rx + dy * cam.ry) / d) * cam.focal, y: cam.horizon + ((cam.eye - z) / d) * cam.focal, d };
}
/** A 3D line, clipped at the near plane, added to the current path. Returns false when none of it is in front of the camera. */
function seg3(ctx, cam, ax, ay, az, bx, by, bz) {
  const da = (ax - cam.x) * cam.fx + (ay - cam.y) * cam.fy, db = (bx - cam.x) * cam.fx + (by - cam.y) * cam.fy, cut = NEAR * 1.02;
  if (da < cut && db < cut) return false;
  if (da < cut) { const t = (cut - da) / (db - da); ax += (bx - ax) * t; ay += (by - ay) * t; az += (bz - az) * t; }
  else if (db < cut) { const t = (cut - db) / (da - db); bx += (ax - bx) * t; by += (ay - by) * t; bz += (az - bz) * t; }
  const a = proj(cam, ax, ay, az), b = proj(cam, bx, by, bz);
  if (!a || !b) return false;
  ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
  return true;
}

// ---- the first-person frame -----------------------------------------------------------------------------------------------------------

/**
 * Draw one frame. view: { width, height, paused, minimap, message, board, fov? }.
 */
export function drawFrame(ctx, game, view) {
  const W = view.width, H = view.height, u = Math.max(0.55, Math.min(2.2, H / 720)), p = game.player, S = summary(game);
  const fov = p.zoomed ? WEAPONS.sniper.zoom : (view.fov || FOV);
  const cam = camera(game, W, H, fov);
  const n = Math.max(120, Math.min(720, Math.floor(W / 2))), cw = W / n, t = game.t;
  ctx.save();
  if (game.shake > 0.02) ctx.translate((Math.random() - 0.5) * 14 * u * game.shake, (Math.random() - 0.5) * 14 * u * game.shake);

  // paper: ceiling and floor
  let g = ctx.createLinearGradient(0, 0, 0, cam.horizon);
  g.addColorStop(0, '#030d22'); g.addColorStop(1, '#0a2a58');
  ctx.fillStyle = g; ctx.fillRect(-20, -20, W + 40, cam.horizon + 20);
  g = ctx.createLinearGradient(0, cam.horizon, 0, H);
  g.addColorStop(0, '#0d3a78'); g.addColorStop(1, '#06193a');
  ctx.fillStyle = g; ctx.fillRect(-20, cam.horizon, W + 40, H - cam.horizon + 20);
  floorGrid(ctx, cam, u);

  // walls
  const cols = columns(game, n, fov), tops = new Float64Array(n), bots = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const c = cols[i], sc = cam.focal / c.depth;
    tops[i] = cam.horizon - (3 - cam.eye) * sc; bots[i] = cam.horizon + cam.eye * sc;
    if (!c.seg) continue;
    const o = c.seg.border ? 2 : Math.abs(c.seg.nx) > Math.abs(c.seg.ny) ? 0 : 1;
    ctx.fillStyle = SHADES[o][Math.min(39, Math.floor(c.depth / 1.4))];
    ctx.fillRect(i * cw, tops[i], cw + 0.7, bots[i] - tops[i]);
  }
  // see-through surfaces (glass, low cover), far to near
  for (let i = 0; i < n; i++) {
    for (const h of cols[i].hits) {
      const sc = cam.focal / h.depth, top = cam.horizon - (h.seg.h - cam.eye) * sc, bot = cam.horizon + cam.eye * sc;
      if (h.seg.kind === 'glass') { ctx.fillStyle = 'rgba(120,210,255,0.16)'; ctx.fillRect(i * cw, top, cw + 0.7, bot - top); ctx.fillStyle = 'rgba(200,240,255,0.55)'; ctx.fillRect(i * cw, top, cw + 0.7, 1.4 * u); }
      else { ctx.fillStyle = SHADES[0][Math.min(39, Math.floor(h.depth / 1.4))]; ctx.fillRect(i * cw, top, cw + 0.7, bot - top); ctx.fillStyle = 'rgba(166,227,255,0.85)'; ctx.fillRect(i * cw, top, cw + 0.7, 1.8 * u); }
    }
  }
  wallLines(ctx, cols, tops, bots, cam, n, cw, u);

  // things standing in the view, far to near, each only where no wall is nearer
  const things = [];
  const toCam = (x, y) => { const dx = x - cam.x, dy = y - cam.y, d = dx * cam.fx + dy * cam.fy; return { d, s: dx * cam.rx + dy * cam.ry }; };
  for (const a of game.actors) { if (a === p || !a.alive) continue; const c = toCam(a.x, a.y); if (c.d > 0.3) things.push({ k: 'a', o: a, d: c.d, s: c.s }); }
  for (const k of game.pickups) { if (!k.alive) continue; const c = toCam(k.x, k.y); if (c.d > 0.3) things.push({ k: 'p', o: k, d: c.d, s: c.s }); }
  for (const q of game.projectiles) { const c = toCam(q.x, q.y); if (c.d > 0.3) things.push({ k: 'g', o: q, d: c.d, s: c.s }); }
  things.sort((a, b) => b.d - a.d);
  for (const th of things) {
    const sc = cam.focal / th.d, sx = W / 2 + (th.s / th.d) * cam.focal, half = (th.k === 'a' ? 0.7 : 0.45) * sc;
    if (sx + half < 0 || sx - half > W) continue;
    const c0 = Math.max(0, Math.floor((sx - half) / cw)), c1 = Math.min(n - 1, Math.floor((sx + half) / cw));
    let a0 = -1;
    for (let c = c0; c <= c1 + 1; c++) {
      const vis = c <= c1 && th.d < cols[c].depth;
      if (vis && a0 < 0) a0 = c;
      if (!vis && a0 >= 0) {
        ctx.save(); ctx.beginPath(); ctx.rect(a0 * cw, 0, (c - a0) * cw, H); ctx.clip();
        if (th.k === 'a') figure(ctx, game, cam, th, sx, sc, u, t);
        else if (th.k === 'p') pickup(ctx, cam, th, sx, sc, u, t);
        else grenade(ctx, cam, th, sx, sc, u, game);
        ctx.restore(); a0 = -1;
      }
    }
  }
  effects(ctx, game, cam, cols, n, cw, u);

  if (p.zoomed) scope(ctx, W, H, u); else if (p.alive) weapon(ctx, W, H, u, p, t);
  hud(ctx, game, S, W, H, u, view, cam);
  if (view.minimap) minimap(ctx, game, W, H, u);
  if (view.board) board(ctx, game, W, H, u);
  ctx.restore();
  if (view.paused || view.message) banner(ctx, W, H, u, view.message || '');
}

// ---- floor and ceiling grid -----------------------------------------------------------------------------------------------------------

function floorGrid(ctx, cam, u) {
  const R = 44;
  const bands = [[10, 0.36], [24, 0.2], [R, 0.1]];
  for (const [z, step, color] of [[0, 2, DIM], [3, 4, 'rgba(120,170,230,']]) {
    const x0 = Math.floor((cam.x - R) / step) * step, y0 = Math.floor((cam.y - R) / step) * step;
    for (let bi = 0; bi < bands.length; bi++) {
      const [lim, al] = bands[bi], prev = bi ? bands[bi - 1][0] : 0;
      ctx.beginPath();
      for (let gx = x0; gx <= cam.x + R; gx += step) { const dd = Math.abs(gx - cam.x); if (dd >= prev && dd < lim) seg3(ctx, cam, gx, cam.y - R, z, gx, cam.y + R, z); }
      for (let gy = y0; gy <= cam.y + R; gy += step) { const dd = Math.abs(gy - cam.y); if (dd >= prev && dd < lim) seg3(ctx, cam, cam.x - R, gy, z, cam.x + R, gy, z); }
      ctx.strokeStyle = color + (z ? al * 0.55 : al) + ')'; ctx.lineWidth = Math.max(1, u * (z ? 0.9 : 1.2)); ctx.stroke();
    }
  }
}

// ---- wall outlines, seams and the dado line ---------------------------------------------------------------------------------------------

function wallLines(ctx, cols, tops, bots, cam, n, cw, u) {
  const outline = new Path2D(), seams = new Path2D(), dado = new Path2D();
  let i0 = 0;
  const flush = (a, b) => {
    if (b < a || !cols[a].seg) return;
    outline.moveTo(a * cw, bots[a]); outline.lineTo(a * cw, tops[a]);
    for (let i = a; i <= b; i++) outline.lineTo((i + 0.5) * cw, tops[i]);
    outline.lineTo((b + 1) * cw, tops[b]); outline.lineTo((b + 1) * cw, bots[b]);
    for (let i = b; i >= a; i--) outline.lineTo((i + 0.5) * cw, bots[i]);
    outline.lineTo(a * cw, bots[a]);
    let last = Math.floor((cols[a].u * cols[a].seg.len) / 2);
    for (let i = a; i <= b; i++) {
      const idx = Math.floor((cols[i].u * cols[i].seg.len) / 2);
      if (idx !== last) { seams.moveTo(i * cw, tops[i]); seams.lineTo(i * cw, bots[i]); last = idx; }
      const y = cam.horizon + (cam.eye - 1.0) * (cam.focal / cols[i].depth);
      if (i === a) dado.moveTo(i * cw, y); else dado.lineTo((i + 0.5) * cw, y);
    }
  };
  for (let i = 1; i <= n; i++) {
    const same = i < n && cols[i].seg && cols[i].seg === cols[i - 1].seg && Math.abs(cols[i].depth - cols[i - 1].depth) < 0.6 + cols[i].depth * 0.08;
    if (!same) { flush(i0, i - 1); i0 = i; }
  }
  ctx.lineJoin = 'round';
  ctx.strokeStyle = DIM + '0.28)'; ctx.lineWidth = Math.max(1, u * 1.1); ctx.stroke(seams);
  ctx.strokeStyle = DIM + '0.45)'; ctx.lineWidth = Math.max(1, u * 1.4); ctx.stroke(dado);
  ctx.strokeStyle = 'rgba(80,160,230,0.45)'; ctx.lineWidth = Math.max(2, u * 4.2); ctx.stroke(outline);   // the glow under the line
  ctx.strokeStyle = LINE; ctx.lineWidth = Math.max(1.2, u * 1.7); ctx.stroke(outline);
}

// ---- people, pickups, grenades --------------------------------------------------------------------------------------------------------

function figure(ctx, game, cam, th, sx, sc, u, t) {
  const a = th.o, col = colorOf(game, a), yAt = (z) => cam.horizon + (cam.eye - z) * sc;
  const hr = Math.cos(a.a) * cam.rx + Math.sin(a.a) * cam.ry;                       // how far the body points to the screen's right
  const wf = Math.max(0.38, Math.abs(-Math.sin(a.a) * cam.rx + Math.cos(a.a) * cam.ry));   // how wide it shows
  const feet = yAt(0), swing = a.moving ? Math.sin(a.step * 3.4) * 0.26 : 0;
  const hot = a.hurt > 0, ink = hot ? '#ffffff' : col;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // shadow
  ctx.fillStyle = 'rgba(0,10,30,0.4)'; ctx.beginPath(); ctx.ellipse(sx, feet, 0.34 * sc, 0.09 * sc, 0, 0, Math.PI * 2); ctx.fill();
  const stroke2 = (draw) => { ctx.strokeStyle = rgba(ink.startsWith('#') ? ink : '#ffffff', 0.28); ctx.lineWidth = Math.max(3, 0.09 * sc); draw(); ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.4, 0.032 * sc); draw(); };
  // legs
  const hipY = yAt(0.92);
  for (const side of [-1, 1]) {
    const ph = side * swing, fx = sx + side * 0.09 * wf * sc + ph * hr * sc;
    stroke2(() => { ctx.beginPath(); ctx.moveTo(sx + side * 0.09 * wf * sc, hipY); ctx.lineTo(fx + side * 0.01 * sc, yAt(0.45)); ctx.lineTo(fx, feet - Math.max(0, -ph * side) * 0.06 * sc); ctx.stroke(); });
  }
  // torso
  const shY = yAt(1.45), tw = 0.23 * wf * sc, hw = 0.17 * wf * sc;
  ctx.fillStyle = rgba(col.startsWith('hsl') ? '#6fa0ff' : col, hot ? 0.55 : 0.2);
  ctx.beginPath(); ctx.moveTo(sx - tw, shY); ctx.lineTo(sx + tw, shY); ctx.lineTo(sx + hw, hipY); ctx.lineTo(sx - hw, hipY); ctx.closePath(); ctx.fill();
  stroke2(() => { ctx.beginPath(); ctx.moveTo(sx - tw, shY); ctx.lineTo(sx + tw, shY); ctx.lineTo(sx + hw, hipY); ctx.lineTo(sx - hw, hipY); ctx.closePath(); ctx.stroke(); });
  // arms and the weapon
  const handY = yAt(1.12), reach = hr * 0.42 * sc, gx = sx + tw * 0.9 + reach * 0.7, gunLen = hr * 0.55 * sc;
  stroke2(() => { ctx.beginPath(); ctx.moveTo(sx + tw, shY); ctx.lineTo(gx, handY); ctx.lineTo(gx + gunLen, handY - 0.05 * sc); ctx.moveTo(sx - tw, shY); ctx.lineTo(gx - 0.05 * sc, handY + 0.02 * sc); ctx.stroke(); });
  if (a.flash > 0) { ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = Math.max(2, 0.05 * sc); ctx.beginPath(); const mx = gx + gunLen * 1.05, my = handY - 0.05 * sc; for (let k = 0; k < 5; k++) { const an = k * 1.26; ctx.moveTo(mx, my); ctx.lineTo(mx + Math.cos(an) * 0.2 * sc, my + Math.sin(an) * 0.2 * sc); } ctx.stroke(); }
  // head
  const hy = yAt(1.66), hr2 = 0.115 * sc;
  ctx.fillStyle = rgba(col.startsWith('hsl') ? '#6fa0ff' : col, hot ? 0.6 : 0.25);
  ctx.beginPath(); ctx.arc(sx, hy, hr2, 0, Math.PI * 2); ctx.fill();
  stroke2(() => { ctx.beginPath(); ctx.arc(sx, hy, hr2, 0, Math.PI * 2); ctx.stroke(); });
  ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.2, 0.025 * sc); ctx.beginPath(); ctx.moveTo(sx - hr2 * 0.7 * (hr < 0 ? 1 : 0.5), hy - hr2 * 0.1); ctx.lineTo(sx + hr2 * 0.7, hy - hr2 * 0.1); ctx.stroke();
  // name and health, for friends always and for foes when near
  if (game.mode !== 'dm' && a.team === game.player.team || th.d < 22) {
    const by = yAt(BOT_H + 0.28), bw = 0.7 * sc;
    ctx.fillStyle = 'rgba(0,10,30,0.6)'; ctx.fillRect(sx - bw / 2, by, bw, Math.max(3, 0.06 * sc));
    ctx.fillStyle = a.hp > 50 ? '#56e08a' : a.hp > 25 ? '#ffc84a' : '#ff5a4a'; ctx.fillRect(sx - bw / 2, by, bw * Math.max(0, a.hp) / 100, Math.max(3, 0.06 * sc));
    if (th.d < 16) { ctx.font = `600 ${Math.max(9, Math.min(15 * u, 0.2 * sc))}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = ink; ctx.fillText(a.name, sx, by - 4); }
  }
  void t;
}

function pickup(ctx, cam, th, sx, sc, u, t) {
  const k = th.o, col = PICK[k.kind], bob = Math.sin(t * 3 + k.id) * 0.08, cy = cam.horizon + (cam.eye - (0.62 + bob)) * sc, r = 0.2 * sc, spin = Math.max(0.28, Math.abs(Math.cos(t * 1.8 + k.id)));
  ctx.strokeStyle = rgba(col, 0.5); ctx.lineWidth = Math.max(1.5, u * 2); ctx.beginPath(); ctx.ellipse(sx, cam.horizon + cam.eye * sc, 0.38 * sc, 0.1 * sc, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = rgba(col, 0.18); ctx.beginPath(); ctx.moveTo(sx, cy - r); ctx.lineTo(sx + r * spin, cy); ctx.lineTo(sx, cy + r); ctx.lineTo(sx - r * spin, cy); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.5, u * 2.2); ctx.stroke();
  ctx.lineWidth = Math.max(1.5, u * 2.4); ctx.beginPath();
  if (k.kind === 'health') { ctx.moveTo(sx, cy - r * 0.5); ctx.lineTo(sx, cy + r * 0.5); ctx.moveTo(sx - r * 0.5 * spin, cy); ctx.lineTo(sx + r * 0.5 * spin, cy); }
  else if (k.kind === 'armor') { ctx.moveTo(sx - r * 0.45 * spin, cy - r * 0.3); ctx.lineTo(sx, cy + r * 0.5); ctx.lineTo(sx + r * 0.45 * spin, cy - r * 0.3); }
  else { for (const o of [-0.3, 0, 0.3]) { ctx.moveTo(sx + o * r * spin, cy + r * 0.4); ctx.lineTo(sx + o * r * spin, cy - r * 0.35); } }
  ctx.stroke();
}

function grenade(ctx, cam, th, sx, sc, u, game) {
  const q = th.o, cy = cam.horizon + (cam.eye - q.z) * sc, r = Math.max(2.5, 0.09 * sc);
  ctx.fillStyle = '#10264d'; ctx.strokeStyle = colorOf(game, q.owner); ctx.lineWidth = Math.max(1.5, u * 2);
  ctx.beginPath(); ctx.arc(sx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  if (Math.floor(q.fuse * 6) % 2 === 0) { ctx.fillStyle = '#ff5a4a'; ctx.beginPath(); ctx.arc(sx, cy - r * 0.2, r * 0.35, 0, Math.PI * 2); ctx.fill(); }
}

// ---- tracers, sparks, rings, blasts, bullet marks --------------------------------------------------------------------------------------

function effects(ctx, game, cam, cols, n, cw, u) {
  const t = game.t;
  ctx.lineCap = 'round';
  for (const d of game.decals) {
    const pr = proj(cam, d.x, d.y, d.z); if (!pr) continue;
    const c = Math.max(0, Math.min(n - 1, Math.floor(pr.x / cw)));
    if (pr.d > cols[c].depth + 0.2) continue;
    const age = t - d.t0, al = Math.max(0, 1 - age / 25) * 0.7, r = Math.max(1.5, 0.07 * cam.focal / pr.d);
    ctx.strokeStyle = `rgba(166,227,255,${al})`; ctx.lineWidth = Math.max(1, u * 1.2);
    ctx.beginPath(); ctx.moveTo(pr.x - r, pr.y - r); ctx.lineTo(pr.x + r, pr.y + r); ctx.moveTo(pr.x + r, pr.y - r); ctx.lineTo(pr.x - r, pr.y + r); ctx.stroke();
  }
  for (const e of game.fx) {
    const age = (t - e.t0) / e.life; if (age < 0 || age > 1) continue;
    if (e.type === 'tracer') {
      ctx.beginPath(); if (!seg3(ctx, cam, e.x, e.y, e.z, e.x2, e.y2, e.z2)) continue;
      ctx.strokeStyle = `rgba(255,236,150,${0.85 * (1 - age)})`; ctx.lineWidth = Math.max(1, u * 2); ctx.stroke();
    } else if (e.type === 'spark') {
      const pr = proj(cam, e.x, e.y, e.z); if (!pr) continue;
      const r = (0.12 + 0.3 * age) * cam.focal / pr.d; ctx.strokeStyle = e.hit ? `rgba(255,120,100,${1 - age})` : `rgba(255,236,170,${1 - age})`; ctx.lineWidth = Math.max(1, u * 1.6);
      ctx.beginPath(); for (let k = 0; k < 7; k++) { const an = k * 0.9 + e.x * 3; ctx.moveTo(pr.x + Math.cos(an) * r * 0.4, pr.y + Math.sin(an) * r * 0.4); ctx.lineTo(pr.x + Math.cos(an) * r, pr.y + Math.sin(an) * r); } ctx.stroke();
    } else if (e.type === 'ring' || e.type === 'blast') {
      const R = (e.r || 1.5) * (e.type === 'blast' ? Math.min(1, age * 1.6) : age), steps = 28, z0 = e.type === 'blast' ? [0.1, 1.4] : [0.05];
      for (const z of z0) {
        ctx.beginPath(); let first = true, any = false;
        for (let k = 0; k <= steps; k++) { const an = (k / steps) * Math.PI * 2, pr = proj(cam, e.x + Math.cos(an) * R, e.y + Math.sin(an) * R, z); if (!pr) { first = true; continue; } if (first) { ctx.moveTo(pr.x, pr.y); first = false; } else ctx.lineTo(pr.x, pr.y); any = true; }
        if (any) { ctx.strokeStyle = e.type === 'blast' ? `rgba(255,170,70,${1 - age})` : `rgba(255,255,255,${0.8 * (1 - age)})`; ctx.lineWidth = Math.max(1.5, u * (e.type === 'blast' ? 3.5 : 2)); ctx.stroke(); }
      }
    } else if (e.type === 'flash') {
      const pr = proj(cam, e.x, e.y, e.z); if (!pr) continue;
      const r = Math.min(cam.W, 6 * cam.focal / pr.d) * (0.6 + age), g = ctx.createRadialGradient(pr.x, pr.y, 0, pr.x, pr.y, r);
      g.addColorStop(0, `rgba(255,240,200,${0.9 * (1 - age)})`); g.addColorStop(1, 'rgba(255,200,100,0)');
      ctx.fillStyle = g; ctx.fillRect(pr.x - r, pr.y - r, r * 2, r * 2);
    }
  }
}

// ---- what you hold ----------------------------------------------------------------------------------------------------------------------

function weapon(ctx, W, H, u, p, t) {
  const w = WEAPONS[p.weapon];
  const st = {
    kick: p.kick, reload: p.reload > 0 ? 1 - p.reload / w.reload : 0, swap: p.swap > 0 ? p.swap / 0.3 : 0, step: p.step, moving: p.moving, t, flash: p.flash, hurt: p.hurt > 0,
    swing: w.melee && p.cool > 0 ? Math.sin((1 - Math.min(1, p.cool * w.rate)) * Math.PI) : 0,
  };
  const m = drawWeaponModel(ctx, W, H, u, p.weapon, st);
  if (m && p.flash > 0) {   // a flash at the muzzle: a soft glow and a star of short lines
    const r = 46 * u * (0.7 + p.flash * 4), g = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, r);
    g.addColorStop(0, 'rgba(255,240,190,0.95)'); g.addColorStop(0.35, 'rgba(255,200,90,0.55)'); g.addColorStop(1, 'rgba(255,160,40,0)');
    ctx.fillStyle = g; ctx.fillRect(m.x - r, m.y - r, r * 2, r * 2);
    ctx.strokeStyle = '#fff2b0'; ctx.lineWidth = Math.max(1.5, 2.2 * u); ctx.beginPath();
    for (let i = 0; i < 8; i++) { const an = i * 0.785 + p.flash * 20; ctx.moveTo(m.x + Math.cos(an) * r * 0.25, m.y + Math.sin(an) * r * 0.25); ctx.lineTo(m.x + Math.cos(an) * r * (i % 2 ? 0.7 : 1), m.y + Math.sin(an) * r * (i % 2 ? 0.7 : 1)); }
    ctx.stroke();
  }
}

function scope(ctx, W, H, u) {
  const cx = W / 2, cy = H / 2, r = H * 0.46;
  ctx.fillStyle = 'rgba(0,4,14,0.96)'; ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.arc(cx, cy, r, 0, Math.PI * 2, true); ctx.fill('evenodd');
  ctx.strokeStyle = '#d3f0ff'; ctx.lineWidth = 3 * u; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 1.6 * u; ctx.beginPath(); ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy); ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r); ctx.stroke();
  ctx.fillStyle = '#d3f0ff'; for (let i = -6; i <= 6; i++) if (i) { ctx.fillRect(cx + i * 28 * u - 1.5, cy - 4 * u, 3, 8 * u); ctx.fillRect(cx - 4 * u, cy + i * 28 * u - 1.5, 8 * u, 3); }
}

// ---- the heads-up display -----------------------------------------------------------------------------------------------------------------

function hud(ctx, game, S, W, H, u, view, cam) {
  const p = game.player, tr = view.t || ((k) => k);
  if (p.hurt > 0 || p.hurtT > 0) { ctx.fillStyle = `rgba(210,40,30,${Math.min(0.4, p.hurt * 1.4)})`; ctx.fillRect(0, 0, W, H); }
  if (S.hp < 30 && p.alive) { const pulse = 0.12 + 0.08 * Math.sin(game.t * 6); const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.8); g.addColorStop(0, 'rgba(200,20,10,0)'); g.addColorStop(1, `rgba(200,20,10,${pulse + 0.2})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  const cx = W / 2, cy = cam.horizon;
  if (p.hurtT > 0) { const rel = norm(p.hurtFrom - p.a), an = -Math.PI / 2 - rel; ctx.strokeStyle = `rgba(255,60,50,${Math.min(1, p.hurtT)})`; ctx.lineWidth = 9 * u; ctx.beginPath(); ctx.arc(W / 2, H / 2, 150 * u, an - 0.25, an + 0.25); ctx.stroke(); }
  if (p.alive && !p.zoomed) {
    const gap = (5 + p.kick * 9 + p.moving * 4) * u, l = 11 * u;
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 2 * u; ctx.beginPath();
    ctx.moveTo(cx - gap - l, cy); ctx.lineTo(cx - gap, cy); ctx.moveTo(cx + gap, cy); ctx.lineTo(cx + gap + l, cy); ctx.moveTo(cx, cy - gap - l); ctx.lineTo(cx, cy - gap); ctx.moveTo(cx, cy + gap); ctx.lineTo(cx, cy + gap + l); ctx.stroke();
  }
  const sinceHit = game.t - (game.hitAt ?? -9);
  if (sinceHit < 0.22) { const k = (game.t - (game.killAt ?? -9)) < 0.3; ctx.strokeStyle = k ? '#ff5a4a' : '#ffffff'; ctx.lineWidth = 2.6 * u; const a = 9 * u, b = 20 * u; ctx.beginPath(); for (const sx of [-1, 1]) for (const sy of [-1, 1]) { ctx.moveTo(W / 2 + sx * a, H / 2 + sy * a); ctx.lineTo(W / 2 + sx * b, H / 2 + sy * b); } ctx.stroke(); }
  // compass: north is up the drawing (+y)
  const bearing = ((Math.PI / 2 - p.a) * 180) / Math.PI, cwid = 420 * u;
  ctx.save(); ctx.beginPath(); ctx.rect(cx - cwid / 2, 6 * u, cwid, 34 * u); ctx.clip();
  ctx.fillStyle = 'rgba(4,22,52,0.55)'; ctx.fillRect(cx - cwid / 2, 6 * u, cwid, 34 * u);
  ctx.strokeStyle = LINE; ctx.fillStyle = '#ffffff'; ctx.lineWidth = 1.4 * u; ctx.font = `600 ${13 * u}px system-ui, sans-serif`; ctx.textAlign = 'center';
  for (let d = -90; d <= 90; d += 5) { const b = Math.round((bearing + d) / 5) * 5, off = ((b - bearing) / 90) * (cwid / 2); const x = cx + off, deg = ((b % 360) + 360) % 360, big = deg % 15 === 0; ctx.beginPath(); ctx.moveTo(x, 40 * u); ctx.lineTo(x, (big ? 28 : 33) * u); ctx.stroke(); if (deg % 45 === 0) { ctx.fillText(({ 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' })[deg], x, 24 * u); } }
  ctx.restore(); ctx.fillStyle = '#ffe27a'; ctx.beginPath(); ctx.moveTo(cx, 42 * u); ctx.lineTo(cx - 5 * u, 49 * u); ctx.lineTo(cx + 5 * u, 49 * u); ctx.closePath(); ctx.fill();
  // score
  ctx.font = `700 ${16 * u}px system-ui, sans-serif`; ctx.textAlign = 'center';
  const head = S.mode === 'survival' ? tr('hud.survival', { wave: Math.max(1, S.wave), max: S.waveMax, lives: Math.max(0, S.lives), frags: S.you }) : tr('hud.score', { you: S.you, bots: S.bots, who: S.mode === 'dm' ? tr('hud.best-bot') : tr('hud.them'), limit: S.limit });
  ctx.fillStyle = 'rgba(4,22,52,0.7)'; const tw = ctx.measureText(head).width + 28 * u; ctx.fillRect(cx - tw / 2, 54 * u, tw, 30 * u); ctx.fillStyle = '#ffffff'; ctx.fillText(head, cx, 76 * u);
  // kill feed, in the style of a command history
  ctx.textAlign = 'left'; ctx.font = `500 ${13 * u}px ui-monospace, Menlo, Consolas, monospace`;
  let fy = 28 * u;
  for (const f of game.feed.slice(-5)) {
    const wn = f.weapon === 'grenade' ? tr('hud.grenade') : (WEAPONS[f.weapon] || { name: f.weapon }).name;
    const line = f.killer ? tr('hud.kill', { killer: f.killer, victim: f.victim, weapon: wn }) : tr('hud.down', { victim: f.victim });
    ctx.fillStyle = 'rgba(4,22,52,0.62)'; ctx.fillRect(12 * u, fy - 14 * u, ctx.measureText(line).width + 14 * u, 20 * u);
    ctx.fillStyle = f.mine ? '#6fe0a0' : f.you ? '#ff6b57' : '#cfe9ff'; ctx.fillText(line, 19 * u, fy); fy += 23 * u;
  }
  // health, armor
  const bx = 16 * u, by = H - 56 * u, bw = 230 * u;
  ctx.fillStyle = 'rgba(4,22,52,0.72)'; ctx.fillRect(bx - 4 * u, by - 6 * u, bw + 8 * u, 52 * u);
  ctx.fillStyle = S.hp > 35 ? '#6fe0a0' : '#ff6b57'; ctx.fillRect(bx, by, bw * S.hp / 100, 20 * u);
  ctx.fillStyle = '#5aa9ff'; ctx.fillRect(bx, by + 26 * u, bw * S.armor / 100, 12 * u);
  ctx.strokeStyle = '#d3f0ff'; ctx.lineWidth = 1.2 * u; ctx.strokeRect(bx, by, bw, 20 * u); ctx.strokeRect(bx, by + 26 * u, bw, 12 * u);
  ctx.font = `700 ${15 * u}px system-ui, sans-serif`; ctx.fillStyle = '#04122b'; ctx.textAlign = 'left'; ctx.fillText(String(S.hp), bx + 7 * u, by + 16 * u);
  // weapon and ammunition
  ctx.textAlign = 'right'; ctx.fillStyle = '#ffffff'; ctx.font = `700 ${19 * u}px system-ui, sans-serif`;
  const ammo = S.key === 'knife' ? '' : S.reloading ? tr('hud.reloading') : `${S.ammo} / ${S.reserve}`;
  ctx.fillText(`${S.weapon}   ${ammo}`, W - 18 * u, H - 44 * u);
  ctx.font = `600 ${13 * u}px system-ui, sans-serif`; ctx.fillStyle = '#cfe9ff'; ctx.fillText(tr('hud.grenades', { dots: '●'.repeat(S.grenades) + '○'.repeat(Math.max(0, 3 - S.grenades)) }), W - 18 * u, H - 22 * u);
  ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(207,233,255,0.6)'; ctx.fillText(tr('hud.keys'), W / 2, H - 10 * u);
  if (!p.alive) { ctx.fillStyle = 'rgba(0,10,30,0.55)'; ctx.fillRect(0, 0, W, H); }
}

function minimap(ctx, game, W, H, u) {
  const w = game.world, size = 160 * u, pad = 12 * u, k = Math.min(size / (w.x1 - w.x0), size / (w.y1 - w.y0));
  const bx = W - pad - size, by = pad + 40 * u;   // top right, under the compass's height
  const ox = bx + (size - (w.x1 - w.x0) * k) / 2, oy = by + (size - (w.y1 - w.y0) * k) / 2;
  const X = (x) => ox + (x - w.x0) * k, Y = (y) => oy + (w.y1 - y) * k;
  ctx.save();
  ctx.fillStyle = 'rgba(4,22,52,0.66)'; ctx.fillRect(bx - 4 * u, by - 4 * u, size + 8 * u, size + 8 * u);
  for (const kind of ['wall', 'low', 'glass']) {
    ctx.strokeStyle = kind === 'wall' ? 'rgba(232,241,255,0.92)' : kind === 'glass' ? 'rgba(130,215,255,0.8)' : 'rgba(150,170,200,0.7)'; ctx.lineWidth = Math.max(1, u * 1.2); ctx.beginPath();
    for (const s of w.segs) if (s.kind === kind) { ctx.moveTo(X(s.ax), Y(s.ay)); ctx.lineTo(X(s.bx), Y(s.by)); }
    ctx.stroke();
  }
  for (const k2 of game.pickups) if (k2.alive) { ctx.fillStyle = PICK[k2.kind]; ctx.fillRect(X(k2.x) - 1.8 * u, Y(k2.y) - 1.8 * u, 3.6 * u, 3.6 * u); }
  const p = game.player;
  for (const b of game.actors) if (b.alive && b !== p) { ctx.fillStyle = colorOf(game, b); ctx.beginPath(); ctx.arc(X(b.x), Y(b.y), 3 * u, 0, Math.PI * 2); ctx.fill(); }
  if (p.alive) {
    ctx.fillStyle = '#6fe0a0'; ctx.strokeStyle = 'rgba(111,224,160,0.6)'; ctx.lineWidth = Math.max(1, u);
    ctx.beginPath(); ctx.moveTo(X(p.x), Y(p.y)); ctx.lineTo(X(p.x + Math.cos(p.a - 0.58) * 9), Y(p.y + Math.sin(p.a - 0.58) * 9)); ctx.moveTo(X(p.x), Y(p.y)); ctx.lineTo(X(p.x + Math.cos(p.a + 0.58) * 9), Y(p.y + Math.sin(p.a + 0.58) * 9)); ctx.stroke();
    ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), 3.6 * u, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function board(ctx, game, W, H, u) {
  const rows = scoreboard(game).slice(0, 14), w = 440 * u, h = (62 + rows.length * 25) * u, x = (W - w) / 2, y = (H - h) / 2;
  ctx.fillStyle = 'rgba(4,22,52,0.88)'; ctx.fillRect(x, y, w, h); ctx.strokeStyle = LINE; ctx.lineWidth = 2 * u; ctx.strokeRect(x, y, w, h);
  ctx.font = `700 ${16 * u}px system-ui, sans-serif`; ctx.textAlign = 'left'; ctx.fillStyle = '#ffffff'; ctx.fillText('Scoreboard', x + 18 * u, y + 28 * u);
  ctx.font = `600 ${13 * u}px system-ui, sans-serif`; ctx.fillStyle = '#9fd0f5'; ctx.fillText('Name', x + 18 * u, y + 50 * u); ctx.textAlign = 'right'; ctx.fillText('Frags', x + w - 110 * u, y + 50 * u); ctx.fillText('Deaths', x + w - 18 * u, y + 50 * u);
  let ry = y + 74 * u;
  for (const r of rows) {
    ctx.textAlign = 'left'; ctx.fillStyle = r.you ? '#6fe0a0' : (game.mode !== 'dm' && r.team === game.player.team ? '#55e6c1' : '#ffffff'); ctx.globalAlpha = r.alive ? 1 : 0.55;
    ctx.fillText(r.you ? 'You' : r.name, x + 18 * u, ry); ctx.textAlign = 'right'; ctx.fillText(String(r.frags), x + w - 110 * u, ry); ctx.fillText(String(r.deaths), x + w - 18 * u, ry); ctx.globalAlpha = 1; ry += 25 * u;
  }
}

function banner(ctx, W, H, u, text) {
  ctx.fillStyle = 'rgba(4,22,52,0.6)'; ctx.fillRect(0, H / 2 - 48 * u, W, 96 * u);
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.font = `700 ${28 * u}px system-ui, sans-serif`; ctx.fillText(text, W / 2, H / 2 + 10 * u);
}

// ---- the plan on your real drawing ----------------------------------------------------------------------------------------------------

/**
 * The top-down view laid over the drawing itself. `toScreen(x, y)` is the drawing's own world-to-screen function (drawing units);
 * the canvas is transparent where nothing is drawn, so the real drawing shows through. view: { width, height, mouse: {x, y} | null, message, paused }.
 */
export function drawPlan(ctx, game, view, toScreen) {
  const W = view.width, H = view.height, u = Math.max(0.55, Math.min(2.2, H / 720)), w = game.world, p = game.player, S = summary(game), t = game.t;
  const sp = (x, y) => { const d = w.toDrawing(x, y); return toScreen(d.x, d.y); };
  const o = sp(0, 0), one = sp(1, 0), ppm = Math.hypot(one.x - o.x, one.y - o.y) || 1;
  if (view.virtual) {   // a level that is not in the drawing: draw its own paper and walls
    ctx.fillStyle = '#061a3d'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(166,227,255,0.12)'; ctx.lineWidth = 1; ctx.beginPath();
    for (let gx = 0; gx <= w.width; gx += 5) { const a2 = sp(gx, 0), b2 = sp(gx, w.height); ctx.moveTo(a2.x, a2.y); ctx.lineTo(b2.x, b2.y); }
    for (let gy = 0; gy <= w.height; gy += 5) { const a2 = sp(0, gy), b2 = sp(w.width, gy); ctx.moveTo(a2.x, a2.y); ctx.lineTo(b2.x, b2.y); }
    ctx.stroke();
    for (const kind of ['wall', 'low', 'glass']) {
      ctx.strokeStyle = kind === 'wall' ? '#e8f1ff' : kind === 'glass' ? '#82d7ff' : '#96aac8'; ctx.lineWidth = Math.max(1.5, u * (kind === 'wall' ? 2.4 : 1.8)); ctx.beginPath();
      for (const sg of w.segs) if (sg.kind === kind) { const a2 = sp(sg.ax, sg.ay), b2 = sp(sg.bx, sg.by); ctx.moveTo(a2.x, a2.y); ctx.lineTo(b2.x, b2.y); }
      ctx.stroke();
    }
  }
  // fog: dim what you cannot see (the whole view outside the sight polygon), and fade the far edge of what you can
  if (p.alive) {
    const rays = 240, R = 34, poly = [];
    for (let i = 0; i < rays; i++) { const a = (i / rays) * Math.PI * 2, h = castRay(w, p.x, p.y, Math.cos(a), Math.sin(a), R); const d = h ? h.t : R; poly.push(sp(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d)); }
    ctx.fillStyle = 'rgba(2,12,34,0.55)'; ctx.beginPath(); ctx.rect(0, 0, W, H);
    poly.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.closePath(); ctx.fill('evenodd');
    const c = sp(p.x, p.y), g = ctx.createRadialGradient(c.x, c.y, R * ppm * 0.55, c.x, c.y, R * ppm);
    g.addColorStop(0, 'rgba(2,12,34,0)'); g.addColorStop(1, 'rgba(2,12,34,0.45)');
    ctx.fillStyle = g; ctx.beginPath(); poly.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.closePath(); ctx.fill();
  } else { ctx.fillStyle = 'rgba(2,12,34,0.35)'; ctx.fillRect(0, 0, W, H); }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // pickups
  for (const k of game.pickups) {
    if (!k.alive) continue;
    const q = sp(k.x, k.y), r = Math.max(6, 0.5 * ppm), col = PICK[k.kind];
    ctx.strokeStyle = col; ctx.fillStyle = rgba(col, 0.25); ctx.lineWidth = Math.max(1.5, 2 * u);
    ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.beginPath();
    if (k.kind === 'health') { ctx.moveTo(q.x, q.y - r * 0.55); ctx.lineTo(q.x, q.y + r * 0.55); ctx.moveTo(q.x - r * 0.55, q.y); ctx.lineTo(q.x + r * 0.55, q.y); }
    else if (k.kind === 'armor') { ctx.moveTo(q.x - r * 0.5, q.y - r * 0.3); ctx.lineTo(q.x, q.y + r * 0.55); ctx.lineTo(q.x + r * 0.5, q.y - r * 0.3); }
    else { for (const dx of [-0.3, 0, 0.3]) { ctx.moveTo(q.x + dx * r, q.y + r * 0.45); ctx.lineTo(q.x + dx * r, q.y - r * 0.4); } }
    ctx.stroke();
  }
  // the people: friends always, foes where you can see them
  for (const a of game.actors) {
    if (!a.alive) continue;
    const mine = a === p, friend = game.mode !== 'dm' && a.team === p.team;
    const seen = mine || friend || !p.alive || (Math.hypot(a.x - p.x, a.y - p.y) < 34 && !castRay(w, p.x, p.y, (a.x - p.x) / (Math.hypot(a.x - p.x, a.y - p.y) || 1), (a.y - p.y) / (Math.hypot(a.x - p.x, a.y - p.y) || 1), Math.hypot(a.x - p.x, a.y - p.y) - 0.2));
    if (!seen) continue;
    const q = sp(a.x, a.y), r = Math.max(7, a.r * ppm * 1.2), col = colorOf(game, a);
    const fwd = sp(a.x + Math.cos(a.a) * 1.4, a.y + Math.sin(a.a) * 1.4);
    ctx.strokeStyle = a.hurt > 0 ? '#ffffff' : col; ctx.fillStyle = rgba(col.startsWith('hsl') ? '#6fa0ff' : col, 0.35); ctx.lineWidth = Math.max(2, 2.4 * u);
    ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(fwd.x, fwd.y); ctx.stroke();
    if (!mine) { ctx.fillStyle = 'rgba(0,10,30,0.7)'; ctx.fillRect(q.x - r, q.y - r - 8 * u, r * 2, 4 * u); ctx.fillStyle = a.hp > 50 ? '#56e08a' : a.hp > 25 ? '#ffc84a' : '#ff5a4a'; ctx.fillRect(q.x - r, q.y - r - 8 * u, r * 2 * Math.max(0, a.hp) / 100, 4 * u); }
  }
  // grenades, shots, rings and blasts
  for (const q of game.projectiles) { const s = sp(q.x, q.y); ctx.fillStyle = '#10264d'; ctx.strokeStyle = '#ffc84a'; ctx.lineWidth = 2 * u; ctx.beginPath(); ctx.arc(s.x, s.y, Math.max(3, 0.2 * ppm), 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
  for (const e of game.fx) {
    const age = (t - e.t0) / e.life; if (age < 0 || age > 1) continue;
    if (e.type === 'tracer') { const a = sp(e.x, e.y), b = sp(e.x2, e.y2); ctx.strokeStyle = `rgba(255,236,150,${0.9 * (1 - age)})`; ctx.lineWidth = Math.max(1.4, 2 * u); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    else if (e.type === 'spark') { const s = sp(e.x, e.y), r = (4 + 14 * age) * u; ctx.strokeStyle = `rgba(255,236,170,${1 - age})`; ctx.lineWidth = Math.max(1.2, 1.6 * u); ctx.beginPath(); for (let k = 0; k < 6; k++) { const an = k * 1.05; ctx.moveTo(s.x + Math.cos(an) * r * 0.4, s.y + Math.sin(an) * r * 0.4); ctx.lineTo(s.x + Math.cos(an) * r, s.y + Math.sin(an) * r); } ctx.stroke(); }
    else if (e.type === 'ring' || e.type === 'blast') { const s = sp(e.x, e.y), R = (e.r || 1.5) * (e.type === 'blast' ? Math.min(1, age * 1.6) : age) * ppm; ctx.strokeStyle = e.type === 'blast' ? `rgba(255,170,70,${1 - age})` : `rgba(255,255,255,${0.8 * (1 - age)})`; ctx.lineWidth = Math.max(2, 3 * u); ctx.beginPath(); ctx.arc(s.x, s.y, R, 0, Math.PI * 2); ctx.stroke(); }
  }
  // aim
  if (view.mouse && p.alive) { ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2 * u; const m = view.mouse, g = 6 * u, l = 10 * u; ctx.beginPath(); ctx.moveTo(m.x - g - l, m.y); ctx.lineTo(m.x - g, m.y); ctx.moveTo(m.x + g, m.y); ctx.lineTo(m.x + g + l, m.y); ctx.moveTo(m.x, m.y - g - l); ctx.lineTo(m.x, m.y - g); ctx.moveTo(m.x, m.y + g); ctx.lineTo(m.x, m.y + g + l); ctx.stroke(); }
  // a slim display
  ctx.font = `700 ${16 * u}px system-ui, sans-serif`; ctx.textAlign = 'center';
  const tr = view.t || ((k) => k);
  const head = S.mode === 'survival' ? tr('hud.survival', { wave: Math.max(1, S.wave), max: S.waveMax, lives: Math.max(0, S.lives), frags: S.you }) : tr('hud.score-plan', { you: S.you, bots: S.bots, limit: S.limit });
  ctx.fillStyle = 'rgba(4,22,52,0.78)'; const tw = ctx.measureText(head).width + 28 * u; ctx.fillRect(W / 2 - tw / 2, 10 * u, tw, 30 * u); ctx.fillStyle = '#ffffff'; ctx.fillText(head, W / 2, 32 * u);
  ctx.textAlign = 'left'; ctx.font = `500 ${13 * u}px ui-monospace, Menlo, Consolas, monospace`;
  let fy = 62 * u;
  for (const f of game.feed.slice(-5)) { const line = f.killer ? tr('hud.kill-plain', { killer: f.killer, victim: f.victim }) : tr('hud.down', { victim: f.victim }); ctx.fillStyle = 'rgba(4,22,52,0.7)'; ctx.fillRect(12 * u, fy - 14 * u, ctx.measureText(line).width + 14 * u, 20 * u); ctx.fillStyle = f.mine ? '#6fe0a0' : f.you ? '#ff6b57' : '#cfe9ff'; ctx.fillText(line, 19 * u, fy); fy += 23 * u; }
  const bx = 16 * u, by = H - 50 * u, bw = 220 * u;
  ctx.fillStyle = 'rgba(4,22,52,0.78)'; ctx.fillRect(bx - 4 * u, by - 6 * u, bw + 8 * u, 46 * u);
  ctx.fillStyle = S.hp > 35 ? '#6fe0a0' : '#ff6b57'; ctx.fillRect(bx, by, bw * S.hp / 100, 18 * u); ctx.fillStyle = '#5aa9ff'; ctx.fillRect(bx, by + 22 * u, bw * S.armor / 100, 10 * u);
  ctx.strokeStyle = '#d3f0ff'; ctx.lineWidth = 1.2 * u; ctx.strokeRect(bx, by, bw, 18 * u); ctx.strokeRect(bx, by + 22 * u, bw, 10 * u);
  ctx.textAlign = 'right'; ctx.fillStyle = '#ffffff'; ctx.font = `700 ${17 * u}px system-ui, sans-serif`;
  ctx.fillText(`${S.weapon}   ${S.key === 'knife' ? '' : S.reloading ? tr('hud.reloading') : `${S.ammo} / ${S.reserve}`}   ●${S.grenades}`, W - 18 * u, H - 22 * u);
  if (!p.alive) { ctx.fillStyle = 'rgba(0,10,30,0.4)'; ctx.fillRect(0, 0, W, H); }
  if (view.paused || view.message) banner(ctx, W, H, u, view.message || '');
}
