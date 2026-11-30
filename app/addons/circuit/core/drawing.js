/* SPDX-License-Identifier: Apache-2.0 */
/**
 * drawing.js — the circuit on the main drawing: commands and the live keeper (0.12 CL.8). The data path is DOM-free and tested in Node:
 * drawblocks.js (blocks), fromdrawing.js (drawing → sheet), todrawing.js (sheet → drawing), drawkeep.js (junction dots, switch state).
 * This file only wires them to CadCraft's add-on API, the way Electrical's main.js does:
 *   CRPART       place one part by type (ONE per call; the Keep placing option makes the prompt come back for more)
 *   CRWIRE       draw a wire (line or polyline on CR-WIRE)
 *   CRTODRAWING  put the add-on's current sheet on the drawing at a point
 *   CRRUN        read the circuit from the drawing and run its operating point, printing the node voltages
 * Move, rotate, delete, copy and undo are the drawing's own commands; the circuit is read from the drawing every time it is needed.
 */
import { PARTS, GROUPS, GRID, partTypes } from './parts.js';
import { scanDrawing, readSheet, segDist2 } from './fromdrawing.js';
import { sheetToContent, placeContent, nextTagOn, partInsert } from './todrawing.js';
import { relevant, keepUp } from './drawkeep.js';
import { runOp } from './sim.js';
import { placeSheet, holdsCircuit } from './filesdrawing.js';
import { LAYER_WIRE, LAYER_NET, LAYER_COLORS, insertM, applyM, netNameBlock } from './drawblocks.js';
import * as S from './sheet.js';

const snap = (p) => ({ x: Math.round(p.x / GRID) * GRID, y: Math.round(p.y / GRID) * GRID });
const fmtV = (v) => (Number.isFinite(v) ? String(Number(v.toPrecision(12))) : String(v));

/** Entities that outline a block at a point for the rubber band: lines, polylines, circles and arcs (a hatch is left out). */
export function previewOf(blk, p, turns) {
  const rot = turns ? (4 - turns) * Math.PI / 2 : 0, m = insertM({ x: p.x, y: p.y, sx: 1, sy: 1, rot }, blk), out = [];
  for (const e of blk.entities) {
    if (e.type === 'line') { const a = applyM(m, e.x1, e.y1), b = applyM(m, e.x2, e.y2); out.push({ type: 'line', x1: a.x, y1: a.y, x2: b.x, y2: b.y }); }
    else if (e.type === 'poly') out.push({ type: 'poly', closed: e.closed, pts: e.pts.map((q) => ({ ...applyM(m, q.x, q.y), b: 0 })) });
    else if (e.type === 'circle') { const c = applyM(m, e.cx, e.cy); out.push({ type: 'circle', cx: c.x, cy: c.y, r: e.r }); }
    else if (e.type === 'arc') { const c = applyM(m, e.cx, e.cy); out.push({ type: 'arc', cx: c.x, cy: c.y, r: e.r, a0: e.a0 + rot, a1: e.a1 + rot }); }
  }
  return out;
}

export function mountDrawing(api, { t, getSheet }) {
  const opt = (k, l) => api.commands.option(k, l);
  const yes = (r) => (r?.option ?? r);
  const cmd = (name, fn, helpKey) => api.commands.add(name, [], fn, { help: () => t(helpKey) });
  const last = { type: 'R' };
  // 0.12 CL.10: the Parts palette starts CRPART with the type already chosen. `req` is what the running CRPART reads: click = one part, double-click = keep placing.
  // `now` is the type being placed while the command waits for a point; listeners (the palette buttons) hear every change.
  const req = { type: null, many: false, now: null };
  const heard = new Set();
  const tell = () => { for (const fn of [...heard]) { try { fn({ type: req.now, many: req.now ? req.many : false }); } catch { /* a listener's mistake never stops placing */ } } };
  const parts = {
    /** Start placing `type` (or, when it is the type already waiting, only turn Keep placing on). → true when a command was started */
    start(type, { many = false } = {}) {
      type = String(type || '').toUpperCase();
      if (!PARTS[type]) return false;
      if (req.now === type) { if (many && !req.many) { req.many = true; tell(); } return false; }
      req.type = type; req.many = !!many;
      api.commands.run('CRPART');
      return true;
    },
    placing: () => (req.now ? { type: req.now, many: req.many } : null),
    onChange(fn) { heard.add(fn); return () => heard.delete(fn); },
  };

  // the keeper: junction dots and the switch picture, inside the same undo step as the edit that needed them (removed with the add-on)
  api.drawing.afterChange((doc, ops) => { if (relevant(doc, ops)) keepUp(doc, ops); });

  // ---- CRPART
  cmd('CRPART', async (c) => {
    const doc = c.doc, types = partTypes();
    let type, picked = null;
    if (req.type) { picked = req.type; req.type = null; type = picked; }   // started from the palette: the type is already chosen
    else {
      const r = await c.keyword(t('circuit.draw.ask.part', { list: GROUPS.map((g) => types.filter((k) => PARTS[k].group === g).join(' ')).filter(Boolean).join(' | ') }),
        { options: types.map((k) => ({ key: k, label: k, hidden: true })), default: last.type });
      type = String(yes(r) ?? '').toUpperCase();
      if (!PARTS[type]) { c.print(t('circuit.draw.unknown', { type: String(yes(r) ?? '').slice(0, 20) })); return; }
      req.many = false;
    }
    last.type = type;
    let turns = 0;
    req.now = type; tell();
    try {
    for (;;) {
      const blk = partInsert(type, { x: 0, y: 0, turns }).block;
      c.preview((cur) => previewOf(blk, snap(cur), turns));
      const p = await c.point(t('circuit.draw.ask.place', { what: t('part.' + type) }), { none: true, options: [opt('R', t('circuit.draw.opt.rotate')), opt('M', t('circuit.draw.opt.many'))] });
      c.preview(null);
      if (p?.option === 'R') { turns = (turns + 1) % 4; continue; }
      if (p?.option === 'M') { req.many = !req.many; tell(); continue; }
      if (!p || p.option) break;
      const at = snap(p), sc = scanDrawing({ map: doc.space, blocks: doc.blocks }), tag = nextTagOn(sc, type);
      const ins = partInsert(type, { x: at.x, y: at.y, turns, tag });
      doc.change('CRPART', () => {
        for (const [name, color] of Object.entries(LAYER_COLORS)) if (!doc.layers.has(name)) doc.addLayer({ name, color });
        if (!doc.blocks.has(ins.block.name)) doc.defineBlock(ins.block);
        doc.add(ins.entity, doc.space);
      });
      c.print(tag ? t('circuit.draw.done.part', { what: t('part.' + type), tag }) : t('circuit.draw.done.partnotag', { what: t('part.' + type) }));
      if (!req.many) break;
    }
    } finally { c.preview(null); req.now = null; req.many = false; tell(); }
  }, 'circuit.draw.cmd.part.help');

  // ---- CRWIRE
  const touch = (doc, p) => {   // a click on a pin or a wire ends the wire there
    const sc = scanDrawing({ map: doc.space, blocks: doc.blocks }), t2 = 1;
    for (const part of sc.parts) for (const pin of part.pins) if ((pin.x - p.x) ** 2 + (pin.y - p.y) ** 2 <= t2) return true;
    for (const w of sc.wires) for (let i = 0; i + 1 < w.pts.length; i++) if (segDist2(p, w.pts[i], w.pts[i + 1]).d2 <= t2) return true;
    return false;
  };
  const corner = (a, b) => (a.x !== b.x && a.y !== b.y ? [{ x: b.x, y: a.y }] : []);
  cmd('CRWIRE', async (c) => {
    const doc = c.doc;
    let first = await c.point(t('circuit.draw.ask.wire.start'));
    if (!first || first.option) return;
    first = snap(first);
    const pts = [first];
    for (;;) {
      const prev = pts[pts.length - 1];
      c.preview((cur) => [{ type: 'poly', layer: LAYER_WIRE, closed: false, pts: [...pts, ...corner(prev, snap(cur)), snap(cur)].map((q) => ({ x: q.x, y: q.y, b: 0 })) }]);
      const r = await c.point(t('circuit.draw.ask.wire.next'), { base: prev, none: true, options: pts.length > 1 ? [opt('U', t('circuit.draw.opt.undo'))] : [] });
      c.preview(null);
      if (r?.option === 'U') { pts.pop(); continue; }
      if (!r || r.option) break;
      const q = snap(r);
      if (q.x === prev.x && q.y === prev.y) continue;
      pts.push(...corner(prev, q), q);
      if (touch(doc, q)) break;
    }
    if (pts.length < 2) return;
    doc.change('CRWIRE', () => {
      for (const [name, color] of Object.entries(LAYER_COLORS)) if (!doc.layers.has(name)) doc.addLayer({ name, color });
      doc.add(pts.length === 2 ? { type: 'line', layer: LAYER_WIRE, color: null, x1: pts[0].x, y1: pts[0].y, x2: pts[1].x, y2: pts[1].y }
        : { type: 'poly', layer: LAYER_WIRE, color: null, closed: false, pts: pts.map((q) => ({ x: q.x, y: q.y, b: 0 })) }, doc.space);
    });
    c.print(t('circuit.draw.done.wire'));
  }, 'circuit.draw.cmd.wire.help');

  // ---- CRNAME (0.12 CL.10): a net name on a wire or a pin
  cmd('CRNAME', async (c) => {
    const doc = c.doc;
    const p = await c.point(t('circuit.pal.name.ask.at'));
    if (!p || p.option) return;
    const at = snap(p);
    if (!touch(doc, at)) { c.print(t('circuit.pal.name.nowire')); return; }
    const name = String((await c.string(t('circuit.pal.name.ask.name'))) ?? '').replace(/[^\w$.+-]/g, '').slice(0, 24);
    if (!name) { c.print(t('circuit.draw.emptyname')); return; }
    const blk = netNameBlock();
    doc.change('CRNAME', () => {
      for (const [ln, color] of Object.entries(LAYER_COLORS)) if (!doc.layers.has(ln)) doc.addLayer({ name: ln, color });
      if (!doc.blocks.has(blk.name)) doc.defineBlock(blk);
      doc.add({ type: 'insert', block: blk.name, x: at.x, y: at.y, sx: 1, sy: 1, rot: 0, layer: LAYER_NET, color: null, attrs: { NET: name } }, doc.space);
    });
    c.print(t('circuit.pal.name.done', { name }));
  }, 'circuit.pal.name.help');

  // ---- CRTODRAWING: the same as CRKEPT, one placing rule: a drawing that already holds a circuit is told so, and a second goes only where pointed, clear of the first
  cmd('CRTODRAWING', async (c) => {
    const sheet = getSheet();
    if (!sheet || !sheet.symbols.length) { c.print(t('circuit.draw.nosheet')); return; }
    const held = holdsCircuit(c.doc);
    if (held.holds) c.print(t('circuit.dfiles.holds', { parts: held.parts }));
    const p = await c.point(t('circuit.draw.ask.at'));
    if (!p || p.option) return;
    const r = placeSheet(c.doc, sheet, snap(p));
    for (const m of r.messages) c.print(t(m.key, m.vars || {}));
    if (r.ok) c.print(t('circuit.draw.done.todrawing', r.info));
  }, 'circuit.draw.cmd.todrawing.help');

  // ---- CRRUN
  cmd('CRRUN', async (c) => {
    const res = run(c.doc);
    if (res.empty) { c.print(t('circuit.draw.run.empty')); return; }
    for (const pr of res.problems) c.print(t(pr.key, pr.vars || {}));
    if (!res.ok) return;
    c.print(t('circuit.draw.run.head', { parts: res.read.info.parts, nets: res.op.nets.length }));
    for (const n of res.op.nets) c.print(t('circuit.draw.run.net', { name: n.name, v: fmtV(n.v) }));
    for (const m of res.op.meters) c.print(t('circuit.draw.run.meter', { tag: m.tag, v: fmtV(m.v), node: m.node }));
  }, 'circuit.draw.cmd.run.help');

  /** Read the drawing's circuit and run its operating point. → { empty } | { ok, op, read, problems } */
  function run(doc) {
    const read = readSheet({ map: doc.space, blocks: doc.blocks }, { name: '' });
    if (!read.sheet.symbols.length) return { empty: true, read, problems: read.problems };
    const op = runOp(read.sheet);
    return { ok: op.ok, op, read, problems: [...read.problems, ...(op.ok ? [] : op.problems)] };
  }

  api.onDeactivate(() => { delete globalThis.ccCircuitDrawing; });
  globalThis.ccCircuitDrawing = { parts, run, read: (doc = api.doc) => readSheet({ map: doc.space, blocks: doc.blocks }), toDrawing: (sheet, at, doc = api.doc) => { const content = sheetToContent(sheet, at); placeContent(doc, content, { map: doc.space }); return content; } };
}
