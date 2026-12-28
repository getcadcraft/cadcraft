/* SPDX-License-Identifier: Apache-2.0 */
/**
 * xref-panel.js — the Linked drawings panel (XREFPANEL; 0.14 MW.242): every link and what is inside it, its kind, state, saved
 * and found path and reference count; Reload, Change path, Find in a folder, Make overlay / Make attached, Detach, Bind. The
 * rules are xref.js and xref-nested.js; this is the dialog and the file picking.
 *
 *   installXrefPanel(…) → { open(), askFiles(missing) → [{ drawing, fileName }] }
 *
 * MW.1440: the panel's body is made by one function, makeBody, into any holder: the window (XREFPANEL) and the section Linked
 * drawings of the side panel (ui.inc [data-xref-sec]) both call it. The pick, the view and the sort are shared; widths and shown
 * columns are kept per place (xref-columns.js).
 *
 * A browser cannot read a path: every file comes from a pick (a file, several files, or a folder). Studio reads the folder's
 * files by path.
 */
import { detachXref, bindXref, ifcRecord } from './xref.js';
import { xrefTree, flatTree, loadAsking, nestedLines, keptPath, setKind, repairFromFiles, sourcesOf, fileKey, sortRows, insideOf } from './xref-nested.js';
import { XrefWatch, WATCH_MS } from './xref-watch.js';   // MW.584: a note when a linked file changes, and who has it open
import { linkCandidates } from './xref-open.js';
import { columnControls, cleanCols, shows, NARROW_REM } from './xref-columns.js';   // MW.1440: widths and shown columns

const EXT = /\.(dwg|dxf|cbor|ifc)$/i;
const VIEW_KEY = 'cadcraft.xrefview';   // MW.1160: Tree or List and the list's order, kept for the person
const COLS = ['name', 'kind', 'state', 'watch', 'lock', 'path', 'found', 'refs'];

export function installXrefPanel({ root, el, t, doc, print, fileHost, readDrawing, pickDrawing, hostFile = () => null, redraw = () => {}, focusCommandLine = () => {}, lockMe = () => ({}), attach = null, running = () => false, editInPlace = null, reloaded = () => {}, win = window, memory = null }) {
  const desk = () => (fileHost?.desktop && typeof fileHost.desktop.readFile === 'function' ? fileHost.desktop : null);
  const hostPath = () => (desk() ? hostFile()?.path || null : null);

  async function entryFrom(bytes, name, ifc = null) {
    const { drawing } = await readDrawing(new File([bytes], name), (name.match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase(), ifc);
    return { drawing, fileName: name };
  }
  const ifcOf = (name) => doc.blocks.get(name)?.xref?.ifc || null;   // MW.1364: an IFC link's level, cut height and below

  // ---- MW.584: the change check and the lock reading (xref-watch.js; reads only, never writes a lock) ----
  const missingErr = (e) => /not_found|no such file|cannot find|ENOENT/i.test(String(e?.message || e));
  const lockIo = () => { const d = desk(); return d ? { async read(p) { if (typeof d.stat === 'function' && !(await d.stat(p))) return null; try { return await d.readFile(p); } catch (e) { if (missingErr(e)) return null; throw e; } } } : null; };
  const watch = new XrefWatch({
    statOf: async (r) => {
      if (r.handle) { const f = await r.handle.getFile(); return { mtime: f.lastModified, size: f.size }; }
      const d = desk(); const st = d && typeof d.stat === 'function' ? await d.stat(r.path) : null;
      return st ? { mtime: st.mtime ?? st.mtimeMs ?? 0, size: st.size } : null;
    },
    lockIo: lockIo(), me: { get id() { return lockMe()?.id || ''; } },
  });
  const marks = new Map();   // link name → { state, lock } as last seen: what the panel's columns show
  let repaint = null, noteBox = null;   // repaint: every body on screen (MW.1440)

  /** Studio: a link whose file can be found by path is watched from the first look (its time and size then). */
  async function adopt() {
    const d = desk(), host = hostPath();
    if (!d || typeof d.stat !== 'function') return;
    for (const n of xrefTree(doc)) {
      if (watch.has(n.name) || n.state !== 'loaded') continue;
      for (const p of linkCandidates(doc.blocks.get(n.name)?.xref?.path, host)) {
        let st = null; try { st = await d.stat(p); } catch { st = null; }
        if (st) { watch.track(n.name, { base: { mtime: st.mtime ?? st.mtimeMs ?? 0, size: st.size }, path: p }); break; }
      }
    }
  }
  const sayWhen = (ms) => { try { return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); } catch { return ''; } };
  function lockText(l) {
    if (!l) return t('xref.lock.unknown');
    const o = { who: l.who || t('xref.lock.someone'), computer: l.computer || '', since: l.since ? sayWhen(l.since) : '' };
    if (l.state === 'other' || l.state === 'foreign') return t(o.computer ? 'xref.lock.other' : 'xref.lock.other.nopc', o);
    if (l.state === 'stale') return t('xref.lock.stale', o);
    if (l.state === 'mine') return t('xref.lock.mine');
    if (l.state === 'unreadable') return t('xref.lock.unreadable');
    return t(l.state === 'none' ? 'xref.lock.none' : 'xref.lock.unknown');
  }
  const watchText = (name) => { const m = marks.get(name); return t('xref.watch.' + (m?.state === 'later' ? 'changed' : m?.state || (watch.has(name) ? 'same' : 'cannot'))); };

  /** The file as it is now → { drawing, fileName }; null when it cannot be read. A handle or a path: no picker. */
  async function readWatched(name) {
    const r = watch.recs.get(name);
    if (!r) return null;
    if (r.handle) { const f = await r.handle.getFile(); return { entry: await entryFrom(f, f.name, ifcOf(name)), st: { mtime: f.lastModified, size: f.size } }; }
    const d = desk(); if (!d || !r.path) return null;
    const bytes = await d.readFile(r.path), st = await d.stat?.(r.path);
    return { entry: await entryFrom(bytes, r.path.replace(/^.*[\\/]/, ''), ifcOf(name)), st: st ? { mtime: st.mtime ?? st.mtimeMs ?? 0, size: st.size } : { mtime: 0, size: bytes.length } };
  }
  /** Load a file into a link; one undo step. → the text for the status line, or null when refused. */
  async function loadCore(name, got, savePath) {
    if (doc.refEdit) return { refused: true, text: t('xref.inplace.busy') };   // MW.1335
    const mark = doc.mark();
    const r = await loadAsking(doc, name, got, { savePath, hostPath: hostPath(), byName: true }, askFiles);
    for (const line of nestedLines(r, t)) print(line);
    if (r.refused) return { refused: true, text: nestedLines(r, t)[0] };
    doc.squash(mark, 'XREF');
    reloaded(name);
    const text = [t('xref.reloaded', { name, file: got.fileName, n: doc.blocks.get(name).entities.length }), ...nestedLines(r, t)];
    print(text[0]);
    return { text: text.join(' ') };
  }
  async function reloadWatched(name) {
    const got = await readWatched(name);
    if (!got) return null;
    const r = await loadCore(name, got.entry, keptPath(doc.blocks.get(name).xref.path, got.entry.fileName));
    if (!r.refused) { watch.rebase(name, got.st); marks.delete(name); doc.emitLayers?.(); redraw(); }
    return r;
  }
  /** The note: "{file} has changed since it was loaded" with Reload and Later. One per file, until it is answered. */
  function showNote(name) {
    if (!noteBox) { noteBox = el('div', { className: 'cc-xref-notes', role: 'status', 'aria-live': 'polite', style: 'position:fixed;right:4.5rem;bottom:2.5rem;z-index:50;display:flex;flex-direction:column;gap:.4rem;max-width:min(28rem,calc(100vw - 1.5rem))', dataset: { xrefNotes: '' } }); root.append(noteBox); }
    if (noteBox.querySelector('[data-xref-note="' + CSS.escape(name) + '"]')) return;
    const file = (watch.recs.get(name)?.path || watch.recs.get(name)?.handle?.name || doc.blocks.get(name)?.xref?.path || name).replace(/^.*[\\/]/, '');
    const go = el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { xrefNoteDo: 'reload' } }, t('opt.reload'));
    const later = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { xrefNoteDo: 'later' } }, t('xref.watch.later'));
    const box = el('div', { className: 'cc-note', style: 'background:var(--sheet-2,#fff);border:1px solid var(--bs-border-color,#999);border-radius:.4rem;padding:.5rem .6rem;display:flex;gap:.5rem;align-items:center;flex-wrap:wrap', dataset: { xrefNote: name } },
      el('span', { style: 'flex:1 1 12rem' }, t('xref.watch.note', { file })), go, later);
    const drop = () => { box.remove(); if (!noteBox.children.length) { noteBox.remove(); noteBox = null; } };
    go.addEventListener('click', async () => { go.disabled = true; try { const r = await reloadWatched(name); if (r) print(r.text); else print(t('xref.watch.noread', { file })); } catch (err) { print(t('xref.panel.failed', { why: String(err?.message || err) })); } drop(); repaint?.(); });
    later.addEventListener('click', () => { watch.later(name); marks.set(name, { ...(marks.get(name) || {}), state: 'later' }); drop(); repaint?.(); });
    noteBox.append(box);
    print(t('xref.watch.note', { file }));
  }
  let ticking = false;
  async function tick() {
    if (ticking) return;
    ticking = true;
    try {
      await adopt();
      for (const n of [...watch.names()]) if (!doc.blocks.get(n)?.xref) { watch.untrack(n); marks.delete(n); }
      const res = await watch.check();
      for (const x of res) marks.set(x.name, { ...(marks.get(x.name) || {}), state: x.state === 'quiet' ? 'later' : x.state });
      for (const name of watch.fresh(res)) showNote(name);
      for (const x of res) if (x.state === 'same') noteBox?.querySelector('[data-xref-note="' + CSS.escape(x.name) + '"]')?.remove();
      for (const n of watch.names()) marks.set(n, { ...(marks.get(n) || {}), lock: await watch.lockOf(n) });
      repaint?.();
    } catch { /* a drive that is away: the next look tries again */ } finally { ticking = false; }
  }
  win.setInterval?.(tick, WATCH_MS);
  win.addEventListener?.('focus', tick);
  win.document?.addEventListener?.('visibilitychange', () => { if (!win.document.hidden) tick(); });

  /** The browser's file picker with a handle (so the file can be looked at again), or null where the browser has none. */
  async function pickWithHandle() {
    if (typeof win.showOpenFilePicker !== 'function') return undefined;
    let h;
    try { [h] = await win.showOpenFilePicker({ multiple: false, types: [{ description: t('files.type.drawings'), accept: { 'application/octet-stream': ['.dwg', '.dxf', '.cbor', '.ifc'] } }] }); } catch { return null; }   // cancelled
    const f = await h.getFile();
    await memory?.remember({ name: f.name, handle: h });   // s-3363
    return { handle: h, file: f };
  }

  /** The browser's own file picker → File[] ([] when cancelled). Call it from a click. */
  function pickFiles(inside) {
    return new Promise((done) => {
      const inp = el('input', { type: 'file', multiple: true, accept: '.dwg,.dxf,.cbor,.ifc', className: 'visually-hidden', tabIndex: -1, 'aria-hidden': 'true', dataset: { xrefFiles: '' } });
      const finish = (v) => { inp.remove(); done(v); };
      inp.addEventListener('change', () => finish([...inp.files].filter((f) => EXT.test(f.name))));
      inp.addEventListener('cancel', () => finish([]));
      (inside || root).append(inp);
      inp.click();
    });
  }

  /** Nested files: name them and let the person choose them (the click on the button is what lets a browser open its picker). */
  function askFiles(missing) {
    const names = [...new Set(missing.map((m) => String(m.path).replace(/^.*[\\/]/, '')))];
    return new Promise((done) => {
      let out = [];
      const choose = el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { xrefChoose: '' } }, t('xref.ask.choose'));
      const leave = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { xrefLeave: '' } }, t('xref.ask.leave'));
      const dlg = el('dialog', { className: 'cc-dialog cc-ask', 'aria-labelledby': 'cc-xref-ask-h', dataset: { xrefAsk: '' } },
        el('div', { className: 'cc-plot-head dlg-head-cc' }, el('h2', { className: 'cc-h', id: 'cc-xref-ask-h' }, t('xref.ask.title'))),
        el('div', { className: 'cc-ask-text' }, el('p', {}, t('xref.ask.text')), el('ul', {}, names.map((n) => el('li', {}, n)))),
        el('div', { className: 'cc-plot-foot dlg-foot-cc' }, leave, choose));
      choose.addEventListener('click', async () => {
        const files = memory ? (await memory.choose(true, dlg)).map((c) => c.file) : await pickFiles(dlg);   // s-3363: what is chosen is remembered
        if (!files.length) return;
        for (const f of files) {
          // MW.1364: an IFC file linked twice (two levels) is drawn once for each set of choices
          const wants = missing.filter((m) => fileKey(m.path) === fileKey(f.name));
          const choices = new Map(wants.map((m) => [ifcRecord(m.ifc), m.ifc || null]));
          for (const ifc of choices.size ? choices.values() : [null]) {
            try { out.push({ ...(await entryFrom(f, f.name, ifc)), ...(ifc ? { ifc } : {}) }); } catch (err) { print(t('app.insertf.read_failed', { file: f.name, why: err.message })); }
          }
        }
        dlg.close();
      });
      leave.addEventListener('click', () => dlg.close());
      dlg.addEventListener('keydown', (e) => e.stopPropagation());
      dlg.addEventListener('close', () => { dlg.remove(); done(out); });
      root.append(dlg);
      dlg.showModal();
    });
  }

  /** The folder to search → what repairFromFiles reads, or null. A directory picker where there is one, else several files. */
  async function pickPlace(inside) {
    if (desk() || typeof window.showDirectoryPicker === 'function') {
      let f = null;
      try { f = await fileHost.pickFolder({ write: false, id: 'cadcraft-xref', title: t('xref.panel.folder.title') }); } catch (err) { print(t('xref.panel.failed', { why: String(err?.message || err) })); }
      if (!f) return null;
      const paths = (await f.list({ depth: 8 })).filter((p) => EXT.test(p));
      const sep = f.path && f.path.includes('\\') && !f.path.includes('/') ? '\\' : '/';
      const full = (p) => (f.path ? f.path.replace(/[\\/]$/, '') + sep + p.split('/').join(sep) : '.\\' + p.split('/').join('\\'));
      return { paths, read: async (p, ifc) => entryFrom(await f.read(p), p.split('/').pop(), ifc), savePath: full, fullPath: full };
    }
    const files = await pickFiles(inside);
    if (!files.length) return null;
    const byName = new Map(files.map((f) => [f.name, f]));
    return { paths: [...byName.keys()], read: async (p, ifc) => entryFrom(byName.get(p), p, ifc), savePath: (p) => '.\\' + p, fullPath: (p) => p };
  }

  const readPref = () => {
    let p = null;
    try { p = JSON.parse(win.localStorage.getItem(VIEW_KEY)); } catch { p = null; }
    const known = ['inside', ...COLS];
    return { view: p?.view === 'list' ? 'list' : 'tree', sort: known.includes(p?.sort) ? p.sort : 'name', dir: p?.dir === -1 ? -1 : 1,
      place: p?.place === 'dock' ? 'dock' : 'window', cols: { window: cleanCols(p?.cols?.window, known), dock: cleanCols(p?.cols?.dock, known) } };
  };
  const savePref = (p) => { try { win.localStorage.setItem(VIEW_KEY, JSON.stringify(p)); } catch { /* private window: kept while the page is open */ } };
  const stateText = (n) => (!n.unused ? t('xref.state.' + n.state) : n.state === 'loaded' ? t('xref.state.unused') : t('xref.state.unused.also', { state: t('xref.state.' + n.state) }));

  /** Ask once before the links nothing uses are taken out → true / false. */
  function askDetach(names) {
    return new Promise((done) => {
      let yes = false;
      const no = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { xrefNo: '' } }, t('xref.unused.keep'));
      const go = el('button', { type: 'button', className: 'btn-line btn-danger btn-sm-cc', dataset: { xrefYes: '' } }, t('opt.detach'));
      const q = el('dialog', { className: 'cc-dialog cc-ask', 'aria-labelledby': 'cc-xref-unused-h', dataset: { xrefUnusedAsk: '' } },
        el('div', { className: 'cc-plot-head dlg-head-cc' }, el('h2', { className: 'cc-h', id: 'cc-xref-unused-h' }, t('xref.unused.title'))),
        el('div', { className: 'cc-ask-text' }, el('p', {}, t('xref.unused.ask', { n: names.length })), el('ul', {}, names.map((n) => el('li', {}, n)))),
        el('div', { className: 'cc-plot-foot dlg-foot-cc' }, no, go));
      go.addEventListener('click', () => { yes = true; q.close(); });
      no.addEventListener('click', () => q.close());
      q.addEventListener('keydown', (e) => e.stopPropagation());
      q.addEventListener('close', () => { q.remove(); done(yes); });
      root.append(q);
      q.showModal();
      no.focus();
    });
  }

  // ---- MW.1440: what the window and the side section share ----
  const pref = readPref();
  let selected = null;
  const bodies = new Set();   // the bodies on screen now
  const repaintAll = () => { for (const x of bodies) x.paint(); };
  repaint = repaintAll;
  const setPlace = (place) => { if (pref.place !== place) { pref.place = place; savePref(pref); } };

  /** The panel's body for one place ('window' | 'dock') → { nodes, paint, pickFocus }. */
  function makeBody(place, { pickerHost = () => root, leave = () => {} } = {}) {
    const dock = place === 'dock';
    const body = el('tbody', {});
    const status = el('p', { className: 'cc-note', 'aria-live': 'polite', dataset: { xrefStatus: '' } });
    const btn = (key, label, cls = 'btn-line') => el('button', { type: 'button', className: cls + ' btn-sm-cc', dataset: { xrefDo: key } }, label);
    const add = btn('attach', t('xref.panel.attach')), reload = btn('reload', t('opt.reload')), change = btn('path', t('xref.panel.changepath')), kind = btn('kind', t('xref.panel.makeoverlay')),
      plan = btn('plan', t('ifclink.panel.plan')), edit = btn('edit', t('xref.panel.edit')), inplace = btn('inplace', t('xref.panel.inplace')), detach = btn('detach', t('opt.detach'), 'btn-line btn-danger'), bind = btn('bind', t('opt.bind')), find = btn('find', t('xref.panel.find'), 'btn-plot'), close = btn('close', t('xref.panel.close'));
    const move = btn(dock ? 'window' : 'dock', t(dock ? 'xref.panel.window' : 'xref.panel.dock'));
    const pathBox = el('input', { type: 'text', className: 'form-control', style: 'flex:1 1 16rem;background:var(--sheet-2,#fff)', 'aria-label': t('xref.panel.col.path'), dataset: { xrefPath: '' } });
    const pathRow = el('div', { className: 'cc-row', style: 'gap:.4rem;flex-wrap:wrap;margin-top:.4rem' }, pathBox, btn('setpath', t('xref.panel.setpath')), btn('choose', t('xref.panel.choosefile')));
    pathRow.hidden = true;
    const detachUnused = btn('detachunused', t('xref.panel.detachunused'), 'btn-line btn-danger');
    const views = ['tree', 'list'].map((v) => el('button', { type: 'button', className: 'btn-line btn-sm-cc', 'aria-pressed': String(pref.view === v), dataset: { xrefView: v } }, t('xref.panel.view.' + v)));
    const headRow = el('tr', {});
    const table = el('table', { className: 'table table-sm', style: 'width:100%;margin:0' }, el('thead', {}, headRow), body);
    const scroll = el('div', { style: dock ? 'max-height:40vh;overflow:auto' : 'max-height:50vh;overflow:auto', dataset: { xrefScroll: '' } }, table);
    const tableBox = el('div', { style: 'position:relative' }, scroll);
    const allCols = () => (pref.view === 'list' ? [COLS[0], 'inside', ...COLS.slice(1)] : COLS);
    const isNarrow = () => { if (!dock) return false;   // by the holder's width: the table is hidden while nothing is linked
      const w = holder.getBoundingClientRect().width; return w > 0 && w < NARROW_REM * (parseFloat(win.getComputedStyle(win.document.documentElement).fontSize) || 16); };
    const visibleCols = () => allCols().filter((k) => shows(pref.cols[place], k, isNarrow()));
    const columns = columnControls({ el, t, win, table, headRow, box: tableBox, get: () => pref.cols[place], save: () => savePref(pref), repaint: () => paint(), allCols, visibleCols });
    columns.setNarrow(isNarrow);
    /** The headings: in the list each one sorts, and the one in use says which way. MW.1440: each has a grip; the row ends in the columns menu. */
    function paintHead(cols) {
      headRow.replaceChildren(...cols.map((k) => {
        const label = t('xref.panel.col.' + k), grip = columns.grip(k, label);
        const thStyle = 'position:relative;padding-right:.7rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
        if (pref.view !== 'list') return el('th', { scope: 'col', tabIndex: 0, style: thStyle, title: t('xref.col.keys'), dataset: { xrefCol: k } }, label, grip);
        const on = pref.sort === k;
        const b = el('button', { type: 'button', className: 'btn btn-link p-0 text-start', style: 'color:inherit;text-decoration:none;font:inherit', title: t('xref.col.keys'), dataset: { xrefSort: k } }, label,
          on ? el('i', { className: 'bi bi-caret-' + (pref.dir > 0 ? 'up' : 'down') + '-fill', 'aria-hidden': 'true', style: 'margin-left:.25rem;font-size:.7em' }) : '');
        return el('th', { scope: 'col', style: thStyle, dataset: { xrefCol: k }, ...(on ? { 'aria-sort': pref.dir > 0 ? 'ascending' : 'descending' } : {}) }, b, grip);
      }), columns.endCell());
    }

    const rows = () => flatTree(xrefTree(doc));
    const current = () => rows().find((n) => n.name === selected) || null;
    const say = (text) => { status.textContent = text; print(text); };
    /** The focused thing in the table, so a repaint can give the focus back. */
    const focusKey = () => {
      const a = win.document.activeElement;
      if (!a || !table.contains(a)) return null;
      for (const [key, attr] of [['xrefSort', 'data-xref-sort'], ['xrefRow', 'data-xref-row'], ['xrefCol', 'data-xref-col']]) if (a.dataset[key] !== undefined) return '[' + attr + '="' + CSS.escape(a.dataset[key]) + '"]';
      return a.dataset.xrefColmenu !== undefined ? '[data-xref-colmenu]' : null;
    };

    const watchCell = (n) => { const m = marks.get(n.name), ch = m?.state === 'changed' || m?.state === 'later'; return el('td', { dataset: { xrefWatch: m?.state || (watch.has(n.name) ? 'same' : 'cannot') }, style: ch ? 'font-weight:700' : '' }, n.level === 1 ? watchText(n.name) : ''); };
    const lockCell = (n) => el('td', { style: 'overflow-wrap:anywhere', dataset: { xrefLock: marks.get(n.name)?.lock?.state || 'unknown' } }, n.level === 1 ? lockText(marks.get(n.name)?.lock) : '');
    /** What a column shows, for sorting the columns the panel words itself. */
    const textOf = (n, k) => (k === 'kind' ? t(n.overlay ? 'opt.overlay' : 'opt.attach') : n.level > 1 ? '' : k === 'watch' ? watchText(n.name) : k === 'lock' ? lockText(marks.get(n.name)?.lock) : '');
    function paint() {
      if (columns.dragging) return;
      const flat = pref.view === 'list';
      const list = flat ? sortRows(rows(), pref.sort, pref.dir, textOf) : rows();
      const cols = visibleCols(), narrow = isNarrow();
      const had = focusKey();
      paintHead(cols);
      for (const b of views) b.setAttribute('aria-pressed', String(b.dataset.xrefView === pref.view));
      if (!list.some((n) => n.name === selected)) selected = list[0]?.name || null;
      body.replaceChildren(...(list.length ? list.map((n) => {
        const on = n.name === selected;
        const pick = el('button', { type: 'button', className: 'btn btn-link p-0 text-start', style: 'color:inherit;text-decoration:none;font:inherit' + (on ? ';font-weight:700' : ''), 'aria-pressed': String(on), dataset: { xrefRow: n.name } },
          el('i', { className: 'bi bi-check-lg', 'aria-hidden': 'true', style: 'visibility:' + (on ? 'visible' : 'hidden') + ';margin-right:.25rem' }), n.short);
        pick.addEventListener('click', () => { selected = n.name; pathRow.hidden = true; repaintAll(); body.querySelector('[aria-pressed="true"]')?.focus(); });
        const wrap = dock ? 'normal' : 'anywhere';
        const cell = (v, extra = '') => el('td', { style: 'overflow-wrap:' + wrap + extra }, v);
        const make = {
          name: () => el('td', { style: 'padding-left:' + (0.25 + (flat ? 0 : n.level - 1) * 1.25) + 'rem;white-space:nowrap' }, pick,
            ...(narrow ? [el('div', { className: 'cc-note', style: 'margin:0 0 0 1.25rem;min-width:8rem;white-space:normal;overflow-wrap:anywhere;font-size:.85em', dataset: { xrefSub: '' } }, [stateText(n), n.path].filter(Boolean).join(' · '))] : [])),
          inside: () => el('td', { style: 'overflow-wrap:' + wrap, dataset: { xrefInside: '' } }, insideOf(n)),
          kind: () => cell(t(n.overlay ? 'opt.overlay' : 'opt.attach')), state: () => cell(stateText(n)), watch: () => watchCell(n), lock: () => lockCell(n),
          path: () => el('td', { style: 'overflow-wrap:anywhere' }, n.path), found: () => el('td', { style: 'overflow-wrap:anywhere' }, n.found), refs: () => cell(String(n.refs)),
        };
        return el('tr', { dataset: { xrefName: n.name, xrefState: n.state, ...(n.unused ? { xrefUnused: '' } : {}) }, style: on ? 'outline:2px solid var(--bs-primary,#0d6efd);outline-offset:-2px;background:rgba(13,110,253,.12)' : '' },
          ...cols.map((k) => make[k]()));
      }) : [el('tr', {}, el('td', { colSpan: cols.length + 1 }, t('xref.none')))]));
      columns.apply();
      if (had) table.querySelector(had)?.focus();
      if (dock) {   // nothing linked: say so and offer Attach, with no commands that have nothing to work on
        const none = !list.length;
        tableBox.hidden = viewRow.hidden = buttons.hidden = note.hidden = none;
        empty.hidden = !none;
        if (none) pathRow.hidden = true;
      }
      const n = current(), top = !!n && n.level === 1;
      reload.disabled = edit.disabled = inplace.disabled = !n;
      plan.hidden = !(top && ifcOf(n.name));
      change.disabled = kind.disabled = detach.disabled = bind.disabled = !top;   // a nested link is set in the drawing that holds it
      kind.textContent = t(n?.overlay ? 'xref.panel.makeattach' : 'xref.panel.makeoverlay');
      find.disabled = !list.length;
      detachUnused.hidden = !list.some((x) => x.level === 1 && x.unused);
    }

    /** Load a picked file into a link; one undo step. */
    async function load(name, got, savePath) {
      const r = await loadCore(name, got, savePath);
      status.textContent = r.text;
      return r;
    }

    const act = {
      async reload() {
        const n = current();
        if (!n) return;
        if (n.level === 1 && watch.canCheck(n.name)) { const r = await reloadWatched(n.name); if (r) { status.textContent = r.text; return; } }   // MW.584: a file the panel can read again by itself needs no picker
        const picked = n.level === 1 ? await pickWithHandle() : undefined;
        if (picked === null) return;
        const got = picked ? await entryFrom(picked.file, picked.file.name, ifcOf(n.top)) : await pickDrawing({ ifc: ifcOf(n.top) });   // a nested link is read again through the link on top of it
        if (!got) return;
        if (n.level > 1 && fileKey(got.fileName) !== fileKey(doc.blocks.get(n.top).xref.path)) { say(t('xref.panel.pickparent', { name: n.top, path: doc.blocks.get(n.top).xref.path })); return; }
        const r = await load(n.top, got, keptPath(doc.blocks.get(n.top).xref.path, got.fileName));
        if (picked && !r.refused) { watch.track(n.top, { base: { mtime: picked.file.lastModified, size: picked.file.size }, handle: picked.handle }); marks.delete(n.top); }
      },
      path() { const n = current(); pathRow.hidden = !pathRow.hidden; pathBox.value = n?.path || ''; if (!pathRow.hidden) pathBox.focus(); },
      setpath() {
        const n = current(), v = pathBox.value.trim().slice(0, 255);
        if (!n || !v) return;
        const b = doc.blocks.get(n.name);
        const { found, missing, ...x } = b.xref;   // eslint-disable-line no-unused-vars
        doc.change('XREF', () => doc.defineBlock({ ...b, xref: { ...x, path: v } }));
        pathRow.hidden = true;
        say(t('xref.panel.pathset', { name: n.name, path: v }));
      },
      async choose() {
        const n = current();
        if (!n) return;
        const picked = await pickWithHandle();
        if (picked === null) return;
        const got = picked ? await entryFrom(picked.file, picked.file.name, ifcOf(n.name)) : await pickDrawing({ ifc: ifcOf(n.name) });
        if (!got) return;
        pathRow.hidden = true;
        const r = await load(n.name, got, keptPath(n.path, got.fileName));
        if (picked && !r.refused) { watch.track(n.name, { base: { mtime: picked.file.lastModified, size: picked.file.size }, handle: picked.handle }); marks.delete(n.name); }
      },
      async plan() {   // MW.1364: another level, cut height or below choice for an IFC link; the file is read again
        const n = current();
        if (!n || !ifcOf(n.name)) return;
        const r = watch.canCheck(n.name) ? watch.recs.get(n.name) : null;
        let file = null, picked = null;
        if (r?.handle) file = await r.handle.getFile();
        else if (r?.path && desk()) file = new File([await desk().readFile(r.path)], r.path.replace(/^.*[\\/]/, ''));
        else {
          picked = await pickWithHandle();
          if (picked === null) return;
          if (picked) file = picked.file;
          else file = (await pickFiles(pickerHost()))[0] || null;
        }
        if (!file) return;
        if (!/\.ifc$/i.test(file.name)) { say(t('ifclink.notifc')); return; }
        const { askIfcSettings } = await import('./ifc-link-ui.js');
        const old = ifcOf(n.name);
        const next = await askIfcSettings(file, old, { el, t, root, print, units: doc.meta?.units });
        if (!next) return;
        const got = await entryFrom(file, file.name, next);
        const loaded = await load(n.name, got, keptPath(n.path, file.name));
        if (picked && !loaded.refused) { watch.track(n.name, { base: { mtime: picked.file.lastModified, size: picked.file.size }, handle: picked.handle }); marks.delete(n.name); }
      },
      edit() {   // MW.584: open the linked file to edit it; the note offers Reload when the window is back and the file changed
        const n = current(), r = n && watch.recs.get(n.top || n.name), d = desk();
        if (!n) return;
        if (d && typeof d.openInNewWindow === 'function' && r?.path) { d.openInNewWindow(r.path); say(t('xref.edit.opened', { file: r.path.replace(/^.*[\\/]/, '') })); }
        else say(t('xref.edit.how', { file: n.short || n.name }));
        tick();
      },
      kind() { const n = current(); setKind(doc, n.name, !n.overlay); say(t(n.overlay ? 'xref.kind.attach' : 'xref.kind.overlay', { name: n.name })); },
      detach() { const n = current(); doc.change('XREF', () => detachXref(doc, n.name)); sourcesOf(doc).delete(n.name); say(t('xref.detached', { name: n.name })); },
      bind() { const n = current(); doc.change('XREF', () => bindXref(doc, n.name)); sourcesOf(doc).delete(n.name); say(t('xref.bound', { name: n.name })); },
      async detachunused() {
        const names = xrefTree(doc).filter((x) => x.unused).map((x) => x.name);
        if (!names.length || !(await askDetach(names))) return;
        doc.change('XREF', () => { for (const name of names) detachXref(doc, name); });
        for (const name of names) sourcesOf(doc).delete(name);
        say(t('xref.unused.detached', { n: names.length, names: names.join(', ') }));
      },
      async find() {
        const found = await pickPlace(pickerHost());
        if (!found) return;
        status.textContent = t('xref.panel.searching');
        const mark = doc.mark();
        const r = await repairFromFiles(doc, { ...found, sources: sourcesOf(doc), hostPath: hostPath() });
        doc.squash(mark, 'XREF');
        for (const line of nestedLines({ circles: r.circles }, t)) print(line);
        say(r.total ? t('xref.panel.repaired', { done: r.repaired, n: r.total }) : t('xref.panel.nothing'));
      },
    };

    const viewRow = el('div', { className: 'cc-row', role: 'group', 'aria-label': t('xref.panel.view'), style: 'gap:.4rem;margin-bottom:.4rem;flex-wrap:wrap' }, views, dock ? null : el('span', { style: 'margin-left:auto' }, move));
    const addNone = btn('attach', t('xref.panel.attach'), 'btn-plot');
    const empty = el('div', { dataset: { xrefEmpty: '' } }, el('p', { className: 'cc-note' }, t('xref.none')), attach ? addNone : null);
    empty.hidden = true;
    const buttons = el('div', { className: 'cc-row', style: 'gap:.4rem;flex-wrap:wrap;margin-top:.6rem' }, attach ? add : null, find, reload, editInPlace ? inplace : null, edit, plan, change, kind, detach, bind, detachUnused);
    const note = el('p', { className: 'cc-note' }, t('xref.panel.note'));
    const holder = el('div', { dataset: { xrefBody: place } }, dock ? el('div', { style: 'margin-bottom:.4rem' }, move) : null, viewRow, tableBox, dock ? empty : null, buttons, pathRow, note, status);

    let busy = false;
    holder.addEventListener('click', async (e) => {
      const view = e.target.closest('button[data-xref-view]')?.dataset.xrefView, sort = e.target.closest('button[data-xref-sort]')?.dataset.xrefSort;
      if (dock) setPlace('dock');
      if (view || sort) {
        if (view) pref.view = view;
        else { pref.dir = pref.sort === sort ? -pref.dir : 1; pref.sort = sort; }
        savePref(pref); repaintAll(); return;
      }
      const key = e.target.closest('button[data-xref-do]')?.dataset.xrefDo;
      if (!key || busy) return;
      if (key === 'dock' || key === 'window') { leave(key); return; }
      if (doc.refEdit && key !== 'edit') { say(t('xref.inplace.busy')); return; }   // MW.1335: finish the edit in place first
      // MW.1440: the side panel does not block the drawing, so a command may be waiting there; a link change would join its undo step
      if (dock && running()) { say(t('xref.dock.busy')); return; }
      if (key === 'inplace') { const n = current(); if (!n) return; if (n.level > 1) { say(t('xref.inplace.nested', { name: n.name })); return; } leave('inplace'); if (dock) focusCommandLine(); await editInPlace(n.name); return; }   // MW.1335: REFEDIT on one of its references
      if (key === 'attach') { leave('attach'); if (dock) focusCommandLine(); await attach(); return; }   // XATTACH itself: one file or several, then the point in the drawing
      busy = true;
      try { await act[key](); } catch (err) { say(t('xref.panel.failed', { why: String(err?.message || err) })); } finally { busy = false; }
      doc.emitLayers?.();
      redraw();
      repaintAll();
    });
    return { holder, paint, close, tableBox, pickFocus: () => holder.querySelector('[data-xref-row][aria-pressed="true"]')?.focus(), reset() { pathRow.hidden = true; status.textContent = ''; }, end: () => columns.close(), say };
  }

  // ---- the window ----
  function openWindow({ remember = true } = {}) {
    if (remember) setPlace('window');
    return new Promise((done) => {
      let then = null, box = null;
      const dlg = el('dialog', { className: 'cc-dialog cc-ask', style: 'width:min(64rem,calc(100vw - 2rem))', 'aria-labelledby': 'cc-xref-h', dataset: { xrefPanel: '' } },
        el('div', { className: 'cc-plot-head dlg-head-cc' }, el('h2', { className: 'cc-h', id: 'cc-xref-h' }, t('toolbar.xref'))));
      box = makeBody('window', { pickerHost: () => dlg, leave: (key) => { then = key; dlg.close(); } });
      const foot = el('div', { className: 'cc-plot-foot dlg-foot-cc' }, box.close);
      box.close.addEventListener('click', () => dlg.close());
      dlg.append(el('div', { className: 'cc-ask-text' }, box.holder), foot);
      dlg.addEventListener('keydown', (e) => e.stopPropagation());
      dlg.addEventListener('close', () => {
        bodies.delete(box); box.end(); dlg.remove();
        if (then === 'dock') { if (!openDock()) { print(t('xref.dock.hidden')); focusCommandLine(); } } else if (then !== 'attach') focusCommandLine();   // 'inplace' too: REFEDIT is typed for the person
        done();
      });
      bodies.add(box);
      root.append(dlg);
      dlg.showModal();
      box.paint();
      tick();
    });
  }

  // ---- the side panel's section (ui.inc [data-xref-sec]) ----
  const sec = root.querySelector?.('[data-xref-sec]') || null;
  const slot = sec?.querySelector('[data-xref-holder]') || null;
  let docked = null, shownWidth = 0, soon = 0;
  const laidOut = () => !!slot && slot.getClientRects().length > 0;
  /** Make or drop the section's body as the section is opened and folded: a folded section costs nothing. */
  function syncDock() {
    if (!slot) return;
    if (!laidOut()) { if (docked) { bodies.delete(docked); docked.end(); slot.replaceChildren(); docked = null; shownWidth = 0; } return; }
    if (!docked) {
      docked = makeBody('dock', { leave: (key) => { if (key === 'window') openWindow(); } });
      bodies.add(docked);
      slot.replaceChildren(docked.holder);
      docked.paint();
      tick();
    }
    const w = Math.round(slot.getBoundingClientRect().width);
    if (w !== shownWidth) { shownWidth = w; docked.paint(); }
  }
  if (slot) {
    if (typeof win.ResizeObserver === 'function') new win.ResizeObserver(() => win.requestAnimationFrame(syncDock)).observe(slot);
    // a focused button keeps Enter and Space, a text box keeps every key: the command line does not take them
    slot.addEventListener('keydown', (e) => { if (e.target.matches('input, textarea') || e.key === 'Enter' || e.key === ' ') e.stopPropagation(); });
  }
  /** → false when the section cannot be shown (its panel is hidden): the window opens instead. */
  function openDock() {
    if (!sec) return false;
    sec.querySelector('.cc-sec-head[data-af="closed"]')?.click();   // the shell's fold (app-settings.js): a closed section opens
    syncDock();
    if (!docked) return false;
    setPlace('dock');
    sec.scrollIntoView?.({ block: 'nearest' });
    docked.paint();
    docked.pickFocus();
    return true;
  }
  // every edit, attach, detach, bind, reload, erase, insert, Undo and Redo, another drawing: the panel on screen is drawn again
  doc.on?.((kind) => {
    if (kind === 'load') { selected = null; for (const x of bodies) x.reset(); }
    if (!bodies.size) return;
    win.clearTimeout(soon);
    soon = win.setTimeout(repaintAll, 60);
  });

  async function open() {
    if (pref.place !== 'dock') { await openWindow(); return; }
    if (!openDock()) await openWindow({ remember: false });   // the side panel is closed: the window, this time
  }
  /** A link was loaded from a picked file (XATTACH, XREF Reload): watch it when the pick came with a handle, else it stays "cannot check here". */
  function watched(name, got) {
    marks.delete(name);
    reloaded(name);
    if (got?.handle && got.file) watch.track(name, { base: { mtime: got.file.lastModified, size: got.file.size }, handle: got.handle });
    else watch.untrack(name);
    tick();
  }
  return { open, askFiles, watched, check: tick, dock: openDock, watch, note: showNote };   // watch, note: MW.1335 (xref-edit-ui.js)
}
