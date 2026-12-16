/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — the thrown messages here are errors for add-on developers, never shown to people. */
/**
 * addons/api-strokes.js: api.strokes and api.linetypes for CadCraft add-ons (add-on API 1.8, 0.15 VX.8; docs/ADDONS-SPEC.md § 5.4 "Strokes").
 * An object's own line ends, corners and dash, kept with the object (extended data CADCRAFT_STROKE, lib/vectorfx/stroke.js) and drawn by the
 * renderer: the screen's 2D canvas, plots (PDF, SVG, the preview) and the clipboard's SVG. An object without it draws exactly as before.
 *
 *   api.strokes.get(idOrObject) → { cap?, join?, miterLimit?, dash?, dashOffset? } | null
 *   api.strokes.set(ids, { cap?, join?, miterLimit?, dash?, dashOffset? } | null) → how many objects changed     one undo step; a field set to null is taken away; null clears all
 *   api.linetypes.list() → [{ name, description, dash: [on, off, …] | null, builtin }]
 *   api.linetypes.define(name, dash, { description? }) → name        one undo step; dash in drawing units like api.strokes (an odd list is run twice)
 */
import { STROKE_APP, cleanStroke, strokeOf, withStroke } from '../vectorfx/stroke.js';
import { linetypeNames, patternOf, STANDARD } from '../linetypes.js';

const bad = (what) => { throw new Error('api.' + what); };
const CAPS = ['butt', 'round', 'square'], JOINS = ['miter', 'round', 'bevel'];
const NAME = /^[A-Za-z][A-Za-z0-9_-]{0,30}$/;

export function makeStrokesApi(ctx) {
  const doc = () => ctx.doc;
  const find = (x) => {
    const d = doc(), id = x && typeof x === 'object' ? x.id : x;
    const e = d.get(id);
    if (!e) bad('strokes: no object with id ' + id);
    return e;
  };
  const publicOf = (s) => {
    if (!s) return null;
    const o = {};
    if (s.cap) o.cap = s.cap;
    if (s.join) o.join = s.join;
    if (s.miter !== undefined) o.miterLimit = s.miter;
    if (s.dash) o.dash = s.dash.slice();
    if (s.offset !== undefined) o.dashOffset = s.offset;
    return o;
  };
  return {
    get(x) { const e = x && typeof x === 'object' && !doc().get(x.id) && x.type ? x : find(x); return publicOf(strokeOf(e)); },
    set(ids, spec) {
      const list = (Array.isArray(ids) || ids instanceof Set ? [...ids] : [ids]);
      if (!list.length) return 0;
      if (spec !== null) {
        if (!spec || typeof spec !== 'object' || Array.isArray(spec)) bad('strokes.set: (ids, { cap?, join?, miterLimit?, dash?, dashOffset? } | null)');
        if (spec.cap != null && !CAPS.includes(spec.cap)) bad('strokes.set: cap is one of ' + CAPS.join(', '));
        if (spec.join != null && !JOINS.includes(spec.join)) bad('strokes.set: join is one of ' + JOINS.join(', '));
        if (spec.miterLimit != null && !(Number(spec.miterLimit) >= 1 && Number(spec.miterLimit) <= 100)) bad('strokes.set: miterLimit is 1 to 100');
        if (spec.dash != null && !cleanStroke({ dash: spec.dash })) bad('strokes.set: dash is up to 16 numbers of 0 or more [on, off, …] with some gap in it');
        if (spec.dashOffset != null && !Number.isFinite(spec.dashOffset)) bad('strokes.set: dashOffset is a number');
      }
      const d = doc(), ents = list.map(find);
      let n = 0;
      d.change('STROKE', () => {
        for (const e of ents) {
          const next = withStroke(e, spec);
          if (JSON.stringify(next.xd || null) === JSON.stringify(e.xd || null)) continue;
          d.update(e.id, next); n++;
        }
      });
      if (n) ctx.redraw?.();
      return n;
    },
  };
}

export function makeLinetypesApi(ctx) {
  const doc = () => ctx.doc;
  const toDash = (pat) => { const o = []; for (let i = 0; i < pat.length; i += 2) { o.push(Math.abs(pat[i])); o.push(Math.abs(pat[i + 1] ?? 0)); } return o; };
  return {
    list() {
      const d = doc();
      return linetypeNames(d).map((name) => {
        const own = d.linetypes?.get?.(name);
        const pat = patternOf(d, name);
        return { name, description: own?.description || '', dash: pat ? toDash(pat) : null, builtin: !own && (name === 'Continuous' || !!STANDARD[name.toUpperCase()]) };
      });
    },
    define(name, dash, o = {}) {
      if (typeof name !== 'string' || !NAME.test(name) || /^(continuous|bylayer|byblock)$/i.test(name)) bad('linetypes.define: a name of letters, digits, _ and - (not Continuous, ByLayer or ByBlock)');
      const clean = cleanStroke({ dash });
      if (!clean || !clean.dash) bad('linetypes.define: dash is up to 16 numbers of 0 or more [on, off, …] with some gap in it');
      const d = clean.dash.length % 2 ? [...clean.dash, ...clean.dash] : clean.dash;
      const pattern = []; for (let i = 0; i < d.length; i += 2) { pattern.push(d[i]); pattern.push(-d[i + 1]); }
      if (!pattern.some((v) => v < 0)) bad('linetypes.define: the dash needs a gap');
      const dd = doc();
      const have = [...(dd.linetypes?.keys?.() || [])].find((k) => k.toUpperCase() === name.toUpperCase()) || name;
      dd.change('LINETYPE', () => dd.setStyle('linetypes', have, { name: have, description: String(o.description || '').slice(0, 80), pattern }));
      ctx.redraw?.();
      return have;
    },
  };
}
