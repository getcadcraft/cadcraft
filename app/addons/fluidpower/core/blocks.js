/* SPDX-License-Identifier: Apache-2.0 */
/**
 * blocks.js: the fluid power parts as plain CadCraft blocks (FX.760). DOM-free, no CadCraft import.
 *
 * A circuit on the main drawing is ordinary drawing content, so it opens, plots and saves as DWG / DXF with or without this add-on:
 *   - a part is an INSERT of a block FP_<TYPE> (FP_VALVE43, FP_CYLINDER2, FP_VALVE43_TANDEM ...) on layer FP-PART;
 *   - the block holds the symbol (symbols.js) as lines, polylines, arcs, circles and fills, and attributes: TAG (V1, C1 ...), one attribute per
 *     catalogue parameter (the name in capitals, the value as SI text), SCHED (the valve command table "t:v;t:v"), LMASS / LFORCE (a cylinder load)
 *     or LINERTIA / LTORQUE (a motor load), and one invisible CONSTANT attribute FP that says what the block is:
 *         "v=1;role=part;part=valve43;ports=P@-10,-40|T@10,-40|A@-10,40|B@10,40"
 *     (the part's id is its TAG; the ports are the catalogue's names with their places in the drawing's axes, y up);
 *   - a working line is a line or polyline on layer FP-LINE, a pilot or drain line on FP-PILOT (drawn dashed), nets are never drawn as objects
 *     but FP-NET holds the net name tags (FP_NETNAME, attribute NET) and the run settings (FP_SETTINGS);
 *   - a junction dot is FP_DOT (attribute AUTO = 1 when the add-on put it there).
 * All values in attributes are SI (the engine's units); the Properties panel shows them in bar, L/min, mm ... and converts back.
 */
import { symbolOf, variantsOf, variantFor, GRID } from './symbols.js';

export const META_TAG = 'FP';
export const LAYER_PART = 'FP-PART', LAYER_LINE = 'FP-LINE', LAYER_PILOT = 'FP-PILOT', LAYER_NET = 'FP-NET';
export const LAYER_DEFS = {
  [LAYER_PART]: { color: 7 }, [LAYER_LINE]: { color: 3 }, [LAYER_PILOT]: { color: 3, linetype: 'DASHED' }, [LAYER_NET]: { color: 6 },
};
export const isLineLayer = (name) => /^FP-(LINE|PILOT)/i.test(String(name || ''));
export const TAG_H = 9, TEXT_H = 8;
/** tag prefixes: V1, C1, P1 ... (the pump is PU so P is free for a gauge's pressure) */
export const PREFIX = {
  orifice: 'OR', check: 'CV', flowcontrol1: 'FC', gauge: 'G', valve22: 'V', valve32: 'V', valve42: 'V', valve43: 'V', valve52: 'V', cylinder2: 'C', cylinder1: 'C',
  tank: 'TK', primemover: 'M', pump: 'PU', relief: 'RV', reducer: 'PRV', motor: 'HM', accumulator: 'ACC', line: 'L', filter: 'F', flowmeter: 'FM',
  airsupply: 'AS', reservoir: 'RS', exhaust: 'EX', regulator: 'PR', quickexhaust: 'QE',
};
export const attTag = (key) => String(key).toUpperCase();
/** attributes beyond the catalogue's parameters */
export const SCHED = 'SCHED', LOAD_MASS = 'LMASS', LOAD_FORCE = 'LFORCE', LOAD_INERTIA = 'LINERTIA', LOAD_TORQUE = 'LTORQUE';

export const blockName = (type, variant = '', turns = 0) => ('FP_' + type + variant + (turns ? '_R' + (((turns % 4) + 4) % 4) : '')).toUpperCase().replace(/[^A-Z0-9_]/g, '_').slice(0, 31);
/** the quarter turns a block name carries (FP_VALVE43_R3 is the 4/3 valve drawn turned three quarter turns) */
export const turnsOfName = (name) => { const m = /_R([1-3])$/.exec(String(name || '')); return m ? +m[1] : 0; };

// ------------------------------------------------------------------------------------------------ the meta attribute
const num = (n) => String(Math.round(n * 1000) / 1000);
export function writeMeta(m) {
  const out = ['v=1'];
  for (const [k, v] of Object.entries(m)) {
    if (v === undefined || v === null || v === '') continue;
    if (k === 'ports') out.push('ports=' + v.map((p) => p.name + '@' + num(p.x) + ',' + num(p.y)).join('|'));
    else out.push(k + '=' + String(v).replace(/[;=|]/g, '_'));
  }
  return out.join(';');
}
/** Read an FP meta string (untrusted: a file's attribute) -> { role, part, ports[] } or null. */
export function parseMeta(s) {
  if (typeof s !== 'string' || s.length > 2000 || !s.startsWith('v=1')) return null;
  const m = { ports: [] };
  for (const piece of s.split(';')) {
    const i = piece.indexOf('=');
    if (i < 1) continue;
    const k = piece.slice(0, i), v = piece.slice(i + 1);
    if (!/^[a-z][a-z0-9]{0,15}$/.test(k)) continue;
    if (k === 'ports') {
      for (const p of v.split('|').slice(0, 16)) {
        const mm = /^([A-Za-z][A-Za-z0-9_]{0,15})@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(p);
        if (mm) m.ports.push({ name: mm[1], x: +mm[2], y: +mm[3] });
      }
    } else if (k !== 'v') m[k] = v.slice(0, 200);
  }
  return m.role ? m : null;
}
export function readMeta(blk) {
  if (!blk) return null;
  const d = (blk.attdefs || []).find((a) => a.tag === META_TAG && a.constant);
  return d ? parseMeta(d.def) : null;
}

const ad = (tag, x, y, h, { ha = 'left', va = 'baseline', invisible = false, constant = false, def = '', prompt = '' } = {}) => {
  const a = { tag, prompt: prompt || tag, def, x, y, h, rot: 0, ha, va, wf: 1, layer: '0', color: null };
  if (invisible) a.invisible = true;
  if (constant) a.constant = true;
  return a;
};
/** the extra attributes a part type carries beyond its parameters */
export function extraTags(def) {
  const out = [];
  if (def.signals.some((s) => s.unit === '1')) out.push(SCHED);
  if (def.type === 'cylinder2' || def.type === 'cylinder1') out.push(LOAD_MASS, LOAD_FORCE);
  if (def.type === 'motor') out.push(LOAD_INERTIA, LOAD_TORQUE);
  return out;
}

/** the block definition of a part: { name, base, entities, attdefs }. `PARTS` is the engine's catalogue. */
export function partBlock(PARTS, type, variantAttrs = {}, turns = 0) {
  const def = PARTS[type];
  if (!def) throw new Error('unknown part ' + type);   // i18n-ignore (a programming error)
  const sym = symbolOf(type, variantAttrs, turns);
  const entities = sym.entities.map((e) => ({ layer: '0', color: null, ...e }));
  const bb = sym.bounds, attdefs = [];
  attdefs.push(ad('TAG', bb.x0, bb.y1 + 6, TAG_H, { prompt: 'tag' }));
  for (const p of def.params) attdefs.push(ad(attTag(p.name), bb.x0, bb.y0 - 12, TEXT_H, { def: String(p.default), invisible: true, prompt: p.name }));
  for (const k of extraTags(def)) attdefs.push(ad(k, bb.x0, bb.y0 - 12, TEXT_H, { invisible: true, prompt: k }));
  attdefs.push(ad(META_TAG, 0, 0, 1, { invisible: true, constant: true, def: writeMeta({ role: 'part', part: type, turns: sym.turns || '', ports: sym.ports }) }));
  return { name: blockName(type, sym.variant, sym.turns), base: { x: 0, y: 0 }, entities, attdefs };
}
/** every block a part type can have (the variants) */
export const allBlocks = (PARTS, type) => variantsOf(type).flatMap((v) => [0, 1, 2, 3].map((k) => partBlock(PARTS, type, v.attrs, k)));

/** a number as attribute text (SI, full precision up to 12 digits) */
export const siText = (v) => (typeof v === 'number' && Number.isFinite(v) ? String(Number(v.toPrecision(12))) : String(v ?? ''));

/** Attribute values of a new part: the tag and the defaults of the catalogue (the parameters of both media, so a part switched to the other medium has them). */
export function partAttrs(PARTS, type, { tag = '', values = {} } = {}) {
  const def = PARTS[type], out = { TAG: tag };
  for (const p of def.params) { const v = values[p.name] ?? p.default; out[attTag(p.name)] = siText(v); }
  for (const k of extraTags(def)) out[k] = String(values[k] ?? '');
  return out;
}
/** the next free tag for a type on this scan */
export function nextTag(type, used) {
  const pre = PREFIX[type] || 'X';
  for (let n = 1; ; n++) if (!used.has(pre + n)) return pre + n;
}
export const variantOfAttrs = (type, attrs) => variantFor(type, attrs);

/** the net name tag block: a small ring with the name beside it */
export function netNameBlock() {
  return { name: 'FP_NETNAME', base: { x: 0, y: 0 }, entities: [{ layer: '0', color: null, type: 'circle', cx: 0, cy: 0, r: 2 }],
    attdefs: [ad('NET', 4, 4, TEXT_H, { prompt: 'net' }), ad(META_TAG, 0, 0, 1, { invisible: true, constant: true, def: writeMeta({ role: 'netname' }) })] };
}
/** the junction dot */
export function dotBlock() {
  const n = 12, loop = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; loop.push(2.5 * Math.cos(a), 2.5 * Math.sin(a)); }
  return { name: 'FP_DOT', base: { x: 0, y: 0 }, entities: [{ layer: '0', color: null, type: 'hatch', solid: true, loops: [loop] }],
    attdefs: [ad('AUTO', 0, 0, 1, { invisible: true, prompt: 'auto' }), ad(META_TAG, 0, 0, 1, { invisible: true, constant: true, def: writeMeta({ role: 'dot' }) })] };
}
/** the run settings of the drawing: a small note block, one per drawing (medium, end time, step, medium properties) */
export const SETTINGS_TAGS = ['MEDIUM', 'TEND', 'MAXSTEP', 'RTOL', 'INIT', 'MEDIUMOPT'];
export function settingsBlock() {
  return { name: 'FP_SETTINGS', base: { x: 0, y: 0 }, entities: [{ layer: '0', color: null, type: 'poly', closed: true, pts: [[0, 0], [60, 0], [60, 14], [0, 14]].map(([x, y]) => ({ x, y, b: 0 })) }, { layer: '0', color: null, type: 'text', x: 30, y: 7, h: 6, rot: 0, s: 'FLUID POWER', ha: 'center', va: 'middle' }],
    attdefs: [...SETTINGS_TAGS.map((k) => ad(k, 0, -8, 6, { invisible: true, prompt: k })), ad(META_TAG, 0, 0, 1, { invisible: true, constant: true, def: writeMeta({ role: 'settings' }) })] };
}

/** World matrix of an insert: [a, b, c, d, e, f] (x' = a x + c y + e, y' = b x + d y + f). */
export function insertM(e, blk) {
  const base = blk?.base || { x: 0, y: 0 };
  const sx = e.sx ?? 1, sy = e.sy ?? 1, r = e.rot || 0, co = Math.cos(r), si = Math.sin(r);
  const a = co * sx, b = si * sx, c = -si * sy, d = co * sy;
  return [a, b, c, d, e.x - (a * base.x + c * base.y), e.y - (b * base.x + d * base.y)];
}
export const applyM = (m, x, y) => ({ x: m[0] * x + m[2] * y + m[4], y: m[1] * x + m[3] * y + m[5] });
export { GRID };
