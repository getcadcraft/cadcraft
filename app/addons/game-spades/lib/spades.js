/* SPDX-License-Identifier: Apache-2.0 */
/**
 * spades.js — the rules of partnership Spades, no DOM and no network. A card is rank + suit: '2C' … 'AS' ('T' = ten).
 * Seats 0 and 2 are one team, 1 and 3 the other. Nil is 100 either way, 10 bags cost 100, the game ends at 500 or -200.
 */
export const SUITS = ['C', 'D', 'H', 'S'];
export const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A'];
const rank = (c) => RANKS.indexOf(c[0]);
export const sortHand = (h) => h.slice().sort((a, b) => SUITS.indexOf(a[1]) - SUITS.indexOf(b[1]) || rank(a) - rank(b));

export function deck(random = Math.random) {
  const d = SUITS.flatMap((s) => RANKS.map((r) => r + s));
  for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}

/** A new hand. prev = the finished hand whose scores carry on (the deal moves left). */
export function newTable(seats, random = Math.random, prev = null) {
  const d = deck(random), hands = [0, 1, 2, 3].map((i) => sortHand(d.slice(i * 13, i * 13 + 13)));
  const carry = prev && prev.winner === null ? prev : null;
  const dealer = carry ? (carry.dealer + 1) % 4 : 0;
  return { seats, hands, dealer, phase: 'bid', turn: (dealer + 1) % 4, bids: [null, null, null, null], trick: [], last: null, won: [0, 0, 0, 0], tricks: 0, broken: false,
    score: carry ? carry.score.slice() : [0, 0], bags: carry ? carry.bags.slice() : [0, 0], winner: null };
}

/** Bid 0 (nil) to 13. */
export function bid(t, seat, n) {
  if (t.phase !== 'bid' || seat !== t.turn || !Number.isInteger(n) || n < 0 || n > 13) return false;
  t.bids = t.bids.map((b, i) => (i === seat ? n : b));
  t.turn = (seat + 1) % 4;
  if (t.bids.every((b) => b !== null)) t.phase = 'play';
  return true;
}

/** The cards the seat may play now, from its hand: needs only what view() carries plus that hand. */
export function allowed(t, seat, hand) {
  if (t.phase !== 'play' || seat !== t.turn) return [];
  if (!t.trick.length) {
    const plain = hand.filter((c) => c[1] !== 'S');
    return t.broken || !plain.length ? hand : plain;
  }
  const follow = hand.filter((c) => c[1] === t.trick[0].card[1]);
  return follow.length ? follow : hand;
}
export const legal = (t, seat) => (seat >= 0 ? allowed(t, seat, t.hands[seat]) : []);

/** The play that is winning a trick: the highest spade, else the highest card of the suit led. */
export function winning(trick) {
  const suit = trick.some((p) => p.card[1] === 'S') ? 'S' : trick[0].card[1];
  return trick.filter((p) => p.card[1] === suit).reduce((a, b) => (rank(b.card) > rank(a.card) ? b : a));
}

/** What a finished hand adds for one team: { points, bags (the new count) }. */
export function scoreTeam(bids, won, bags) {
  let points = 0, contract = 0, made = 0, over = 0;
  bids.forEach((b, i) => {
    if (b === 0) { points += won[i] === 0 ? 100 : -100; over += won[i]; }   // a broken nil's tricks are bags, not part of the partner's bid
    else { contract += b; made += won[i]; }
  });
  if (contract) {
    if (made >= contract) { points += 10 * contract; over += made - contract; } else points -= 10 * contract;
  }
  points += over; bags += over;
  while (bags >= 10) { bags -= 10; points -= 100; }
  return { points, bags };
}

/** Play a card; false (and nothing changed) when it is not allowed. */
export function play(t, seat, card) {
  if (!legal(t, seat).includes(card)) return false;
  t.hands = t.hands.map((h, i) => (i === seat ? h.filter((c) => c !== card) : h));
  t.trick = [...t.trick, { seat, card }];
  if (card[1] === 'S') t.broken = true;
  if (t.trick.length < 4) { t.turn = (seat + 1) % 4; return true; }
  const win = winning(t.trick);
  t.won = t.won.map((n, i) => n + (i === win.seat ? 1 : 0));
  t.last = { winner: win.seat, cards: t.trick };
  t.trick = []; t.turn = win.seat; t.tricks++;
  if (t.tricks === 13) {
    t.phase = 'done';
    [0, 1].forEach((team) => {
      const r = scoreTeam([t.bids[team], t.bids[team + 2]], [t.won[team], t.won[team + 2]], t.bags[team]);
      t.score[team] += r.points; t.bags[team] = r.bags;
    });
    const [a, b] = t.score;
    if ((a >= 500 || b >= 500 || a <= -200 || b <= -200) && a !== b) t.winner = a > b ? 0 : 1;
  }
  return true;
}

/** A simple computer player's bid: sure high cards plus length in spades. */
export function botBid(t, seat) {
  const hand = t.hands[seat], count = (s) => hand.filter((c) => c[1] === s).length;
  let n = 0;
  for (const c of hand) {
    if (c[1] === 'S') { if (rank(c) >= 10) n++; } else if (c[0] === 'A' || (c[0] === 'K' && count(c[1]) > 1)) n++;
  }
  n += Math.max(0, count('S') - 4);
  return Math.min(13, Math.max(1, n));
}

/** A simple computer player: take what its side still needs, duck once it has it, never overtake its partner. */
export function botCard(t, seat) {
  const ok = legal(t, seat).slice().sort((a, b) => (a[1] === 'S') - (b[1] === 'S') || rank(a) - rank(b));
  const nil = t.bids[seat] === 0, mate = (seat + 2) % 4;
  const need = !nil && (t.bids[seat] || 0) + (t.bids[mate] || 0) > t.won[seat] + t.won[mate];
  if (!t.trick.length) return need ? ok.slice().sort((a, b) => rank(b) - rank(a))[0] : ok[0];
  const best = winning(t.trick);
  const wins = (c) => winning([...t.trick, { seat, card: c }]).card === c;
  const losers = ok.filter((c) => !wins(c)), winners = ok.filter(wins);
  if (nil) return losers.length ? losers[losers.length - 1] : ok[0];
  if (best.seat === mate && t.bids[mate] !== 0) return losers[0] || ok[0];
  if ((need || t.bids[mate] === 0) && winners.length) return t.trick.length === 3 ? winners[0] : winners[winners.length - 1];
  return losers.length ? (need ? losers[0] : losers[losers.length - 1]) : ok[0];
}

/** What everyone at the table (and watching) may know. */
export const view = (t) => ({ seats: t.seats, counts: t.hands.map((h) => h.length), dealer: t.dealer, phase: t.phase, turn: t.turn, bids: t.bids, trick: t.trick, last: t.last, won: t.won, tricks: t.tricks, broken: t.broken, score: t.score, bags: t.bags, winner: t.winner });
