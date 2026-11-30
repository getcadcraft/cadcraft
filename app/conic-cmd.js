/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conic-cmd.js — CONIC (0.12 DC.122): an exact conic arc (an ellipse, parabola or hyperbola piece) as ONE object. The engine is conic.js;
 * the object is a rational quadratic spline, so it is picked, snapped and saved like any spline and DWG / DXF hold a real rational SPLINE.
 *   CONIC (CON)   start point, end point, apex (where the tangents at the two ends meet), then rho (a number) or a point the curve passes through
 * Registers its command when imported; grips (start, apex, end, rho) and the Properties rows (kind, rho) are added by `installConic()` / on import.
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { gripHooks } from './geom.js';
import { addSection } from './propdefs.js';
import { makeConic, conicOf, withRho, conicGrips, conicGripMove, RHO_MIN, RHO_MAX } from './conic.js';

const def = commandRegistry.add, opt = commandRegistry.option;
const ent = (c, e) => ({ layer: c.doc.current.layer, color: c.doc.current.color, ...c.doc.currentStyle(), ...e });
const P = (p) => ({ x: p.x, y: p.y });
const fmt = (x) => String(Number(Number(x).toPrecision(5)));

def('CONIC', ['CON'], async (c) => {
  let rho = c.engine.conicRho >= RHO_MIN && c.engine.conicRho <= RHO_MAX ? c.engine.conicRho : 0.5;
  const p0 = await c.point(t('conic.start'));
  if (!p0 || p0.option) return;
  const p2 = await c.point(t('conic.end'), { base: P(p0) });
  if (!p2 || p2.option) return;
  if (Math.hypot(p2.x - p0.x, p2.y - p0.y) < 1e-9) { c.print(t('conic.err.same')); return; }
  c.preview((cur) => { const r = makeConic(P(p0), P(cur), P(p2), { rho }); return r.spline ? [{ ...r.spline, ghost: true }] : []; });
  const ap = await c.point(t('conic.apex'), { base: P(p0) });
  if (!ap || ap.option) { c.preview(null); return; }
  const first = makeConic(P(p0), P(ap), P(p2), { rho });
  if (first.error === 'same' || first.error === 'collinear') { c.preview(null); c.print(t('conic.err.' + first.error)); return; }   // nothing to ask about
  for (;;) {
    c.preview((cur) => { const r = makeConic(P(p0), P(ap), P(p2), { through: P(cur) }); const r2 = r.spline ? r : makeConic(P(p0), P(ap), P(p2), { rho }); return r2.spline ? [{ ...r2.spline, ghost: true }] : []; });
    const a = await c.point(t('conic.rho', { rho: fmt(rho) }), { base: P(ap), none: true, options: [opt('R', t('conic.rho.option'))] });
    if (a && a.option === 'R') {
      const v = await c.number(t('conic.rho.ask'), { default: rho });
      if (typeof v === 'number' && v >= RHO_MIN && v <= RHO_MAX) rho = v; else c.print(t('conic.rho.bad'));
      continue;
    }
    const r = a && !a.option ? makeConic(P(p0), P(ap), P(p2), { through: P(a) }) : makeConic(P(p0), P(ap), P(p2), { rho });
    if (!r.spline) { c.print(t('conic.err.' + r.error)); if (!a) { c.preview(null); return; } continue; }
    c.preview(null);
    c.engine.conicRho = a && !a.option ? undefined : rho;
    c.add(ent(c, r.spline));
    const k = conicOf(r.spline);
    c.print(t('conic.made', { kind: t('conic.kind.' + k.kind), rho: fmt(k.rho) }));
    return;
  }
}, { help: () => t('conic.help') });

gripHooks.add({ grips: (e) => (e.type === 'spline' ? conicGrips(e) : null), gripMove: (e, key, to) => (e.type === 'spline' ? conicGripMove(e, key, to) : null) });

let installed = false;
/** The Properties rows (after the language file is loaded: cadcraft.js calls it once; tests too). */
export function installConic() {
  if (installed) return;
  installed = true;
  addSection({
    key: 'conic', label: t('conic.prop.sec'), types: ['spline'],
    defs: (ents) => {
      if (!ents.length || ents.some((e) => !conicOf(e))) return [];
      return [
        { key: 'kind', kind: 'ro', label: t('conic.prop.kind'), get: (e) => t('conic.kind.' + conicOf(e).kind) },
        { key: 'rho', kind: 'num', min: RHO_MIN, max: RHO_MAX, label: t('conic.prop.rho'), get: (e) => conicOf(e).rho, set: (e, v) => withRho(e, v) },
      ];
    },
  });
}
