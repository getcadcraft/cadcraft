/* SPDX-License-Identifier: Apache-2.0 */
/**
 * layerstates-cmd.js — LAYERSTATE (ORS3.8): save what every layer is set to under a name, and bring it back later. Engine: layerstates.js.
 *   LAYERSTATE (LAS)   opens the Layer states dialog (without a screen, the same prompts as -LAYERSTATE)
 *   -LAYERSTATE        at the command line, for scripts: ? (list), Save, Restore, Rename, Delete, Describe
 *        Save     name, then (when the name is taken) Replace?, then a note (Enter for none)
 *        Restore  name, then Which properties [All / Choose a list], then Turn off layers that are not in the state? [Yes / No]
 *        Rename   name, new name       Delete   name       Describe   name, new note
 * A restore is one undo step. A state is kept with the drawing (DXF and DWG).
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { statesOf, getState, saveState, restoreState, renameState, deleteState, describeState, stateSummary, RESTORE_KEYS, DEFAULT_KEYS } from './layerstates.js';
import { restoreMessage, restoreChoice } from './layerstates-ui.js';

const def = commandRegistry.add, opt = commandRegistry.option;
const kw = (k) => (k && k.option) || (typeof k === 'string' ? k : '');

function listStates(c) {
  const list = statesOf(c.doc);
  if (!list.length) { c.print(t('layerstate.none')); return; }
  for (const s of list) {
    const sm = stateSummary(s);
    c.print('  ' + s.name + '  ' + t('layerstate.item', { n: sm.layers, frozen: sm.frozen, locked: sm.locked }) + (s.description ? '  ' + s.description : ''));
  }
}

/** "on, frozen" → the property keys named (a word or its start; the words the dialog shows); unknown words are reported. */
export function parseProps(text) {
  const keys = [], bad = [];
  for (const w of String(text ?? '').split(/[,;\s]+/).map((x) => x.trim().toLowerCase()).filter(Boolean)) {
    if (w === 'all') { return { keys: [...DEFAULT_KEYS], bad: [] }; }
    const alias = { off: 'on', freeze: 'frozen', thaw: 'frozen', lock: 'locked', colour: 'color', ltype: 'linetype', lw: 'lineweight', vp: 'vpfreeze', plotstyle: 'pstyle', style: 'pstyle', note: 'description' }[w];
    const hit = alias || RESTORE_KEYS.find((k) => k === w) || RESTORE_KEYS.find((k) => k.startsWith(w) && w.length >= 2);
    if (hit) { if (!keys.includes(hit)) keys.push(hit); } else bad.push(w);
  }
  return { keys, bad };
}

async function stateName(c, prompt, mustExist = true) {
  const n = String(await c.string(prompt, { raw: true }) ?? '').trim();
  if (!n) return '';
  if (n === '?') { listStates(c); return stateName(c, prompt, mustExist); }
  if (mustExist) { const s = getState(c.doc, n); if (!s) { c.print(t('layerstate.err.missing', { name: n })); return ''; } return s.name; }
  return n;
}

export async function layerStateLine(c) {
  listStates(c);
  const k = kw(await c.keyword(t('layerstate.line.option'), { options: [opt('?', '?'), opt('S', 'Save'), opt('R', 'Restore'), opt('RE', 'REname'), opt('D', 'Delete'), opt('DE', t('layerstate.opt.describe'))], none: true }));
  if (!k || k === '?') { if (k === '?') listStates(c); return; }
  if (k === 'S') {
    const n = await stateName(c, t('layerstate.line.name'), false);
    if (!n) return;
    let over = false;
    const ex = getState(c.doc, n);
    if (ex) {
      const y = kw(await c.keyword(t('layerstate.line.replace', { name: ex.name }), { options: [opt('Y', 'Yes'), opt('N', 'No')], default: 'N' }));
      if (y !== 'Y') return;
      over = true;
    }
    const d = String(await c.string(t('layerstate.line.desc'), { default: '', raw: true }) ?? '').trim();
    const r = saveState(c.doc, n, { description: d, overwrite: over });
    c.print(r.ok ? t(r.replaced ? 'layerstate.replaced' : 'layerstate.saved', { name: r.name, n: r.n }) : t('layerstate.err.' + r.error, { name: r.name || n }));
  } else if (k === 'R') {
    const n = await stateName(c, t('layerstate.line.name'));
    if (!n) return;
    const which = kw(await c.keyword(t('layerstate.line.which'), { options: [opt('A', 'All'), opt('C', t('layerstate.opt.choose'))], default: 'A' }));
    let props = [...DEFAULT_KEYS];
    if (which === 'C') {
      const p = parseProps(await c.string(t('layerstate.line.props', { list: RESTORE_KEYS.join(', ') }), { default: DEFAULT_KEYS.join(', '), raw: true }));
      if (p.bad.length) { c.print(t('layerstate.err.props', { list: p.bad.join(', ') })); return; }
      props = p.keys;
    }
    const off = kw(await c.keyword(t('layerstate.line.off'), { options: [opt('Y', 'Yes'), opt('N', 'No')], default: 'N' })) === 'Y';
    const r = restoreState(c.doc, n, { props, offOthers: off });
    c.print(r.ok ? restoreMessage(t, n, r) : t('layerstate.err.missing', { name: n }));
    c.host.redraw?.();
  } else if (k === 'RE') {
    const n = await stateName(c, t('layerstate.line.name'));
    if (!n) return;
    const to = String(await c.string(t('layerstate.line.newname'), { raw: true }) ?? '').trim();
    c.print(to && renameState(c.doc, n, to) ? t('layerstate.renamed', { from: n, to }) : t('layerstate.err.taken', { name: to }));
  } else if (k === 'D') {
    const n = await stateName(c, t('layerstate.line.name'));
    if (!n) return;
    deleteState(c.doc, n);
    c.print(t('layerstate.deleted', { name: n }));
  } else if (k === 'DE') {
    const n = await stateName(c, t('layerstate.line.name'));
    if (!n) return;
    const d = String(await c.string(t('layerstate.line.desc'), { default: '', raw: true }) ?? '').trim();
    describeState(c.doc, n, d);
    c.print(t('layerstate.described', { name: n }));
  }
}

def('LAYERSTATE', ['LAS'], async (c) => {
  if (c.host.layerStates) { c.host.layerStates({}); return; }   // not awaited: the command ends, so each save, rename, delete and restore in the dialog is its own undo step
  await layerStateLine(c);
}, { noRepeat: true, keepSelection: true, help: () => t('layerstate.help') });
def('-LAYERSTATE', [], (c) => layerStateLine(c), { noRepeat: true, keepSelection: true, help: () => t('layerstate.help') });

export { restoreChoice };
