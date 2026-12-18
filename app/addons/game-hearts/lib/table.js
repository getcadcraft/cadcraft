/* SPDX-License-Identifier: Apache-2.0 */
/**
 * table.js — the look of a card table: playing cards and four seats with me at the bottom, my partner (two seats on) across,
 * the next player on my left. Drawn with CSS only; a card's text is its short name ('10♥'), for screen readers and tests.
 * The same file is in game-hearts and game-spades (an add-on ships on its own): change both.
 */
const SUIT = { C: '♣', D: '♦', H: '♥', S: '♠' };
export const face = (c) => (c[0] === 'T' ? '10' : c[0]) + SUIT[c[1]];
const PLACE = ['bottom', 'left', 'top', 'right'];   // by seats after mine: play goes clockwise
// where the pips sit on 2 … 10: column 0-2, height 0-1
const L = (y) => [0, y], M = (y) => [1, y], R = (y) => [2, y], both = (...ys) => ys.flatMap((y) => [L(y), R(y)]);
const PIPS = { 2: [M(0), M(1)], 3: [M(0), M(.5), M(1)], 4: both(0, 1), 5: [...both(0, 1), M(.5)], 6: both(0, .5, 1), 7: [...both(0, .5, 1), M(.25)],
  8: [...both(0, .5, 1), M(.25), M(.75)], 9: [...both(0, .333, .667, 1), M(.5)], T: [...both(0, .333, .667, 1), M(.167), M(.833)] };

export const CSS = `
.pc { --w: min(4.2rem, 11vw); position: relative; display: block; flex: none; width: var(--w); height: calc(var(--w) * 1.42); margin: 0; padding: 0;
  font: 700 calc(var(--w) * .2) / 1 Georgia, 'Times New Roman', serif; color: #16181d; background: #fff; border: 1px solid #8a8f98;
  border-radius: calc(var(--w) * .09); box-shadow: 0 1px 3px rgb(0 0 0 / .45); }
.pc.is-red { color: #c4122f; }
.pc i { position: absolute; font-style: normal; text-align: center; pointer-events: none; }
.pc-name { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.pc-ix { left: 4%; top: 4%; width: 1.3em; letter-spacing: -.08em; }
.pc-ix.is-low { left: auto; top: auto; right: 4%; bottom: 4%; transform: rotate(180deg); }
.pc-ix::before { content: attr(data-r); display: block; }
.pc-ix::after { content: attr(data-s); display: block; font-size: .9em; }
.pc-pips { inset: 17% 27%; }
.pc-pips i { transform: translate(-50%, -50%); font-size: .95em; }
.pc-pips i::after, .pc-ace::after { content: attr(data-s); }
.pc-pips i.is-flip { transform: translate(-50%, -50%) rotate(180deg); }
.pc-ace { inset: 0; display: grid; place-items: center; font-size: 2.6em; }
.pc-court { inset: 11% 22%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: .15em;
  border: 2px solid #c99a1c; background: repeating-linear-gradient(45deg, #fdf3d0 0 4px, #f8e6a6 4px 8px); }
.pc-court::before { content: ''; width: 1.7em; height: .9em; background: #c99a1c; clip-path: polygon(0 100%, 0 5%, 25% 50%, 50% 0, 75% 50%, 100% 5%, 100% 100%); }
.pc-court.is-J::before { clip-path: polygon(0 100%, 15% 35%, 50% 0, 85% 35%, 100% 100%); }
.pc-court::after { content: attr(data-r) attr(data-s); font-size: 1.35em; }
.pc.is-back { border: 2px solid #fff; background: repeating-linear-gradient(45deg, #1d4e89 0 3px, #2f6fb5 3px 6px); }
button.pc { cursor: pointer; transition: transform .12s; }
button.pc:disabled { cursor: default; opacity: 1; }
button.pc:not(:disabled):hover, button.pc:not(:disabled):focus-visible { transform: translateY(-.7rem); }
.pc.is-dim { filter: brightness(.68); }

.felt { display: grid; grid-template-columns: 1fr auto 1fr; grid-template-areas: '. top .' 'left mid right' 'bottom bottom bottom';
  align-items: center; justify-items: center; gap: .5rem; padding: .75rem; margin-block: .5rem; color: #fff;
  border: .45rem solid #6b4423; border-radius: 1.5rem; background: radial-gradient(ellipse at center, #1f7a4a, #11532f); }
.felt-seat { display: flex; flex-direction: column; align-items: center; gap: .3rem; min-width: 0; text-align: center; }
.felt-top { grid-area: top; } .felt-left { grid-area: left; } .felt-right { grid-area: right; } .felt-bottom { grid-area: bottom; width: 100%; }
.felt-plate { padding: .2rem .6rem; border-radius: .5rem; background: rgb(0 0 0 / .35); line-height: 1.25; }
.felt-plate small { display: block; }
.felt-seat.is-turn .felt-plate { outline: 3px solid #ffd54a; }
.felt-fan { display: flex; justify-content: center; }
.felt-fan .pc { --w: min(1.6rem, 4vw); } .felt-fan .pc + .pc { margin-left: calc(var(--w) * -.72); }
.felt-hand { display: flex; justify-content: center; padding-top: .7rem; max-width: 100%; }
.felt-hand .pc + .pc { margin-left: calc(var(--w) * -.46); }
.felt-mid { grid-area: mid; display: grid; grid-template-columns: repeat(3, min(4.2rem, 11vw)); grid-template-rows: repeat(2, calc(min(4.2rem, 11vw) * .75)) calc(min(4.2rem, 11vw) * 1.42);
  grid-template-areas: '. ptop .' 'pleft ptop pright' 'pleft pbottom pright'; gap: .25rem; align-items: center; }
.felt-mid .is-ptop { grid-area: ptop; align-self: start; } .felt-mid .is-pbottom { grid-area: pbottom; }
.felt-mid .is-pleft { grid-area: pleft; } .felt-mid .is-pright { grid-area: pright; }
.felt-mid.is-taken .pc { opacity: .55; }
`;

const el = (tag, className, ...kids) => { const n = document.createElement(tag); n.className = className; n.append(...kids.filter(Boolean)); return n; };
const mark = (className, data = {}) => { const n = el('i', className); Object.assign(n.dataset, data); n.setAttribute('aria-hidden', 'true'); return n; };

/** A face-up card; with onclick it is a button. */
export function cardEl(card, onclick) {
  const r = card[0] === 'T' ? '10' : card[0], s = SUIT[card[1]];
  const n = el(onclick ? 'button' : 'div', 'pc' + ('DH'.includes(card[1]) ? ' is-red' : ''));
  if (onclick) { n.type = 'button'; n.onclick = onclick; n.setAttribute('aria-label', face(card)); }
  const name = el('span', 'pc-name'); name.textContent = face(card);
  let middle;
  if (card[0] === 'A') middle = mark('pc-ace', { s });
  else if ('JQK'.includes(card[0])) middle = mark('pc-court is-' + card[0], { r, s });
  else {
    middle = mark('pc-pips');
    for (const [x, y] of PIPS[card[0]]) {
      const pip = mark(y > .5 ? 'is-flip' : '', { s });
      pip.style.left = `${x * 50}%`; pip.style.top = `${y * 100}%`;
      middle.append(pip);
    }
  }
  n.append(name, mark('pc-ix', { r, s }), middle, mark('pc-ix is-low', { r, s }));
  return n;
}

/**
 * The table. seats: 4 of { name, info, turn, count } in seat order; mine: my seat, or -1 when I am watching;
 * trick: the cards in the middle as { seat, card }; taken: that trick is finished; hand: my card elements.
 */
export function tableEl({ seats, mine, trick, taken, hand }) {
  const base = mine < 0 ? 0 : mine, place = (i) => PLACE[(i - base + 4) % 4];
  const seatEls = seats.map((s, i) => {
    const name = el('strong', ''); name.textContent = s.name;
    const info = el('small', ''); info.textContent = s.info;
    const cards = i === mine ? el('div', 'felt-hand', ...hand)
      : el('div', 'felt-fan', ...Array.from({ length: s.count }, () => { const b = el('div', 'pc is-back'); b.setAttribute('aria-hidden', 'true'); return b; }));
    const plate = el('div', 'felt-plate', name, info);
    return el('div', `felt-seat felt-${place(i)}${s.turn ? ' is-turn' : ''}`, ...(i === mine ? [plate, cards] : place(i) === 'bottom' ? [cards, plate] : [plate, cards]));
  });
  const mid = el('div', 'felt-mid' + (taken ? ' is-taken' : ''), ...trick.map((p) => { const c = cardEl(p.card); c.classList.add('is-p' + place(p.seat)); return c; }));
  return el('div', 'felt', ...seatEls, mid);
}
