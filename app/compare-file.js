/* SPDX-License-Identifier: Apache-2.0 */
/**
 * compare-file.js — Compare with a file (MW.230): the colours and totals of a compare seen from "this drawing" and "the other
 * file", whichever of the two is the older. DOM-free; compare-file-ui.js shows it.
 *
 *   fileSides(result, otherIs: 'older' | 'newer') → { here, there, changed, same }
 *       how many objects are only in this drawing, only in the other file, changed and unchanged
 *   fileMarks(result, blocksOld, blocksNew, otherIs) → Map(space name → marks) for view.compareMarks: `added` = only in this
 *       drawing (green), `removed` = only in the other file (red), changed in orange (the older shape dashed)
 */
import { markPrims } from './drawing-compare.js';

export function fileSides(result, otherIs) {
  const t = result.totals, newer = otherIs === 'newer';
  return { here: newer ? t.removed : t.added, there: newer ? t.added : t.removed, changed: t.changed, same: t.same };
}

export function fileMarks(result, blocksOld, blocksNew, otherIs) {
  const newer = otherIs === 'newer';
  const out = new Map();
  for (const s of result.spaces) {
    const older = s.removed.flatMap((e) => markPrims(e, blocksOld)), later = s.added.flatMap((e) => markPrims(e, blocksNew));
    const m = { added: newer ? older : later, removed: newer ? later : older, oldChanged: [], newChanged: [] };
    for (const c of s.changed) { for (const p of markPrims(c.a, blocksOld)) m.oldChanged.push(p); for (const p of markPrims(c.b, blocksNew)) m.newChanged.push(p); }
    out.set(s.name, m);
  }
  return out;
}
