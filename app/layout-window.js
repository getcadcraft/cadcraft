/* SPDX-License-Identifier: Apache-2.0 */
/**
 * layout-window.js — a sheet, or the model, in a window of its own.
 *
 * The new window runs the whole app (its own canvas, tabs, command line and tools) on the MAIN window's drawing: the
 * drawing object stays in the main window and the new window holds a view of it (`sharedDoc`). That view keeps its own
 * open sheet (and block editor state) and passes everything else through, so an edit, an undo and a redraw reach both
 * windows at once. The clipboard is shared already (clipboard.js, localStorage).
 *
 *   openLayoutWindow({ doc, host, layout, print, t })   main window: from a click (browsers block other windows)
 *   layoutWindowLink()                                   at start: null in a normal window, else the link to the main one
 *   installLayoutWindow(link, ctx)                       in the new window, after init
 */

export const PARAM = 'layoutwin';
export const PLACE_KEY = 'cadcraft.layoutwin';

/** Fields of a Doc that belong to one window, not to the drawing. */
const LOCAL = new Set(['space', 'blockEdit', 'refEdit', 'onNote', 'lastNote', 'spaceLost']);

/**
 * The drawing `real` as another window sees it. `refused(name)` is called instead of anything that would replace the
 * whole drawing (that belongs to the main window). → { doc, destroy() }
 */
export function sharedDoc(real, space, refused = () => {}) {
  const local = { space, blockEdit: null, refEdit: null, onNote: null, lastNote: undefined, spaceLost: false };
  const mine = new Map();   // this window's listener → the wrapper the drawing holds
  let proxy = null;
  const call = (fn, kind) => { try { fn(kind, proxy); } catch (err) { console.error(err); } };   // a fault here never stops an edit in the other window
  const on = (fn) => {
    const wrap = (kind) => { if (kind !== 'space') call(fn, kind); };   // the other window changing its sheet is not ours
    mine.set(fn, wrap);
    real.listeners.add(wrap);
    return () => { real.listeners.delete(wrap); mine.delete(fn); };
  };
  const emit = (kind = 'change') => {
    if (kind === 'space') { for (const fn of [...mine.keys()]) call(fn, kind); }
    else real.emit(kind);
  };
  const no = (name) => () => { refused(name); return false; };
  const own = { on, emit, load: no('load'), loadAsync: () => { refused('load'); return Promise.resolve(false); }, swapContent: no('swapContent'), markSaved: no('save') };
  proxy = new Proxy(real, {
    get(target, key) {
      if (LOCAL.has(key)) return local[key];
      if (Object.hasOwn(own, key)) return own[key];
      return Reflect.get(target, key, proxy);
    },
    set(target, key, value) {
      if (LOCAL.has(key)) { local[key] = value; return true; }
      return Reflect.set(target, key, value);
    },
  });
  return { doc: proxy, destroy() { for (const w of mine.values()) real.listeners.delete(w); mine.clear(); } };
}

// ---- the main window ----

const readPlace = (win) => {
  try {
    const p = JSON.parse(win.localStorage.getItem(PLACE_KEY) || 'null');
    if (p && [p.x, p.y, p.w, p.h].every(Number.isFinite) && p.w >= 300 && p.h >= 200 && p.w < 20000 && p.h < 20000) return p;
  } catch { /* storage off */ }
  return null;
};

const registry = (win) => {
  if (win.__ccLayoutWins) return win.__ccLayoutWins;
  const map = new Map();
  Object.defineProperty(win, '__ccLayoutWins', { value: map });
  const closeAll = () => { for (const r of map.values()) { try { r.win?.close(); } catch { /* gone */ } } map.clear(); };
  win.addEventListener('pagehide', closeAll);
  return map;
};

/**
 * Open `layout` (null = the model) in a window of its own. Call it inside the click. A window already open for it comes
 * to the front. → the window, or null when the browser blocked it.
 */
export function openLayoutWindow({ doc, host, layout = null, print, t, win = window }) {
  const map = registry(win);
  const space = layout ? layout.entities : doc.model;
  for (const [token, r] of map) {
    if (r.win?.closed) { map.delete(token); continue; }
    if (r.real === doc && r.space === space) { r.win?.focus(); return r.win; }
  }
  const token = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  const p = readPlace(win) || { w: 1100, h: 800, x: (win.screenX || 0) + 60, y: (win.screenY || 0) + 60 };
  const url = new URL(win.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set(PARAM, token);
  const rec = { token, real: doc, space, host, win: null, off: null };
  map.set(token, rec);
  const w = win.open(url.href, 'cc-layout-' + token, `popup=yes,width=${Math.round(p.w)},height=${Math.round(p.h)},left=${Math.round(p.x)},top=${Math.round(p.y)}`);
  if (!w) { map.delete(token); print(t('layoutwin.blocked')); return null; }
  rec.win = w;
  // another drawing takes this window's place (a drawing tab, Open): the window showed the one that left, so it closes
  rec.off = doc.on((kind) => {
    if (kind !== 'load') return;
    rec.off?.();
    map.delete(token);
    try { w.close(); } catch { /* gone */ }
    print(t('layoutwin.closed.drawing'));
  });
  const watch = win.setInterval(() => { if (w.closed) { win.clearInterval(watch); rec.off?.(); map.delete(token); } }, 1000);
  print(t('layoutwin.opened', { name: layout ? layout.name : t('app.tab.model') }));
  return w;
}

// ---- the new window ----

/** Null in a normal window. In a layout window: the record the main window left for it; a lost link closes the window. */
export function layoutWindowLink(win = window) {
  const token = new URLSearchParams(win.location.search).get(PARAM);
  if (!token) return null;
  let rec = null;
  try { rec = win.opener?.__ccLayoutWins?.get(token) || null; } catch { rec = null; }
  if (!rec) { win.close(); return null; }   // reopened by hand, or the main window is gone
  return { ...rec, token, opener: win.opener };
}

/** Selection, title, window place and closing. ctx: { doc, shared, host, root, view, t } */
export function installLayoutWindow(link, { doc, shared, host, view, t, win = window }) {
  const main = link.host, real = link.real, opener = link.opener;
  let passing = false;
  const sameSheet = () => real.space === doc.space;
  const pass = (to, from) => {
    if (passing || !sameSheet()) return;
    const a = from.selection, b = to.selection;
    if (a.size === b.size && [...a].every((id) => b.has(id))) return;
    passing = true;
    try { to.setSelection(new Set(a)); } catch (err) { console.error(err); } finally { passing = false; }
  };
  const offMine = host.onSelectionChange(() => pass(main, host));
  const offMain = main.onSelectionChange(() => pass(host, main));

  const title = () => {
    const name = doc.layout ? doc.layout.name : t('app.tab.model');
    const next = t('layoutwin.title', { drawing: doc.meta.name, sheet: name });
    if (win.document.title !== next) win.document.title = next;
  };

  let done = false;
  const remember = () => {
    if (win.outerWidth < 300 || win.outerHeight < 200) return;
    try { win.localStorage.setItem(PLACE_KEY, JSON.stringify({ x: win.screenX, y: win.screenY, w: win.outerWidth, h: win.outerHeight })); } catch { /* storage off */ }
  };
  const leave = () => {
    if (done) return;
    done = true;
    remember();
    try { offMain?.(); offMine?.(); } catch { /* the main window is gone */ }
    shared.destroy();
  };
  const gone = () => { leave(); win.close(); };

  doc.on(() => {
    // the sheet was deleted (or its making undone): nothing left to show
    if (!doc.blockEdit && !doc.inModel && !doc.layout) { gone(); return; }
    title();
  });
  win.addEventListener('pagehide', leave);
  win.addEventListener('resize', remember);
  win.setInterval(() => {
    let lost = true;
    try { lost = opener.closed || !opener.__ccLayoutWins?.has(link.token); } catch { lost = true; }
    if (lost) { gone(); return; }
    remember();
    title();
  }, 500);
  // a file dropped here would replace the drawing: that belongs to the main window
  for (const type of ['dragover', 'drop']) win.addEventListener(type, (e) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    e.stopPropagation();
    if (type === 'drop') host.print(t('layoutwin.main_only'));
  }, true);
  title();
  view.invalidate(true);
}
