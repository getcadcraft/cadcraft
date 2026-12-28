/* SPDX-License-Identifier: Apache-2.0 */
/**
 * publish-list.js — PUBLISH's sheet list: sheets of one or many drawings into one PDF, or one per sheet (MW.1343). DOM-free.
 *
 *   source   one drawing the list may use: { name: "plan.dwg", path: full path or '', doc? , load?: async () => Doc, current? }
 *            sourceFromBytes(name, bytes, { path, readDwg }) makes one that is read once, on first use (sheetset-io.js openDrawing)
 *   row      one sheet: { name, dwg, layout ("Model" = the model), setup: { name, from }, sheetPath, extra, lines, source? }
 *            (the same shape dsd.js reads, so a list saves back with what it did not understand)
 *
 *   matchSource(path, sources)                 the drawing a path written on another computer means: by file name
 *   rowsOfDrawing(source, doc, { layouts, model })    → rows for a drawing
 *   statusOf(row, sources)                     → 'found' | 'nofile' | 'nolayout' | 'nosetup'
 *   publishRows(rows, sources, opts)           → { files: [{ name, bytes }], report }
 *        opts: { mode: 'one' | 'each', bookmarks, links, views (named views as bookmarks), dpi, pen, ink, style, blockProps, name,
 *                pictureFiles: [{ name, bytes }] (the picture files the drawings name, given by the person) }
 *        report: { pages, bytes, names, missing: [{ sheet, dwg, layout, why }], notes, links, bookmarks, shadings, pictures,
 *                  picturePlacements, formsStored, fontNames, pdf: [toPdfPages reports] }
 *
 * Bookmarks: a node per drawing with a node per sheet under it (only the sheets when all are of one drawing), the named views of a
 * sheet under it when asked. Links: an object or text with a hyperlink is a link over what it covers on the paper; a hyperlink that
 * names a sheet or a named view in the same PDF goes to that page, as does a callout or a text holding the sheet number field.
 */
import { layoutSheet, modelSheet, displayList, toPdfPages, extentsOf, readPdfUnderlays } from './plot.js';
import { findTable, styleNameFor, builtinTable } from './plotstyle.js';
import { findSetup, paperFor } from './pagesetup.js';
import { pickSetup, overrideFrame } from './sheetset-ps.js';
import { openDrawing } from './sheetset-io.js';
import { entityBounds, mApply } from './geom.js';
import { fieldOf, attrFieldsOf } from './fields-cad.js';
import { sheetNumberOf } from './sheetnum.js';
import { addPickedPictures, missingPictures } from './pictures.js';

export const MODEL = 'Model';
export const baseName = (p) => String(p ?? '').split(/[\\/]/).pop();
export const stem = (p) => baseName(p).replace(/\.(dwg|dxf|cbor)$/i, '');
const low = (s) => String(s ?? '').trim().toLowerCase();
const isModel = (layout) => low(layout) === 'model';

export function sourceFromBytes(name, bytes, { path = '', readDwg } = {}) {
  let got = null;
  return { name: baseName(name), path, load() { return (got ||= openDrawing({ read: async () => (typeof bytes === 'function' ? bytes() : bytes) }, baseName(name), readDwg ? { readDwg } : {}).then((r) => { this.doc = r.doc; return r.doc; })); } };
}
export async function docOf(source) { return source.doc || (source.doc = await source.load()); }

/** The paths in a list are of another computer: the file name decides; the folders before it choose between two of the same name. */
export function matchSource(path, sources) {
  const want = low(baseName(path));
  if (!want) return null;
  let hits = sources.filter((s) => low(s.name) === want);
  if (!hits.length) hits = sources.filter((s) => low(stem(s.name)) === low(stem(want)));   // saved as DXF, or a drawing not yet saved under its name
  if (hits.length < 2) return hits[0] || null;
  const parts = (p) => low(p).split(/[\\/]/).reverse();
  const ref = parts(path);
  const score = (s) => { const q = parts(s.path || s.name); let n = 0; while (n < q.length && n < ref.length && q[n] === ref[n]) n++; return n; };
  return hits.reduce((best, s) => (score(s) > score(best) ? s : best), hits[0]);
}
export const sourceOf = (row, sources) => (row.source && sources.includes(row.source) ? row.source : matchSource(row.dwg, sources));

export function rowsOfDrawing(source, doc, { layouts = null, model = false } = {}) {
  const want = layouts ? new Set(layouts.map(low)) : null;
  const names = [...(model ? [MODEL] : []), ...doc.layouts.map((l) => l.name).filter((n) => !want || want.has(low(n)))];
  return names.map((n) => ({ name: n === MODEL ? stem(source.name) + ' - ' + MODEL : n, dwg: source.path || source.name, layout: n, setup: { name: '', from: '' }, sheetPath: source.path || source.name, source }));
}

/** Sheet names are section names in the file, so they are made different from each other. */
export function uniqueName(name, taken) {
  const used = new Set(taken.map(low));
  let n = String(name || 'Sheet').replace(/[\[\]\r\n]+/g, ' ').trim() || 'Sheet', k = 2;
  const base = n;
  while (used.has(low(n))) n = base + ' (' + k++ + ')';
  return n;
}

export async function statusOf(row, sources) {
  const src = sourceOf(row, sources);
  if (!src) return 'nofile';
  let doc;
  try { doc = await docOf(src); } catch { return 'nofile'; }
  if (!isModel(row.layout) && !doc.layouts.some((l) => low(l.name) === low(row.layout))) return 'nolayout';
  if (row.setup?.name && !(await setupFor(row, src, sources))) return 'nosetup';
  return 'found';
}

/** The page setup a row names (of its own drawing, or of the drawing it is imported from) → { ps, setup } | null. */
async function setupFor(row, src, sources) {
  const from = row.setup.from ? matchSource(row.setup.from, sources) : src;
  if (!from) return null;
  try { return pickSetup(await docOf(from), row.setup.name); } catch { return null; }
}

/** The sheet as it will be plotted: the layout (or model) on its page setup's paper. */
async function sheetFor(row, src, sources, doc, notes) {
  let over = null;
  if (row.setup?.name) {
    over = await setupFor(row, src, sources);
    if (!over) notes.push({ key: 'nosetup', sheet: row.name, setup: row.setup.name });
  }
  if (isModel(row.layout)) {
    let ps = over?.ps, setup = over?.setup;
    if (!setup) { ps = doc.meta.pageSetups; setup = ps?.model ? findSetup(ps, ps.model) : null; }
    const pp = setup ? paperFor(ps, setup) : null;
    const area = (setup?.area === 'window' && setup.window) || extentsOf(doc);
    const box = area && area.maxX >= area.minX ? area : { minX: 0, minY: 0, maxX: 420, maxY: 297 };
    const sheet = modelSheet(doc, { area: box, ...(pp ? { paper: pp, margins: pp.margins, n: setup.scale || null, offset: setup.center ? null : { x: setup.ox || 0, y: setup.oy || 0 } } : { portrait: (box.maxY - box.minY) > (box.maxX - box.minX) }) });
    return { sheet, layout: null, setup };
  }
  const lay = doc.layouts.find((l) => low(l.name) === low(row.layout));
  if (!lay) return null;
  return { sheet: layoutSheet(doc, lay, over ? overrideFrame(over.ps, over.setup, lay) : undefined), layout: lay, setup: over?.setup || findSetup(doc.meta.pageSetups, lay.pageSetup) };
}

/** The box on the paper (mm) of an object seen through a view, cut to the view and the page; null when nothing of it shows. */
function boxOnPage(e, doc, view, sheet) {
  let b = null;
  try { b = entityBounds(e, doc.blocks); } catch { return null; }
  if (!b || !(b.maxX >= b.minX) || !Number.isFinite(b.minX + b.maxX + b.minY + b.maxY)) return null;
  const pts = [[b.minX, b.minY], [b.maxX, b.minY], [b.maxX, b.maxY], [b.minX, b.maxY]].map(([x, y]) => mApply(view.m, { x, y }));
  let x0 = Math.min(...pts.map((p) => p.x)), x1 = Math.max(...pts.map((p) => p.x)), y0 = Math.min(...pts.map((p) => p.y)), y1 = Math.max(...pts.map((p) => p.y));
  const cuts = [{ x0: 0, y0: 0, x1: sheet.w, y1: sheet.h }];
  if (view.clip?.length) cuts.push({ x0: Math.min(...view.clip.map((p) => p.x)), y0: Math.min(...view.clip.map((p) => p.y)), x1: Math.max(...view.clip.map((p) => p.x)), y1: Math.max(...view.clip.map((p) => p.y)) });
  for (const c of cuts) { x0 = Math.max(x0, c.x0); y0 = Math.max(y0, c.y0); x1 = Math.min(x1, c.x1); y1 = Math.min(y1, c.y1); }
  return x1 - x0 > 0.01 && y1 - y0 > 0.01 ? [x0, y0, x1, y1] : null;
}

function shows(doc, e, view) {
  const name = e.layer ?? '0', l = doc.layers.get(name);
  if (e.visible === false || e.invisible) return false;
  if (l && (!l.on || l.frozen || l.plot === false)) return false;
  return !view.frozen?.has(String(name).toUpperCase());
}

/** What on a page can be a link: [{ rect, url }] and [{ rect, numbers }] (sheet number fields). */
function linkMarks(doc, sheet) {
  const out = [];
  for (const view of sheet.views) {
    if (!view.m || view.v3d) continue;
    for (const e of view.entities) {
      if (!e) continue;
      const url = typeof e.url === 'string' ? e.url.trim() : '';
      let numbers = null;
      if (!url) {
        if (e.type === 'text') { const f = fieldOf(e); if (f && /%<\s*viewsheet\b/i.test(f.src)) numbers = String(e.s); }
        else if (e.type === 'insert') { const f = Object.entries(attrFieldsOf(e)).find(([, src]) => /%<\s*viewsheet\b/i.test(src)); if (f) numbers = String(e.attrs[f[0]]); }
        if (!numbers) continue;
      }
      if (!shows(doc, e, view)) continue;
      const rect = boxOnPage(e, doc, view, sheet);
      if (rect) out.push(url ? { rect, url } : { rect, numbers });
    }
  }
  return out;
}

const SAFE = /^(https?|mailto|ftps?|tel|file|news):/i;

/**
 * Where a hyperlink leads. targets: { drawings: Map(lower stem → page), sheets: [{ name, layout, number, drawing, page }],
 * views: [{ name, drawing, page, fit }] }; own = the stem of the drawing the link is in (its sheets win).
 * → { page, fit } | { uri } | null (a kind of address that is not written)
 */
export function resolveLink(url, own, targets) {
  const u = String(url ?? '').trim();
  if (!u) return null;
  const hash = u.indexOf('#');
  const file = hash < 0 ? u : u.slice(0, hash), anchor = hash < 0 ? '' : u.slice(hash + 1);
  const isDrawing = /\.(dwg|dxf)$/i.test(file);
  const drawing = isDrawing ? low(stem(file)) : null;
  const named = (name, at) => {
    const n = low(name);
    if (!n) return null;
    const best = (list) => list.find((x) => x.drawing === at) || list[0];
    const s = best(targets.sheets.filter((x) => low(x.name) === n || low(x.layout) === n).filter((x) => !drawing || x.drawing === drawing));
    if (s) return { page: s.page, fit: null };
    const v = best(targets.views.filter((x) => low(x.name) === n).filter((x) => !drawing || x.drawing === drawing));
    return v ? { page: v.page, fit: v.fit } : null;
  };
  if (!/^[a-z][a-z0-9+.-]+:/i.test(u)) {   // not a web or mail address
    if (hash >= 0 && (!file || (drawing && targets.drawings.has(drawing)))) {
      const hit = named(anchor, drawing || own);
      if (hit) return hit;
    }
    if (isDrawing && targets.drawings.has(drawing)) return { page: targets.drawings.get(drawing), fit: null };
    if (hash < 0) { const hit = named(u, own); if (hit) return hit; }
    if (hash === 0) return null;
  }
  if (SAFE.test(u)) return { uri: u };
  if (/^[a-z]:[\\/]/i.test(u)) return { uri: 'file:///' + u.replace(/\\/g, '/') };
  if (/^[a-z][a-z0-9+.-]+:/i.test(u)) return null;   // script and data addresses are never written
  if (/^www\./i.test(u)) return { uri: 'https://' + u };
  return { uri: u.replace(/\\/g, '/') };
}

/** The bookmark tree: drawings, their sheets, the sheets' named views. */
export function outlineOf(pages) {
  const sheetNode = (p) => ({ title: p.name, page: p.page, children: p.views.map((v) => ({ title: v.name, page: p.page, fit: v.fit })) });
  const groups = [];
  for (const p of pages) {
    let g = groups.find((x) => x.source === p.source);
    if (!g) groups.push((g = { source: p.source, title: stem(p.source.name), page: p.page, pages: [] }));
    g.pages.push(p);
  }
  if (groups.length < 2) return pages.map(sheetNode);
  return groups.map((g) => ({ title: g.title, page: g.page, children: g.pages.map(sheetNode) }));
}

export async function publishRows(rows, sources, { mode = 'one', bookmarks = true, links = true, views = false, dpi = 0, pen = 0.25, ink = 'mono', style = '', blockProps = false, name = '', pictureFiles = [], onRow = null } = {}) {
  const pages = [], missing = [], notes = [], ready = new Set();
  for (const [i, row] of rows.entries()) {
    onRow?.(i, rows.length, row);
    const miss = (why) => missing.push({ sheet: row.name, dwg: baseName(row.dwg), layout: row.layout, why });
    const src = sourceOf(row, sources);
    if (!src) { miss('nofile'); continue; }
    let doc;
    try { doc = await docOf(src); } catch (err) { miss('unreadable'); notes.push({ key: 'unreadable', sheet: row.name, why: String(err?.message || err) }); continue; }
    if (!ready.has(doc)) {
      if (pictureFiles.length) addPickedPictures(doc, pictureFiles);
      for (const file of missingPictures(doc)) notes.push({ key: 'nopicture', sheet: stem(src.name), file });
      await readPdfUnderlays(doc); ready.add(doc);
    }
    const got = await sheetFor(row, src, sources, doc, notes);
    if (!got) { miss('nolayout'); continue; }
    const marks = links ? linkMarks(doc, got.sheet) : [];
    const again = await sheetFor(row, src, sources, doc, []);   // a sheet walks its objects once
    const table = (got.layout ? findTable(doc, styleNameFor(doc, got.layout)) : findTable(doc, styleNameFor(doc, null))) || findTable(doc, style) || builtinTable(ink === 'color' ? 'colour' : 'monochrome');
    const list = displayList(doc, again.sheet, { style: table, shareBlocks: true, shareMin: 1, shadings: true, blockProps: got.setup ? !!got.setup.blockProps : blockProps });
    list.name = row.name;
    // named views of this sheet (NAMEDVIEW), where they are on the paper
    const m = again.sheet.views[again.sheet.views.length - 1]?.m;
    const own = !m ? [] : (doc.views || []).filter((v) => (got.layout ? v.layout === got.layout.name : !v.layout) && v.w > 0 && v.h > 0).map((v) => {
      const a = mApply(m, { x: v.cx - v.w / 2, y: v.cy - v.h / 2 }), b = mApply(m, { x: v.cx + v.w / 2, y: v.cy + v.h / 2 });
      return { name: v.name, fit: [Math.min(a.x, b.x), Math.min(a.y, b.y), Math.max(a.x, b.x), Math.max(a.y, b.y)] };
    });
    pages.push({ name: row.name, source: src, layout: got.layout ? got.layout.name : MODEL, list, marks, allViews: own, views: views ? own : [] });
  }
  const report = { pages: 0, bytes: 0, names: pages.map((p) => p.name), missing, notes, links: 0, bookmarks: 0, shadings: 0, pictures: 0, picturePlacements: 0, formsStored: 0, pdf: [] };
  const files = [], used = new Set();
  const batches = !pages.length ? [] : mode === 'each' ? pages.map((p) => [p]) : [pages];
  for (const batch of batches) {
    batch.forEach((p, i) => { p.page = i; });
    const targets = { drawings: new Map(), sheets: [], views: [] };
    for (const p of batch) {
      const d = low(stem(p.source.name));
      if (!targets.drawings.has(d)) targets.drawings.set(d, p.page);
      targets.sheets.push({ name: p.name, layout: p.layout, number: sheetNumberOf(p.layout) || sheetNumberOf(p.name), drawing: d, page: p.page });
      for (const v of p.allViews) targets.views.push({ name: v.name, drawing: d, page: p.page, fit: v.fit });
    }
    const annots = batch.map((p) => {
      const own = low(stem(p.source.name)), out = [];
      for (const mk of p.marks) {
        let to = null;
        if (mk.url !== undefined) to = resolveLink(mk.url, own, targets);
        else {
          const words = new Set(mk.numbers.toUpperCase().split(/[\s,;/]+/));
          const hit = targets.sheets.find((s) => s.page !== p.page && s.number && words.has(String(s.number).toUpperCase()));
          to = hit ? { page: hit.page, fit: null } : null;
        }
        if (to) out.push({ rect: mk.rect, ...to });
        else if (mk.url !== undefined) notes.push({ key: 'nolink', sheet: p.name, url: mk.url });
      }
      return out;
    });
    const base = mode === 'each' ? batch[0].name : name || stem(batch[0].source.name);
    let file = String(base).replace(/\.pdf$/i, '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').trim() || 'Sheets', k = 2;
    const root = file;
    while (used.has(low(file))) file = root + ' (' + k++ + ')';
    used.add(low(file));
    const r = await toPdfPages(batch.map((p) => p.list), { pen, maxDpi: dpi, title: file, names: batch.map((p) => p.name), outline: bookmarks ? outlineOf(batch) : [], links: annots });
    files.push({ name: file + '.pdf', bytes: r.bytes });
    report.pdf.push(r.report);
    for (const key of ['pages', 'links', 'bookmarks', 'shadings', 'pictures', 'picturePlacements', 'formsStored']) report[key] += r.report[key] || 0;
    report.bytes += r.bytes.length;
  }
  return { files, report };
}

/** A list read from a .dsd (dsd.js) → rows. */
export const rowsOfDsd = (dsd) => dsd.sheets.map((s) => ({ ...s, setup: { ...s.setup } }));
