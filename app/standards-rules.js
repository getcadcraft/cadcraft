/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: these messages go to an assistant (drawing_check), not to a person; a person reads standards-ui.js. */
/**
 * standards-rules.js — the rule check of a drawing (AGENTS-SPEC §5.3), DOM-free. The assistant tool drawing_check
 * (agents.js) and the headless core call checkDrawing; moved here from agents.js by MW.240 with its output unchanged.
 */
import { unitsOf, LUNITS } from './units.js';

const obj = (properties, required = []) => ({ type: 'object', properties, required, additionalProperties: false });
export const RULES_SCHEMA = { type: 'object', properties: {
  layers: obj({ allowed: { type: 'array', items: { type: 'string', maxLength: 255 }, maxItems: 500 }, required: { type: 'array', items: { type: 'string', maxLength: 255 }, maxItems: 500 }, noObjectsOn: { type: 'array', items: { type: 'string', maxLength: 255 }, maxItems: 50 } }),
  objects: obj({ colorByLayer: { type: 'boolean' }, linetypeByLayer: { type: 'boolean' }, lineweightByLayer: { type: 'boolean' }, textHeights: { type: 'array', items: { type: 'number' }, maxItems: 50 }, textStyles: { type: 'array', items: { type: 'string', maxLength: 255 }, maxItems: 50 } }),
  blocks: obj({ noUnused: { type: 'boolean' } }),
  units: obj({ lunits: { type: 'integer', minimum: 1, maximum: 5 }, insunits: { type: 'string', maxLength: 40 } }),
}, additionalProperties: false };

export function checkDrawing(doc, rules = {}) {
  const findings = [];
  const add = (rule, severity, message, ids = []) => findings.push({ rule, severity, message, ids: ids.slice(0, 200), count: ids.length });
  const matcher = (list) => (list || []).map((p) => { const m = /^\/(.*)\/([i]*)$/.exec(String(p)); return m ? (n) => new RegExp(m[1], m[2]).test(n) : (n) => n.toLowerCase() === String(p).toLowerCase(); });
  const all = [...doc.model.values(), ...(doc.layouts || []).flatMap((l) => [...l.entities.values()])];
  const L = rules.layers || {};
  if (L.allowed) {
    const ok = matcher(L.allowed.concat(['0']));
    for (const l of doc.layers.values()) if (!ok.some((f) => f(l.name))) add('layers.allowed', 'error', 'Layer "' + l.name + '" is not in the allowed list.', all.filter((e) => e.layer === l.name).map((e) => e.id));
  }
  for (const r of L.required || []) if (![...doc.layers.keys()].some((n) => n.toLowerCase() === String(r).toLowerCase())) add('layers.required', 'error', 'Layer "' + r + '" is missing.');
  for (const r of L.noObjectsOn || []) {
    const ids = all.filter((e) => String(e.layer).toLowerCase() === String(r).toLowerCase()).map((e) => e.id);
    if (ids.length) add('layers.noObjectsOn', 'error', ids.length + ' object' + (ids.length === 1 ? ' is' : 's are') + ' on layer "' + r + '".', ids);
  }
  const O = rules.objects || {};
  if (O.colorByLayer) { const ids = all.filter((e) => e.color !== null && e.color !== undefined && e.type !== 'viewport').map((e) => e.id); if (ids.length) add('objects.colorByLayer', 'error', ids.length + ' object(s) have their own color instead of ByLayer.', ids); }
  if (O.linetypeByLayer) { const ids = all.filter((e) => e.lt && !/^bylayer$/i.test(e.lt)).map((e) => e.id); if (ids.length) add('objects.linetypeByLayer', 'error', ids.length + ' object(s) have their own linetype.', ids); }
  if (O.lineweightByLayer) { const ids = all.filter((e) => e.lw !== undefined && e.lw !== null && e.lw !== -1).map((e) => e.id); if (ids.length) add('objects.lineweightByLayer', 'error', ids.length + ' object(s) have their own lineweight.', ids); }
  if (O.textHeights) {
    const okH = O.textHeights.map(Number);
    const ids = all.filter((e) => (e.type === 'text' || e.type === 'mleader') && Number.isFinite(e.h) && !okH.some((h) => Math.abs(h - e.h) <= 1e-6 * Math.max(1, h))).map((e) => e.id);
    if (ids.length) add('objects.textHeights', 'error', ids.length + ' text(s) use a height not in ' + okH.join(', ') + '.', ids);
  }
  if (O.textStyles) {
    const okS = matcher(O.textStyles);
    const ids = all.filter((e) => e.type === 'text' && e.style && !okS.some((f) => f(e.style))).map((e) => e.id);
    if (ids.length) add('objects.textStyles', 'error', ids.length + ' text(s) use a style not in the list.', ids);
  }
  if (rules.blocks?.noUnused) {
    const used = new Set();
    const walk = (ents) => { for (const e of ents) if (typeof e.block === 'string') used.add(e.block); };   // references, and the blocks dimensions draw from
    walk(all);
    for (const bk of doc.blocks.values()) walk(bk.entities || []);
    for (const bk of doc.blocks.values()) if (!/^[*_]/.test(bk.name) && !used.has(bk.name)) add('blocks.noUnused', 'warning', 'Block "' + bk.name + '" is defined but not used.');
  }
  if (rules.units) {
    const u = unitsOf(doc.meta);
    if (rules.units.lunits !== undefined && +rules.units.lunits !== u.lunits) add('units.lunits', 'error', 'The length format is ' + LUNITS[u.lunits] + ', not ' + (LUNITS[+rules.units.lunits] || rules.units.lunits) + '.');
    if (rules.units.insunits !== undefined && String(rules.units.insunits).toLowerCase() !== String(doc.meta.units || 'unitless').toLowerCase()) add('units.insunits', 'error', 'The drawing units are ' + (doc.meta.units || 'unitless') + ', not ' + rules.units.insunits + '.');
  }
  return { ok: !findings.some((f) => f.severity === 'error'), findings };
}
