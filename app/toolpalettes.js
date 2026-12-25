/* SPDX-License-Identifier: Apache-2.0 */
/**
 * toolpalettes.js — Tool palettes (0.14 MW.238): tabs of a person's own tools. No DOM: tools/cadcraft-test/toolpalettes-test.mjs
 * runs it in Node. The panel is toolpalettes-ui.js; the commands are toolpalettes-cmd.js.
 *
 * A set: { format: 'cadcraft-toolpalettes', version: 1, tabs: [{ id, name, tools: [tool] }], size, open, active }
 * A tool (a plain record):
 *   { id, kind: 'block',   name, block, def: { blocks, layers, units }, layer ('' = current), layerDef?, scale, rotation (degrees), explode }
 *   { id, kind: 'hatch',   name, pattern ('SOLID', 'GRADIENT' or a name), scale, angle (degrees), layer, layerDef?, color, patdef?, gradient?, real? }
 *   { id, kind: 'command', name, macro, ask? }            macro = what My tools keeps (macro.js); ask = came from a file, not run yet
 *
 * The file (.cctoolpalette) is the same JSON without size / open / active / ask. A block tool carries its definitions (nested
 * blocks and attribute definitions too), checked on the way in by the same reader the clipboard uses (clipboard.js readClip).
 * What comes from storage or a file is untrusted: everything goes through cleanTool().
 */
import { makeClip, readClip, CLIP_FORMAT, CLIP_VERSION } from './clipboard.js';
import { planCopy, applyCopy, blockNameFromFile } from './blockcopy.js';
import { Doc } from './doc.js';
import { PATTERNS, hatchLines } from './hatch.js';
import { gradOf, cleanGradient } from './hatch-gradient.js';
import { realOf, realProps, realName } from './hatch-real.js';
import { blockThumb, entitiesThumb, primsPath } from './blockthumb.js';

export const TP_STORE = 'cadcraft.toolpalettes';
export const TP_FORMAT = 'cadcraft-toolpalettes';
export const TP_VERSION = 1;
export const TP_EXT = '.cctoolpalette';
export const TP_SIZES = ['small', 'large', 'list'];
export const TP_LIMITS = Object.freeze({ tabs: 100, tools: 5000, name: 80, macro: 4000, chars: 40e6 });

const clean = (s, n = TP_LIMITS.name) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n);
const num = (v, d, ok = () => true) => (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 1e12 && ok(v) ? v : d);
const idOk = (s) => typeof s === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(s);
let seq = 0;
export const newId = () => 'p' + Date.now().toString(36) + (seq++).toString(36) + Math.floor(Math.random() * 1296).toString(36);
const color = (c) => (Number.isInteger(c) && c >= 0 && c <= 256 ? c : typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c : null);

export const emptySet = () => ({ format: TP_FORMAT, version: TP_VERSION, tabs: [], size: 'large', open: false, active: '' });
export const newTab = (name) => ({ id: newId(), name: clean(name), tools: [] });

/** A name not yet in `taken` (any case): "Name", "Name (2)", … */
export function uniqueName(taken, name) {
  const have = new Set([...taken].map((n) => n.toLowerCase()));
  let out = name, k = 2;
  while (have.has(out.toLowerCase())) out = name + ' (' + k++ + ')';
  return out;
}

/** Move list[from] so that it ends at index `to` (clamped). Changes the list in place; → true when something moved. */
export function moveItem(list, from, to) {
  if (from < 0 || from >= list.length) return false;
  const t = Math.max(0, Math.min(list.length - 1, to));
  if (t === from) return false;
  list.splice(t, 0, list.splice(from, 1)[0]);
  return true;
}

// ---- block definitions ----

/** A tool's definitions checked as a clipboard copy is. → { def } | { error } */
export function checkDef(block, def) {
  if (!def || typeof def !== 'object' || typeof block !== 'string' || !Array.isArray(def.blocks)) return { error: 'shape' };
  // Reusable tools must not export drawing-specific records from block members.
  const r = readClip({ format: CLIP_FORMAT, version: CLIP_VERSION, units: def.units, blocks: def.blocks, layers: def.layers, entities: [{ type: 'insert', block, x: 0, y: 0, layer: '0' }] }, { includeRecords: false });
  if (r.error) return { error: r.error };
  return { def: { blocks: r.clip.blocks, layers: r.clip.layers, units: r.clip.units } };
}

/** The definitions as a "drawing" blockcopy.js (and blocklib.js) can copy from. */
export const defDrawing = (tool) => ({ blocks: tool.def.blocks, layers: tool.def.layers, entities: [], meta: { units: tool.def.units } });

const layerLook = (l) => (l && typeof l === 'object' ? { name: clean(l.name, 255), color: color(l.color) ?? 7, plot: l.plot !== false, ...(typeof l.linetype === 'string' && l.linetype ? { linetype: clean(l.linetype, 255) } : {}) } : null);
const lookOf = (doc, name) => layerLook(doc.layers.get(name));

/** A block tool from a block reference in the drawing: its definition, layer, scale and rotation. → { tool } | { error } */
export function blockToolFromRef(doc, e) {
  if (!e || e.type !== 'insert' || !doc.blocks.has(e.block)) return { error: 'noblock' };
  const b = doc.blocks.get(e.block);
  if (b.xref || e.block.startsWith('*')) return { error: b.xref ? 'xref' : 'anonymous' };
  const clip = makeClip(doc, [e.id]);
  if (!clip) return { error: 'noblock' };
  const r = checkDef(e.block, { blocks: clip.blocks, layers: clip.layers, units: clip.units });
  if (r.error) return { error: 'unsupported', why: r.error };
  return { tool: { id: newId(), kind: 'block', name: clean(e.block), block: e.block, def: r.def, layer: e.layer || '0', layerDef: lookOf(doc, e.layer || '0'),
    scale: num(Math.abs(e.sx ?? 1), 1, (v) => v > 0), rotation: num((e.rot || 0) * 180 / Math.PI, 0), explode: false } };
}

/** A block tool holding a whole drawing (already read by the app's readers) as one block named after its file. → { tool } | { error } */
export function blockToolFromDrawing(drawing, fileName) {
  const into = new Doc();
  const plan = planCopy(into, drawing, { whole: fileName });
  const model = (drawing.entities || []).filter((e) => e.type !== 'viewport');
  if (!model.length) return { error: 'empty' };
  const made = into.change('copy', () => applyCopy(into, drawing, plan, 'rename'));
  const probe = into.change('probe', () => into.add({ type: 'insert', block: made.name, x: 0, y: 0, sx: 1, sy: 1, rot: 0, layer: '0' }));
  const clip = makeClip(into, [probe.id]);
  if (!clip) return { error: 'empty' };
  const r = checkDef(made.name, { blocks: clip.blocks, layers: clip.layers, units: drawing.meta?.units || '' });
  if (r.error) return { error: 'unsupported', why: r.error };
  return { tool: { id: newId(), kind: 'block', name: clean(blockNameFromFile(fileName)), block: made.name, def: r.def, layer: '', scale: 1, rotation: 0, explode: false } };
}

// ---- hatch ----

/** The families a hatch read from a file carries, when its pattern has no definition of ours: kept as the tool's own pattern. */
export function hatchToolFromEntity(doc, e) {
  if (!e || e.type !== 'hatch') return { error: 'nohatch' };
  const grad = gradOf(e), real = realOf(e);
  const layer = e.layer || '0';
  const base = { id: newId(), kind: 'hatch', layer, layerDef: lookOf(doc, layer), color: color(e.color), scale: 1, angle: 0 };
  if (grad) return { tool: { ...base, name: 'GRADIENT', pattern: 'GRADIENT', gradient: grad, color: null } };
  if (real && realProps(real)) return { tool: { ...base, name: realName(real), pattern: realName(real), real, angle: num((e.pangle || 0) * 180 / Math.PI, 0) } };
  if (e.solid) return { tool: { ...base, name: 'SOLID', pattern: 'SOLID' } };
  const pattern = clean(e.pattern || 'USER', 80).toUpperCase() || 'USER';
  const t = { ...base, name: pattern, pattern, scale: num(e.pscale ?? 1, 1, (v) => v > 0), angle: num((e.pangle || 0) * 180 / Math.PI, 0) };
  if (Array.isArray(e.patdef) && e.patdef.length) t.patdef = cleanLines(e.patdef);
  else if (!PATTERNS[pattern]) {
    // a file's own lines are already scaled and turned
    const lines = cleanLines(e.patlines);
    if (!lines) return { error: 'nopattern', why: pattern };
    Object.assign(t, { patdef: lines, scale: 1, angle: 0 });
  }
  return { tool: t };
}

function cleanLines(v) {
  if (!Array.isArray(v) || !v.length || v.length > 1000) return null;
  const out = [];
  for (const f of v) {
    if (!f || typeof f !== 'object' || ![f.angle, f.x, f.y, f.dx, f.dy].every((n) => num(n, null) !== null)) return null;
    const dashes = Array.isArray(f.dashes) ? f.dashes.slice(0, 100).filter((n) => num(n, null) !== null) : [];
    out.push({ angle: f.angle, x: f.x, y: f.y, dx: f.dx, dy: f.dy, dashes });
  }
  return out;
}

/** What HATCH keeps as its current settings (engine.hatch) for this tool; `own` = the layer and colour of the hatch it makes. */
export function hatchSettings(tool) {
  const own = {};
  if (tool.layer) own.layer = tool.layer;
  if (tool.color !== null && tool.color !== undefined && tool.pattern !== 'GRADIENT') own.color = tool.color;
  return { pattern: tool.pattern, scale: tool.scale, angle: tool.angle * Math.PI / 180, own, ...(tool.gradient ? { grad: tool.gradient } : {}), ...(tool.real ? { real: tool.real } : {}) };
}

// ---- command ----

export const commandTool = (name, macro) => ({ id: newId(), kind: 'command', name: clean(name) || clean(macro), macro: String(macro ?? '').slice(0, TP_LIMITS.macro) });

/** A tool from an object of the drawing (a block reference or a hatch). → { tool } | { error } */
export function toolFromEntity(doc, e) {
  if (e?.type === 'insert') return blockToolFromRef(doc, e);
  if (e?.type === 'hatch') return hatchToolFromEntity(doc, e);
  return { error: 'kind' };
}

// ---- cleaning, the file, merging ----

/** Untrusted → a tool, or null. `keepAsk` for what comes back from this computer's own storage. */
export function cleanTool(t, { keepAsk = false } = {}) {
  if (!t || typeof t !== 'object') return null;
  const id = idOk(t.id) ? t.id : newId();
  if (t.kind === 'command') {
    const macro = String(t.macro ?? '').slice(0, TP_LIMITS.macro);
    if (!macro.trim()) return null;
    return { id, kind: 'command', name: clean(t.name) || clean(macro), macro, ...(keepAsk && idOk(t.ask) ? { ask: t.ask } : {}) };
  }
  const layer = clean(t.layer, 255), look = layerLook(t.layerDef);
  const place = { layer, ...(look && look.name === layer ? { layerDef: look } : {}) };
  if (t.kind === 'block') {
    const r = checkDef(t.block, t.def);
    if (r.error) return null;
    return { id, kind: 'block', name: clean(t.name) || clean(t.block), block: t.block, def: r.def, ...place,
      scale: num(t.scale, 1, (v) => v > 0), rotation: num(t.rotation, 0), explode: t.explode === true };
  }
  if (t.kind === 'hatch') {
    const pattern = clean(t.pattern, 80);
    if (!pattern) return null;
    const out = { id, kind: 'hatch', name: clean(t.name) || pattern, pattern, ...place, color: color(t.color), scale: num(t.scale, 1, (v) => v > 0), angle: num(t.angle, 0) };
    if (pattern === 'GRADIENT') { const g = cleanGradient(t.gradient || {}); if (!g) return null; out.gradient = g; }
    else if (t.real) { if (!realProps(t.real) || realName(t.real) !== pattern) return null; out.real = JSON.parse(JSON.stringify(t.real)); }
    else if (t.patdef) { const l = cleanLines(t.patdef); if (!l) return null; out.patdef = l; }
    else if (pattern !== 'SOLID' && !PATTERNS[pattern]) return null;
    return out;
  }
  return null;
}

function cleanTabs(list, opts) {
  const tabs = [], ids = new Set();
  let count = 0, dropped = 0;
  const unique = (id) => { let v = idOk(id) && !ids.has(id) ? id : newId(); ids.add(v); return v; };
  for (const tab of (Array.isArray(list) ? list : []).slice(0, TP_LIMITS.tabs)) {
    if (!tab || typeof tab !== 'object') { dropped++; continue; }
    const out = { id: unique(tab.id), name: clean(tab.name) || '?', tools: [] };
    for (const raw of Array.isArray(tab.tools) ? tab.tools : []) {
      const tool = count < TP_LIMITS.tools ? cleanTool(raw, opts) : null;
      if (!tool) { dropped++; continue; }
      count++;
      tool.id = unique(tool.id);
      out.tools.push(tool);
    }
    tabs.push(out);
  }
  return { tabs, dropped };
}

/** What this computer's storage holds → { data, dropped }. */
export function cleanSet(raw) {
  const data = emptySet();
  if (!raw || typeof raw !== 'object' || raw.format !== TP_FORMAT) return { data, dropped: 0 };
  const { tabs, dropped } = cleanTabs(raw.tabs, { keepAsk: true });
  data.tabs = tabs;
  data.size = TP_SIZES.includes(raw.size) ? raw.size : 'large';
  data.open = raw.open === true;
  data.active = tabs.some((x) => x.id === raw.active) ? raw.active : tabs[0]?.id || '';
  return { data, dropped };
}

/** The file's text: all tabs, or only those named. */
export function exportSet(data, tabIds = null) {
  const tabs = data.tabs.filter((x) => !tabIds || tabIds.includes(x.id)).map((x) => ({ id: x.id, name: x.name, tools: x.tools.map((tl) => { const c = { ...tl }; delete c.ask; return c; }) }));
  return JSON.stringify({ format: TP_FORMAT, version: TP_VERSION, tabs }) + '\n';
}

/** A file's text → { tabs, dropped, commands } | { error: 'large' | 'format' | 'newer' | 'empty' }. */
export function readSet(text) {
  if (typeof text !== 'string' || text.length > TP_LIMITS.chars) return { error: 'large' };
  let v;
  try { v = JSON.parse(text.replace(/^﻿/, '')); } catch { return { error: 'format' }; }
  if (!v || typeof v !== 'object' || v.format !== TP_FORMAT || !Number.isInteger(v.version) || v.version < 1) return { error: 'format' };
  if (v.version > TP_VERSION) return { error: 'newer', version: v.version };
  const { tabs, dropped } = cleanTabs(v.tabs, { keepAsk: false });
  if (!tabs.length) return { error: 'empty' };
  return { tabs, dropped, commands: tabs.reduce((n, x) => n + x.tools.filter((tl) => tl.kind === 'command').length, 0) };
}

/** Mark every command tool of one imported file: it is asked about before the first one runs. */
export function markImported(tabs) {
  const batch = newId();
  for (const tab of tabs) for (const tl of tab.tools) if (tl.kind === 'command') tl.ask = batch;
  return batch;
}
/** The person said yes (or the command is now their own text): the file's other command tools no longer ask. */
export function trustBatch(data, batch) {
  for (const tab of data.tabs) for (const tl of tab.tools) if (tl.ask === batch) delete tl.ask;
}
export const batchCount = (data, batch) => data.tabs.reduce((n, x) => n + x.tools.filter((tl) => tl.ask === batch).length, 0);

/** Two tools that do the same thing under the same name. */
const sig = (tl) => { const c = { ...tl }; delete c.id; delete c.ask; return JSON.stringify(c, Object.keys(flat(c)).sort()); };
const flat = (o, keys = {}) => { if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (!Array.isArray(o)) keys[k] = 1; flat(v, keys); } return keys; };

/**
 * Add imported tabs to the set. A tab of a name already there takes the new tools; a tool that is there already is left alone;
 * another tool of the same name comes in as "name (2)". → { added, same, first (the first tab that got a tool) }
 */
export function mergeTabs(data, tabs) {
  let added = 0, same = 0, first = '';
  const ids = new Set(data.tabs.flatMap((x) => [x.id, ...x.tools.map((tl) => tl.id)]));
  const fresh = (id) => { const v = ids.has(id) ? newId() : id; ids.add(v); return v; };
  for (const tab of tabs) {
    let to = data.tabs.find((x) => x.name.toLowerCase() === tab.name.toLowerCase());
    if (!to) { if (data.tabs.length >= TP_LIMITS.tabs) continue; to = { id: fresh(tab.id), name: tab.name, tools: [] }; data.tabs.push(to); }
    const have = new Set(to.tools.map(sig));
    for (const tl of tab.tools) {
      if (have.has(sig(tl))) { same++; continue; }
      to.tools.push({ ...tl, id: fresh(tl.id), name: uniqueName(to.tools.map((x) => x.name), tl.name) });
      added++;
      first ||= to.id;
    }
  }
  return { added, same, first };
}

// ---- pictures (blockthumb.js draws them) ----

/** → { d, solid? (a filled square of this colour) } | null (a command: the panel shows an icon). */
export function toolThumb(tool, size = 64) {
  if (tool.kind === 'block') return blockThumb(new Map(tool.def.blocks.map((b) => [b.name, b])), tool.block, { size });
  if (tool.kind !== 'hatch') return null;
  const square = (s) => ({ type: 'poly', closed: true, pts: [{ x: 0, y: 0 }, { x: s, y: 0 }, { x: s, y: s }, { x: 0, y: s }] });
  if (tool.pattern === 'SOLID' || tool.pattern === 'GRADIENT') return { ...entitiesThumb([square(1)], new Map(), { size }), solid: tool.gradient?.c1 || (typeof tool.color === 'string' ? tool.color : '') || 'currentColor' };
  const own = tool.real ? realProps(tool.real)?.patdef : tool.patdef;
  const e = { type: 'hatch', pattern: tool.pattern, pscale: 1, pangle: tool.angle * Math.PI / 180, piso: true, ...(own ? { patdef: own } : {}) };
  // a square a few line spacings wide, whatever size the pattern is drawn at
  const gaps = (own || PATTERNS[tool.pattern]?.lines || []).map((f) => Math.abs(f.dy)).filter((v) => v > 0).sort((a, b) => a - b);
  const side = (gaps[Math.floor(gaps.length / 2)] || 3) * 7;
  e.loops = [[0, 0, side, 0, side, side, 0, side]];
  const edge = [[0, 0, side, 0], [side, 0, side, side], [side, side, 0, side], [0, side, 0, 0]].map(([x1, y1, x2, y2]) => ({ k: 'L', x1, y1, x2, y2 }));
  const lines = (hatchLines(e, null) || []).slice(0, 1500);
  return { ...primsPath([...edge, ...lines], size) };
}
