/* SPDX-License-Identifier: Apache-2.0 */
/**
 * selwords-cmd.js — ORS2.8: SELLINE, SELCRV, SELARC, SELCIRCLE, SELPOLY, SELHATCH, SELBLOCK, SELPOINT, SELDIM, SELTEXT, SELCOLOR, SELLAYER,
 * SELDUP, SELALL, SELNONE, SELINVERT, SELLAST, SELPREV. The engine is selwords.js. Each adds to the selection (SELINVERT and SELNONE
 * replace it), prints how many it added, and is one word at the command line, so a script or a toolbar macro can type it. SELCOLOR and
 * SELLAYER take a typed value (a color number, #rrggbb or a name; a layer name) or an object to read it from; a script gives the value
 * on the next line. They keep the selection after they finish, so the next command works on it (noun-verb).
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { WORDS, pick, addTo, colourOf } from './selwords.js';

const def = commandRegistry.add;

const parseColorWord = (raw) => {
  const s = String(raw).trim();
  if (/^(bylayer|by layer)$/i.test(s)) return 'bylayer';
  if (/^#[0-9a-f]{6}$/i.test(s)) return s.toLowerCase();
  const n = parseInt(s, 10);
  if (String(n) === s && n >= 0 && n <= 256) return n;
  return null;
};

for (const w of WORDS) {
  def(w.name, w.aliases, async (c) => {
    const doc = c.doc, host = c.host, E = c.engine;
    const pool = doc.all().filter((e) => doc.editable(e));
    const current = new Set([...host.selection].filter((id) => doc.get(id)));
    if (host.selection.windows?.length) current.windows = [...host.selection.windows];
    let value = null;
    if (w.needs) {
      for (;;) {
        const r = await c.entity(t(w.needs === 'color' ? 'selword.color.prompt' : 'selword.layer.prompt'), { accept: (s) => (w.needs === 'color' ? (parseColorWord(s) ?? undefined) : (doc.layers.has(s) || [...doc.layers.keys()].some((k) => k.toLowerCase() === s.toLowerCase()) ? s : undefined)), none: true });
        if (!r) return;   // Enter or Esc: nothing to look for
        if (r.option === '_typed') { value = r.value; break; }
        const e = r.id != null ? doc.get(r.id) : null;
        if (e) { value = w.needs === 'color' ? colourOf(e, doc) : (e.layer ?? '0'); break; }
        c.print(t('selword.bad'));
      }
      if (value === 'bylayer') value = null;
    }
    const ids = pick(w.kind, pool, { doc, current, previous: E.prevSelection, last: pool.length ? pool.reduce((m, e) => Math.max(m, e.id), -Infinity) : null, value });
    if (w.kind === 'color' && value === null) {   // BYLAYER: objects whose own color is not set
      ids.length = 0;
      for (const e of pool) if (e.color === undefined || e.color === null || e.color === 256) ids.push(e.id);
    }
    const replace = w.kind === 'invert' || w.kind === 'none';
    const { next, added, removed } = addTo(current, ids, w.kind === 'none' ? true : replace);
    host.setSelection(next);
    if (next.size) E.prevSelection = new Set(next);
    if (w.kind === 'none') c.print(t('selword.none', { n: removed }));
    else if (w.kind === 'invert') c.print(t('selword.invert', { n: added }));
    else c.print(t('selword.added', { n: added, total: next.size }));
  }, { noRepeat: false, keepSelection: true, help: () => t('selword.help.' + w.kind) });
}
