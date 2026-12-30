/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: the only words here are an error for developers. */
/**
 * writers.js — the DWG and DXF 2000 writers (dwg-save.js, dxf2000.js, and cc-dwg's dwg/write.js under them), read on first
 * use (PERF.51). No module the page reads at start imports them statically. A caller awaits loadWriters() in its own async
 * path, then calls saveDwg / writeDxf2000 here as it called them before: serializing stays one synchronous step, so a file
 * is one moment of the drawing. The autosave (dwg-autosave.js) asks for them at the first edit.
 *
 *   loadWriters() → Promise          one read for any number of callers; after a failed read the next call asks again
 *   writersReady() → boolean
 *   saveDwg · saveDwgAsync · writeDxf2000     as dwg-save.js and dxf2000.js; they throw until loadWriters() has resolved
 *
 * writeDxf, the R12 writer, is in dxf.js beside the reader that opens a drawing, so it is read at start as before.
 */
let dwg = null, dxf = null, reading = null;

export function writersReady() { return dxf !== null; }

export function loadWriters() {
  if (writersReady()) return Promise.resolve();
  reading ||= Promise.all([import('./dwg-save.js'), import('./dxf2000.js')]).then(
    ([a, b]) => { dwg = a; dxf = b; },
    (err) => { reading = null; throw err; });
  return reading;
}

function need(m) {
  if (!m) throw new Error('writers.js: await loadWriters() first');
  return m;
}
export const saveDwg = (doc, opts) => need(dwg).saveDwg(doc, opts);
export const saveDwgAsync = (doc, opts, wopts) => need(dwg).saveDwgAsync(doc, opts, wopts);
export const writeDxf2000 = (doc, opts) => need(dxf).writeDxf2000(doc, opts);
