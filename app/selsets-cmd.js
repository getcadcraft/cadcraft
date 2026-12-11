/* SPDX-License-Identifier: Apache-2.0 */
/**
 * selsets-cmd.js — saved filters and selection sets from the command line. The rules are in selsets.js.
 *   -QSELECT (-QS)               run a saved Quick select filter by name (? lists them)
 *   SELECTIONSET (NAMEDSEL)      the Selection sets panel (selsets-ui.js, through host.selectionSetsPanel)
 *   -SELECTIONSET (-NAMEDSEL)    the same from the command line: Save, Select, Add, Remove, Hide, Show, Isolate, End, Reveal,
 *                                REName, Delete, ?
 * setAction() is what the panel's buttons and the command line both do.
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { hideObjects, showObjects, isolateObjects, unhideAll } from './objhide.js';
import { listFilters, findFilter, runFilter, listSets, findSet, saveSet, addToSet, removeFromSet, renameSet, deleteSet, here, pickable, outOfReach } from './selsets.js';

const def = commandRegistry.add, opt = commandRegistry.option;
const kw = (k, d) => (k && k.option) || (typeof k === 'string' ? k : d);
const shownAgain = (host) => { host.redraw?.(); host.orsHiddenChanged?.(); };

/** One action on a set. kind: 'select' | 'add' | 'remove' | 'addto' | 'removefrom' (change the set itself) | 'hide' | 'show' | 'isolate' | 'end' | 'reveal' | 'delete'. */
export function setAction({ doc, host, print }, kind, name, only) {
  if (kind === 'end') { const n = unhideAll(doc); shownAgain(host); print(n ? t('objhide.shown', { n }) : t('objhide.nothing')); return; }
  const s = findSet(doc, name);
  if (!s) { print(t('selsets.set.unknown', { name })); return; }
  if (kind === 'addto' || kind === 'removefrom') {
    const ids = [...(only || host.selection)].filter((id) => doc.get(id));
    if (!ids.length) { print(t('selsets.set.nothing_selected')); return; }
    const n = doc.change('SELECTIONSET', () => (kind === 'addto' ? addToSet(doc, s.name, ids) : removeFromSet(doc, s.name, ids)));
    print(t('selsets.set.' + kind + '.done', { name: s.name, n, total: findSet(doc, s.name).ids.length }));
    return;
  }
  if (kind === 'delete') { doc.change('SELECTIONSET', () => deleteSet(doc, s.name)); print(t('selsets.set.deleted', { name: s.name })); return; }
  const mine = here(doc, s);
  if (s.ids.length && !mine.length) { print(t('selsets.set.other_space', { name: s.name })); return; }
  if (kind === 'select' || kind === 'add' || kind === 'remove') {
    const ids = pickable(doc, s);
    const next = kind === 'select' ? new Set(ids) : new Set(host.selection);
    if (kind === 'add') for (const id of ids) next.add(id);
    if (kind === 'remove') for (const id of s.ids) next.delete(id);
    host.setSelection(next);
    print(t('selsets.set.' + kind + '.done', { name: s.name, n: next.size }));
    const missing = s.ids.length - ids.length;
    if (kind !== 'remove' && missing) print(t('selsets.set.left_out', { n: missing }));
    return;
  }
  if (kind === 'reveal') {
    const r = outOfReach(doc, s), all = [...r.hidden, ...r.off, ...r.locked];
    if (!all.length) { print(t('selsets.reveal.nothing', { name: s.name })); return; }
    host.revealObjects?.(all);
    print(t('selsets.reveal.done', { name: s.name, hidden: r.hidden.length, off: r.off.length, locked: r.locked.length }));
    return;
  }
  host.setSelection(new Set());
  if (kind === 'hide') print(t('selsets.set.hide.done', { name: s.name, n: hideObjects(doc, mine) }));
  else if (kind === 'show') {
    const n = showObjects(doc, mine);
    print(t('selsets.set.show.done', { name: s.name, n }));
    const off = outOfReach(doc, s).off.length;
    if (off) print(t('selsets.set.show.layers', { n: off }));
  } else if (kind === 'isolate') {
    if (!mine.length) return;
    showObjects(doc, mine);
    print(t('selsets.set.isolate.done', { name: s.name, n: isolateObjects(doc, mine) }));
  }
  shownAgain(host);
}

const setLines = (c) => {
  const sets = listSets(c.doc);
  if (!sets.length) c.print(t('selsets.set.none'));
  for (const s of sets) c.print(t('selsets.set.line', { name: s.name, n: s.ids.length }));
};

def('-QSELECT', ['-QS'], async (c) => {
  if (!listFilters(c.doc).length) { c.print(t('selsets.filter.none')); return; }
  const current = new Set([...c.host.selection].filter((id) => c.doc.get(id)));
  for (;;) {
    const name = (await c.string(t('selsets.filter.ask'))).trim();
    if (!name) return;
    if (name === '?') { for (const f of listFilters(c.doc)) c.print('  ' + f.name); continue; }
    const f = findFilter(c.doc, name);
    if (!f) { c.print(t('selsets.filter.unknown', { name })); continue; }
    const found = runFilter(c.doc, f, current);
    c.host.setSelection(found);
    c.print(t('cmd.qs.done', { n: found.size }));
    return;
  }
}, { noRepeat: true, keepSelection: true, help: () => t('selsets.qs.help') });

async function commandLine(c) {
  const doc = c.doc;
  const options = [opt('S', 'Save'), opt('SE', 'SElect'), opt('A', 'Add'), opt('R', 'Remove'), opt('AT', 'AddTo'), opt('RF', 'RemoveFrom'), opt('H', 'Hide'), opt('SH', 'SHow'), opt('I', 'Isolate'), opt('E', 'End'), opt('RV', 'ReVeal'), opt('REN', 'REName'), opt('D', 'Delete'), opt('?', '?')];   // i18n-ignore (English option labels: opt() shows opt.<word>)
  const k = kw(await c.keyword(t('selsets.cmd.option'), { options, default: '?' }), '?');
  if (k === '?') { setLines(c); return; }
  const ctx = { doc, host: c.host, print: (s) => c.print(s) };
  if (k === 'E') { setAction(ctx, 'end'); return; }
  if (k === 'S') {
    const ids = await c.select(t('selsets.cmd.select'));
    if (!ids || !ids.size) return;
    const name = (await c.string(t('selsets.cmd.name'))).trim();
    if (!name) return;
    const n = doc.change('SELECTIONSET', () => saveSet(doc, name, ids));
    c.print(n ? t('selsets.set.saved', { name: findSet(doc, name).name, n }) : t('selsets.set.nothing'));
    return;
  }
  const name = (await c.string(t('selsets.cmd.name'))).trim();
  if (!name) return;
  if (k === 'REN') {
    const to = (await c.string(t('selsets.cmd.newname'))).trim();
    c.print(doc.change('SELECTIONSET', () => renameSet(doc, name, to)) ? t('selsets.set.renamed', { from: name, to }) : t('selsets.set.rename.bad', { name: to }));
    return;
  }
  setAction(ctx, { SE: 'select', A: 'add', R: 'remove', AT: 'addto', RF: 'removefrom', H: 'hide', SH: 'show', I: 'isolate', RV: 'reveal', D: 'delete' }[k], name);
}

def('SELECTIONSET', ['NAMEDSEL'], async (c) => {
  if (c.host.selectionSetsPanel) { await c.host.selectionSetsPanel(); return; }
  await commandLine(c);
}, { noRepeat: true, keepSelection: true, help: () => t('selsets.help') });

def('-SELECTIONSET', ['-NAMEDSEL'], commandLine, { noRepeat: true, keepSelection: true, help: () => t('selsets.cmd.help') });
