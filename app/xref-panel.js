/* SPDX-License-Identifier: Apache-2.0 */
/**
 * xref-panel.js — the Linked drawings panel (XREFPANEL; 0.14 MW.242): every link and what is inside it, its kind, state, saved
 * and found path and reference count; Reload, Change path, Find in a folder, Make overlay / Make attached, Detach, Bind. The
 * rules are xref.js and xref-nested.js; this is the dialog and the file picking.
 *
 *   installXrefPanel(…) → { open(), askFiles(missing) → [{ drawing, fileName }] }
 *
 * A browser cannot read a path: every file comes from a pick (a file, several files, or a folder). Studio reads the folder's
 * files by path.
 */
import { detachXref, bindXref } from './xref.js';
import { xrefTree, flatTree, loadAsking, nestedLines, keptPath, setKind, repairFromFiles, sourcesOf, fileKey } from './xref-nested.js';
import { XrefWatch, WATCH_MS } from './xref-watch.js';   // MW.584: a note when a linked file changes, and who has it open
import { linkCandidates } from './xref-open.js';

const EXT = /\.(dwg|dxf|cbor)$/i;

export function installXrefPanel({ root, el, t, doc, print, fileHost, readDrawing, pickDrawing, hostFile = () => null, redraw = () => {}, focusCommandLine = () => {}, lockMe = () => ({}), attach = null, win = window }) {
  const desk = () => (fileHost?.desktop && typeof fileHost.desktop.readFile === 'function' ? fileHost.desktop : null);
  const hostPath = () => (desk() ? hostFile()?.path || null : null);

  async function entryFrom(bytes, name) {
    const { drawing } = await readDrawing(new File([bytes], name), (name.match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase());
    return { drawing, fileName: name };
  }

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
  let repaint = null, noteBox = null;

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
    if (r.handle) { const f = await r.handle.getFile(); return { entry: await entryFrom(f, f.name), st: { mtime: f.lastModified, size: f.size } }; }
    const d = desk(); if (!d || !r.path) return null;
    const bytes = await d.readFile(r.path), st = await d.stat?.(r.path);
    return { entry: await entryFrom(bytes, r.path.replace(/^.*[\\/]/, '')), st: st ? { mtime: st.mtime ?? st.mtimeMs ?? 0, size: st.size } : { mtime: 0, size: bytes.length } };
  }
  /** Load a file into a link; one undo step. → the text for the status line, or null when refused. */
  async function loadCore(name, got, savePath) {
    const mark = doc.mark();
    const r = await loadAsking(doc, name, got, { savePath, hostPath: hostPath(), byName: true }, askFiles);
    for (const line of nestedLines(r, t)) print(line);
    if (r.refused) return { refused: true, text: nestedLines(r, t)[0] };
    doc.squash(mark, 'XREF');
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
    try { [h] = await win.showOpenFilePicker({ multiple: false, types: [{ description: t('files.type.drawings'), accept: { 'application/octet-stream': ['.dwg', '.dxf', '.cbor'] } }] }); } catch { return null; }   // cancelled
    const f = await h.getFile();
    return { handle: h, file: f };
  }

  /** The browser's own file picker → File[] ([] when cancelled). Call it from a click. */
  function pickFiles(inside) {
    return new Promise((done) => {
      const inp = el('input', { type: 'file', multiple: true, accept: '.dwg,.dxf,.cbor', className: 'visually-hidden', tabIndex: -1, 'aria-hidden': 'true', dataset: { xrefFiles: '' } });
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
        const files = await pickFiles(dlg);
        if (!files.length) return;
        for (const f of files) {
          try { out.push(await entryFrom(f, f.name)); } catch (err) { print(t('app.insertf.read_failed', { file: f.name, why: err.message })); }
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
      return { paths, read: async (p) => entryFrom(await f.read(p), p.split('/').pop()), savePath: full, fullPath: full };
    }
    const files = await pickFiles(inside);
    if (!files.length) return null;
    const byName = new Map(files.map((f) => [f.name, f]));
    return { paths: [...byName.keys()], read: async (p) => entryFrom(byName.get(p), p), savePath: (p) => '.\\' + p, fullPath: (p) => p };
  }

  function open() {
    let selected = null;
    const body = el('tbody', {});
    const status = el('p', { className: 'cc-note', 'aria-live': 'polite', dataset: { xrefStatus: '' } });
    const btn = (key, label, cls = 'btn-line') => el('button', { type: 'button', className: cls + ' btn-sm-cc', dataset: { xrefDo: key } }, label);
    const add = btn('attach', t('xref.panel.attach')), reload = btn('reload', t('opt.reload')), change = btn('path', t('xref.panel.changepath')), kind = btn('kind', t('xref.panel.makeoverlay')),
      edit = btn('edit', t('xref.panel.edit')), detach = btn('detach', t('opt.detach'), 'btn-line btn-danger'), bind = btn('bind', t('opt.bind')), find = btn('find', t('xref.panel.find'), 'btn-plot'), close = btn('close', t('xref.panel.close'));
    const pathBox = el('input', { type: 'text', className: 'form-control', style: 'flex:1 1 16rem;background:var(--sheet-2,#fff)', 'aria-label': t('xref.panel.col.path'), dataset: { xrefPath: '' } });
    const pathRow = el('div', { className: 'cc-row', style: 'gap:.4rem;flex-wrap:wrap;margin-top:.4rem' }, pathBox, btn('setpath', t('xref.panel.setpath')), btn('choose', t('xref.panel.choosefile')));
    pathRow.hidden = true;
    const head = ['name', 'kind', 'state', 'watch', 'lock', 'path', 'found', 'refs'].map((k) => el('th', { scope: 'col' }, t('xref.panel.col.' + k)));
    const table = el('table', { className: 'table table-sm', style: 'width:100%;margin:0' }, el('thead', {}, el('tr', {}, head)), body);

    const rows = () => flatTree(xrefTree(doc));
    const current = () => rows().find((n) => n.name === selected) || null;
    const say = (text) => { status.textContent = text; print(text); };

    const watchCell = (n) => { const m = marks.get(n.name), ch = m?.state === 'changed' || m?.state === 'later'; return el('td', { dataset: { xrefWatch: m?.state || (watch.has(n.name) ? 'same' : 'cannot') }, style: ch ? 'font-weight:700' : '' }, n.level === 1 ? watchText(n.name) : ''); };
    const lockCell = (n) => el('td', { style: 'overflow-wrap:anywhere', dataset: { xrefLock: marks.get(n.name)?.lock?.state || 'unknown' } }, n.level === 1 ? lockText(marks.get(n.name)?.lock) : '');
    function paint() {
      const list = rows();
      if (!list.some((n) => n.name === selected)) selected = list[0]?.name || null;
      body.replaceChildren(...(list.length ? list.map((n) => {
        const on = n.name === selected;
        const pick = el('button', { type: 'button', className: 'btn btn-link p-0 text-start', style: 'color:inherit;text-decoration:none;font:inherit' + (on ? ';font-weight:700' : ''), 'aria-pressed': String(on), dataset: { xrefRow: n.name } },
          el('i', { className: 'bi bi-check-lg', 'aria-hidden': 'true', style: 'visibility:' + (on ? 'visible' : 'hidden') + ';margin-right:.25rem' }), n.short);
        pick.addEventListener('click', () => { selected = n.name; pathRow.hidden = true; paint(); body.querySelector('[aria-pressed="true"]')?.focus(); });
        const cell = (v, extra = '') => el('td', { style: 'overflow-wrap:anywhere' + extra }, v);
        return el('tr', { dataset: { xrefName: n.name, xrefState: n.state }, style: on ? 'outline:2px solid var(--bs-primary,#0d6efd);outline-offset:-2px;background:rgba(13,110,253,.12)' : '' },
          el('td', { style: 'padding-left:' + (0.25 + (n.level - 1) * 1.25) + 'rem;white-space:nowrap' }, pick),
          cell(t(n.overlay ? 'opt.overlay' : 'opt.attach')), cell(t('xref.state.' + n.state)), watchCell(n), lockCell(n), cell(n.path), cell(n.found), cell(String(n.refs)));
      }) : [el('tr', {}, el('td', { colSpan: 8 }, t('xref.none')))]));
      const n = current(), top = !!n && n.level === 1;
      reload.disabled = edit.disabled = !n;
      change.disabled = kind.disabled = detach.disabled = bind.disabled = !top;   // a nested link is set in the drawing that holds it
      kind.textContent = t(n?.overlay ? 'xref.panel.makeattach' : 'xref.panel.makeoverlay');
      find.disabled = !list.length;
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
        const got = picked ? await entryFrom(picked.file, picked.file.name) : await pickDrawing();   // a nested link is read again through the link on top of it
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
        const got = picked ? await entryFrom(picked.file, picked.file.name) : await pickDrawing();
        if (!got) return;
        pathRow.hidden = true;
        const r = await load(n.name, got, keptPath(n.path, got.fileName));
        if (picked && !r.refused) { watch.track(n.name, { base: { mtime: picked.file.lastModified, size: picked.file.size }, handle: picked.handle }); marks.delete(n.name); }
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
      async find() {
        const place = await pickPlace(dlg);
        if (!place) return;
        status.textContent = t('xref.panel.searching');
        const mark = doc.mark();
        const r = await repairFromFiles(doc, { ...place, sources: sourcesOf(doc), hostPath: hostPath() });
        doc.squash(mark, 'XREF');
        for (const line of nestedLines({ circles: r.circles }, t)) print(line);
        say(r.total ? t('xref.panel.repaired', { done: r.repaired, n: r.total }) : t('xref.panel.nothing'));
      },
    };

    const dlg = el('dialog', { className: 'cc-dialog cc-ask', style: 'width:min(64rem,calc(100vw - 2rem))', 'aria-labelledby': 'cc-xref-h', dataset: { xrefPanel: '' } },
      el('div', { className: 'cc-plot-head dlg-head-cc' }, el('h2', { className: 'cc-h', id: 'cc-xref-h' }, t('toolbar.xref'))),
      el('div', { className: 'cc-ask-text' },
        el('div', { style: 'max-height:50vh;overflow:auto' }, table),
        el('div', { className: 'cc-row', style: 'gap:.4rem;flex-wrap:wrap;margin-top:.6rem' }, attach ? add : null, find, reload, edit, change, kind, detach, bind),
        pathRow, el('p', { className: 'cc-note' }, t('xref.panel.note')), status),
      el('div', { className: 'cc-plot-foot dlg-foot-cc' }, close));

    return new Promise((done) => {
      let busy = false;
      dlg.addEventListener('click', async (e) => {
        const key = e.target.closest('button[data-xref-do]')?.dataset.xrefDo;
        if (!key || busy) return;
        if (key === 'close') { dlg.close(); return; }
        if (key === 'attach') { dlg.close(); await attach(); return; }   // XATTACH itself: one file or several, then the point in the drawing
        busy = true;
        try { await act[key](); } catch (err) { say(t('xref.panel.failed', { why: String(err?.message || err) })); } finally { busy = false; }
        doc.emitLayers?.();
        redraw();
        paint();
      });
      dlg.addEventListener('keydown', (e) => e.stopPropagation());
      dlg.addEventListener('close', () => { repaint = null; dlg.remove(); focusCommandLine(); done(); });
      repaint = () => { if (dlg.isConnected) paint(); };
      paint();
      tick();
      root.append(dlg);
      dlg.showModal();
    });
  }
  /** A link was loaded from a picked file (XATTACH, XREF Reload): watch it when the pick came with a handle, else it stays "cannot check here". */
  function watched(name, got) {
    marks.delete(name);
    if (got?.handle && got.file) watch.track(name, { base: { mtime: got.file.lastModified, size: got.file.size }, handle: got.handle });
    else watch.untrack(name);
    tick();
  }
  return { open, askFiles, watched, check: tick };
}
