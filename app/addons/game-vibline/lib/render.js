/* SPDX-License-Identifier: Apache-2.0 */
/* One frame on a 2D canvas. Colors come from the caller (the app's theme). */
import { knot, hero } from './shapes.js';
import { WINDOW } from './game.js';

const ARROW = { jump: '↑', duck: '↓', dash: '→', twirl: '←' };
const PART = { body: 'ink', tail: 'orange', wing: 'cyan', shell: 'violet' };

function line(g, pts, amp, color, width) {
  g.strokeStyle = color; g.lineWidth = width; g.lineJoin = g.lineCap = 'round';
  g.beginPath();
  let [px, py] = pts[0]; g.moveTo(px, py);
  for (let i = 1; i < pts.length; i++) {
    const [x, y, gap] = pts[i];
    if (gap) g.moveTo(x, y);
    else {
      const n = Math.max(1, Math.ceil(Math.hypot(x - px, y - py) / 22));
      for (let k = 1; k <= n; k++) g.lineTo(px + ((x - px) * k) / n + (Math.random() - 0.5) * amp, py + ((y - py) * k) / n + (Math.random() - 0.5) * amp);
    }
    px = x; py = y;
  }
  g.stroke();
}

/* view = { W, H, run, t, level, calm, act, actAt, hurtAt, word, color, font } */
export function drawFrame(g, v) {
  const { W, H, run, t, color: C } = v;
  const s = Math.max(24, Math.min(56, W / 16, H / 8));
  const ground = H * 0.68, hx = Math.max(70, W * 0.22), speed = Math.max(220, Math.min(460, W * 0.34));
  const hurt = t - v.hurtAt < 0.3;
  const amp = (v.calm ? 0.4 : 1.2 + v.level * 4) + (hurt ? 8 : 0);
  g.fillStyle = C.sheet; g.fillRect(0, 0, W, H);
  g.strokeStyle = C.grid; g.lineWidth = 1; g.beginPath();
  for (let x = 0.5; x < W; x += 24) { g.moveTo(x, 0); g.lineTo(x, H); }
  for (let y = 0.5; y < H; y += 24) { g.moveTo(0, y); g.lineTo(W, y); }
  g.globalAlpha = 0.45; g.stroke(); g.globalAlpha = 1;

  const pts = [[-20, ground]];
  for (const n of run.notes) {
    const x = hx + (n.t - t) * speed;
    if (x > -s * 2 && x < W + s * 2) knot(pts, n.a, x, ground, s);
  }
  pts.push([W + 20, ground]);
  line(g, pts, amp, hurt ? C.red : C.ink, 3);

  const age = t - v.actAt, p = v.act && age < 0.34 ? Math.sin((Math.PI * age) / 0.34) : 0;
  g.save(); g.translate(hx, ground);
  if (v.act === 'jump') g.translate(0, -p * s * 1.9);
  if (v.act === 'dash') g.translate(p * s * 0.9, -p * s * 0.6);
  if (v.act === 'twirl' && p) { g.translate(0, -s * 0.7); g.rotate((-age / 0.34) * Math.PI * 2); g.translate(0, s * 0.7); }
  if (v.act === 'duck') g.scale(1 + p * 0.35, 1 - p * 0.55);
  const tuft = hero(run.form, t);
  for (const l of tuft.lines) line(g, l.pts.map(([x, y]) => [x * s, y * s]), amp * 0.4, C[PART[l.part]], 2.5);
  g.fillStyle = C.blue;
  for (const [x, y] of tuft.eyes) { g.beginPath(); g.arc(x * s, y * s, 3, 0, 7); g.fill(); }
  g.restore();

  g.textAlign = 'center'; g.fillStyle = C.ink; g.font = `700 ${Math.round(s * 0.55)}px ${v.font}`;
  for (const n of run.notes) {
    const x = hx + (n.t - t) * speed;
    if (n.state === 0 && t - n.t <= WINDOW && x < W) g.fillText(ARROW[n.a], x, Math.min(H - 8, ground + s * 1.7));
  }
  for (let i = 0; i < 3; i++) { g.fillStyle = i < 3 - run.slips ? C.blue : C.grid; g.beginPath(); g.arc(hx - 16 + i * 16, Math.min(H - 8, ground + s * 1.4), 5, 0, 7); g.fill(); }
  if (v.word && t - v.word.at < 0.7) {
    g.fillStyle = C[v.word.color]; g.textAlign = 'left'; g.font = `800 ${Math.round(s * 0.65)}px ${v.font}`;
    g.fillText(v.word.text, hx - s, ground - s * 3.2);
  }
}
