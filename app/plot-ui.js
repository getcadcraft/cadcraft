/* SPDX-License-Identifier: Apache-2.0 */
/**
 * plot-ui.js: cadcraft.js's 23 bindings for this topic, moved out of init() unchanged (0.10 PERF.71, code-mains-10; no behaviour change).
 * mountPlot(ctx) is called once by init(); ctx carries what the closure shared with this code: values by name, and
 * accessors for the variables init() assigns (read and written as ctx.<name>, exactly as the closure's own variable was).
 */
import { PAPERS, paperByKey, scaleList } from './sheets.js';
import { el, fmt } from './ui-util.js';
import { PEN_WIDTHS, layoutSheet, extentsOf, modelSheet, pdfPending, readPdfUnderlays, displayList, displayListSteps, drawPreview, drawPreviewSteps, toPdf, toPdfPages, toPngBlob, toSvg, matchPaper } from './plot.js';
import { runSliced } from './slices.js';   // the preview in slices
import { tilePlan, tileSheets, tileMarks, MAX_PAGES, TILE_MARGIN } from './plot-tiles.js';   // MW.61: full size over several pages
import { toHtmlPage, drawingScale } from './htmlpage.js';   // MW.49: the drawing as one web page
import { fieldsAuto } from './fields-ui.js';
import { t } from './i18n.js';
import { findTable, styleNameFor, BUILTIN as PLOT_BUILTIN, builtinTable, tableNames, tablesWith } from './plotstyle.js';
import { DRAWING_FONT } from './view.js';
import { pdfNotes } from './plotreport.js';   // ORS3.3 / ORS2.12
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
    png: ui.plot.querySelector('[data-plot-png]'), svg: ui.plot.querySelector('[data-plot-svg]'), dwf: ui.plot.querySelector('[data-plot-dwf]'), html: ui.plot.querySelector('[data-plot-html]'), print: ui.plot.querySelector('[data-plot-print]'),
    printBox: ui.plot.querySelector('[data-plot-printbox]'), printer: ui.plot.querySelector('[data-plot-printer]'),
    printPaper: ui.plot.querySelector('[data-plot-printpaper]'), copies: ui.plot.querySelector('[data-plot-copies]'),
    tileBox: ui.plot.querySelector('[data-plot-tilebox]'), tile: ui.plot.querySelector('[data-plot-tile]'), overlap: ui.plot.querySelector('[data-plot-overlap]'), skipEmpty: ui.plot.querySelector('[data-plot-skipempty]'),
  };
  plotUi.paper.append(...PAPERS.map((p) => el('option', { value: p.key }, p.label)));
  plotUi.pen.append(...PEN_WIDTHS.map((w) => el('option', { value: String(w) }, w.toFixed(2) + ' mm')));
  const plotPrefs = (() => { try { return JSON.parse(localStorage.getItem('cadcraft.plot') || '{}'); } catch { return {}; } })();
  let plotState = null;   // { c, win, list, sheet, done }

  function plotDialog(c) {
    fieldsAuto(doc, 'p');   // ORS.22: fields update before a plot when the drawing's setting says so
    return new Promise((done) => {
      plotState = { c, win: plotState?.win || null, done };
      const lay = doc.layout;
      plotUi.model.hidden = !!lay;
      plotUi.what.textContent = lay
        ? t('app.plot.sheet', { name: lay.name, paper: paperByKey(lay.paper.key)?.label || fmt(lay.paper.w) + ' × ' + fmt(lay.paper.h) + ' ' + lay.paper.unit })
        : t('app.plots_model_onto_sheet');
      if (!lay) {
        plotUi.paper.value = plotPrefs.paper && paperByKey(plotPrefs.paper) ? plotPrefs.paper : (['inches', 'feet'].includes(doc.meta.units) ? 'letter' : 'iso-a4');
        plotUi.orient.value = plotPrefs.orient || 'landscape';
        plotUi.area.value = plotState.win ? 'window' : (plotPrefs.area === 'display' ? 'display' : 'extents');
        plotUi.scale.replaceChildren(el('option', { value: '' }, t('app.fit_paper')), ...scaleList(doc).map((x) => el('option', { value: String(x.n) }, x.label)));
        plotUi.scale.value = plotPrefs.scale && [...plotUi.scale.options].some((o) => o.value === plotPrefs.scale) ? plotPrefs.scale : '';
      }
      plotUi.tile.checked = !!plotPrefs.tile; plotUi.overlap.value = String(Number.isFinite(+plotPrefs.overlap) && plotPrefs.overlap !== '' && plotPrefs.overlap != null ? plotPrefs.overlap : 10); plotUi.skipEmpty.checked = !!plotPrefs.skipEmpty;   // MW.61
      fillPlotStyles();
      plotUi.pen.value = plotPrefs.pen || '0.25';
      if (plotUi.dpi) plotUi.dpi.value = ['0', '600', '300', '150'].includes(plotPrefs.dpi) ? plotPrefs.dpi : '0';   // pictures: their own resolution, or a cap (WL.13)
      ui.plot.querySelector('[data-plot-publish]').hidden = doc.layouts.length < 2;   // every sheet in one PDF (PUBLISH, 0.4 C36)
      plotUi.status.textContent = '';
      host.plotSetups?.opened();   // ORS3.1: custom papers listed, the current page setup applied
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
    setTimeout(() => { engine.run('PUBLISH'); setTimeout(() => { if (engine.running === 'PUBLISH' && engine.waiting) engine.text(''); }, 0); }, 0);   // Enter = all sheets
  });
  for (const k of ['area', 'paper', 'orient', 'scale', 'pen', 'tile', 'overlap', 'skipEmpty']) plotUi[k].addEventListener('change', () => { if (k === 'area' && plotUi.area.value !== 'window') plotState.win = null; savePlotPrefs(); updatePlot(); });
  // the plot style table (0.6 DC.14): chosen here, kept with the sheet (or the model) in the drawing — one undo step
  plotUi.style.addEventListener('change', () => { setPlotStyle(plotUi.style.value); savePlotPrefs(); updatePlot(); });
  ui.plot.querySelector('[data-plot-style-edit]').addEventListener('click', async () => {
    const got = await host.plotStyles(plotUi.style.value);
    if (got && got !== plotUi.style.value) setPlotStyle(got);
    fillPlotStyles(); savePlotPrefs(); updatePlot();
  });
  /** The default when a sheet or the model has no table yet: the last one chosen in this browser (older prefs: ink). */
  const defaultPlotStyle = () => (findTable(doc, plotPrefs.style) ? findTable(doc, plotPrefs.style).name : plotPrefs.ink === 'color' ? 'colour' : 'monochrome');
  function fillPlotStyles() {
    const own = styleNameFor(doc, doc.layout), cur = own || defaultPlotStyle(), found = findTable(doc, cur);
    const names = [...PLOT_BUILTIN, ...tableNames(doc).filter((x) => !x.builtin).map((x) => x.name)];   // the drawing's, then this computer's library
    plotUi.style.replaceChildren(...names.map((n) => el('option', { value: n }, PLOT_BUILTIN.includes(n) ? t('plotstyle.builtin.' + n) : n)),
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
  function savePlotPrefs() {
    const st = findTable(doc, plotUi.style.value);
    Object.assign(plotPrefs, { paper: plotUi.paper.value, orient: plotUi.orient.value, area: plotUi.area.value === 'window' ? 'extents' : plotUi.area.value, scale: plotUi.scale.value, pen: plotUi.pen.value, dpi: plotUi.dpi?.value || '0', tile: plotUi.tile.checked, overlap: plotUi.overlap.value, skipEmpty: plotUi.skipEmpty.checked,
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

  // MW.61: Tile over pages: shown with a chosen scale on the model (not Fit, not a layout)
  const tileAllowed = () => !doc.layout && !!plotUi.scale.value;
  const tileOn = () => tileAllowed() && plotUi.tile.checked;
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
    const lists = sheets.map((sh, i) => { const l = displayList(doc, sh, { style }); l.views.push(tileMarks(sh.page, plan.grid, { index: i, words })); return l; });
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

  function currentSheet() {
    const lay = doc.layout;
    if (lay) return { sheet: layoutSheet(doc, lay), info: '' };
    const area = plotUi.area.value === 'window' ? plotState?.win : plotUi.area.value === 'display' ? host.viewExtents() : extentsOf(doc);
    if (!area) return { sheet: null, info: plotUi.area.value === 'window' ? t('app.pick_window_plot') : t('app.there_nothing_plot_yet') };
    const sheet = modelSheet(doc, { area, paper: plotUi.paper.value, portrait: plotUi.orient.value === 'portrait', n: plotUi.scale.value ? +plotUi.scale.value : null, ...(host.plotSetups?.extras() || {}) });   // ORS3.1: a person's own paper, its margins, the offset
    const mm = (v) => fmt(Math.round(v * 10) / 10);
    const info = t(sheet.scale.fits ? 'app.plot.area' : 'app.plot.area.toobig', { scale: sheet.scale.label, w: mm((area.maxX - area.minX) * sheet.scale.s), h: mm((area.maxY - area.minY) * sheet.scale.s) });
    // the area comes out tiny on the paper: usually the drawing's Units are not what it was drawn in (36 × 24 drawn in inches, Units
    // still millimeters or unitless, plots 36 × 24 mm). Say so, with the way out.
    const aMm = (area.maxX - area.minX) * sheet.scale.s, bMm = (area.maxY - area.minY) * sheet.scale.s;
    if (sheet.scale.fits && aMm < sheet.w * 0.1 && bMm < sheet.h * 0.1) {
      const u = ['millimeters', 'centimeters', 'meters', 'inches', 'feet'].includes(doc.meta.units) ? t('props.units.' + doc.meta.units) : t('props.units.none');
      return { sheet, info: info + ' ' + t('app.plot.area.tiny', { units: u }) };
    }
    return { sheet, info };
  }

  function updatePlot() {
    previewJob?.abort();   // a preview still being made for the old settings
    plotUi.pick.hidden = plotUi.area.value !== 'window';
    plotUi.tileBox.hidden = !tileAllowed();   // MW.61: Fit to paper or a layout: no tick
    const tiling = tileOn();
    for (const b of [plotUi.png, plotUi.svg, plotUi.html]) b.title = tiling ? t('plot.tile.no_export') : '';
    if (tiling) return updateTiled();
    plotState.tile = null;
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
    runSliced(displayListSteps(doc, sheet, { style: style || builtinTable('colour'), shareBlocks: true }), { budget: 30, signal: job.signal }).then((list) => {   // ORS2.12: repeated blocks written once in the PDF
      if (job.signal.aborted || plotState !== st) return null;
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
    const area = plotUi.area.value === 'window' ? plotState?.win : plotUi.area.value === 'display' ? host.viewExtents() : extentsOf(doc);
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

  /** The plot's file name without its extension (the drawing, and the sheet when a layout is open). */
  const plotBase = () => (doc.meta.name || 'Drawing1') + (doc.layout ? '-' + doc.layout.name : '');
  const safeName = (n) => n.replace(/[\\/:*?"<>|]+/g, '_');
  async function pdfBytes() {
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
    plotUi.status.textContent = t('app.making_pdf');
    const made = await toPdf(list, { pen: +plotUi.pen.value, maxDpi: +(plotUi.dpi?.value || 0), title: (doc.meta.name || 'Drawing1') + (doc.layout ? ' – ' + doc.layout.name : '') });
    plotUi.status.textContent = '';
    return made;
  }
  async function makePdf() {
    const list = plotState?.list;
    const made = await pdfBytes();
    if (!made) return null;
    const { bytes, report } = made;
    const name = plotBase() + '.pdf';
    if (made.tile) print(t('plot.tile.done', { name, n: made.tile.grid.kept.length, paper: paperLabel(), scale: plotUi.scale.selectedOptions[0]?.textContent || '', bytes: bytes.length.toLocaleString('en-US') }));
    else print(t(plotState.sheet?.scale ? 'app.plot.done.scale' : 'app.plot.done', { name, bytes: bytes.length.toLocaleString('en-US'), w: fmt(list.w), h: fmt(list.h), scale: plotState.sheet?.scale?.label ?? '' }));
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
    const list = plotState?.list;
    if (!list) return;
    plotUi.status.textContent = t('plot.making_png');
    try {
      const r = await toPngBlob(list, { dpi: 300, pen: +plotUi.pen.value, font: DRAWING_FONT });
      giveFile(r.blob, plotBase() + '.png');
      print(t('plot.png.done', { name: plotBase() + '.png', w: r.w, h: r.h, dpi: r.dpi }));
      if (r.capped) print('  ' + t('plot.png.capped', { dpi: r.dpi }));
      if (r.pictures) print('  ' + t('plot.pictures.left_out', { n: r.pictures }));
      closePlot();
    } catch (err) { print(t('plot.png.failed', { why: String(err?.message || err) })); }
    plotUi.status.textContent = '';
  });
  plotUi.svg.addEventListener('click', () => {
    const list = plotState?.list;
    if (!list) return;
    const r = toSvg(list, { pen: +plotUi.pen.value, title: (doc.meta.name || 'Drawing1') + (doc.layout ? ' – ' + doc.layout.name : ''), font: DRAWING_FONT });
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
  plotUi.html.addEventListener('click', () => {
    const list = plotState?.list;
    if (!list) return;
    const sc = drawingScale(doc, plotState.sheet);
    const u = ['millimeters', 'centimeters', 'meters', 'inches', 'feet'].includes(doc.meta.units) ? t('props.units.' + doc.meta.units) : t('props.units.none');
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
      dwfUi.layers.checked = !!o.layers; dwfUi.boundary.checked = !!o.paperBoundary; dwfUi.preview.checked = !!o.preview;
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
        layers: dwfUi.layers.checked, paperBoundary: dwfUi.boundary.checked, preview: dwfUi.preview.checked,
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
        const emb = report.fonts.filter((f) => f.embedded).map((f) => f.family), named = report.fonts.filter((f) => !f.embedded).map((f) => f.family);
        if (emb.length) print('  ' + t('plot.dwf.fonts_embedded', { list: emb.join(', ') }));
        if (named.length) print('  ' + t('plot.dwf.fonts_named', { list: named.join(', ') }));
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
    plotUi.print.disabled = !ps.length || !plotState?.list;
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
