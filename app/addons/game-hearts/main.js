/* SPDX-License-Identifier: Apache-2.0 */
/**
 * main.js — Card Table: Hearts, against the computer or over TeamWork. A SAMPLE FOR MAKERS of api.live (ADDONS-SPEC § TeamWork); the rules are in lib/hearts.js.
 *
 * The three things api.live gives, and where this file uses each:
 *   1. api.live.state     who is sitting down (each person's newest small state; players() lists everyone's)
 *   2. api.live.send      reliable messages in the host's order: a card played goes to the referee only,
 *                         and each hand goes to its owner only
 *   3. api.live.data      the session's small table: what everyone may see, so someone arriving late sees it too
 *
 * Against the computer nothing is shared: this window holds the table and none of api.live is used.
 * Over TeamWork one window is the referee (whoever pressed Deal). It holds every hand, checks every card and publishes the result.
 * That is the simplest honest design for a friendly game: whoever deals could look, so nothing is at stake.
 */
import { newTable, play, allowed, botCard, view } from './lib/hearts.js';
import { CSS as TABLE_CSS, face, cardEl, tableEl } from './lib/table.js';

const SOLO = -1;   // my seat's id when I play the computer
const CSS = `
.cards-dlg { width: min(96vw, 52rem); }
.cards-row { display: flex; flex-wrap: wrap; gap: .25rem; margin-block: .5rem; }
`;

export function activate(api) {
  const t = api.t, live = api.live;
  const style = document.createElement('style'); style.textContent = CSS + TABLE_CSS; document.head.append(style);
  let dlg = null, mode = '', sitting = false, table = null, hand = [], dealer = 0, timer = null;
  const me = () => (mode === 'solo' ? SOLO : live?.status().me?.id || 0);
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(Boolean)); return n; };
  const button = (label, onclick, cls = 'btn-line btn-sm-cc') => el('button', { type: 'button', className: cls, textContent: label, onclick });
  const seated = () => live.players().filter((p) => p.same && p.state?.sit);
  const shownTable = () => (mode === 'solo' ? (table ? view(table) : null) : live.data.get('table')?.value);

  // ---- the referee ------------------------------------------------------------------------------------------------------
  /** Tell everyone what they may see, and each person their own cards. */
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
    const people = mode === 'solo' ? [{ id: me(), name: t('you') }]
      : [{ id: me(), name: live.status().me.name || t('you.dealer') }, ...seated().map((p) => ({ id: p.id, name: p.name }))].slice(0, 4);
    while (people.length < 4) people.push({ id: 0, name: t('computer', { n: people.length }) });
    table = newTable(people, Math.random, table?.done ? table.scores : undefined);
    dealer = me();
    tell(); bots();
  }
  /** The computer's seats, and the seat of anyone who has left, play one card at a time. */
  function bots() {
    clearTimeout(timer);
    if (!table || table.done) return;
    const s = table.seats[table.turn], here = s.id === me() || (mode === 'team' && live.players().some((p) => p.id === s.id));
    if (s.id && here) return;
    timer = setTimeout(() => { play(table, table.turn, botCard(table, table.turn)); tell(); bots(); }, !table.trick.length && table.last ? 1500 : 600);   // longer after a trick, so it can be seen
  }
  function referee(from, card) {
    const seat = table ? table.seats.findIndex((s) => s.id === from) : -1;
    if (seat >= 0 && play(table, seat, card)) { tell(); bots(); }
  }

  // ---- everyone ---------------------------------------------------------------------------------------------------------
  function playCard(card) {
    if (table && dealer === me()) referee(me(), card);
    else live.send({ play: card }, { to: dealer });
  }
  const offs = !live ? [] : [
    live.on('message', (m) => {
      if (mode !== 'team' || m.mine) return;
      if (m.data?.play) referee(m.from, m.data.play);                      // only the referee has a table that accepts it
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
    const tabs = [button(t('mode.solo'), () => choose('solo')), button(t('mode.team'), () => choose('team'))];
    tabs.forEach((x, i) => x.setAttribute('aria-pressed', String(mode === ['solo', 'team'][i])));
    const kids = [el('div', { className: 'cards-row' }, ...tabs)];
    const finish = () => body.replaceChildren(...kids);
    if (!mode) { kids.push(el('p', { textContent: t('pick') })); return finish(); }
    let status = null;
    if (mode === 'team') {
      if (!live) { kids.push(el('p', { textContent: t('newer') })); return finish(); }
      status = live?.status();
      if (!status?.session || !status.on) { kids.push(el('p', { textContent: t(status?.session ? 'off' : 'no.session') })); return finish(); }
      if (!status.messages) { kids.push(el('p', { textContent: t('old.host') })); return finish(); }
      if (!status.canSend) sitting = false;
    }
    const shown = shownTable();
    if (status) {
      kids.push(el('p', { textContent: t(status.canSend ? 'lead' : 'watching') }));
      if (status.canSend && !sitting) kids.push(button(t('sit'), () => { sitting = true; live.state.set({ sit: 1 }); draw(); }, 'btn-plot btn-sm-cc'));
      else if (sitting) {
        kids.push(el('p', { textContent: t('at.table', { names: [t('you'), ...seated().map((p) => p.name)].join(', ') }) }));
        const running = shown && !shown.done && (shown.by === me() ? !!table : live.players().some((p) => p.id === shown.by));
        if (!running) kids.push(button(t('deal'), deal, 'btn-plot btn-sm-cc'));
      }
    }
    if (shown) {
      const mine = shown.seats.findIndex((s) => s.id === me());
      const ok = mine < 0 ? [] : allowed(shown, mine, hand);   // the cards the rules allow now (the referee checks again)
      const taken = !shown.trick.length && !!shown.last;
      kids.push(tableEl({
        mine, taken, trick: taken ? shown.last.cards : shown.trick,
        seats: shown.seats.map((s, i) => ({ name: i === mine ? t('you') : s.name, info: t('score', { taken: shown.taken[i], total: shown.scores[i] }),
          turn: !shown.done && shown.turn === i, count: shown.counts[i] })),
        hand: mine < 0 ? [] : hand.map((c) => { const b = cardEl(c, () => playCard(c)); b.disabled = !ok.includes(c); b.classList.toggle('is-dim', b.disabled && shown.turn === mine); return b; }),
      }));
      if (shown.last) kids.push(el('p', { textContent: t('last', { name: shown.seats[shown.last.winner].name, cards: shown.last.cards.map((p) => face(p.card)).join(' ') }) }));
      kids.push(el('p', { textContent: shown.done ? t(mode === 'solo' ? 'hand.over' : 'done') : shown.turn === mine ? t('your.turn') : t('their.turn', { name: shown.seats[shown.turn].name }) }));
      if (mode === 'solo' && shown.done) kids.push(button(t('next'), deal, 'btn-plot btn-sm-cc'));
    }
    finish();
  }

  function open() {
    if (!dlg) {
      const x = el('button', { type: 'button', onclick: () => dlg.close() }, el('i', { className: 'bi bi-x-lg' }));
      x.setAttribute('aria-label', t('close'));
      dlg = el('dialog', { className: 'cards-dlg' }, el('div', { className: 'dlg-head-cc' }, el('h2', { className: 'cc-h', textContent: t('title') }), x), el('div', { className: 'dlg-body-cc' }));
      document.body.append(dlg);
    }
    if (!dlg.open) dlg.showModal();
    draw();
  }

  api.commands.add('HEARTS', [], async () => open(), { noRepeat: true, help: () => t('cmd.hearts.help') });
  api.toolbar.group({ id: 'cards', label: t('title'), tools: [{ id: 'hearts', label: t('ui.hearts'), icon: 'bi-suit-heart', title: t('cmd.hearts.help'), command: 'HEARTS' }] });
  api.onDeactivate(() => { clearTimeout(timer); for (const off of offs) off(); dlg?.remove(); style.remove(); });
}
