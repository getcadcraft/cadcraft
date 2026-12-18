/* SPDX-License-Identifier: Apache-2.0 */
/* VIBPATH: the run you just played, written into the drawing as ordinary polylines and text, one undo step. No DOM. */
import { knot } from './shapes.js';
import { shape, liftFor } from './classic.js';

export const LAYER_STYLE = { 'VIBLINE-LINE': { color: 7 }, 'VIBLINE-HELD': { color: 3 }, 'VIBLINE-MISSED': { color: 1 } };
const PER_ROW = 12, STEP = 80, SIZE = 18, ROW = 90;

/* One row of thread per 12 knots; each knot is green when held, red when it snagged, plain when the run never reached it. */
export function runEntities(run, title, upm = 1, mode = 'thread') {
  const out = [], k = upm;                                     // 1 unit of the picture = 1 drawing unit at a drawing in meters
  const poly = (layer, pts) => { if (pts.length > 1) out.push({ type: 'poly', layer, closed: false, pts: pts.map(([x, y]) => ({ x: x * k, y: -y * k })) }); };
  const rows = Math.max(1, Math.ceil(run.notes.length / PER_ROW));
  for (let r = 0; r < rows; r++) {
    const y = r * ROW;
    let at = 0;
    run.notes.slice(r * PER_ROW, (r + 1) * PER_ROW).forEach((n, i) => {
      const x = i * STEP + STEP / 2;
      const layer = n.state === 1 ? 'VIBLINE-HELD' : n.state === 2 ? 'VIBLINE-MISSED' : 'VIBLINE-LINE';
      if (mode === 'classic') {                                // each shape of the pair; a pit breaks the line
        const shapes = n.need.map((a) => shape(a, x, y, SIZE, liftFor(n.need, a) * SIZE));
        for (const pts of shapes) poly(layer, pts);
        const pit = n.need.indexOf('dash');
        const ends = pit >= 0 ? shapes[pit] : null;
        poly('VIBLINE-LINE', [[at, y], [ends ? ends[0][0] : x, y]]);
        at = ends ? ends[ends.length - 1][0] : x;
      } else {
        const pts = [];
        knot(pts, n.a, x, y, SIZE);
        poly('VIBLINE-LINE', [[at, y], pts[0]]);
        let part = [];
        for (const [px, py, gap] of pts) { if (gap) { poly(layer, part); part = []; } part.push([px, py]); }
        poly(layer, part);
        at = pts[pts.length - 1][0];
      }
    });
    poly('VIBLINE-LINE', [[at, y], [PER_ROW * STEP, y]]);
  }
  out.push({ type: 'text', layer: 'VIBLINE-LINE', x: 0, y: 70 * k, h: 16 * k, rot: 0, s: String(title), ha: 'left', va: 'baseline' });
  return out;
}

export function drawRun(doc, run, title, upm = 1, mode = 'thread') {
  const ents = runEntities(run, title, upm, mode);
  doc.change('VIBPATH', () => {
    for (const [name, style] of Object.entries(LAYER_STYLE)) if (!doc.layers.has(name)) doc.addLayer({ name, ...style });
    for (const e of ents) doc.add({ ...e });
  });
  return ents;
}
