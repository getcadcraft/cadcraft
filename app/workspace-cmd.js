// SPDX-License-Identifier: Apache-2.0
// WORKSPACE (WSCURRENT) and WSSAVE: the screen layouts of the title bar's switcher, by name at the command line.
// Both work through the shell's layout engine (window.ccWorkspaceEngine / ccShellWorkspace, app-workspace.js); WSSAVE stores through its
// importText, the same store "Arrange your own layout" writes. A page without the engine (the embedded page, say) has no layouts.
import { t } from './i18n.js';

const fold = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().toLowerCase();

/** Which of `names` the typed words mean: { name } | { none: true } | { several: [names] }. Capitals do not matter; a whole name wins over the start of one. */
export function matchLayout(names, typed) {
  const want = fold(typed);
  if (!want) return { none: true };
  let hits = names.filter((n) => fold(n) === want);
  if (!hits.length) hits = names.filter((n) => fold(n).startsWith(want));
  if (hits.length === 1) return { name: hits[0] };
  return hits.length ? { several: hits } : { none: true };
}

/** The store id for an own layout called `name`, not one `taken` by a layout of another name. */
export function ownId(name, taken = []) {
  const slug = fold(name).normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const base = (slug ? 'my-' + slug : 'my-layout').slice(0, 37).replace(/-+$/, '');
  let id = base;
  for (let n = 2; taken.includes(id); n++) id = base + '-' + n;
  return id;
}

const engine = () => globalThis.ccWorkspaceEngine || null;
export const listed = (E) => E.layouts().filter((l) => l.ok);   // what the title bar's switcher lists, in its order

/** Choose a layout as picking it in Settings does. Putting a layout on ends the tool in use (workspace-cadcraft.js endTool); not when the pick is
 *  this command's own, so a routine that switched carries on. */
export function choose(c, E, key) {
  if (c.engine) c.engine.keepThroughLayout = true;
  try {
    if (globalThis.ccShellWorkspace) globalThis.ccShellWorkspace.set(key);
    else { try { localStorage.setItem('cc-workspace', key); } catch (e) { /* this page only */ } E.decide(true); }
  } finally { if (c.engine) c.engine.keepThroughLayout = false; }
}

/** A saved layout takes the docked and floating panel places of the screen it was made from. */
function copyPlaces(fromKey, toKey) {
  if (fromKey === toKey) return;
  for (const store of ['cc-ws-dock:cadcraft:', 'cc-ws-windows:cadcraft:']) {
    try {
      const v = localStorage.getItem(store + fromKey);
      if (v === null) localStorage.removeItem(store + toKey); else localStorage.setItem(store + toKey, v);
    } catch (e) { /* this page only */ }
  }
}

async function workspace(c) {
  const E = engine();
  if (!E) { c.print(t('wscmd.unavailable')); return; }
  const show = () => {
    const now = E.layout || 'standard';
    c.print(t('wscmd.list'));
    for (const l of listed(E)) c.print('  ' + (l.key === now ? t('wscmd.inuse', { name: l.name }) : l.name));
  };
  let shown = false;
  for (;;) {
    // (command "WORKSPACE" "Site work") hands the name to the first question, so the list is printed only when the command was started by itself
    if (!shown && c.engine?.running === 'WORKSPACE') { show(); shown = true; }
    const typed = String(await c.string(t('wscmd.ask'), { raw: true }) ?? '').trim();
    if (!typed) return;
    if (typed === '?') { show(); shown = true; continue; }
    const all = listed(E);
    const m = matchLayout(all.map((l) => l.name), typed);
    if (m.several) { c.print(t('wscmd.several', { name: typed, list: m.several.join(', ') })); continue; }
    if (m.none) { c.print(t('wscmd.none', { name: typed })); continue; }
    const to = all.find((l) => l.name === m.name);
    choose(c, E, to.key);
    c.print(t('wscmd.switched', { name: to.name }));
    return;
  }
}

async function save(c, opt) {
  const E = engine();
  if (!E) { c.print(t('wscmd.unavailable')); return; }
  const from = E.layout;
  if (!from || !E.editor?.derive()) { c.print(t('wscmd.classic')); return; }
  const name = String(await c.string(t('wscmd.saveask'), { raw: true }) ?? '').replace(/\s+/g, ' ').trim().slice(0, 60).trim();
  if (!name) return;
  const all = E.layouts();
  const same = all.filter((l) => fold(l.name) === fold(name));
  if (['standard', 'classic'].includes(fold(name)) || same.some((l) => l.source !== 'file')) { c.print(t('wscmd.builtin', { name: same[0]?.name || name })); return; }
  const old = same.find((l) => l.source === 'file');
  if (old) {
    const k = await c.keyword(t('wscmd.replace'), { options: [opt('Y', 'Yes'), opt('N', 'No')], default: 'N' });
    if (String(k?.option ?? k ?? '').toUpperCase()[0] !== 'Y') { c.print(t('wscmd.kept')); return; }
  }
  const layout = E.editor.derive();   // a copy of the layout on screen now, without a built-in's translated name
  if (!layout) { c.print(t('wscmd.classic')); return; }
  delete layout.nameKey; delete layout.hintKey;
  layout.name = old ? old.name : name;
  layout.id = old ? old.key.slice('file:'.length) : ownId(name, all.filter((l) => l.source === 'file').map((l) => l.key.slice('file:'.length)));
  const done = E.importText(JSON.stringify(layout));
  if (!done?.ok) { c.print(done?.message || t('wscmd.unavailable')); return; }
  const now = E.layout;
  copyPlaces(now, done.key);
  if (now !== done.key) choose(c, E, done.key);
  c.print(t('wscmd.saved', { name: layout.name }));
}

export function installWorkspaceCommands(def, opt) {
  def('WORKSPACE', ['WSCURRENT'], workspace, { noRepeat: true, keepSelection: true, helpKey: 'wscmd.help' });
  def('WSSAVE', [], (c) => save(c, opt), { noRepeat: true, keepSelection: true, helpKey: 'wscmd.save.help' });
}
