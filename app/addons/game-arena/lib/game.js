/* SPDX-License-Identifier: Apache-2.0 */
/**
 * game.js — the match of Blueprint Arena: you and bots in the walls of a drawing. No DOM, no clock of its own: step(game, dt, input)
 * moves everything on by dt seconds, so a test can play a whole match in a blink and the same seed always plays the same.
 *
 * Modes:  dm        everyone against everyone; first to the frag limit wins
 *         tdm       your team (you and bot allies) against a team of bots; first team to the frag limit wins
 *         survival  waves of bots, no respawn for them; you have lives; clear the last wave to win
 * Weapons (keys 1 to 6): knife, pistol, smg, rifle, shotgun, sniper; G throws a grenade. Shots are hit-scan (the first solid wall or
 * body on the line; glass and low cover let them through). Armor takes some of every hit. Pickups (health, armor, ammo) come back.
 */
import { PLAYER_R, BOT_R, rng, castRay, clearLine, moveCircle, sampleOpen, findPath, nearSegs, distToSeg } from './world.js';

export const WEAPONS = {
  knife:   { name: 'Knife',   melee: true, range: 1.8, dmg: 45, rate: 2.0, mag: 0, reserve: 0, reload: 0, spread: 0, pellets: 1, auto: false, loud: 6 },
  pistol:  { name: 'Pistol',  dmg: 22, rate: 3.5, mag: 12, reserve: 60, reload: 1.3, spread: 0.008, pellets: 1, auto: false, loud: 26, kick: 0.5 },
  smg:     { name: 'SMG',     dmg: 11, rate: 13,  mag: 30, reserve: 120, reload: 1.9, spread: 0.040, pellets: 1, auto: true, loud: 28, kick: 0.25 },
  rifle:   { name: 'Rifle',   dmg: 18, rate: 8,   mag: 30, reserve: 90, reload: 2.1, spread: 0.022, pellets: 1, auto: true, loud: 34, kick: 0.4 },
  shotgun: { name: 'Shotgun', dmg: 10, rate: 1.1, mag: 6,  reserve: 24, reload: 2.4, spread: 0.095, pellets: 9, auto: false, loud: 36, kick: 1.1 },
  sniper:  { name: 'Sniper',  dmg: 95, rate: 0.9, mag: 5,  reserve: 20, reload: 2.8, spread: 0.060, scoped: 0.003, pellets: 1, auto: false, loud: 48, kick: 1.4, zoom: 22 },
};
export const WEAPON_KEYS = Object.keys(WEAPONS);            // keys 1 to 6
export const GRENADE = { fuse: 1.7, radius: 5.5, dmg: 110, speed: 13, rate: 0.8, start: 2, max: 5 };
export const MODES = ['dm', 'tdm', 'survival'];

// What a bot is like at each difficulty: reaction time (s), aim error (radians), walking speed (m/s), the pause between shots (s), a
// share of the weapon's damage, turning speed (rad/s), and how often it throws a grenade (chance per second while it has a target).
export const SKILL = {
  easy:   { react: 0.75, aim: 0.075, speed: 2.8, gap: 0.65, dmg: 0.55, turn: 2.6, nade: 0.01 },
  normal: { react: 0.45, aim: 0.042, speed: 3.5, gap: 0.42, dmg: 0.75, turn: 3.6, nade: 0.03 },
  hard:   { react: 0.22, aim: 0.022, speed: 4.2, gap: 0.26, dmg: 1.00, turn: 5.0, nade: 0.06 },
};

export const PLAYER_SPEED = 5.0, WALK_FACTOR = 0.5, TURN_RATE = 2.4;
export const BOT_RESPAWN = 3.0, PLAYER_RESPAWN = 2.5, PICKUP_RESPAWN = 20, PICKUP_R = 0.9;
export const SURVIVAL_WAVES = 8, SURVIVAL_LIVES = 3;
export const NAMES = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Golf', 'Hotel', 'India', 'Juliet', 'Kilo', 'Lima', 'Mike', 'Nova', 'Oscar', 'Papa'];
const TAU = Math.PI * 2;
const norm = (a) => { a %= TAU; if (a > Math.PI) a -= TAU; if (a < -Math.PI) a += TAU; return a; };
const EYE = 1.6;

function loadout(isBot) {
  const mags = {}, reserve = {};
  for (const k of WEAPON_KEYS) { mags[k] = WEAPONS[k].mag; reserve[k] = isBot ? 999 : WEAPONS[k].reserve; }
  return { mags, reserve };
}

function makeActor(id, kind, name, team, x, y, a) {
  const { mags, reserve } = loadout(kind === 'bot');
  return { id, kind, name, team, x, y, a, r: kind === 'player' ? PLAYER_R : BOT_R, hp: 100, armor: 0, alive: true, weapon: 'pistol', mags, reserve,
    grenades: GRENADE.start, cool: 0, nadeCool: 0, reload: 0, flash: 0, hurt: 0, hurtFrom: 0, hurtT: 0, respawnAt: 0, frags: 0, deaths: 0, step: 0, moving: 0, kick: 0,
    lastShot: -9, trigger: false, zoomed: false, swap: 0, lastPath: null };
}

/** Start a match. opts: { mode, bots (foes, 1..12), allies (tdm / survival, 0..6), difficulty, fragLimit, seed, pickups (true) }. */
export function createGame(world, opts = {}) {
  const rand = rng(opts.seed ?? 1);
  const mode = MODES.includes(opts.mode) ? opts.mode : 'dm';
  const skill = SKILL[opts.difficulty] ? opts.difficulty : 'normal';
  const nFoes = Math.max(1, Math.min(12, Math.round(opts.bots ?? 5)));
  const nAllies = mode === 'dm' ? 0 : Math.max(0, Math.min(6, Math.round(opts.allies ?? 0)));
  const start = world.start || sampleOpen(world, rand, [], 1);
  const player = makeActor(0, 'player', 'You', mode === 'dm' ? 'p0' : 'blue', start.x, start.y, rand() * TAU);
  const game = {
    world, rand, mode, skill, t: 0, over: false, winner: null, fragLimit: Math.max(1, Math.round(opts.fragLimit ?? 10)),
    player, actors: [player], bots: [], score: { player: 0, bots: 0 }, teamScore: {}, events: [], fx: [], decals: [], feed: [], sounds: [], projectiles: [], pickups: [],
    trail: [{ x: start.x, y: start.y }], kills: [], shots: 0, hits: 0, shake: 0, hitAt: -9, killAt: -9,
    log: { shots: [], kills: [], pickups: [], paths: {} }, wave: 0, waveMax: SURVIVAL_WAVES, lives: SURVIVAL_LIVES, waveAt: 1.5, nextId: 1,
  };
  const used = [start];
  const spawn = (i) => (world.botSpawns.length ? world.botSpawns[i % world.botSpawns.length] : sampleOpen(world, rand, used, 14));
  const add = (team, i) => {
    const p = spawn(i); used.push(p);
    const b = makeActor(game.nextId++, 'bot', NAMES[(game.nextId - 2) % NAMES.length], team, p.x, p.y, rand() * TAU);
    initBot(game, b);
    game.actors.push(b); game.bots.push(b);
    return b;
  };
  for (let i = 0; i < nAllies; i++) add('blue', i);
  if (mode === 'survival') { game.survivalFoes = nFoes; }
  else for (let i = 0; i < nFoes; i++) add(mode === 'dm' ? 'p' + (i + 1) : 'red', i + nAllies);
  for (const a of game.actors) game.teamScore[a.team] = 0;
  game.teamScore.red = game.teamScore.red || 0;
  makePickups(game, opts.pickups !== false);
  return game;
}

function initBot(game, b) {
  const sk = SKILL[game.skill], r = game.rand();
  const hard = game.skill === 'hard';
  b.main = r < 0.15 ? 'pistol' : r < 0.40 ? 'smg' : r < 0.75 ? 'rifle' : r < (hard ? 0.90 : 1.0) ? 'shotgun' : 'sniper';
  b.weapon = b.main; b.state = 'roam'; b.path = null; b.goal = null; b.sight = 0; b.alert = 0; b.strafe = game.rand() < 0.5 ? 1 : -1; b.strafeT = 1; b.pathT = 0;
  b.stuck = 0; b.lastX = b.x; b.lastY = b.y; b.lastSeen = null; b.target = null; b.targetT = 0; b.sk = sk;
}

const emit = (game, type, data = {}) => { game.events.push({ type, t: game.t, ...data }); if (game.events.length > 300) game.events.shift(); };
const fx = (game, e) => { game.fx.push({ t0: game.t, ...e }); if (game.fx.length > 320) game.fx.shift(); };
const teamOf = (game, a) => a.team;
const enemies = (game, a) => game.actors.filter((o) => o.alive && o !== a && o.team !== a.team);
const hostile = (a, b) => a !== b && a.team !== b.team;

// ---- pickups -------------------------------------------------------------------------------------------------------------------------

function makePickups(game, on) {
  const w = game.world;
  let list = w.pickups.map((p) => ({ ...p }));
  if (!list.length && on) {
    const kinds = ['health', 'health', 'health', 'health', 'armor', 'armor', 'armor', 'ammo', 'ammo', 'ammo', 'ammo'], used = [];
    for (const kind of kinds) { const p = sampleOpen(w, game.rand, used, 12); used.push(p); list.push({ ...p, kind }); }
  }
  game.pickups = list.map((p, i) => ({ id: i, kind: p.kind, x: p.x, y: p.y, alive: true, respawnAt: 0 }));
}

function takePickup(game, a, p) {
  if (p.kind === 'health' && a.hp >= 100) return false;
  if (p.kind === 'armor' && a.armor >= 100) return false;
  if (p.kind === 'health') a.hp = Math.min(100, a.hp + 40);
  else if (p.kind === 'armor') a.armor = Math.min(100, a.armor + 50);
  else {
    for (const k of WEAPON_KEYS) if (WEAPONS[k].reserve) a.reserve[k] = Math.min(WEAPONS[k].reserve * 2, a.reserve[k] + Math.ceil(WEAPONS[k].reserve * 0.5));
    a.grenades = Math.min(GRENADE.max, a.grenades + 1);
  }
  p.alive = false; p.respawnAt = game.t + PICKUP_RESPAWN;
  game.log.pickups.push({ x: p.x, y: p.y, kind: p.kind, by: a.id, t: game.t });
  if (a === game.player) emit(game, 'pickup', { kind: p.kind });
  return true;
}

// ---- shooting ------------------------------------------------------------------------------------------------------------------------

/** One shot's line: the nearest solid wall or body (friendly fire is off in team modes). → { t, target, x, y, seg, u } */
export function hitscan(game, who, ang, range = 120) {
  const dx = Math.cos(ang), dy = Math.sin(ang);
  const wall = castRay(game.world, who.x, who.y, dx, dy, range);
  let best = wall ? wall.t : range, target = null;
  for (const o of game.actors) {
    if (!o.alive || o === who) continue;
    if (game.mode !== 'dm' && o.team === who.team) continue;
    const rx = o.x - who.x, ry = o.y - who.y, along = rx * dx + ry * dy;
    if (along <= 0 || along >= best + o.r) continue;
    const perp = Math.abs(rx * dy - ry * dx);
    if (perp <= o.r) { const edge = along - Math.sqrt(o.r * o.r - perp * perp); if (edge < best) { best = Math.max(0, edge); target = o; } }
  }
  return { t: best, target, x: who.x + dx * best, y: who.y + dy * best, seg: !target && wall ? wall.seg : null, u: !target && wall ? wall.u : 0 };
}

/** Hurt someone. Armor takes 60% of a hit while it lasts. `by` is the actor who did it (or null). */
function damage(game, target, dmg, by, weapon, from) {
  if (!target.alive || game.over) return;
  const absorb = Math.min(target.armor, dmg * 0.6);
  target.armor -= absorb; target.hp -= dmg - absorb; target.hurt = 0.25;
  if (from) { target.hurtFrom = Math.atan2(from.y - target.y, from.x - target.x); target.hurtT = 1.2; }
  if (by === game.player && target !== by) game.hitAt = game.t;
  emit(game, by === game.player ? 'hit' : target === game.player ? 'hurt' : 'hit2', { target: target.id, by: by ? by.id : -1, weapon });
  if (target.hp > 0) return;
  kill(game, target, by, weapon);
}

function kill(game, target, by, weapon) {
  target.alive = false; target.hp = 0; target.deaths++;
  target.respawnAt = game.t + (target.kind === 'player' ? PLAYER_RESPAWN : BOT_RESPAWN);
  const killer = by && by !== target ? by : null;
  if (killer === game.player) game.killAt = game.t;
  if (killer) { killer.frags++; game.teamScore[killer.team] = (game.teamScore[killer.team] || 0) + 1; }
  else if (game.mode === 'dm') { target.frags = Math.max(0, target.frags - 1); }
  game.kills.push({ x: target.x, y: target.y, t: game.t, killer: killer ? killer.id : -1, victim: target.id, weapon, mine: killer === game.player });
  game.log.kills.push({ x: target.x, y: target.y, t: game.t, killer: killer ? killer.id : -1, victim: target.id, kteam: killer ? killer.team : null, vteam: target.team, weapon });
  game.feed.push({ t: game.t, killer: killer ? killer.name : '', victim: target.name, weapon, mine: killer === game.player, ours: killer ? killer.team === game.player.team : false, you: target === game.player });
  if (game.feed.length > 8) game.feed.shift();
  fx(game, { type: 'ring', x: target.x, y: target.y, z: 0.05, life: 0.9, r: 1.6, team: target.team });
  emit(game, target === game.player ? 'die' : 'kill', { id: target.id, by: killer ? killer.id : -1, weapon });
  if (game.mode === 'survival') {
    if (target === game.player) { game.lives--; if (game.lives < 0) end(game, 'bots'); }
  }
  scoreCheck(game);
}

function scoreOf(game) {
  const p = game.player;
  if (game.mode === 'dm') {
    const mine = p.frags; let best = 0; for (const a of game.actors) if (a !== p) best = Math.max(best, a.frags);
    return { you: mine, foes: best };
  }
  const you = game.teamScore[p.team] || 0; let foes = 0;
  for (const [t, v] of Object.entries(game.teamScore)) if (t !== p.team) foes = Math.max(foes, v);
  return { you, foes };
}

function scoreCheck(game) {
  const s = scoreOf(game);
  game.score.player = s.you; game.score.bots = s.foes;
  if (game.mode === 'survival') return;
  if (s.you >= game.fragLimit) end(game, 'player'); else if (s.foes >= game.fragLimit) end(game, 'bots');
}

function end(game, winner) {
  if (game.over) return;
  game.over = true; game.winner = winner; emit(game, 'over', { winner });
}

/** Everyone who is near and not behind a wall takes a share of the blast. */
function explode(game, p) {
  const R = GRENADE.radius;
  fx(game, { type: 'flash', x: p.x, y: p.y, z: 0.6, life: 0.25 });
  fx(game, { type: 'blast', x: p.x, y: p.y, z: 0.4, life: 0.7, r: R });
  game.sounds.push({ x: p.x, y: p.y, t: game.t, loud: 48, team: p.owner.team, id: p.owner.id });
  emit(game, 'explode', { x: p.x, y: p.y });
  const dp = Math.hypot(game.player.x - p.x, game.player.y - p.y);
  if (dp < 14) game.shake = Math.max(game.shake, 1 - dp / 14);
  for (const a of game.actors) {
    if (!a.alive) continue;
    const d = Math.hypot(a.x - p.x, a.y - p.y);
    if (d > R) continue;
    if (!clearLine(game.world, p.x, p.y, a.x, a.y)) continue;
    if (game.mode !== 'dm' && a.team === p.owner.team && a !== p.owner) continue;
    const dm = GRENADE.dmg * Math.max(0.1, 1 - d / R);
    damage(game, a, dm, p.owner, 'grenade', p);
  }
}

function stepProjectiles(game, dt) {
  const keep = [];
  for (const p of game.projectiles) {
    p.fuse -= dt;
    const n = Math.max(1, Math.ceil((Math.hypot(p.vx, p.vy) * dt) / 0.25));
    for (let k = 0; k < n; k++) {
      p.x += (p.vx * dt) / n; p.y += (p.vy * dt) / n;
      for (const s of nearSegs(game.world, p.x, p.y, 0.3)) {
        if (distToSeg(s, p.x, p.y) < 0.18) {
          const vn = p.vx * s.nx + p.vy * s.ny;
          const side = (p.x - s.ax) * s.nx + (p.y - s.ay) * s.ny >= 0 ? 1 : -1;
          p.vx = (p.vx - 2 * vn * s.nx) * 0.5; p.vy = (p.vy - 2 * vn * s.ny) * 0.5;
          p.x += s.nx * side * 0.2; p.y += s.ny * side * 0.2;
        }
      }
    }
    p.vx *= 1 - 0.7 * dt; p.vy *= 1 - 0.7 * dt; p.z = Math.max(0.15, p.z - 3.5 * dt);
    if (p.fuse <= 0) explode(game, p); else keep.push(p);
  }
  game.projectiles = keep;
}

function throwGrenade(game, who, ang) {
  if (who.grenades <= 0 || who.nadeCool > 0 || !who.alive) return false;
  who.grenades--; who.nadeCool = GRENADE.rate;
  const sp = GRENADE.speed * (who === game.player ? 1 : 0.8);
  game.projectiles.push({ x: who.x + Math.cos(ang) * 0.5, y: who.y + Math.sin(ang) * 0.5, z: 1.3, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, fuse: GRENADE.fuse, owner: who });
  game.sounds.push({ x: who.x, y: who.y, t: game.t, loud: 10, team: who.team, id: who.id });
  emit(game, 'throw', { by: who.id });
  return true;
}

function note(game, who, w, spread) {
  game.sounds.push({ x: who.x, y: who.y, t: game.t, loud: w.loud, team: who.team, id: who.id });
  who.lastShot = game.t;
  void spread;
}

function shoot(game, who, key, spread, dmgScale = 1) {
  const w = WEAPONS[key];
  who.cool = 1 / w.rate; who.flash = 0.08; who.kick = Math.min(2, who.kick + (w.kick || 0.4));
  if (who === game.player) game.shots++;
  emit(game, 'shot', { by: who.id, bot: who.kind === 'bot', weapon: key, team: who.team });
  note(game, who, w, spread);
  if (w.melee) {
    let best = null, bd = Infinity;
    for (const o of enemies(game, who)) {
      const d = Math.hypot(o.x - who.x, o.y - who.y);
      if (d < w.range + o.r && Math.abs(norm(Math.atan2(o.y - who.y, o.x - who.x) - who.a)) < 0.7 && d < bd && clearLine(game.world, who.x, who.y, o.x, o.y)) { best = o; bd = d; }
    }
    fx(game, { type: 'slash', x: who.x, y: who.y, a: who.a, by: who.id, life: 0.15 });
    if (best) { if (who === game.player) game.hits++; damage(game, best, w.dmg * dmgScale, who, key, who); }
    return;
  }
  const log = game.log.shots;
  let anyHit = false;
  for (let p = 0; p < w.pellets; p++) {
    const ang = who.a + (game.rand() - 0.5) * 2 * spread;
    const h = hitscan(game, who, ang);
    const hz = 1.0 + (game.rand() - 0.5) * 0.6;
    fx(game, { type: 'tracer', x: who.x, y: who.y, z: EYE - 0.25, x2: h.x, y2: h.y, z2: h.target ? hz : 0.4 + game.rand() * 2.2, life: 0.1, by: who.id, team: who.team });
    if (h.target) {
      anyHit = true;
      const falloff = 1 - 0.35 * Math.min(1, h.t / 40);
      damage(game, h.target, w.dmg * falloff * dmgScale, who, key, who);
      fx(game, { type: 'spark', x: h.x, y: h.y, z: hz, life: 0.18, hit: true });
    } else if (h.seg) {
      const z = 0.4 + game.rand() * 2.2;
      fx(game, { type: 'spark', x: h.x, y: h.y, z, life: 0.22, nx: h.seg.nx, ny: h.seg.ny });
      game.decals.push({ x: h.x, y: h.y, z, nx: h.seg.nx, ny: h.seg.ny, t0: game.t }); if (game.decals.length > 90) game.decals.shift();
    }
    if (log.length < 900 && (p === 0)) log.push({ x1: who.x, y1: who.y, x2: h.x, y2: h.y, by: who.id, team: who.team, weapon: key, t: game.t, hit: !!h.target });
  }
  if (anyHit && who === game.player) game.hits++;
}

function startReload(game, who, key) {
  const w = WEAPONS[key];
  if (w.melee || who.reload > 0 || who.mags[key] >= w.mag || who.reserve[key] <= 0) return false;
  who.reload = w.reload; who.reloadKey = key;
  if (who === game.player) emit(game, 'reload', { weapon: key });
  return true;
}

function finishReload(game, who) {
  const key = who.reloadKey || who.weapon, w = WEAPONS[key];
  const need = w.mag - who.mags[key], take = Math.min(need, who.reserve[key]);
  who.mags[key] += take; who.reserve[key] -= take; who.reloadKey = null;
  if (who === game.player) emit(game, 'reloaded', { weapon: key });
}

/** Fire what `who` holds, if it is ready: ammo, reload, the pause between shots. Returns true when a shot went. */
function trigger(game, who, spread, dmgScale) {
  const w = WEAPONS[who.weapon];
  if (who.cool > 0 || who.reload > 0 || !who.alive) return false;
  if (!w.melee) {
    if (who.mags[who.weapon] <= 0) { if (!startReload(game, who, who.weapon) && who === game.player) { emit(game, 'empty'); who.cool = 0.4; } return false; }
    who.mags[who.weapon]--;
  }
  shoot(game, who, who.weapon, spread, dmgScale);
  return true;
}

// ---- you ------------------------------------------------------------------------------------------------------------------------------

function tickTimers(a, dt) {
  a.hurt = Math.max(0, a.hurt - dt); a.flash = Math.max(0, a.flash - dt); a.cool = Math.max(0, a.cool - dt); a.nadeCool = Math.max(0, a.nadeCool - dt);
  a.kick = Math.max(0, a.kick - dt * 4); a.swap = Math.max(0, a.swap - dt); a.hurtT = Math.max(0, a.hurtT - dt);
}

function trackPath(game, a) {
  const arr = game.log.paths[a.id] || (game.log.paths[a.id] = [{ x: a.x, y: a.y, team: a.team }]);
  const l = arr[arr.length - 1];
  if (Math.hypot(a.x - l.x, a.y - l.y) > 1.5 && arr.length < 700) arr.push({ x: a.x, y: a.y, team: a.team });
}

function playerStep(game, p, dt, input) {
  tickTimers(p, dt);
  if (!p.alive) {
    p.zoomed = false;
    if (game.t >= p.respawnAt && !game.over && !(game.mode === 'survival' && game.lives < 0)) respawn(game, p);
    return;
  }
  if (Number.isFinite(input.aim)) p.a = norm(input.aim);   // top-down play: the heading is where the mouse points
  p.a = norm(p.a - (input.look || 0) - (input.turn || 0) * TURN_RATE * dt);
  const speed = PLAYER_SPEED * (input.walk ? WALK_FACTOR : 1) * (p.zoomed ? 0.6 : 1);
  const f = input.fwd || 0, s = input.strafe || 0, len = Math.hypot(f, s) || 1;
  const vx = (Math.cos(p.a) * f + Math.sin(p.a) * s) / len, vy = (Math.sin(p.a) * f - Math.cos(p.a) * s) / len;
  p.moving = f || s ? 1 : 0;
  if (f || s) {
    const steps = Math.max(1, Math.ceil((speed * dt) / 0.2));
    for (let i = 0; i < steps; i++) { const m = moveCircle(game.world, p.x, p.y, (vx * speed * dt) / steps, (vy * speed * dt) / steps, p.r); p.x = m.x; p.y = m.y; }
    p.step += speed * dt;
    const last = game.trail[game.trail.length - 1];
    if (Math.hypot(p.x - last.x, p.y - last.y) > 0.75) game.trail.push({ x: p.x, y: p.y });
    if (!input.walk && Math.floor(p.step / 1.8) !== Math.floor((p.step - speed * dt) / 1.8)) game.sounds.push({ x: p.x, y: p.y, t: game.t, loud: 9, team: p.team, id: p.id });
  }
  trackPath(game, p);
  // weapons
  let want = input.weapon;
  if (input.cycle) { const i = WEAPON_KEYS.indexOf(p.weapon); want = WEAPON_KEYS[(i + (input.cycle > 0 ? 1 : WEAPON_KEYS.length - 1)) % WEAPON_KEYS.length]; }
  if (want && WEAPONS[want] && want !== p.weapon) { p.weapon = want; p.reload = 0; p.reloadKey = null; p.cool = 0.3; p.swap = 0.3; p.zoomed = false; emit(game, 'switch', { weapon: want }); }
  const w = WEAPONS[p.weapon];
  p.zoomed = !!(w.zoom && input.zoom && p.reload <= 0);
  if (input.grenade && !p.nadeHeld) throwGrenade(game, p, p.a);
  p.nadeHeld = !!input.grenade;
  if (p.reload > 0) { p.reload -= dt; if (p.reload <= 0) finishReload(game, p); return; }
  if (input.reload) { if (startReload(game, p, p.weapon)) return; }
  const pull = input.fire && (w.auto || !p.trigger);
  p.trigger = !!input.fire;
  if (pull) {
    const spread = (p.zoomed && w.scoped !== undefined ? w.scoped : w.spread) * (1 + p.moving * (p.zoomed ? 3 : 1.6));
    trigger(game, p, spread, 1);
  }
}

function respawn(game, who) {
  const away = enemies(game, who);
  const spot = (who.kind === 'bot' && game.world.botSpawns.length && game.rand() < 0.5) ? game.world.botSpawns[Math.floor(game.rand() * game.world.botSpawns.length)] : sampleOpen(game.world, game.rand, away.length ? away : [who], 14);
  who.x = spot.x; who.y = spot.y; who.a = game.rand() * TAU; who.hp = 100; who.armor = 0; who.alive = true; who.cool = 0.5; who.reload = 0; who.reloadKey = null;
  who.grenades = GRENADE.start;
  const l = loadout(who.kind === 'bot'); who.mags = l.mags; who.reserve = l.reserve; who.lastPath = null;
  if (who.kind === 'bot') { initBot(game, who); who.lastX = who.x; who.lastY = who.y; }
  else { game.trail.push({ x: spot.x, y: spot.y, jump: true }); who.weapon = 'pistol'; }
  (game.log.paths[who.id] || (game.log.paths[who.id] = [])).push({ x: who.x, y: who.y, team: who.team, jump: true });
}

// ---- the bots -------------------------------------------------------------------------------------------------------------------------

function canSee(game, a, b) {
  if (!b.alive) return false;
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
  if (d > 56) return false;
  if (Math.abs(norm(Math.atan2(dy, dx) - a.a)) > 1.3) return false;   // a little over 70 degrees either side
  return clearLine(game.world, a.x, a.y, b.x, b.y);
}

function turnTo(bot, want, dt) {
  const diff = norm(want - bot.a), t = bot.sk.turn * dt;
  bot.a = norm(bot.a + Math.max(-t, Math.min(t, diff)));
  return diff;
}

function walkTo(game, bot, tx, ty, speed, dt) {
  const diff = turnTo(bot, Math.atan2(ty - bot.y, tx - bot.x), dt);
  if (Math.abs(diff) < 1.1) {
    const m = moveCircle(game.world, bot.x, bot.y, Math.cos(bot.a) * speed * dt, Math.sin(bot.a) * speed * dt, bot.r);
    bot.step += Math.hypot(m.x - bot.x, m.y - bot.y); bot.x = m.x; bot.y = m.y; bot.moving = 1;
  }
}

function newGoal(game, bot, tx = null, ty = null) {
  const to = tx === null ? sampleOpen(game.world, game.rand, [bot], 3) : { x: tx, y: ty };
  bot.goal = to; bot.path = findPath(game.world, bot.x, bot.y, to.x, to.y) || [];
}

function nearestPickup(game, bot, kind) {
  let best = null, bd = Infinity;
  for (const p of game.pickups) { if (!p.alive || (kind && p.kind !== kind)) continue; const d = Math.hypot(p.x - bot.x, p.y - bot.y); if (d < bd) { bd = d; best = p; } }
  return best;
}

function followPath(game, bot, dt, speed) {
  while (bot.path && bot.path.length && Math.hypot(bot.path[0].x - bot.x, bot.path[0].y - bot.y) < 0.7) bot.path.shift();
  while (bot.path && bot.path.length > 1 && clearLine(game.world, bot.x, bot.y, bot.path[1].x, bot.path[1].y) && Math.hypot(bot.path[1].x - bot.x, bot.path[1].y - bot.y) < 3) bot.path.shift();
  if (bot.path && bot.path.length) { walkTo(game, bot, bot.path[0].x, bot.path[0].y, speed, dt); return true; }
  return false;
}

function botStep(game, bot, dt) {
  tickTimers(bot, dt);
  bot.moving = 0;
  if (!bot.alive) {
    if (game.mode !== 'survival' && game.t >= bot.respawnAt && !game.over) respawn(game, bot);
    return;
  }
  const sk = bot.sk;
  if (bot.reload > 0) { bot.reload -= dt; if (bot.reload <= 0) finishReload(game, bot); }
  // who can I see? keep the one I was on for a moment, else the nearest
  const foes = enemies(game, bot);
  let target = null, td = Infinity;
  for (const o of foes) { if (canSee(game, bot, o)) { const d = Math.hypot(o.x - bot.x, o.y - bot.y); if (d < td) { td = d; target = o; } } }
  if (!target && bot.target && bot.target.alive && bot.targetT > game.t && canSee(game, bot, bot.target)) { target = bot.target; td = Math.hypot(target.x - bot.x, target.y - bot.y); }
  if (target) { if (bot.target !== target) { bot.target = target; bot.sight = 0; } bot.targetT = game.t + 0.8; bot.sight += dt; bot.lastSeen = { x: target.x, y: target.y }; bot.alert = 3; }
  else { bot.sight = Math.max(0, bot.sight - dt * 2); bot.target = null; }
  // what did I hear?
  if (!target) for (const s of game.sounds) {
    if (game.t - s.t > 0.5 || s.team === bot.team) continue;
    if (Math.hypot(s.x - bot.x, s.y - bot.y) < s.loud) { bot.alert = 2.5; bot.lastSeen = { x: s.x, y: s.y }; }
  }
  if (bot.hurt > 0.2 && !target) { bot.alert = 3; if (!bot.lastSeen && bot.hurtT > 0) bot.lastSeen = { x: bot.x + Math.cos(bot.hurtFrom) * 6, y: bot.y + Math.sin(bot.hurtFrom) * 6 }; }
  bot.alert = Math.max(0, bot.alert - dt);

  // weapon: the main one, the pistol when that is dry
  const mainDry = bot.mags[bot.main] <= 0 && bot.reserve[bot.main] <= 0;
  const want = mainDry ? 'pistol' : bot.main;
  if (bot.weapon !== want && bot.reload <= 0) { bot.weapon = want; bot.cool = Math.max(bot.cool, 0.3); }
  const w = WEAPONS[bot.weapon];
  if (!target && bot.reload <= 0 && !w.melee && bot.mags[bot.weapon] < w.mag * 0.5) startReload(game, bot, bot.weapon);

  if (target) {
    const diff = turnTo(bot, Math.atan2(target.y - bot.y, target.x - bot.x), dt);
    bot.strafeT -= dt; if (bot.strafeT <= 0) { bot.strafe = -bot.strafe; bot.strafeT = 0.7 + game.rand() * 1.1; }
    const hold = bot.weapon === 'shotgun' ? 6 : bot.weapon === 'sniper' ? 24 : bot.weapon === 'pistol' ? 9 : 11;
    const fwd = td > hold * 1.25 ? 1 : td < hold * 0.5 ? -1 : 0;
    const vx = Math.cos(bot.a) * fwd + Math.sin(bot.a) * bot.strafe * 0.7, vy = Math.sin(bot.a) * fwd - Math.cos(bot.a) * bot.strafe * 0.7;
    const m = moveCircle(game.world, bot.x, bot.y, vx * sk.speed * 0.8 * dt, vy * sk.speed * 0.8 * dt, bot.r);
    bot.step += Math.hypot(m.x - bot.x, m.y - bot.y); bot.x = m.x; bot.y = m.y; bot.moving = 1;
    if (bot.sight > sk.react && Math.abs(diff) < 0.14 && bot.cool <= 0 && bot.reload <= 0) {
      const lanes = game.mode === 'dm' ? [] : game.actors.filter((o) => o.alive && o !== bot && o.team === bot.team && Math.hypot(o.x - bot.x, o.y - bot.y) < td && Math.abs(norm(Math.atan2(o.y - bot.y, o.x - bot.x) - bot.a)) < 0.12);
      if (!lanes.length) {
        const sniperAim = bot.weapon === 'sniper' ? 0.5 : 1;
        if (trigger(game, bot, sk.aim * sniperAim * (1 + td / 25), sk.dmg)) bot.cool = Math.max(bot.cool, (w.melee ? 0.2 : sk.gap) * (0.8 + game.rand() * 0.5) * (w.auto ? 0.45 : 1));
      }
    }
    // a grenade at someone in the middle distance now and then
    if (td > 7 && td < 20 && bot.grenades > 0 && bot.nadeCool <= 0 && game.rand() < sk.nade * dt * 10) throwGrenade(game, bot, bot.a);
    bot.path = null;
    return;
  }

  // low on health: go to a health pack
  let goal = null;
  if (bot.hp < 40) { const p = nearestPickup(game, bot, 'health'); if (p) goal = p; }
  else if (bot.reserve[bot.main] < 30 && bot.main !== 'pistol') { const p = nearestPickup(game, bot, 'ammo'); if (p && Math.hypot(p.x - bot.x, p.y - bot.y) < 25) goal = p; }
  if (goal) {
    bot.pathT -= dt;
    if (!bot.path || !bot.path.length || bot.pathT <= 0) { newGoal(game, bot, goal.x, goal.y); bot.pathT = 2; }
  } else if (bot.alert > 0 && bot.lastSeen) {
    bot.pathT -= dt;
    if (!bot.path || bot.pathT <= 0) { newGoal(game, bot, bot.lastSeen.x, bot.lastSeen.y); bot.pathT = 1.2; }
  } else if (!bot.path || !bot.path.length || !bot.goal) newGoal(game, bot);
  if (!followPath(game, bot, dt, sk.speed * (bot.alert > 0 || goal ? 1 : 0.75))) { bot.goal = null; if (bot.alert > 0) { bot.alert = 0; bot.lastSeen = null; } bot.path = null; }
  // stuck: tried to walk and did not get anywhere
  bot.stuck += Math.hypot(bot.x - bot.lastX, bot.y - bot.lastY) < 0.4 * dt ? dt : -bot.stuck;
  bot.lastX = bot.x; bot.lastY = bot.y;
  if (bot.stuck > 0.8) { bot.stuck = 0; bot.goal = null; bot.path = null; }
}

// ---- survival waves -------------------------------------------------------------------------------------------------------------------

function spawnWave(game) {
  game.wave++;
  const n = Math.min(12, game.survivalFoes + (game.wave - 1) * 2);
  for (let i = 0; i < n; i++) {
    const away = [game.player];
    const p = game.world.botSpawns.length ? game.world.botSpawns[i % game.world.botSpawns.length] : sampleOpen(game.world, game.rand, away, 14);
    const b = makeActor(game.nextId++, 'bot', NAMES[(game.nextId - 2) % NAMES.length], 'red', p.x, p.y, game.rand() * TAU);
    initBot(game, b);
    b.sk = { ...b.sk, aim: b.sk.aim * Math.max(0.5, 1 - game.wave * 0.05), dmg: Math.min(1.2, b.sk.dmg + game.wave * 0.04) };
    game.actors.push(b); game.bots.push(b);
  }
  emit(game, 'wave', { wave: game.wave, n });
}

function survivalStep(game, dt) {
  const foesLeft = game.actors.some((a) => a.kind === 'bot' && a.team === 'red' && a.alive);
  if (foesLeft) { game.waveAt = game.t + 3; return; }
  if (game.wave >= game.waveMax) { end(game, 'player'); return; }
  if (game.t >= game.waveAt) { spawnWave(game); game.waveAt = game.t + 3; }
  void dt;
}

// ---- the match ------------------------------------------------------------------------------------------------------------------------

/** Move the match on by dt seconds. input: { fwd, strafe, turn, look, fire, reload, weapon, cycle, walk, zoom, grenade } (see playerStep). Returns the game. */
export function step(game, dt, input = {}) {
  if (game.over) return game;
  dt = Math.min(dt, 0.1);
  game.t += dt;
  game.shake = Math.max(0, game.shake - dt * 2.2);
  game.sounds = game.sounds.filter((s) => game.t - s.t < 3);
  playerStep(game, game.player, dt, input);
  for (const b of game.bots) botStep(game, b, dt);
  stepProjectiles(game, dt);
  for (const a of game.actors) if (a.alive) {
    for (const p of game.pickups) if (p.alive && Math.hypot(p.x - a.x, p.y - a.y) < PICKUP_R) takePickup(game, a, p);
    if (a.kind === 'bot') trackPath(game, a);
  }
  for (const p of game.pickups) if (!p.alive && game.t >= p.respawnAt) p.alive = true;
  if (game.mode === 'survival') survivalStep(game, dt);
  game.fx = game.fx.filter((e) => game.t - e.t0 < e.life);
  game.decals = game.decals.filter((d) => game.t - d.t0 < 25);
  if (game.feed.length) game.feed = game.feed.filter((f) => game.t - f.t < 9);
  return game;
}

/** What the heads-up display says about the match. */
export function summary(game) {
  const p = game.player, w = WEAPONS[p.weapon], sc = scoreOf(game);
  if (game.mode !== 'survival') { game.score.player = sc.you; game.score.bots = sc.foes; }
  else { game.score.player = p.frags; game.score.bots = 0; }
  return { hp: Math.max(0, Math.round(p.hp)), armor: Math.max(0, Math.round(p.armor)), weapon: w.name, key: p.weapon, ammo: w.melee ? 0 : p.mags[p.weapon], mag: w.mag, reserve: w.melee ? 0 : p.reserve[p.weapon],
    grenades: p.grenades, reloading: p.reload > 0, you: game.mode === 'survival' ? p.frags : sc.you, bots: game.mode === 'survival' ? 0 : sc.foes, limit: game.fragLimit, alive: p.alive,
    over: game.over, winner: game.winner, accuracy: game.shots ? game.hits / game.shots : 0, time: game.t, mode: game.mode, wave: game.wave, waveMax: game.waveMax, lives: game.lives, zoomed: p.zoomed };
}

/** Everyone, best first: for the scoreboard and the sheet. */
export function scoreboard(game) {
  return game.actors.map((a) => ({ id: a.id, name: a.name, team: a.team, frags: a.frags, deaths: a.deaths, you: a === game.player, alive: a.alive })).sort((x, y) => y.frags - x.frags || x.deaths - y.deaths);
}

export { PLAYER_R, BOT_R, hostile, teamOf };
/** Test hooks: the engine's own damage and kill (bin/test-arena.mjs hurts and stops people without playing a whole fight). */
export { damage as _damage, kill as _kill, takePickup as _takePickup, throwGrenade as _throwGrenade };
