/* SPDX-License-Identifier: Apache-2.0 */
/* Classic mode: a white scratchy line on black, four shapes (and pairs of them), and our own stick bird. */
const ARROW = {jump: '↑', duck: '↓', dash: '→', twirl: '←'};
let frame = 0, jit = 0;                              // the scribble is redrawn a few times a second, like hand-drawn frames

const rnd = () => { jit = (jit * 16807) % 2147483647; return jit / 2147483647 - .5; };
function scrawl(g, pts, amp, width = 2.6) {
  g.lineWidth = width; g.beginPath();
  let [px, py] = pts[0]; g.moveTo(px + rnd() * amp, py + rnd() * amp);
  for (let i = 1; i < pts.length; i++) {
    const [x, y] = pts[i], steps = Math.max(1, Math.ceil(Math.hypot(x - px, y - py) / 14));
    for (let k = 1; k <= steps; k++) g.lineTo(px + (x - px) * k / steps + rnd() * amp, py + (y - py) * k / steps + rnd() * amp);
    px = x; py = y;
  }
  g.stroke();
}

/* jump = block, dash = pit, twirl = loop, duck = wave. In a pair, the block carries the other one on top. */
export function shape(a, x, y, s, lift) {
  if (a === 'jump') return [[x - s * .6, y], [x - s * .6, y - s * .9], [x + s * .6, y - s * .9], [x + s * .6, y]];
  if (a === 'dash') return [[x - s * .8, y], [x - s * .55, y + s * 1.1], [x + s * .55, y + s * 1.1], [x + s * .8, y]];
  const base = y - lift;
  if (a === 'duck') return [[x - s, base], [x - s * .7, base - s * .6], [x - s * .35, base + s * .1], [x, base - s * .6], [x + s * .35, base + s * .1], [x + s * .7, base - s * .6], [x + s, base]];
  const pts = [[x - s, base]];
  for (let i = 0; i <= 24; i++) {
    const q = Math.PI / 2 - i / 24 * Math.PI * 2;
    pts.push([x + Math.cos(q) * s * .65 + (i - 12) * s * .022, base - s * .65 + Math.sin(q) * s * .65]);
  }
  pts.push([x + s, base]);
  return pts;
}
export const liftFor = (need, a) => need.includes('jump') ? (a === 'jump' ? 0 : .9) : (need.join() === 'twirl,duck' || need.join() === 'duck,twirl') && a === 'twirl' ? .55 : 0;

/* The bird: 3 = comet heron, 2 = heron, 1 = hopper (a head on two legs), 0 = scribble. */
function bird(g, x, y, s, form, act, age, t, amp) {
  const p = act && age < .32 ? Math.sin(Math.PI * age / .32) : 0;
  g.save(); g.translate(x, y);
  if (act === 'jump') g.translate(0, -p * s * 1.8);
  if (act === 'dash') g.translate(p * s * .8, -p * s * 1.1);
  if (act === 'twirl' && p) { g.translate(0, -s); g.rotate(age / .32 * Math.PI * 2); g.translate(0, s); }
  if (act === 'duck') g.scale(1 + p * .4, 1 - p * .6);
  const L = pts => scrawl(g, pts.map(([a, b]) => [a * s, b * s]), amp, 2.4);
  const ring = (cx, cy, r) => L(Array.from({length: 15}, (_, i) => [cx + Math.cos(i / 14 * 6.6) * r, cy + Math.sin(i / 14 * 6.6) * r]));
  const eye = (a, b) => { g.beginPath(); g.arc(a * s, b * s, 2.6, 0, 7); g.fill(); };
  const w = t * 11, leg = (hip, hy, phase) => {
    const f = Math.sin(w + phase), up = Math.max(0, Math.cos(w + phase)) * .25;
    L([[hip, hy], [hip + f * .25 - .15, hy / 2], [hip + f * .45, -up], [hip + f * .45 + .22, -up]]);
  };
  if (form >= 2) {
    leg(-.15, -.9, 0); leg(.1, -.9, Math.PI);
    L([[-.75,-1.25],[-.35,-.9],[.25,-.95],[.4,-1.3],[-.1,-1.5],[-.75,-1.25],[-1.15,-1.05]]);
    L([[.3,-1.25],[.6,-1.7],[.35,-2.05],[.55,-2.35]]);
    ring(.68, -2.45, .18); L([[.84,-2.52],[1.45,-2.3],[.84,-2.34]]); eye(.7, -2.48);
    if (form === 3) {
      for (const i of [0, 1, 2]) L([[.55 - i * .1, -2.65],[.25 - i * .35, -3.1 + i * .22 + Math.sin(t * 8 + i) * .08]]);
      for (const i of [0, 1, 2]) L([[-1.3, -1.6 + i * .35],[-2.4 - i * .2, -1.6 + i * .35 + Math.sin(t * 10 + i * 2) * .12]]);
    }
  } else if (form === 1) {
    leg(-.15, -.55, 0); leg(.15, -.55, Math.PI);
    ring(0, -.95, .42); L([[.4,-1.05],[.85,-.92],[.4,-.82]]); eye(.14, -1.05);
  } else {
    L(Array.from({length: 26}, (_, i) => [Math.cos(i * 2.3) * .45, -.5 + Math.sin(i * 1.7) * .4])); eye(.1, -.55);
  }
  g.restore();
}

export function draw(g, o) {
  const {W, H, s, run, t, lvl, calm, hurt, font} = o;
  const ground = H * .62, hx = Math.max(90, W * .24), speed = Math.max(250, Math.min(520, W * .36));
  frame = Math.floor(t * (calm ? 4 : 14)); jit = (Math.abs(frame) * 7919 + 13) % 2147483646 + 1;
  const amp = (calm ? 1.6 : 2 + lvl * 5) + (hurt ? 9 : 0);
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  g.save();
  if (!calm) {                                        // the whole line sways and bounces with the music
    g.translate(W / 2, ground); g.rotate(Math.sin(t * .7) * .03 + (hurt ? Math.sin(t * 60) * .02 : 0)); g.translate(-W / 2, -ground + lvl * 14);
  }
  g.strokeStyle = g.fillStyle = '#fff'; g.lineJoin = g.lineCap = 'round';

  const near = [], pits = [];
  for (const n of run.notes) {
    const x = hx + (n.t - t) * speed;
    if (x > -s * 3 && x < W + s * 3) { near.push([n, x]); if (n.need.includes('dash')) pits.push([x - s * .8, x + s * .8]); }
  }
  let from = -40;                                     // the ground line, broken wherever there is a pit
  for (const [a, b] of pits) { if (a > from) scrawl(g, [[from, ground], [a, ground]], amp); from = Math.max(from, b); }
  scrawl(g, [[from, ground], [W + 40, ground]], amp);
  for (const [n, x] of near)
    for (const a of n.need) scrawl(g, shape(a, x, ground, s, liftFor(n.need, a) * s), n.state === 2 ? amp * 2.5 : amp * .8);

  bird(g, hx, ground, s, run.form, run.act, t - run.actAt, t, amp * .55);

  g.textAlign = 'center';
  g.font = `800 ${Math.round(s * .55)}px ${font}`;
  for (const [n, x] of near)
    if (n.state === 0 && x > hx - 30 && x < W) g.fillText(n.need.map(a => ARROW[a]).join(' '), x, ground + s * 2);
  for (let i = 0; i < 3; i++) {
    g.beginPath(); g.arc(hx - 18 + i * 18, ground + s * 2.6, 5, 0, 7);
    if (i < 3 - run.slips) g.fill(); else { g.lineWidth = 1.5; g.stroke(); }
  }
  const wd = run.words;
  if (wd && t - wd.at < .6) {
    g.font = `900 ${Math.round(s * .8)}px ${font}`; g.textAlign = 'left';
    g.fillText(wd.text, hx - s, ground - s * 4);
  }
  g.restore();
  g.fillStyle = '#fff'; g.fillRect(0, H - 3, W * Math.max(0, t / run.len), 3);
}

