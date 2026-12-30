/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sheetviews-io.js — Refresh set (MW.338): every label and callout of the set's drawings worked out again, through the same file
 * access the title block fill uses (sheetset-io.js openDrawing / folder.write; the writer's own locking applies there). DOM-free.
 *
 *   refreshSet(set, folder, { skip, readDwg, write }) → { set, labels, callouts, broken: [{ file, block }], files: [path], notes: [text], scales, removed }
 *     pass 1: each drawing is read once; the scale of every view's viewport is read, a view whose viewport is gone is taken out of the set;
 *     pass 2: the view fields of the drawing are worked out against that set; a drawing that changed is saved in its own format.
 *     `skip` = file paths that are open on screen (the panel refreshes those live, and never writes them over the user's work).
 *   blockFromFile(folder, file, name) → the block's definition from another drawing, or null (a block that comes from a drawing)
 */
import { openDrawing, encodeDrawing } from './sheetset-io.js';
import { allSheets, sheetLabel } from './sheetset.js';
import { syncViews, refreshViewBlocks } from './sheetviews-cad.js';
import { dropViews, viewsOf } from './sheetviews.js';
import { t } from './i18n.js';

export async function blockFromFile(folder, file, name, opts = {}) {
  const { doc } = await openDrawing(folder, file, opts);
  const b = doc.blocks.get(name);
  return b ? { base: b.base, entities: b.entities, ...(b.attdefs ? { attdefs: b.attdefs } : {}) } : null;
}

export async function refreshSet(set, folder, { skip = [], readDwg, write = true } = {}) {
  const byFile = new Map();
  for (const { sheet } of allSheets(set)) (byFile.get(sheet.file) || byFile.set(sheet.file, []).get(sheet.file)).push(sheet);
  const open = new Map(), notes = [];
  const opts = readDwg ? { readDwg } : {};
  let out = set, scales = 0;
  const gone = [];
  const skipped = new Set(skip);
  for (const [path, sheets] of byFile) {   // pass 1
    if (skipped.has(path)) continue;
    try {
      const got = await openDrawing(folder, path, opts);
      open.set(path, got);
      const r = syncViews(got.doc, out, sheets.map((s) => ({ id: s.id, layout: s.layout })));
      out = r.set; scales += r.scales; gone.push(...r.gone);
    } catch (err) { notes.push(t('sheetset.io.nofile', { sheet: sheetLabel(sheets[0]), file: path, why: String(err.message || err) })); }
  }
  if (gone.length) out = dropViews(out, gone);
  let labels = 0, callouts = 0;
  const broken = [], files = [];
  for (const [path, got] of open) {   // pass 2
    const r = refreshViewBlocks(got.doc, out);
    for (const b of r.broken) broken.push({ file: path, block: b.block });
    labels += r.labels; callouts += r.callouts;
    if (!r.changed) continue;
    if (write) {
      if (!folder.write) { notes.push(t('sheetset.io.readonly')); continue; }
      await folder.write(path, await encodeDrawing(got.doc, got));
    }
    files.push(path);
  }
  return { set: out, labels, callouts, broken, files, notes, scales, removed: gone.length, views: viewsOf(out).length };
}
