/* SPDX-License-Identifier: Apache-2.0 */
/**
 * save-ui.js: cadcraft.js's 14 bindings for this topic, moved out of init() unchanged (0.10 PERF.71, code-mains-10; no behaviour change).
 * mountSave(ctx) is called once by init(); ctx carries what the closure shared with this code: values by name, and
 * accessors for the variables init() assigns (read and written as ctx.<name>, exactly as the closure's own variable was).
 */
import { t } from './i18n.js';
import { DWG_VERSIONS, dwgVersionKey } from './dwg-versions.js';
import { loadWriters, writersReady, saveDwg, saveDwgAsync, writeDxf2000 } from './writers.js';   // PERF.51: read on first use
import { viewStateOf } from './viewstate.js';   // ORS2.13
import { DXF_VERSIONS, dxfVersion } from './dxfver.js';   // ORS3.4: DXF 2000 to 2018
import { textToBinaryDxf } from './dxf-binary.js';
import { textToCborDxf } from './dxf-cbor.js';   // FX.391
import { writeDxf } from './dxf.js';
import { cleanOptions, selectionDoc, MAX_DECIMALS } from './dxf-save-options.js';   // MW.1255
import { fieldTag, fillTitleBlocks } from './sheetset.js';
import { plainTitleBlock, paperByKey } from './sheets.js';
import { extentsOf, readPdfUnderlays } from './plot.js';
import { plotPdf } from './agents.js';
import { fieldsAuto } from './fields-ui.js';
import { picturesToSave } from './pastepic.js';
import { el } from './ui-util.js';
import { fsaTypes, saveAsking } from './host.js';   // FX.609: the types for the browser's save window; MW.1347: ask before writing over a changed file
import { addThumbnailToDxf } from './thumbnail.js';   // ORS.19 step 1
import { buildSvg, buildAi, exportScope } from './svgout.js';   // FX.1270
import { DRAWING_FONT } from './view.js';
import { buildMetafile } from './metafile-out.js';   // MW.1326: WMFOUT
const isDxf = (f) => f === 'dxf' || f === 'dxf2000' || f === 'dxf2000b' || f === 'dxfcbor';
const takesPreview = (f) => f === 'dxf2000' || f === 'dxf2000b';   // the DXF versions with a THUMBNAILIMAGE section
let dxfChoice = cleanOptions();   // MW.1255: the SAVEAS dialog's DXF choices, kept for this session
const BIG_TEXT = 64 * 1024 * 1024;   // 0.11 PERF.30: characters past which a DXF is saved as a Blob of parts (dxfData)

export function mountSave(ctx) {
  const { doc, view, print, renderInfo, focusCommandLine, stampAddons, root } = ctx;

  // ---- saving: DWG (AutoCAD 2000 … 2018, dwg-save.js) or DXF R12 ----
  const FORMATS = {
    dwg: { label: () => t('save.format.dwg', { version: t('dwg.version', { v: dwgVersion() }) }), mime: 'application/acad', about: () => t('save.format.dwg.about') },
    dxf: { label: () => 'DXF R12', mime: 'application/dxf', about: () => t('app.save.dxf.about') },
    dxf2000: { label: () => t('dxfver.format', { v: dxfVer() }), ext: 'dxf', mime: 'application/dxf', about: () => t('dxfver.about') },   // 0.4 C17 (ORS3.4: the version list)
    dxf2000b: { label: () => t('dxfver.format.binary', { v: dxfVer() }), ext: 'dxf', mime: 'application/dxf', about: () => t('dxfver.about.binary') },   // ORS.18: the same groups as DXF 2000, stored binary
    dxfcbor: { label: () => t('dxfcbor.format'), ext: 'cbor', mime: 'application/cbor', about: () => t('dxfcbor.format.about') },   // FX.391: the same groups as DXF 2000, as one CBOR file (dxf-cbor.js)
    // FX.1270: pictures for other programs, listed here beside the drawing formats. Choosing one writes a COPY (exportVector below): the drawing's own Save format does not change
    svg: { label: () => t('vout.svg.label'), mime: 'image/svg+xml', about: () => t('vout.svg.about'), copy: true },
    ai: { label: () => t('vout.ai.label'), mime: 'application/pdf', about: () => t('vout.ai.about'), copy: true },
  };
  /** 0.15 VX.7: the file types add-ons write (api.files.exporter) listed beside the drawing formats, each a copy. Key 'addon:<id>'. */
  const addonFormats = () => {
    const out = {};
    for (const f of window.ccAddons?.files?.exportList?.() || []) out['addon:' + f.id] = { label: () => f.label, ext: String(f.extension).replace(/^\./, ''), mime: 'application/octet-stream', about: () => t('addons.saveas.about'), copy: true };
    return out;
  };
  const extOf = (format) => FORMATS[format]?.ext || addonFormats()[format]?.ext || format;
  const FORMAT_KEY = 'cadcraft.saveFormat', VERSION_KEY = 'cadcraft.dwgVersion', DXF_VERSION_KEY = 'cadcraft.dxfVersion';
  /** MW.260: what the drawing came in as; a backup's kind was read from its bytes. */
  const sourceName = () => (doc.meta.backupKind ? 'backup.' + doc.meta.backupKind : doc.meta.source || '');
  /** ORS3.4: the DXF version SAVE writes: chosen for this drawing, else the one the DXF came in, else the last one chosen, else 2000. */
  function dxfVer() {
    let last = null;
    try { last = dxfVersion(localStorage.getItem(DXF_VERSION_KEY))?.key; } catch { /* private window */ }
    return dxfVersion(doc.meta.dxfVersion)?.key || (/\.dxf$/i.test(sourceName()) && dxfVersion(doc.meta.version)?.key) || last || '2000';
  }
  const remembered = () => { try { const f = localStorage.getItem(FORMAT_KEY); return FORMATS[f] ? f : null; } catch { return null; } };
  /** The DWG version SAVE writes: chosen for this drawing, else the one it was opened in, else the last one chosen, else 2000. */
  function dwgVersion() {
    let last = null;
    try { last = dwgVersionKey(localStorage.getItem(VERSION_KEY)); } catch { /* private window */ }
    return dwgVersionKey(doc.meta.dwgVersion) || (/\.dwg$/i.test(sourceName()) && dwgVersionKey(doc.meta.version)) || last || '2000';
  }
  /** The format SAVE uses: the one chosen for this drawing, else what it was opened as, else the last one chosen, else DWG. */
  function saveFormat() {
    if (FORMATS[doc.meta.saveFormat]) return doc.meta.saveFormat;
    if (doc.meta.dxfCbor && /\.cbor$/i.test(sourceName())) return 'dxfcbor';   // FX.391: a drawing opened from CBOR saves as CBOR
    const m = /\.(dwg|dxf)$/i.exec(sourceName());
    if (m && m[1].toLowerCase() === 'dxf' && doc.meta.dxfBinary) return 'dxf2000b';   // ORS.18: a binary DXF saves as a binary DXF
    if (m && m[1].toLowerCase() === 'dxf' && /^AC10(1[5-9]|[2-9]\d)$/.test(doc.meta.version || '')) return 'dxf2000';   // a newer DXF saves as DXF 2000
    return m ? m[1].toLowerCase() : remembered() || 'dwg';
  }

  /** The drawing as it is now in `format` (dwg | dxf2000 | dxf), with what is on screen put in the file first: SAVE's own writers, also called by the
   *  export set's entry (exportSet, below). → { data: Uint8Array | string, report }; throws what the writer throws. */
  /** 0.11 PERF.30 (perf-finish-11): a DXF writer's result → the text (as before), or past BIG_TEXT characters a Blob of its parts: the
   *  text of a 1,000,000-object drawing is more than one string can hold ("Invalid string length"), and the host takes a Blob anyway. */
  function dxfData(r, mime) { return r.chunks && r.chunks.length > BIG_TEXT ? r.chunks.blob(mime || 'application/dxf') : r.text; }
  function beforeWrite() {
    doc.vports = view.paneState();   // the split screen on screen goes into the file (its VPORT table, cad-files)
    doc.viewState = viewStateOf(view, doc);   // ORS2.13: the view on screen (one pane): the *Active VPORT's centre and height, the sheets' views in its xdata
    doc.viewTwist = view.panes ? 0 : doc.inModel && !view.entered ? view.tw || 0 : view.views.get(doc.model)?.tw || 0;   // one pane: the model view's turn (DR.8; the active VPORT's twist)
    stampAddons();
    ctx.host.thumbnail?.capture();   // ORS.19 step 1: the picture of the view goes into the file (doc.previewImage; none when Settings turns it off)
  }
  /** fileData, with a DWG built in slices and written in a worker (0.11 PERF.30: dwg-save.js saveDwgAsync, the same bytes). If the drawing
   *  changed while that ran, or another document tab came up in it (even when the first is back by now), it is written again at once, so the
   *  file is always one moment of one drawing. */
  async function fileDataAsync(format, version = dwgVersion(), o = null) {
    if (format !== 'dxf' && !writersReady()) await readWriters();
    if (format !== 'dwg') return fileData(format, version, o);
    beforeWrite();
    const v = doc.version;
    let swapped = false, r;
    const off = doc.on((kind) => { if (kind === 'load') swapped = true; });
    try { r = await saveDwgAsync(doc, { version }); } finally { off(); }
    if (swapped || doc.version !== v) return fileData(format, version);
    return { data: r.bytes, report: r.report };
  }
  /** PERF.51: the writers, read on first use. Throws, in words for the person, when they cannot be read or when another drawing
   *  came up while they were (a tab switched, a file opened): what was asked for was the drawing that was open then. */
  async function readWriters() {
    const meta = doc.meta;
    try { await loadWriters(); } catch (err) { console.error(err); throw new Error(t('app.save.writers_failed', { why: String(err?.message || err) })); }
    if (doc.meta !== meta) throw new Error(t('app.save.switched'));
  }
  function fileData(format, version = dwgVersion(), o = null) {
    beforeWrite();
    if (format === 'dwg') { const r = saveDwg(doc, { version }); return { data: r.bytes, report: r.report }; }
    // MW.1255: `o` = { decimals, scope, ids, preview } from the SAVEAS dialog or -SAVEAS; none = as Save always wrote it
    let d = doc;
    if (o?.scope === 'selection') { const sel = selectionDoc(doc, o.ids); if (sel.error) throw new Error(t('dxfopt.nothing')); d = sel.doc; }
    if (o?.preview === true) ctx.host.thumbnail?.capture({ force: true });
    const pic = o?.preview === false ? null : doc.previewImage?.bmp;
    const decimals = o?.decimals;
    const thumb = (text) => (pic ? addThumbnailToDxf(text, pic) : text);
    if (format === 'dxf2000b') { const r = writeDxf2000(d, { version: dxfVer(), decimals }); return { data: textToBinaryDxf(thumb(r.text)), report: r.report }; }   // ORS.19: THUMBNAILIMAGE   // ORS.18 (ORS3.4: the version)
    if (format === 'dxfcbor') { const r = writeDxf2000(d, { decimals }); return { data: textToCborDxf(r.text), report: r.report }; }   // FX.391
    const r = format === 'dxf2000' ? writeDxf2000(d, { version: dxfVer(), decimals }) : writeDxf(d, { decimals });   // ORS3.4: the version
    if (format === 'dxf2000' && pic && typeof r.text === 'string' && !(r.chunks && r.chunks.length > BIG_TEXT)) r.text = addThumbnailToDxf(r.text, pic);   // ORS.19: THUMBNAILIMAGE (a DXF 2000 or later)
    return { data: dxfData(r, FORMATS[format]?.mime), report: r.report };
  }
  /**
   * The export set's entry (SuperCad Studio's Finalize and export, SC.7): the same writers as SAVE and PLOT, called with options instead of a dialog, and
   * nothing about the drawing changes (no format kept, not marked saved). sheets() → the layouts; can(kind) → null or why not ('empty' | 'unknown'); run(kind, o) → [{ name, bytes, sheets? }].
   *   o = { paper: 'iso-a3' …, scale: 'fit' | '1:50', mono: bool, sheets: [layout name] | null (all), dwgVersion: '2000' … }
   */
  /**
   * The project's title block (`tb` = { use, project, client, drawnBy, revision, date, labels }) put into a layout's OWN title block through the editors' own code:
   * a block with attributes by the sheet set's fillTitleBlocks (tags PROJECTNAME, CLIENT, DRAWN_BY, REVISION, DATE and their aliases), the plain block of a new
   * sheet by its cells (sheets.js plainTitleBlock). With `use` the project's values replace what is written; without it only empty cells are filled.
   * → { has (the layout has a title block of its own), steps (undo steps made: the caller takes them back after the plot, so the drawing stays as it was) }
   */
  function fillProject(lay, tb) {
    let steps = 0, has = false;
    const vals = { PROJECTNAME: tb.project, CLIENT: tb.client, CUSTOMER: tb.client, DRAWN_BY: tb.drawnBy, DRAWNBY: tb.drawnBy, DRAWN: tb.drawnBy, REVISION: tb.revision, REV: tb.revision, DATE: tb.date };
    for (const e of lay.entities.values()) {
      if (e.type !== 'insert') continue;
      const defs = (doc.blocks.get(e.block)?.attdefs || []).filter((d) => !d.constant && fieldTag(d.tag) in vals);
      if (!defs.length) continue;
      has = true;
      for (const d of defs) if (!tb.use && String(e.attrs?.[d.tag] ?? d.def ?? '') !== '') delete vals[fieldTag(d.tag)];   // typed by hand: it stays
    }
    for (const k of Object.keys(vals)) if (!vals[k]) delete vals[k];
    if (has && fillTitleBlocks(doc, lay.name, vals)) steps++;
    const plain = plainTitleBlock(lay, { PROJECT: [tb.project, tb.client].filter(Boolean).join(', '), DATE: tb.date, 'DRAWN BY': tb.drawnBy }, { overwrite: !!tb.use });   // the plain block has no client cell: the client goes with the project
    if (plain.has) has = true;
    if (plain.set.length || plain.add.length) { doc.change(t('sheetset.undo.fields'), () => { for (const x of plain.set) doc.update(x.id, x.e, lay.entities); for (const e of plain.add) doc.add(e, lay.entities); }); steps++; }
    return { has, steps };
  }
  const exportSet = {
    kinds: ['pdf', 'dwg', 'dxf'], direct: true,   // run() returns the bytes: no download is started
    sheets: () => ((doc.layouts || []).length ? doc.layouts.map((l) => ({ id: l.name, number: '', title: l.name, scale: '', revision: '', paper: l.paper?.key || '' })) : extentsOf(doc) ? [{ id: 'model', number: '', title: doc.meta.name || 'Drawing1', scale: '', revision: '', paper: '' }] : []),   // no layout yet: the model is the one sheet
    can: (kind) => (!exportSet.kinds.includes(kind) ? 'unknown' : doc.model.size || (doc.layouts || []).some((l) => l.entities.size) ? null : 'empty'),   // a code, worded by the host
    async run(kind, o = {}) {
      const stem = doc.meta.name || 'Drawing1', enc = async (x) => (typeof x === 'string' ? new TextEncoder().encode(x) : x instanceof Blob ? new Uint8Array(await x.arrayBuffer()) : x);
      if (kind === 'dwg') return [{ name: stem + '.dwg', bytes: await enc((await fileDataAsync('dwg', dwgVersionKey(o.dwgVersion) || dwgVersion())).data) }];
      if (kind === 'dxf') return [{ name: stem + '.dxf', bytes: await enc((await fileDataAsync('dxf2000')).data) }];
      if (kind !== 'pdf') return [];
      await readPdfUnderlays(doc);
      const want = Array.isArray(o.sheets) ? new Set(o.sheets.map(String)) : null, out = [];
      const lays = (doc.layouts || []).filter((l) => !want || want.has(l.name));
      for (const l of lays) {
        const filled = o.titleBlock ? fillProject(l, o.titleBlock) : { has: false, steps: 0 };   // the project's values in the layout's own title block, for this plot only
        let r; try { r = await plotPdf(doc, { layout: l.name, mono: o.mono !== false }); } finally { for (let i = 0; i < filled.steps; i++) doc.undo(); }
        out.push({ name: stem + ' ' + l.name + '.pdf', bytes: r.bytes, sheets: [{ id: l.name, number: '', title: l.name, scale: '1:1', revision: '', block: filled.has }] });
      }
      if (!(doc.layouts || []).length && extentsOf(doc) && (!want || want.has('model'))) {   // no layout yet: the model on the asked paper at the asked scale (PLOT's model plot)
        const paper = o.paper === 'tabloid' ? 'ansi-b' : paperByKey(o.paper) ? o.paper : 'iso-a3';   // tabloid is this app's ANSI B
        let r; try { r = await plotPdf(doc, { paper, scale: o.scale || 'fit', mono: o.mono !== false }); } catch { r = await plotPdf(doc, { paper, scale: 'fit', mono: o.mono !== false }); }
        out.push({ name: stem + '.pdf', bytes: r.bytes, sheets: [{ id: 'model', number: '', title: stem, scale: r.sheet.scale || '', revision: '' }] });
      }
      return out;
    },
  };

  /** FX.609: the browser's own name-and-folder window for Save as (File System Access: Chrome, Edge, Opera, Brave). null = not
   *  available here (Firefox, Safari, a frame the browser refuses, a desktop shell with its own dialog): the caller downloads as
   *  before; {cancelled: true} = the person closed the window; {handle} = where to write. */
  async function browserSavePicker(name, types) {
    const h = ctx.fileHost, w = typeof window !== 'undefined' ? window : null;
    if (!w || typeof w.showSaveFilePicker !== 'function' || h.desktop || h.browserFS || h.control?.files?.saving) return null;
    try { return { handle: await w.showSaveFilePicker({ suggestedName: name, types: fsaTypes(types), id: 'cadcraft-save' }) }; }
    catch (e) {
      if (e && e.name === 'AbortError') return { cancelled: true };
      // i18n-ignore (console note for developers, not shown)
      console.warn('Save as: the browser would not show its save window (' + (e && e.name) + '); the drawing downloads instead.');
      return null;
    }
  }

  /** Save; `keep` = later saves use this format too (DXFOUT is a one-off export: false, always a copy); `as` = SAVEAS
   *  (the desktop's save dialog). Through host.js: the drawing's own file is written in place when the host can (desktop),
   *  else a copy downloads. */
  async function saveFile(format = saveFormat(), keep = true, as = false, o = null) {
    const part = isDxf(format) && o?.scope === 'selection';   // MW.1255: only some objects = a copy; the drawing keeps its own file and stays unsaved
    if (part) keep = false;
    // PERF.51: the first save may have to read its writer. It waits here, before anything about the drawing is looked at, so
    // everything below sees one drawing, as it did when the writers were read at start (DXF R12 needs neither)
    if (format !== 'dxf' && !writersReady()) {
      try { await readWriters(); } catch (err) { print(err.message); return; }
    }
    // SAVE itself, and NEW/OPEN saving a copy before they discard, run as commands: let those through
    if (ctx.engine.busy && !['SAVE', 'SAVEAS', '-SAVEAS', 'DXFOUT', 'NEW', 'OPEN', 'CLOSE', 'CLOSEALL'].includes(ctx.engine.running)) { print(t('app.finish_cancel_current_command')); return; }
    if (doc.refEdit) { print(t('app.refedit.save_first', { name: doc.refEdit.name })); return; }   // its working set is in the drawing (0.6 DF.5)
    // the drawing being saved: a document tab clicked during one of the waits below swaps another drawing into `doc`, and its meta with it
    const meta = doc.meta, here = () => doc.meta === meta;
    fieldsAuto(doc, 's');   // ORS.22: fields update on save when the drawing's setting says so
    if (keep && doc.meta.askName) as = true;   // MW.260: opened from a backup, so the first save asks for a name
    if (keep && !as && ctx.host.drawingLock) { const no = await ctx.host.drawingLock.saveBlocked(ctx.saveTargets.get(doc.meta.hostFile)); if (no) { print(no); return; } }   // ORS.27: someone else has this file open: ask first
    if (keep && !as && ctx.host.vaultUi) { const ro = await ctx.host.vaultUi.saveBlocked(); if (ro) { print(ro); return; } }   // 0.8 SU.1058: a vault file is saved over only while checked out to you
    if (!here()) { print(t('app.not_saved')); return; }   // another drawing came up while the lock or the vault was asked
    if (!FORMATS[format]) format = 'dwg';
    // MW.1465: a drawing opened from (or saved to) a drive of your own is written back there; Save as names the drive in o.dest
    const outside = ctx.host.outside;
    let drive = o?.dest || null;
    if (!drive && keep && !as && doc.meta.outside && !ctx.fileHost.control?.files?.saving) {
      if (!outside?.enabled()) print(t('outside.off.note', { path: doc.meta.outside.path }));
      else if (doc.meta.outside.path.toLowerCase().endsWith('.' + extOf(format))) drive = doc.meta.outside;
    }
    const name = (doc.meta.name || 'Drawing1') + (part ? ' ' + t('dxfopt.suffix') : '') + '.' + extOf(format), mime = FORMATS[format].mime;
    const types = [{ description: FORMATS[format].label(), extensions: ['.' + extOf(format)], mime }];
    // FX.609: Save as asks for a name and a folder where the browser can (Chrome, Edge, Opera, Brave), BEFORE the drawing is built:
    // the picker needs the click that chose the format, and a big DWG can take longer than the browser keeps that click valid
    const picked = (keep || part) && as && !drive && !ctx.host.embedConnected?.() ? await browserSavePicker(name, types) : null;
    if (picked && picked.cancelled) { print(t('app.not_saved')); return; }
    let data, report, version;
    try {
      if (here()) ({ data, report } = await fileDataAsync(format, undefined, o));   // 0.11 PERF.30: a DWG off the page's thread
      version = doc.version;   // what `data` holds: an edit made from here on (while the backup is read, a dialog is open) is not in the file
    } catch (err) {
      console.error(err);
      print(t(format === 'dwg' ? 'app.save.failed.dwg' : 'app.save.failed', { format: FORMATS[format].label(), why: err.message }));
      return;
    }
    if (!here()) { print(t('app.not_saved')); return; }   // the other drawing must not be written under this one's name
    // MW.1197: in a frame whose page is connected, Save and Save As hand the bytes to that page (embed-mode.js); nothing downloads
    if (keep && !drive && ctx.host.embedSave) { const h = await ctx.host.embedSave({ data, name, format }); if (h) { print(h.ok ? t('embed.save.sent', { file: name }) : ''); return; } }
    // MW.260: the previous save is held before anything is written over it (Settings › Files, Keep a backup when saving)
    const backupJob = keep && !drive && !ctx.fileHost.control?.files?.saving ? await ctx.host.backupOnSave?.prepare(doc, as ? null : ctx.saveTargets.get(doc.meta.hostFile)).catch((err) => { console.warn('backup:', err); return null; }) : null;
    // the format is the drawing's from now: host.js starts the download, then awaits its recent list, and a Ctrl+S in
    // between must already save this format (the flaky browser-save check, 0.5); put back if the save does not happen
    const before = meta.saveFormat;
    if (keep) meta.saveFormat = format;
    let r;
    if (drive) {
      const w = await outside.write(drive, data);
      if (w.ok) { drive = { source: drive.source, path: w.path, version: w.version }; r = { ok: true, how: 'outside', name: w.path.slice(w.path.lastIndexOf('/') + 1), path: w.path, target: null }; }
      else r = w.cancelled ? { ok: false, cancelled: true } : { ok: false, error: w.why };
    }
    else if (!keep && !(part && as)) { ctx.fileHost.download(data, name, mime); r = { ok: true, how: 'downloaded', name }; }
    else if (as && picked && picked.handle) {
      const w = await ctx.fileHost.writeHandle(picked.handle, data, mime);
      r = w.ok ? { ok: true, how: 'written', name: picked.handle.name || name, path: null, target: null } : w;
    } else if (as) r = await ctx.fileHost.saveAs({ data, name, types, type: mime, title: t('app.save_copy') });
    else {
      const target = ctx.saveTargets.get(meta.hostFile);
      const same = target && target.name.toLowerCase().endsWith('.' + extOf(format)) ? target : null;
      // MW.1347: the drawing's file changed on disk since it was opened or saved → ask before anything is written
      r = await saveAsking(ctx.fileHost, { target: same, data, name, types, type: mime }, (w) => ctx.ask({ title: w.title, text: w.text, buttons: [['cancel', w.cancel, 'btn-line'], ['asnew', w.asNew, 'btn-line'], ['over', w.over, 'btn-plot']] }));
    }
    if (!r.ok) {
      if (keep && meta.saveFormat === format) { if (before === undefined) delete meta.saveFormat; else meta.saveFormat = before; }
      print(r.cancelled ? t('app.not_saved') : t('app.save.failed', { format: FORMATS[format].label(), why: String(r.error?.message || r.error || '') })); return;
    }
    if (keep) delete meta.askName;   // MW.260
    if (keep && drive) { meta.outside = drive; delete meta.hostFile; outside.saved(drive); }   // MW.1465: the drive is the drawing's home now
    else if (keep && as) delete meta.outside;
    if (keep) meta.savedFile = r.path || r.name || name;   // MW.1255: the tab menu's Copy the file path
    if (ctx.host.wantSave) ctx.host.lastSave = { name: r.name || name, format, data, how: r.how };   // MW.423: what was handed over, for a verified save through assistants (agents.js)
    if (keep && r.target?.writable) ctx.keepTarget(r.target, meta);
    // MW.670: the start card's picture of this drawing's file is the view as it is at this save (a browser save writes a new file)
    if (keep && here()) { const shot = r.target?.handle || r.path ? r.target : ctx.saveTargets.get(doc.meta.hostFile) || ctx.host.pictureFiles?.get(doc.meta.pictureFile); if (shot) ctx.fileHost.recentPicture(shot, root.querySelector('canvas[data-base]')); }
    if (keep && r.how === 'written') ctx.host.drawingLock?.saved(r.target, meta);   // ORS.27: the lock follows the file (Save as)
    if (keep && ctx.localHist && r.how === 'written' && r.path) {   // a copy for the History panel (0.7 D7.31), Studio only
      ctx.localHist.snapshot({ key: r.path, name: meta.name, bytes: typeof data === 'string' ? new TextEncoder().encode(data) : data instanceof Blob ? new Uint8Array(await data.arrayBuffer()) : data, format }).catch((err) => console.warn('history:', err));
    }
    // FX (s-2568): Save as (and the first Save of a blank drawing, which asks for a name) names the drawing: the document tab, the browser tab's title and the name the shell reports follow the file just written
    if (keep && (r.how === 'written' || r.how === 'outside') && r.name) { const stem = String(r.name).replace(/^.*[\\/]/, '').replace(/\.[^.]+$/, '').trim(); if (stem && stem !== meta.name) { meta.name = stem; doc.emit(); window.ccWorkspaceEngine?.refresh?.(); } }   // the layout's title bar redraws now (its tab title follows host.document().name by its own poll)
    // an edit made while the dialog was open stays unsaved, and so does a drawing whose one-off copy was written (DXFOUT, or MW.1255's selection)
    if (keep && here() && doc.version === version) doc.markSaved();
    const src = meta.source || '', file = r.name || name;
    if (r.how === 'outside') print(t('outside.saved', { name: outside.name(drive.source), path: r.path }));
    else if (r.how === 'written') print(t('app.save.written', { file: r.path || file, format: FORMATS[format].label() }));
    else print(t(format === 'dxf' ? 'app.save.done.dxf' : 'app.save.done', { file, format: FORMATS[format].label() }) + (src && src !== file ? ' ' + t('app.save.original_unchanged', { file: src }) : ''));
    for (const n of report.notes) print('  ' + n);
    if (o && isDxf(format)) {   // MW.1255
      if (part) print('  ' + t('dxfopt.copied', { n: o.ids.length, count: o.ids.length }));
      if (cleanOptions(o).decimals < MAX_DECIMALS) print('  ' + t('dxfopt.rounded', { n: cleanOptions(o).decimals }));
    }
    // pasted pictures (0.6 DF.6): a DWG names its pictures' files, so each one goes beside the drawing as its own file
    for (const p of here() ? picturesToSave(doc, file) : []) { if (!drive || !(await outside.writeBeside(drive, p.name, p.bytes))) ctx.fileHost.download(p.bytes, p.name, p.mime); print('  ' + t('pic.paste.saved', { file: p.name, drawing: file })); }
    renderInfo();
    await backupJob?.commit({ result: r, data, handle: picked?.handle || null });   // MW.260
  }

  /** FX.1270 (suggestion 2847): SVGOUT / AIOUT and Save As › SVG / AI. A one-off copy of the selected objects, else the open layout, else the
   *  whole drawing, as an SVG or a layered PDF-compatible .ai (svgout.js). Nothing in the drawing changes; the file downloads like DXFOUT's. */
  async function exportVector(kind, ids = ctx.host.selection) {
    const fmt = kind === 'ai' ? 'ai' : 'svg', F = FORMATS[fmt];
    if (ctx.engine.busy && !['SAVEAS', 'SVGOUT', 'AIOUT'].includes(ctx.engine.running)) { print(t('app.finish_cancel_current_command')); return; }
    const scope = exportScope(doc, ids), lay = scope === 'layout' ? doc.layout : null;
    if (scope === 'model' ? !extentsOf(doc) : scope === 'layout' ? !lay.entities.size : false) { print(t('vout.empty')); return; }
    let r, data;
    try {
      if (fmt === 'svg') { r = await buildSvg(doc, { ids, font: DRAWING_FONT }); data = r.text; } else { r = await buildAi(doc, { ids }); data = r.bytes; }
    } catch (err) {
      if (err && err.message === 'empty') { print(t('vout.empty')); return; }
      console.error(err);
      print(t('vout.failed', { format: F.label(), why: String(err?.message || err) }));
      return;
    }
    const name = (doc.meta.name || 'Drawing1') + (lay ? ' ' + lay.name : '') + '.' + fmt;
    ctx.fileHost.download(data, name, F.mime);
    const where = t('vout.scope.' + r.report.scope, { n: r.report.count, name: lay?.name || '' });
    print(t('vout.done.' + fmt, { file: name, scope: where, layers: r.report.layers, curves: r.report.curves ?? 0, texts: r.report.texts ?? 0, kb: Math.max(1, Math.round((typeof data === 'string' ? data.length : data.length) / 1024)) }));
    if (r.report.pictures) print(t('vout.pictures', { n: r.report.pictures }));
    if (r.report.missing) print(t('vout.missing', { n: r.report.missing }));
  }

  /** MW.1326: WMFOUT. The selected objects as a Windows metafile: a file name and a type (EMF first), then a download. A copy: nothing in the
   *  drawing changes. */
  async function exportMetafile(ids = ctx.host.selection) {
    const list = [...(ids || [])].filter((id) => { const e = doc.get(id); return e && e.type !== 'viewport'; });
    if (!list.length) { print(t('wmfout.nothing')); return; }
    const pick = await chooseMetafile();
    if (!pick) { print(t('vout.cancelled')); return; }
    let r;
    try { r = await buildMetafile(doc, list, pick.kind); } catch (err) {
      if (err && err.message === 'empty') { print(t('wmfout.nothing')); return; }
      console.error(err);
      print(t('vout.failed', { format: pick.kind.toUpperCase(), why: String(err?.message || err) }));
      return;
    }
    const name = pick.name + '.' + pick.kind;
    ctx.fileHost.download(r.bytes, name, pick.kind === 'emf' ? 'image/emf' : 'image/wmf');
    const R = r.report;
    print(t('wmfout.done', { file: name, n: R.count, kb: Math.max(1, Math.round(r.bytes.length / 1024)) }));
    if (R.pictures) print(t('wmfout.pictures', { n: R.pictures }));
    if (pick.kind === 'wmf' && R.missing) print(t('wmfout.missing', { n: R.missing }));
    if (R.reduced < 1) print(t('wmfout.reduced', { percent: String(Number((R.reduced * 100).toPrecision(3))) }));
  }
  const METAFILE_KEY = 'cadcraft.wmfoutType';
  function chooseMetafile() {
    return new Promise((done) => {
      let last = 'emf';
      try { if (localStorage.getItem(METAFILE_KEY) === 'wmf') last = 'wmf'; } catch { /* private window */ }
      const nameBox = el('input', { type: 'text', className: 'field-cc', id: 'cc-wmfout-name', value: doc.meta.name || 'Drawing1', maxlength: '180', autocomplete: 'off' });
      const type = el('select', { className: 'select-cc', id: 'cc-wmfout-type' }, ...['emf', 'wmf'].map((k) => el('option', { value: k, selected: k === last }, t('wmfout.type.' + k))));
      const dlg = el('dialog', { className: 'cc-dialog cc-ask', 'aria-labelledby': 'cc-wmfout-h', dataset: { wmfout: '' } },
        el('div', { className: 'cc-plot-head dlg-head-cc' }, el('h2', { className: 'cc-h', id: 'cc-wmfout-h' }, t('wmfout.title'))),
        el('div', { className: 'cc-ask-text' },
          el('div', {}, el('label', { className: 'cc-note', for: 'cc-wmfout-name' }, t('wmfout.name'))), el('div', {}, nameBox),
          el('div', {}, el('label', { className: 'cc-note', for: 'cc-wmfout-type' }, t('wmfout.type'))), el('div', {}, type),
          el('p', { className: 'cc-note' }, t('wmfout.note'))),
        el('div', { className: 'cc-plot-foot dlg-foot-cc' }, el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { key: 'cancel' } }, t('dlg.qs.cancel')), el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { key: 'ok' } }, t('wmfout.export'))));
      let result = null;
      const ok = () => {
        const stem = nameBox.value.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\.(emf|wmf)$/i, '').trim();
        if (!stem) { nameBox.focus(); return; }
        result = { name: stem, kind: type.value };
        try { localStorage.setItem(METAFILE_KEY, type.value); } catch { /* not remembered */ }
        dlg.close();
      };
      dlg.addEventListener('click', (e) => { const b = e.target.closest('button[data-key]'); if (!b) return; if (b.dataset.key === 'ok') ok(); else dlg.close(); });
      dlg.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target === nameBox) { e.preventDefault(); ok(); } });
      dlg.addEventListener('close', () => { dlg.remove(); focusCommandLine(); done(result); });
      root.append(dlg);
      dlg.showModal();
      nameBox.select();
    });
  }

  /** A drawing that is not the open one (WBLOCK's) written in `format` and handed to the host as a download / save dialog. */
  async function writeDrawing(d, { name, format = 'dwg' } = {}) {
    if (!FORMATS[format]) format = 'dwg';
    let data;
    try {
      if (format !== 'dxf' && !writersReady()) await readWriters();
      if (format === 'dwg') ({ bytes: data } = saveDwg(d, { version: dwgVersion() }));
      else if (format === 'dxf2000b') data = textToBinaryDxf(writeDxf2000(d, { version: dxfVer() }).text);   // ORS.18
      else if (format === 'dxfcbor') data = textToCborDxf(writeDxf2000(d).text);   // FX.391
      else if (format === 'dxf2000') data = dxfData(writeDxf2000(d, { version: dxfVer() }), FORMATS[format]?.mime);
      else data = dxfData(writeDxf(d), FORMATS[format]?.mime);
    } catch (err) { console.error(err); return { ok: false, why: err.message }; }
    const file = (name || 'Drawing') + '.' + extOf(format);
    const r = await ctx.fileHost.saveAs({ data, name: file, types: [{ description: FORMATS[format].label(), extensions: ['.' + extOf(format)], mime: FORMATS[format].mime }], type: FORMATS[format].mime, title: t('cmd.wblock.title') });
    return r.ok ? { ok: true, file: r.name || file } : { ok: false, why: r.cancelled ? t('app.not_saved') : String(r.error?.message || r.error || '') };
  }

  /** SAVEAS: choose DWG (and its version) or DXF (remembered for this drawing and for new ones), then save. */
  async function saveAs() {
    loadWriters().catch(() => {});   // PERF.51: read while the person chooses, so the browser's save window still has their click (saveFile says why if it fails)
    const pick = await chooseFormat(saveFormat());
    if (!pick) { print(t('app.not_saved')); return; }
    const { format, version, dxfV, dxf, dest } = pick;
    let to = null;   // MW.1465: a folder and name on a drive, asked before anything is built
    if (dest && !FORMATS[format]?.copy && !String(format).startsWith('addon:')) {
      const part = dxf?.scope === 'selection';
      to = await ctx.host.outside.chooseSave(dest, (doc.meta.name || 'Drawing1') + (part ? ' ' + t('dxfopt.suffix') : '') + '.' + extOf(format), '.' + extOf(format));
      if (!to) { print(t('app.not_saved')); return; }
    }
    const extra = to ? { ...(dxf || {}), dest: to } : dxf;
    if (dxf) {
      dxfChoice = cleanOptions(dxf);
      if (dxf.scope === 'selection') { if (dxfV) doc.meta.dxfVersion = dxfV; await saveFile(format, false, true, extra); return; }   // a copy: no format is remembered for the drawing
    }
    if (String(format).startsWith('addon:')) { await window.ccAddons?.files?.exportWith(format); return; }   // 0.15 VX.7: an add-on's file type: its options dialog, then the copy
    if (FORMATS[format]?.copy) { await exportVector(format); return; }   // FX.1270: SVG and AI are copies, never the drawing's Save format
    try { localStorage.setItem(FORMAT_KEY, format); if (format === 'dwg') localStorage.setItem(VERSION_KEY, version); if (/^dxf2000b?$/.test(format) && dxfV) localStorage.setItem(DXF_VERSION_KEY, dxfV); } catch { /* private window: remembered for this drawing only */ }
    if (format === 'dwg') doc.meta.dwgVersion = version;
    if (/^dxf2000b?$/.test(format) && dxfV) doc.meta.dxfVersion = dxfV;   // ORS3.4
    await saveFile(format, true, true, extra);
  }
  function chooseFormat(current) {
    return new Promise((done) => {
      const name = doc.meta.name || 'Drawing1';
      const verSel = el('select', { className: 'select-cc cc-format-ver', dataset: { dwgVersion: '' }, 'aria-label': t('save.version') },
        ...DWG_VERSIONS.map(({ key }) => el('option', { value: key, selected: key === dwgVersion() }, t('dwg.version', { v: key }))));
      const dxfSel = el('select', { className: 'select-cc cc-format-ver', dataset: { dxfVersion: '' }, 'aria-label': t('save.version') },   // ORS3.4
        ...DXF_VERSIONS.map(({ key }) => el('option', { value: key, selected: key === dxfVer() }, t('dxfver.version', { v: key }))));
      const dxfSelB = el('select', { className: 'select-cc cc-format-ver', dataset: { dxfVersionBinary: '' }, 'aria-label': t('save.version') },
        ...DXF_VERSIONS.map(({ key }) => el('option', { value: key, selected: key === dxfVer() }, t('dxfver.version', { v: key }))));
      const opts = Object.entries({ ...FORMATS, ...addonFormats() }).map(([key, f]) => el('label', { className: 'cc-format' },
        el('input', { type: 'radio', name: 'cc-format', value: key, checked: key === current }),
        el('span', { className: 'cc-format-text' }, el('span', { className: 'cc-format-name' }, key === 'dwg' ? 'DWG' : f.label(), el('span', { className: 'cc-format-file' }, name + '.' + extOf(key))),
          key === 'dwg' ? el('span', { className: 'cc-format-ver-row' }, el('span', {}, t('save.version')), verSel) : null,
          key === 'dxf2000' ? el('span', { className: 'cc-format-ver-row' }, el('span', {}, t('save.version')), dxfSel) : null,   // ORS3.4: a version list for the text and one for the binary DXF, kept the same
          key === 'dxf2000b' ? el('span', { className: 'cc-format-ver-row' }, el('span', {}, t('save.version')), dxfSelB) : null,
          el('span', { className: 'cc-note' }, f.about()))));
      // MW.1255: the DXF choices, shown while a DXF format is picked
      const sel = [...(ctx.host.selection || [])].filter((id) => doc.get(id) && doc.get(id).type !== 'viewport');
      const decBox = el('input', { type: 'number', className: 'field-cc', id: 'cc-dxfopt-dec', min: '0', max: String(MAX_DECIMALS), step: '1', value: String(dxfChoice.decimals) });
      const scopeSel = el('select', { className: 'select-cc', id: 'cc-dxfopt-scope' },
        el('option', { value: 'all', selected: !(dxfChoice.scope === 'selection' && sel.length) }, t('dxfopt.whole')),
        el('option', { value: 'selection', selected: dxfChoice.scope === 'selection' && sel.length > 0, disabled: !sel.length }, t('dxfopt.selected', { n: sel.length })));
      const picSetting = !!ctx.host.thumbnail?.enabled();
      const picBox = el('input', { type: 'checkbox', id: 'cc-dxfopt-pic', checked: dxfChoice.preview ?? picSetting });
      const copyNote = el('p', { className: 'cc-note', dataset: { dxfoptCopy: '' } }, t('dxfopt.copy_note'));
      const dxfBox = el('fieldset', { className: 'cc-dxfopt', dataset: { dxfopt: '' } },
        el('legend', { className: 'cc-note' }, t('dxfopt.title')),
        el('div', {}, el('label', { className: 'cc-note', for: 'cc-dxfopt-dec' }, t('dxfopt.decimals')), ' ', decBox),
        el('div', {}, el('label', { className: 'cc-note', for: 'cc-dxfopt-scope' }, t('dxfopt.objects')), ' ', scopeSel),
        el('label', { className: 'cc-note' }, picBox, ' ', t('dxfopt.preview')),
        el('p', { className: 'cc-note' }, t('dxfopt.note')), copyNote);
      // MW.1465: where to, when drives of your own are switched on and listed
      const drives = ctx.host.outside?.enabled() ? ctx.host.outside.list() : [];
      const destSel = drives.length ? el('select', { className: 'select-cc', id: 'cc-saveas-dest' },
        el('option', { value: '' }, t('outside.this')),
        ...drives.map((s) => el('option', { value: s.id, selected: s.id === doc.meta.outside?.source }, s.name))) : null;
      const destRow = destSel ? el('div', { className: 'cc-saveas-dest' }, el('label', { className: 'cc-note', for: 'cc-saveas-dest' }, t('outside.saveto')), ' ', destSel) : null;
      const localNote = el('p', { className: 'cc-note' }, t('app.save.local_note'));
      const dlg = el('dialog', { className: 'cc-dialog cc-ask cc-saveas', 'aria-labelledby': 'cc-saveas-h' },   // cc-saveas: the list scrolls, the title and Save stay in view (FX.391: five formats are taller than a laptop screen)
        el('div', { className: 'cc-plot-head dlg-head-cc' }, el('h2', { className: 'cc-h', id: 'cc-saveas-h' }, t('app.save_copy'))),
        el('div', { className: 'cc-ask-text cc-formats', role: 'radiogroup', 'aria-labelledby': 'cc-saveas-h' }, ...opts,
          dxfBox, localNote),
        el('div', { className: 'cc-plot-foot dlg-foot-cc' }, destRow, el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { key: 'cancel' } }, 'Cancel'), el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { key: 'ok' } }, 'Save')));
      let result = null;
      const picked = () => dlg.querySelector('input[name="cc-format"]:checked')?.value || null;
      const paint = () => {
        const f = picked();
        dxfBox.hidden = !isDxf(f);
        const row = dlg.querySelector('input[name="cc-format"]:checked')?.closest('.cc-format');   // the choices sit under the format they belong to
        if (row && isDxf(f) && row.nextElementSibling !== dxfBox) { row.after(dxfBox); dxfBox.scrollIntoView({ block: 'nearest' }); }
        picBox.disabled = !takesPreview(f);
        copyNote.hidden = scopeSel.value !== 'selection';
        if (destRow) destRow.hidden = !!FORMATS[f]?.copy || String(f).startsWith('addon:');   // copies download, as before
        localNote.hidden = !!destSel?.value && !destRow.hidden;
      };
      dlg.addEventListener('change', paint);
      const ok = () => {
        const format = picked();
        const preview = takesPreview(format) && picBox.checked !== picSetting ? picBox.checked : null;   // null: as Settings > Files says
        const dxf = isDxf(format) ? { ...cleanOptions({ decimals: decBox.value, scope: scopeSel.value, preview }), ids: sel } : null;
        result = format && { format, version: verSel.value, dxfV: (dlg.querySelector('input[value="dxf2000b"]:checked') ? dxfSelB : dxfSel).value, dxf, dest: destSel?.value || null };
        dlg.close();
      };
      verSel.addEventListener('change', () => { const r = dlg.querySelector('input[value="dwg"]'); if (r) r.checked = true; });
      dxfSel.addEventListener('change', () => { dxfSelB.value = dxfSel.value; const r = dlg.querySelector('input[value="dxf2000"]'); if (r) r.checked = true; });   // ORS3.4
      dxfSelB.addEventListener('change', () => { dxfSel.value = dxfSelB.value; const r = dlg.querySelector('input[value="dxf2000b"]'); if (r) r.checked = true; });
      dlg.addEventListener('click', (e) => { const b = e.target.closest('button[data-key]'); if (!b) return; if (b.dataset.key === 'ok') ok(); else dlg.close(); });
      dlg.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target !== verSel) { e.preventDefault(); ok(); } });
      dlg.addEventListener('close', () => { dlg.remove(); focusCommandLine(); done(result); });
      root.append(dlg);
      paint();
      dlg.showModal();
      dlg.querySelector('input[name="cc-format"]:checked')?.focus();
      if (!dxfBox.hidden) dxfBox.scrollIntoView({ block: 'nearest' });
    });
  }

  /** MW.1197: the drawing as bytes for the page around a frame (embed-mode.js `get`): DWG or DXF 2000, built as Save builds them. */
  async function embedBytes(format) { const r = await fileDataAsync(format === 'dxf' ? 'dxf2000' : 'dwg'); return r.data; }
  // MW.1212 (lab): the open drawing for About > Report a problem's "Attach a copy of the open file": the bytes Save would write now, in the drawing's own
  // format, built only when the person presses Send (app-about-log.js reads window.ccAboutFile)
  if (typeof window !== 'undefined') {
    window.ccAboutFile = {
      name: () => { const f = saveFormat(); return (doc.meta.name || 'Drawing1') + '.' + extOf(f); },
      size: () => { const n = doc.model && typeof doc.model.size === 'number' ? doc.model.size : 0; return n ? Math.round(n * 160 + 8000) : null; },   // a quick estimate; the real size is checked at Send
      bytes: async () => { const r = await fileDataAsync(saveFormat()); const d = r.data; return typeof d === 'string' ? new Blob([d]) : d; },
    };
  }
  return { dwgVersion, saveFormat, exportSet, saveFile, writeDrawing, saveAs, exportVector, exportMetafile, embedBytes };
}
