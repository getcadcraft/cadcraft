/* SPDX-License-Identifier: Apache-2.0 */
/**
 * main.js — Card Table: Spades, against the computer or over TeamWork; the rules are in lib/spades.js.
 * Against the computer everything stays in this window. Over TeamWork it works like Card Table: Hearts: whoever deals is the
 * referee, each hand goes to its owner only (api.live.send with `to`), and what everyone may see is in api.live.data.
 */
import { newTable, bid, play, allowed, botBid, botCard, view } from './lib/spades.js';
import { CSS as TABLE_CSS, face, cardEl, tableEl } from './lib/table.js';

const SOLO = -1;   // my seat's id when I play the computer
const CSS = `
.spades-dlg { width: min(96vw, 52rem); }
.spades-row { display: flex; flex-wrap: wrap; gap: .25rem; margin-block: .5rem; }
`;

export function activate(api) {
  const t = api.t, live = api.live;
  const style = document.createElement('style'); style.textContent = CSS + TABLE_CSS; document.head.append(style);
  let dlg = null, mode = '', sitting = false, partner = true, table = null, hand = [], dealer = 0, timer = null;
  const me = () => (mode === 'solo' ? SOLO : live?.status().me?.id || 0);
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(Boolean)); return n; };
  const button = (label, onclick, cls = 'btn-line btn-sm-cc') => el('button', { type: 'button', className: cls, textContent: label, onclick });
  const seated = () => live.players().filter((p) => p.same && p.state?.sit);
  const shownTable = () => (mode === 'solo' ? (table ? view(table) : null) : live.data.get('table')?.value);

  // ---- the referee ------------------------------------------------------------------------------------------------------
  function tell() {
    if (mode === 'team') {
      table.seats.forEach((s, i) => { if (s.id && s.id !== me()) live.send({ hand: table.hands[i] }, { to: s.id }); });
      live.data.set('table', { by: me(), ...view(table) });
    }
    const mine = table.seats.findIndex((s) => s.id === me());
    hand = mine < 0 ? [] : table.hands[mine];
    draw();
  }
  function deal() {
    const others = mode === 'team' ? seated().slice(0, 3).map((p) => ({ id: p.id, name: p.name })) : [];
    const people = [{ id: me(), name: (mode === 'team' && live.status().me.name) || t('you') }];
    // seats 0 and 2 are partners: the first to join sits there, unless the dealer wants them as an opponent
    const order = partner ? [2, 1, 3] : [1, 2, 3];
    order.forEach((seat, i) => { people[seat] = others[i] || { id: 0, name: t('computer', { n: seat }) }; });
    const carry = table && JSON.stringify(table.seats.map((s) => s.id)) === JSON.stringify(people.map((s) => s.id));
    table = newTable(people, Math.random, carry && table.phase === 'done' ? table : null);
    dealer = me();
    tell(); bots();
  }
  /** The computer's seats, and the seat of anyone who has left, act one at a time. */
  function bots() {
    clearTimeout(timer);
    if (!table || table.phase === 'done') return;
    const s = table.seats[table.turn], here = s.id === me() || (mode === 'team' && live.players().some((p) => p.id === s.id));
    if (s.id && here) return;
    timer = setTimeout(() => {
      if (table.phase === 'bid') bid(table, table.turn, botBid(table, table.turn)); else play(table, table.turn, botCard(table, table.turn));
      tell(); bots();
    }, !table.trick.length && table.last ? 1500 : 600);   // longer after a trick, so it can be seen
  }
  function referee(from, what) {
    const seat = table ? table.seats.findIndex((s) => s.id === from) : -1;
    if (seat < 0) return;
    const did = 'bid' in what ? bid(table, seat, what.bid) : play(table, seat, what.play);
    if (did) { tell(); bots(); }
  }

  // ---- everyone ---------------------------------------------------------------------------------------------------------
  const act = (what) => { if (table && dealer === me()) referee(me(), what); else live.send(what, { to: dealer }); };
  const offs = !live ? [] : [
    live.on('message', (m) => {
      if (mode !== 'team' || m.mine) return;
      if (m.data && ('bid' in m.data || 'play' in m.data)) referee(m.from, m.data);
      else if (m.private && m.data?.hand) { hand = m.data.hand; draw(); }
    }),
    live.on('data', (d) => { if (mode === 'team' && d.key === 'table' && d.value) { dealer = d.value.by; if (dealer !== me()) { table = null; clearTimeout(timer); } draw(); } }),
    live.on('players', () => { if (mode === 'team') { draw(); bots(); } }),
    live.on('change', () => draw()),
  ];

  function choose(next) {
    clearTimeout(timer);
    mode = next; table = null; hand = []; dealer = 0; sitting = false;
    live?.state.clear();
    if (mode === 'solo') deal(); else draw();
  }

  function draw() {
    if (!dlg?.open) return;
    const body = dlg.querySelector('.dlg-body-cc');
    const kids = [el('div', { className: 'spades-row' },
      button(t('mode.solo'), () => choose('solo'), 'btn-line btn-sm-cc' + (mode === 'solo' ? ' is-on' : '')),
      button(t('mode.team'), () => choose('team'), 'btn-line btn-sm-cc' + (mode === 'team' ? ' is-on' : '')))];
    [...kids[0].children].forEach((b, i) => b.setAttribute('aria-pressed', String(mode === ['solo', 'team'][i])));
    const done = () => body.replaceChildren(...kids);
    if (!mode) { kids.push(el('p', { textContent: t('pick') })); return done(); }
    if (mode === 'team') {
      if (!live) { kids.push(el('p', { textContent: t('newer') })); return done(); }
      const status = live?.status();
      if (!status?.session || !status.on) { kids.push(el('p', { textContent: t(status?.session ? 'off' : 'no.session') })); return done(); }
      if (!status.messages) { kids.push(el('p', { textContent: t('old.host') })); return done(); }
      if (!status.canSend) sitting = false;
    }
    const shown = shownTable();
    if (mode === 'team') {
      const can = live.status().canSend;
      kids.push(el('p', { textContent: t(can ? 'lead' : 'watching') }));
      if (can && !sitting) kids.push(button(t('sit'), () => { sitting = true; live.state.set({ sit: 1 }); draw(); }, 'btn-plot btn-sm-cc'));
      else if (sitting) {
        kids.push(el('p', { textContent: t('at.table', { names: [t('you'), ...seated().map((p) => p.name)].join(', ') }) }));
        const running = shown && shown.phase !== 'done' && (shown.by === me() ? !!table : live.players().some((p) => p.id === shown.by));
        if (!running) {
          const pick = el('select', { className: 'field-cc', onchange: (e) => { partner = e.target.value === '1'; } },
            el('option', { value: '1', textContent: t('join.partner') }), el('option', { value: '0', textContent: t('join.opponent') }));
          pick.value = partner ? '1' : '0';
          kids.push(el('div', { className: 'spades-row' }, pick, button(t('deal'), deal, 'btn-plot btn-sm-cc')));
        }
      }
    }
    if (shown) {
      const mine = shown.seats.findIndex((s) => s.id === me());
      const who = (i) => (i === mine ? t('you') : shown.seats[i].name);
      const side = mine < 0 ? 0 : mine % 2;
      const team = (n) => t('team', { names: `${who(n)} + ${who(n + 2)}`, score: shown.score[n], bags: shown.bags[n] });
      kids.push(el('p', { textContent: team(side) }), el('p', { textContent: team(1 - side) }));
      const ok = mine < 0 ? [] : allowed(shown, mine, hand);
      const taken = !shown.trick.length && !!shown.last;
      kids.push(tableEl({
        mine, taken, trick: taken ? shown.last.cards : shown.trick,
        seats: shown.seats.map((s, i) => ({ name: who(i), turn: shown.phase !== 'done' && shown.turn === i, count: shown.counts[i],
          info: shown.bids[i] === null ? t('no.bid') : t('took', { bid: shown.bids[i] === 0 ? t('nil') : shown.bids[i], won: shown.won[i] }) })),
        hand: mine < 0 ? [] : hand.map((c) => { const b = cardEl(c, () => act({ play: c })); b.disabled = !ok.includes(c); b.classList.toggle('is-dim', b.disabled && shown.phase === 'play' && shown.turn === mine); return b; }),
      }));
      if (shown.last) kids.push(el('p', { textContent: t('last', { name: who(shown.last.winner), cards: shown.last.cards.map((p) => face(p.card)).join(' ') }) }));
      if (mine >= 0) {
        if (shown.phase === 'bid' && shown.turn === mine) {
          kids.push(el('p', { textContent: t('your.bid') }), el('div', { className: 'spades-row' }, ...Array.from({ length: 14 }, (_, n) => button(n ? String(n) : t('nil'), () => act({ bid: n })))));
        }
      }
      if (shown.phase === 'done') {
        kids.push(el('p', { textContent: shown.winner === null ? t('hand.over') : t('game.over', { names: `${who(shown.winner)} + ${who(shown.winner + 2)}` }) }));
        if (mode === 'solo') kids.push(button(t(shown.winner === null ? 'next' : 'again'), deal, 'btn-plot btn-sm-cc'));
      } else if (shown.turn !== mine) kids.push(el('p', { textContent: t('their.turn', { name: who(shown.turn) }) }));
      else if (shown.phase === 'play') kids.push(el('p', { textContent: t('your.turn') }));
    }
    done();
  }

  function open() {
    if (!dlg) {
      const x = el('button', { type: 'button', onclick: () => dlg.close() }, el('i', { className: 'bi bi-x-lg' }));
      x.setAttribute('aria-label', t('close'));
      dlg = el('dialog', { className: 'spades-dlg' }, el('div', { className: 'dlg-head-cc' }, el('h2', { className: 'cc-h', textContent: t('title') }), x), el('div', { className: 'dlg-body-cc' }));
      document.body.append(dlg);
    }
    if (!dlg.open) dlg.showModal();
    draw();
  }

  api.commands.add('SPADES', [], async () => open(), { noRepeat: true, help: () => t('cmd.spades.help') });
  api.toolbar.group({ id: 'spades', label: t('title'), tools: [{ id: 'spades', label: t('ui.spades'), icon: 'bi-suit-spade', title: t('cmd.spades.help'), command: 'SPADES' }] });
  api.onDeactivate(() => { clearTimeout(timer); for (const off of offs) off(); dlg?.remove(); style.remove(); });
}
