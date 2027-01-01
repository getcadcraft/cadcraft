/* SPDX-License-Identifier: Apache-2.0 */
/**
 * fill-edit.js — what RECTANG, PLINE and HATCH share for fills, real-size hatches and the 3-point rectangle (0.12 PLAN2D.6, PLAN2D.7).
 * It does not import commands.js (commands.js imports this); the commands of this lane are in fill-cmd.js.
 *
 *   fillOption() / rect3Option()        the option shown on the first-point prompt: F = Fill, 3P = 3-point rectangle
 *   askFillStyle(c) → spec              Fill [None / Solid / Hatch / Brick / Timber]: kept in c.engine.fillStyle for the next shapes
 *   currentFill(c) → spec | null        the fill the next closed shape gets (null = none)
 *   addFilledShape(c, shape)            add a shape; a closed one gets the current fill in the same undo step
 *   askRealSize(c, prev, kind) → params | null     the brick or timber sizes, in the drawing's units, defaults marked
 *   rect3(c, a, spec)                   the 3-point rectangle from its first corner a
 *   shapeLabel(c, a, b, text) → text entity  a length label by a preview segment, sized to the view (PLAN2D.7)
 */
import { t } from './i18n.js';
import { mmPerDrawingUnit } from './units.js';
import { PATTERNS, patternNames } from './hatch.js';
import { addShapeWithFill, isFillable } from './fill.js';
import { defaultReal, cleanReal, BRICK_BONDS, realName as realPatternName } from './hatch-real.js';
import { rect3 as rect3Points, segLabel } from './plan2d/aids.js';

const O = (key, label) => ({ key, label, en: label });
const kwOf = (k) => String(typeof k === 'string' ? k : k?.option || '').toUpperCase();
export const fillOption = () => ({ key: 'F', label: t('sfill.opt'), en: 'Fill' });
export const rect3Option = () => ({ key: '3P', label: t('sfill.opt.rect3'), en: '3Point' });

export function mmPerUnit(doc) {
  try { return mmPerDrawingUnit(doc.meta?.lunits ?? 2, doc.meta?.units ?? '') || 1; } catch { return 1; }
}

const fmtN = (c, v) => (c.engine?.fmtDistance ? c.engine.fmtDistance(v) : String(Math.round(v * 1e6) / 1e6));

/** Brick or timber sizes by the command line. The standard sizes are starting values, said so each time. */
export async function askRealSize(c, prev, kind) {
  const k = mmPerUnit(c.doc);
  const base = prev && prev.kind === kind ? prev : defaultReal(kind, k);
  if (kind === 'timber') {
    c.print(t('sfill.real.timber.note', { seq: base.seq.map((v) => fmtN(c, v)).join(', ') }));
    const text = String(await c.string(t('sfill.real.timber.ask'), { default: base.seq.join(', ') }) ?? '').trim() || base.seq.join(', ');   // Enter keeps the sizes shown
    const seq = text.split(/[\s,;]+/).filter(Boolean).map(Number);
    const out = cleanReal({ kind: 'timber', seq });
    if (!out) { c.print(t('sfill.real.timber.bad')); return null; }
    return { ...out, ...(text === base.seq.join(', ') && base.isDefault ? { isDefault: true } : {}) };
  }
  c.print(t('sfill.real.brick.note', { l: fmtN(c, base.length), h: fmtN(c, base.height), j: fmtN(c, base.joint) }));
  const bk = kwOf(await c.keyword(t('sfill.real.bond'), { options: BRICK_BONDS.map((b) => O(b[0].toUpperCase() === 'S' && b === 'stack' ? 'ST' : b[0].toUpperCase(), b[0].toUpperCase() + b.slice(1))), default: base.bond === 'stack' ? 'ST' : base.bond[0].toUpperCase() }));
  const bond = bk === 'ST' || bk === 'STACK' ? 'stack' : BRICK_BONDS.find((b) => b[0].toUpperCase() === bk[0]) || 'stretcher';
  const length = await c.distance(t('sfill.real.length'), { default: base.length });
  const height = await c.distance(t('sfill.real.height'), { default: base.height });
  const joint = await c.distance(t('sfill.real.joint'), { default: base.joint });
  const out = cleanReal({ kind: 'brick', bond, length, height, joint });
  if (!out) { c.print(t('sfill.real.brick.bad')); return null; }
  return { ...out, ...(base.isDefault && length === base.length && height === base.height && joint === base.joint ? { isDefault: true } : {}) };
}

const wordOf = (c, s) => {
  if (!s || s.kind === 'none') return t('sfill.word.none');
  if (s.kind === 'solid') return t('sfill.word.solid');
  if (s.kind === 'real') return s.real.kind === 'timber' ? t('sfill.word.timber') : t('sfill.word.brick', { bond: t('sfill.bond.' + s.real.bond) });
  return t('sfill.word.hatch', { pattern: s.pattern, scale: s.scale });
};
export const fillWord = (c, s = c.engine?.fillStyle) => wordOf(c, s);

export async function askFillStyle(c) {
  const E = c.engine, cur = E.fillStyle || { kind: 'none' };
  c.print(t('sfill.now', { what: wordOf(c, cur) }));
  const k = kwOf(await c.keyword(t('sfill.ask'), { options: [O('N', t('sfill.k.none')), O('S', t('sfill.k.solid')), O('H', t('sfill.k.hatch')), O('B', t('sfill.k.brick')), O('T', t('sfill.k.timber'))], default: cur.kind === 'solid' ? 'S' : cur.kind === 'pattern' ? 'H' : cur.kind === 'real' ? (cur.real.kind === 'timber' ? 'T' : 'B') : 'N' }));
  if (k === 'S') E.fillStyle = { kind: 'solid' };
  else if (k === 'H') {
    let name = cur.kind === 'pattern' ? cur.pattern : 'ANSI31';
    for (;;) {
      const v = String(await c.string(t('sfill.pattern'), { default: name }) ?? '').trim().toUpperCase();
      if (!v) break;
      if (v === '?') { c.print(patternNames().map((n) => n + ' — ' + t('hatch.pat.' + n.toLowerCase())).join('\n')); continue; }
      if (PATTERNS[v]) { name = v; break; }
      c.print(t('cmd.hatch.unknown', { name: v }));
    }
    const sc = await c.number(t('cmd.hatch.scale'), { default: cur.kind === 'pattern' ? cur.scale : 1 });
    E.fillStyle = { kind: 'pattern', pattern: name, scale: sc > 0 ? sc : 1, angle: 0 };
  } else if (k === 'B' || k === 'T') {
    const real = await askRealSize(c, cur.kind === 'real' ? cur.real : null, k === 'T' ? 'timber' : 'brick');
    if (real) E.fillStyle = { kind: 'real', real, angle: 0 };
  } else E.fillStyle = { kind: 'none' };
  c.print(t('sfill.now', { what: wordOf(c, E.fillStyle) }));
  return E.fillStyle;
}

export function currentFill(c) {
  const s = c.engine?.fillStyle;
  return s && s.kind !== 'none' ? s : null;
}

/** One undo step: the shape, and (when it is closed and a fill is set) its fill. */
export function addFilledShape(c, shape, label = 'ADD') {
  const spec = shape.closed || shape.type === 'circle' ? currentFill(c) : null;
  if (!spec) return c.add(shape);
  return addShapeWithFill(c.doc, shape, spec, label);
}

/** A length label for a preview: a text entity by the segment, about 14 pixels tall on screen whatever the zoom. */
export function shapeLabel(c, a, b, text, clear = 0) {
  const ext = c.host?.viewExtents?.();
  const H = ext ? (ext.maxY - ext.minY) : 0;
  const h = H > 0 ? H / 45 : Math.hypot(b.x - a.x, b.y - a.y) / 12;
  if (!(h > 0)) return null;
  const L = segLabel(a, b);
  const gap = h * 0.7 + clear;   // clear = how far the label stands off the line (half a wall's thickness)
  return { type: 'text', x: L.x + L.off.x * gap, y: L.y + L.off.y * gap, h, rot: L.rot, s: text, ha: 'center', va: 'middle', wf: 1 };
}

/** The 3-point rectangle: second point gives the length and angle, the third the width. `shown` = how the preview draws it. Returns the shape or null. */
export async function rect3(c, a, shown = (s) => s) {
  c.preview((cur) => [{ type: 'line', x1: a.x, y1: a.y, x2: cur.x, y2: cur.y }]);
  const b = await c.point(t('sfill.rect3.second'), { base: a });
  if (Math.hypot(b.x - a.x, b.y - a.y) < 1e-12) { c.print(t('cmd.rectang.rectangle_needs_width_height')); return null; }
  const make = (cur) => { const p = rect3Points(a, b, cur); return p ? { type: 'poly', closed: true, pts: p.map((q) => ({ x: q.x, y: q.y, b: 0 })) } : null; };
  c.preview((cur) => { const s = make(cur); return s ? [shown(s)] : [{ type: 'line', x1: a.x, y1: a.y, x2: b.x, y2: b.y }]; });
  const w = await c.point(t('sfill.rect3.third'), { base: b });
  c.preview(null);
  const shape = make(w);
  if (!shape) { c.print(t('cmd.rectang.rectangle_needs_width_height')); return null; }
  return shape;
}

export { isFillable };

/** HATCH's RealSize option: brick or timber at real size (S = the hatch settings: S.real, S.pattern). */
export async function askRealHatch(c, S) {
  const k = kwOf(await c.keyword(t('sfill.real.which'), { options: [O('B', t('sfill.k.brick')), O('T', t('sfill.k.timber')), O('O', t('sfill.real.off'))], default: S.real ? (S.real.kind === 'timber' ? 'T' : 'B') : 'B' }));
  if (k === 'O') { S.real = null; if (/^BRICK|^TIMBER$/.test(S.pattern)) S.pattern = 'ANSI31'; return; }
  const real = await askRealSize(c, S.real, k === 'T' ? 'timber' : 'brick');
  if (real) { S.real = real; S.pattern = realPatternName(real); }
}
