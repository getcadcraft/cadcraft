/* SPDX-License-Identifier: Apache-2.0 */
/**
 * plot-ui.js: cadcraft.js's 23 bindings for this topic, moved out of init() unchanged (0.10 PERF.71, code-mains-10; no behaviour change).
 * mountPlot(ctx) is called once by init(); ctx carries what the closure shared with this code: values by name, and
 * accessors for the variables init() assigns (read and written as ctx.<name>, exactly as the closure's own variable was).
 */
import { PAPERS, paperByKey, scaleList, makePaper } from './sheets.js';
import { el, fmt } from './ui-util.js';
import { PEN_WIDTHS, layoutSheet, frameOfSetup, extentsOf, modelSheet, pdfPending, readPdfUnderlays, displayList, displayListSteps, drawPreview, drawPreviewSteps, toPdf, toPdfPages, toPngBlob, toPictureBlob, toSvg, readyPlotPictures, matchPaper } from './plot.js';
import { runSliced } from './slices.js';   // the preview in slices
import { tilePlan, tileSheets, tileMarks, MAX_PAGES, TILE_MARGIN } from './plot-tiles.js';   // MW.61: full size over several pages
import { PICTURE_KINDS, pictureDpi, jpegQuality } from './plot-pictures.js';   // MW.192
import { MAX_WINDOWS, cleanWindows, framesOnLayer, framesOfBlock, frameSources, orderWindows, windowSheets } from './plot-windows.js';   // MW.202: a page for each of several windows
import { toHtmlPage, drawingScale } from './htmlpage.js';   // MW.49: the drawing as one web page
import { fieldsAuto } from './fields-ui.js';
import { t } from './i18n.js';
import { findTable, styleNameFor, defaultStyleName, BUILTIN as PLOT_BUILTIN, builtinTable, tableNames, tablesWith } from './plotstyle.js';
import { DRAWING_FONT } from './view.js';
import { pdfNotes } from './plotreport.js';   // ORS3.3 / ORS2.12
import { addPlotMarks, areaWithNotes } from './reviewnotes-cmd.js';   // MW.1338
import { mountPlotSetups } from './pagesetup-ui.js';   // ORS3.1: page setups in this dialog
import { toDwf, dwfFontNames, DWF_DEFAULTS, VECTOR_DPI, RASTER_DPI } from './dwf.js';   // DWF6 ePlot (PR getcadcraft/cadcraft#13)

export function mountPlot(ctx) {
  const { ui, doc, host, engine, print, focusCommandLine, downloadBlob } = ctx;

  // ---- plot dialog ----
  const plotUi = {
    form: ui.plot.querySelector('[data-plot-form]'), what: ui.plot.querySelector('[data-plot-what]'), model: ui.plot.querySelector('[data-plot-model]'),
    area: ui.plot.querySelector('[data-plot-area]'), pick: ui.plot.querySelector('[data-plot-pick]'), paper: ui.plot.querySelector('[data-plot-paper]'),
    orient: ui.plot.querySelector('[data-plot-orient]'), scale: ui.plot.querySelector('[data-plot-scale]'), style: ui.plot.querySelector('[data-plot-style]'),
    pen: ui.plot.querySelector('[data-plot-pen]'), dpi: ui.plot.querySelector('[data-plot-dpi]'), info: ui.plot.querySelector('[data-plot-info]'), canvas: ui.plot.querySelector('[data-plot-canvas]'),
    status: ui.plot.querySelector('[data-plot-status]'), save: ui.plot.querySelector('[data-plot-save]'), open: ui.plot.querySelector('[data-plot-open]'),
    close: ui.plot.querySelector('[data-plot-close]'),
    picBox: ui.plot.querySelector('[data-plot-picbox]'), picKind: ui.plot.querySelector('[data-plot-pickind]'), picDpi: ui.plot.querySelector('[data-plot-picdpi]'), quality: ui.plot.querySelector('[data-plot-quality]'),
    png: ui.plot.querySelector('[data-plot-png]'), svg: ui.plot.querySelector('[data-plot-svg]'), dwf: ui.plot.querySelector('[data-plot-dwf]'), html: ui.plot.querySelector('[data-plot-html]'), print: ui.plot.querySelector('[data-plot-print]'),
    printBox: ui.plot.querySelector('[data-plot-printbox]'), printer: ui.plot.querySelector('[data-plot-printer]'),
    printPaper: ui.plot.querySelector('[data-plot-printpaper]'), copies: ui.plot.querySelector('[data-plot-copies]'),
    tileBox: ui.plot.querySelector('[data-plot-tilebox]'), tile: ui.plot.querySelector('[data-plot-tile]'), overlap: ui.plot.querySelector('[data-plot-overlap]'), skipEmpty: ui.plot.querySelector('[data-plot-skipempty]'),
    geoBox: ui.plot.querySelector('[data-plot-geobox]'), geo: ui.plot.querySelector('[data-plot-geo]'),   // MW.793
    blockProps: ui.plot.querySelector('[data-plot-blockprops]'),   // MW.834
    notes: ui.plot.querySelector('[data-plot-notes]'),   // MW.1338: off unless ticked
    winBox: ui.plot.querySelector('[data-plot-windows]'), winPick: ui.plot.querySelector('[data-plot-winpick]'), winClear: ui.plot.querySelector('[data-plot-winclear]'),
    winLayer: ui.plot.querySelector('[data-plot-winlayer]'), winBlock: ui.plot.querySelector('[data-plot-winblock]'), winList: ui.plot.querySelector('[data-plot-winlist]'), winCount: ui.plot.querySelector('[data-plot-wincount]'),
  };
  plotUi.paper.append(...PAPERS.map((p) => el('option', { value: p.key }, p.label)));
  // on a sheet: the whole sheet (layout), its extents, the display or a window, at a paper scale (1:1 = the sheet's own size)
  const layoutOpt = el('option', { value: 'layout' }, t('plot.area.layout'));
  const SHEET_SCALES = [['', t('app.fit_paper')], ['1', '1:1'], ['2', '1:2'], ['4', '1:4'], ['0.5', '2:1']];
  /** The open sheet's paper in the list: its key, or an option with its size when it is not a listed paper. */
  function showSheetPaper(lay) {
    const p = lay.paper, key = p.key && [...plotUi.paper.options].some((o) => o.value === p.key) ? p.key : '';
    plotUi.paper.querySelector('[data-plot-paper-own]')?.remove();
    if (!key) plotUi.paper.prepend(el('option', { value: '', dataset: { plotPaperOwn: '' } }, t('props.sheet.custom', { w: fmt(Math.max(p.w, p.h)), h: fmt(Math.min(p.w, p.h)), unit: p.unit })));
    plotUi.paper.value = key;
    plotUi.orient.value = p.h > p.w ? 'portrait' : 'landscape';
  }
  /** On a sheet, paper and orientation change the sheet itself (as in AutoCAD: the sheet's paper is the plot's). One undo step. */
  function repaperSheet() {
    const lay = doc.layout;
    if (!lay) return;
    const key = plotUi.paper.value, port = plotUi.orient.value === 'portrait';
    let np = null;
    if (key.startsWith('cust:')) { const p = host.plotSetups?.paperOf(key); if (p) np = { key, unit: 'mm', w: port ? p.h : p.w, h: port ? p.w : p.h }; }
    else if (key) np = makePaper(key, port);
    else { const p = lay.paper; if (port !== (p.h > p.w)) np = { ...p, w: p.h, h: p.w }; }
    if (!np) return;
    doc.change('SHEET SIZE', () => doc.setLayouts(doc.layouts.map((l) => (l === lay ? { ...l, paper: { ...np, x0: lay.paper.x0 || 0, y0: lay.paper.y0 || 0 } } : l))));
    plotUi.what.textContent = sheetWhat(doc.layout);
  }
  const sheetWhat = (lay) => t('app.plot.sheet', { name: lay.name, paper: paperByKey(lay.paper.key)?.label || host.plotSetups?.paperOf(lay.paper.key)?.name || fmt(lay.paper.w) + ' × ' + fmt(lay.paper.h) + ' ' + lay.paper.unit });
  plotUi.pen.append(...PEN_WIDTHS.map((w) => el('option', { value: String(w) }, w.toFixed(2) + ' mm')));
  const plotPrefs = (() => { try { return JSON.parse(localStorage.getItem('cadcraft.plot') || '{}'); } catch { return {}; } })();
  let plotState = null;   // { c, win, list, sheet, done }
  /** A big drawing (over 150,000 objects, those inside blocks counted): the preview is simplified. Kept per version. */
  let bigMemo = null;
  function isBig() {
    if (bigMemo?.doc === doc && bigMemo.version === doc.version) return bigMemo.big;
    let n = doc.model.size;
    for (const b of doc.blocks.values()) { n += b.entities?.length || 0; if (n > 150000) break; }
    bigMemo = { doc, version: doc.version, big: n > 150000 };
    return bigMemo.big;
  }
  /** The model's extents: the view's while it shows the model; otherwise the plot's, kept while the drawing does not change
   *  (working them out builds the whole plot: 11 s in a drawing of 800,000 objects in blocks, on every change in the dialog). */
  let extMemo = null;
  function modelExt() {
    const v = host.modelExtents?.();
    if (v && v.maxX > v.minX && v.maxY > v.minY) return v;
    if (extMemo?.doc === doc && extMemo.version === doc.version) return extMemo.b;
    const b = extentsOf(doc);
    extMemo = { doc, version: doc.version, b };
    return b;
  }

  function plotDialog(c) {
    fieldsAuto(doc, 'p');   // ORS.22: fields update before a plot when the drawing's setting says so
    return new Promise((done) => {
      plotState = { c, win: plotState?.win || null, done, winAt: 0 };
      const lay = doc.layout;
      plotUi.model.hidden = false;
      { const w = plotUi.area.querySelector('option[value="windows"]'); if (w) w.hidden = !!lay; }   // several windows (MW.202): the model only
      plotUi.what.textContent = lay ? sheetWhat(lay) : t('app.plots_model_onto_sheet');
      if (lay) {   // a sheet: the part its page setup names (the whole sheet when it has none), on its own paper
        if (!layoutOpt.parentNode) plotUi.area.prepend(layoutOpt);
        const f = frameOfSetup(doc, lay);
        plotState.win = f?.area === 'window' ? f.window : null;
        plotUi.area.value = f ? f.area : 'layout';
        plotUi.scale.replaceChildren(...SHEET_SCALES.map(([v, l]) => el('option', { value: v }, l)));
        const n = f?.n ? String(f.n) : f ? '' : '1';
        if (n && ![...plotUi.scale.options].some((o) => o.value === n)) plotUi.scale.append(el('option', { value: n }, '1:' + n));
        plotUi.scale.value = n;
      } else {
        layoutOpt.remove();
        plotUi.paper.querySelector('[data-plot-paper-own]')?.remove();
        plotUi.paper.value = plotPrefs.paper && paperByKey(plotPrefs.paper) ? plotPrefs.paper : (['inches', 'feet', 'ussurveyfeet'].includes(doc.meta.units) ? 'letter' : 'iso-a4');
        plotUi.orient.value = plotPrefs.orient || 'landscape';
        plotUi.area.value = plotState.win ? 'window' : plotPrefs.area === 'windows' && winList().length ? 'windows' : plotPrefs.area === 'display' ? 'display' : 'extents';
        fillFrameSources();   // MW.202
        plotUi.scale.replaceChildren(el('option', { value: '' }, t('app.fit_paper')), ...scaleList(doc).map((x) => el('option', { value: String(x.n) }, x.label)));
        plotUi.scale.value = plotPrefs.scale && [...plotUi.scale.options].some((o) => o.value === plotPrefs.scale) ? plotPrefs.scale : '';
      }
      plotUi.tile.checked = !!plotPrefs.tile; plotUi.overlap.value = String(Number.isFinite(+plotPrefs.overlap) && plotPrefs.overlap !== '' && plotPrefs.overlap != null ? plotPrefs.overlap : 10); plotUi.skipEmpty.checked = !!plotPrefs.skipEmpty;   // MW.61
      plotUi.picKind.value = PICTURE_KINDS[plotPrefs.picKind] ? plotPrefs.picKind : 'png';   // MW.192
      plotUi.picDpi.value = String(pictureDpi(plotPrefs.picDpi)); plotUi.quality.value = String(jpegQuality(plotPrefs.quality));
      fillPlotStyles();
      plotUi.pen.value = plotPrefs.pen || '0.25';
      if (plotUi.dpi) plotUi.dpi.value = ['0', '600', '300', '150'].includes(plotPrefs.dpi) ? plotPrefs.dpi : '0';   // pictures: their own resolution, or a cap (WL.13)
      ui.plot.querySelector('[data-plot-publish]').hidden = doc.layouts.length < 2;   // every sheet in one PDF (PUBLISH, 0.4 C36)
      plotUi.status.textContent = '';
      if (plotUi.geo) plotUi.geo.checked = !!plotPrefs.geo;   // MW.793: off until ticked, kept with the plot settings
      if (plotUi.blockProps) plotUi.blockProps.checked = !!plotPrefs.blockProps;   // MW.834: the same
      if (!lay && doc.meta.geo?.crs) host.maps?.ensure().then(() => { if (ui.plot.open) showGeo(); }, () => {});   // the coordinate library loads on first use
      host.plotSetups?.opened();   // ORS3.1: custom papers listed, the current page setup applied
      if (lay) showSheetPaper(lay);
      ui.plot.showModal();
      updatePlot();
      fillPrinters();
    });
  }
  let plotPicking = false;
  /** The dialog is done with: end the PLOT command now (the dialog's close event comes later). */
  function endPlot() {
    if (plotPicking) return;   // closed for a moment to pick a window on the model
    const st = plotState;
    if (!st?.done) return;
    plotState = { win: st.win };
    st.done();
  }
  function closePlot() {
    if (ui.plot.open) ui.plot.close();
    endPlot();
  }
  ui.plot.addEventListener('close', () => { endPlot(); if (!plotPicking) focusCommandLine(); });
  plotUi.close.addEventListener('click', closePlot);
  // every sheet in one PDF: the dialog closes (PLOT ends), then PUBLISH runs with its ink and pen
  ui.plot.querySelector('[data-plot-publish]').addEventListener('click', () => {
    savePlotPrefs(); closePlot();
    setTimeout(() => { host.publishQuick = true; engine.run('PUBLISH'); setTimeout(() => { if (engine.running === 'PUBLISH' && engine.waiting) engine.text(''); }, 0); }, 0);   // Enter = all sheets
  });
  // MW.793: the location tick: the model only, one plotted area to a page, and a drawing whose coordinate system can be used
  const geoCrs = () => (doc.meta.geo?.crs && !doc.layout ? host.maps?.crs() || null : null);
  function showGeo() { if (plotUi.geoBox) plotUi.geoBox.hidden = !geoCrs() || tileOn() || several(); }
  plotUi.geo?.addEventListener('change', () => savePlotPrefs());
  const blockProps = () => !!plotUi.blockProps?.checked;   // MW.834: every list a PDF is made from carries it
  plotUi.blockProps?.addEventListener('change', () => { savePlotPrefs(); updatePlot(); });
  for (const k of ['area', 'paper', 'orient', 'scale', 'pen', 'tile', 'overlap', 'skipEmpty']) plotUi[k].addEventListener('change', () => {
    if (k === 'paper' && plotUi.paper.value === '__new__') return;   // "New size…": pagesetup-ui.js opens the new paper's row
    if (k === 'area' && plotUi.area.value !== 'window') plotState.win = null;
    if ((k === 'paper' || k === 'orient') && doc.layout) repaperSheet();
    savePlotPrefs(); updatePlot();
  });
  // the plot style table (0.6 DC.14): chosen here, kept with the sheet (or the model) in the drawing — one undo step
  plotUi.style.addEventListener('change', () => { setPlotStyle(plotUi.style.value); savePlotPrefs(); updatePlot(); });
  ui.plot.querySelector('[data-plot-style-edit]').addEventListener('click', async () => {
    const got = await host.plotStyles(plotUi.style.value);
    if (got && got !== plotUi.style.value) setPlotStyle(got);
    fillPlotStyles(); savePlotPrefs(); updatePlot();
  });
  /** The default when a sheet or the model has no table yet: the last one chosen in this browser (older prefs: ink). */
  const defaultPlotStyle = () => defaultStyleName(doc, plotPrefs);
  function fillPlotStyles() {
    const own = styleNameFor(doc, doc.layout), cur = own || defaultPlotStyle(), found = findTable(doc, cur);
    const listed = tableNames(doc).filter((x) => !x.builtin), from = new Map(listed.filter((x) => x.support).map((x) => [x.name, x.support]));
    const names = [...PLOT_BUILTIN, ...listed.map((x) => x.name)];   // the drawing's, then the support folders' and this computer's library
    plotUi.style.replaceChildren(...names.map((n) => el('option', { value: n }, PLOT_BUILTIN.includes(n) ? t('plotstyle.builtin.' + n) : from.has(n) ? t('plotstyle.support.mark', { name: n, folder: from.get(n) }) : n)),
      ...(found ? [] : [el('option', { value: cur }, t('plotstyle.plot.missing_option', { name: cur }))]));
    plotUi.style.value = found ? found.name : cur;
  }
  function setPlotStyle(name) {
    const lay = doc.layout;
    if (styleNameFor(doc, lay) === name) return;
    const tables = tablesWith(doc, name) || doc.meta.plotStyles?.tables || [];   // a table from this computer's library goes into the drawing
    doc.change(t('plotstyle.undo.assign'), () => {
      if (lay) { doc.setLayouts(doc.layouts.map((l) => (l === lay ? { ...l, plotStyle: name } : l))); if (tables !== (doc.meta.plotStyles?.tables || [])) doc.setMeta({ plotStyles: { ...(doc.meta.plotStyles || {}), tables } }); }
      else doc.setMeta({ plotStyles: { ...(doc.meta.plotStyles || {}), tables, model: name } });
    });
  }
  plotUi.pick.addEventListener('click', () => pickPlotWindow());
  // MW.192: the picture file's kind, resolution and (JPG only) quality; the button is named by the kind
  function showPicture() {
    const kind = plotUi.picKind.value;
    for (const e of ui.plot.querySelectorAll('[data-plot-qualityrow]')) e.hidden = kind !== 'jpg';
    plotUi.png.textContent = kind === 'jpg' ? t('plot.jpg.download') : kind === 'bmp' ? t('plot.bmp.download') : kind === 'tiff' ? t('plot.tiff.download') : t('plot.png');
  }
  plotUi.picKind.addEventListener('change', () => { showPicture(); savePlotPrefs(); });
  plotUi.picDpi.addEventListener('change', () => { plotUi.picDpi.value = String(pictureDpi(plotUi.picDpi.value)); savePlotPrefs(); });
  plotUi.quality.addEventListener('change', () => { plotUi.quality.value = String(jpegQuality(plotUi.quality.value)); savePlotPrefs(); });
  function savePlotPrefs() {
    const st = findTable(doc, plotUi.style.value);
    if (!doc.layout) Object.assign(plotPrefs, { paper: plotUi.paper.value, orient: plotUi.orient.value, area: plotUi.area.value === 'window' ? 'extents' : plotUi.area.value, scale: plotUi.scale.value });
    if (plotUi.geo) plotPrefs.geo = plotUi.geo.checked;   // MW.793
    if (plotUi.blockProps) plotPrefs.blockProps = plotUi.blockProps.checked;   // MW.834
    Object.assign(plotPrefs, { pen: plotUi.pen.value, dpi: plotUi.dpi?.value || '0', tile: plotUi.tile.checked, overlap: plotUi.overlap.value, skipEmpty: plotUi.skipEmpty.checked,
      picKind: plotUi.picKind.value, picDpi: pictureDpi(plotUi.picDpi.value), quality: jpegQuality(plotUi.quality.value),
      ...(st ? { style: st.name, ink: st.name === 'colour' ? 'color' : 'mono' } : {}) });   // ink: what PUBLISH and older builds read
    try { localStorage.setItem('cadcraft.plot', JSON.stringify(plotPrefs)); } catch { /* private window: fine */ }
  }
  /** Close the dialog, pick two corners on the model through the PLOT command, then open it again. */
  async function pickPlotWindow() {
    const c = plotState.c;
    plotPicking = true;   // closing for the pick must not end the command
    ui.plot.close();
    try {
      const a = await c.point(t('app.specify_first_corner_area'));
      c.preview((cur) => [{ type: 'poly', closed: true, pts: [{ x: a.x, y: a.y }, { x: cur.x, y: a.y }, { x: cur.x, y: cur.y }, { x: a.x, y: cur.y }] }]);
      const b = await c.point(t('app.specify_opposite_corner'), { base: a });
      c.preview(null);
      if (Math.abs(b.x - a.x) > 1e-9 && Math.abs(b.y - a.y) > 1e-9) plotState.win = { minX: Math.min(a.x, b.x), minY: Math.min(a.y, b.y), maxX: Math.max(a.x, b.x), maxY: Math.max(a.y, b.y) };
    } catch { /* Esc: back to the dialog as it was */ }
    ui.plot.showModal();
    setTimeout(() => { plotPicking = false; }, 0);
    plotUi.area.value = plotState.win ? 'window' : plotUi.area.value === 'window' ? 'extents' : plotUi.area.value;
    updatePlot();
  }

  // MW.202: several windows of model space, a page for each. The list is kept with the drawing (doc.meta.plotWindows, one undo step).
  const several = () => !doc.layout && plotUi.area.value === 'windows';
  const winList = () => cleanWindows(doc.meta.plotWindows);
  function setWindows(list) {
    if (JSON.stringify(list) === JSON.stringify(winList())) return;
    doc.change(t('plot.windows.undo'), () => doc.setMeta({ plotWindows: cleanWindows(list) }));
  }
  const dim = (v) => fmt(Math.round(v * 1000) / 1000);
  const sizeOf = (w) => dim(w.maxX - w.minX) + ' × ' + dim(w.maxY - w.minY);
  const winSay = (text) => { plotUi.status.textContent = text; print(text); };
  function fillFrameSources() {
    const src = frameSources(doc);
    const fill = (sel, head, names) => { sel.replaceChildren(el('option', { value: '' }, head), ...names.map((n) => el('option', { value: n }, n))); sel.value = ''; sel.disabled = !names.length; };
    fill(plotUi.winLayer, t('plot.windows.layer'), src.layers);
    fill(plotUi.winBlock, t('plot.windows.block'), src.blocks);
  }
  /** The frames found replace the list; none found, or more than the limit, leaves it as it was. */
  function takeFrames(found, none, left) {
    if (found.length > MAX_WINDOWS) winSay(t('plot.windows.toomany', { n: found.length, max: MAX_WINDOWS }));
    else if (!found.length) winSay([none, left].filter(Boolean).join(' '));
    else {
      plotState.winAt = 0;
      setWindows(orderWindows(found, 'rows'));
      plotUi.status.textContent = '';
      if (left) winSay(left);
    }
    updatePlot();
  }
  plotUi.winLayer.addEventListener('change', () => {
    const layer = plotUi.winLayer.value;
    plotUi.winLayer.value = '';
    if (!layer) return;
    const r = framesOnLayer(doc, layer);
    takeFrames(r.windows, t('plot.windows.none_layer', { layer }), r.turned || r.other ? t('plot.windows.left', { layer, turned: r.turned, other: r.other }) : '');
  });
  plotUi.winBlock.addEventListener('change', () => {
    const name = plotUi.winBlock.value;
    plotUi.winBlock.value = '';
    if (!name) return;
    const r = framesOfBlock(doc, name);
    takeFrames(r.windows, t('plot.windows.none_block', { name }), r.empty ? t('plot.windows.empty', { name, n: r.empty }) : '');
  });
  plotUi.winClear.addEventListener('click', () => { plotState.winAt = 0; setWindows([]); plotUi.status.textContent = ''; updatePlot(); });
  plotUi.winPick.addEventListener('click', () => pickWindows());
  /** Close the dialog, take two corners for each window until Enter (each drawn with its number), then open it again. */
  async function pickWindows() {
    const c = plotState.c, picked = winList();
    const box = (a, b) => ({ type: 'poly', closed: true, pts: [{ x: a.x, y: a.y, b: 0 }, { x: b.x, y: a.y, b: 0 }, { x: b.x, y: b.y, b: 0 }, { x: a.x, y: b.y, b: 0 }] });
    const drawn = () => picked.flatMap((w, i) => [box({ x: w.minX, y: w.minY }, { x: w.maxX, y: w.maxY }),
      { type: 'text', x: (w.minX + w.maxX) / 2, y: (w.minY + w.maxY) / 2, h: Math.min(w.maxX - w.minX, w.maxY - w.minY) / 5, rot: 0, s: String(i + 1), ha: 'center', va: 'middle', wf: 1 }]);
    plotPicking = true;   // closing for the pick must not end the command
    ui.plot.close();
    let note = '';
    try {
      for (;;) {
        if (picked.length >= MAX_WINDOWS) { note = t('plot.windows.full', { max: MAX_WINDOWS }); break; }
        c.preview(() => drawn());
        const a = await c.point(t('plot.windows.first', { n: picked.length + 1 }), { none: true });
        if (!a) break;
        c.preview((cur) => [...drawn(), box(a, cur)]);
        const b = await c.point(t('plot.windows.second', { n: picked.length + 1 }), { base: a });
        if (Math.abs(b.x - a.x) > 1e-9 && Math.abs(b.y - a.y) > 1e-9) picked.push({ minX: Math.min(a.x, b.x), minY: Math.min(a.y, b.y), maxX: Math.max(a.x, b.x), maxY: Math.max(a.y, b.y) });
      }
    } catch { /* Esc: the windows already picked stay */ }
    c.preview(null);
    setWindows(picked);
    ui.plot.showModal();
    setTimeout(() => { plotPicking = false; }, 0);
    plotUi.area.value = 'windows';
    plotUi.status.textContent = note;
    if (note) print(note);
    savePlotPrefs(); updatePlot();
  }
  /** The list with number, size, Up, Down, Remove, and the page count. A click on a row shows its page in the preview. */
  function showWindowList(list) {
    const act = (key, icon, label, off, i) => el('button', { type: 'button', class: 'cc-x', 'data-win-act': key, title: label, 'aria-label': label + ' ' + (i + 1), ...(off ? { disabled: '' } : {}) }, el('i', { class: 'bi bi-' + icon, 'aria-hidden': 'true' }));
    plotUi.winList.replaceChildren(...list.map((w, i) => el('li', { 'data-win': String(i), ...(i === plotState.winAt ? { 'aria-current': 'true' } : {}) },
      el('button', { type: 'button', class: 'cc-plot-winrow', 'data-win-act': 'show' }, el('b', {}, String(i + 1)), ' ' + sizeOf(w)),
      act('up', 'arrow-up', t('plot.windows.up'), i === 0, i), act('down', 'arrow-down', t('plot.windows.down'), i === list.length - 1, i), act('remove', 'x-lg', t('plot.windows.remove'), false, i))));
    plotUi.winCount.textContent = t('plot.windows.count', { n: list.length });
    plotUi.winClear.disabled = !list.length;
  }
  plotUi.winList.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-win-act]');
    if (!b) return;
    const i = +b.closest('[data-win]').dataset.win, list = winList(), key = b.dataset.winAct;
    let j = i;
    if (key === 'up' || key === 'down') { j = i + (key === 'up' ? -1 : 1); if (j < 0 || j >= list.length) return; [list[i], list[j]] = [list[j], list[i]]; }
    else if (key === 'remove') { list.splice(i, 1); j = Math.min(i, list.length - 1); }
    plotState.winAt = Math.max(0, j);
    setWindows(list);
    updatePlot();
    const row = plotUi.winList.querySelector(`[data-win="${plotState.winAt}"]`);
    (row?.querySelector(`[data-win-act="${key}"]:not([disabled])`) || row?.querySelector('[data-win-act]'))?.focus();
  });
  const windowOpts = () => ({ paper: plotUi.paper.value, portrait: plotUi.orient.value === 'portrait', n: plotUi.scale.value ? +plotUi.scale.value : null, ...(host.plotSetups?.extras() || {}) });
  const noteMarks = (sheet) => (plotUi.notes?.checked ? addPlotMarks(doc, sheet, { hideDone: host.reviewNotes?.hideDone() }) : sheet);   // MW.1338
  plotUi.notes?.addEventListener('change', () => updatePlot());
  const windowList = (sheet, style) => displayList(doc, noteMarks(sheet), { style, shareBlocks: true, shadings: true, blockProps: blockProps() });   // the call a single window makes

  // MW.61: Tile over pages: shown with a chosen scale on the model (not Fit, not a layout)
  const tileAllowed = () => !doc.layout && !!plotUi.scale.value;
  const tileOn = () => tileAllowed() && !several() && plotUi.tile.checked;
  const overlapMm = () => { const v = +plotUi.overlap.value; return Number.isFinite(v) && v >= 0 ? Math.min(v, 100) : 10; };
  const tileWords = () => ({ page: (label, k, n) => t('plot.tile.page', { label, k, n }), ruler: t('plot.tile.ruler') });
  const paperLabel = () => { const k = plotUi.paper.value; return (paperByKey(k)?.label || k).replace(/\s*\(.*\)\s*$/, ''); };
  function tilePlanNow(area, style) {
    const ex = host.plotSetups?.extras() || {};
    return tilePlan(doc, { area, paper: ex.paper || plotUi.paper.value, portrait: plotUi.orient.value === 'portrait', n: +plotUi.scale.value, margins: ex.margins || { left: TILE_MARGIN, bottom: TILE_MARGIN, right: TILE_MARGIN, top: TILE_MARGIN }, overlap: overlapMm(), skipEmpty: plotUi.skipEmpty.checked },
      { style: style || builtinTable('colour') });
  }
  /** The tiled plot's pages as display lists (marks on top). */
  function tileListsNow() {
    const plan = plotState.tile, style = findTable(doc, plotUi.style.value) || builtinTable('colour'), words = tileWords();
    const sheets = tileSheets(doc, plan);
    const lists = sheets.map((sh, i) => { const l = displayList(doc, noteMarks(sh), { style, shadings: true, blockProps: blockProps() }); l.views.push(tileMarks(sh.page, plan.grid, { index: i, words })); return l; });
    return { lists, names: sheets.map((x) => x.name), plan };
  }
  /** The preview of a tiled plot: the whole area at its scale with the page grid, the overlaps shaded and each page's label. */
  function drawTilePreview(ctx, cv, plan, dpr, list) {
    const pad = 12 * dpr, g = plan.grid, k = Math.min((cv.width - 2 * pad) / list.w, (cv.height - 2 * pad) / list.h);
    const ox = (cv.width - list.w * k) / 2, oy = (cv.height - list.h * k) / 2;
    ctx.fillStyle = '#fff'; ctx.fillRect(ox, oy, list.w * k, list.h * k);
    drawPreview(ctx, list, { pxPerMm: k, pen: +plotUi.pen.value, font: DRAWING_FONT, ox, oy, onReady: () => { if (plotState?.list === list) updatePlot(); } });
    const X = (x) => ox + x * k, Y = (y) => oy + (list.h - y) * k;
    ctx.save();
    ctx.lineWidth = Math.max(1, dpr); ctx.font = Math.round(Math.max(10, Math.min(22, g.paper.pw * k / 6)) * dpr / dpr) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const pg of g.pages) {
      const b = pg.box, kept = g.kept.includes(pg);
      ctx.strokeStyle = kept ? 'rgba(220,90,0,.9)' : 'rgba(120,120,120,.6)'; ctx.setLineDash([6 * dpr, 4 * dpr]);
      ctx.strokeRect(X(b.x0), Y(b.y1), (b.x1 - b.x0) * k, (b.y1 - b.y0) * k);
      if (!kept || pg.empty) {   // an empty page: hatched
        ctx.save(); ctx.beginPath(); ctx.rect(X(b.x0), Y(b.y1), (b.x1 - b.x0) * k, (b.y1 - b.y0) * k); ctx.clip(); ctx.setLineDash([]); ctx.strokeStyle = 'rgba(120,120,120,.45)';
        const w = (b.x1 - b.x0) * k, h = (b.y1 - b.y0) * k;
        for (let d = -h; d < w; d += 10 * dpr) { ctx.beginPath(); ctx.moveTo(X(b.x0) + d, Y(b.y0)); ctx.lineTo(X(b.x0) + d + h, Y(b.y1)); ctx.stroke(); }
        ctx.restore();
      }
      ctx.setLineDash([]); ctx.fillStyle = 'rgba(200,70,0,.9)';
      ctx.fillText(pg.label, X((b.x0 + b.x1) / 2), Y((b.y0 + b.y1) / 2));
    }
    ctx.restore();
    ctx.strokeStyle = '#555'; ctx.lineWidth = 1; ctx.strokeRect(ox + 0.5, oy + 0.5, list.w * k - 1, list.h * k - 1);
  }

  function currentSheet() {   // MW.1338: with the review note marks when they are ticked
    const r = plainSheet();
    return r.sheet && plotUi.notes?.checked ? { ...r, sheet: noteMarks(r.sheet) } : r;
  }
  function plainSheet() {
    const lay = doc.layout;
    if (lay) {
      const a = plotUi.area.value;
      if (a === 'layout') return { sheet: layoutSheet(doc, lay, null), info: '' };
      const win = a === 'window' ? plotState?.win : a === 'display' ? host.viewExtents(true) : null;
      if (a !== 'extents' && !win) return { sheet: null, info: t('app.pick_window_plot') };
      const ex = host.plotSetups?.extras() || {};
      const sheet = layoutSheet(doc, lay, { area: a === 'extents' ? 'extents' : 'window', window: win, n: plotUi.scale.value ? +plotUi.scale.value : null, margins: ex.margins, offset: ex.offset });
      if (!sheet.framed) return { sheet: null, info: t('app.there_nothing_plot_yet') };
      return { sheet, info: t(sheet.scale.fits ? 'plot.sheet.part' : 'plot.sheet.part.toobig', { scale: sheet.scale.label }) };
    }
    let area = plotUi.area.value === 'window' ? plotState?.win : plotUi.area.value === 'display' ? host.viewExtents() : modelExt();
    if (plotUi.notes?.checked && plotUi.area.value !== 'window' && plotUi.area.value !== 'display') area = areaWithNotes(doc, area, { hideDone: host.reviewNotes?.hideDone() });   // MW.1338
    if (!area) return { sheet: null, info: plotUi.area.value === 'window' ? t('app.pick_window_plot') : t('app.there_nothing_plot_yet') };
    const sheet = modelSheet(doc, { area, paper: plotUi.paper.value, portrait: plotUi.orient.value === 'portrait', n: plotUi.scale.value ? +plotUi.scale.value : null, ...(host.plotSetups?.extras() || {}) });   // ORS3.1: a person's own paper, its margins, the offset
    const mm = (v) => fmt(Math.round(v * 10) / 10);
    const info = t(sheet.scale.fits ? 'app.plot.area' : 'app.plot.area.toobig', { scale: sheet.scale.label, w: mm((area.maxX - area.minX) * sheet.scale.s), h: mm((area.maxY - area.minY) * sheet.scale.s) });
    // the area comes out tiny on the paper: usually the drawing's Units are not what it was drawn in (36 × 24 drawn in inches, Units
    // still millimeters or unitless, plots 36 × 24 mm). Say so, with the way out.
    const aMm = (area.maxX - area.minX) * sheet.scale.s, bMm = (area.maxY - area.minY) * sheet.scale.s;
    if (sheet.scale.fits && aMm < sheet.w * 0.1 && bMm < sheet.h * 0.1) {
      const u = ['millimeters', 'centimeters', 'meters', 'inches', 'feet', 'ussurveyfeet'].includes(doc.meta.units) ? t('props.units.' + doc.meta.units) : t('props.units.none');
      return { sheet, info: info + ' ' + t('app.plot.area.tiny', { units: u }) };
    }
    return { sheet, info };
  }

  function updatePlot() {
    previewJob?.abort();   // a preview still being made for the old settings
    if (doc.layout) { showSheetPaper(doc.layout); plotUi.what.textContent = sheetWhat(doc.layout); }   // a chosen page setup may have changed the sheet's paper
    plotUi.pick.hidden = plotUi.area.value !== 'window';
    plotUi.scale.disabled = !!doc.layout && plotUi.area.value === 'layout';   // the whole sheet: always 1:1
    plotUi.tileBox.hidden = !tileAllowed();   // MW.61: Fit to paper or a layout: no tick
    const tiling = tileOn(), many = several();
    for (const i of [plotUi.tile, plotUi.overlap, plotUi.skipEmpty]) i.disabled = many;   // MW.202: not tiles and several windows at once
    plotUi.tileBox.title = many ? t('plot.windows.no_tile') : '';
    plotUi.tile.title = many ? t('plot.windows.no_tile') : t('plot.tile.title');
    plotUi.winBox.hidden = !many;
    showGeo();
    plotUi.picBox.hidden = tiling || many; showPicture();   // MW.192: no picture kinds for a tiled plot
    for (const b of [plotUi.png, plotUi.svg, plotUi.html]) b.title = tiling ? t('plot.tile.no_export') : many ? t('plot.windows.pdf_only') : '';
    plotState.windows = null;
    if (tiling) return updateTiled();
    plotState.tile = null;
    if (many) return updateWindows();
    const { sheet, info } = currentSheet();
    const style = findTable(doc, plotUi.style.value);
    plotUi.info.textContent = [info, style ? '' : t('plotstyle.plot.missing', { name: plotUi.style.value })].filter(Boolean).join(' ');
    plotUi.save.disabled = plotUi.open.disabled = plotUi.png.disabled = plotUi.svg.disabled = plotUi.dwf.disabled = plotUi.html.disabled = plotUi.print.disabled = !sheet;
    const cv = plotUi.canvas, box = cv.parentElement.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(box.width * dpr); cv.height = Math.round(box.height * dpr);
    const ctx = cv.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    if (!sheet) { plotState.list = null; return; }
    if (pdfPending(doc)) { plotUi.save.disabled = plotUi.open.disabled = plotUi.png.disabled = plotUi.svg.disabled = plotUi.dwf.disabled = plotUi.html.disabled = plotUi.print.disabled = true; readPdfUnderlays(doc).then(() => updatePlot()); return; }   // 0.7 D7.24: the underlays' pages first
    // the list and its preview in slices (a full sheet: 1.5 s that held the page as the dialog opened); a newer update stops this one.
    // The plot buttons wait for the list (they plot what the preview made).
    const job = previewJob = new AbortController(), st = plotState;
    const btns = [plotUi.save, plotUi.open, plotUi.png, plotUi.svg, plotUi.dwf, plotUi.html, plotUi.print];
    for (const b of btns) b.disabled = true;
    plotState.list = null;
    // a big drawing: the preview leaves out blocks smaller than 1.5 of its pixels (rough); download, plot and print build the full list
    const rough = isBig(), kPx = Math.min((cv.width - 24 * dpr) / sheet.w, (cv.height - 24 * dpr) / sheet.h), cull = rough && kPx > 0 ? 1.5 * dpr / kPx : 0;
    if (rough) plotUi.info.textContent = [plotUi.info.textContent, t('plot.preview.rough', { mm: fmt(Math.round(cull * 10) / 10) })].filter(Boolean).join(' ');
    runSliced(displayListSteps(doc, sheet, { style: style || builtinTable('colour'), shareBlocks: !rough, shadings: true, cull, blockProps: blockProps() }), { budget: 30, signal: job.signal }).then((list) => {   // ORS2.12: repeated blocks written once in the PDF
      if (job.signal.aborted || plotState !== st) return null;
      if (rough) list.rough = true;
      plotState.list = list; plotState.sheet = sheet;
      for (const b of btns) b.disabled = false;
      const pad = 12 * dpr, k = Math.min((cv.width - 2 * pad) / list.w, (cv.height - 2 * pad) / list.h);
      const ox = (cv.width - list.w * k) / 2, oy = (cv.height - list.h * k) / 2;
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(ox + 3 * dpr, oy + 3 * dpr, list.w * k, list.h * k);
      return runSliced(drawPreviewSteps(ctx, list, { pxPerMm: k, pen: +plotUi.pen.value, font: DRAWING_FONT, ox, oy, onReady: () => { if (plotState?.list === list) updatePlot(); } }), { budget: 30, signal: job.signal })   // a picture has decoded: draw it
        .then(() => { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.strokeStyle = '#555'; ctx.lineWidth = 1; ctx.strokeRect(ox + 0.5, oy + 0.5, list.w * k - 1, list.h * k - 1); });
    }).catch((err) => { if (err?.name !== 'AbortError') throw err; });
  }
  let previewJob = null;

  /** Tile over pages: the plan from the area, the grid in the info line and the preview. */
  function updateTiled() {
    const area = plotUi.area.value === 'window' ? plotState?.win : plotUi.area.value === 'display' ? host.viewExtents() : modelExt();
    const off = (v) => { plotUi.save.disabled = plotUi.open.disabled = plotUi.png.disabled = plotUi.svg.disabled = plotUi.dwf.disabled = plotUi.html.disabled = plotUi.print.disabled = v; };
    const cv = plotUi.canvas, box = cv.parentElement.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(box.width * dpr); cv.height = Math.round(box.height * dpr);
    const ctx = cv.getContext('2d'); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
    plotState.list = null; plotState.tile = null;
    if (!area) { plotUi.info.textContent = plotUi.area.value === 'window' ? t('app.pick_window_plot') : t('app.there_nothing_plot_yet'); off(true); return; }
    if (pdfPending(doc)) { off(true); readPdfUnderlays(doc).then(() => updatePlot()); return; }
    const style = findTable(doc, plotUi.style.value);
    const plan = tilePlanNow(area, style || builtinTable('colour'));
    const g = plan.grid, mm = (v) => fmt(Math.round(v * 10) / 10);
    if (g.tooMany) { plotUi.info.textContent = t('plot.tile.toomany', { n: g.pages.length ? g.kept.length : g.count, max: MAX_PAGES }); off(true); return; }
    const skipped = g.pages.length - g.kept.length;
    plotUi.info.textContent = [t('plot.tile.info', { scale: plotUi.scale.selectedOptions[0]?.textContent || '', cols: g.cols, rows: g.rows, n: g.kept.length, paper: paperLabel(), w: mm(plan.mm.w), h: mm(plan.mm.h) }), skipped ? t('plot.tile.info.skipped', { n: skipped }) : '', style ? '' : t('plotstyle.plot.missing', { name: plotUi.style.value })].filter(Boolean).join(' ');
    off(false); plotUi.png.disabled = plotUi.svg.disabled = plotUi.dwf.disabled = plotUi.html.disabled = true; plotUi.print.disabled = !!printers;   // tiled: PDF only (browser print uses the PDF)
    plotState.tile = plan; plotState.list = plan.whole; plotState.sheet = null;
    drawTilePreview(ctx, cv, plan, dpr, plan.whole);
  }

  /** Several windows: the list, and in the preview the page of the chosen row. */
  function updateWindows() {
    const list = winList(), off = (v) => { plotUi.save.disabled = plotUi.open.disabled = plotUi.print.disabled = v; };
    plotState.winAt = Math.max(0, Math.min(plotState.winAt || 0, list.length - 1));
    showWindowList(list);
    const cv = plotUi.canvas, box = cv.parentElement.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(box.width * dpr); cv.height = Math.round(box.height * dpr);
    const ctx = cv.getContext('2d'); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
    plotState.list = null;
    plotUi.png.disabled = plotUi.svg.disabled = plotUi.dwf.disabled = plotUi.html.disabled = true;
    if (!list.length) { plotUi.info.textContent = t('plot.windows.empty_list') + ' ' + t('plot.windows.pdf_only'); off(true); return; }
    if (pdfPending(doc)) { off(true); readPdfUnderlays(doc).then(() => updatePlot()); return; }
    const style = findTable(doc, plotUi.style.value);
    const sheets = windowSheets(doc, list, windowOpts());
    const sheet = sheets[plotState.winAt], page = windowList(sheet, style || builtinTable('colour'));
    const big = sheets.flatMap((s, i) => (s.scale.fits ? [] : [i + 1]));
    plotUi.info.textContent = [t('plot.windows.info', { k: plotState.winAt + 1, n: list.length, scale: sheet.scale.label }), big.length ? t('plot.windows.info_toobig', { list: big.join(', ') }) : '',
      t('plot.windows.pdf_only'), style ? '' : t('plotstyle.plot.missing', { name: plotUi.style.value })].filter(Boolean).join(' ');
    off(false); plotUi.print.disabled = !!printers;   // PDF only, as for tiles
    plotState.windows = list; plotState.list = page; plotState.sheet = sheet;
    const pad = 12 * dpr, k = Math.min((cv.width - 2 * pad) / page.w, (cv.height - 2 * pad) / page.h);
    const ox = (cv.width - page.w * k) / 2, oy = (cv.height - page.h * k) / 2;
    ctx.fillStyle = '#fff'; ctx.fillRect(ox, oy, page.w * k, page.h * k);
    drawPreview(ctx, page, { pxPerMm: k, pen: +plotUi.pen.value, font: DRAWING_FONT, ox, oy, onReady: () => { if (plotState?.list === page) updatePlot(); } });
    ctx.strokeStyle = '#555'; ctx.lineWidth = 1; ctx.strokeRect(ox + 0.5, oy + 0.5, page.w * k - 1, page.h * k - 1);
  }

  /** The plot's file name without its extension (the drawing, and the sheet when a layout is open). */
  const plotBase = () => (doc.meta.name || 'Drawing1') + (doc.layout ? '-' + doc.layout.name : '');
  const safeName = (n) => n.replace(/[\\/:*?"<>|]+/g, '_');
  /** A big drawing's preview is simplified: before a download, plot or print, the full list (in slices, with a note). → false when there is none. */
  async function ensureFull() {
    const st = plotState, l = st?.list;
    if (!l) return false;
    if (!l.rough) return true;
    const btns = [plotUi.save, plotUi.open, plotUi.png, plotUi.svg, plotUi.dwf, plotUi.html, plotUi.print];
    for (const b of btns) b.disabled = true;
    plotUi.status.textContent = t('plot.full.making');
    try {
      const style = findTable(doc, plotUi.style.value);
      const sheet = currentSheet().sheet || st.sheet;   // made again: a sheet walks its objects only once (doc.model.values())
      const full = await runSliced(displayListSteps(doc, sheet, { style: style || builtinTable('colour'), shareBlocks: true, shadings: true, blockProps: blockProps() }), { budget: 30 });
      if (plotState !== st || st.list !== l) return false;   // the choices changed meanwhile
      st.list = full;
      return true;
    } finally { plotUi.status.textContent = ''; for (const b of btns) b.disabled = !plotState?.list; }
  }
  async function pdfBytes() {
    if (!(await ensureFull())) return null;
    const list = plotState?.list;
    if (!list) return null;
    if (plotState.tile) {   // MW.61: one PDF, a page per tile, named by its label
      plotUi.status.textContent = t('plot.tile.making', { n: plotState.tile.grid.kept.length });
      await new Promise((r) => setTimeout(r, 0));
      const tl = tileListsNow();
      const made = await toPdfPages(tl.lists, { pen: +plotUi.pen.value, maxDpi: +(plotUi.dpi?.value || 0), title: doc.meta.name || 'Drawing1', names: tl.names });
      made.tile = tl.plan;
      plotUi.status.textContent = '';
      return made;
    }
    if (plotState.windows) {   // MW.202: one PDF, a page per window, in the order of the list
      const wins = plotState.windows, style = findTable(doc, plotUi.style.value) || builtinTable('colour');
      plotUi.status.textContent = t('plot.windows.making', { n: wins.length });
      await new Promise((r) => setTimeout(r, 0));
      const sheets = windowSheets(doc, wins, windowOpts());
      const made = await toPdfPages(sheets.map((s) => windowList(s, style)), { pen: +plotUi.pen.value, maxDpi: +(plotUi.dpi?.value || 0), title: doc.meta.name || 'Drawing1', names: wins.map((w, i) => t('plot.windows.page', { n: i + 1 })) });
      made.windows = { list: wins, sheets };
      plotUi.status.textContent = '';
      return made;
    }
    plotUi.status.textContent = t('app.making_pdf');
    let geo = null, geoWanted = !!(plotUi.geo?.checked && !plotUi.geoBox.hidden && geoCrs());   // MW.793
    if (geoWanted) geo = (await import('./plot-geo.js')).sheetViewport(plotState.sheet, geoCrs());
    const made = await toPdf(list, { pen: +plotUi.pen.value, maxDpi: +(plotUi.dpi?.value || 0), title: (doc.meta.name || 'Drawing1') + (doc.layout ? ' – ' + doc.layout.name : ''), geo });
    if (geoWanted) made.location = !!geo;
    plotUi.status.textContent = '';
    return made;
  }
  async function makePdf() {
    if (!(await ensureFull())) return null;
    const list = plotState?.list;
    const made = await pdfBytes();
    if (!made) return null;
    const { bytes, report } = made;
    const name = plotBase() + '.pdf';
    if (made.windows) {
      const { list: wins, sheets } = made.windows;
      print(t('plot.windows.done', { name, n: wins.length, paper: paperLabel(), scale: plotUi.scale.value ? plotUi.scale.selectedOptions[0]?.textContent || '' : t('app.fit_paper'), bytes: bytes.length.toLocaleString('en-US') }));
      sheets.forEach((s, i) => { if (!s.scale.fits) print('  ' + t('plot.windows.toobig', { n: i + 1, size: sizeOf(wins[i]), scale: s.scale.label })); });   // plotted, cut off
    }
    else if (made.tile) print(t('plot.tile.done', { name, n: made.tile.grid.kept.length, paper: paperLabel(), scale: plotUi.scale.selectedOptions[0]?.textContent || '', bytes: bytes.length.toLocaleString('en-US') }));
    else print(t(plotState.sheet?.scale ? 'app.plot.done.scale' : 'app.plot.done', { name, bytes: bytes.length.toLocaleString('en-US'), w: fmt(list.w), h: fmt(list.h), scale: plotState.sheet?.scale?.label ?? '' }));
    if (made.location !== undefined) print('  ' + t(made.location ? 'plot.geo.done' : 'plot.geo.failed'));
    if (report.missing) print('  ' + t(report.font === 'Helvetica' ? 'app.plot.missing_chars' : 'app.plot.missing_glyphs', { n: report.missing }));   // Helvetica: no font could be embedded
    if (report.pictures) print('  ' + t('app.plot.pictures', { n: report.pictures, cap: report.shrunk ? plotUi.dpi.value : '' }));
    if (report.kept) print('  ' + t('app.plot.pictures_jpeg', { n: report.kept }));
    if (report.picturesDropped) print('  ' + t('app.plot.pictures_dropped', { n: report.picturesDropped }));   // FX.613: a picture the PDF could not take is said, not left out silently
    for (const line of pdfNotes(report)) print('  ' + line);   // ORS3.3 / ORS2.12: layers, fonts, shared blocks
    return { blob: new Blob([bytes], { type: 'application/pdf' }), name: safeName(name) };
  }
  /** Hand a Blob to the person as a file: through the host (host.js download), like every other export. The browser
   *  downloads it; Studio asks where to save with its own dialog, off the window's thread. 0.10 FX.311 (suggestion
   *  #1827): these buttons clicked an `<a download>` instead, which went down the web view's own download path, and
   *  there the Studio shell's synchronous Save dialog froze the whole window on Linux (KDE Plasma, Wayland). */
  function giveFile(blob, name) { downloadBlob(safeName(name), blob, blob.type || 'application/octet-stream'); }
  // PNG and SVG come from the same display list as the PDF (plot.js toPngBlob / toSvg), pictures included
  plotUi.png.addEventListener('click', async () => {
    if (!(await ensureFull())) return;
    const list = plotState?.list;
    if (!list) return;
    const kind = PICTURE_KINDS[plotUi.picKind.value] ? plotUi.picKind.value : 'png', name = plotBase() + '.' + PICTURE_KINDS[kind].ext;
    plotUi.picDpi.value = String(pictureDpi(plotUi.picDpi.value)); plotUi.quality.value = String(jpegQuality(plotUi.quality.value)); savePlotPrefs();
    plotUi.status.textContent = t('plot.making_png');
    plotUi.png.disabled = true;
    try {
      await new Promise((r) => setTimeout(r, 0));   // the status line is shown before the work
      const r = await toPictureBlob(list, { kind, dpi: +plotUi.picDpi.value, quality: +plotUi.quality.value, pen: +plotUi.pen.value, font: DRAWING_FONT });
      giveFile(r.blob, name);
      print(t('plot.png.done', { name, w: r.w, h: r.h, dpi: r.dpi }));
      if (r.capped) print('  ' + t('plot.png.capped', { dpi: r.dpi }));
      if (r.pictures) print('  ' + t('plot.pictures.left_out', { n: r.pictures }));
      closePlot();
    } catch (err) { print(err?.code === 'too_big' ? t('plot.picture.too_big', { size: (err.bytes / 1e9).toFixed(1) }) : t('plot.png.failed', { why: String(err?.message || err) })); }
    plotUi.png.disabled = false;
    plotUi.status.textContent = '';
  });
  plotUi.svg.addEventListener('click', async () => {
    if (!(await ensureFull())) return;
    const list = plotState?.list;
    if (!list) return;
    const r = toSvg(await readyPlotPictures(list, +(plotUi.dpi?.value || 0) || undefined), { pen: +plotUi.pen.value, title: (doc.meta.name || 'Drawing1') + (doc.layout ? ' – ' + doc.layout.name : ''), font: DRAWING_FONT });
    giveFile(new Blob([r.text], { type: 'image/svg+xml' }), plotBase() + '.svg');
    print(t('plot.svg.done', { name: plotBase() + '.svg', bytes: r.text.length.toLocaleString('en-US') }));
    if (r.report.pictures) print('  ' + t('plot.pictures.left_out', { n: r.report.pictures }));
    closePlot();
  });
  // MW.49: one web page that opens offline in any browser (inline SVG, a layer list, pan, zoom, a distance measure)
  const webLabels = () => ({
    fit: t('plot.html.fit'), zoomIn: t('plot.html.zoom_in'), zoomOut: t('plot.html.zoom_out'), measure: t('plot.html.measure'), layers: t('plot.html.layers'),
    all: t('plot.html.all'), none: t('plot.html.none'), pickFirst: t('plot.html.pick_first'), pickSecond: t('plot.html.pick_second'), distance: t('plot.html.distance'),
    units: t('plot.html.units'), scale: t('plot.html.scale'), mixed: t('plot.html.mixed'), pictures: t('plot.html.pictures'), cap: t('plot.html.cap'), made: t('plot.html.made'),
  });
  plotUi.html.addEventListener('click', async () => {
    if (!(await ensureFull())) return;
    const list = plotState?.list;
    if (!list) return;
    const sc = drawingScale(doc, plotState.sheet);
    const u = ['millimeters', 'centimeters', 'meters', 'inches', 'feet', 'ussurveyfeet'].includes(doc.meta.units) ? t('props.units.' + doc.meta.units) : t('props.units.none');
    const name = plotBase() + '.html';
    const r = toHtmlPage(list, { pen: +plotUi.pen.value, name: doc.meta.name || 'Drawing1', date: new Date().toISOString().slice(0, 10), units: u, mmPerUnit: sc.mmPerUnit, scale: sc.label, mixed: sc.mixed, font: DRAWING_FONT, lang: document.documentElement.lang || 'en', labels: webLabels() });
    giveFile(new Blob([r.text], { type: 'text/html' }), name);
    print(t('plot.html.done', { name, bytes: r.text.length.toLocaleString('en-US') }));
    if (r.report.pictures) print('  ' + t('plot.html.left_out', { n: r.report.pictures }));
    if (r.report.capped) print('  ' + t('plot.html.capped', { n: r.report.snapPoints.toLocaleString('en-US') }));
    closePlot();
  });
  // DWF6 ePlot (dwf.js): the same plot, its properties in their own dialog (kept with the plot's settings)
  const dwfDlg = ui.plot.ownerDocument.querySelector('[data-dwf]');
  // a page without the dialog (one packed before it): no DWF button, and nothing else changes
  if (!dwfDlg || !plotUi.dwf) { plotUi.dwf?.remove(); plotUi.dwf = el('button', { type: 'button' }); }
  else mountDwf();
  function mountDwf() {
    const dq = (k) => dwfDlg.querySelector(`[data-dwf-${k}]`);
    const dwfUi = { vdpi: dq('vdpi'), gdpi: dq('gdpi'), cdpi: dq('cdpi'), bdpi: dq('bdpi'), list: dq('fontlist'), geom: dq('geom'), format: dq('format'), bg: dq('bg'), max: dq('max'), layers: dq('layers'), boundary: dq('boundary'), preview: dq('preview'), status: dq('status'), save: dq('save') };
    // lines with their lineweights (off: every line thin, as AutoCAD's DWF): the box is made here, after "Show paper boundaries",
    // so a page packed before it (Studio's own) has it too
    if (!dq('lw')) dwfUi.boundary.closest('label').after(el('label', { class: 'cc-ds-check' }, el('input', { type: 'checkbox', 'data-dwf-lw': '' }), ' ' + t('plot.dwf.lineweights')));
    dwfUi.lw = dq('lw');
    dq('vlist').append(...VECTOR_DPI.map((v) => el('option', { value: String(v) })));
    dq('rlist').append(...RASTER_DPI.map((v) => el('option', { value: String(v) })));
    const fontRadios = [...dwfDlg.querySelectorAll('[data-dwf-fonts]')];
    const dpiOf = (input, lo, hi, dflt) => { const v = Math.round(+input.value); return Number.isFinite(v) && v >= lo && v <= hi ? v : dflt; };
    function dwfShow(o) {
      dwfUi.vdpi.value = o.vectorDpi; dwfUi.gdpi.value = o.gradientDpi; dwfUi.cdpi.value = o.colorDpi; dwfUi.bdpi.value = o.bwDpi;
      for (const r of fontRadios) r.checked = r.value === o.fonts;
      for (const c of dwfUi.list.querySelectorAll('input')) c.checked = (o.fontList || []).some((n) => n.toLowerCase() === c.value.toLowerCase());
      dwfUi.geom.checked = !!o.textAsGeometry; dwfUi.format.value = o.format; dwfUi.bg.value = o.background;
      dwfUi.max.value = o.maxBytes > 0 ? +(o.maxBytes / 1048576).toFixed(2) : 0;
      dwfUi.layers.checked = !!o.layers; dwfUi.boundary.checked = !!o.paperBoundary; dwfUi.preview.checked = !!o.preview; dwfUi.lw.checked = !!o.lineweights;
      dwfFontsEnabled();
    }
    function dwfRead() {
      const D = DWF_DEFAULTS, mb = +dwfUi.max.value;
      return {
        vectorDpi: dpiOf(dwfUi.vdpi, 150, 40000, D.vectorDpi), gradientDpi: dpiOf(dwfUi.gdpi, 50, 2400, D.gradientDpi),
        colorDpi: dpiOf(dwfUi.cdpi, 200, 2400, D.colorDpi), bwDpi: dpiOf(dwfUi.bdpi, 300, 2400, D.bwDpi),
        fonts: fontRadios.find((r) => r.checked)?.value || D.fonts,
        fontList: [...dwfUi.list.querySelectorAll('input:checked')].map((c) => c.value),
        textAsGeometry: dwfUi.geom.checked, format: dwfUi.format.value, background: dwfUi.bg.value || D.background,
        maxBytes: Number.isFinite(mb) && mb > 0 ? Math.round(mb * 1048576) : 0,
        layers: dwfUi.layers.checked, paperBoundary: dwfUi.boundary.checked, preview: dwfUi.preview.checked, lineweights: dwfUi.lw.checked,
      };
    }
    function dwfFontsEnabled() { const some = fontRadios.find((r) => r.checked)?.value === 'some'; for (const c of dwfUi.list.querySelectorAll('input')) c.disabled = !some; }
    for (const r of fontRadios) r.addEventListener('change', dwfFontsEnabled);
    plotUi.dwf.addEventListener('click', async () => {
      const list = plotState?.list;
      if (!list) return;
      const o = { ...DWF_DEFAULTS, ...(plotPrefs.dwf || {}) };
      let names = [];
      try { names = await dwfFontNames(list); } catch { names = []; }
      dwfUi.list.replaceChildren(...(names.length ? names.map((n) => el('label', { class: 'cc-ds-check' }, el('input', { type: 'checkbox', value: n }), ' ' + n)) : [el('span', { class: 'cc-note' }, t('plot.dwf.fonts.empty'))]));
      dwfShow(o);
      dwfUi.status.textContent = '';
      dwfDlg.showModal();
    });
    const dwfClose = () => { if (dwfDlg.open) dwfDlg.close(); };
    dq('close').addEventListener('click', dwfClose);
    dq('cancel').addEventListener('click', dwfClose);
    dq('reset').addEventListener('click', () => dwfShow({ ...DWF_DEFAULTS }));
    const mbText = (n) => (n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toLocaleString(undefined, { maximumFractionDigits: 2 }) + ' MB');
    dwfUi.save.addEventListener('click', async () => {
      const list0 = plotState?.list;
      if (!list0 || dwfUi.save.disabled) return;
      const o = dwfRead();
      plotPrefs.dwf = o; savePlotPrefs();
      dwfUi.save.disabled = true; dwfUi.status.textContent = t('plot.making_dwf');
      try {
        // gradients are banded at the resolution asked for; everything else is the dialog's own plot. The sheet is made again: a sheet's views are read
        // once (layoutSheet and modelSheet hand out the objects as iterators) and the preview has read plotState.sheet, so a list made from that one is empty
        const style = findTable(doc, plotUi.style.value) || builtinTable('colour');
        const list = displayList(doc, currentSheet().sheet || plotState.sheet, { style, shareBlocks: true, gradientDpi: o.gradientDpi });
        const title = (doc.meta.name || 'Drawing1') + (doc.layout ? ' – ' + doc.layout.name : '');
        const { bytes, report } = await toDwf(list, { ...o, pen: +plotUi.pen.value, title, names: [doc.layout ? doc.layout.name : 'Model'] });
        const name = plotBase() + '.dwf';
        giveFile(new Blob([bytes], { type: 'model/vnd.dwf' }), name);
        print(t('plot.dwf.done', { name, size: mbText(bytes.length), w: fmt(list.w), h: fmt(list.h) }));
        const emb = report.fonts.filter((f) => f.embedded).map((f) => f.family), named = report.fonts.filter((f) => !f.embedded && !f.as).map((f) => f.family), swapped = report.fonts.filter((f) => f.as);
        if (emb.length) print('  ' + t('plot.dwf.fonts_embedded', { list: emb.join(', ') }));
        if (named.length) print('  ' + t('plot.dwf.fonts_named', { list: named.join(', ') }));
        if (swapped.length) print('  ' + t('plot.dwf.fonts_swapped', { list: swapped.map((f) => f.family).join(', '), font: swapped[0].as }));   // not found here: their text in the font the file carries, so the viewer never asks
        if (report.textsAsGeometry) print('  ' + t('plot.dwf.geometry_done', { n: report.textsAsGeometry }));
        if (report.missing) print('  ' + t('plot.dwf.missing', { n: report.missing }));
        if (report.pictures) print('  ' + t('plot.dwf.pictures', { n: report.pictures, dpi: report.pictureDpi, q: Math.round(report.pictureQuality * 100) }));
        if (report.picturesDropped) print('  ' + t('app.plot.pictures_dropped', { n: report.picturesDropped }));
        if (report.reduced && !report.over) print('  ' + t('plot.dwf.reduced', { max: mbText(o.maxBytes) }));
        if (report.over) print('  ' + t('plot.dwf.over', { max: mbText(o.maxBytes) }));
        dwfUi.status.textContent = '';
        dwfClose();
        closePlot();
      } catch (err) {
        dwfUi.status.textContent = t('plot.dwf.failed', { why: String(err?.message || err) });
        print(t('plot.dwf.failed', { why: String(err?.message || err) }));
      }
      dwfUi.save.disabled = false;
    });
  }
  // Printing (0.7 D7.20). Studio: the system's printers through the shell (paper, copies); the browser: the PDF in a hidden
  // frame and the browser's own Print dialog. Studio on a computer only: tablets have no `printers`.
  const printers = (window.cadcraftDesktop && Number(window.cadcraftDesktop.version) >= 1 && window.cadcraftDesktop.printers) || null;   // Studio on a computer
  let printerList = null;   // { accepts, printers } once asked
  if (printers) { plotUi.printBox.hidden = false; plotUi.open.hidden = true; }
  let printerAsk = null;   // the shell's answer, asked once a session: a network printer that is off or away can hold Windows'
  // "Waiting for printer connection" for most of a minute, and asking again each time Plot opened made that wait every time
  async function fillPrinters() {
    if (!printers) return;
    if (!printerAsk) printerAsk = Promise.resolve().then(() => printers.list()).catch((err) => ({ accepts: 'pdf', printers: [], error: String(err?.message || err) }));
    printerList = await printerAsk;
    if (printerList.error) printerAsk = null;   // a failure is asked again next time
    const ps = printerList.printers;
    plotUi.printer.replaceChildren(...(ps.length ? ps.map((p) => el('option', { value: p.name }, p.name)) : [el('option', { value: '' }, t('plot.printers.none'))]));
    const want = ps.find((p) => p.name === plotPrefs.printer) || ps.find((p) => p.default) || ps[0];
    if (want) plotUi.printer.value = want.name;
    fillPrintPapers();
    plotUi.print.disabled = !ps.length || !plotState?.list || !!plotState?.windows;
    if (!ps.length) plotUi.status.textContent = printerList.error ? t('plot.print.failed', { why: printerList.error.replace(/^[a-z_]+: /, '') }) : t('plot.printers.none');
  }
  function fillPrintPapers() {
    const p = printerList?.printers.find((x) => x.name === plotUi.printer.value);
    const list = plotState?.list;
    const same = list && p ? matchPaper(p.papers, list.w, list.h) : '';
    plotUi.printPaper.replaceChildren(
      el('option', { value: '__same__' }, same ? t('plot.print.paper.same', { paper: same }) : t('plot.print.paper.current')),
      ...(p?.papers || []).map((n) => el('option', { value: n }, n)));
  }
  plotUi.printer.addEventListener('change', () => { fillPrintPapers(); plotPrefs.printer = plotUi.printer.value; savePlotPrefs(); });
  plotUi.print.addEventListener('click', async () => {
    if (!(await ensureFull())) return;
    const list = plotState?.list;
    if (!list) return;
    const base = plotBase();
    if (!printers) {   // the browser: a hidden frame holding the PDF, then its Print dialog
      const made = await pdfBytes();
      if (!made) return;
      const url = URL.createObjectURL(new Blob([made.bytes], { type: 'application/pdf' }));
      const fr = el('iframe', { src: url, 'aria-hidden': 'true', tabindex: '-1', style: 'position:fixed;width:1px;height:1px;border:0;opacity:0;right:0;bottom:0' });
      let fired = false;
      const go = () => {
        if (fired) return; fired = true;
        try { fr.contentWindow.focus(); fr.contentWindow.print(); print(t('plot.print.browser', { name: base + '.pdf' })); closePlot(); }
        catch { print(t('plot.print.browser_blocked')); window.open(url, '_blank'); }
        setTimeout(() => { fr.remove(); URL.revokeObjectURL(url); }, 120000);
      };
      fr.addEventListener('load', () => setTimeout(go, 400));
      document.body.append(fr);
      return;
    }
    const ps = printerList?.printers.find((x) => x.name === plotUi.printer.value);
    if (!ps) return;
    const sel = plotUi.printPaper.value;
    const paper = sel === '__same__' ? matchPaper(ps.papers, list.w, list.h) : sel;
    const copies = Math.max(1, Math.min(99, Math.round(+plotUi.copies.value || 1)));
    plotUi.print.disabled = true;
    try {
      let bytes;
      if (printerList.accepts === 'png') {
        plotUi.status.textContent = t('plot.making_png');
        bytes = new Uint8Array(await (await toPngBlob(list, { dpi: 300, pen: +plotUi.pen.value, font: DRAWING_FONT })).blob.arrayBuffer());
      } else bytes = (await pdfBytes()).bytes;
      plotUi.status.textContent = t('plot.printing');
      await printers.print(bytes, { printer: ps.name, copies, paper, landscape: list.w > list.h, title: base });
      plotPrefs.printer = ps.name; savePlotPrefs();
      print(t('plot.print.sent', { printer: ps.name, copies, name: base }));
      closePlot();
    } catch (err) {
      print(t('plot.print.failed', { why: String(err?.message || err).replace(/^[a-z_]+: /, '') }));
      plotUi.status.textContent = t('plot.print.failed', { why: String(err?.message || err).replace(/^[a-z_]+: /, '') });
    }
    plotUi.print.disabled = false;
  });
  plotUi.save.addEventListener('click', async () => {
    const pdf = await makePdf();
    if (!pdf) return;
    giveFile(pdf.blob, pdf.name);   // FX.311: the host's save path, never an <a download> click
    closePlot();
  });
  plotUi.open.addEventListener('click', async () => {
    const w = window.open('', '_blank');   // opened now, while the click counts, so it is not blocked
    const pdf = await makePdf();
    if (!pdf) { w?.close(); return; }
    if (w) {
      const url = URL.createObjectURL(pdf.blob);
      w.location.href = url; print(t('app.pdf_opened_new_tab'));
      setTimeout(() => URL.revokeObjectURL(url), 120000);
    } else { giveFile(pdf.blob, pdf.name); print(t('app.browser_blocked_new_tab')); }
    closePlot();
  });

  mountPlotSetups({ ui, doc, host, el, t, print, plotUi, getWindow: () => plotState?.win || null, setWindow: (w) => { if (plotState) plotState.win = w; }, update: updatePlot, save: savePlotPrefs });   // ORS3.1
  return { plotPrefs, plotDialog };
}
