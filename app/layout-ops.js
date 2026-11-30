/* SPDX-License-Identifier: Apache-2.0 */
/**
 * layout-ops.js: what a person does with the sheet (layout) tabs besides making one: copy, rename, delete, move (FX.606,
 * suggestion #2187: "I can't move or copy layouts like in AutoCAD"). One place, used by the tab's right-click menu, the
 * drag to re-order, and the -LAYOUT command, so they cannot drift. Each call is ONE undo step and returns
 * { ok, layout?, error? }; `error` is a language key (the caller prints t(error, params)).
 *
 * A copy keeps everything the sheet holds: title block, viewports (their scale, view and frozen layers), notes, its paper and
 * its page setup / plot style. Objects get new ids; nothing is shared with the original.
 */

const clone = (v) => { try { return structuredClone(v); } catch { return JSON.parse(JSON.stringify(v)); } };
const same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();

export const sheetNamed = (doc, name) => doc.layouts.find((l) => same(l.name, String(name).trim())) || null;

/** "Plan" taken → "Plan (2)", "Plan (3)" … */
export function uniqueName(doc, base) {
  const b = String(base || 'Layout').trim().replace(/\s*\(\d+\)$/, '') || 'Layout';
  if (!sheetNamed(doc, b)) return b;
  let n = 2;
  while (sheetNamed(doc, b + ' (' + n + ')')) n++;
  return b + ' (' + n + ')';
}

/** Empty, "Model" and a name another sheet has are refused (the Properties panel's rule). */
export function nameProblem(doc, lay, name) {
  const v = String(name ?? '').trim();
  if (!v || /^model$/i.test(v) || v.length > 255) return 'props.sheet.badname';
  const other = sheetNamed(doc, v);
  return other && other !== lay ? 'props.sheet.badname' : null;
}

export function renameLayout(doc, lay, name) {
  const v = String(name ?? '').trim();
  const bad = nameProblem(doc, lay, v);
  if (bad) return { ok: false, error: bad };
  if (v === lay.name) return { ok: true, layout: lay };
  const next = { ...lay, name: v, entities: lay.entities };
  doc.change('RENAME SHEET', () => doc.setLayouts(doc.layouts.map((l) => (l === lay ? next : l))));
  return { ok: true, layout: next };
}

/** A duplicate, placed right after the original. `name` blank → "<name> (2)". */
export function copyLayout(doc, lay, name) {
  const want = String(name ?? '').trim() || uniqueName(doc, lay.name);
  const bad = nameProblem(doc, null, want);
  if (bad) return { ok: false, error: bad };
  const copy = { ...clone({ ...lay, entities: undefined }), name: want, entities: new Map() };
  doc.change('COPY SHEET', () => {
    const at = doc.layouts.indexOf(lay);
    const list = doc.layouts.slice();
    list.splice(at < 0 ? list.length : at + 1, 0, copy);
    doc.setLayouts(list);
    for (const e of lay.entities.values()) { const c = clone(e); delete c.id; doc.add(c, copy.entities); }
  });
  return { ok: true, layout: copy };
}

export function deleteLayout(doc, lay) {
  if (!doc.layouts.includes(lay)) return { ok: false, error: 'layoutops.gone' };
  doc.change('DELETE SHEET', () => doc.setLayouts(doc.layouts.filter((l) => l !== lay)));
  return { ok: true };
}

/** `to`: a position 1…n (1 = the first tab after Model and 3D), or 'start' | 'end' | 'left' | 'right'. */
export function moveLayout(doc, lay, to) {
  const from = doc.layouts.indexOf(lay), n = doc.layouts.length;
  if (from < 0) return { ok: false, error: 'layoutops.gone' };
  let i;
  if (to === 'start') i = 0; else if (to === 'end') i = n - 1; else if (to === 'left') i = from - 1; else if (to === 'right') i = from + 1;
  else { const k = Math.floor(Number(to)); if (!Number.isFinite(k) || k < 1 || k > n) return { ok: false, error: 'layoutops.badpos', n }; i = k - 1; }
  i = Math.max(0, Math.min(n - 1, i));
  if (i === from) return { ok: true, layout: lay, moved: false, index: i };
  const list = doc.layouts.slice();
  list.splice(from, 1);
  list.splice(i, 0, lay);
  doc.change('MOVE SHEET', () => doc.setLayouts(list));
  return { ok: true, layout: lay, moved: true, index: i };
}
