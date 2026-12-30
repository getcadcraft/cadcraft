/* SPDX-License-Identifier: Apache-2.0 */
/**
 * xref-edit-ui.js — the file side of editing a linked drawing in place (MW.1335): the checks before the session starts, and on
 * REFCLOSE Save the writing of the linked file in its own format and version. The session's rules are xref-inplace.js.
 *
 *   installLinkEdit(…) → { open(refId) → true when the session began, close(save) → true when it ended }
 *
 * The file is read in full before the session starts; a file that cannot be read back whole is never written over. It is written
 * through the file handle the link was picked with (read and write permission is asked for when saving), through Studio's bridge
 * for a link found by path, else offered as a download.
 */
import { Doc } from './doc.js';
import { loadWriters, saveDwg, writeDxf2000 } from './writers.js';   // PERF.51: read on first use
import { dwgVersionKey } from './dwg-versions.js';
import { writeDxf } from './dxf.js';
import { dxfVersion } from './dxfver.js';
import { textToBinaryDxf } from './dxf-binary.js';
import { textToCborDxf } from './dxf-cbor.js';
import { sourcesOf } from './xref-nested.js';
import { sigOf } from './xref-watch.js';
import { linkRefusal, matchFile, openLinkEdit, discardLinkEdit, keepLinkEdit, fileDrawing, missingFrom, notKept } from './xref-inplace.js';

const extOf = (name) => (String(name).match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase();
const baseName = (p) => String(p).replace(/^.*[\\/]/, '');

/** Can this file be written again as what it was read as? */
function writable(raw, ext) {
  const v = raw.meta?.version || '';
  if (ext === 'dwg') return !!dwgVersionKey(v);
  if (ext === 'cbor' || raw.meta?.dxfCbor) return true;
  return ext === 'dxf' && (!v || v === 'AC1009' || !!dxfVersion(v));
}

/** The drawing as bytes, in the format and version `raw` was read from → { data: Uint8Array, notes } */
export async function encodeAs(d, raw, ext) {
  const v = raw.meta?.version || '';
  await loadWriters();
  if (ext === 'dwg') { const r = saveDwg(d, { version: dwgVersionKey(v) }); return { data: r.bytes, notes: r.report?.notes || [] }; }
  const cbor = ext === 'cbor' || raw.meta?.dxfCbor;
  const r = cbor ? writeDxf2000(d) : v === 'AC1009' || !v ? writeDxf(d) : writeDxf2000(d, { version: dxfVersion(v).key });
  const notes = r.report?.notes || [];
  if (cbor) return { data: textToCborDxf(r.text), notes };
  if (raw.meta?.dxfBinary) return { data: textToBinaryDxf(r.text), notes };
  if (r.chunks?.blob) return { data: new Uint8Array(await r.chunks.blob('application/dxf').arrayBuffer()), notes };
  return { data: new TextEncoder().encode(r.text), notes };
}

export function installLinkEdit({ doc, host, t, print, readDrawing, fileHost, panel, redraw = () => {}, win = window }) {
  const desk = () => (typeof fileHost?.desktop?.writeFile === 'function' && typeof fileHost.desktop.readFile === 'function' ? fileHost.desktop : null);
  const pending = new WeakMap();   // Doc → Map(link → what was offered as a download and may not be in place yet)
  const pendingOf = () => { if (!pending.has(doc)) pending.set(doc, new Map()); return pending.get(doc); };
  let busy = false;

  const no = (key, more = {}) => { print(t(key, more)); return false; };

  async function statOf(rec) {
    if (rec?.handle) { const f = await rec.handle.getFile(); return { mtime: f.lastModified, size: f.size }; }
    const d = desk(); const st = rec?.path && d?.stat ? await d.stat(rec.path) : null;
    return st ? { mtime: st.mtime ?? st.mtimeMs ?? 0, size: st.size } : null;
  }
  /** null, or why the file may not be touched now: someone else has it open, or it is not the file that was loaded. */
  async function fileRefusal(name) {
    const watch = panel.watch;
    if (!watch.has(name)) return null;
    const lock = await watch.lockOf(name);
    if (lock.state === 'other' || lock.state === 'foreign') return { key: 'xref.inplace.locked', who: lock.who || t('xref.lock.someone') };
    const rec = watch.recs.get(name);
    if (!watch.canCheck(name)) return null;
    let st = null;
    try { st = await statOf(rec); } catch { return { key: 'xref.inplace.gone' }; }
    if (!st) return { key: 'xref.inplace.gone' };
    if (sigOf(st) !== rec.base) return { key: 'xref.inplace.changed', changed: true };
    return null;
  }
  /** The linked file in full → { raw, fileName, ext, handle, path, stat } or null. */
  async function readSource(name) {
    const rec = panel.watch.recs.get(name), kept = sourcesOf(doc).get(name), offered = pendingOf().get(name);
    const d = desk();
    const handle = rec?.handle || null, path = !handle && d && rec?.path ? rec.path : null;
    let raw = null, fileName = '';
    if (offered) { raw = offered.drawing; fileName = offered.fileName; }
    else if (handle) { const f = await handle.getFile(); fileName = f.name; raw = (await readDrawing(f, extOf(f.name))).drawing; }
    else if (path) { fileName = baseName(path); raw = (await readDrawing(new File([await d.readFile(path)], fileName), extOf(fileName))).drawing; }
    else if (kept) { raw = kept.drawing; fileName = baseName(kept.fileName); }
    if (!raw) return null;
    return { raw, fileName, ext: extOf(fileName), handle, path };
  }

  async function open(refId) {
    if (busy) return false;
    busy = true;
    try {
      const early = linkRefusal(doc, refId), e = doc.get(refId), name = e?.block || '';
      if (early) return no(early, { name });
      await panel.check();   // Studio: a link found by its path is watched from here on
      const stop = await fileRefusal(name);
      if (stop) { if (stop.changed) panel.note(name); return no(stop.key, { name, who: stop.who || '' }); }
      let src;
      try { src = await readSource(name); } catch (err) { console.warn('xref-edit:', err); return no('xref.inplace.unreadable', { name, why: err?.message || String(err) }); }
      if (!src) return no('xref.inplace.nofile', { name });
      if (!writable(src.raw, src.ext)) return no('xref.inplace.format', { name, file: src.fileName });
      const lost = notKept(src.raw);
      if (lost) return no('xref.inplace.notkept', { name, file: src.fileName, what: lost });
      const late = linkRefusal(doc, refId);
      if (late) return no(late, { name });
      const match = matchFile(src.raw, doc, name);
      if (!match) return no('xref.inplace.differs', { name, file: src.fileName });
      const r = openLinkEdit(doc, refId, { wall: t('xref.inplace.undo.start') });
      doc.refEdit.link.source = { ...src, match };
      host.setSelection(new Set());
      host.onRefEdit?.(doc.refEdit);
      doc.emitLayers?.();
      print(t('xref.inplace.open', { name, file: src.fileName, n: r.n }));
      redraw();
      return true;
    } finally { busy = false; }
  }

  /** Read and write permission, asked for now (the first thing after the person's click or key). */
  async function mayWrite(handle) {
    if (typeof handle?.createWritable !== 'function') return false;
    if (!handle.queryPermission) return true;
    try {
      if (await handle.queryPermission({ mode: 'readwrite' }) === 'granted') return true;
      return await handle.requestPermission({ mode: 'readwrite' }) === 'granted';
    } catch { return false; }
  }
  function download(data, fileName) {
    const url = URL.createObjectURL(new Blob([data], { type: 'application/octet-stream' }));
    const a = win.document.createElement('a');
    a.href = url; a.download = fileName;
    win.document.body.append(a); a.click(); a.remove();
    win.setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  async function save(re) {
    const name = re.name, src = re.link.source;
    const allowed = src.handle ? await mayWrite(src.handle) : false;
    const stop = await fileRefusal(name);
    if (stop) { if (stop.changed) panel.note(name); return no(stop.key === 'xref.inplace.changed' ? 'xref.inplace.save.changed' : stop.key, { name, who: stop.who || '' }); }
    let data, notes, written;
    try {
      const plan = fileDrawing(src.raw, doc, src.match);
      if (plan.problem) return no(plan.problem, { name, what: plan.what });
      const d = new Doc();
      d.load({ ...plan.drawing, meta: { ...plan.drawing.meta, name: src.fileName.replace(/\.[^.]+$/, ''), source: src.fileName } });
      ({ data, notes } = await encodeAs(d, src.raw, src.ext));
      written = (await readDrawing(new File([data], src.fileName), src.ext)).drawing;
      const lost = [...missingFrom(plan.drawing, written), notKept(written)].filter(Boolean);
      if (lost.length) return no('xref.inplace.save.thin', { name, file: src.fileName, what: lost.join(', ') });
    } catch (err) { console.error(err); return no('xref.inplace.save.failed', { name, why: err?.message || String(err) }); }
    if (doc.refEdit !== re) return false;
    let how = 'download';
    try {
      if (src.handle && allowed) {
        const w = await src.handle.createWritable();
        try { await w.write(data); await w.close(); } catch (err) { await w.abort?.().catch(() => {}); throw err; }
        how = 'file';
      } else if (src.path && desk()) { await desk().writeFile(src.path, data); how = 'file'; }
      else download(data, src.fileName);
    } catch (err) { console.error(err); return no('xref.inplace.save.failed', { name, why: err?.message || String(err) }); }
    keepLinkEdit(doc, { wall: t('xref.inplace.undo.saved', { file: src.fileName }), written });
    sourcesOf(doc).set(name, { drawing: written, fileName: src.fileName });
    if (how === 'file') {
      pendingOf().delete(name);
      try { const st = await statOf(panel.watch.recs.get(name) || src); if (st) panel.watch.rebase(name, st); } catch { /* the next look says */ }
    } else pendingOf().set(name, { drawing: written, fileName: src.fileName });
    for (const n of notes) print(n);
    print(t(how === 'file' ? 'xref.inplace.saved' : 'xref.inplace.saved.download', { name, file: src.fileName }));
    print(t('xref.inplace.undo.note', { file: src.fileName }));
    return true;
  }

  async function close(wantSave) {
    const re = doc.refEdit;
    if (!re?.link || busy) return false;
    busy = true;
    try {
      let ok = true;
      if (wantSave) ok = await save(re);
      else { discardLinkEdit(doc); print(t('xref.inplace.discarded', { name: re.name })); }
      host.onRefEdit?.(doc.refEdit);
      doc.emitLayers?.();
      redraw();
      panel.check();
      return ok;
    } finally { busy = false; }
  }

  /** A link loaded again from its file: an offered download no longer stands for it. */
  const loadedAgain = (name) => pending.get(doc)?.delete(name);
  return { open, close, loadedAgain };
}
