/* SPDX-License-Identifier: Apache-2.0 */
/**
 * outlines-cmd.js — READYOUTLINE (MW.307): a star, heart, arrow, gear outline, slot, cross, ring or tag drawn from typed sizes, with a corner
 * radius, as ordinary closed polylines on the current layer. The shapes are outlines.js.
 *   READYOUTLINE (ROL)    a small dialog (shape, sizes, corner radius, with a live preview), then the click where it goes (the preview follows)
 *   -READYOUTLINE         the same at the command line: the shape, each size, the radius, then the point
 * One undo step. The last sizes of each shape are remembered (this window, and this browser). DOM-free except askDialog().
 */
import { t } from './i18n.js';
import { unitWord } from './blockcopy.js';
import { commandRegistry } from './commands.js';
import { parseLength, mmPerDrawingUnit } from './units.js';
import { SHAPES, shapeOf, defaults, build, sample } from './outlines.js';

const STORE = 'cc-outlines';
const def = commandRegistry.add, opt = commandRegistry.option;
const num = (v) => String(Math.round(Number(v) * 1e5) / 1e5);
const mmOf = (doc) => mmPerDrawingUnit(doc.meta?.lunits, doc.meta?.units) || 1;

function remembered(c) {
  if (c.engine.outlineKept) return c.engine.outlineKept;
  try { return JSON.parse(globalThis.localStorage?.getItem(STORE) || 'null'); } catch { return null; }
}
function remember(c, state) {
  c.engine.outlineKept = { mm: mmOf(c.doc), ...state };
  try { globalThis.localStorage?.setItem(STORE, JSON.stringify(c.engine.outlineKept)); } catch { /* kept for this window */ }
}
/** The sizes to start from for a shape, in the drawing's units: the last ones (converted when the drawing's units changed), else the defaults. */
export function startSizes(doc, id, kept) {
  const mm = mmOf(doc), base = defaults(id, mm), k = kept?.sizes?.[id];
  if (!k) return base;
  const from = kept.mm > 0 ? kept.mm : 1, out = { ...base };
  for (const f of shapeOf(id).fields) { const v = Number(k[f.key]); if (Number.isFinite(v) && v >= 0) out[f.key] = f.kind === 'int' ? v : (v * from) / mm; }
  return out;
}
export function startRadius(doc, id, kept) {
  const r = Number(kept?.radius?.[id]);
  return Number.isFinite(r) && r >= 0 ? (r * (kept.mm > 0 ? kept.mm : 1)) / mmOf(doc) : 0;
}

/** Why a shape was refused, in words. */
export function outlineError(r, radius) {
  const v = r.vars || {};
  return t('outline.err.' + r.code, { ...v, max: v.max !== undefined ? num(Math.floor(v.max * 1e4) / 1e4) : '', radius: Number.isFinite(radius) ? num(radius) : '' });
}
/** The polylines of a built shape with its center at `at` (a click). */
export function outlineEntities(res, at, style = {}) {
  return res.loops.map((loop) => ({ type: 'poly', closed: true, color: null, ...style, pts: loop.map((p) => ({ x: at.x + p.x, y: at.y + p.y, b: p.b || 0 })) }));
}
/** Make it in one undo step → the new ids. */
export function placeOutline(doc, res, at) {
  const style = { layer: doc.current?.layer || '0', color: doc.current?.color ?? null, ...(doc.currentStyle ? doc.currentStyle() : {}) };
  return doc.change('READYOUTLINE', () => outlineEntities(res, at, style).map((e) => doc.add(e).id));
}

/** The dialog → { id, sizes, radius } or null. */
function askDialog(c, start) {
  const mm = mmOf(c.doc), lunits = c.doc.meta?.lunits, units = c.doc.meta?.units;
  return new Promise((resolve) => {
    const h = (tag, props = {}, ...kids) => {
      const e = document.createElement(tag);
      for (const [k, v] of Object.entries(props)) { if (k === 'dataset') Object.assign(e.dataset, v); else if (k === 'className' || k === 'value' || k === 'id') e[k] = v; else e.setAttribute(k, v); }
      e.append(...kids.filter((x) => x !== null));
      return e;
    };
    const field = 'width:100%;min-width:0';
    let id = start.id;
    const sizes = {}, radii = { ...start.radii };
    for (const s of SHAPES) sizes[s.id] = { ...start.sizes[s.id] };
    const shapeSel = h('select', { className: 'field-cc', style: field, dataset: { ol: 'shape' } }, ...SHAPES.map((s) => h('option', { value: s.id }, t('outline.shape.' + s.id))));
    shapeSel.value = id;
    const grid = h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(9rem,1fr));gap:.5rem' });
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('style', 'width:100%;height:12rem;background:var(--sheet);border:var(--pen-1) solid var(--line);border-radius:var(--radius)');
    svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', t('outline.preview')); svg.dataset.olPreview = '';
    const warn = h('p', { style: 'margin:0;color:var(--bs-danger,#b02a37)', role: 'alert', dataset: { olError: '' } });
    const info = h('p', { className: 'cc-note', style: 'margin:0', dataset: { olInfo: '' } });
    const note = h('p', { className: 'cc-note', style: 'margin:0' }, t('outline.note', { units: unitWord(units) || t('outline.units.none') }));
    const cancel = h('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { ol: 'cancel' } }, t('outline.cancel'));
    const okb = h('button', { type: 'submit', className: 'btn-plot btn-sm-cc', dataset: { ol: 'ok' } }, t('outline.ok'));
    const form = h('form', { method: 'dialog', novalidate: '' },
      h('div', { className: 'cc-plot-head dlg-head-cc' }, h('h2', { className: 'cc-h', id: 'cc-ol-title' }, t('outline.title'))),
      h('div', { style: 'display:grid;gap:.6rem;padding:.75rem;overflow:auto;max-height:calc(100vh - 10rem)' }, h('label', { style: 'display:grid;gap:.15rem' }, h('span', {}, t('outline.shape')), shapeSel), grid, svg, info, warn, note),
      h('div', { className: 'cc-plot-foot dlg-foot-cc' }, cancel, okb));
    const dlg = h('dialog', { className: 'cc-dialog', style: 'width:min(40rem,calc(100vw - 2rem))', 'aria-labelledby': 'cc-ol-title', dataset: { outlines: '' } }, form);
    let inputs = {}, now = null, rebuilding = false;
    const fieldsOf = () => [...shapeOf(id).fields, ...(shapeOf(id).rounds ? [{ key: 'radius', kind: 'len' }] : [])];
    const rebuild = () => {
      rebuilding = true;   // removing a focused field fires its change event: nothing is read meanwhile
      grid.replaceChildren(); inputs = {};
      for (const f of fieldsOf()) {
        const v = f.key === 'radius' ? radii[id] : sizes[id][f.key];
        const inp = h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', spellcheck: 'false', className: 'field-cc', style: field, value: num(v), dataset: { ol: f.key } });
        inputs[f.key] = inp;
        grid.append(h('label', { style: 'display:grid;gap:.15rem' }, h('span', {}, t('outline.field.' + f.key)), inp));
      }
      rebuilding = false;
    };
    const read = () => {
      const s = {}; let radius = 0;
      for (const f of fieldsOf()) {
        const e = inputs[f.key], stored = f.key === 'radius' ? radii[id] : sizes[id][f.key];
        if (!e) { if (f.key === 'radius') radius = stored; else s[f.key] = stored; continue; }   // (a field being rebuilt: its stored value)
        const raw = e.value.trim().replace(/^(\d*),(\d+)$/, '$1.$2');
        const v = e.value === num(stored) ? stored : f.kind === 'int' ? (/^\d+$/.test(raw) ? Number(raw) : NaN) : parseLength(raw, lunits, units);
        const val = v === null ? NaN : v;
        if (f.key === 'radius') { radius = val; radii[id] = val; } else { s[f.key] = val; sizes[id][f.key] = val; }
      }
      return { s, radius };
    };
    const draw = () => {
      if (rebuilding) return;
      const { s, radius } = read();
      const r = Number.isNaN(radius) ? { ok: false, code: 'number' } : build(id, s, radius);
      now = r.ok ? { id, sizes: s, radius, res: r } : null;
      okb.disabled = !r.ok;
      warn.textContent = r.ok ? '' : outlineError(r, radius);
      info.textContent = r.ok ? (id === 'gear' ? t('outline.note.gear') : !shapeOf(id).rounds ? t('outline.note.nocorners') : '') : '';
      svg.replaceChildren();
      if (!r.ok) return;
      const pad = Math.max(r.width, r.height) * 0.08;
      svg.setAttribute('viewBox', `${-r.width / 2 - pad} ${-r.height / 2 - pad} ${r.width + 2 * pad} ${r.height + 2 * pad}`);
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', r.loops.map((l) => 'M' + sample(l).map((p) => p.x + ' ' + -p.y).join('L') + 'Z').join(' '));
      path.setAttribute('fill', 'none'); path.setAttribute('stroke', 'currentColor'); path.setAttribute('stroke-width', '1.5'); path.setAttribute('vector-effect', 'non-scaling-stroke');
      svg.append(path);
    };
    let done = false;
    const end = (v) => { if (done) return; done = true; dlg.close(); dlg.remove(); resolve(v); };
    shapeSel.addEventListener('change', () => { read(); id = shapeSel.value; rebuild(); draw(); });
    grid.addEventListener('input', draw);
    grid.addEventListener('change', draw);
    cancel.addEventListener('click', () => end(null));
    dlg.addEventListener('cancel', () => end(null));
    form.addEventListener('submit', (ev) => { ev.preventDefault(); draw(); if (now) end({ ...now, sizesAll: sizes, radii }); });
    dlg.addEventListener('keydown', (e) => e.stopPropagation());
    document.body.appendChild(dlg);
    rebuild(); draw();
    dlg.showModal();
    shapeSel.focus();
  });
}

const kw = (k) => String(typeof k === 'string' ? k : k?.option || '').toUpperCase();

async function run(c, dialog) {
  const kept = remembered(c), mm = mmOf(c.doc);
  const sizesAll = {}, radii = {};
  for (const s of SHAPES) { sizesAll[s.id] = startSizes(c.doc, s.id, kept); radii[s.id] = startRadius(c.doc, s.id, kept); }
  let id = SHAPES.some((s) => s.id === kept?.id) ? kept.id : 'star', res = null;
  const useDialog = dialog && typeof document !== 'undefined' && !!document.body && !c.host.headless;
  if (useDialog) {
    const got = await askDialog(c, { id, sizes: sizesAll, radii });
    c.host.focusCommandLine?.();
    if (!got) { c.print(t('outline.cancelled')); return; }
    id = got.id; Object.assign(sizesAll, got.sizesAll); Object.assign(radii, got.radii); res = got.res;
  } else {
    const opts = SHAPES.map((s) => { const l = t('outline.shape.' + s.id); return { key: s.id.toUpperCase(), label: l, en: l }; });
    const k = await c.keyword(t('outline.prompt.shape'), { options: opts, default: id.toUpperCase() });
    const pick = SHAPES.find((s) => s.id === kw(k).toLowerCase() || s.id.startsWith(kw(k).toLowerCase()));
    if (!pick) return;
    id = pick.id;
    for (const f of pick.fields) {
      const v = await c.number(t('outline.field.' + f.key), { default: sizesAll[id][f.key], ...(f.kind === 'len' ? { length: true } : {}) });
      if (Number.isFinite(v)) sizesAll[id][f.key] = v;
    }
    if (pick.rounds) { const v = await c.number(t('outline.ask.radius'), { default: radii[id], length: true }); if (Number.isFinite(v) && v >= 0) radii[id] = v; }
    res = build(id, sizesAll[id], radii[id]);
    if (!res.ok) { c.print(outlineError(res, radii[id])); return; }
  }
  c.preview((cur) => (cur ? outlineEntities(res, cur) : []));
  const p = await c.point(t('outline.prompt.point'));
  c.preview(null);
  if (!p || p.option) return;
  const ids = placeOutline(c.doc, res, p);
  remember(c, { id, sizes: Object.fromEntries(Object.entries(sizesAll).map(([k, v]) => [k, { ...v }])), radius: { ...radii } });
  c.print(t('outline.done', { shape: t('outline.shape.' + id).toLowerCase(), width: num(res.width), height: num(res.height) }));
  c.host.redraw?.();
  return ids;
}
def('READYOUTLINE', ['ROL'], (c) => run(c, true), { noRepeat: true, help: () => t('outline.help') });
def('-READYOUTLINE', [], (c) => run(c, false), { noRepeat: true, help: () => t('outline.help') });
void opt;
