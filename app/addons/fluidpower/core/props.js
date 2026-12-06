/* SPDX-License-Identifier: Apache-2.0 */
/**
 * props.js: what the Properties panel shows for a selected fluid power part (FX.760). DOM-free.
 *   propDefs(ents, doc, { PARTS, t, system })  -> descriptors for api.props.section (docs/ADDONS-SPEC.md 5.4)
 * Values on the drawing are SI text; the panel shows bar, L/min, cm3/rev, mm, kg ... (or psi, gpm ... in the US choice) and converts back.
 * Each field's one-line meaning is the catalogue's own description plus its range in the units shown; a value outside the range is kept and
 * named by Check (the engine's validate), so a typed value is never silently changed.
 */
import { readMeta, attTag, extraTags, SCHED, LOAD_MASS, LOAD_FORCE, LOAD_INERTIA, LOAD_TORQUE, siText } from './blocks.js';
import { unitOf, toDisplay, toSI, fmt, parseNumber } from './units.js';
import { parseTable, tableText } from './fromdrawing.js';

const clean = (v, n = 80) => String(v ?? '').replace(/[\r\n]+/g, ' ').slice(0, n);
const put = (e, K, v) => ({ ...e, attrs: { ...(e.attrs || {}), [K]: clean(v, 400) } });

/** the medium of the drawing for the Properties list: the settings insert, else what the part types ask for */
export function mediumOfDoc(doc, PARTS) {
  let kind = '';
  for (const e of doc.space.values()) {
    if (e.type !== 'insert') continue;
    const m = readMeta(doc.blocks.get(e.block));
    if (m && m.role === 'settings') { kind = String(e.attrs?.MEDIUM || '').toLowerCase(); break; }
  }
  return kind === 'air' || kind === 'oil' ? kind : null;
}

/** the range text of a parameter in the units shown: "1 to 100 bar" */
export function rangeText(spec, system, t) {
  if (spec.type === 'enum') return spec.values.join(' / ');
  if (spec.type === 'bool') return '0 / 1';
  const u = unitOf(spec, system);
  const lo = spec.min === null ? null : fmt(toDisplay(spec, spec.min, system)), hi = spec.max === null ? null : fmt(toDisplay(spec, spec.max, system));
  return (lo !== null && hi !== null ? t('fluidpower.props.range.between', { lo, hi }) : lo !== null ? t('fluidpower.props.range.from', { lo }) : hi !== null ? t('fluidpower.props.range.upto', { hi }) : '') + (u.label ? ' ' + u.label : '');
}

export function propDefs(ents, doc, { PARTS, t, system = 'si' }) {
  if (!ents.length || !doc) return [];
  let type = null;
  for (const e of ents) {
    if (e.type !== 'insert') return [];
    const meta = readMeta(doc.blocks.get(e.block));
    if (!meta || meta.role !== 'part' || !PARTS[meta.part]) return [];
    if (type && type !== meta.part) return [];
    type = meta.part;
  }
  const def = PARTS[type], out = [];
  const said = (key, english) => { const s = t(key); return s && s !== key ? s : english; };   // the catalogue's own English is the fallback of the add-on's key
  const kind = mediumOfDoc(doc, PARTS) || (def.media.length === 1 ? def.media[0] : 'oil');
  out.push({ key: 'type', kind: 'ro', label: t('fluidpower.props.part'), get: () => t('fluidpower.part.' + type) });
  if (ents.length === 1) out.push({ key: 'tag', kind: 'text', max: 24, label: t('fluidpower.props.tag'), title: t('fluidpower.props.tag.tip'), get: (e) => String(e.attrs?.TAG ?? ''), set: (e, v) => put(e, 'TAG', String(v).replace(/[^A-Za-z0-9_-]/g, '')) });
  for (const p of def.params) {
    if (p.media && !p.media.includes(kind)) continue;
    const K = attTag(p.name), u = unitOf(p, system);
    const label = t('fluidpower.param.' + p.name) + (u.label && p.type !== 'enum' && p.type !== 'bool' ? ' (' + u.label + ')' : '');
    const tip = said('fluidpower.paramdesc.' + type + '.' + p.name, p.desc) + ' ' + t('fluidpower.props.range', { range: rangeText(p, system, t) });
    if (p.type === 'enum') {
      out.push({ key: p.name, kind: 'choice', label, title: tip, choices: () => p.values.map((v) => [v, t('fluidpower.enum.' + p.name + '.' + v)]),
        get: (e) => String(e.attrs?.[K] ?? p.default), set: (e, v) => put(e, K, v) });
    } else if (p.type === 'bool') {
      out.push({ key: p.name, kind: 'bool', label, title: tip, get: (e) => String(e.attrs?.[K] ?? p.default) === '1', set: (e, v) => put(e, K, v ? '1' : '0') });
    } else {
      out.push({ key: p.name, kind: 'text', max: 24, label, title: tip,
        get: (e) => { const raw = e.attrs?.[K]; const v = Number(raw); return raw === undefined || raw === '' || !Number.isFinite(v) ? String(raw ?? '') : fmt(toDisplay(p, v, system)); },
        set: (e, v) => { const x = parseNumber(v); return x === null ? e : put(e, K, siText(toSI(p, x, system))); } });
    }
  }
  if (ents.length === 1) {
    const tableField = (key, tag, labelKey, tipKey, unitSpec) => {
      const u = unitSpec ? unitOf(unitSpec, system) : { k: 1, label: '' };
      return { key, kind: 'text', max: 400, label: t(labelKey) + (u.label ? ' (' + u.label + ')' : ''), title: t(tipKey),
        get: (e) => { const tb = parseTable(e.attrs?.[tag]); return tb.error !== undefined ? String(e.attrs?.[tag] ?? '') : tableText(tb.points.map(([a, b]) => [a, b / u.k])); },
        set: (e, v) => { const tb = parseTable(v); return tb.error !== undefined ? e : put(e, tag, tableText(tb.points.map(([a, b]) => [a, b * u.k]))); } };
    };
    for (const k of extraTags(def)) {
      if (k === SCHED) out.push(tableField('sched', SCHED, 'fluidpower.props.sched', 'fluidpower.props.sched.tip', null));
      else if (k === LOAD_FORCE) out.push(tableField('lforce', LOAD_FORCE, 'fluidpower.props.lforce', 'fluidpower.props.lforce.tip', { name: 'f', unit: 'N' }));
      else if (k === LOAD_TORQUE) out.push(tableField('ltorque', LOAD_TORQUE, 'fluidpower.props.ltorque', 'fluidpower.props.ltorque.tip', { name: 'T', unit: 'N m' }));
      else if (k === LOAD_MASS || k === LOAD_INERTIA) {
        const spec = k === LOAD_MASS ? { name: 'lm', unit: 'kg' } : { name: 'li', unit: 'kg m2' }, u = unitOf(spec, system);
        out.push({ key: k.toLowerCase(), kind: 'text', max: 24, label: t(k === LOAD_MASS ? 'fluidpower.props.lmass' : 'fluidpower.props.linertia') + ' (' + u.label + ')', title: t(k === LOAD_MASS ? 'fluidpower.props.lmass.tip' : 'fluidpower.props.linertia.tip'),
          get: (e) => { const raw = e.attrs?.[k]; const v = Number(raw); return raw === undefined || raw === '' || !Number.isFinite(v) ? '' : fmt(toDisplay(spec, v, system)); },
          set: (e, v) => { if (String(v).trim() === '') return put(e, k, ''); const x = parseNumber(v); return x === null ? e : put(e, k, siText(toSI(spec, x, system))); } });
      }
    }
    out.push({ key: 'limits', kind: 'ro', label: t('fluidpower.props.limits'), title: t('fluidpower.props.limits.tip'), get: () => said('fluidpower.limits.' + type, def.limits || '') });
    if (def.source) out.push({ key: 'source', kind: 'ro', label: t('fluidpower.props.source'), get: () => def.source });
  }
  return out;
}
