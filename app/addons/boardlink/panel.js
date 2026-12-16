/* SPDX-License-Identifier: Apache-2.0 */
/**
 * panel.js — the Board to enclosure panel (0.12 EC.4), the same in every host. The only file of the add-on that draws on the page, and only
 * inside mountPanel(). Text is always set as text, never as HTML. The caret at the right of each folding header is the shell's own (app-shell.css draws
 * it on every <details> in every app), so the panel adds none.
 *
 * mountPanel(root, host) → { session(), board(), openText(name, text, mode), openFiles(files, mode), example(), propose(changes, note), decide(id, accept, comment),
 *                            setSide(side), files(), refresh(), unmount() }
 * host = { t(key, vars), storage: { get, set, remove }, download(name, text, type), state: { session, side } (kept by main.js across re-renders),
 *          side 'mechanical' | 'electrical' (the host's own side), actions: [{ id, label, icon, run(ctx) → text | Promise }], notes?: [text],
 *          box?: { screws, make(ctx, plan) → text } (only PartCraft gives it: the "Box for this board" section, MW.871) }
 * ctx for an action = { board (a Board copy of the agreed state), session, setBoard(board, text) (a new baseline), bodies(axes) }.
 */
import { readBoard } from './lib/board.js';
import { bbox } from './lib/geom.js';
import { readIdf, writeIdf } from './lib/idf.js';
import { readIdx, writeIdxBaseline, writeIdxChanges, writeIdxResponse } from './lib/idx.js';
import { newSession, sessionBoard, propose, decide, diffBoards, readSession, boardFromJson, boardToJson, staleProposals, SIDES } from './lib/collab.js';
import { boardBodies, exampleEnclosureBoard, boardLoops } from './lib/enclosure.js';
import { writeStepBoard } from './lib/stepout.js';
import { designSink, sinkGeometry, sinkPrisms, sinkTop, thermalHandoff, MATERIALS } from './lib/heatsink.js';
import { checkEnclosure } from './lib/clearance.js';
import { prismMesh } from './lib/enclosure.js';
import { planBox, postCandidates, cornerHoles, courtyardBox, BOX_DEFAULTS, MAX_POSTS } from './boxplan.js';

const NS = 'http://www.w3.org/2000/svg';
function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k === 'className') n.className = v; else if (k.startsWith('on')) n[k] = v; else if (v !== false && v !== null && v !== undefined) n.setAttribute(k, v === true ? '' : String(v)); }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) n.append(c);
  return n;
}
const sv = (name, attrs = {}) => { const n = document.createElementNS(NS, name); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v)); return n; };
const CSS = `
.bl-panel{display:grid;grid-template-columns:minmax(0,1fr);gap:.6rem;font-size:.9em;min-width:0;max-width:100%;overflow-wrap:anywhere}
.bl-panel p{white-space:normal;margin:.2rem 0}
.bl-panel details{padding:.3rem 0}
.bl-panel summary{cursor:pointer;font-weight:600}
.bl-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.35rem .6rem;margin:.4rem 0}
.bl-field{display:grid;gap:.1rem;min-width:0;align-content:start}
.bl-field>span{font-size:.85em;opacity:.85}
.bl-panel input.form-control,.bl-panel select.form-select,.bl-panel textarea.form-control{background-color:#fff;color:#111;font-size:inherit}
.bl-wide{grid-column:1/-1}
.bl-head{font-weight:600;margin:.4rem 0 .1rem}
.bl-ticks{display:grid;gap:.1rem;max-height:11rem;overflow:auto}
.bl-tick{display:flex;gap:.4rem;align-items:flex-start;min-width:0}
.bl-note{margin:.2rem 0;font-size:.85em;opacity:.9}
.bl-warn{color:#b45309}
.bl-row{display:flex;flex-wrap:wrap;gap:.35rem;margin:.3rem 0}
.bl-pic{width:100%;height:auto;max-height:20rem;background:rgba(128,128,128,.08);border-radius:4px}
.bl-card{border:1px solid rgba(128,128,128,.35);border-radius:4px;padding:.35rem .5rem;margin:.35rem 0}
.bl-card h6{margin:0 0 .2rem;font-size:1em;display:flex;justify-content:space-between;gap:.5rem;align-items:center}
.bl-card ul{margin:.2rem 0 .3rem 1.1rem;padding:0}
.bl-table{width:100%;border-collapse:collapse;font-size:.85em}
.bl-table td,.bl-table th{text-align:left;padding:.12rem .3rem;border-bottom:1px solid rgba(128,128,128,.25);vertical-align:top}
`;
const fx = (v, dp = 3) => (Number.isFinite(v) ? String(+(+v).toFixed(dp)) : '–');
const KINDS = ['hole-move', 'hole-add', 'hole-remove', 'part-move', 'keepout-add', 'keepout-remove', 'outline'];
const other = (side) => (side === 'mechanical' ? 'electrical' : 'mechanical');

/** The board as a picture (y up on the board, down on the screen). `ghost` = changes of open proposals drawn dashed. */
export function picture(board, ghost = []) {
  const b = bbox(board.outline), w = Math.max(1, b[2] - b[0]), h = Math.max(1, b[3] - b[1]), pad = Math.max(w, h) * 0.06, lw = Math.max(w, h) / 320;
  const svg = sv('svg', { viewBox: `${b[0] - pad} ${-(b[3] + pad)} ${w + 2 * pad} ${h + 2 * pad}`, class: 'bl-pic', role: 'img', preserveAspectRatio: 'xMidYMid meet' });
  const poly = (pts, attrs) => svg.append(sv('polygon', { points: pts.map((p) => fx(p[0]) + ',' + fx(-p[1])).join(' '), 'stroke-width': lw, ...attrs }));
  const L = boardLoops(board);
  poly(L.outer, { fill: 'rgba(46,125,50,.25)', stroke: '#2e7d32' });
  for (const c of L.cutouts) poly(c, { fill: 'var(--ws-panel-bg,Canvas)', stroke: '#2e7d32' });
  for (const k of board.keepouts || []) poly(k.poly, { fill: 'rgba(217,83,79,.18)', stroke: '#d9534f', 'stroke-dasharray': lw * 4 + ' ' + lw * 2, 'data-bl-keepout': k.id });
  for (const p of board.parts) {
    const box = board.courtyardWorld(p); poly(box, { fill: p.side === 'bottom' ? 'none' : 'rgba(138,143,152,.45)', stroke: '#6b7280', 'data-bl-part': p.ref });
    const tx = sv('text', { x: p.x, y: -p.y, 'font-size': Math.max(w, h) / 32, fill: 'currentColor', 'text-anchor': 'middle', 'dominant-baseline': 'middle' }); tx.textContent = p.ref; svg.append(tx);
  }
  for (const h_ of L.rounds) svg.append(sv('circle', { cx: h_.x, cy: -h_.y, r: h_.r, fill: 'var(--ws-panel-bg,Canvas)', stroke: h_.plated ? '#b08d2f' : '#2e7d32', 'stroke-width': lw }));
  const gh = { fill: 'none', stroke: '#2563eb', 'stroke-dasharray': lw * 3 + ' ' + lw * 2 };
  for (const c of ghost) {
    if (c.kind === 'outline') poly(c.to, gh);
    else if (c.kind === 'hole-move' || c.kind === 'hole-add') { const at = c.kind === 'hole-add' ? [c.hole.x, c.hole.y] : c.to, src = c.kind === 'hole-add' ? c.hole : board.holes.find((x) => x.id === c.id); svg.append(sv('circle', { cx: at[0], cy: -at[1], r: (src ? src.drill : 2) / 2, 'stroke-width': lw, ...gh })); }
    else if (c.kind === 'keepout-add') poly(c.keepout.poly, gh);
    else if (c.kind === 'part-move') { const p = board.part(c.ref); if (p) poly(board.courtyardWorld({ ...p, x: c.to.x, y: c.to.y, rot: Number.isFinite(c.to.rot) ? c.to.rot : p.rot, side: c.to.side || p.side }), gh); }
  }
  return svg;
}

export function mountPanel(root, host) {
  const t = host.t, st = host.state || (host.state = { session: null, side: host.side });
  if (!SIDES.includes(st.side)) st.side = SIDES.includes(host.side) ? host.side : 'mechanical';
  if (!document.getElementById('bl-panel-css')) document.head.append(el('style', { id: 'bl-panel-css' }, CSS));
  root.className = 'bl-panel';
  let status = '', form = st.form || (st.form = { kind: 'hole-move', note: '' }), tips = [];
  const stamp = () => new Date().toISOString();
  const keep = () => { try { if (st.session) host.storage.set('session', st.session); else host.storage.remove && host.storage.remove('session'); host.storage.set('side', st.side); } catch { /* storage blocked: the session lives until the page closes */ } };
  if (!st.session && !st.loaded) { st.loaded = true; try { const j = host.storage.get('session'); if (j) { const r = readSession(j); if (r.session) st.session = r.session; } const s = host.storage.get('side'); if (SIDES.includes(s)) st.side = s; } catch { /* nothing kept */ } }
  const board = () => (st.session ? sessionBoard(st.session) : null);
  const say = (text, warn = false) => { status = text; const s = root.querySelector('[role=status]'); if (s) { s.textContent = text; s.classList.toggle('bl-warn', !!warn); } };
  const words = (problems) => problems.map((p) => p.message).join(' ');
  const base = () => String((st.session && st.session.board.name) || 'board').replace(/[^A-Za-z0-9_.-]/g, '_');


  // ---- heat and the enclosure (0.12 EC.4.2): kept in the host's state so it survives a re-render
  const th = st.th || (st.th = { ref: '', power: '', jc: '', cb: '', tjmax: '', ta: '25', thetacs: '0.5', flow: '0', material: 'aluminum', margin: '2', maxh: '', powers: {}, sinks: {}, design: null, handoff: null });
  const en = st.en || (st.en = { margin: '3', roof: '', floor: '', lidClear: '0.5', floorClear: '0.5', wallClear: '0.5', bosses: '', result: null });
  const num = (v) => { const x = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(x) ? x : null; };
  const enclosureOf = () => {
    const b = board(), e = b.extent(), m = Math.max(0, num(en.margin) ?? 0), bosses = String(en.bosses || '').split('\n').map((l) => l.trim()).filter(Boolean).map((l) => l.split(/[,;\s]+/)).filter((a) => a.length >= 7).map((a) => ({ id: a[0], poly: [[+a[1], +a[2]], [+a[3], +a[2]], [+a[3], +a[4]], [+a[1], +a[4]]], z0: +a[5], z1: +a[6] }));
    const extras = {}; for (const [ref, sk] of Object.entries(th.sinks)) { const p = b.part(ref); if (p) extras[ref] = { top: sinkTop(Math.max(p.height || 0, 0), sk.geom) }; }
    return { inner: [[e[0] - m, e[1] - m], [e[2] + m, e[1] - m], [e[2] + m, e[3] + m], [e[0] - m, e[3] + m]], roof: num(en.roof) ?? 0, floor: num(en.floor) ?? 0, lidClear: num(en.lidClear) ?? 0.5, floorClear: num(en.floorClear) ?? 0.5, wallClear: num(en.wallClear) ?? 0.5, bosses, extras };
  };
  function runClearance() { const b = board(); en.result = checkEnclosure(b, enclosureOf()); render(); const n = en.result.problems.filter((q) => q.severity !== 'info').length; say(n ? t('boardlink.clr.found', { n }) : t('boardlink.clr.clean'), n > 0); }
  function sizeSink() {
    const b = board(), p = b.part(th.ref); if (!p) { say(t('boardlink.th.nopart'), true); return; }
    const power = num(th.power), tj = num(th.tjmax), ta = num(th.ta), cs = num(th.thetacs) ?? 0, jc = num(th.jc) ?? 0, v = num(th.flow) ?? 0, mg = Math.max(0, num(th.margin) ?? 0);
    if (!(power > 0) || tj === null || ta === null) { say(t('boardlink.th.badinput'), true); return; }
    const cy = b.courtyardWorld(p), x0 = Math.min(...cy.map((q) => q[0])), x1 = Math.max(...cy.map((q) => q[0])), y0 = Math.min(...cy.map((q) => q[1])), y1 = Math.max(...cy.map((q) => q[1])), h = p.height > 0 ? p.height : 2;
    const roof = num(en.roof), room = num(th.maxh) ?? (roof ? roof - h - (num(en.lidClear) ?? 0.5) : 20);
    th.design = { ref: p.ref, input: { power, tJmax: tj, tAmbient: ta, thetaJC: jc, thetaCS: cs }, res: designSink({ power, tJmax: tj, tAmbient: ta, thetaJC: jc, thetaCS: cs, maxW: x1 - x0 + 2 * mg, maxL: y1 - y0 + 2 * mg, maxH: room, flow: v > 0 ? v : 'natural', material: th.material }), room, size: [x1 - x0 + 2 * mg, y1 - y0 + 2 * mg] };
    render(); say(th.design.res.meets ? t('boardlink.th.meets', { n: th.design.res.pick.n, h: fx(th.design.res.pick.H, 1), theta: fx(th.design.res.pick.theta, 2), req: fx(th.design.res.required, 2) }) : t('boardlink.th.nomeet', { best: th.design.res.best ? fx(th.design.res.best.theta, 2) : '–', req: fx(th.design.res.required, 2) }), !th.design.res.meets);
  }
  function useSink() {
    const d = th.design; if (!d || !d.res.pick) return; const g = d.res.pick.geom, cs = d.input.thetaCS;
    th.sinks[d.ref] = { geom: g, theta: d.res.pick.theta, thetaCS: cs, power: d.input.power };
    th.powers[d.ref] = { power: d.input.power, jc: d.input.thetaJC || 1, cb: num(th.cb) ?? 20, ca: cs + d.res.pick.theta };
    render(); say(t('boardlink.th.used', { ref: d.ref }));
  }
  function handoff() {
    const b = board(), r = thermalHandoff(b, th.powers, { ambient: num(th.ta) ?? 25 }); th.handoff = r;
    if (r.notes.includes('none')) { render(); say(t('boardlink.th.nopower'), true); return; }
    const F = globalThis.ccFields;
    if (F && F.panel && typeof F.panel.set === 'function') { const ok = F.panel.set(r.tool, r.values); if (ok && typeof F.panel.run === 'function') { try { F.panel.run(); } catch { /* the values are set; running is the person's next press */ } } render(); say(ok ? t('boardlink.th.sent', { n: r.rows.length }) : t('boardlink.th.notool'), !ok); return; }
    render(); say(t('boardlink.th.nofields'), true);
  }
  const sinkBodies = (axes) => { const b = board(), out = []; for (const [ref, sk] of Object.entries(th.sinks)) { const p = b.part(ref); if (!p) continue; for (const q of sinkPrisms(p, sk.geom, p.height > 0 ? p.height : 2)) out.push({ name: q.name, kind: 'sink', color: '#b0b7c3', mesh: prismMesh(q.outer, [], q.z0, q.z1, axes), ref }); } return out; };
  function setBoard(b, text) { st.session = newSession(b, { by: st.side, at: stamp(), text: text || b.name }); keep(); render(); }
  function describe(c) {
    const p2 = (p) => fx(p[0]) + ', ' + fx(p[1]);
    if (c.kind === 'outline') return t('boardlink.ch.outline', { n: c.to.length });
    if (c.kind === 'hole-add') return t('boardlink.ch.hole_add', { at: p2([c.hole.x, c.hole.y]), d: fx(c.hole.drill) });
    if (c.kind === 'hole-move') return t(c.drill ? 'boardlink.ch.hole_move_size' : 'boardlink.ch.hole_move', { id: c.id, from: c.from ? p2(c.from) : '?', to: p2(c.to), d: c.drill ? fx(c.drill.to) : '' });
    if (c.kind === 'hole-remove') return t('boardlink.ch.hole_remove', { id: c.id });
    if (c.kind === 'keepout-add') return t('boardlink.ch.keepout_add', { kind: t('boardlink.keepout.' + c.keepout.kind), side: t('boardlink.side.' + (c.keepout.side || 'both')), h: fx(c.keepout.height || 0) });
    if (c.kind === 'keepout-change') return t('boardlink.ch.keepout_change', { id: c.id });
    if (c.kind === 'keepout-remove') return t('boardlink.ch.keepout_remove', { id: c.id });
    return t('boardlink.ch.part_move', { ref: c.ref, to: p2([c.to.x, c.to.y]), rot: fx(c.to.rot ?? 0), side: t('boardlink.side.' + (c.to.side || 'top')) });
  }

  // ---- the box for this board (MW.871): what was typed and picked, kept in the host's state
  const bx = st.bx || (st.bx = { gap: String(BOX_DEFAULTS.gap), postH: '', wall: String(BOX_DEFAULTS.wall), floor: String(BOX_DEFAULTS.floor), lid: BOX_DEFAULTS.lid, clearance: String(BOX_DEFAULTS.clearance), holes: null, open: [], sig: '' });
  const boxOpts = () => {
    const n = (v) => { const s = String(v ?? '').trim().replace(',', '.'); return s === '' ? NaN : Number(s); };
    return { gap: n(bx.gap), wall: n(bx.wall), floor: n(bx.floor), clearance: n(bx.clearance), lid: bx.lid, postH: String(bx.postH).trim() === '' ? null : n(bx.postH), holes: bx.holes, open: bx.open, screws: host.box.screws };
  };
  /** What the numbers typed give, in words, redrawn in place (typing and ticking never rebuild the panel). */
  function boxPreview(node) {
    const b = board(), P = planBox(b, boxOpts()), out = [], line = (text, warn = false, key = '') => out.push(el('p', { className: 'bl-note' + (warn ? ' bl-warn' : ''), 'data-bl-box': key }, text));
    if (!P.ok) line(t('boardlink.box.bad', { what: P.bad.map((k) => t('boardlink.box.bad.' + k)).join(', ') }), true, 'bad');
    else {
      line(t('boardlink.box.size', { l: fx(P.length, 2), w: fx(P.width, 2), h: fx(P.height, 2), post: fx(P.postH, 2) }), false, 'size');
      if (P.raised) line(t('boardlink.box.post_raised', { h: fx(P.tallestUnder, 2) }), true, 'raised');
      else if (bx.postH === '' && P.tallestUnder > 0) line(t('boardlink.box.post_cover', { h: fx(P.tallestUnder, 2), post: fx(P.postH, 2) }), false, 'cover');
      if (P.standIns.length) line(t('boardlink.box.standins', { refs: P.standIns.slice(0, 12).join(', ') }), false, 'standins');
      line(P.posts.length ? t('boardlink.box.posts', { n: P.posts.length, screw: P.screw, d: fx(P.postD, 2) }) : t('boardlink.box.no_posts'), !P.posts.length, 'posts');
      for (const s of P.skipped) if (s.why !== 'few') line(t('boardlink.box.skip.' + s.why, { id: holeName(b, s.id) }), true, 'skip');
      if (P.underHit.length) line(t('boardlink.box.under_hit', { refs: P.underHit.join(', ') }), true, 'underhit');
      for (const q of P.openings) line(t('boardlink.box.opening', { ref: q.ref, wall: t('boardlink.box.wall.' + q.wall), w: fx(q.along, 2), h: fx(q.high, 2) }), false, 'opening');
      for (const q of P.refused) line(t('boardlink.box.not_at_wall', { ref: q.ref, mm: fx(q.dist, 2) }), true, 'refused');
      if (P.intrudes.length) line(t('boardlink.box.intrudes', { refs: P.intrudes.join(', ') }), true, 'intrudes');
    }
    node.replaceChildren(...out);
    return P;
  }
  const holeName = (b, id) => { const h = postCandidates(b).find((q) => q.id === id); return h ? fx(h.x, 2) + ', ' + fx(h.y, 2) : id; };
  function boxSection(b) {
    const sig = JSON.stringify([postCandidates(b).map((h) => [h.id, h.x, h.y, h.d]), b.parts.map((p) => [p.ref, p.x, p.y, p.rot, p.side])]);
    if (bx.sig !== sig) { bx.sig = sig; bx.holes = null; bx.open = bx.open.filter((r) => b.part(r)); }
    const view = el('div', { 'data-bl-out': 'box', 'aria-live': 'polite' }), redraw = () => boxPreview(view);
    const num_ = (key, label) => el('label', { className: 'bl-field' }, el('span', {}, label), el('input', { className: 'form-control form-control-sm', 'data-bl': 'box-' + key, value: bx[key], inputmode: 'decimal', placeholder: key === 'postH' ? t('boardlink.box.auto') : null, oninput: (e) => { bx[key] = e.target.value; redraw(); } }));
    const tick = (attr, value, checked, text, onchange) => el('label', { className: 'bl-tick' }, el('input', { type: 'checkbox', className: 'form-check-input', [attr]: value, checked, onchange }), el('span', {}, text));
    const chosen = new Set(bx.holes === null ? cornerHoles(b) : bx.holes);
    const holes = postCandidates(b).slice(0, 80).map((h) => tick('data-bl-hole', h.id, chosen.has(h.id), t('boardlink.box.hole', { x: fx(h.x, 2), y: fx(h.y, 2), d: fx(h.d, 2) }), (e) => {
      const set = new Set(bx.holes === null ? cornerHoles(b) : bx.holes);
      if (e.target.checked) { if (set.size >= MAX_POSTS) { e.target.checked = false; say(t('boardlink.box.six', { n: MAX_POSTS }), true); return; } set.add(h.id); } else set.delete(h.id);
      bx.holes = [...set]; redraw();
    }));
    const parts = b.parts.slice(0, 200).map((p) => tick('data-bl-open', p.ref, bx.open.includes(p.ref), p.ref + ' ' + (p.part || p.value || p.footprint || ''), (e) => {
      bx.open = bx.open.filter((r) => r !== p.ref); if (e.target.checked) bx.open.push(p.ref); redraw();
    }));
    const lid = el('select', { className: 'form-select form-select-sm', 'data-bl': 'box-lid', onchange: (e) => { bx.lid = e.target.value; redraw(); } }, ['plug', 'flat'].map((v) => el('option', { value: v, selected: bx.lid === v }, t('boardlink.box.lid.' + v))));
    const make = async () => {
      const P = redraw(); if (!P.ok) { say(t('boardlink.box.bad', { what: P.bad.map((k) => t('boardlink.box.bad.' + k)).join(', ') }), true); return; }
      try { say(t('boardlink.working')); say(String(await host.box.make(actionCtx(), P))); } catch (err) { say(String(err && err.message ? err.message : err), true); }
    };
    const kids = [el('p', { className: 'bl-note' }, t('boardlink.box.help')),
      el('div', { className: 'bl-grid' }, num_('gap', t('boardlink.box.f.gap')), num_('postH', t('boardlink.box.f.posth')), num_('wall', t('boardlink.box.f.wall')), num_('floor', t('boardlink.box.f.floor')),
        el('label', { className: 'bl-field' }, el('span', {}, t('boardlink.box.f.lid')), lid), num_('clearance', t('boardlink.box.f.clearance'))),
      el('p', { className: 'bl-head' }, t('boardlink.box.holes')), holes.length ? el('div', { className: 'bl-ticks' }, holes) : el('p', { className: 'bl-note' }, t('boardlink.box.no_holes')),
      el('p', { className: 'bl-head' }, t('boardlink.box.parts')), parts.length ? el('div', { className: 'bl-ticks' }, parts) : el('p', { className: 'bl-note' }, t('boardlink.none.parts')),
      view, el('div', { className: 'bl-row' }, btn(t('boardlink.box.make'), 'box-seam', make, { 'data-bl-act': 'make-box' })),
      el('p', { className: 'bl-note' }, t('boardlink.box.note'))];
    boxPreview(view);
    return kids;
  }

  // ---- files in
  async function openText(name, text, mode = 'open', extra = {}) {
    let b = null, note = '';
    if (/\.json$/i.test(name)) {
      let j; try { j = JSON.parse(text); } catch { say(t('boardlink.err.json', { name }), true); return false; }
      if (j && j.format === 'cc-board-collab') { const r = readSession(j); if (!r.session) { say(words(r.problems), true); return false; } st.session = r.session; keep(); render(); say(t('boardlink.opened.session', { name, n: st.session.proposals.length })); return true; }
      const r = boardFromJson(j); if (!r.board) { say(words(r.problems) || t('boardlink.err.unknown', { name }), true); return false; } b = r.board;
    } else if (/\.emn$/i.test(name) || /\.(brd|bdf|idf)$/i.test(name)) {
      const r = readIdf(text, extra.emp || ''); if (!r.board) { say(words(r.problems), true); return false; } b = r.board;
      note = r.notes.map((n) => t('boardlink.idf.' + n.code, n.vars)).join(' ') + (extra.emp ? '' : ' ' + t('boardlink.idf.nolibfile'));
    } else if (/\.(idx|xml|idz)$/i.test(name)) {
      const r = readIdx(text, { board: board() }); if (!r.kind) { say(words(r.problems), true); return false; }
      if (r.kind === 'baseline') { if (!r.board) { say(words(r.problems), true); return false; } b = r.board; }
      else if (r.kind === 'changes') {
        if (!st.session) { say(t('boardlink.err.nobase'), true); return false; }
        const by = SIDES.includes(r.proposal.by) ? r.proposal.by : other(st.side), p = propose(st.session, by, r.changes, { note: r.proposal.note, at: stamp() });
        if (!p.ok) { say(words(p.problems) || t('boardlink.err.nochanges'), true); return false; }
        keep(); render(); say(t('boardlink.opened.changes', { name, id: p.proposal.id, n: r.changes.length })); return true;
      } else {
        const p = st.session && st.session.proposals.find((x) => x.id === r.proposal.id);
        if (!p) { say(t('boardlink.err.noproposal', { id: r.proposal.id }), true); return false; }
        const d = decide(st.session, p.id, r.accept, { by: SIDES.includes(r.by) ? r.by : other(p.by), comment: r.comment, at: stamp() });
        if (!d.ok) { say(words(d.problems), true); return false; }
        keep(); render(); say(t(r.accept ? 'boardlink.said.accepted' : 'boardlink.said.refused', { id: p.id })); return true;
      }
    } else { say(t('boardlink.err.unknown', { name }), true); return false; }
    if (mode === 'compare') {
      if (!st.session) { say(t('boardlink.err.nobase'), true); return false; }
      const ch = diffBoards(board(), b); if (!ch.length) { say(t('boardlink.compare.same', { name })); return true; }
      const p = propose(st.session, other(st.side), ch, { note: t('boardlink.compare.note', { name }), at: stamp() });
      if (!p.ok) { say(words(p.problems), true); return false; }
      keep(); render(); say(t('boardlink.compare.made', { id: p.proposal.id, n: ch.length })); return true;
    }
    setBoard(b, name); say(t('boardlink.opened.board', { name, parts: b.parts.length, holes: b.holes.length }) + (note.trim() ? ' ' + note.trim() : '')); return true;
  }
  async function openFiles(files, mode = 'open') {
    const list = [...files]; if (!list.length) return false;
    for (const f of list) if (f.size > 20 * 1024 * 1024) { say(t('boardlink.err.big', { name: f.name }), true); return false; }
    const emp = list.find((f) => /\.emp$/i.test(f.name)), main = list.find((f) => !/\.emp$/i.test(f.name));
    if (!main) { say(t('boardlink.err.emponly'), true); return false; }
    return openText(main.name, await main.text(), mode, { emp: emp ? await emp.text() : '' });
  }
  const example = () => { const b = exampleEnclosureBoard(); setBoard(b, t('boardlink.example')); say(t('boardlink.opened.example', { parts: b.parts.length, holes: b.holes.length })); return b; };

  // ---- proposals
  function doPropose(changes, note) {
    if (!st.session) { say(t('boardlink.err.noboard'), true); return null; }
    const r = propose(st.session, st.side, changes, { note, at: stamp() });
    if (!r.ok) { say(words(r.problems), true); return null; }
    keep(); render(); say(t('boardlink.said.proposed', { id: r.proposal.id })); return r.proposal;
  }
  function doDecide(id, accept, comment) {
    const r = decide(st.session, id, accept, { by: st.side, comment, at: stamp() });
    if (!r.ok) { say(words(r.problems), true); return false; }
    keep(); render(); say(t(accept ? 'boardlink.said.accepted' : 'boardlink.said.refused', { id })); return true;
  }
  function formChange() {
    const b = board(), n = (k) => { const v = parseFloat(String(form[k] ?? '').replace(',', '.')); return Number.isFinite(v) ? v : null; };
    const pts = () => String(form.points || '').split(/\n|;/).map((l) => l.trim()).filter(Boolean).map((l) => l.split(/[,\s]+/).map(Number)).filter((p) => p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1])).map((p) => [p[0], p[1]]);
    const k = form.kind;
    if (k === 'hole-move') { const h = b.holes.find((x) => x.id === form.hole); if (!h || n('x') === null || n('y') === null) return null; const d = n('drill'); return { kind: k, id: h.id, from: [h.x, h.y], to: [n('x'), n('y')], ...(d !== null && d > 0 && Math.abs(d - h.drill) > 1e-9 ? { drill: { from: h.drill, to: d } } : {}) }; }
    if (k === 'hole-add') { if (n('x') === null || n('y') === null || !(n('drill') > 0)) return null; return { kind: k, hole: { x: n('x'), y: n('y'), drill: n('drill'), plated: form.plated === 'yes' } }; }
    if (k === 'hole-remove') { const h = b.holes.find((x) => x.id === form.hole); return h ? { kind: k, id: h.id, hole: { ...h } } : null; }
    if (k === 'part-move') { const p = b.part(form.part); if (!p || n('x') === null || n('y') === null) return null; return { kind: k, ref: p.ref, from: { x: p.x, y: p.y, rot: p.rot, side: p.side }, to: { x: n('x'), y: n('y'), rot: n('rot') ?? p.rot, side: form.side === 'bottom' || form.side === 'top' ? form.side : p.side } }; }
    if (k === 'keepout-add') { const P = pts(); if (P.length < 3) return null; return { kind: k, keepout: { kind: ['place', 'route', 'via'].includes(form.kkind) ? form.kkind : 'place', side: ['top', 'bottom', 'both'].includes(form.kside) ? form.kside : 'both', height: Math.max(0, n('height') ?? 0), poly: P } }; }
    if (k === 'keepout-remove') { const q = (b.keepouts || []).find((x) => x.id === form.keepout); return q ? { kind: k, id: q.id, keepout: JSON.parse(JSON.stringify(q)) } : null; }
    const P = pts(); return P.length >= 3 ? { kind: 'outline', from: b.outline.map((p) => p.slice()), to: P } : null;
  }

  // ---- files out
  function files() {
    const b = board(); if (!b) return {};
    const idf = writeIdf(b, { date: stamp().slice(0, 19).replace(/-/g, '/').replace('T', '.'), owner: st.side === 'mechanical' ? 'MCAD' : 'ECAD' }), step = writeStepBoard(b, { date: stamp().slice(0, 19) });
    return { emn: [base() + '.emn', idf.emn], emp: [base() + '.emp', idf.emp], idx: [base() + '-baseline.idx', writeIdxBaseline(b, { date: stamp(), by: st.side })], step: [step.name, step.text], json: [base() + '.cc-board.json', JSON.stringify(boardToJson(b), null, 1)], session: [base() + '.board-session.json', JSON.stringify(st.session, null, 1)] };
  }
  const save = (k) => { const f = files()[k]; if (!f) { say(t('boardlink.err.noboard'), true); return; } host.download(f[0], f[1], k === 'idx' ? 'application/xml' : k === 'json' || k === 'session' ? 'application/json' : 'text/plain'); say(t('boardlink.saved', { name: f[0] })); };
  function saveProposal(p, what) {
    const b = board(), text = what === 'response' ? writeIdxResponse(p) : writeIdxChanges(p, b), name = base() + '-' + p.id + (what === 'response' ? '-response' : '-changes') + '.idx';
    host.download(name, text, 'application/xml'); say(t('boardlink.saved', { name }));
  }
  const actionCtx = () => ({ board: board(), session: st.session, setBoard, bodies: (axes) => boardBodies(board(), { axes }), sinkBodies });

  // ---- the page
  const tip = (node, text) => { node.setAttribute('data-bs-toggle', 'tooltip'); node.setAttribute('data-bs-title', text); return node; };
  const btn = (label, icon, onclick, attrs = {}) => el('button', { type: 'button', className: 'btn-line btn-xs-cc', onclick, ...attrs }, icon ? el('i', { className: 'bi bi-' + icon, 'aria-hidden': 'true' }) : null, label); // i18n-ignore: icon class name
  const fold = (id, open, ...kids) => el('details', { open, 'data-bl-sec': id }, el('summary', {}, t('boardlink.sec.' + id)), ...kids);
  const field = (key, label, input, wide = false) => el('label', { className: 'bl-field' + (wide ? ' bl-wide' : '') }, el('span', {}, label), input);
  const input = (key, attrs = {}) => el('input', { className: 'form-control form-control-sm', 'data-bl': key, value: form[key] ?? '', oninput: (e) => { form[key] = e.target.value; }, ...attrs });
  const select = (key, options, onchange) => { const s = el('select', { className: 'form-select form-select-sm', 'data-bl': key, onchange: (e) => { form[key] = e.target.value; if (onchange) onchange(); } }, options.map(([v, text]) => el('option', { value: v, selected: String(form[key]) === String(v) }, text))); if (!options.some(([v]) => String(v) === String(form[key])) && options.length) form[key] = options[0][0]; return s; };

  function render() {
    for (const x of tips) { try { x.dispose(); } catch { /* gone */ } } tips = [];
    const was = new Map([...root.querySelectorAll('details')].map((x) => [x.getAttribute('data-bl-sec'), x.open])), isOpen = (id, dflt) => (was.has(id) ? was.get(id) : dflt);
    const b = board(), kids = [];
    kids.push(el('p', { className: 'bl-note' }, t('boardlink.notice')));
    // board
    const file = (mode) => el('input', { type: 'file', hidden: true, multiple: true, accept: '.json,.emn,.emp,.idx,.xml,.idf,.brd,.bdf', 'data-bl-file': mode, onchange: async (e) => { await openFiles(e.target.files, mode); e.target.value = ''; } });
    const fo = file('open'), fc = file('compare');
    const sec1 = [el('div', { className: 'bl-row' }, fo, fc, tip(btn(t('boardlink.open'), 'folder2-open', () => fo.click(), { 'data-bl-act': 'open' }), t('boardlink.open.tip')), btn(t('boardlink.example.btn'), 'motherboard', () => example(), { 'data-bl-act': 'example' }), b ? tip(btn(t('boardlink.compare'), 'arrow-left-right', () => fc.click(), { 'data-bl-act': 'compare' }), t('boardlink.compare.tip')) : null)];
    if (b) {
      const e = b.extent(), bodies = boardBodies(b);
      sec1.push(el('p', { 'data-bl-summary': '' }, t('boardlink.summary', { name: b.name, w: fx(e[2] - e[0], 2), h: fx(e[3] - e[1], 2), t: fx(b.thickness, 2), parts: b.parts.length, holes: b.holes.length, keepouts: (b.keepouts || []).length, cutouts: (b.cutouts || []).length, rev: st.session.revision })));
      sec1.push(picture(b, st.session.proposals.filter((p) => p.status === 'open').flatMap((p) => p.changes)));
      for (const n of bodies.notes) sec1.push(el('p', { className: 'bl-note' }, t('boardlink.note.' + n.code, n.vars)));
      const acts = (host.actions || []).map((a) => btn(a.label, a.icon, async () => { try { say(t('boardlink.working')); say(String((await a.run(actionCtx())) || '')); } catch (err) { say(String(err && err.message ? err.message : err), true); } }, { 'data-bl-act': a.id }));
      if (acts.length) sec1.push(el('div', { className: 'bl-row' }, acts));
      for (const n of host.notes || []) sec1.push(el('p', { className: 'bl-note' }, n));
    } else {
      sec1.push(el('p', { className: 'bl-note' }, t('boardlink.empty')));
      const pre = (host.actions || []).filter((a) => a.noBoard).map((a) => btn(a.label, a.icon, async () => { try { say(String((await a.run(actionCtx())) || '')); } catch (err) { say(String(err && err.message ? err.message : err), true); } }, { 'data-bl-act': a.id }));
      if (pre.length) sec1.push(el('div', { className: 'bl-row' }, pre));
    }
    kids.push(fold('board', isOpen('board', true), sec1));
    kids.push(el('p', { role: 'status', className: 'bl-note', 'aria-live': 'polite' }, status));
    if (b) {
      if (host.box) kids.push(fold('box', isOpen('box', false), boxSection(b)));
      // propose
      const g = [];
      g.push(field('side', t('boardlink.f.side'), el('select', { className: 'form-select form-select-sm', 'data-bl': 'myside', onchange: (e) => { st.side = e.target.value; keep(); render(); } }, SIDES.map((s) => el('option', { value: s, selected: st.side === s }, t('boardlink.by.' + s))))));
      g.push(field('kind', t('boardlink.f.kind'), select('kind', KINDS.map((k) => [k, t('boardlink.kind.' + k)]), render)));
      const k = form.kind, holes = b.holes.map((h) => [h.id, h.id + ' (' + fx(h.x, 2) + ', ' + fx(h.y, 2) + ')']);
      const preset = (v) => { for (const [key, val] of Object.entries(v)) form[key] = val; };
      if (k === 'hole-move' || k === 'hole-remove') { if (!holes.length) g.push(el('p', { className: 'bl-note bl-wide' }, t('boardlink.none.holes'))); else { g.push(field('hole', t('boardlink.f.hole'), select('hole', holes, () => { const h = b.holes.find((x) => x.id === form.hole); if (h) preset({ x: fx(h.x), y: fx(h.y), drill: fx(h.drill) }); render(); }))); if (form._for !== 'h' + form.hole) { const h = b.holes.find((x) => x.id === form.hole); if (h) preset({ x: fx(h.x), y: fx(h.y), drill: fx(h.drill), _for: 'h' + form.hole }); } } }
      if (k === 'part-move') { const parts = b.parts.map((p) => [p.ref, p.ref]); if (!parts.length) g.push(el('p', { className: 'bl-note bl-wide' }, t('boardlink.none.parts'))); else { g.push(field('part', t('boardlink.f.part'), select('part', parts, () => { form._for = ''; render(); }))); if (form._for !== 'p' + form.part) { const p = b.part(form.part); if (p) preset({ x: fx(p.x), y: fx(p.y), rot: fx(p.rot), side: p.side, _for: 'p' + form.part }); } } }
      if (k === 'hole-move' || k === 'hole-add' || k === 'part-move') { g.push(field('x', t('boardlink.f.x'), input('x', { inputmode: 'decimal' }))); g.push(field('y', t('boardlink.f.y'), input('y', { inputmode: 'decimal' }))); }
      if (k === 'hole-move' || k === 'hole-add') g.push(field('drill', t('boardlink.f.drill'), input('drill', { inputmode: 'decimal' })));
      if (k === 'hole-add') g.push(field('plated', t('boardlink.f.plated'), select('plated', [['no', t('boardlink.no')], ['yes', t('boardlink.yes')]])));
      if (k === 'part-move') { g.push(field('rot', t('boardlink.f.rot'), input('rot', { inputmode: 'decimal' }))); g.push(field('pside', t('boardlink.f.pside'), select('side', [['top', t('boardlink.side.top')], ['bottom', t('boardlink.side.bottom')]]))); }
      if (k === 'keepout-add') { g.push(field('kkind', t('boardlink.f.kkind'), select('kkind', ['place', 'route', 'via'].map((x) => [x, t('boardlink.keepout.' + x)])))); g.push(field('kside', t('boardlink.f.kside'), select('kside', ['both', 'top', 'bottom'].map((x) => [x, t('boardlink.side.' + x)])))); g.push(field('height', t('boardlink.f.height'), input('height', { inputmode: 'decimal' }))); }
      if (k === 'keepout-remove') { const ks = (b.keepouts || []).map((q) => [q.id, q.id + ' (' + t('boardlink.keepout.' + q.kind) + ')']); g.push(ks.length ? field('keepout', t('boardlink.f.keepout'), select('keepout', ks)) : el('p', { className: 'bl-note bl-wide' }, t('boardlink.none.keepouts'))); }
      if (k === 'keepout-add' || k === 'outline') { if (k === 'outline' && form._for !== 'outline') preset({ points: b.outline.map((p) => fx(p[0]) + ', ' + fx(p[1])).join('\n'), _for: 'outline' }); if (k === 'keepout-add' && form._for !== 'kadd') preset({ points: '', _for: 'kadd' }); g.push(field('points', t('boardlink.f.points'), el('textarea', { className: 'form-control form-control-sm', rows: 5, 'data-bl': 'points', oninput: (e) => { form.points = e.target.value; } }, form.points || ''), true)); }
      g.push(field('note', t('boardlink.f.note'), input('note', { maxlength: 300 }), true));
      kids.push(fold('propose', isOpen('propose', false), el('p', { className: 'bl-note' }, t('boardlink.propose.help')), el('div', { className: 'bl-grid' }, g),
        el('div', { className: 'bl-row' }, btn(t('boardlink.propose.btn'), 'send', () => { const c = formChange(); if (!c) { say(t('boardlink.err.form'), true); return; } if (doPropose([c], form.note)) { form.note = ''; form._for = ''; } }, { 'data-bl-act': 'propose' }))));
      // proposals
      const stale = new Map(staleProposals(st.session).map((x) => [x.id, x.problems]));
      const cards = st.session.proposals.slice().reverse().map((p) => {
        const badge = el('span', { className: 'badge ' + (p.status === 'open' ? 'text-bg-primary' : p.status === 'accepted' ? 'text-bg-success' : 'text-bg-secondary'), 'data-bl-status': p.id }, t('boardlink.status.' + p.status));
        const body = [el('h6', {}, el('span', {}, t('boardlink.proposal.head', { id: p.id, by: t('boardlink.by.' + p.by) })), badge), p.note ? el('p', {}, p.note) : null, el('ul', {}, p.changes.map((c) => el('li', {}, describe(c))))];
        if (p.status === 'open') {
          if (stale.has(p.id)) body.push(el('p', { className: 'bl-note bl-warn' }, t('boardlink.stale') + ' ' + words(stale.get(p.id))));
          const c = el('input', { className: 'form-control form-control-sm', placeholder: t('boardlink.f.comment'), 'data-bl-comment': p.id, 'aria-label': t('boardlink.f.comment'), maxlength: 300 });
          if (p.by === st.side) body.push(el('p', { className: 'bl-note' }, t('boardlink.own')));
          body.push(c, el('div', { className: 'bl-row' }, btn(t('boardlink.accept'), 'check-lg', () => doDecide(p.id, true, c.value), { 'data-bl-accept': p.id, disabled: p.by === st.side }), btn(t('boardlink.refuse'), 'x-lg', () => doDecide(p.id, false, c.value), { 'data-bl-refuse': p.id }), tip(btn(t('boardlink.save.changes'), 'download', () => saveProposal(p, 'changes'), { 'data-bl-savechg': p.id }), t('boardlink.save.changes.tip'))), el('p', { className: 'bl-note', 'data-bl-idx-unverified': '1' }, t('boardlink.idx.unverified')));
        } else {
          body.push(el('p', { className: 'bl-note' }, t('boardlink.decided', { by: t('boardlink.by.' + (p.decidedBy || other(p.by))), when: p.decidedAt.slice(0, 16).replace('T', ' ') + ' UTC' }) + (p.comment ? ' ' + t('boardlink.decided.comment', { text: p.comment }) : '')));
          body.push(el('div', { className: 'bl-row' }, btn(t('boardlink.save.response'), 'download', () => saveProposal(p, 'response'), { 'data-bl-saveresp': p.id })), el('p', { className: 'bl-note', 'data-bl-idx-unverified': '1' }, t('boardlink.idx.unverified')));
        }
        return el('div', { className: 'bl-card', 'data-bl-proposal': p.id }, body);
      });
      kids.push(fold('proposals', isOpen('proposals', true), cards.length ? cards : el('p', { className: 'bl-note' }, t('boardlink.none.proposals'))));
      // history
      kids.push(fold('history', isOpen('history', false), el('table', { className: 'bl-table', 'data-bl-history': '' }, el('thead', {}, el('tr', {}, ['when', 'who', 'what', 'text'].map((h) => el('th', {}, t('boardlink.h.' + h))))),
        el('tbody', {}, st.session.history.map((h) => el('tr', {}, el('td', {}, h.at.slice(0, 16).replace('T', ' ')), el('td', {}, t('boardlink.by.' + h.by)), el('td', {}, t('boardlink.action.' + h.action) + (h.proposal ? ' ' + h.proposal : '')), el('td', {}, h.text || '')))))));

      // heat and heat sink
      const tp = (key, label, attrs = {}) => field(key, label, input(key, { inputmode: 'decimal', ...attrs }));
      const tin = (key, attrs = {}) => el('input', { className: 'form-control form-control-sm', 'data-bl': 'th-' + key, value: th[key] ?? '', inputmode: 'decimal', oninput: (e) => { th[key] = e.target.value; }, ...attrs });
      const tf = (key, label) => el('label', { className: 'bl-field' }, el('span', {}, label), tin(key));
      const partSel = el('select', { className: 'form-select form-select-sm', 'data-bl': 'th-ref', onchange: (e) => { th.ref = e.target.value; const q = th.powers[th.ref]; if (q) { th.power = String(q.power); th.jc = String(q.jc); } } }, [el('option', { value: '' }, '–'), ...b.parts.map((p) => el('option', { value: p.ref, selected: th.ref === p.ref }, p.ref))]);
      const tkids = [el('p', { className: 'bl-note' }, t('boardlink.th.help')), el('div', { className: 'bl-grid' },
        el('label', { className: 'bl-field' }, el('span', {}, t('boardlink.th.f.part')), partSel), tf('power', t('boardlink.th.f.power')), tf('jc', t('boardlink.th.f.jc')), tf('cb', t('boardlink.th.f.cb')), tf('tjmax', t('boardlink.th.f.tjmax')), tf('ta', t('boardlink.th.f.ta')), tf('thetacs', t('boardlink.th.f.thetacs')),
        tf('flow', t('boardlink.th.f.flow')), el('label', { className: 'bl-field' }, el('span', {}, t('boardlink.th.f.material')), el('select', { className: 'form-select form-select-sm', 'data-bl': 'th-material', onchange: (e) => { th.material = e.target.value; } }, Object.keys(MATERIALS).map((m) => el('option', { value: m, selected: th.material === m }, t('boardlink.th.mat.' + m))))),
        tf('margin', t('boardlink.th.f.margin')), tf('maxh', t('boardlink.th.f.maxh'))),
        el('div', { className: 'bl-row' }, btn(t('boardlink.th.size'), 'thermometer-half', sizeSink, { 'data-bl-act': 'size-sink' }), btn(t('boardlink.th.setpower'), 'plus-lg', () => { const q = b.part(th.ref); const pw = num(th.power); if (!q || !(pw > 0)) { say(t('boardlink.th.badinput'), true); return; } th.powers[q.ref] = { power: pw, jc: num(th.jc) ?? 1, cb: num(th.cb) ?? 20, ca: th.sinks[q.ref] ? th.sinks[q.ref].thetaCS + th.sinks[q.ref].theta : 0 }; render(); say(t('boardlink.th.powerset', { ref: q.ref })); }, { 'data-bl-act': 'set-power' }))];
      const d = th.design;
      if (d) {
        const r = d.res;
        tkids.push(el('p', { 'data-bl-out': 'sink', className: r.meets ? '' : 'bl-warn' }, r.options.length ? t('boardlink.th.req', { req: fx(r.required, 2), room: fx(d.room, 1), w: fx(d.size[0], 1), l: fx(d.size[1], 1) }) : t('boardlink.th.noroom')));
        if (r.problems.some((q) => q.code === 'sink.noroom')) tkids.push(el('p', { className: 'bl-warn' }, t('boardlink.th.cannot')));
        if (r.pick) {
          const rows = [r.pick, ...(r.best && r.best !== r.pick ? [r.best] : [])];
          tkids.push(el('table', { className: 'bl-table', 'data-bl-out': 'sink-table' }, el('thead', {}, el('tr', {}, ['which', 'n', 'h', 'theta', 'tj', 'ok'].map((k) => el('th', {}, t('boardlink.th.col.' + k))))),
            el('tbody', {}, rows.map((o, i) => el('tr', {}, el('td', {}, t(i === 0 ? (r.meets ? 'boardlink.th.pick' : 'boardlink.th.best') : 'boardlink.th.lowest')), el('td', {}, o.n), el('td', {}, fx(o.H, 1)), el('td', {}, fx(o.theta, 2)), el('td', {}, fx(o.tJ, 1)), el('td', {}, o.meets ? t('boardlink.yes') : t('boardlink.no')))))));
          tkids.push(el('div', { className: 'bl-row' }, btn(t('boardlink.th.use'), 'check-lg', useSink, { 'data-bl-act': 'use-sink' })));
        }
      }
      const pw = Object.entries(th.powers);
      if (pw.length) tkids.push(el('table', { className: 'bl-table', 'data-bl-out': 'powers' }, el('thead', {}, el('tr', {}, ['ref', 'power', 'jc', 'cb', 'ca', ''].map((k) => el('th', {}, k ? t('boardlink.th.col.' + k) : '')))),
        el('tbody', {}, pw.map(([ref, q]) => el('tr', {}, el('td', {}, ref + (th.sinks[ref] ? ' + ' + t('boardlink.th.sink') : '')), el('td', {}, fx(q.power, 2)), el('td', {}, fx(q.jc, 2)), el('td', {}, fx(q.cb, 2)), el('td', {}, fx(q.ca, 2)),
          el('td', {}, tip(el('button', { type: 'button', className: 'btn-close btn-close-sm', 'aria-label': t('boardlink.th.remove'), onclick: () => { delete th.powers[ref]; delete th.sinks[ref]; render(); } }), t('boardlink.th.remove'))))))));
      tkids.push(el('div', { className: 'bl-row' }, btn(t('boardlink.th.handoff'), 'send', handoff, { 'data-bl-act': 'handoff' }), btn(t('boardlink.th.savehand'), 'download', () => { const r = thermalHandoff(b, th.powers, { ambient: num(th.ta) ?? 25 }); host.download(base() + '-thermal-handoff.json', JSON.stringify({ format: 'cc-thermal-handoff', version: 1, tool: r.tool, values: r.values }, null, 1), 'application/json'); say(t('boardlink.saved', { name: base() + '-thermal-handoff.json' })); }, { 'data-bl-act': 'save-handoff' })));
      if (th.handoff && th.handoff.rows.length) tkids.push(el('p', { className: 'bl-note', 'data-bl-out': 'handoff' }, t('boardlink.th.handoffsum', { n: th.handoff.rows.length, w: fx(th.handoff.values.w, 1), h: fx(th.handoff.values.h, 1) })));
      tkids.push(el('p', { className: 'bl-note' }, t('boardlink.th.note')));
      kids.push(fold('thermal', isOpen('thermal', false), tkids));
      // clearance
      const ef = (key, label, attrs = {}) => el('label', { className: 'bl-field' }, el('span', {}, label), el('input', { className: 'form-control form-control-sm', 'data-bl': 'en-' + key, value: en[key] ?? '', inputmode: 'decimal', oninput: (e) => { en[key] = e.target.value; }, ...attrs }));
      const ckids = [el('p', { className: 'bl-note' }, t('boardlink.clr.help')), el('div', { className: 'bl-grid' }, ef('margin', t('boardlink.clr.f.margin')), ef('roof', t('boardlink.clr.f.roof')), ef('floor', t('boardlink.clr.f.floor')), ef('lidClear', t('boardlink.clr.f.lidclear')), ef('floorClear', t('boardlink.clr.f.floorclear')), ef('wallClear', t('boardlink.clr.f.wallclear')),
        el('label', { className: 'bl-field bl-wide' }, el('span', {}, t('boardlink.clr.f.bosses')), el('textarea', { className: 'form-control form-control-sm', rows: 3, 'data-bl': 'en-bosses', oninput: (e) => { en.bosses = e.target.value; } }, en.bosses || ''))),
        el('p', { className: 'bl-note' }, t('boardlink.clr.bosses.help')), el('div', { className: 'bl-row' }, btn(t('boardlink.clr.run'), 'rulers', runClearance, { 'data-bl-act': 'clearance' }))];
      const R = en.result;
      if (R) {
        const bad = R.problems.filter((q) => q.severity !== 'info');
        ckids.push(el('p', { 'data-bl-out': 'clearance', className: bad.length ? 'bl-warn' : '' }, bad.length ? t('boardlink.clr.found', { n: bad.length }) : t('boardlink.clr.clean')));
        if (R.tightest) ckids.push(el('p', { className: 'bl-note', 'data-bl-out': 'tightest' }, t('boardlink.clr.tightest', { ref: R.tightest.ref, kind: t('boardlink.clr.kind.' + R.tightest.kind), mm: fx(R.tightest.margin, 2) })));
        ckids.push(el('table', { className: 'bl-table', 'data-bl-out': 'clr-table' }, el('thead', {}, el('tr', {}, ['ref', 'side', 'h', 'top', 'lid', 'floor', 'wall'].map((k) => el('th', {}, t('boardlink.clr.col.' + k))))),
          el('tbody', {}, R.table.slice().sort((x, y) => Math.min(x.lid ?? 1e9, x.floor ?? 1e9, x.wall ?? 1e9) - Math.min(y.lid ?? 1e9, y.floor ?? 1e9, y.wall ?? 1e9)).slice(0, 40).map((r) => el('tr', {}, el('td', {}, r.ref), el('td', {}, t('boardlink.side.' + r.side)), el('td', {}, fx(r.h, 2) + (r.placeholder ? '*' : '')), el('td', {}, fx(r.top, 2)), el('td', {}, r.lid === null ? '–' : fx(r.lid, 2)), el('td', {}, r.floor === null ? '–' : fx(r.floor, 2)), el('td', {}, r.opening ? t('boardlink.clr.opening') : fx(r.wall, 2)))))));
        if (R.problems.length) ckids.push(el('ul', { className: 'bl-note' }, R.problems.slice(0, 20).map((q) => el('li', { className: q.severity === 'error' ? 'bl-warn' : '' }, q.message))));
      }
      ckids.push(el('p', { className: 'bl-note' }, t('boardlink.clr.note')));
      kids.push(fold('clearance', isOpen('clearance', false), ckids));
      // files
      kids.push(fold('files', isOpen('files', false), el('p', { className: 'bl-note' }, t('boardlink.files.help')),
        el('div', { className: 'bl-row' }, [['emn', 'file-earmark-text'], ['emp', 'file-earmark-text'], ['idx', 'file-earmark-code'], ['step', 'box'], ['json', 'file-earmark'], ['session', 'clock-history']].map(([k2, icon]) => btn(t('boardlink.file.' + k2), icon, () => save(k2), { 'data-bl-save': k2 }))),
        el('p', { className: 'bl-note', 'data-bl-idx-unverified': '1' }, t('boardlink.idx.unverified')), el('p', { className: 'bl-note' }, t('boardlink.files.limits'))));
    }
    root.replaceChildren(...kids);
    try { const B = globalThis.bootstrap; if (B && B.Tooltip) for (const n of root.querySelectorAll('[data-bs-toggle="tooltip"]')) tips.push(new B.Tooltip(n)); } catch { /* no tooltips on this page */ }
  }
  render();
  return {
    session: () => st.session, board, openText, openFiles, example, files, refresh: render,
    propose: (changes, note = '') => doPropose(changes, note), decide: (id, accept, comment = '') => doDecide(id, accept, comment),
    setSide: (s) => { if (SIDES.includes(s)) { st.side = s; keep(); render(); } return st.side; }, setBoard,
    thermal: () => th, enclosure: () => en, sizeSink, useSink, handoff, runClearance, sinkBodies,
    unmount() { for (const x of tips) { try { x.dispose(); } catch { /* gone */ } } tips = []; root.replaceChildren(); },
  };
}
