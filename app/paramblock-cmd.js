/* SPDX-License-Identifier: Apache-2.0 */
/**
 * paramblock-cmd.js — PBLOCK and PBEXPORT (0.12 PB.1): making a parametric block, and saving one as a Library item file.
 *
 *   PBLOCK     what a block's parameters do: actions (stretch, move, rotate, scale, mirror, array, polar array), grips (linear, angle, flip, list),
 *              size tables and the values a parameter may take. The parameters themselves are BPARAMS's. In the block editor an action can be
 *              given some of the block's objects (select them first or when asked); outside it an action works on every object of the block.
 *              In the editor the edits are the editor's (Save keeps them); outside it each one is one undo step on the block.
 *   PBEXPORT   a block of this drawing as a "cadcraft-library-item" file with its `dynamic` section: load it with Library › Files, keep it in
 *              My objects, or send it to the Library. The drawing must be in millimetres (a Library item is).
 * The sums and the rules are blockparams.js's and paramblock.js's.
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import * as B from './blockparams.js';
import * as PB from './paramblock.js';
import { mmPerUnit } from './blockcopy.js';
import { validateItem, DYNAMIC_FORMAT, DYNAMIC_KINDS, CATEGORIES } from './libitem.js';
import { deg, normAngle, emptyBounds, growPt, validBounds, entityBounds, mInverse, mApply, txEntity, mTranslate, textLayout } from './geom.js';
import { points as splinePoints, valid as splineValid } from './spline.js';
import { plainOf } from './mtext.js';

const def = commandRegistry.add, opt = commandRegistry.option;
const sayErr = (c, r) => { if (r.ok) return true; const [key, arg] = String(r.error || '').split(':'); c.print(t('blockparams.say.error', { why: key.startsWith('blockparams.') ? t(key, { list: (r.by || []).join(', '), v: arg || '' }) : key })); return false; };

/** A typed answer; Enter (nothing typed) takes the default the prompt shows (review P3: c.string gives '' on Enter). */
async function askText(c, prompt, d) {
  const v = String((await c.string(prompt, d !== undefined && d !== null && d !== '' ? { default: d } : {})) ?? '').trim();
  return v || (d === undefined || d === null ? '' : String(d));
}

async function theBlock(c) {
  const doc = c.doc, be = doc.blockEdit;
  let name = be?.name, ref = null;
  if (!name) {
    const sel = [...c.host.selection].map((id) => doc.get(id)).find((e) => e?.type === 'insert');
    if (sel && B.takesBp(doc.blocks.get(sel.block))) { name = sel.block; ref = sel; }
    else name = await askText(c, t('blockparams.ask.block'), c.engine.lastBlock);
  }
  const blk = doc.blocks.get(name);
  if (!blk) { c.print(t('blockparams.say.noblock', { name })); return null; }
  if (!B.takesBp(blk)) { c.print(t('blockparams.say.dyn', { name })); return null; }
  return { name, blk, be, ref };
}

def('PBLOCK', ['PARAMBLOCK', 'PBK'], async (c) => {
  const doc = c.doc, w = await theBlock(c);
  if (!w) return;
  const { name, be } = w;
  const bp = be ? (be.bp ||= B.cloneBp(w.blk.bp)) : B.cloneBp(w.blk.bp);
  const save = () => { if (!be) doc.change('PBLOCK', () => doc.defineBlock({ ...doc.blocks.get(name), bp: B.hasBp(bp) ? bp : null })); };
  const ask = (key, d) => askText(c, t(key), d);
  /** The objects an action is for: in the editor the selection (Enter = every object); outside it, every object. → { keys? } */
  const objects = async () => {
    if (!be) return {};
    const ids = await c.select(t('pb.ask.objects'));
    if (!ids?.size) return {};
    let next = B.nextKey([...be.map.values()], bp);
    const keys = [];
    for (const id of ids) {
      const e = be.map.get(id); if (!e) continue;
      let key = e.bpk;
      if (!Number.isInteger(key)) { key = next++; doc.change('PBLOCK', () => doc.update(id, { ...e, bpk: key }, be.map)); }
      keys.push(key);
    }
    return keys.length ? { keys } : {};
  };
  // A picked point, in the block's own coordinates: the editor's are those already; on a selected reference the point goes back through its place, turn and scale.
  const inv = !be && w.ref ? mInverse(B.bpInsertMatrix(w.ref, w.blk)) : null;
  if (!be && !w.ref) c.print(t('pb.say.blockcoords'));
  const pt = async (key) => { const p = await c.point(t(key)); if (!p || !Number.isFinite(p.x)) return null; return inv ? mApply(inv, p) : p; };
  const num = (v) => String(Math.round(v * 1e6) / 1e6);
  for (;;) {
    c.print(t('pb.say.head', { name, params: bp.params.map((p) => p.name).join(', ') || '-' }));
    (bp.acts || []).forEach((a, i) => c.print('  ' + t('pb.say.act', { i: i + 1, what: B.describeDyn('acts', a) })));
    (bp.grips || []).forEach((g, i) => c.print('  ' + t('pb.say.grip', { i: i + 1, what: B.describeDyn('grips', g) })));
    (bp.tables || []).forEach((tb) => c.print('  ' + t('pb.say.table', { what: B.describeDyn('tables', tb) })));
    if (!bp.params.length) { c.print(t('pb.say.noparams')); return; }
    const k = await c.keyword(t('pb.ask.what'), { options: [opt('S', t('pb.opt.stretch')), opt('M', t('pb.opt.move')), opt('R', 'Rotate'), opt('C', 'sCale'), opt('I', t('pb.opt.mirror')), opt('A', 'Array'), opt('P', 'Polar'), opt('G', t('pb.opt.grip')), opt('T', 'Table'), opt('V', t('pb.opt.values')), opt('X', 'remove'), opt('D', 'Done')], default: 'D' });
    const o = k?.option || (typeof k === 'string' ? k : 'D');
    if (o === 'D') break;
    let r = null;
    if (o === 'S') {
      const keys = await objects(), a = await pt('pb.ask.frame1'), b = a && await pt('pb.ask.frame2');
      if (!b) continue;
      const dx = await ask('pb.ask.dx', '0'), dy = await ask('pb.ask.dy', '0');
      r = B.addAct(bp, { t: 'stretch', ...keys, x0: num(a.x), y0: num(a.y), x1: num(b.x), y1: num(b.y), dx, dy });
    } else if (o === 'M') {
      const keys = await objects();
      r = B.addAct(bp, { t: 'move', ...keys, dx: await ask('pb.ask.dx', '0'), dy: await ask('pb.ask.dy', '0') });
    } else if (o === 'R' || o === 'C') {
      const keys = await objects(), p = await pt('pb.ask.centre');
      if (!p) continue;
      r = o === 'R' ? B.addAct(bp, { t: 'rotate', ...keys, a: await ask('pb.ask.angle'), cx: num(p.x), cy: num(p.y) }) : B.addAct(bp, { t: 'scale', ...keys, s: await ask('pb.ask.factor'), cx: num(p.x), cy: num(p.y) });
    } else if (o === 'I') {
      const keys = await objects(), a = await pt('pb.ask.mirror1'), b = a && await pt('pb.ask.mirror2');
      if (!b) continue;
      r = B.addAct(bp, { t: 'mirror', ...keys, when: await ask('pb.ask.when'), x0: num(a.x), y0: num(a.y), x1: num(b.x), y1: num(b.y) });
    } else if (o === 'A') {
      const keys = await objects();
      r = B.addAct(bp, { t: 'array', ...keys, n: await ask('pb.ask.count'), dx: await ask('pb.ask.dx', '0'), dy: await ask('pb.ask.dy', '0') });
    } else if (o === 'P') {
      const keys = await objects(), p = await pt('pb.ask.centre');
      if (!p) continue;
      const n = await ask('pb.ask.count');
      r = B.addAct(bp, { t: 'polar', ...keys, n, cx: num(p.x), cy: num(p.y), a: await ask('pb.ask.step', '360 / (' + n + ')') });
    } else if (o === 'G') {
      const kk = await c.keyword(t('pb.ask.griptype'), { options: [opt('L', 'Linear'), opt('A', 'Angle'), opt('F', t('pb.opt.flip')), opt('S', 'liSt')], default: 'L' });
      const gt = { L: 'linear', A: 'angle', F: 'flip', S: 'list' }[kk?.option || 'L'] || 'linear';
      const what = await ask(gt === 'list' ? 'pb.ask.listof' : 'blockparams.ask.pname');
      if (!what) continue;
      const g = { t: gt };
      if (gt === 'list') { if ((bp.tables || []).some((tb) => tb.name === what)) g.table = what; else if (bp.vis.some((v) => v.name === what)) g.vis = what; else g.param = what; } else g.param = what;
      if (gt === 'linear') {
        const d = await c.keyword(t('pb.ask.dir'), { options: [opt('R', 'Right'), opt('L', 'Left'), opt('U', t('pb.opt.up')), opt('D', t('pb.opt.down'))], default: 'R' });
        [g.ax, g.ay] = { R: [1, 0], L: [-1, 0], U: [0, 1], D: [0, -1] }[d?.option || 'R'] || [1, 0];
        const m = await ask('pb.ask.mult', '1');
        if (m && m !== '1') g.m = B.literal0(m) ?? m;
      }
      // where it sits: a picked point (a linear grip then moves with its parameter), or two formulas
      const how = await c.keyword(t('pb.ask.gwhere'), { options: [opt('P', 'Pick'), opt('T', t('pb.opt.type'))], default: 'P' });
      if ((how?.option || 'P') === 'P') {
        const p = await pt('pb.ask.gpoint');
        if (!p) continue;
        const now = B.resolveBp(bp, null).values.get(g.param), mult = typeof g.m === 'number' ? g.m : g.m === undefined ? 1 : null;
        const follow = (v, a) => (gt === 'linear' && a && mult && Number.isFinite(now) ? num(v) + ' + (' + g.param + ' - ' + num(now) + ') * ' + num(a / mult) : num(v));
        g.x = follow(p.x, g.ax); g.y = follow(p.y, g.ay);
      } else { g.x = await ask('pb.ask.gx', '0'); g.y = await ask('pb.ask.gy', '0'); }
      if (gt === 'angle') { const p = await pt('pb.ask.centre'); if (!p) continue; g.cx = num(p.x); g.cy = num(p.y); }
      r = B.addGrip(bp, g);
    } else if (o === 'T') {
      const tn = await ask('pb.ask.tname'); if (!tn) continue;
      const cols = (await ask('pb.ask.tcols')).split(/[,\s]+/).filter(Boolean);
      const rows = [];
      for (;;) {
        const line = await ask('pb.ask.trow'); if (!line) break;
        const m = /^(.*?)\s*=\s*(.*)$/.exec(line);
        if (!m) { c.print(t('pb.say.trow')); continue; }
        rows.push({ name: m[1].trim(), vals: m[2].split(/[,;]/).map((v) => v.trim()) });
      }
      r = B.setTable(bp, { name: tn, cols, rows });
    } else if (o === 'V') {
      const pn = await ask('blockparams.ask.pname'), p = bp.params.find((q) => q.name === pn);
      if (!p) { c.print(t('blockparams.err.noparam')); continue; }
      const parsed = B.parseValueSet(await ask('pb.ask.values', B.valueSetInput(p)));
      if (!parsed.ok) { c.print(t('pb.say.values')); continue; }
      r = B.setValueSet(bp, pn, parsed.set);
    } else if (o === 'X') {
      const kk = await c.keyword(t('pb.ask.remove'), { options: [opt('A', t('pb.opt.action')), opt('G', t('pb.opt.grip')), opt('T', 'Table')], default: 'A' });
      const which = kk?.option || 'A', id = await ask(which === 'T' ? 'pb.ask.tname' : 'pb.ask.number');
      r = which === 'T' ? B.removeTable(bp, id) : which === 'G' ? B.removeGrip(bp, parseInt(id, 10) - 1) : B.removeAct(bp, parseInt(id, 10) - 1);
    }
    if (r && sayErr(c, r)) { save(); c.print(t('pb.say.done')); }
  }
}, { noRepeat: true, keepSelection: true, help: () => t('pb.help') });

// ------------------------------------------------------------------------------------------------------------ PBEXPORT

const r6 = (v) => Math.round(v * 1e6) / 1e6;
const colorOut = (e) => (e.color === undefined || e.color === 'ByLayer' ? null : e.color === 'ByBlock' ? 0 : Number.isInteger(e.color) || typeof e.color === 'string' && /^#[0-9a-f]{6}$/i.test(e.color) ? e.color : null);

/**
 * One text line as a plan object plus its true place (review P4): the plan's copy is the words left and on the baseline at the place the line
 * starts (what an app that does not read `dynamic` draws right), and `place` is the line's own point, alignment and width factor.
 */
function textLine(e, s, base, lineIdx, lay) {
  const a = normAngle(e.rot || 0), [sn, c] = PB.sinCos(a);
  const w = lay.widths[lineIdx] ?? 0, by = lay.baselines[lineIdx] ?? 0;
  const ha = ['center', 'right'].includes(e.ha) ? e.ha : 'left';
  const fx = ha === 'center' ? -w / 2 : ha === 'right' ? -w : 0;   // the line's left end, in the text's own frame
  const at = (x, y) => ({ x: e.x + x * c - y * sn, y: e.y + x * sn + y * c });
  const left = at(fx, by), own = at(0, by);
  const plan = { type: 'text', ...base, x: r6(left.x), y: r6(left.y), h: r6(e.h || 100), rot: r6(deg(a)), value: s.slice(0, 500) };
  const place = { x: r6(own.x), y: r6(own.y) };
  if (ha !== 'left') place.ha = ha;
  if (lineIdx === 0 && ['bottom', 'middle', 'top'].includes(e.va) && !lay.multi) place.va = e.va;
  if (place.va) { const o = at(0, 0); place.x = r6(o.x); place.y = r6(o.y); }   // one line, aligned on its box: the text's own point
  if (Number.isFinite(e.wf) && e.wf > 0 && e.wf !== 1) place.wf = Math.min(100, Math.max(0.01, r6(e.wf)));
  return { plan, place: place.ha || place.va || place.wf ? place : null };
}

/**
 * A CadCraft object as Library plan objects (mm, degrees): [{ plan, place? }] (several for multi-line text, one per line), [] for a kind the
 * item format does not hold. `note.widths` counts polylines whose widths were left out (review P6).
 */
function planEntities(e, note) {
  const base = { layer: String(e.layer || '0'), color: colorOut(e) };
  const one = (plan) => [{ plan }];
  switch (e.type) {
    case 'line': return one({ type: 'line', ...base, x1: r6(e.x1), y1: r6(e.y1), x2: r6(e.x2), y2: r6(e.y2) });
    case 'circle': return one({ type: 'circle', ...base, x: r6(e.cx), y: r6(e.cy), r: r6(e.r) });
    case 'arc': return one({ type: 'arc', ...base, x: r6(e.cx), y: r6(e.cy), r: r6(e.r), a0: r6(deg(normAngle(e.a0))), a1: r6(deg(normAngle(e.a1))) });
    case 'poly':
      if ((Number.isFinite(e.w) && e.w > 0) || e.pts.some((p) => p.sw > 0 || p.ew > 0)) note.widths++;
      return one({ type: 'poly', ...base, pts: e.pts.map((p) => (p.b ? [r6(p.x), r6(p.y), r6(p.b)] : [r6(p.x), r6(p.y)])), closed: !!e.closed });
    case 'ellipse': {   // parameters in degrees (libplace.js reads them so)
      const full = Math.abs((e.t1 ?? 2 * Math.PI) - (e.t0 ?? 0) - 2 * Math.PI) < 1e-9;
      return one({ type: 'ellipse', ...base, cx: r6(e.cx), cy: r6(e.cy), mx: r6(e.mx), my: r6(e.my), ratio: r6(e.ratio), t0: full ? 0 : r6(deg(e.t0 || 0)), t1: full ? 360 : r6(deg(e.t1)) });
    }
    case 'spline': {   // as the polyline CadCraft draws it
      if (!splineValid(e)) return [];
      const pts = splinePoints(e);
      return pts.length >= 2 ? one({ type: 'poly', ...base, pts: pts.map((p) => [r6(p.x), r6(p.y)]), closed: !!e.closed }) : [];
    }
    case 'hatch': return e.solid ? one({ type: 'hatch', ...base, loops: e.loops.map((l) => l.map(r6)), solid: true }) : [];   // a patterned hatch has no place in an item
    case 'text': {
      if (!e.s) return [];
      const multi = e.ww > 0 || String(e.s).includes('\n');
      const lay = textLayout(multi ? e : { ...e, s: plainOf(String(e.s)) });
      const lines = multi ? lay.lines.map((l) => plainOf(l)) : [plainOf(String(e.s))];
      const parts = lines.map((l, i) => (l.trim() ? textLine(e, l, base, i, { ...lay, multi }) : null)).filter(Boolean);
      if (multi && parts.length) {
        // review follow-up: the text as one object for apps that read `dynamic` (the first copy carries the whole text, its wrap width and the
        // keys of the other line copies, which such an app leaves out), so a label action changes all of it as it does in CadCraft
        const place = { x: r6(e.x), y: r6(e.y), text: plainOf(String(e.s)).slice(0, 4000), fold: true };
        if (['center', 'right'].includes(e.ha)) place.ha = e.ha;
        if (['bottom', 'middle', 'top'].includes(e.va)) place.va = e.va;
        if (Number.isFinite(e.wf) && e.wf > 0 && e.wf !== 1) place.wf = Math.min(100, Math.max(0.01, r6(e.wf)));
        if (e.ww > 0) place.ww = r6(e.ww);
        if (Number.isFinite(e.ls) && e.ls !== 1) place.ls = Math.min(4, Math.max(0.25, r6(e.ls)));
        parts.forEach((p, i) => { p.place = i ? null : place; });
      }
      return parts;
    }
    case 'point': return one({ type: 'point', ...base, x: r6(e.x), y: r6(e.y) });
    default: return [];
  }
}

/** A formula moved by -d (the block's base point taken away): a number stays a number. */
const shiftF = (f, d) => { if (!d || f === undefined) return f; const v = B.literal0(String(f)); return v !== null && Number.isFinite(v) ? String(r6(v - d)) : '(' + f + ') - ' + r6(d); };
const XS = /^(x\d*|cx)$/, YS = /^(y\d*|cy)$/;
/** An action's or grip's place-formulas with the base point taken away (review P5). Directions, sizes and angles are not places. */
function shiftDyn(o, bx, by, fields) {
  const q = { ...o };
  for (const [k, d] of fields) if (q[k] !== undefined) q[k] = shiftF(q[k], d === 'x' ? bx : by);
  return q;
}
const ACT_PLACES = { stretch: [['x0', 'x'], ['x1', 'x'], ['y0', 'y'], ['y1', 'y']], rotate: [['cx', 'x'], ['cy', 'y']], scale: [['cx', 'x'], ['cy', 'y']], mirror: [['x0', 'x'], ['x1', 'x'], ['y0', 'y'], ['y1', 'y']], polar: [['cx', 'x'], ['cy', 'y']] };

/** The IFC class an exported block names unless told otherwise (the item validator requires one; review P1). */
export const PB_IFC_DEFAULT = { door: 'IfcDoor', window: 'IfcWindow', furniture: 'IfcFurniture', equipment: 'IfcBuildingElementProxy', fixture: 'IfcFlowTerminal', symbol: 'IfcAnnotation', detail: 'IfcAnnotation' };

/**
 * A block with its parameters as a Library item (no uuid, version or licence yet: the Library gives those).
 * → { item, skipped, widths, problems[] } ; `skipped` objects of kinds an item does not hold, `widths` polylines whose widths were left out.
 * The block's base point becomes the item's 0,0 (review P5); a text keeps its alignment and width factor in dynamic.text (review P4).
 */
export function itemFromParamBlock(doc, name, { title, kind, category, description = '', ifc = null } = {}) {
  const blk = doc.blocks.get(name), bp = blk?.bp;
  const bx = blk?.base?.x || 0, by = blk?.base?.y || 0;
  const ents = [], keyAt = new Map(), text = [], note = { widths: 0 };
  let skipped = 0;
  for (const e0 of blk?.entities || []) {
    const e = bx || by ? txEntity(e0, mTranslate(-bx, -by)) : e0;
    const parts = planEntities(e, note);
    if (!parts.length) { skipped++; continue; }
    if (Number.isInteger(e0.bpk)) keyAt.set(e0.bpk, ents.length);
    let fold = null;
    for (const p of parts) {
      if (p.place) { const { fold: f, ...place } = p.place; const entry = { key: ents.length, ...place }; if (f) { entry.more = []; fold = entry; } text.push(entry); }
      else if (fold) fold.more.push(ents.length);
      ents.push(p.plan);
    }
    if (fold && !fold.more.length) delete fold.more;
  }
  const remap = (keys) => keys.filter((k) => keyAt.has(k)).map((k) => keyAt.get(k));
  const dynamic = { format: DYNAMIC_FORMAT, version: 1, params: (bp?.params || []).map((p) => ({ ...p })) };
  if (bp?.vis?.length) dynamic.vis = bp.vis.map((v) => ({ ...v, objects: remap(v.objects), states: v.states.map((s) => ({ ...s, show: remap(s.show) })) }));
  const acts = [];
  for (const a of bp?.acts || []) {
    let q = shiftDyn(a, bx, by, ACT_PLACES[a.t] || []);
    if (a.t === 'set' && a.f) { q.f = { ...a.f }; for (const k of Object.keys(q.f)) { if (XS.test(k)) q.f[k] = shiftF(q.f[k], bx); else if (YS.test(k)) q.f[k] = shiftF(q.f[k], by); } }
    if (a.keys) { q.keys = remap(a.keys); if (!q.keys.length) continue; }
    if ('key' in a) { if (!keyAt.has(a.key)) continue; q.key = keyAt.get(a.key); }
    acts.push(q);
  }
  if (acts.length) dynamic.acts = acts;
  if (bp?.grips?.length) dynamic.grips = bp.grips.map((g) => shiftDyn(g, bx, by, [['x', 'x'], ['y', 'y'], ...(g.t === 'angle' ? [['cx', 'x'], ['cy', 'y']] : [])]));
  if (bp?.tables?.length) dynamic.tables = bp.tables.map((tb) => ({ ...tb }));
  if (text.length) dynamic.text = text;
  const b = emptyBounds();
  for (const e of blk?.entities || []) { const eb = entityBounds(e, doc.blocks); if (validBounds(eb)) { growPt(b, eb.minX, eb.minY); growPt(b, eb.maxX, eb.maxY); } }
  const layers = [...new Set(ents.map((e) => e.layer))].map((n) => ({ name: n, color: Number.isInteger(doc.layers.get(n)?.color) ? doc.layers.get(n).color : 7 }));
  const cls = ifc || PB_IFC_DEFAULT[kind] || 'IfcAnnotation';
  const item = { format: 'cadcraft-library-item', format_version: 1, name: title || name, kind, category, description, maker: '', model: '', ifc: { class: cls },
    plan: { layers, entities: ents }, body: null, params: validBounds(b) ? { width: Math.round((b.maxX - b.minX) * 1000) / 1000, depth: Math.round((b.maxY - b.minY) * 1000) / 1000 } : {}, source_attrs: {}, dynamic };
  const v = validateItem(item, { partial: true });
  return { item, skipped, widths: note.widths, problems: v.ok ? [] : v.errors };
}

def('PBEXPORT', ['PBX'], async (c) => {
  const doc = c.doc, w = await theBlock(c);
  if (!w) return;
  if (doc.blockEdit) { c.print(t('pb.export.editor')); return; }
  if (!B.hasBp(w.blk.bp)) { c.print(t('pb.export.plain', { name: w.name })); return; }
  const mm = mmPerUnit(doc.meta?.units);
  if (mm && Math.abs(mm - 1) > 1e-9) { c.print(t('pb.export.units')); return; }
  // a block that came from the Library offers its own name, kind and category (review P1: re-exporting a shipped block)
  const lib = (tag) => w.blk.attdefs?.find((d) => d.tag === tag)?.def || '';
  const title = await askText(c, t('pb.export.ask.name'), lib('CC-ITEM-NAME') || w.name);
  const kind0 = DYNAMIC_KINDS.includes(lib('CC-KIND')) ? lib('CC-KIND') : 'symbol';
  const kind = (await askText(c, t('pb.export.ask.kind', { list: DYNAMIC_KINDS.join(', ') }), kind0)).toLowerCase();
  if (!DYNAMIC_KINDS.includes(kind)) { c.print(t('pb.export.badkind', { list: DYNAMIC_KINDS.join(', ') })); return; }
  const cat0 = Object.prototype.hasOwnProperty.call(CATEGORIES, lib('CC-CATEGORY')) ? lib('CC-CATEGORY') : 'symbols/annotation';
  const category = await askText(c, t('pb.export.ask.category'), cat0);
  if (!Object.prototype.hasOwnProperty.call(CATEGORIES, category)) { c.print(t('pb.export.badcategory')); return; }
  let ifc = PB_IFC_DEFAULT[kind];
  if (kind !== 'door' && kind !== 'window') {   // a door is an IfcDoor and a window an IfcWindow; anything else may say what it is
    ifc = await askText(c, t('pb.export.ask.ifc'), ifc);
    if (!/^Ifc[A-Za-z]{2,60}$/.test(ifc)) { c.print(t('pb.export.badifc')); return; }
  }
  const description = (await askText(c, t('pb.export.ask.description'), '')).slice(0, 1000);
  const r = itemFromParamBlock(doc, w.name, { title, kind, category, description, ifc });
  if (r.problems.length) { c.print(t('pb.export.problems', { why: r.problems.slice(0, 3).join(' ') })); return; }
  const file = w.name.replace(/[^A-Za-z0-9_.-]+/g, '-').slice(0, 60) + '.item.json';
  if (!c.host.saveBlob) { c.print(t('pb.export.nohost')); return; }
  c.host.saveBlob(file, JSON.stringify(r.item, null, 1) + '\n', 'application/json');
  c.print(t(r.skipped ? 'pb.export.done.skipped' : 'pb.export.done', { file, n: r.skipped }));
  if (r.widths) c.print(t('pb.export.widths', { n: r.widths }));
}, { noRepeat: true, keepSelection: true, help: () => t('pb.export.help') });
