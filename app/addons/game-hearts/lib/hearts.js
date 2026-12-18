/* SPDX-License-Identifier: Apache-2.0 */
/**
 * hearts.js — the rules of one hand of Hearts, no DOM and no network. A card is rank + suit: '2C' … 'AS' ('T' = ten).
 * The referee (the dealer's window) keeps the whole table; view() is what everyone may see, without the hands.
 */
export const SUITS = ['C', 'D', 'S', 'H'];
export const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A'];
const rank = (c) => RANKS.indexOf(c[0]);
export const points = (c) => (c[1] === 'H' ? 1 : c === 'QS' ? 13 : 0);
export const sortHand = (h) => h.slice().sort((a, b) => SUITS.indexOf(a[1]) - SUITS.indexOf(b[1]) || rank(a) - rank(b));

export function deck(random = Math.random) {
  const d = SUITS.flatMap((s) => RANKS.map((r) => r + s));
  for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}

/** seats: 4 of { id, name } (a person) or { id: 0, name } (the computer). The 2 of clubs leads. */
export function newTable(seats, random = Math.random, scores = [0, 0, 0, 0]) {
  const d = deck(random), hands = [0, 1, 2, 3].map((i) => sortHand(d.slice(i * 13, i * 13 + 13)));
  return { seats, hands, turn: hands.findIndex((h) => h.includes('2C')), trick: [], last: null, taken: [0, 0, 0, 0], scores: scores.slice(), tricks: 0, broken: false, done: false };
}

/** The cards the seat may play now, from its hand: needs only what view() carries plus that hand. */
export function allowed(t, seat, hand) {
  if (t.done || seat !== t.turn) return [];
  if (!t.trick.length) {
    if (t.tricks === 0) return hand.filter((c) => c === '2C');
    const plain = hand.filter((c) => c[1] !== 'H');
    return t.broken || !plain.length ? hand : plain;
  }
  const follow = hand.filter((c) => c[1] === t.trick[0].card[1]);
  if (follow.length) return follow;
  if (t.tricks === 0) { const clean = hand.filter((c) => !points(c)); return clean.length ? clean : hand; }
  return hand;
}
export const legal = (t, seat) => (seat >= 0 ? allowed(t, seat, t.hands[seat]) : []);

/** Play a card; false (and nothing changed) when it is not allowed. */
export function play(t, seat, card) {
  if (!legal(t, seat).includes(card)) return false;
  t.hands[seat] = t.hands[seat].filter((c) => c !== card);
  t.trick = [...t.trick, { seat, card }];
  if (card[1] === 'H') t.broken = true;
  if (t.trick.length < 4) { t.turn = (seat + 1) % 4; return true; }
  const lead = t.trick[0].card[1];
  const win = t.trick.filter((p) => p.card[1] === lead).reduce((a, b) => (rank(b.card) > rank(a.card) ? b : a));
  t.taken[win.seat] += t.trick.reduce((n, p) => n + points(p.card), 0);
  t.last = { winner: win.seat, cards: t.trick };
  t.trick = []; t.turn = win.seat; t.tricks++;
  if (t.tricks === 13) {
    t.done = true;
    const moon = t.taken.indexOf(26);   // all the points: the others get them instead
    t.scores = t.scores.map((s, i) => s + (moon < 0 ? t.taken[i] : i === moon ? 0 : 26));
  }
  return true;
}

/** A simple computer player: get rid of the queen and high cards when it safely can, else play low. */
export function botCard(t, seat) {
  const ok = legal(t, seat);
  const low = ok.slice().sort((a, b) => rank(a) - rank(b));
  if (!t.trick.length) return low[0];
  const lead = t.trick[0].card[1];
  if (ok[0][1] !== lead) return ok.includes('QS') ? 'QS' : low[low.length - 1];
  const best = Math.max(...t.trick.filter((p) => p.card[1] === lead).map((p) => rank(p.card)));
  const under = low.filter((c) => rank(c) < best);
  return under.length ? under[under.length - 1] : low[0];
}

/** What everyone at the table (and watching) may know. */
export const view = (t) => ({ seats: t.seats, counts: t.hands.map((h) => h.length), turn: t.turn, trick: t.trick, last: t.last, taken: t.taken, scores: t.scores, tricks: t.tricks, broken: t.broken, done: t.done });
