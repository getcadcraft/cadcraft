/* SPDX-License-Identifier: Apache-2.0 */
/**
 * boxjoint-cmd.js — BOXJOINT (MW.241): the flat panels of a laser-cut box with finger joints. The geometry is boxjoint.js.
 *   BOXJOINT    a dialog (sizes, thickness, finger width, kerf, fit, kind, with a preview), then the place of the lower-left corner
 *   -BOXJOINT   the same at the command line: options Width, Depth, Height, Measure, Thickness, Finger, Kerf, Fit, Type, then the point
 * Made in one undo step: closed polylines on the layer BOX, each panel's name as text on the layer BOX-TEXT (text is not sent to
 * a laser). The values are remembered (this window, and this browser). DOM-free except askDialog().
 */
import { t } from './i18n.js';
import { unitWord } from './blockcopy.js';
import { commandRegistry } from './commands.js';
import { parseLength, mmPerDrawingUnit } from './units.js';
import { boxPanels, layoutRow, defaultSpec, KINDS, FITS } from './boxjoint.js';

export const CUT_LAYER = 'BOX', TEXT_LAYER = 'BOX-TEXT';
const STORE = 'cc-boxjoint';
const LENGTHS = ['width', 'depth', 'height', 'thickness', 'finger', 'kerf'];
const def = commandRegistry.add;
const num = (v) => String(Math.round(Number(v) * 1e4) / 1e4);
const mmOf = (doc) => mmPerDrawingUnit(doc.meta?.lunits, doc.meta?.units) || 1;

/** The values to start from, in the drawing's units. */
export function startSpec(doc, kept) {
  const mm = mmOf(doc);
  const base = mm === 25.4 ? { ...defaultSpec(), width: 4, depth: 2.5, height: 1.5, thickness: 0.125, finger: 0.3125 } : defaultSpec(mm);
  if (!kept?.spec) return base;
  const s = { ...base }, from = kept.mm > 0 ? kept.mm : 1;
  for (const k of LENGTHS) { const v = Number(kept.spec[k]); if (Number.isFinite(v) && v >= 0 && (v > 0 || k === 'kerf')) s[k] = from === mm ? v : (v * from) / mm; }
  if (KINDS.includes(kept.spec.kind)) s.kind = kept.spec.kind;
  if (kept.spec.fit in FITS) s.fit = kept.spec.fit;
  if (kept.spec.measure === 'inside') s.measure = 'inside';
  return s;
}
function remembered(c) {
  if (c.engine.boxKept) return c.engine.boxKept;
  try { return JSON.parse(globalThis.localStorage?.getItem(STORE) || 'null'); } catch { return null; }
}
function remember(c, spec) {
  c.engine.boxKept = { mm: mmOf(c.doc), spec: { ...spec } };
  try { globalThis.localStorage?.setItem(STORE, JSON.stringify(c.engine.boxKept)); } catch { /* storage off or full: kept for this window */ }
}

/** Why a recipe is refused, in words. */
export function boxError(r) {
  const v = { max: num(Math.floor((r.max || 0) * 1000) / 1000), min: num(r.min || 0), side: num(r.side || 0), axis: r.axis ? t('boxjoint.axis.' + r.axis) : '' };
  return t('boxjoint.err.' + r.error, v);
}
/** The fitted finger widths, one line. */
export function fingerLine(r) {
  const f = r.fingers, one = (x) => t('boxjoint.fingers.one', { f: num(x.f), n: x.n });
  return t(f.heightFront ? 'boxjoint.fingers.sliding' : 'boxjoint.fingers', { width: one(f.width), depth: one(f.depth), height: one(f.height), front: f.heightFront ? one(f.heightFront) : '' });
}
const gapFor = (s, mm) => Math.max(5 / mm, 2 * s.thickness);

/** The objects of a box with the lower-left corner of the first panel at (ox, oy). */
export function boxEntities(r, s, mm, ox = 0, oy = 0, { names = true } = {}) {
  const out = [];
  for (const p of layoutRow(r.panels, gapFor(s, mm))) {
    const x = ox + p.x;
    for (const loop of [p.outline, ...p.holes]) out.push({ type: 'poly', layer: CUT_LAYER, color: null, closed: true, pts: loop.map(([px, py]) => ({ x: x + px, y: oy + py, b: 0 })) });
    if (names) {
      const label = t('boxjoint.panel.' + p.id);
      const h = Math.min(5 / mm, p.h / 6, p.w / (label.length + 4));
      out.push({ type: 'text', layer: TEXT_LAYER, color: null, x: x + p.w / 2, y: oy + p.h / 2, h, rot: 0, s: label, ha: 'center', va: 'middle', wf: 1 });
    }
  }
  return out;
}
/** Make the box in one undo step → the new ids. */
export function placeBox(doc, r, s, at) {
  return doc.change('BOXJOINT', () => {
    for (const [name, color] of [[CUT_LAYER, 1], [TEXT_LAYER, 3]]) if (!doc.layers.has(name)) doc.addLayer({ name, color });
    return boxEntities(r, s, mmOf(doc), at.x, at.y).map((e) => doc.add(e).id);
  });
}

/** The dialog → the values, or null. */
function askDialog(c, spec) {
  const mm = mmOf(c.doc), lunits = c.doc.meta?.lunits, units = c.doc.meta?.units;
  return new Promise((resolve) => {
    const h = (tag, props = {}, ...kids) => {
      const e = document.createElement(tag);
      for (const [k, v] of Object.entries(props)) { if (k === 'dataset') Object.assign(e.dataset, v); else if (k === 'className' || k === 'value' || k === 'id') e[k] = v; else e.setAttribute(k, v); }
      e.append(...kids.filter((x) => x !== null));
      return e;
    };
    const field = 'width:100%;min-width:0';
    const row = (key, control) => h('label', { style: 'display:grid;gap:.15rem' }, h('span', {}, t('boxjoint.field.' + key)), control);
    const input = (key) => h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', spellcheck: 'false', className: 'field-cc', style: field, value: num(spec[key]), dataset: { box: key } });
    const select = (key, values) => {
      const e = h('select', { className: 'field-cc', style: field, dataset: { box: key } }, ...values.map((v) => h('option', { value: v }, t('boxjoint.' + key + '.' + v))));
      e.value = spec[key];
      return e;
    };
    const controls = { kind: select('kind', KINDS), measure: select('measure', ['outside', 'inside']), width: input('width'), depth: input('depth'), height: input('height'), thickness: input('thickness'), finger: input('finger'), kerf: input('kerf'), fit: select('fit', Object.keys(FITS)) };
    const grid = h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(9rem,1fr));gap:.5rem' }, ...Object.entries(controls).map(([k, e]) => row(k, e)));
    const SVG = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('style', 'width:100%;height:11rem;background:var(--sheet);border:var(--pen-1) solid var(--line);border-radius:var(--radius)');
    svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', t('boxjoint.preview'));
    svg.dataset.boxPreview = '';
    const info = h('p', { className: 'cc-note', style: 'margin:0', dataset: { boxFingers: '' } });
    const warn = h('p', { style: 'margin:0;color:var(--bs-danger,#b02a37)', role: 'alert', dataset: { boxError: '' } });
    const note = h('p', { className: 'cc-note', style: 'margin:0' }, t('boxjoint.note', { units: units ? unitWord(units) : t('boxjoint.units.none') }));
    const cancel = h('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { box: 'cancel' } }, t('boxjoint.cancel'));
    const ok = h('button', { type: 'submit', className: 'btn-plot btn-sm-cc', dataset: { box: 'ok' } }, t('boxjoint.ok'));
    const form = h('form', { method: 'dialog', novalidate: '' },
      h('div', { className: 'cc-plot-head dlg-head-cc' }, h('h2', { className: 'cc-h', id: 'cc-box-title' }, t('boxjoint.title'))),
      h('div', { style: 'display:grid;gap:.6rem;padding:.75rem;overflow:auto;max-height:calc(100vh - 10rem)' }, grid, svg, info, warn, note),
      h('div', { className: 'cc-plot-foot dlg-foot-cc' }, cancel, ok));
    const dlg = h('dialog', { className: 'cc-dialog', style: 'width:min(44rem,calc(100vw - 2rem))', 'aria-labelledby': 'cc-box-title', dataset: { boxjoint: '' } }, form);

    let now = null;
    const read = () => {
      const s = {};
      for (const [k, e] of Object.entries(controls)) {
        if (!LENGTHS.includes(k)) { s[k] = e.value; continue; }
        const raw = e.value.trim().replace(/^(\d*),(\d+)$/, '$1.$2');   // a comma as the decimal mark
        // an untouched field keeps its exact value, not the rounded one it shows
        const v = e.value === num(spec[k]) ? spec[k] : parseLength(raw, lunits, units);
        s[k] = v === null ? NaN : v;
      }
      return s;
    };
    const draw = () => {
      const s = read(), r = boxPanels(s, mm);
      now = r.ok ? s : null;
      ok.disabled = !r.ok;
      warn.textContent = r.ok ? '' : boxError(r);
      info.textContent = r.ok ? fingerLine(r) : '';
      svg.replaceChildren();
      if (!r.ok) return;
      const row2 = layoutRow(r.panels, gapFor(s, mm));
      // two rows when the strip is long, so the fingers can be seen
      const half = Math.ceil(row2.length / 2), wide = (list) => list[list.length - 1].x + list[list.length - 1].w - list[0].x;
      const rows = [row2.slice(0, half), row2.slice(half)], gap = gapFor(s, mm);
      const topH = Math.max(...rows[0].map((p) => p.h)), botH = Math.max(...rows[1].map((p) => p.h));
      const W = Math.max(wide(rows[0]), wide(rows[1])), H = topH + gap + botH;
      svg.setAttribute('viewBox', `${-gap} ${-gap} ${W + 2 * gap} ${H + 2 * gap}`);
      rows.forEach((list, i) => {
        const x0 = list[0].x, base = i === 0 ? topH : H;
        for (const p of list) for (const loop of [p.outline, ...p.holes]) {
          const path = document.createElementNS(SVG, 'path');
          path.setAttribute('d', 'M' + loop.map(([px, py]) => (p.x - x0 + px) + ' ' + (base - py)).join('L') + 'Z');
          path.setAttribute('fill', 'none'); path.setAttribute('stroke', 'currentColor'); path.setAttribute('stroke-width', '1'); path.setAttribute('vector-effect', 'non-scaling-stroke');
          svg.append(path);
        }
      });
    };
    let done = false;
    const end = (v) => { if (done) return; done = true; dlg.close(); dlg.remove(); resolve(v); };
    grid.addEventListener('input', draw);
    grid.addEventListener('change', draw);
    cancel.addEventListener('click', () => end(null));
    dlg.addEventListener('cancel', () => end(null));
    form.addEventListener('submit', (ev) => { ev.preventDefault(); draw(); if (now) end(now); });
    dlg.addEventListener('keydown', (e) => e.stopPropagation());   // typing stays in the dialog
    document.body.appendChild(dlg);
    draw();
    dlg.showModal();
    controls.width.focus(); controls.width.select();
  });
}

const O = (key, word) => { const label = t(word); return { key, label, en: label }; };
const kw = (k) => String(typeof k === 'string' ? k : k?.option || '').toUpperCase();

async function run(c, dialog) {
  const mm = mmOf(c.doc);
  let s = startSpec(c.doc, remembered(c));
  const useDialog = dialog && typeof document !== 'undefined' && !!document.body && !c.host.headless;
  if (useDialog) {
    s = await askDialog(c, s);
    c.host.focusCommandLine?.();
    if (!s) { c.print(t('boxjoint.cancelled')); return; }
  }
  let at = null, r = null;
  for (;;) {
    r = boxPanels(s, mm);
    c.print(r.ok ? fingerLine(r) : boxError(r));
    c.preview((cur) => (r.ok && cur ? boxEntities(r, s, mm, cur.x, cur.y, { names: false }) : []));
    const options = useDialog ? [] : [O('W', 'boxjoint.opt.width'), O('D', 'boxjoint.opt.depth'), O('H', 'boxjoint.opt.height'), O('M', 'boxjoint.opt.measure'), O('T', 'boxjoint.opt.thickness'),
      O('F', 'boxjoint.opt.finger'), O('K', 'boxjoint.opt.kerf'), O('FI', 'boxjoint.opt.fit'), O('TY', 'boxjoint.opt.type')];
    const p = await c.point(t('boxjoint.prompt.point'), { options });
    if (!p) { c.preview(null); return; }
    if (!p.option) { if (!r.ok) continue; at = p; break; }
    const o = kw(p);
    const key = { W: 'width', D: 'depth', H: 'height', T: 'thickness', F: 'finger', K: 'kerf' }[o];
    if (key) {
      const v = await c.number(t('boxjoint.ask.' + key), { default: s[key], length: true });
      if (Number.isFinite(v) && v >= 0 && (v > 0 || key === 'kerf')) s = { ...s, [key]: v }; else c.print(t('boxjoint.err.number'));
    } else if (o === 'M') { s = { ...s, measure: s.measure === 'inside' ? 'outside' : 'inside' }; c.print(t('boxjoint.now.measure', { v: t('boxjoint.measure.' + s.measure) })); }
    else if (o === 'FI') {
      const v = kw(await c.keyword(t('boxjoint.ask.fit'), { options: [O('L', 'boxjoint.fit.loose'), O('S', 'boxjoint.fit.snug'), O('T', 'boxjoint.fit.tight')], default: s.fit[0].toUpperCase() }));
      const fit = { L: 'loose', S: 'snug', T: 'tight' }[v[0]];
      if (fit) s = { ...s, fit };
    } else if (o === 'TY') {
      const v = kw(await c.keyword(t('boxjoint.ask.kind'), { options: [O('C', 'boxjoint.kind.closed'), O('O', 'boxjoint.kind.open'), O('S', 'boxjoint.kind.sliding')], default: s.kind[0].toUpperCase() }));
      const kind = { C: 'closed', O: 'open', S: 'sliding' }[v[0]];
      if (kind) s = { ...s, kind };
    }
  }
  c.preview(null);
  const ids = placeBox(c.doc, r, s, at);
  remember(c, s);
  c.print(t('boxjoint.done', { n: r.panels.length, width: num(r.outer.W), depth: num(r.outer.D), height: num(r.outer.H) }));
  if (s.kerf > 0) c.print(t('boxjoint.kerf.warn', { kerf: num(s.kerf) }));
  const hidden = [CUT_LAYER, TEXT_LAYER].filter((n) => { const l = c.doc.layers.get(n); return l && (!l.on || l.frozen); });
  if (hidden.length) c.print(t('boxjoint.layer.hidden', { layers: hidden.join(', ') }));
  c.host.redraw?.();
  return ids;
}

def('BOXJOINT', [], (c) => run(c, true), { noRepeat: true, help: () => t('boxjoint.help') });
def('-BOXJOINT', [], (c) => run(c, false), { noRepeat: true, help: () => t('boxjoint.help') });
