/* SPDX-License-Identifier: Apache-2.0 */
/**
 * commands.js: the commands of the Fluid power add-on on the MAIN drawing (FX.760), registered through CadCraft's add-on API:
 *   FPPART     place one part by type (ONE per call; the palette's double-click, or the M option, keeps placing)
 *   FPLINE     draw a working line (orthogonal, snaps to ports; ends on a port or another line)      FPPILOT the same on the dashed pilot and drain layer
 *   FPNAME     a net name tag on a line or a port
 *   FPEXAMPLE  place one of the three example circuits       FPNEW  remove the circuit from the drawing
 *   FPCHECK    check the circuit (Problems)                 FPRUN  run it                FPLIVE  show movement on the drawing at the cursor time
 * Move, rotate, delete, copy and undo are the drawing's own commands; the circuit is read from the drawing every time it is needed.
 */
import { insertM, applyM, LAYER_LINE, LAYER_PILOT, LAYER_NET, LAYER_DEFS, netNameBlock, blockName } from '../core/blocks.js';
import { scanDrawing, segDist2 } from '../core/fromdrawing.js';
import { partInsert, ensureDefs } from '../core/todrawing.js';
import { GRID } from '../core/symbols.js';
import { nextTag } from '../core/blocks.js';

const snap = (p) => ({ x: Math.round(p.x / GRID) * GRID, y: Math.round(p.y / GRID) * GRID });

/** entities that outline a block at a point for the rubber band */
export function previewOf(blk, p, turns) {
  const rot = (turns % 4) * Math.PI / 2, m = insertM({ x: p.x, y: p.y, sx: 1, sy: 1, rot }, blk), out = [];
  for (const e of blk.entities) {
    if (e.type === 'line') { const a = applyM(m, e.x1, e.y1), b = applyM(m, e.x2, e.y2); out.push({ type: 'line', x1: a.x, y1: a.y, x2: b.x, y2: b.y }); }
    else if (e.type === 'poly') out.push({ type: 'poly', closed: e.closed, pts: e.pts.map((q) => ({ ...applyM(m, q.x, q.y), b: 0 })) });
    else if (e.type === 'circle') { const c = applyM(m, e.cx, e.cy); out.push({ type: 'circle', cx: c.x, cy: c.y, r: e.r }); }
    else if (e.type === 'arc') { const c = applyM(m, e.cx, e.cy); out.push({ type: 'arc', cx: c.x, cy: c.y, r: e.r, a0: e.a0 + rot, a1: e.a1 + rot }); }
  }
  return out;
}

export function mountCommands(api, ctx) {
  const { t, PARTS } = ctx;
  const opt = (k, l) => ctx.host.commands.option(k, l);
  const yes = (r) => (r?.option ?? r);
  const cmd = (name, fn, helpKey) => ctx.host.commands.add(name, fn, () => t(helpKey));
  const last = { type: 'valve42' };
  const req = { type: null, many: false, now: null };
  const heard = new Set();
  const tell = () => { for (const fn of [...heard]) { try { fn({ type: req.now, many: req.now ? req.many : false }); } catch { /* a listener's mistake never stops placing */ } } };
  const parts = {
    start(type, { many = false } = {}) {
      type = String(type || '');
      if (!PARTS[type]) return false;
      if (req.now === type) { if (many && !req.many) { req.many = true; tell(); } return false; }
      req.type = type; req.many = !!many;
      ctx.host.commands.run('FPPART');
      return true;
    },
    placing: () => (req.now ? { type: req.now, many: req.many } : null),
    onChange(fn) { heard.add(fn); return () => heard.delete(fn); },
  };
  const src = (doc) => ({ map: doc.space, blocks: doc.blocks });
  const typeList = () => Object.keys(PARTS);

  // ---- FPPART
  cmd('FPPART', async (c) => {
    const doc = c.doc;
    let type, picked = null;
    if (req.type) { picked = req.type; req.type = null; type = picked; }
    else {
      const r = await c.keyword(t('fluidpower.cmd.ask.part', { list: typeList().join(' ') }), { options: typeList().map((k) => ({ key: k.toUpperCase(), label: k, hidden: true })), default: last.type.toUpperCase() });
      const w = String(yes(r) ?? '').toLowerCase();
      type = typeList().find((k) => k.toLowerCase() === w);
      if (!type) { c.print(t('fluidpower.cmd.unknown', { type: w.slice(0, 20) })); return; }
      req.many = false;
    }
    last.type = type;
    let turns = 0;
    req.now = type; tell();
    try {
      for (;;) {
        const blk = partInsert(PARTS, type, { x: 0, y: 0, turns }).block;
        c.preview((cur) => previewOf(blk, snap(cur), 0));   // the block is drawn turned already
        const p = await c.point(t('fluidpower.cmd.ask.place', { what: t('fluidpower.part.' + type) }), { none: true, options: [opt('R', t('fluidpower.cmd.opt.rotate')), opt('M', t('fluidpower.cmd.opt.many'))] });
        c.preview(null);
        if (p?.option === 'R') { turns = (turns + 1) % 4; continue; }
        if (p?.option === 'M') { req.many = !req.many; tell(); continue; }
        if (!p || p.option) break;
        const at = snap(p), used = new Set(scanDrawing(src(doc), PARTS).parts.map((q) => String(q.attrs.TAG || '')));
        const tag = nextTag(type, used);
        const ins = partInsert(PARTS, type, { x: at.x, y: at.y, turns, tag });
        doc.change('FPPART', () => {
          ensureDefs(doc, PARTS, [type]);
          if (!doc.blocks.has(ins.block.name)) doc.defineBlock(ins.block);
          doc.add(ins.entity, doc.space);
        });
        c.print(t('fluidpower.cmd.done.part', { what: t('fluidpower.part.' + type), tag }));
        if (!req.many) break;
      }
    } finally { c.preview(null); req.now = null; req.many = false; tell(); }
  }, 'fluidpower.cmd.part.help');

  // ---- FPLINE and FPPILOT
  /** a click on a port or a line ends the line there; a port's exact place wins over the grid */
  const hit = (doc, p) => {
    const sc = scanDrawing(src(doc), PARTS), near2 = 36, t2 = 1;
    let best = null, bd = near2;
    for (const part of sc.parts) for (const pt of part.ports) { const d = (pt.x - p.x) ** 2 + (pt.y - p.y) ** 2; if (d <= bd) { bd = d; best = { x: pt.x, y: pt.y, kind: 'port' }; } }
    if (best) return best;
    for (const w of sc.lines) for (let i = 0; i + 1 < w.pts.length; i++) { const r = segDist2(p, w.pts[i], w.pts[i + 1]); if (r.d2 <= t2 * 25) return { x: snap(r.q).x, y: snap(r.q).y, kind: 'line' }; }
    return null;
  };
  const corner = (a, b) => (a.x !== b.x && a.y !== b.y ? [{ x: b.x, y: a.y }] : []);
  const lineCmd = (name, pilot0) => cmd(name, async (c) => {
    const doc = c.doc;
    let pilot = pilot0;
    const first0 = await c.point(t('fluidpower.cmd.ask.line.start'), { options: [opt('P', t('fluidpower.cmd.opt.pilot'))] });
    let first = first0;
    if (first?.option === 'P') { pilot = !pilot; first = await c.point(t('fluidpower.cmd.ask.line.start')); }
    if (!first || first.option) return;
    const h0 = hit(doc, first); first = h0 || snap(first);
    const pts = [{ x: first.x, y: first.y }];
    for (;;) {
      const prev = pts[pts.length - 1];
      c.preview((cur) => { const q = hit(doc, cur) || snap(cur); return [{ type: 'poly', layer: pilot ? LAYER_PILOT : LAYER_LINE, closed: false, pts: [...pts, ...corner(prev, q), q].map((z) => ({ x: z.x, y: z.y, b: 0 })) }]; });
      const r = await c.point(t('fluidpower.cmd.ask.line.next'), { base: prev, none: true, options: [...(pts.length > 1 ? [opt('U', t('fluidpower.cmd.opt.undo'))] : []), opt('P', t('fluidpower.cmd.opt.pilot'))] });
      c.preview(null);
      if (r?.option === 'U') { pts.pop(); continue; }
      if (r?.option === 'P') { pilot = !pilot; continue; }
      if (!r || r.option) break;
      const hh = hit(doc, r), q = hh || snap(r);
      if (q.x === prev.x && q.y === prev.y) continue;
      pts.push(...corner(prev, q).map((z) => ({ x: z.x, y: z.y })), { x: q.x, y: q.y });
      if (hh) break;   // on a port or a line: that is where it ends
    }
    if (pts.length < 2) return;
    doc.change(name, () => {
      for (const [ln, d] of Object.entries(LAYER_DEFS)) if (!doc.layers.has(ln)) doc.addLayer({ name: ln, ...d });
      const layer = pilot ? LAYER_PILOT : LAYER_LINE;
      doc.add(pts.length === 2 ? { type: 'line', layer, color: null, x1: pts[0].x, y1: pts[0].y, x2: pts[1].x, y2: pts[1].y }
        : { type: 'poly', layer, color: null, closed: false, pts: pts.map((q) => ({ x: q.x, y: q.y, b: 0 })) }, doc.space);
    });
    c.print(t(pilot ? 'fluidpower.cmd.done.pilot' : 'fluidpower.cmd.done.line'));
  }, name === 'FPLINE' ? 'fluidpower.cmd.line.help' : 'fluidpower.cmd.pilot.help');
  lineCmd('FPLINE', false); lineCmd('FPPILOT', true);

  // ---- FPNAME
  cmd('FPNAME', async (c) => {
    const doc = c.doc;
    const p = await c.point(t('fluidpower.cmd.ask.name.at'));
    if (!p || p.option) return;
    const h0 = hit(doc, p);
    if (!h0) { c.print(t('fluidpower.cmd.name.nowire')); return; }
    const name = String((await c.string(t('fluidpower.cmd.ask.name'))) ?? '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24);
    if (!name) { c.print(t('fluidpower.cmd.name.empty')); return; }
    const blk = netNameBlock();
    doc.change('FPNAME', () => {
      for (const [ln, d] of Object.entries(LAYER_DEFS)) if (!doc.layers.has(ln)) doc.addLayer({ name: ln, ...d });
      if (!doc.blocks.has(blk.name)) doc.defineBlock(blk);
      doc.add({ type: 'insert', block: blk.name, x: h0.x, y: h0.y, sx: 1, sy: 1, rot: 0, layer: LAYER_NET, color: null, attrs: { NET: name } }, doc.space);
    });
    c.print(t('fluidpower.cmd.name.done', { name }));
  }, 'fluidpower.cmd.name.help');

  cmd('FPEXAMPLE', async (c) => {
    const ids = ctx.examples.map((e) => e.id);
    const r = await c.keyword(t('fluidpower.cmd.ask.example', { list: ids.join(' ') }), { options: ids.map((k) => ({ key: k.toUpperCase(), label: k, hidden: true })), default: ids[0].toUpperCase() });
    const id = ids.find((k) => k.toUpperCase() === String(yes(r) ?? '').toUpperCase());
    if (!id) { c.print(t('fluidpower.cmd.unknown', { type: String(yes(r) ?? '').slice(0, 20) })); return; }
    c.print(await ctx.actions.example(id));
  }, 'fluidpower.cmd.example.help');
  cmd('FPNEW', async (c) => { c.print(await ctx.actions.newDrawing()); }, 'fluidpower.cmd.new.help');
  cmd('FPCHECK', async (c) => { c.print(await ctx.actions.check()); }, 'fluidpower.cmd.check.help');
  cmd('FPRUN', async (c) => { const r = await ctx.actions.run(); for (const line of r.lines) c.print(line); }, 'fluidpower.cmd.run.help');
  cmd('FPLIVE', async (c) => {
    const L = ctx.live;
    if (!L.state().on) { c.print(L.start().message); return; }
    const r = await c.keyword(t('fluidpower.cmd.ask.live'), { options: [opt('S', t('fluidpower.cmd.opt.stop')), opt('P', t('fluidpower.cmd.opt.play'))], default: 'S' });
    const k = String(yes(r) ?? 'S').toUpperCase();
    if (k === 'P') L.play(); else c.print(L.stop().message);
  }, 'fluidpower.cmd.live.help');

  return { parts, hit };
}
