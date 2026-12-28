/* SPDX-License-Identifier: Apache-2.0 */
/**
 * open-ui.js: cadcraft.js's 20 bindings for this topic, moved out of init() unchanged (0.10 PERF.71, code-mains-10; no behaviour change).
 * mountOpen(ctx) is called once by init(); ctx carries what the closure shared with this code: values by name, and
 * accessors for the variables init() assigns (read and written as ctx.<name>, exactly as the closure's own variable was).
 */
import { t } from './i18n.js';
import { unitWord } from './blockcopy.js';
import { CLOUD_READ, isCloudFile, attachFile } from './cloud-cad.js';
import { frame, num, el } from './ui-util.js';
import { bringInDocx, isDocx, w as docxWords } from './docx-cmd.js';   // MW.1667
import { known2dExt, formatOf, ACCEPT as CVT2D_ACCEPT } from './cvt2d/index.js';   // CVT.3 lane C (lib/cvt2d, tools/cvt2d/sync.mjs)
import { missingFonts as shxMissing } from './shx-text.js';
import { sendHandoff } from './handoff.js';
import { readSwExport, loadSwSketch } from './swsketch.js';
import { dxfTextOf } from './dxf-open.js';
import { applyViewState } from './viewstate.js';   // ORS2.13
import { loadPicturesFrom, picturesOf, MAX_WHOLE_BYTES } from './pictures.js';
import { openTiff, blobSource } from './raster/tiff.js';   // MW.1432
import { installOutside } from './outside-ui.js';   // MW.1465: drives of your own (WebDAV), off until switched on
import { offerMissingPictures, folderFromFiles } from './pictures-offer.js';   // FX.613
import { readDxf } from './dxf.js';
import { loadPsd, placePsd, PSD_NAME } from './psd-cad.js';   // MW.1344: layered picture files
import { JP2_EXT, SIDECAR_EXT } from './jp2-read.js';   // MW.1520
import { isBackupName, backupStem, sniffDrawing } from './backupfile.js';   // MW.260: .bak / .sv$
import { readDxfAsync, readDwgDrawingAsync } from './dxf-read-async.js';   // 0.11 PERF.30: the DXF reader in a worker
import { rememberDwg } from './dwg-lock-remember.js';   // PERF.51: not the writers
import { importDwg, importDwgAsync, VERSIONS, preR13 } from './dwg-import.js';
import { createNewTemplate, idbStore, localSmall } from './new-template.js';   // MW.1111: the drawing every new drawing starts from
import { busy as workCard } from './app-busy.js';   // MW.1114: the shared working card (time, bar, Stop, Esc) for a DWG / DXF open

// MW.1278: a failure told to the person is also an error line in Help > Activity log
const logged = (words) => { globalThis.ccAboutLog?.note(words, 'error'); return words; };


export function mountOpen(ctx) {
  const { doc, view, host, engine, print, status, renderInfo, hideHint, focusCommandLine, tabs, localHist, offerAddons, renderTabs, ask, busy, root, settings } = ctx;

  // ---- files ----
  let readDwg = null;   // cc-dwg's reader in a worker (./dwg/read-async.js: readDwgAsync, 0.4 1.3), imported with the first DWG

  const openTypes = () => [
    { description: t('files.type.drawings'), extensions: ['.dwg', '.dxf', '.dwt', '.cbor'] },   // .cbor: a drawing saved as CBOR (FX.391); .dwt: a drawing template (owner 2026-12-10)
    { description: t('files.type.backup'), extensions: ['.bak', '.sv$'] },   // MW.260 (the browser's picker shows .sv$ under All files: host.js fsaTypes)
    { description: t('files.type.svg'), extensions: ['.svg', '.svgz'] },   // MW.310
    { description: t('files.type.laser'), extensions: ['.lbrn', '.lbrn2'] },   // MW.1341
    { description: t('files.type.cvt2d'), extensions: CVT2D_ACCEPT },   // CVT.3 lane C
    { description: t('files.type.psd'), extensions: ['.psd', '.psb'] },   // MW.1344
    { description: docxWords('file_type'), extensions: ['.docx'] },   // MW.1667
    { description: t('files.type.pdf'), extensions: ['.pdf', '.ai'] },   // 0.7 D7.24
    { description: t('files.type.sheetset'), extensions: ['.ccsheets'] },
    { description: t('files.type.cloud'), extensions: CLOUD_READ.map((e) => '.' + e) },   // a point cloud under the drawing (SG.1; formats from cloud-types.js, 0.6 PF)
    ...(window.ccAddons?.files?.acceptTypes?.() || []),   // 0.15 VX.7: the file types add-ons read (importer extensions)
    { description: t('files.type.other'), extensions: ['.json', '.pln', '.pla', '.tpl', '.bpn', '.ccbundle', '.zip'] },
  ];

  /** 0.15 VX.7: CadCraft opens this kind of file itself (so an add-on that reads it too is a choice, not a replacement). */
  const builtinType = (name, ext) => ['svg', 'svgz', 'pdf', 'ai', 'psd', 'psb', 'docx', 'json', 'pln', 'pla', 'tpl', 'bpn', 'zip', 'lbrn', 'lbrn2'].includes(ext) || !!known2dExt(name);
  /** A file dropped on the drawing at world point `at`: a type an add-on reads, or a picture, is brought in HERE at the drop point; anything else opens as before. */
  async function openDropped(hf, at, together = []) {
    if (JP2_EXT.test(hf.name)) {   // MW.1520: dropped on the drawing: attached to it (IMAGEATTACH), with a world file dropped beside it
      try {
        const files = [];
        for (const x of [hf, ...together.filter((o) => o !== hf && SIDECAR_EXT.test(o.name))]) files.push({ name: x.name, bytes: new Uint8Array(await (await x.file()).arrayBuffer()) });
        await freeEngine();
        host.droppedPictures = files;
        engine.run('IMAGEATTACH');
      } catch (err) { print(logged(t('app.open.failed', { file: hf.name, why: err.message }))); }
      return;
    }
    if (SIDECAR_EXT.test(hf.name) && together.some((o) => JP2_EXT.test(o.name))) return;
    const fx = window.ccAddons?.files;
    if (fx && !/\.(dwg|dxf|dwt|cbor|ccsheets|ccbundle)$/i.test(hf.name) && !isBackupName(hf.name)) {
      try {
        const b = await hf.file(), file = b instanceof File ? b : new File([b], hf.name, { lastModified: hf.lastModified || Date.now() });
        const ext = (hf.name.match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase();
        if (await fx.open(file, { mode: 'into', at, builtin: builtinType(hf.name, ext) })) return;
      } catch (err) { print(logged(t('app.open.failed', { file: hf.name, why: err.message }))); return; }
    }
    if (PSD_NAME.test(hf.name)) {   // MW.1344: dropped on the drawing: its layers come into this drawing where it was dropped
      try { await openPsdFile(await hf.file(), at); } catch (err) { print(logged(t('app.open.failed', { file: hf.name, why: err.message }))); }
      return;
    }
    if (isDocx(hf.name)) {   // MW.1667: dropped on the drawing: the dialog, then its text, tables and pictures at the drop point
      try { await openDocxFile(await hf.file(), at); } catch (err) { print(logged(t('app.open.failed', { file: hf.name, why: err.message }))); }
      return;
    }
    await openHostFile(hf);
  }

  async function freeEngine() {
    if (!engine.busy || ctx.FILE_COMMANDS.has(engine.running)) return;
    engine.escape();
    await engine.done;
  }
  let picking = false, openQueue = Promise.resolve(), opening = 0;
  const oneAtATime = (fn) => { opening++; const run = openQueue.then(fn, fn); openQueue = run.then(() => { opening--; }, () => { opening--; }); return run; };
  host.opening = () => opening > 0;   // MW.1215: CLOSEALL leaves a file that is still being read
  async function openPicked() {
    if (picking) { status(t('app.open.picking')); return; }
    picking = true;
    let files;
    // MW.1465: with Outside file sources on, first ask where from; the computer's own picker is one of the places
    if (host.outside.enabled() && (await host.outside.chooseOpen()) !== 'local') { picking = false; focusCommandLine(); return; }
    try { files = await ctx.fileHost.openFile({ types: openTypes() }); } catch (err) { print(logged(t('app.open.failed', { file: '', why: err?.message || String(err) }))); files = []; } finally { picking = false; }
    for (const f of files || []) await openHostFile(f);
    focusCommandLine();   // the native dialog took the focus: typing goes to the command line again
  }
  /** A HostFile (picked, dropped, launched): a set file opens in the Sheet Set panel with its folder when the host can
   *  reach it (desktop), anything else through openLocal; a drawing that can be written in place is kept as its target. */
  // Owner 2026-11-28: a file this app could not open leaves Recent files (host.recent.refused)
  const refuseHanded = async (hf) => { try { if (hf) await ctx.fileHost.recent.refused(hf); } catch { /* the list stays */ } };
  async function openHostFile(hf) {
    if (/\.ccsheets$/i.test(hf.name) && host.sheetSet) {
      const folder = ctx.fileHost.folderOf(hf);
      if (folder && (await host.sheetSet.openFromFolder(folder, hf.name))) { host.sheetSet.focus(); return; }
    }
    const lockGo = host.drawingLock ? await host.drawingLock.beforeOpen(hf) : 'open';   // ORS.27: open somewhere else? ask (read-only / anyway / cancel)
    if (lockGo === 'cancel') return;
    let file;
    try { const b = await hf.file(); file = b instanceof File ? b : new File([b], hf.name, { lastModified: hf.lastModified || Date.now() }); }
    catch (err) { print(logged(t('app.open.failed', { file: hf.name, why: err.message }))); await refuseHanded(hf); return; }
    hostOpening = /\.(dwg|dxf|dwt)$/i.test(hf.name) || isBackupName(hf.name) ? hf : null;   // FX.613: openLocalNow tries this file's own folder for the drawing's pictures, then asks for what is still missing
    const opened = await openLocal(file, null, hf);
    hostOpening = null;
    // MW.670: which file this drawing came from, for the start card's picture at a save (in a browser an opened file is read only, so it is not a save target)
    if (opened && (hf.handle || hf.path)) { const id = crypto.randomUUID(); (host.pictureFiles ||= new Map()).set(id, hf); doc.meta.pictureFile = id; host.tabs?.publish?.(); }   // MW.1208: the tab now has its file
    if (opened && hf.writable && /\.(dwg|dxf|cbor)$/i.test(hf.name)) {
      host.drawingLock?.opened(hf, lockGo);   // ORS.27: take the lock (not when read-only)
      if (lockGo === 'readonly') return;   // ORS.27: read-only = no file to save back to (Save asks for a name)
      ctx.keepTarget(hf);
      // the file as it was when opened is the first copy in History (0.7 D7.31): saving over it would otherwise lose it
      if (localHist && hf.path) file.arrayBuffer().then((b) => localHist.snapshot({ key: hf.path, name: hf.name.replace(/\.[^.]+$/, ''), bytes: new Uint8Array(b), format: /\.cbor$/i.test(hf.name) ? 'dxfcbor' : /\.dxf$/i.test(hf.name) ? 'dxf' : 'dwg', note: 'opened' })).catch((err) => console.warn('history:', err));
    }
  }

  async function picturesOnOpen(hf, d) {
    if (hf) await picturesBeside(hf);
    if (d !== doc) return;   // another drawing came to the front meanwhile
    await offerMissingPictures({ doc, ask, print, pickFiles: (o) => pickPictures(!!o?.multiple), pickFolder: () => pickPictureFolder(), redraw: () => { doc.pictureVersion = (doc.pictureVersion || 0) + 1; view.invalidate(true); } });   // FX.613: the view itself (host.redraw is not on this host: the picture only showed after the next repaint)
  }

  /** The pictures a drawing names, looked for in its own folder — where the host lets the page read that folder (Studio, for
   *  a folder the person has chosen; a browser gives a page no folder of a file). IMAGE asks for the rest. */
  let hostOpening = null;
  async function picturesBeside(hf) {
    const folder = ctx.fileHost.folderOf?.(hf);
    const n = folder ? await loadPicturesFrom(doc, folder) : 0;
    if (!n) return;
    doc.pictureVersion = (doc.pictureVersion || 0) + 1;
    view.invalidate(true);
    print(t('pic.beside', { n }));
  }

  // ---- MW.1111: a drawing of your own as the template every new drawing starts from (new-template.js; NEWTEMPLATE) ----
  // Read at every use (two tabs share the store), never held in memory. The copy goes in the way Open puts a drawing in (same reader, same
  // slices, fit and tab bar), then loses its file name: Drawing1 (or the next free number), no source, not changed, Save asks for a name.
  let tplApi = null, tplWarned = false;
  const templates = () => tplApi || (tplApi = createNewTemplate({ store: idbStore(), small: localSmall() }));
  host.templates = templates;
  host.templateKept = () => { try { return !!templates().templateInfo(); } catch { return false; } };
  /** → true: the drawing in this tab is now a copy of the template; false: no template (or it could not be read: said once). */
  async function templateCopy(name, { onlyPristine = false } = {}) {
    let rec;
    try { const T = templates(); if (!T.templateInfo()) return false; rec = await T.readTemplate(); }
    catch (err) { if (!tplWarned) { tplWarned = true; print(t('newtemplate.unreadable', { why: err?.message || String(err) })); } return false; }
    if (!rec) return false;
    if (onlyPristine && !tabs.pristine()) return false;   // something else (a file, a shared link) took this tab while the template was read
    try {
      const ext = rec.format === 'dxf' ? 'dxf' : 'dwg';
      const { drawing } = await readDrawing(new File([rec.bytes], 'template.' + ext), ext);
      if (onlyPristine && !tabs.pristine()) return false;
      const meta = { ...drawing.meta, name };
      for (const k of ['source', 'format', 'size', 'hostFile', 'backupKind', 'dxfBinary', 'dxfCbor', 'outside']) delete meta[k];
      meta.askName = true;   // Save asks for a name: the template's own file is never written over
      view.holdFit = true;
      try { await doc.loadAsync({ ...drawing, meta }); } finally { view.holdFit = false; }
      await view.prepareCache(doc.space);
      doc.markSaved();   // a new drawing is not "unsaved work"
      ctx.lastReport = null;
      host.setSelection(new Set());
      view.fit();
      view.restorePanes(doc.vports);
      if (!view.panes) applyViewState(view, doc, { mode: settings?.openView });
      renderTabs(); renderInfo();
      return true;
    } catch (err) {
      console.warn('new template:', err);
      if (!tplWarned) { tplWarned = true; print(t('newtemplate.unreadable', { why: err?.message || String(err) })); }
      return false;
    } finally { busy(null); }
  }
  host.templateCopy = templateCopy;
  host.readDrawingFile = (file, ext) => readDrawing(file, ext);   // NEWTEMPLATE: what a chosen file holds (counts) before it is kept
  host.templateStartup = () => oneAtATime(() => (tabs.pristine() && host.templateKept() ? templateCopy(doc.meta.name || 'Drawing1', { onlyPristine: true }) : false));

  /** `recovered` (dwg-autosave.js): the copy's name, source file and save format; the drawing opens unsaved, and a failure throws. */
  /** MW.1481: the open or import is one line of Help > Activity log (name, kind, size, time). */
  async function openLocal(file, recovered = null, hf = null) {
    const logged = globalThis.ccAboutLog?.openStep?.(arguments[0]?.name, arguments[0]?.size);
    try { return await openLocalFile(...arguments); } finally { logged?.end(); }
  }
  async function openLocalFile(file, recovered = null, hf = null) { return oneAtATime(() => openLocalNow(file, recovered, hf)); }
  /** MW.88: the open options for a DWG / DXF that holds solids from other programs: how finely their curved faces are drawn, with the triangles that comes to. The choice is the Settings one. */
  async function chooseSolidFineness(drawing, quiet = false) {   // quiet: the working card is up (no cover to bring back)
    if (!drawing.solids?.length && !drawing.blocks?.some?.((b) => b.solids?.length)) return;
    const { placedSolids } = await import('./acis-cad.js');
    const solids = placedSolids(drawing);   // a block's solids count once for every reference to it
    if (!solids.length) return;
    const [ui, cc, plan] = await Promise.all([import('./acis/ui.js'), import('./acis/index.js'), import('./acis-plan.js')]);
    const estimateAll = async (c) => { await new Promise((r) => setTimeout(r, 0)); const q = ui.qualityOf(c), memo = new Map(); let n = 0; for (const x of solids) { if (!memo.has(x.s)) memo.set(x.s, cc.estimateAcis(x.s.acis, q)); n += memo.get(x.s); } return n; };
    const ctl = ui.qualityControls({ value: plan.acisChoice(), idPrefix: 'ccOpenQ', estimate: estimateAll });
    busy(null);
    const body = el('div', { dataset: { acisOpenQuality: '' } }, el('p', {}, t('ccacis.q.import.text', { n: solids.length })), ctl.el);
    await ask({ title: t('ccacis.q.import.h'), body, buttons: [['go', t('ccacis.q.open.go'), 'btn-plot']] });
    plan.setAcisChoice(ctl.get());
    if (!quiet) busy('Opening…');
  }

  /** FX.862: a drawing opened in Studio loads its links by path (stored path, then beside the drawing); one line per link. No bridge → nothing (a link shows "not loaded"). */
  async function relinkLinks(hf, d) {
    const desk = ctx.fileHost?.desktop;
    if (!hf?.path || !desk || typeof desk.readFile !== 'function' || d !== doc) return;
    if (![...doc.blocks.values()].some((b) => b.xref && b.xref.of === undefined && b.xref.loaded === false)) return;
    const wasDirty = doc.dirty;
    try {
      const { relinkOnOpen } = await import('./xref-open.js');
      const native = (p) => (hf.path.includes('\\') && !hf.path.includes('/') ? p.replace(/\//g, '\\') : p);
      const r = await relinkOnOpen({ doc, hostPath: hf.path, print, t, remembered: ctx.host.xrefMemory?.pathFor,
        readBytes: async (p) => new Uint8Array(await desk.readFile(native(p))),
        readDrawing: async (bytes, name, ifc) => (/\.ifc$/i.test(name) ? readDrawingOnly(new File([bytes], name), 'ifc', ifc) : readDrawing(new File([bytes], name), (name.match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase())) });
      if (r.loaded) { if (!wasDirty) doc.markSaved(); doc.emitLayers?.(); view.invalidate(true); }   // opening is not an edit: the title does not ask to save
    } catch (err) { console.warn('xref-open:', err); }
  }

  /** CVT.3 lane C: a plot / vector / electronics file → an SVG (cvt2d/) → SVGIN. → true when the file was handled (opened or reported), false to try the other readers. */
  async function openCvt2d(file, ext) {
    const head = new Uint8Array(await file.slice(0, 4096).arrayBuffer()), id = formatOf(file.name, head);
    if (!id) return false;
    let r;
    try { const { convert2d, FORMATS } = await import('./cvt2d/index.js'); print(t('cvt2d.reading', { file: file.name, format: FORMATS[id].label })); r = await convert2d(file.name, new Uint8Array(await file.arrayBuffer())); }
    catch (err) { print(logged(t('cvt2d.failed', { file: file.name, format: id, why: err?.message || String(err) }))); return true; }
    if (!r) return false;
    for (const n of r.notes || []) print(t('cvt2d.note', { format: r.label, note: n }));
    if (r.empty) { print(t('cvt2d.empty', { file: file.name, format: r.label })); return true; }
    host.svgPending = { name: file.name.replace(/\.[^.]+$/, '') + '.svg', bytes: new TextEncoder().encode(r.svg) };
    engine.text('SVGIN');
    return true;
  }

  async function openLocalNow(file, recovered, hf = null) {   // hf: the HostFile the shell handed over (Recent files), when there is one
    let ext = (file.name.match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase();
    const backup = isBackupName(file.name);
    if (backup) {   // MW.260: a drawing under another name; its first bytes say which reader takes it
      const kind = sniffDrawing(new Uint8Array(await file.slice(0, 32768).arrayBuffer()));
      if (!kind) { print(logged(t('app.open.not_backup', { file: file.name }))); await refuseHanded(hf); return false; }
      ext = kind;
    }
    // owner 2026-12-10 (CVT.3): a drawing template (.dwt) is a DWG (or DXF) under another name. It opens as a new, unsaved drawing named after
    // it, as a backup does: Save asks for a name, so the template itself is never written over.
    const template = !backup && ext === 'dwt';
    if (template) {
      const kind = sniffDrawing(new Uint8Array(await file.slice(0, 32768).arrayBuffer()));
      if (!kind) { print(logged(t('app.open.not_template', { file: file.name }))); await refuseHanded(hf); return false; }
      ext = kind;
    }
    const stem = backup ? backupStem(file.name) : file.name.replace(/\.[^.]+$/, '');
    if (isCloudFile(file.name)) {   // a point cloud goes under the drawing, at its own coordinates (SG.1); a scanner's own file gets its card (0.6 PF)
      try { await attachFile({ host, print, doc }, file); } catch (err) { print(logged(t('pc.failed', { file: file.name, why: err.message }))); } finally { busy(null); }
      return true;
    }
    if (!['dwg', 'dxf', 'cbor', 'ccsheets', 'ccbundle'].includes(ext) && window.ccAddons?.files && await window.ccAddons.files.open(file, { mode: 'open', builtin: builtinType(file.name, ext) })) return true;   // 0.15 VX.7: a file type an add-on reads (several: ask which, remember), or a picture (placed as an image)
    if (ext === 'docx') { await openDocxFile(file); return true; }   // MW.1667: a text document becomes a new drawing (docx-cmd.js)
    if (ext === 'psd' || ext === 'psb') { await openPsdFile(file); return true; }   // MW.1344: each layer a picture (psd-cad.js)
    if (ext === 'svg' || ext === 'svgz') { host.svgPending = { name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) }; engine.text('SVGIN'); return true; }   // MW.310: an SVG is brought in as objects (svgin-cmd.js), through the same dialog
    if (known2dExt(file.name) && (await openCvt2d(file, ext))) return true;   // CVT.3 lane C: plot, vector-art and electronics files drawn as an SVG, brought in by SVGIN (cvt2d/)
    if (ext === 'pdf' || (ext === 'ai' && String.fromCharCode(...new Uint8Array(await file.slice(0, 1024).arrayBuffer())).includes('%PDF-'))) { await openPdfFile(file); return true; }   // .ai: current Illustrator files are PDF inside (older ones are PostScript: cvt2d/eps.js, above)   // 0.7 D7.24: a PDF is imported as drawing objects or attached as an underlay
    if (ext === 'json') { openSketchExport(file, hf); return; }
    if (ext === 'ccbundle' || (ext === 'zip' && /ccbundle/i.test(file.name))) { await openBundleHere(file, hf); return; }   // 0.8 BIM-BUNDLE-OPEN: a project bundle's drawings + standards (bundle-cad.js)
    if (['pln', 'pla', 'tpl', 'bpn'].includes(ext)) { otherProject(file, ext); return; }
    if (ext === 'ccsheets') { print(t('sheetset.open.viafolder', { file: file.name })); host.sheetSet?.focus(); return; }   // a set needs its folder (its drawings)
    if (host.openAppFile && (await host.openAppFile(file))) return;   // .lsp / .dcl load, .pgp aliases (appload.js)
    if (ext !== 'dwg' && ext !== 'dxf' && ext !== 'cbor' && !/^lbrn2?$/.test(ext)) { print(t('app.open.wrong_type', { file: file.name })); await refuseHanded(hf); return; }
    await freeEngine();
    lastStopped = false;
    // MW.1114: the shared working card (Opening <file>, its size, the stage, a bar, Stop / Esc) instead of the app's own cover
    // Esc stops the card only when the person is not typing in a field: leave the command line, so Esc reaches the card, and come back to it after
    const typing = document.activeElement?.closest?.('input, textarea, select');
    if (typing) typing.blur();
    try { return await workCard({ title: t('app.open.card', { file: file.name }), detail: sizeText(file.size) }, (job) => openDrawingJob(job, file, ext, { stem, backup, template, recovered, hf })); }
    finally { if (typing) focusCommandLine(); }
  }
  let lastStopped = false;   // the last openLocalNow ended because the person pressed Stop (a bundle then goes no further)
  const sizeText = (n) => (n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : n < 1073741824 ? (n / 1048576).toFixed(1) + ' MB' : (n / 1073741824).toFixed(2) + ' GB');   // i18n-ignore: unit symbols
  const stoppedErr = () => Object.assign(new Error('stopped'), { stopped: true });

  /** The DWG / DXF branch of openLocalNow, run inside the working card. Nothing touches `doc` or `tabs` until the file is read and the
   *  person has answered any question; from then on Stop puts back what was there (a new tab is closed, a pristine one is made empty again). */
  async function openDrawingJob(job, file, ext, { stem, backup, template, recovered, hf }) {
    try {
      const t0 = performance.now();
      job.stage(t('app.open.stage.file')); job.progress(null);
      const { drawing, format, bytes } = await readDrawing(file, ext, job);
      if (job.signal.aborted) throw stoppedErr();
      await chooseSolidFineness(drawing, true);   // MW.88: a file with solids from other programs asks how finely their curved faces are drawn
      if (job.signal.aborted) throw stoppedErr();
      job.stage(t('app.open.stage.putting')); job.progress(null); job.count('');
      const prevId = tabs.active, wasPristine = tabs.pristine();
      let newId = null;
      if (!wasPristine) newId = await tabs.add({ name: stem });   // its own tab, as AutoCAD (doctabs.js)
      // 0.11 PERF.9 / PERF.30 (perf-finish-11): the drawing goes in, and its picture is built, in slices: the page keeps painting and
      // taking input while a big drawing opens (it was one task of 2.7 to 5.6 s after the read)
      view.holdFit = true;   // view.fit() below, once the picture is built
      try { await doc.loadAsync({ ...drawing, meta: { ...drawing.meta, name: stem, source: file.name, format, size: file.size, ...(backup ? { backupKind: ext, askName: true } : template ? { askName: true } : {}) } }, { signal: job.signal }); }
      catch (err) {
        if (err?.name !== 'AbortError') throw err;
        await putBack(newId, prevId);   // Stop while it went in: no half-loaded drawing stays
        throw stoppedErr();
      } finally { view.holdFit = false; }
      if (ext === 'dwg' && !backup && !recovered && !template && !ctx.recoverNotes) rememberDwg(doc, bytes);
      job.canStop(false); job.stage(t('app.open.stage.picture')); job.progress(null);   // the picture's cache cannot be stopped part way
      await view.prepareCache(doc.space);
      if (recovered) { Object.assign(doc.meta, recovered); doc.savedVersion = -1; doc.emit(); }   // recovered work is not saved to a file yet
      else import('./live.js').then((m) => m.stampFileHash(doc, bytes)).catch(() => {});   // Studio Live: same file → no snapshot (LV.8)
      if (backup && !recovered) { doc.savedVersion = -1; doc.emit(); print(t('app.open.backup', { file: file.name, name: stem })); }   // MW.260: unsaved, so Save asks for a name
      else if (template && !recovered) { doc.savedVersion = -1; doc.emit(); print(t('app.open.template', { file: file.name, name: stem })); }   // a .dwt: the same, the template stays as it is
      else if (!recovered) await host.backupOnSave?.opened(doc, file, hf);   // MW.260: the drawing as opened is what the first backup holds
      ctx.lastReport = drawing.report;
      host.setSelection(new Set());
      view.fit();
      view.restorePanes(doc.vports);   // the split screen it was saved with (or one pane)
      if (!view.panes && doc.inModel && doc.viewTwist) { view.tw = doc.viewTwist; view.fit(); }   // one pane saved turned (DR.8)
      if (!view.panes) applyViewState(view, doc, { mode: settings?.openView });   // ORS2.13: the view it was saved at, when that is a view of this drawing (else the extents above)
      renderTabs();
      renderInfo();
      hideHint();
      print(t('app.open.done', { file: file.name, objects: num(doc.count()), layers: num(doc.layers.size), ms: Math.round(performance.now() - t0) }));
      print(doc.meta?.units ? t('app.insertf.units_stated', { file: file.name, units: unitWord(doc.meta.units) }) : t('app.open.units_none', { file: file.name }));   // 0.10 BK.8: what the file says about its units, every time
      offerAddons();   // 0.8 AL.6
      { const miss = shxMissing(doc); if (miss.length) print(t('shx.open.missing', { list: miss.map((m) => m.font).join(', ') })); }   // 0.8 D8.7
      // FX.613: the pictures the drawing names: its own folder first (where the host reads it), then the ones still missing are listed by name and
      // asked for (files or a folder). Not awaited: the drawing is open, and the question is the person's to answer when they like.
      { const hf = hostOpening; hostOpening = null; const d = doc; picturesOnOpen(hf, d).catch((err) => console.warn('pictures:', err)); }
      await relinkLinks(hf, doc);   // FX.862: Studio reads the links the file names
      ctx.host.xrefMemory?.afterOpen();   // s-3363: what is still not loaded, from the files remembered here, else one card. Not awaited.
      if (drawing.lbrn) { const d = drawing.lbrn; setTimeout(() => import('./lbrn-open.js').then((m) => m.opened(file.name, d, { print, ask, el, host })).catch((err) => console.warn('lbrn:', err)), 0); }   // MW.1341: what came in, what was left out, the Laser panel offered
      return true;
    } catch (err) {
      if (err?.stopped) {   // MW.1114: Stop is no failure: one line, nothing else touched
        lastStopped = true;
        print(t('app.open.stopped', { file: file.name }));
        await refuseHanded(hf);
        return false;
      }
      if (!err?.expected) console.error(err);   // a refusal we word ourselves (an R12 DWG, 0.6 DF.11) is no fault
      print(logged(t('app.open.failed', { file: file.name, why: err.message })));
      await refuseHanded(hf);
      if (recovered) throw err;
      return false;
    } finally { busy(null); }
  }

  /** Stop while the drawing went in: the tab the open made is closed and the one that was current comes back; an untouched tab is made empty again. */
  async function putBack(newId, prevId) {
    doc.markSaved();   // the half-filled drawing is thrown away: closing it asks nothing
    if (newId != null) { await tabs.switchTo(prevId); await tabs.close(newId); }
    else { const keep = tabs.active; await tabs.add(); await tabs.close(keep); }
    host.setSelection(new Set());
    view.invalidate?.(true);
    renderTabs(); renderInfo();
  }

  /** MW.1344: a layered picture file. `at` = where it was dropped (into this drawing); else it takes a drawing of its own. */
  async function openPsdFile(file, at = null) {
    let psd;
    busy(t('psd.reading', { file: file.name }));
    try { psd = await loadPsd(new Uint8Array(await file.arrayBuffer())); }
    catch (err) { print(logged(t('app.open.failed', { file: file.name, why: err.message }))); return; }
    finally { busy(null); }
    let one = false;
    if (psd.layers.length > 1) {
      const k = await ask({ title: t('psd.ask.title'), text: t('psd.ask.text', { file: file.name, n: psd.layers.length }), buttons: [['layers', t('psd.ask.layers'), 'btn-plot'], ['one', t('psd.ask.one'), 'btn-line'], ['cancel', t('app.open.pdf.cancel'), 'btn-line']] });
      if (k !== 'layers' && k !== 'one') return;
      one = k === 'one';
    }
    if (!at && !tabs.pristine()) await tabs.add({ name: file.name.replace(/\.[^.]+$/, '') });
    busy(t('psd.reading', { file: file.name }));
    try {
      const r = await placePsd(doc, psd, { name: file.name, at: at || { x: 0, y: 0 }, one });
      print(t('psd.placed', { file: file.name, n: r.ids.length, w: psd.width, h: psd.height }));
      for (const n of r.notes) print('  ' + n);
    } catch (err) { print(logged(t('app.open.failed', { file: file.name, why: err.message }))); return; }
    finally { busy(null); }
    if (!at) view.fit();
    view.invalidate?.(true);
    renderTabs(); renderInfo();
  }

  /** MW.1667: a text document. Dropped: into this drawing at `at`. Opened: its own tab, the text at 0,0. */
  async function openDocxFile(file, at = null) {
    await freeEngine();
    const stem = file.name.replace(/\.[^.]+$/, '');
    const r = await bringInDocx({ doc, print, view, host }, new Uint8Array(await file.arrayBuffer()), file.name, { at: at || { x: 0, y: 0 }, before: at ? null : async () => { if (!tabs.pristine()) await tabs.add({ name: stem }); } });
    if (r && !at) { view.fit(); hideHint(); }
    if (r) { renderTabs(); renderInfo(); }
    focusCommandLine();
  }

  /** A PDF chosen in Open (or dropped): import its page as drawing objects (a new tab) or attach it under this drawing. */
  async function openPdfFile(file) {
    const k = await ask({ title: t('app.open.pdf.title'), text: t('app.open.pdf.text', { file: file.name }), buttons: [['attach', t('app.open.pdf.attach'), 'btn-line'], ['import', t('app.open.pdf.import'), 'btn-plot'], ['cancel', t('app.open.pdf.cancel'), 'btn-line']] });
    if (k !== 'import' && k !== 'attach') return;
    ctx.nextPdf = { name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) };
    if (k === 'import' && !tabs.pristine()) await tabs.add({ name: file.name.replace(/\.[^.]+$/, '') });
    engine.text(k === 'import' ? 'PDFIMPORT' : 'PDFATTACH');   // it asks the page and the insertion point from here
  }

  /**
   * An Archicad project, archive, template or backup (0.4 part 2, N.4): CadCraft opens DWG and DXF, so say what the file
   * is and how to get a drawing out of it; when BimCraft here takes a handed-over file (ui.inc data-bim-url), offer it.
   */
  async function otherProject(file, ext) {
    // 0.6 DF.12 (a): Archicad projects (17+) start with "ROF FDB " (PRONOM fmt/1913); without it the file was likely renamed
    const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
    const sig = String.fromCharCode(...head) === 'ROF FDB ';   // i18n-ignore: file signature bytes
    const text = t(sig ? 'archicad.open.text' : 'archicad.open.renamed', { file: file.name, kind: t('archicad.kind.' + ext) });
    print(text);
    const bim = root.dataset.bimUrl;
    const k = await ask({ title: t('archicad.open.title'), text, buttons: [...(bim ? [['bim', t('archicad.open.bim'), 'btn-line']] : []), ['ok', t('archicad.open.ok'), 'btn-plot']] });
    if (k !== 'bim') return;
    try { await sendHandoff(bim, file, 'cadcraft'); print(t('archicad.open.sent', { file: file.name })); }
    catch (err) { print(t(err?.code === 'blocked' ? 'cmd.open3d.blocked' : 'archicad.open.failed', { why: err?.message || '' })); }
  }

  /** A sketch export from the CadCraft macro for SolidWorks (cadcraft-sw-export JSON): one sketch → the drawing. */
  async function openSketchExport(file, hf = null) {
    await freeEngine();
    let r;
    try { r = readSwExport(await file.text()); } catch (err) { r = { ok: false, error: err.message }; }
    if (!r.ok) { print(logged(t('app.open.failed', { file: file.name, why: r.error }))); await refuseHanded(hf); return; }
    let pick = r.sketches[0].name;
    if (r.sketches.length > 1) {
      const k = await ask({ title: t('app.open_which_sketch'), text: t('app.sketch.which', { file: file.name, n: r.sketches.length }), buttons: [['cancel', t('opt.cancel'), 'btn-line'], ...r.sketches.slice(0, 8).map((s, i) => ['s' + i, s.name, i ? 'btn-line' : 'btn-plot'])] });
      const i = /^s(\d+)$/.exec(k)?.[1];
      if (i === undefined) { print(t('app.not_opened')); return; }
      pick = r.sketches[+i].name;
    }
    if (!tabs.pristine()) await tabs.add({ name: file.name.replace(/\.[^.]+$/, '') });   // its own tab (doctabs.js)
    const res = loadSwSketch(doc, r.exp, pick);
    if (!res.ok) { print(logged(t('app.open.failed', { file: file.name, why: res.error }))); await refuseHanded(hf); return; }
    ctx.lastReport = { read: res.report.read, skipped: {}, notes: res.report.notes };
    host.setSelection(new Set());
    view.fit();
    renderInfo();
    hideHint();
    print(t('app.sketch.opened', { sketch: res.sketch, file: file.name, objects: num(doc.count()), constraints: doc.constraints.length, params: doc.params.vars.length }));
    for (const n of res.report.notes) print('  ' + n);
  }

  /** A project bundle (0.8 BIM-BUNDLE-OPEN + DF.12b): its first DWG drawing opens as usual, the other drawings are listed, and the bundle's layers and
   *  dashed line types are added to the drawing. A bundle with no DWG says so and points to BimCraft, which opens the whole project. */
  async function openBundleHere(file, hf = null) {
    let b;
    try { b = await (await import('./bundle-cad.js')).bundleDrawings(file); }
    catch (err) { print(logged(t('bundle.cad.failed', { file: file.name, why: String(err && err.code || 'broken') }))); await refuseHanded(hf); return; }
    if (!b.files.length) { print(t('bundle.cad.nodwg', { file: file.name })); await refuseHanded(hf); return; }
    const BC = await import('./bundle-cad.js');
    const first = b.files[0];
    print(t('bundle.cad.opening', { file: file.name, name: first.name, n: b.files.length }));
    await openLocalNow(await BC.readDrawingFile(b.opened, first), null);
    if (lastStopped) return;   // MW.1114: Stop on the first drawing: the bundle's standards are not added to the drawing that was there
    for (const f of b.files.slice(1, 8)) print('  ' + t('bundle.cad.other', { name: f.name }));
    const r = BC.loadStandards(doc, b.opened.manifest);
    print(t('bundle.cad.standards', { layers: r.layers, types: r.lineTypes }));
    for (const n of r.notes) print('  ' + t(n.key, n.vars));
  }

  /** A DWG or DXF on this computer → { drawing (doc.load() input), format, bytes (as read: Studio Live's file hash) }. */
  async function readDrawing(file, ext, job = null) {   // job: the working card of an open (Stop, stage, bar); the other callers pass none
    if (ext === 'cbor') ext = 'dxf';   // FX.391: DXF groups saved as CBOR go through the DXF door (dxf-open.js tells them apart by content)
    const data = new Uint8Array(await file.arrayBuffer());
    let drawing, format;
    if (ctx.recoverNotes) {   // ORS.14 RECOVER: the same readers, fed tolerantly (recover.js); what was skipped goes into the notes
      const R = await import('./recover.js');
      if (job) { job.canStop(false); job.stage(t('recover.busy', { file: file.name })); job.progress(null); } else busy(t('recover.busy', { file: file.name }));   // MW.1114: the work cannot be stopped part way: a moving stripe
      await frame();
      let r;
      try { r = ext === 'dxf' ? R.recoverDxf(data, { dxfTextOf, readDxf }) : R.recoverDwg(data, { readDwg: (await import('./dwg/read.js')).readDwg, importDwg }); }
      catch (err) { for (const n of err?.recoverNotes || []) ctx.recoverNotes.push(R.noteText(n, t)); if (err?.key) err.message = t(err.key); throw err; }
      for (const n of r.notes) ctx.recoverNotes.push(R.noteText(n, t));
      if (r.binary) r.drawing.meta.dxfBinary = true;
      return { drawing: r.drawing, format: r.format, bytes: data };
    }
    if (job?.signal.aborted) throw stoppedErr();
    if (/^lbrn2?$/.test(ext)) return (await import('./lbrn-open.js')).readLaserFile(file);   // MW.1341: a laser project file (lbrn-read.js)
    const onProgress = job ? (done, total) => { job.stage(t('app.open.stage.drawing')); job.progress(total > 0 ? done / total : null); job.count(t('app.open.count', { n: num(done) })); } : undefined;
    if (job) { job.stage(t('app.open.stage.drawing')); job.progress(null); }
    if (ext === 'dxf') {
      // 0.10 PERF.20: a big file is read in parts, never as one string; 0.11 PERF.30: in a worker (dxf-read-async.js), same drawing
      const dx = await readDxfAsync(data, job ? { signal: job.signal, onProgress } : undefined);   // $DWGCODEPAGE / UTF-8 (0.7 D7.16); binary DXF (ORS.18)
      drawing = dx.drawing;
      if (dx.binary) drawing.meta.dxfBinary = true;   // ORS.18: Save keeps a binary DXF binary
      if (dx.cbor) drawing.meta.dxfCbor = true;   // FX.391: Save keeps a CBOR drawing CBOR
      format = 'DXF' + (VERSIONS[drawing.meta.version] ? ' ' + VERSIONS[drawing.meta.version] : '') + (drawing.meta.version ? ' (' + drawing.meta.version + ')' : '');
    } else {
      const tag = new TextDecoder().decode(data.subarray(0, 6));
      drawing = await dwgInWorker(data, tag, file.name, job, onProgress);   // 0.11 PERF.30: read and imported in the worker (dxf-read-async.js), same drawing
      if (!drawing) {   // a small file, or no worker: the reader's worker, then the import here in slices (0.11 PERF.9)
        if (job) job.canStop(false);   // the page's own DWG reader and importer run to the end: a moving stripe
        const model = await dwgModel(data, false, file.name, job);
        drawing = await importDwgAsync(model, { versionTag: tag });
      }
      format = 'DWG' + (VERSIONS[tag] ? ' ' + VERSIONS[tag] : '') + ' (' + tag + ')';
    }
    return { drawing, format, bytes: data };
  }

  /** 0.11 PERF.30: a DWG read and imported in the drawing worker (the page never holds the reader's model) → the drawing, or null to read it
   *  the other way (a small file, no worker, a worker that stopped). R12 and older are refused here as in dwgModel. */
  async function dwgInWorker(data, tag, label, job = null, onProgress = undefined) {
    const old = preR13(tag);
    if (old) throw Object.assign(new Error(t('app.open.pre_r13', { release: old, version: tag.replace(/\0+$/, '') })), { expected: true });
    if (!job) busy('Reading ' + label + '…');
    await frame();
    try { return (await readDwgDrawingAsync(data, { versionTag: tag, ...(job ? { signal: job.signal, onProgress } : {}) }))?.drawing || null; }
    catch (err) {
      if (err?.workerDied) { console.warn(err); return null; }
      if (err?.unreadable) { console.warn(err); throw new Error(t('app.open.unreadable', { version: tag || t('app.open.unknown_version') })); }
      throw err;
    }
  }

  /** The drawing model of a DWG (cc-dwg's readDwg), or of a DXF for the library's block adapter (dxf-model.js). */
  async function dwgModel(data, dxf = false, label = t('app.the_drawing'), job = null) {
    if (!job) busy('Reading ' + label + '…');
    await frame();
    if (dxf) {
      const { readDxfModel } = await import('./dxf-model.js');
      return readDxfModel(dxfTextOf(data).text);   // ORS.18: binary DXF too
    }
    const tag = new TextDecoder().decode(data.subarray(0, 6));
    const old = preR13(tag);   // 0.6 DF.11: R12 and earlier are not read: say so plainly
    if (old) throw Object.assign(new Error(t('app.open.pre_r13', { release: old, version: tag.replace(/\0+$/, '') })), { expected: true });
    if (!readDwg) readDwg = (await import('./dwg/read-async.js')).readDwgAsync;
    let model;
    try { model = await readDwg(data); } catch (err) { console.warn(err); model = null; }   // off the page's thread: big files no longer freeze it
    if (!model || !model.blocks?.length) throw new Error(t('app.open.unreadable', { version: tag || t('app.open.unknown_version') }));
    return model;
  }

  /** INSERT, File: pick a DWG/DXF and read it (without opening it). → { drawing, fileName } | null */
  function pickPictures(multiple) {
    return new Promise((done) => {
      const inp = el('input', { type: 'file', accept: '.png,.jpg,.jpeg,.bmp,.gif,.tif,.tiff,.psd,.psb,.jp2,.j2k,.jpx,.j2w,.jpw,.wld,.prj,image/jp2,image/png,image/jpeg,image/bmp,image/gif,image/tiff', multiple, className: 'visually-hidden', tabIndex: -1, 'aria-hidden': 'true', 'aria-label': t('app.pictures.pick') });
      let settled = false;
      const finish = (v) => { if (settled) return; settled = true; inp.remove(); done(v); };
      inp.addEventListener('cancel', () => finish([]));
      inp.addEventListener('change', async () => {
        const out = [];
        for (const f of inp.files) {
          // MW.1432: a TIFF too large to hold twice is kept as its file and read by pieces; only its tables are read now
          if (f.size > MAX_WHOLE_BYTES && /\.tiff?$/i.test(f.name)) {
            let info = null;
            try { info = (await openTiff(blobSource(f))).pages[0]; } catch { /* said when it is attached */ }
            out.push({ name: f.name, file: f, info, bytes: new Uint8Array(0) });
          } else out.push({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) });
        }
        finish(out);
      });
      root.append(inp);
      inp.click();
    });
  }
  /** FX.613: a folder of pictures the person chooses (every browser: a folder picker) → { list, read } as pictures.js loadPicturesFrom reads a folder, or null. */
  function pickPictureFolder() {
    return new Promise((done) => {
      const inp = el('input', { type: 'file', multiple: true, className: 'visually-hidden', tabIndex: -1, 'aria-hidden': 'true', 'aria-label': t('pic.open.folder') });
      inp.webkitdirectory = true;
      let settled = false;
      const finish = (v) => { if (settled) return; settled = true; inp.remove(); done(v); };
      inp.addEventListener('cancel', () => finish(null));
      inp.addEventListener('change', () => {
        const files = [...inp.files].map((f) => ({ path: (f.webkitRelativePath || f.name).split('/').slice(1).join('/') || f.name, read: async () => new Uint8Array(await f.arrayBuffer()) }));
        finish(files.length ? folderFromFiles(files) : null);
      });
      root.append(inp);
      inp.click();
    });
  }
  const IMPORT_UNIT_NAMES = { mm: 'millimeters', cm: 'centimeters', m: 'meters', in: 'inches', ft: 'feet', usft: 'ussurveyfeet' };
  async function importUnitsOf(got, f, ext) {
    const IU = window.ccImportUnits, said = got.drawing.meta?.units || '';
    if (said) { const id = Object.keys(IMPORT_UNIT_NAMES).find((k) => IMPORT_UNIT_NAMES[k] === said); print(id && IU ? (await IU.resolve({ file: f, stated: id })).text : t('app.insertf.units_stated', { file: f.name, units: unitWord(said) })); return got; }
    if (!doc.meta?.units) { print(t('app.insertf.units_neither', { file: f.name })); return got; }
    if (!IU) return got;
    const a = await IU.resolve({ file: f, format: ext.toUpperCase(), stated: null, choices: Object.keys(IMPORT_UNIT_NAMES), say: print });
    if (!a) return null;
    got.drawing.meta = { ...(got.drawing.meta || {}), units: IMPORT_UNIT_NAMES[a.unit] };
    return got;
  }
  /** One picked file read without opening it → { drawing, fileName, handle?, file? } | null. A refusal is said here, naming the file. */
  async function readPicked(f, handle = null, several = false, link = null) {   // link: a pick for a linked drawing, which takes .ifc too (MW.1364)   // MW.584: a file picked with a handle can be looked at again (the link's change note)
    const ext = (f.name.match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase();
    if (link && ext === 'ifc') {
      let plan = null;
      try { plan = await readIfcPlan(f, link.ifc || null); }
      catch (err) { print(logged(t('app.insertf.read_failed', { file: f.name, why: err.message }))); }
      return plan ? { drawing: plan.drawing, fileName: f.name, ...(handle ? { handle, file: f } : {}) } : null;
    }
    if (ext !== 'dwg' && ext !== 'dxf' && ext !== 'cbor' && !/^lbrn2?$/.test(ext)) { print(t('app.insertf.not_dwg', { file: f.name })); return null; }
    busy('Reading ' + f.name + '…');
    await frame();
    let got = null;
    try { const { drawing } = await readDrawing(f, ext); got = { drawing, fileName: f.name }; for (const p of drawing.lbrn ? drawing.pictures : []) picturesOf(doc).set(p.key, p); if (drawing.lbrn) import('./lbrn-open.js').then((m) => m.opened(f.name, drawing.lbrn, { print })).catch((err) => console.warn('lbrn:', err)); }   // MW.1341
    catch (err) { print(logged(t('app.insertf.read_failed', { file: f.name, why: err.message }))); }
    finally { busy(null); }
    // MW.784: the DXF reader takes a file with no sections as an empty drawing; among several picks it is named, not linked empty
    if (got && several && ext === 'dxf' && !got.drawing.entities?.length && !(await f.text()).includes('SECTION')) { print(t('xref.multi.nodxf', { file: f.name })); return null; }
    // 0.10 BK.8 (units on import; INSERT › File and XATTACH both come through here): a file that states its units says so; one that
    // states none is asked about before anything is placed (the shell's one dialog, remembered per file). It was placed number for
    // number, unasked. A drawing that itself has no units cannot convert: that is said, not asked.
    if (got) { got = await importUnitsOf(got, f, ext); if (!got && several) print(t('xref.multi.nounits', { file: f.name })); }
    if (got && handle) { got.handle = handle; got.file = f; }
    return got;
  }
  /** The browser's picker for drawings → [{ file, handle? }] ([] when cancelled). */
  function chooseDrawings(multiple, ifc = false, link = false) {
    // s-3363: in Studio a linked file is picked in Studio's own dialog, so its path is known and may be read again
    const desk = link && ctx.fileHost?.desktop;
    if (desk && typeof desk.openDialog === 'function') return ctx.host.xrefMemory.choose(multiple);
    return new Promise((done) => {
      if (typeof window.showOpenFilePicker === 'function') {
        window.showOpenFilePicker({ multiple, types: [{ description: t('files.type.drawings'), accept: { 'application/octet-stream': ['.dwg', '.dxf', '.cbor', '.lbrn', '.lbrn2', ...(ifc ? ['.ifc'] : [])] } }] })
          .then(async (hs) => done(await Promise.all(hs.map(async (h) => ({ file: await h.getFile(), handle: h })))), () => done([]));
        return;
      }
      const inp = el('input', { type: 'file', multiple, accept: '.dwg,.dxf,.cbor,.svg,.svgz,.lbrn,.lbrn2' + (ifc ? ',.ifc' : ''), className: 'visually-hidden', tabIndex: -1, 'aria-hidden': 'true' });
      let settled = false;
      const finish = (v) => { if (settled) return; settled = true; inp.remove(); done(v); };
      inp.addEventListener('cancel', () => finish([]));
      inp.addEventListener('change', () => finish([...inp.files].map((file) => ({ file }))));
      root.append(inp);
      inp.click();
    });
  }
  async function pickDrawing(link = null) {   // link = { ifc: kept choices | null } when the pick is for a linked drawing
    const [c] = await chooseDrawings(false, !!link, !!link);
    if (c && link) await ctx.host.xrefMemory?.remember({ name: c.file.name, handle: c.handle || null, path: c.path || null });
    return c ? readPicked(c.file, c.handle, false, link) : null;
  }
  /** XATTACH: several drawings at once → { files: those that could be read, picked: how many were chosen }. */
  async function pickDrawings() {
    const chosen = await chooseDrawings(true, true, true), files = [];   // XATTACH: drawings and IFC models
    for (const c of chosen) {
      await ctx.host.xrefMemory?.remember({ name: c.file.name, handle: c.handle || null, path: c.path || null });
      // one file that cannot be read, or whose units question is dismissed, is named and does not stop the others
      try { const got = await readPicked(c.file, c.handle, chosen.length > 1, {}); if (got) files.push(got); }
      catch (err) { print(logged(t('app.insertf.read_failed', { file: c.file.name, why: err.message }))); }
    }
    return { files, picked: chosen.length };
  }

  /** readDrawing puts up the "Reading …" screen and the open and pick paths here take it down themselves. Everyone outside this file gets
   *  this one, which takes it down too (the Linked drawings panel's Reload left it up for good). */
  async function readDrawingOnly(file, ext, ifc = null) {
    if (ext === 'ifc') {   // MW.1364: an IFC link: one level as plan linework
      const got = await readIfcPlan(file, ifc);
      if (!got) throw new Error(t('ifclink.cancelled'));
      return got;
    }
    try { return await readDrawing(file, ext); } finally { busy(null); }
  }
  /** MW.1364: the reader, its dialogs and its worker load here, the first time an .ifc is linked. ifc = kept choices, or null to ask. */
  async function readIfcPlan(file, ifc) {
    busy(null);
    const { readIfcLink } = await import('./ifc-link-ui.js');
    return readIfcLink(file, ifc, { el, t, root, print, units: doc.meta?.units });
  }
  // MW.1465: the kinds a drive's file list lets you open: what Open takes, less a sheet set (it needs its folder) and other programs' project files
  const NOT_FROM_A_DRIVE = ['.ccsheets', '.pln', '.pla', '.tpl', '.bpn'];
  host.outside = installOutside({ root, doc, print, ask, focusCommandLine, renderInfo, settings: document.querySelector('[data-app-settings]'),
    openFile: (f) => openLocal(f), openExtensions: () => openTypes().flatMap((d) => d.extensions).filter((e) => !NOT_FROM_A_DRIVE.includes(e)) });
  return { openDropped, oneAtATime, openPicked, openHostFile, openLocal, openLocalNow, readDrawing: readDrawingOnly, dwgModel, pickPictures, pickPictureFolder, pickDrawing, pickDrawings, importUnitsOf };
}
