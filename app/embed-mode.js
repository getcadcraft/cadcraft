/* SPDX-License-Identifier: Apache-2.0 */
/**
 * embed-mode.js: CadCraft inside a frame of another web page (MW.1197; /lab/cadcraft?embed=view or ?embed=edit; the page around it can be
 * the same site or one the site's owner listed). A DOM-free core (the address, the refusal list, the message listener) and a small mount.
 *
 *   view  the drawing to look at: pan, zoom, Fit, layers, layout tabs, Measure. Anything that would change it is refused in one place
 *         (the command runner, and Doc.change behind it), a dropped file is refused, nothing is kept for recovery, no start-up template.
 *   edit  the whole editor; Save and Save As go to the page around it while one is connected (a `hello` was answered).
 *
 * The `message` listener exists only in a frame in one of these two modes. It answers only the frame's parent window, only from an
 * allowed origin (the frame's own, or one in the page's `cc-embed` list), always names that one origin when it posts, and never answers a
 * message from anywhere else, not even with an error. Nothing from a message is put into HTML or into location; `open { url }` takes
 * the same fetch rules as `src` (credentials omitted, http and https, size capped).
 */
import * as P from './embed-protocol.js';

/** Commands that leave the drawing as it is (look at it, measure it). Everything else is refused in look mode: a list of what is allowed
 *  can never miss a new command that edits. The Node test checks every name here is in the command table. */
export const LOOK_ALLOWED = Object.freeze(['ZOOM', 'REGEN', 'REGENALL', 'DIST', 'AREA', 'MEASUREGEOM', 'ID', 'LIST', 'HELP', 'MODEL']);

/** What the address asks for. mode is null unless embed is `view` or `edit` (`1`, the Studio panel's value, is not ours). */
export function readAddress(search) {
  const q = new URLSearchParams(String(search || ''));
  const e = q.get('embed');
  const mode = e === 'view' || e === 'edit' ? e : null;
  const src = q.get('src') || '';
  return { mode, src: mode && src.length <= 2048 ? src : '', layout: mode ? q.get('layout') || '' : '', download: mode ? q.get('download') === '1' : false, name: mode ? (q.get('name') || '').slice(0, P.MAX_NAME) : '' };
}

/** The file name an address shows: its last path piece, decoded, with no folder; '' when there is none. */
export function nameFromUrl(u) {
  try { const p = new URL(u, 'http://x.invalid/').pathname.split('/').filter(Boolean).pop() || ''; return decodeURIComponent(p).replace(/[\\/]/g, '').slice(0, P.MAX_NAME); } catch { return ''; }
}

/** Is this command refused in look mode? `name` as typed or an alias; `lookup` finds the command object (commands.js lookup). */
export function lookRefuses(name, lookup, download = false) {
  const cmd = lookup ? lookup(name) : null;
  if (cmd && download && (cmd.name === 'SAVE' || cmd.name === 'SAVEAS')) return false;   // a frame started with download=1 may hand the drawing out
  return !(cmd && LOOK_ALLOWED.includes(cmd.name));
}

/** The names in `all` (the command table's names) that look mode refuses. */
export const refusedNames = (all) => all.filter((n) => !LOOK_ALLOWED.includes(n));

/**
 * The frame's side of the conversation. `o`: { win, parent, own, allowed, state: { mode, download }, post(msg, origin, transfer), handlers, referrerOrigin }.
 * handlers[type](message) → fields of the answer (or a promise of them); a thrown { code, message } becomes `error`.
 * → { ready(), connected(), send(type, fields, transfer), destroy() }.
 */
export function createFrameSide(o) {
  let peer = '';           // the one origin we post to (set by a valid message or an allowed referrer)
  let readySent = false;
  const origins = P.cleanOrigins(o.allowed);
  const sendTo = (origin, type, fields, id, transfer) => { if (!origin) return; o.post(P.make(type, fields, id), origin, transfer); };
  const sendReady = (origin) => { if (readySent || !origin) return; readySent = true; peer = origin; sendTo(origin, 'ready', { mode: o.state.mode, app: 'cadcraft', version: o.version || '', protocol: P.NAME, v: P.VERSION, versions: P.VERSIONS }, null); };
  async function onMessage(ev) {
    if (!ev || ev.source !== o.parent) return;                       // only the page that holds this frame
    if (!P.checkOrigin(ev.origin, origins, o.own)) return;           // a wrong origin gets no answer at all, not even an error
    const m = ev.data;
    if (!P.isEnvelope(m)) return;                                    // not ours: ignored
    const id = m.id ?? null;
    const check = P.checkPageMessage(m, { mode: o.state.mode, download: o.state.download });
    if (!check.ok) { sendTo(ev.origin, 'error', { code: check.code, message: check.message, ...(check.versions ? { versions: check.versions } : {}), of: m.type }, id); return; }
    if (!readySent || !peer) { peer = ev.origin; }
    if (m.type === 'hello') { readySent = false; sendReady(ev.origin); return; }
    if (ev.origin !== peer) peer = ev.origin;
    try {
      const h = o.handlers[m.type];
      if (!h) { sendTo(ev.origin, 'error', { code: 'unknown', message: 'unknown type', of: m.type }, id); return; }
      const out = await h(m, ev.origin);
      if (out === undefined) return;
      const { _type, _transfer, ...rest } = out || {};
      sendTo(ev.origin, _type || 'ack', { of: m.type, ...rest }, id, _transfer);
    } catch (err) {
      sendTo(ev.origin, 'error', { code: P.ERROR_CODES.includes(err?.code) ? err.code : 'bad', message: String(err?.message || err).slice(0, 300), of: m.type }, id);
    }
  }
  o.win.addEventListener('message', onMessage);
  // `ready` goes to the parent when the page that framed us is one we may speak to; else it waits for the first valid `hello`
  const ref = o.referrerOrigin || '';
  if (ref && P.checkOrigin(ref, origins, o.own)) sendReady(ref);
  return {
    ready: sendReady,
    connected: () => !!peer,
    peer: () => peer,
    send(type, fields = {}, transfer) { sendTo(peer, type, fields, null, transfer); },
    sendTo: (origin, type, fields, id, transfer) => { if (P.checkOrigin(origin, origins, o.own)) sendTo(origin, type, fields, id, transfer); },
    destroy() { o.win.removeEventListener('message', onMessage); },
  };
}

/** Fetch a drawing for `src` / `open { url }`: the visitor's browser, no cookies, http and https only, capped. → File. Throws { code, message }. */
export async function fetchDrawing(url, { name = '', fetchFn = globalThis.fetch, max = P.MAX_BYTES, base = globalThis.location?.href } = {}) {
  let u;
  try { u = new URL(String(url), base); } catch { throw Object.assign(new Error('not an address'), { code: 'bad' }); }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw Object.assign(new Error('only http and https addresses'), { code: 'bad' });
  let res;
  try { res = await fetchFn(u.href, { credentials: 'omit', redirect: 'follow', referrerPolicy: 'no-referrer' }); } catch (err) { throw Object.assign(new Error('the file could not be fetched (' + (err?.message || 'network') + ')'), { code: 'fetch' }); }
  if (!res.ok) throw Object.assign(new Error('the file could not be fetched (' + res.status + ')'), { code: 'fetch' });
  const len = Number(res.headers?.get?.('content-length') || 0);
  if (len > max) throw Object.assign(new Error('the file is too big'), { code: 'toobig' });
  const buf = await res.arrayBuffer();
  if (buf.byteLength > max) throw Object.assign(new Error('the file is too big'), { code: 'toobig' });
  const nm = name || nameFromUrl(u.href) || 'drawing.dxf';
  return new File([buf], nm);
}

// ---------------------------------------------------------------------------------------------------------------------------------
// The mount (DOM): called once by cadcraft.js after the app is wired. Does nothing outside view / edit.

const isFramed = () => { try { return window.parent !== window; } catch { return true; } };

/** → null when the address does not ask for a mode of ours. ctx: { root, doc, view, engine, host, t, print, openLocal, lookup, commandNames, bytesOf, tabsRefresh }. */
export function mountEmbed(ctx) {
  const addr = readAddress(location.search);
  if (!addr.mode) return null;
  const { root, doc, view, engine, host, t, print } = ctx;
  const body = document.body;
  if (!isFramed()) {   // a top-level window: the mode is for frames
    const note = document.createElement('p');
    note.className = 'cc-embed-note';
    note.textContent = t('embed.top_level');
    root.prepend(note);
    return null;
  }
  const state = { mode: addr.mode, download: addr.download, dirty: false, name: '' };
  let cfg = { allowed: [] };
  try { cfg = JSON.parse(document.getElementById('cc-embed')?.textContent || '{}') || {}; } catch { cfg = {}; }
  const allowed = P.cleanOrigins(cfg.origins);

  // ---- bar ----
  const bar = document.createElement('div');
  bar.className = 'cc-embed-bar';
  bar.setAttribute('role', 'toolbar');
  bar.setAttribute('aria-label', t('embed.bar'));
  bar.innerHTML = '<span class="cc-embed-name" data-embed-name></span>'
    + '<button type="button" data-embed-fit></button><span class="cc-embed-pop"><button type="button" data-embed-layers aria-haspopup="true" aria-expanded="false"></button><div class="cc-embed-list" data-embed-list hidden></div></span>'
    + '<button type="button" data-embed-measure></button><span class="cc-embed-msg" data-embed-msg role="status"></span>';
  bar.querySelector('[data-embed-fit]').textContent = t('embed.fit');
  bar.querySelector('[data-embed-layers]').textContent = t('embed.layers');
  bar.querySelector('[data-embed-measure]').textContent = t('embed.measure');
  root.prepend(bar);
  const nameEl = bar.querySelector('[data-embed-name]'), msgEl = bar.querySelector('[data-embed-msg]'), listEl = bar.querySelector('[data-embed-list]');
  let msgTimer = 0;
  const say = (text, sticky = false) => { msgEl.textContent = text; clearTimeout(msgTimer); if (text && !sticky) msgTimer = setTimeout(() => { msgEl.textContent = ''; }, 5000); };
  const applyMode = () => {
    body.classList.toggle('embed-look', state.mode === 'view');
    body.classList.toggle('embed-edit', state.mode === 'edit');
    bar.hidden = state.mode !== 'view';
    if (state.mode === 'view') { try { engine.escape?.(); } catch { /* nothing running */ } }
  };
  const refuse = () => { say(t('embed.look.refused')); print(t('embed.look.refused')); };

  // ---- the doors: commands, then the document's own change step ----
  const run = engine.run.bind(engine);
  engine.run = async (name, direct = null) => {
    if (state.mode === 'view' && (direct || lookRefuses(name, ctx.lookup, state.download))) { refuse(); return undefined; }
    return run(name, direct);
  };
  const change = doc.change.bind(doc);
  doc.change = (label, fn) => {
    if (state.mode === 'view' && !doc.pending) { refuse(); return undefined; }
    return change(label, fn);
  };
  for (const type of ['drop', 'paste']) window.addEventListener(type, (e) => { if (state.mode !== 'view') return; e.preventDefault(); e.stopImmediatePropagation(); refuse(); }, true);
  window.addEventListener('dragover', (e) => { if (state.mode === 'view') { e.preventDefault(); e.stopImmediatePropagation(); if (e.dataTransfer) e.dataTransfer.dropEffect = 'none'; } }, true);
  window.addEventListener('keydown', (e) => {   // keys that would change the drawing without going through the runner's name (Delete, Ctrl+X/V/Z/Y)
    if (state.mode !== 'view') return;
    const k = String(e.key || '').toLowerCase();
    if (k === 'delete' || k === 'backspace' || ((e.ctrlKey || e.metaKey) && ['x', 'v', 'z', 'y', 'd', 's'].includes(k))) { e.preventDefault(); e.stopImmediatePropagation(); refuse(); }
  }, true);
  host.embedMode = () => state.mode;

  // ---- the page around it ----
  const own = location.origin;
  const referrerOrigin = (() => {
    try { const a = location.ancestorOrigins; if (a && a.length) return a[0]; } catch { /* not there */ }
    try { return P.originOf(document.referrer); } catch { return ''; }
  })();
  let layersOn = new Map();
  const layerList = () => [...doc.layers.values()].map((l) => ({ name: l.name, on: l.on !== false && !l.frozen }));
  const layoutNames = () => doc.layouts.map((l) => l.name);
  const extents = () => { try { const b = view.extents(); return b && Number.isFinite(b.minX) && Number.isFinite(b.maxX) ? { minX: b.minX, minY: b.minY, maxX: b.maxX, maxY: b.maxY } : null; } catch { return null; } };
  const openedInfo = () => ({ name: state.name, layouts: layoutNames(), layers: doc.layers.size, extents: extents(), units: doc.meta?.units ?? null });
  const side = createFrameSide({
    win: window, parent: window.parent, own, allowed, state, referrerOrigin, version: cfg.version || '',
    post: (msg, origin, transfer) => { try { window.parent.postMessage(msg, origin, transfer && transfer.length ? transfer : undefined); } catch (err) { console.warn('embed post:', err); } },
    handlers: {
      open: async (m) => {
        const file = m.bytes ? new File([m.bytes], m.name || 'drawing.dxf') : await fetchDrawing(m.url, { name: m.name });
        await openFile(file);
        return { _type: 'opened', ...openedInfo() };
      },
      mode: (m) => { state.mode = m.mode; applyMode(); return { mode: state.mode }; },
      fit: () => { view.fit(); return {}; },
      zoom: (m) => { const [x1, y1, x2, y2] = m.window; view.fit({ minX: Math.min(x1, x2), minY: Math.min(y1, y2), maxX: Math.max(x1, x2), maxY: Math.max(y1, y2) }, 1); return {}; },
      layers: () => ({ _type: 'layers', layers: layerList() }),
      layer: (m) => { const l = doc.layers.get(m.name); if (!l) throw Object.assign(new Error('no such layer'), { code: 'bad' }); setLayerOn(l, m.on); return { _type: 'layers', layers: layerList() }; },
      layout: (m) => { const l = doc.layouts.find((x) => x.name === m.name); if (!l && m.name !== 'Model') throw Object.assign(new Error('no such layout'), { code: 'bad' }); host.showSpace(l || null); view.fit(); return {}; },
      get: async (m) => { const format = m.format === 'dxf' ? 'dxf' : 'dwg'; const bytes = await drawingBytes(format); return { _type: 'got', format, name: state.name || doc.meta.name || 'Drawing1', bytes: bytes.buffer, _transfer: [bytes.buffer] }; },
      saved: (m) => { if (m.ok && savedVersion === doc.version) doc.markSaved(); else if (m.ok) { /* an edit came after the save: it stays unsaved */ } return {}; },
    },
  });
  let savedVersion = -1;
  function setLayerOn(l, on) {   // what is shown, not an edit: no undo step, the drawing is not marked changed
    l.on = !!on;
    try { view.regen?.(true); } catch { /* older view */ }
    view.invalidate(true);
    listLayers();
  }
  async function drawingBytes(format) {
    const data = await ctx.bytesOf(format);
    if (typeof data === 'string') return new TextEncoder().encode(data);
    if (data instanceof Blob) return new Uint8Array(await data.arrayBuffer());
    return new Uint8Array(data.buffer ? data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) : data);
  }
  /** Save and Save As (saveFile asks): hand the bytes to the page while one is connected. → null when none is (the app saves as always). */
  host.embedConnected = () => side.connected();
  host.embedSave = async (arg) => { if (!side.connected()) return null; return host.embedSaveNow(arg); };
  host.embedSaveNow = async ({ data, name, format }) => {
    if (state.mode === 'view' && !state.download) { refuse(); return { ok: false }; }
    const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data instanceof Blob ? new Uint8Array(await data.arrayBuffer()) : new Uint8Array(data);
    savedVersion = doc.version;
    side.send('save', { name, format: /^dxf/.test(format) ? 'dxf' : format, bytes: bytes.buffer, size: bytes.byteLength }, [bytes.buffer]);
    return { ok: true };
  };
  const fail = (err) => { const key = 'embed.err.' + err?.code, msg = ctx.has?.(key) ? t(key) : String(err?.message || err); say(msg, true); print(msg); side.send('error', { code: P.ERROR_CODES.includes(err?.code) ? err.code : 'bad', message: msg.slice(0, 300) }); };
  async function openFile(file) {
    if (file.size > P.MAX_BYTES) throw Object.assign(new Error(t('embed.too_big')), { code: 'toobig' });
    state.name = file.name;
    const ok = await ctx.openLocal(file);
    if (!ok) throw Object.assign(new Error(t('embed.not_a_drawing', { file: file.name })), { code: 'format' });
    nameEl.textContent = file.name;
    state.dirty = false;
    side.send('opened', openedInfo());
    listLayers();
    return true;
  }

  // ---- layers list, Measure, Fit ----
  function listLayers() {
    listEl.textContent = '';
    for (const l of doc.layers.values()) {
      const lab = document.createElement('label'), cb = document.createElement('input');
      cb.type = 'checkbox'; cb.checked = l.on !== false; cb.dataset.layer = l.name;
      cb.addEventListener('change', () => setLayerOn(l, cb.checked));
      lab.append(cb, document.createTextNode(' ' + l.name));   // text only: a layer name is data
      listEl.append(lab);
    }
  }
  bar.querySelector('[data-embed-fit]').addEventListener('click', () => view.fit());
  bar.querySelector('[data-embed-layers]').addEventListener('click', (e) => { const open = listEl.hidden; if (open) listLayers(); listEl.hidden = !open; e.currentTarget.setAttribute('aria-expanded', String(open)); });
  bar.querySelector('[data-embed-measure]').addEventListener('click', () => engine.run('DIST'));

  // ---- the drawing's changed mark goes to the page ----
  doc.on(() => { const d = doc.dirty; if (d !== state.dirty) { state.dirty = d; side.send('changed', { dirty: d }); } });
  const setSel = host.setSelection;
  if (typeof setSel === 'function') host.setSelection = function (...a) { const r = setSel.apply(this, a); try { side.send('selection', { count: host.selection?.size || 0 }); } catch { /* none */ } return r; };

  applyMode();
  // ---- src ----
  if (addr.src) {
    say(t('embed.loading'), true);
    fetchDrawing(addr.src, { name: addr.name }).then((f) => openFile(f)).then(() => { say(''); if (addr.layout) { const l = doc.layouts.find((x) => x.name === addr.layout); if (l) { host.showSpace(l); view.fit(); } } }).catch(fail);
  }
  const api = { state, side, destroy() { side.destroy(); } };
  return api;
}
