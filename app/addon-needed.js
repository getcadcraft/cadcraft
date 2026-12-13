/* SPDX-License-Identifier: Apache-2.0 */
/**
 * addon-needed.js: a drawing that holds Electrical or P&ID content, opened where that add-on is not on (0.14 SZ.7, Lane G). DOM-free.
 *
 * Nothing is lost: Electrical devices are ordinary block references with attributes on EL- layers, P&ID objects are block references whose xdata
 * (CC_PID) passes through (addons/objects.js), so the drawing opens, draws as the plain objects they are, edits as such and saves back with every byte
 * of the add-on's data. What is missing is the add-on's own tools; this module only SAYS so, in plain words with the Library link.
 *
 *   addonsNeeded(doc, isOn) → [{ set: 'el' | 'pid', addon, name }]   the sets whose content the drawing has and whose add-on `isOn(set)` says is off
 *   neededText(t, list) → one sentence for the command line / Problems
 *   mountNeededNotice({ doc, print, t, ready }) → { check() }        prints that sentence once per opened drawing (after the add-ons have started)
 * Markers (the add-ons' own, stable across versions): Electrical = an insert of a block named EL_<IEC|ANSI>_<key> (symbols.js blockName);
 * P&ID = an object with xdata CC_PID (objects.js appIdFor('pid')).
 */
import { SYMBOL_SETS, symbolSet, needVars } from './addon-registry.js';

const EL_BLOCK = /^EL_(IEC|ANSI)_/;

export function addonsNeeded(doc, isOn = (k) => !!symbolSet(k)) {
  const want = Object.keys(SYMBOL_SETS).filter((k) => !isOn(k));
  if (!doc || !want.length) return [];
  const found = new Set();
  for (const e of (typeof doc.everyEntity === 'function' ? doc.everyEntity() : doc.all())) {   // the model and every layout (an electrical sheet is a layout)
    if (e.type !== 'insert') continue;
    if (want.includes('el') && !found.has('el') && typeof e.block === 'string' && EL_BLOCK.test(e.block)) found.add('el');
    if (want.includes('pid') && !found.has('pid') && e.xd && Object.prototype.hasOwnProperty.call(e.xd, 'CC_PID')) found.add('pid');
    if (found.size === want.length) break;
  }
  return want.filter((k) => found.has(k)).map((k) => ({ set: k, addon: SYMBOL_SETS[k].addon, name: SYMBOL_SETS[k].name }));
}

// i18n-ignore: English fallback of the language key addons.needed.drawing, for a host whose catalog lacks it
const EN = 'This drawing has {names} content. It is kept as it is and drawn as ordinary objects. To edit it with that content\'s own tools, you need {what}. Add {it} from the Library: {link}';
export const neededVars = (list) => needVars(list.map((x) => x.set));
export function neededText(t, list) {
  const vars = neededVars(list);
  const r = t('addons.needed.drawing', vars);
  return r && r !== 'addons.needed.drawing' ? r : EN.replace(/\{(\w+)\}/g, (m, k) => vars[k]);
}

export function mountNeededNotice({ doc, print, t }) {
  let ready = false, pending = true;   // pending: a drawing was opened and has not been looked at yet (the one open at start counts)
  const check = () => {
    if (!ready || !pending) return;
    pending = false;
    const list = addonsNeeded(doc);
    if (list.length) print(neededText(t, list));
  };
  doc.on((kind) => { if (kind === 'load') { pending = true; check(); } });
  return { start() { ready = true; check(); }, check };
}
