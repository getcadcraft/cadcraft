/* SPDX-License-Identifier: Apache-2.0 */
/**
 * selsets-prompt.js — Quick select at any "Select objects" prompt (option Q). Called by Engine.selectOption (commands.js), so it
 * does not import commands.js. In the app the Quick select dialog opens; without one (scripts) a saved filter is asked by name.
 */
import { t } from './i18n.js';
import { quickSelect } from './qselect.js';
import { findFilter, filterSpec, listFilters } from './selsets.js';

/** → true (handled). `take(ids)` adds or removes and prints the count. */
export async function quickSelectAtPrompt(engine, set, remove, take) {
  const c = engine.c, doc = engine.doc, host = engine.host;
  const pool = doc.all().filter((e) => doc.editable(e));
  let spec = null;
  if (host.quickSelect) {
    spec = await host.quickSelect({ entities: pool, current: new Set(set), inCommand: true });
  } else {
    if (!listFilters(doc).length) { host.print(t('selsets.filter.none')); return true; }
    const name = (await c.string(t('selsets.filter.ask'))).trim();
    if (!name) return true;
    const f = findFilter(doc, name);
    if (!f) { host.print(t('selsets.filter.unknown', { name })); return true; }
    spec = filterSpec(f, new Set(set));
  }
  if (spec) take(quickSelect(pool, spec, doc));
  return true;
}
