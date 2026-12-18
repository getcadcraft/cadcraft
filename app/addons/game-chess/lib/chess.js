/* SPDX-License-Identifier: Apache-2.0 */
/**
 * chess.js — the rules of chess and a small computer player, no DOM and no network.
 * A position: b = 64 squares from a8 (0) to h1 (63), 'PNBRQK' White, 'pnbrqk' Black, '' empty; turn 'w'|'b'; castle 'KQkq'; ep = square or -1.
 */
export const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const name = (i) => 'abcdefgh'[i % 8] + (8 - (i >> 3));
const at = (s) => (8 - +s[1]) * 8 + 'abcdefgh'.indexOf(s[0]);
export const color = (p) => (!p ? '' : p === p.toUpperCase() ? 'w' : 'b');
const other = (c) => (c === 'w' ? 'b' : 'w');
export const key = (s) => s.b.map((p) => p || '.').join('') + s.turn + s.castle + s.ep;

export function fromFEN(fen) {
  const [rows, turn, castle, ep, half = 0, full = 1] = fen.split(' ');
  const b = rows.split('/').flatMap((r) => [...r].flatMap((c) => (+c ? Array(+c).fill('') : [c])));
  const s = { b, turn, castle: castle === '-' ? '' : castle, ep: ep === '-' ? -1 : at(ep), half: +half, full: +full, seen: [] };
  s.seen = [key(s)];
  return s;
}

const KNIGHT = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
const DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]], LINE = [[-1, 0], [1, 0], [0, -1], [0, 1]], ALL = [...DIAG, ...LINE];
const step = (i, dr, df) => { const r = (i >> 3) + dr, f = (i % 8) + df; return r < 0 || r > 7 || f < 0 || f > 7 ? -1 : r * 8 + f; };

/** Is the square attacked by that color? */
export function attacked(b, sq, by) {
  const is = (i, p) => i >= 0 && b[i] === (by === 'w' ? p : p.toLowerCase());
  const back = by === 'w' ? 1 : -1;
  if (is(step(sq, back, -1), 'P') || is(step(sq, back, 1), 'P')) return true;
  if (KNIGHT.some(([r, f]) => is(step(sq, r, f), 'N')) || ALL.some(([r, f]) => is(step(sq, r, f), 'K'))) return true;
  for (const [dirs, piece] of [[DIAG, 'B'], [LINE, 'R']]) {
    for (const [r, f] of dirs) {
      let i = step(sq, r, f);
      while (i >= 0 && !b[i]) i = step(i, r, f);
      if (is(i, piece) || is(i, 'Q')) return true;
    }
  }
  return false;
}
export const inCheck = (s, side = s.turn) => attacked(s.b, s.b.indexOf(side === 'w' ? 'K' : 'k'), other(side));

function pseudo(s) {
  const out = [], { b, turn } = s, up = turn === 'w' ? -1 : 1;
  const add = (from, to, extra) => out.push({ from, to, ...extra });
  const pawn = (from, to) => { if ((to >> 3) === 0 || (to >> 3) === 7) for (const promo of ['q', 'r', 'b', 'n']) add(from, to, { promo }); else add(from, to); };
  for (let i = 0; i < 64; i++) {
    const p = b[i];
    if (color(p) !== turn) continue;
    const kind = p.toUpperCase();
    if (kind === 'P') {
      const one = step(i, up, 0);
      if (one >= 0 && !b[one]) { pawn(i, one); const two = step(i, up * 2, 0); if ((i >> 3) === (turn === 'w' ? 6 : 1) && !b[two]) add(i, two, { double: true }); }
      for (const f of [-1, 1]) { const to = step(i, up, f); if (to < 0) continue; if (color(b[to]) === other(turn)) pawn(i, to); else if (to === s.ep) add(i, to, { passant: true }); }
      continue;
    }
    if (kind === 'N' || kind === 'K') {
      for (const [r, f] of kind === 'N' ? KNIGHT : ALL) { const to = step(i, r, f); if (to >= 0 && color(b[to]) !== turn) add(i, to); }
    } else {
      for (const [r, f] of kind === 'B' ? DIAG : kind === 'R' ? LINE : ALL) {
        for (let to = step(i, r, f); to >= 0 && color(b[to]) !== turn; to = step(to, r, f)) { add(i, to); if (b[to]) break; }
      }
    }
    if (kind === 'K') {
      const home = turn === 'w' ? 60 : 4, foe = other(turn);
      if (i !== home || attacked(b, home, foe)) continue;
      const may = (c) => s.castle.includes(turn === 'w' ? c : c.toLowerCase());
      const rook = turn === 'w' ? 'R' : 'r';
      if (may('K') && b[home + 3] === rook && !b[home + 1] && !b[home + 2] && !attacked(b, home + 1, foe)) add(home, home + 2, { castle: [home + 3, home + 1] });
      if (may('Q') && b[home - 4] === rook && !b[home - 1] && !b[home - 2] && !b[home - 3] && !attacked(b, home - 1, foe)) add(home, home - 2, { castle: [home - 4, home - 1] });
    }
  }
  return out;
}

const LOSES = { 60: 'KQ', 63: 'K', 56: 'Q', 4: 'kq', 7: 'k', 0: 'q' };
function make(s, m) {
  const b = s.b.slice(), p = b[m.from], taken = m.passant ? (s.turn === 'w' ? m.to + 8 : m.to - 8) : m.to, quiet = !b[taken] && p.toUpperCase() !== 'P';
  b[taken] = '';
  b[m.to] = m.promo ? (s.turn === 'w' ? m.promo.toUpperCase() : m.promo) : p;
  b[m.from] = '';
  if (m.castle) { b[m.castle[1]] = b[m.castle[0]]; b[m.castle[0]] = ''; }
  const drop = (LOSES[m.from] || '') + (LOSES[m.to] || '');
  return { b, turn: other(s.turn), castle: [...s.castle].filter((c) => !drop.includes(c)).join(''), ep: m.double ? (m.from + m.to) / 2 : -1, half: quiet ? s.half + 1 : 0, full: s.full + (s.turn === 'b' ? 1 : 0), seen: s.seen };
}
export const moves = (s) => pseudo(s).filter((m) => !inCheck(make(s, m), s.turn));

/** The position after a move { from, to, promo }, or null when it is not a legal move. */
export function move(s, m) {
  const found = moves(s).find((x) => x.from === m.from && x.to === m.to && (x.promo || '') === (m.promo || (x.promo ? 'q' : '')));
  if (!found) return null;
  const next = make(s, found);
  next.seen = next.half ? [...s.seen, key(next)] : [key(next)];
  return next;
}

/** null while the game goes on, else 'mate' | 'stalemate' | 'fifty' | 'repetition' | 'material'. */
export function ending(s) {
  if (!moves(s).length) return inCheck(s) ? 'mate' : 'stalemate';
  if (s.half >= 100) return 'fifty';
  const now = key(s);
  if (s.seen.filter((k) => k === now).length >= 3) return 'repetition';
  const rest = s.b.filter((p) => p && p.toUpperCase() !== 'K').map((p) => p.toUpperCase());
  if (!rest.length || (rest.length === 1 && 'NB'.includes(rest[0]))) return 'material';
  return null;
}

// ---- the computer ----------------------------------------------------------------------------------------------------------
const VALUE = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 0 };
/** For the side to move: material, a pull to the center, pawns pushed forward. */
function score(s) {
  let n = 0;
  for (let i = 0; i < 64; i++) {
    const p = s.b[i];
    if (!p) continue;
    const k = p.toUpperCase(), c = color(p), r = i >> 3, f = i % 8;
    let v = VALUE[k];
    if (k === 'N' || k === 'B') v += 14 - 4 * (Math.abs(r - 3.5) + Math.abs(f - 3.5));
    if (k === 'P') v += (c === 'w' ? 6 - r : r - 1) * 6 + (f > 1 && f < 6 ? 6 : 0);
    if (k === 'K') v += (c === 'w' ? r === 7 : r === 0) && (f < 3 || f > 5) ? 30 : 0;
    n += c === s.turn ? v : -v;
  }
  return n;
}
const order = (s, list) => list.sort((a, b) => (s.b[b.to] ? VALUE[s.b[b.to].toUpperCase()] * 10 - VALUE[s.b[b.from].toUpperCase()] : 0) - (s.b[a.to] ? VALUE[s.b[a.to].toUpperCase()] * 10 - VALUE[s.b[a.from].toUpperCase()] : 0));
function search(s, depth, alpha, beta) {
  if (depth <= 0) {   // follow the captures so it does not stop half way through an exchange
    const stand = score(s);
    if (stand >= beta || depth < -5) return stand;
    alpha = Math.max(alpha, stand);
    for (const m of order(s, pseudo(s).filter((x) => s.b[x.to] || x.promo))) {
      const next = make(s, m);
      if (inCheck(next, s.turn)) continue;
      const v = -search(next, depth - 1, -beta, -alpha);
      if (v >= beta) return v;
      alpha = Math.max(alpha, v);
    }
    return alpha;
  }
  let any = false;
  for (const m of order(s, pseudo(s))) {
    const next = make(s, m);
    if (inCheck(next, s.turn)) continue;
    any = true;
    const v = -search(next, depth - 1, -beta, -alpha);
    if (v >= beta) return v;
    alpha = Math.max(alpha, v);
  }
  return any ? alpha : inCheck(s) ? -100000 - depth : 0;
}
/** The computer's move at a level of 1 to 3 plies; equal moves are picked at random. */
export function best(s, depth = 2, random = Math.random) {
  let top = -Infinity, picks = [];
  for (const m of order(s, moves(s))) {
    const next = make(s, m);
    next.seen = [...s.seen, key(next)];
    const draw = s.seen.filter((k) => k === key(next)).length >= 2;
    const v = draw ? 0 : -search(next, depth - 1, -Infinity, -(top - 1));
    if (v > top) { top = v; picks = [m]; } else if (v === top) picks.push(m);
  }
  return picks[Math.floor(random() * picks.length)] || null;
}
