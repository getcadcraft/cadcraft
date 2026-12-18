/* SPDX-License-Identifier: Apache-2.0 */
/**
 * main.js — Chess, against the computer or over TeamWork; the rules and the computer player are in lib/chess.js.
 * Over TeamWork whoever starts the game is the referee: the other player's move goes to them (api.live.send with `to`), and the
 * position everyone sees is in api.live.data, so people watching and late arrivals see it too.
 */
import { START, fromFEN, moves, move, ending, inCheck, best, name, color } from './lib/chess.js';

const GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
const SOLO = -1;
const CSS = `
.chess-dlg { width: min(96vw, 36rem); }
.chess-row { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; margin-block: .5rem; }
.chess-board { display: grid; grid-template-columns: repeat(8, 1fr); width: min(100%, 70vh, 32rem); margin-inline: auto; border: 2px solid #333; }
dialog.chess-dlg .chess-board button { aspect-ratio: 1; min-width: 0; padding: 0; border: 0; border-radius: 0; line-height: 1; font-size: clamp(1.4rem, 7vw, 2.6rem) !important; background: #b58863; color: #111; cursor: pointer; }
dialog.chess-dlg .chess-board button.is-light { background: #f0d9b5; }
dialog.chess-dlg .chess-board button.is-white { color: #fff; text-shadow: 0 0 2px #000, 0 0 2px #000; }
dialog.chess-dlg .chess-board button.is-last { box-shadow: inset 0 0 0 100px rgb(255 235 59 / .35); }
dialog.chess-dlg .chess-board button.is-picked { outline: 3px solid #0b57d0; outline-offset: -3px; }
dialog.chess-dlg .chess-board button.is-target { box-shadow: inset 0 0 0 4px rgb(11 87 208 / .6); }
`;

export function activate(api) {
  const t = api.t, live = api.live;
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  let dlg = null, mode = '', sitting = false, game = null, position = null, picked = -1, myColor = 'w', level = 2, promo = 'q', timer = null;
  const me = () => (mode === 'solo' ? SOLO : live?.status().me?.id || 0);
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(Boolean)); return n; };
  const button = (label, onclick, cls = 'btn-line btn-sm-cc') => el('button', { type: 'button', className: cls, textContent: label, onclick });
  const select = (value, options, onchange) => { const s = el('select', { className: 'field-cc', onchange: (e) => onchange(e.target.value) }, ...options.map(([v, label]) => el('option', { value: v, textContent: label }))); s.value = value; return s; };
  const seated = () => live.players().filter((p) => p.same && p.state?.sit);
  const shown = () => (mode === 'solo' ? game : live.data.get('game')?.value);
  const sideOf = (g) => (!g ? '' : g.white.id === me() ? 'w' : g.black.id === me() ? 'b' : '');

  // ---- the referee ------------------------------------------------------------------------------------------------------
  function publish(last) {
    const end = ending(position), turn = position.turn;
    game = { ...game, b: position.b, turn, check: inCheck(position), last, end, log: last ? [...game.log, `${name(last.from)}–${name(last.to)}`] : game.log,
      // what the board needs to show the moves allowed from here
      next: end ? [] : moves(position).map((m) => [m.from, m.to, m.promo ? 1 : 0]) };
    if (mode === 'team') live.data.set('game', game);
    picked = -1;
    draw(); computer();
  }
  function start() {
    let foe = { id: 0, name: t('computer') };
    if (mode === 'team') { const p = seated()[0]; if (p) foe = { id: p.id, name: p.name }; }
    const mine = { id: me(), name: (mode === 'team' && live.status().me.name) || t('you') };
    position = fromFEN(START);
    game = { by: me(), white: myColor === 'w' ? mine : foe, black: myColor === 'w' ? foe : mine, log: [] };
    publish(null);
  }
  const here = (p) => p.id === me() || (mode === 'team' && live.players().some((x) => x.id === p.id));
  /** The computer's turn, also when the other player has left. */
  function computer() {
    clearTimeout(timer);
    if (!position || !game || game.end) return;
    const side = position.turn === 'w' ? game.white : game.black;
    if (side.id && here(side)) return;
    timer = setTimeout(() => { const m = best(position, level); position = move(position, m); publish(m); }, 250);
  }
  function referee(from, m) {
    if (!position || !game || game.end) return;
    if ((position.turn === 'w' ? game.white : game.black).id !== from) return;
    const next = move(position, m);
    if (next) { position = next; publish(m); }
  }

  // ---- everyone ---------------------------------------------------------------------------------------------------------
  function tap(i) {
    const g = shown(), side = sideOf(g);
    if (!g || g.end || side !== g.turn) return;
    if (color(g.b[i]) === side) { picked = picked === i ? -1 : i; draw(); return; }
    const m = g.next.find((x) => x[0] === picked && x[1] === i);
    if (!m) return;
    const what = { from: m[0], to: m[1], ...(m[2] ? { promo } : {}) };
    picked = -1;
    if (position && g.by === me()) referee(me(), what); else { live.send({ move: what }, { to: g.by }); draw(); }
  }
  const offs = !live ? [] : [
    live.on('message', (m) => { if (mode === 'team' && !m.mine && m.data?.move) referee(m.from, m.data.move); }),
    live.on('data', (d) => { if (mode === 'team' && d.key === 'game' && d.value) { if (d.value.by !== me()) { position = null; game = null; clearTimeout(timer); picked = -1; } draw(); } }),
    live.on('players', () => { if (mode === 'team') { draw(); computer(); } }),
    live.on('change', () => draw()),
  ];

  function choose(next) {
    clearTimeout(timer);
    mode = next; game = null; position = null; picked = -1; sitting = false;
    live?.state.clear();
    draw();
  }

  function setup(label) {
    return el('div', { className: 'chess-row' },
      select(myColor, [['w', t('play.white')], ['b', t('play.black')]], (v) => { myColor = v; }),
      select(String(level), [['1', t('level.1')], ['2', t('level.2')], ['3', t('level.3')]], (v) => { level = +v; }),
      button(label, start, 'btn-plot btn-sm-cc'));
  }

  function draw() {
    if (!dlg?.open) return;
    const body = dlg.querySelector('.dlg-body-cc');
    const tabs = [button(t('mode.solo'), () => choose('solo')), button(t('mode.team'), () => choose('team'))];
    tabs.forEach((b, i) => b.setAttribute('aria-pressed', String(mode === ['solo', 'team'][i])));
    const kids = [el('div', { className: 'chess-row' }, ...tabs)];
    const done = () => body.replaceChildren(...kids);
    if (!mode) { kids.push(el('p', { textContent: t('pick') })); return done(); }
    if (mode === 'team') {
      if (!live) { kids.push(el('p', { textContent: t('newer') })); return done(); }
      const status = live?.status();
      if (!status?.session || !status.on) { kids.push(el('p', { textContent: t(status?.session ? 'off' : 'no.session') })); return done(); }
      if (!status.messages) { kids.push(el('p', { textContent: t('old.host') })); return done(); }
      if (!status.canSend) sitting = false;
    }
    const g = shown();
    if (mode === 'solo') kids.push(setup(t(g ? 'new.game' : 'start')));
    else {
      const can = live.status().canSend;
      kids.push(el('p', { textContent: t(can ? 'lead' : 'watching') }));
      if (can && !sitting) kids.push(button(t('sit'), () => { sitting = true; live.state.set({ sit: 1 }); draw(); }, 'btn-plot btn-sm-cc'));
      else if (sitting) {
        kids.push(el('p', { textContent: t('at.table', { names: [t('you'), ...seated().map((p) => p.name)].join(', ') }) }));
        const running = g && !g.end && (g.by === me() ? !!game : live.players().some((p) => p.id === g.by));
        if (!running) kids.push(setup(t('start')));
      }
    }
    if (g) {
      const side = sideOf(g), who = (p) => (p.id === me() ? t('you') : p.name);
      kids.push(el('p', { textContent: t('sides', { white: who(g.white), black: who(g.black) }) }));
      const targets = new Set(g.next.filter((m) => m[0] === picked).map((m) => m[1]));
      const order = Array.from({ length: 64 }, (_, i) => (side === 'b' ? 63 - i : i));   // my pieces at the bottom
      kids.push(el('div', { className: 'chess-board' }, ...order.map((i) => {
        const p = g.b[i];
        const cls = [((i >> 3) + i) % 2 === 0 && 'is-light', p && color(p) === 'w' && 'is-white', g.last && (g.last.from === i || g.last.to === i) && 'is-last', picked === i && 'is-picked', targets.has(i) && 'is-target'];
        const b = el('button', { type: 'button', className: cls.filter(Boolean).join(' '), textContent: p ? GLYPH[p.toLowerCase()] + '︎' : '', onclick: () => tap(i) });
        b.dataset.sq = name(i);
        b.setAttribute('aria-label', name(i) + (p ? ' ' + t((color(p) === 'w' ? 'white.' : 'black.') + p.toLowerCase()) : ''));
        return b;
      })));
      const say = g.end ? (g.end === 'mate' ? t('end.mate', { name: who(g.turn === 'w' ? g.black : g.white) }) : t('end.' + g.end))
        : (side === g.turn ? t('your.turn') : t('their.turn', { name: who(g.turn === 'w' ? g.white : g.black) })) + (g.check ? ' ' + t('check') : '');
      kids.push(el('p', { className: 'chess-say', textContent: say }));
      if (side) kids.push(el('div', { className: 'chess-row' }, el('span', { textContent: t('promote') }), select(promo, ['q', 'r', 'b', 'n'].map((k) => [k, t('piece.' + k)]), (v) => { promo = v; })));
      if (g.log.length) kids.push(el('p', { textContent: g.log.slice(-12).join('  ') }));
    }
    done();
  }

  function open() {
    if (!dlg) {
      const x = el('button', { type: 'button', onclick: () => dlg.close() }, el('i', { className: 'bi bi-x-lg' }));
      x.setAttribute('aria-label', t('close'));
      dlg = el('dialog', { className: 'chess-dlg' }, el('div', { className: 'dlg-head-cc' }, el('h2', { className: 'cc-h', textContent: t('title') }), x), el('div', { className: 'dlg-body-cc' }));
      document.body.append(dlg);
    }
    if (!dlg.open) dlg.showModal();
    draw();
  }

  api.commands.add('CHESS', [], async () => open(), { noRepeat: true, help: () => t('cmd.chess.help') });
  api.toolbar.group({ id: 'chess', label: t('title'), tools: [{ id: 'chess', label: t('ui.chess'), icon: 'bi-grid-3x3-gap', title: t('cmd.chess.help'), command: 'CHESS' }] });
  api.onDeactivate(() => { clearTimeout(timer); for (const off of offs) off(); dlg?.remove(); style.remove(); });
}
