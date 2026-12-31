/* SPDX-License-Identifier: Apache-2.0 */
/**
 * service-symbols-cmd.js — Properties › Building services for block references, and the wiring of service-symbols.js (FX.1410).
 * DOM-free: registers through propdefs.js addSection, so the panel itself does not change. Sizes and heights are typed and shown
 * in the drawing's units and kept in millimeters.
 *
 *   installServiceSymbols({ doc })   once per page: the section, the change hook, the catch-up when a drawing opens
 *   serviceDefs(ents, ctx)           the section's rows (every selected object must be a block reference in the model that can be equipment)
 */
import { t } from './i18n.js';
import { addSection } from './propdefs.js';
import { Doc } from './doc.js';
import { KINDS, SERVICES, afterChange, catchUp, blockNameOf, blockShape, definitionOf, setBlockEquipment, setInsertHeight, setInsertTag, tagAttributes, tagSource, recordOf, ours, perUnit } from './service-symbols.js';

// ---- Properties › Building services ----
/** The section's rows for the selected block references (all of them must be able to be equipment, in the model). */
export function serviceDefs(ents, ctx) {
  const doc = ctx.doc;
  if (!doc || !ents.length || !ents.every((e) => blockNameOf(doc, e) !== null && doc.model.has(e.id) && ours(recordOf(e)))) return [];
  const of = (e) => definitionOf(doc, e);
  const set = (e, patch) => { setBlockEquipment(doc, blockNameOf(doc, e), patch, of(e)); return e; };   // the change is in the Properties undo step
  const patch = (key) => (e, v) => set(e, { [key]: v });
  const out = [{
    key: 'eq', kind: 'choice', label: t('svcsym.eq'),
    choices: () => [['', t('svcsym.eq.none')], ...Object.keys(KINDS).map((k) => [k, t('svcsym.kind.' + k)])],
    get: (e) => of(e)?.eq ?? '', set: (e, v) => set(e, v ? { eq: v } : null),
  }];
  if (!ents.every((e) => of(e))) return out;
  const k = perUnit(doc), shape = (e) => KINDS[of(e).eq].size;
  // the attributes every selected insert can take its tag from, and the ones chosen now
  const tagNames = [...new Set([...ents.map((e) => tagAttributes(doc, e)).reduce((a, b) => a.filter((n) => b.includes(n))), ...ents.map((e) => of(e).tagFrom).filter(Boolean)])];
  const len = (key, label, field, when) => ({ key, kind: 'len', label: t(label), ...(when ? { when } : {}), get: (e) => of(e)[field] / k });
  out.push(
    { ...len('width', 'svcsym.width', 'a', (e) => ['wd', 'w'].includes(shape(e))), gt0: true, set: (e, v) => set(e, { a: v * k }) },
    { ...len('dia', 'svcsym.diameter', 'a', (e) => shape(e) === 'd'), gt0: true, set: (e, v) => set(e, { a: v * k }) },
    { ...len('depth', 'svcsym.depth', 'b', (e) => shape(e) === 'wd'), gt0: true, set: (e, v) => set(e, { b: v * k }) },
    { key: 'outlets', kind: 'int', min: 2, max: 12, label: t('svcsym.outlets'), when: (e) => shape(e) === 'n', get: (e) => of(e).a, set: patch('a') },
    { key: 'system', kind: 'choice', label: t('svcsym.system'), choices: () => [['', t('svcsym.svc.none')], ...SERVICES.map((s) => [s, t('svcsym.svc.' + s)])], get: (e) => of(e).svc, set: patch('svc') },
    { ...len('z', 'svcsym.z', 'z'), title: 'svcsym.z.tip', set: (e, v) => set(e, { z: v * k }) },
    { key: 'here', kind: 'len', label: t('svcsym.here'), title: 'svcsym.z.tip', get: (e) => (recordOf(e)?.own ? recordOf(e).z : of(e).z) / k, set: (e, v) => setInsertHeight(doc, e, v * k) },
    { key: 'ref', kind: 'text', label: t('svcsym.ref'), get: (e) => of(e).ref || '', set: (e, v) => set(e, { ref: String(v).trim() }) },
    // the tag: typed for one insert, or the value of one of the block's attributes on each insert that carries it
    {
      key: 'tagFrom', kind: 'choice', label: t('svcsym.tagfrom'), title: 'svcsym.tagfrom.tip', when: () => tagNames.length > 0,
      choices: () => [['', t('svcsym.tagfrom.none')], ...tagNames.map((n) => [n, n])], get: (e) => of(e).tagFrom || '',
      set: (e, v) => (v && !tagAttributes(doc, e).includes(v) ? e : set(e, { tagFrom: v })),   // a block without this attribute keeps its tags
    },
    { key: 'tag', kind: 'text', max: 40, label: t('svcsym.tag'), title: 'svcsym.tag.tip', when: (e) => !tagSource(e, of(e)), get: (e) => recordOf(e)?.tag || '', set: (e, v) => setInsertTag(doc, e, v) },
    { key: 'tagIs', kind: 'ro', label: t('svcsym.tag'), title: 'svcsym.tag.attr.tip', when: (e) => !!tagSource(e, of(e)), get: (e) => recordOf(e)?.tag || '' },
    { key: 'base', kind: 'ro', label: t('svcsym.base'), when: (e) => !!blockShape(doc, blockNameOf(doc, e), of(e).eq)?.off, get: () => t('svcsym.base.off') },
  );
  return out;
}

let installed = false;
/** Once per page, after the language is set. */
export function installServiceSymbols({ doc }) {
  if (installed) return;
  installed = true;
  addSection({ key: 'services', label: t('svcsym.sec'), types: ['insert'], defs: serviceDefs });
  Doc.editHooks.add(afterChange);
  doc.on((kind) => { if (kind === 'load') catchUp(doc); });
  catchUp(doc);
}
