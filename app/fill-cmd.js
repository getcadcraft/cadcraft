/* SPDX-License-Identifier: Apache-2.0 */
/**
 * fill-cmd.js — FILL and the Properties sections for fills and real-size hatches (0.12 PLAN2D.6). Engines: fill.js, hatch-real.js.
 *   SHAPEFILL (SFILL)    pick closed shapes (or use the selection), then Fill [None / Solid / Hatch / Brick / Timber]: each shape gets, changes or
 *                 loses the fill it owns (a linked hatch that selects, moves, reshapes and erases with it)
 *   Properties › Fill        on a closed polyline, rectangle, circle or ellipse: kind, pattern, scale, angle, brick and timber sizes
 *   Properties › Real size   on a hatch made at real size: bond, length, height, joint (or the timber sequence), as sizes, not a scale
 * installFill({ doc }) adds both sections (cadcraft.js calls it once; the sections' setters use the open drawing).
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { addSection } from './propdefs.js';
import { PATTERNS, patternNames } from './hatch.js';
import { isFillable, setFill, fillOf, ownerOf } from './fill.js';
import { realOf, withReal, defaultReal, cleanReal, BRICK_BONDS } from './hatch-real.js';
import { askFillStyle, mmPerUnit } from './fill-edit.js';

const def = commandRegistry.add;

def('SHAPEFILL', ['SFILL'], async (c) => {
  let ids = [...c.host.selection].filter((id) => isFillable(c.doc.get(id)));
  if (!ids.length) {
    const picked = await c.select(t('sfill.select'), { fresh: true });
    ids = [...picked].filter((id) => isFillable(c.doc.get(id)));
  }
  if (!ids.length) { c.print(t('sfill.none')); return; }
  const spec = await askFillStyle(c);
  let n = 0;
  c.doc.change('SHAPEFILL', () => {
    for (const id of ids) {
      const e = c.doc.get(id);
      if (!e || !c.doc.editable(e)) continue;
      setFill(c.doc, e, spec); n++;
    }
  });
  c.print(t('sfill.done', { n }));
}, { help: () => t('sfill.help') });

// ---------------------------------------------------------------- Properties

const KINDS = ['none', 'solid', 'pattern', 'brick', 'timber'];
const kindOf = (s) => (!s ? 'none' : s.kind === 'real' ? (s.real.kind === 'timber' ? 'timber' : 'brick') : s.kind);

/** The size fields of a real-size pattern: get(e) → params | null, put(e, params) writes them. */
function realDefs(get, put, label) {
  const L = (k) => label('real.' + k);
  const edit = (patch) => (e, v) => { const r = get(e); if (!r) return e; const next = patch(r, v); return cleanReal(next) ? put(e, { ...next, isDefault: false }) : e; };
  const isBrick = (e) => get(e)?.kind === 'brick', isTimber = (e) => get(e)?.kind === 'timber';
  return [
    { key: 'bond', kind: 'choice', label: L('bond'), when: isBrick, choices: () => BRICK_BONDS.map((b) => [b, t('sfill.bond.' + b)]), get: (e) => get(e).bond, set: edit((r, v) => ({ ...r, bond: v })) },
    { key: 'length', kind: 'len', label: L('length'), when: isBrick, get: (e) => get(e).length, set: edit((r, v) => ({ ...r, length: +v })) },
    { key: 'height', kind: 'len', label: L('height'), when: isBrick, get: (e) => get(e).height, set: edit((r, v) => ({ ...r, height: +v })) },
    { key: 'joint', kind: 'len', label: L('joint'), when: isBrick, get: (e) => get(e).joint, set: edit((r, v) => ({ ...r, joint: +v })) },
    { key: 'seq', kind: 'text', label: L('seq'), when: isTimber, get: (e) => get(e).seq.join(', '), set: edit((r, v) => ({ ...r, seq: String(v).split(/[\s,;]+/).filter(Boolean).map(Number) })) },
    { key: 'default', kind: 'ro', label: L('default'), when: (e) => !!get(e)?.isDefault, get: () => t('sfill.prop.real.defaultnote') },
  ];
}

let installed = false;
export function installFill({ doc }) {
  if (installed) return;
  installed = true;
  const L = (k) => t('sfill.prop.' + k);
  // a shape, or the fill it owns (selecting one selects both): the panel works on the shape either way
  const shapeOf = (e) => (isFillable(e) ? e : ownerOf(doc, e));
  const spec = (e) => { const s = shapeOf(e); return s ? fillOf(doc, s) : null; };
  const apply = (e, patch) => { const s = shapeOf(e); if (!s) return e; const cur = spec(s) || { kind: 'none' }; setFill(doc, s, { ...cur, ...patch }); return e; };   // the change is in the Properties undo step; the object itself is unchanged
  addSection({
    key: 'fill', label: L('sec'), types: null,
    defs: (ents) => {
      if (!ents.length || !ents.every((e) => !!shapeOf(e))) return [];
      const isK = (...ks) => (e) => ks.includes(kindOf(spec(e)));
      const real = (e) => spec(e)?.kind === 'real' ? spec(e).real : null;
      return [
        { key: 'kind', kind: 'choice', label: L('kind'), choices: () => KINDS.map((k) => [k, t('sfill.prop.kind.' + k)]), get: (e) => kindOf(spec(e)),
          set: (e, v) => {
            const cur = spec(e);
            if (v === 'none') return apply(e, { kind: 'none' });
            if (v === 'solid') return apply(e, { kind: 'solid' });
            if (v === 'pattern') return apply(e, { kind: 'pattern', pattern: cur?.pattern || 'ANSI31', scale: cur?.scale || 1, angle: cur?.angle || 0, real: undefined });
            const k = mmPerUnit(doc);
            return apply(e, { kind: 'real', real: cur?.real?.kind === v ? cur.real : defaultReal(v, k), angle: cur?.angle || 0 });
          } },
        { key: 'pattern', kind: 'choice', label: L('pattern'), when: isK('pattern'), choices: () => patternNames().map((n) => [n, n + ' — ' + t('hatch.pat.' + n.toLowerCase())]), get: (e) => spec(e).pattern, set: (e, v) => (PATTERNS[v] ? apply(e, { pattern: v, patdef: undefined }) : e) },
        { key: 'scale', kind: 'num', min: 1e-6, label: L('scale'), when: isK('pattern'), get: (e) => spec(e).scale, set: (e, v) => (+v > 0 ? apply(e, { scale: +v }) : e) },
        { key: 'angle', kind: 'ang', label: L('angle'), when: isK('pattern', 'brick', 'timber'), get: (e) => (spec(e).angle || 0) * 180 / Math.PI, set: (e, v) => apply(e, { angle: v * Math.PI / 180 }) },
        ...realDefs(real, (e, r) => apply(e, { kind: 'real', real: r }), (k) => L(k)).map((d) => ({ ...d, when: (e) => !!real(e) && (!d.when || d.when(e)) })),
      ];
    },
  });
  addSection({
    key: 'hatch-real', label: L('real.sec'), types: ['hatch'],
    defs: (ents) => (ents.length && ents.every((e) => realOf(e)) ? realDefs((e) => realOf(e), (e, r) => withReal(e, r), (k) => L(k)) : []),
  });
}
