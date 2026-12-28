/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rightmenu-cad.js: the right button's shortcut menu on the drawing, as AutoCAD's (Settings › CadCraft › Right-click on the drawing).
 *   'enter' (the default): a right click is Enter, as before; nothing here opens.
 *   'menu': a right click opens the menu.
 *   'timed': a quick click is Enter, a press held RIGHT_HOLD_MS or longer opens the menu (AutoCAD's time-sensitive right-click).
 * A right drag still pans where the mouse style says, and a right click during a grip edit or a selection window still cancels it.
 *
 * What the menu holds depends on the moment, as AutoCAD's shortcut menus:
 *   a command asking something: Enter, Cancel, then the prompt's own options (its keys sent as typed);
 *   objects selected: Repeat, the clipboard, the edits (Erase, Move, Copy, Scale, Rotate, Mirror), draw order, a block's own (Explode,
 *     Block editor, Edit attributes) or a text's own (Edit text), Select similar, Deselect all, Properties;
 *   nothing selected: Repeat, Undo / Redo, Zoom, Paste, Select all, Quick select, Find.
 * An entry runs as text typed at the command line (so it is in the history and one undo step); an entry whose command this build
 * does not have is left out.
 * Add-on entries (api.menu.context, addons/cadcraft-api.js) come in a block of their own at the end, when their `when` answers true;
 * none while a command is asking or running.
 * Entries of your own (Settings, under the choices; edited by rightmenu-own-ui.js): a name and the line it types, in named groups, in a
 * block before the add-on block. What is read back from storage goes through cleanOwnEntries.
 */
import { isShapeable } from './clip-geom.js';   // VX.6
import { el } from './ui-util.js';
import { t } from './i18n.js';
import { lookup } from './commands.js';
import { cleanText } from './mytools.js';

export const RIGHT_CLICK = ['enter', 'menu', 'timed'];
export const RIGHT_HOLD_MS = 250;   // AutoCAD's time-sensitive right-click: a press this long or longer opens the menu

/** The stored setting, cleaned: one of RIGHT_CLICK, 'enter' otherwise. */
export const cleanRightClick = (v) => (RIGHT_CLICK.includes(v) ? v : 'enter');

/** What a right click that did not move does: 'enter' or 'menu', from the setting and how long the button was held (ms). */
export function rightClickAction(setting, heldMs) {
  if (setting === 'menu') return 'menu';
  if (setting === 'timed') return heldMs >= RIGHT_HOLD_MS ? 'menu' : 'enter';
  return 'enter';
}

const known = (text) => !!lookup(String(text).trim().split(/\s+/)[0]);
export const isOwnCommand = (text) => known(text);

export const OWN_LIMITS = { entries: 40, name: 40, text: 200, group: 40 };
export const OWN_ICONS = ['', 'bi-star', 'bi-arrows-fullscreen', 'bi-layers', 'bi-pencil', 'bi-bounding-box', 'bi-printer', 'bi-rulers', 'bi-eye', 'bi-lightning', 'bi-gear', 'bi-box'];
export const OWN_SHOWS = ['always', 'selected', 'none'];

/** Untrusted (storage, hand edits) → the list: [{ name, text, icon, group, shows }], cleaned and capped. */
export function cleanOwnEntries(raw) {
  const out = [];
  for (const x of Array.isArray(raw) ? raw : []) {
    if (out.length >= OWN_LIMITS.entries) break;
    if (!x || typeof x !== 'object' || typeof x.name !== 'string' || typeof x.text !== 'string') continue;
    const name = cleanText(x.name, OWN_LIMITS.name), text = cleanText(x.text, OWN_LIMITS.text);
    if (!name || !text) continue;
    out.push({ name, text, icon: OWN_ICONS.includes(x.icon) ? x.icon : '', group: typeof x.group === 'string' ? cleanText(x.group, OWN_LIMITS.group) : '',
      shows: OWN_SHOWS.includes(x.shows) ? x.shows : 'always' });
  }
  return out;
}

/** The block for this moment: entries without a group first, then each group under its { heading }, in the list's order. */
export function ownItems(list, hasSelection) {
  const groups = new Map([['', []]]);
  for (const x of list || []) {
    if (x.shows === (hasSelection ? 'none' : 'selected') || !known(x.text)) continue;
    if (!groups.has(x.group)) groups.set(x.group, []);
    groups.get(x.group).push({ label: x.name, icon: x.icon || 'none', text: x.text, own: true });
  }
  const out = [];
  for (const [heading, items] of groups) {
    if (!items.length) continue;
    if (heading) out.push({ heading });
    out.push(...items);
  }
  return out;
}

/** The add-on entries that show for these objects. A `when` that throws is logged and its entry skipped. */
function addonItems(extra, ents, ids) {
  const out = [];
  for (const x of extra || []) {
    if (x.when) {
      try { if (x.when(ents) !== true) continue; }
      catch (err) { console.warn('add-on ' + x.addonId + ': its menu entry\'s when() failed:', err); continue; }   // i18n-ignore (developer message)
    }
    if (x.command !== undefined) { if (known(x.command)) out.push({ label: x.label, icon: x.icon, text: x.command }); }
    else out.push({ label: x.label, icon: x.icon, run: x.run, ids });
  }
  return out;
}

/**
 * The entries for this moment: [{ label, icon, text (+ answer: to its first prompt) | key | act | run + ids }], { heading } or 'sep'.
 * `ctx`: { engine, doc, selection (Set), extra (add-on entries), own (the person's entries, cleaned) }.
 * Pure but for engine.optionText and lookup: tested in Node.
 */
export function menuEntries({ engine, doc, selection, extra, own, openVp = null }) {
  const out = [];
  const cmd = (label, icon, text) => (known(text) ? { label, icon, text } : null);
  const push = (...xs) => { for (const x of xs) if (x) out.push(x); };
  const sep = () => { if (out.length && out[out.length - 1] !== 'sep') out.push('sep'); };
  const w = engine.waiting;
  if (w) {
    push({ label: t('rmenu.enter'), icon: 'bi-arrow-return-left', act: 'enter' }, { label: t('rmenu.cancel'), icon: 'bi-x-lg', act: 'cancel' });
    const opts = (w.opts?.options || []).filter((o) => o && !o.hidden);
    if (opts.length) { sep(); for (const o of opts) push({ label: engine.optionText(o), icon: '', key: o.key }); }
    return out;
  }
  const last = engine.last && known(engine.last) ? engine.last : null;
  if (last) push({ label: t('rmenu.repeat', { name: last }), icon: 'bi-arrow-repeat', text: last });
  const ents = [...(selection || [])].map((id) => doc.get(id)).filter(Boolean);
  const addonBlock = () => {
    if (engine.busy) return;
    const mine = ownItems(own, ents.length > 0);   // your own entries come before the add-on block
    if (mine.length) { sep(); push(...mine); }
    const items = addonItems(extra, ents, ents.map((e) => e.id));
    if (items.length) { sep(); push(...items); }
  };
  // MW.1762: a viewport under the pointer (`openVp` opens the model at its place)
  if (openVp) { sep(); push({ label: t('objmenu.cmd.vpmodel'), icon: 'bi-box-arrow-in-down-right', run: openVp, ids: [] }); }
  if (!ents.length) {
    sep();
    push(cmd(t('rmenu.undo'), 'bi-arrow-counterclockwise', 'UNDO'), cmd(t('rmenu.redo'), 'bi-arrow-clockwise', 'REDO'));
    sep();
    push(cmd(t('rmenu.zoom_e'), 'bi-arrows-fullscreen', 'ZOOM E'), cmd(t('rmenu.zoom_p'), 'bi-zoom-out', 'ZOOM P'));
    sep();
    push(cmd(t('rmenu.paste'), 'bi-clipboard', 'PASTECLIP'), cmd(t('rmenu.selectall'), 'bi-check2-all', 'SELECTALL'), cmd(t('rmenu.qselect'), 'bi-funnel', 'QSELECT'), cmd(t('rmenu.find'), 'bi-search', 'FIND'));
    addonBlock();
    return out;
  }
  sep();
  push(cmd(t('rmenu.cut'), 'bi-scissors', 'CUTCLIP'), cmd(t('rmenu.copyclip'), 'bi-files', 'COPYCLIP'), cmd(t('rmenu.copybase'), 'bi-crosshair', 'COPYBASE'), cmd(t('rmenu.paste'), 'bi-clipboard', 'PASTECLIP'));
  sep();
  push(cmd(t('rmenu.erase'), 'bi-eraser', 'ERASE'), cmd(t('rmenu.move'), 'bi-arrows-move', 'MOVE'), cmd('MOCORO', 'bi-boxes', 'MOCORO'), cmd(t('rmenu.copy'), 'bi-copy', 'COPY'),
    cmd(t('rmenu.scale'), 'bi-aspect-ratio', 'SCALE'), cmd(t('rmenu.rotate'), 'bi-arrow-clockwise', 'ROTATE'), cmd(t('rmenu.mirror'), 'bi-symmetry-vertical', 'MIRROR'));
  sep();
  push(cmd(t('rmenu.front'), 'bi-front', 'DRAWORDER F'), cmd(t('rmenu.back'), 'bi-back', 'DRAWORDER B'));
  if (known('LAYMCH')) push({ label: t('rmenu.movelayer'), icon: 'bi-layers', chooser: true });
  // VX.6: clipping masks: Release when the selection holds one, Make when it holds a closed shape and something to clip (these entries ADD; nothing above moved)
  if (known('CLIPMASK')) {
    if (ents.some((e) => e.xd && e.xd.CADCRAFT_CLIP)) push(cmd(t('rmenu.clip.release'), 'bi-scissors', 'CLIPMASK R'));
    else if (ents.length >= 2 && ents.some((e) => isShapeable(e))) push(cmd(t('rmenu.clip.make'), 'bi-scissors', 'CLIPMASK M'));
  }   // 0.15 VX.2: opens the layer chooser; moves nothing by itself
  // one object of its own kind: its own edits (BEDIT, EATTEDIT and TEXTEDIT take the selected one, as a double-click starts them)
  if (ents.length === 1) {
    const e = ents[0];
    if (e.type === 'insert') {
      sep();
      const be = cmd(t('rmenu.bedit'), 'bi-pencil-square', 'BEDIT');
      if (doc.blocks.get(e.block)?.xref) push(cmd(t('xref.panel.inplace'), 'bi-pencil-square', 'REFEDIT'));   // MW.1335: a linked drawing's reference
      push(cmd(t('rmenu.explode'), 'bi-box-arrow-up-right', 'EXPLODE'), be && { ...be, answer: e.block });   // BEDIT's name prompt answered: straight into this block
      if (e.attrs && Object.keys(e.attrs).length) push(cmd(t('rmenu.attedit'), 'bi-input-cursor-text', 'EATTEDIT'));
    } else if (e.type === 'text' || e.type === 'mleader') { sep(); push(cmd(t('rmenu.textedit'), 'bi-input-cursor-text', 'TEXTEDIT')); }
  } else if (ents.every((e) => e.type === 'insert')) { sep(); push(cmd(t('rmenu.explode'), 'bi-box-arrow-up-right', 'EXPLODE')); }
  sep();
  push(cmd(t('rmenu.similar'), 'bi-ui-checks', 'SELECTSIMILAR'), { label: t('rmenu.deselect'), icon: 'bi-x-square', act: 'deselect' }, cmd(t('rmenu.properties'), 'bi-sliders', 'PROPERTIES'));
  addonBlock();
  if (out[out.length - 1] === 'sep') out.pop();
  return out;
}

export function mountRightMenuCad({ root, ui, engine, doc, host, submit, rightClick, addonEntries, ownEntries }) {
  const d = root.ownerDocument;
  let menu = null, at = { x: 80, y: 80 };
  const close = () => { if (!menu) return; menu.remove(); menu = null; d.removeEventListener('pointerdown', outside, true); };
  const outside = (e) => { if (menu && !menu.contains(e.target)) close(); };
  /** Command text as typed: the command, then each word after it as the answer to the next prompt. */
  async function runText(text) {
    const [c, ...rest] = text.trim().split(/\s+/);
    ui.input.value = c; submit();
    for (const r of rest) { await new Promise((ok) => setTimeout(ok, 0)); if (!engine.waiting) break; ui.input.value = r; submit(); }
  }
  async function run(x) {
    close();
    ui.input.focus({ preventScroll: true });
    if (x.act === 'enter') { rightClick(); return; }
    if (x.act === 'cancel') { if (engine.busy) engine.escape(); return; }
    if (x.act === 'deselect') { host.setSelection(new Set()); return; }
    if (x.chooser) { host.layerMove?.chooser({ x: at.x, y: at.y }); return; }   // VX.2
    if (x.key !== undefined) { ui.input.value = x.key; submit(); return; }
    if (x.run) { await x.run([...x.ids]); return; }
    await runText(x.text);
    // your own line with answers, left at a command's "anything else?" list of options (CHPROP, LAYER): Enter ends it
    if (x.own && /\s/.test(x.text.trim())) { await new Promise((ok) => setTimeout(ok, 0)); if (engine.waiting?.kind === 'keyword' && engine.waiting.opts?.none) { ui.input.value = ''; submit(); } }
    if (x.answer !== undefined) { await new Promise((ok) => setTimeout(ok, 0)); if (engine.waiting?.kind === 'string') { ui.input.value = x.answer; submit(); } }
  }
  /** Open the menu at window point (cx, cy). false: nothing to show. */
  function open(cx, cy, override, openVp = null) {   // `override`: a list of entries of its own (the UCS icon's menu, ucsicon-ui.js)
    close();
    at = { x: cx, y: cy };
    const list = override || menuEntries({ engine, doc, selection: host.selection, extra: addonEntries?.(), own: ownEntries?.(), openVp });
    if (!list.length) return false;
    menu = el('div', { className: 'cc-menu-list cc-dynvis cc-ctxmenu cc-rightmenu', role: 'menu', 'aria-label': t('rmenu.aria'), dataset: { ctxMenu: 'drawing' } });
    for (const x of list) {
      if (x === 'sep') { menu.append(el('hr')); continue; }
      if (x.heading !== undefined) { menu.append(el('div', { className: 'cc-rightmenu-head', role: 'presentation' }, x.heading)); continue; }
      menu.append(el('button', { type: 'button', role: 'menuitem', onclick: () => run(x) }, el('i', { className: 'bi ' + (x.icon === 'none' ? '' : x.icon || 'bi-dot'), 'aria-hidden': 'true' }), ' ', x.label));
    }
    menu.style.position = 'fixed'; menu.style.visibility = 'hidden';
    root.append(menu);
    const r = menu.getBoundingClientRect(), vw = d.documentElement.clientWidth, vh = d.documentElement.clientHeight, M = 8;
    menu.style.left = Math.max(M, Math.min(cx, vw - r.width - M)) + 'px';
    menu.style.top = Math.max(M, Math.min(cy, vh - r.height - M)) + 'px';
    menu.style.right = 'auto'; menu.style.visibility = '';
    // the browser's own menu comes on the button's release, over this one (Windows): not on the menu
    menu.addEventListener('contextmenu', (e) => e.preventDefault());
    menu.addEventListener('keydown', (k) => {
      if (k.key === 'Escape') { k.preventDefault(); k.stopPropagation(); close(); ui.input.focus({ preventScroll: true }); return; }
      if (k.key === 'ArrowDown' || k.key === 'ArrowUp') {
        const items = [...menu.querySelectorAll('button')], i = items.indexOf(d.activeElement), down = k.key === 'ArrowDown';
        k.preventDefault(); items[i < 0 ? (down ? 0 : items.length - 1) : (i + (down ? 1 : items.length - 1)) % items.length]?.focus();
      }
    });
    menu.querySelector('button')?.focus();
    setTimeout(() => d.addEventListener('pointerdown', outside, true), 0);
    return true;
  }
  return { open, close, isOpen: () => !!menu };
}
