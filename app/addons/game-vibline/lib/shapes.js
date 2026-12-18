/* SPDX-License-Identifier: Apache-2.0 */
/* The knots and Tuft as point lists, y downward. Used by the canvas and by what is written into the drawing. */
export function knot(pts, a, x, y, s) {
  if (a === 'jump') pts.push([x - s * 0.7, y], [x - s * 0.3, y - s * 0.9], [x, y - s * 0.3], [x + s * 0.25, y - s * 1.05], [x + s * 0.7, y]);
  if (a === 'duck') pts.push([x - s * 0.8, y], [x - s * 0.8, y - s * 2.3], [x - s * 0.55, y - s * 1.25], [x + s * 0.55, y - s * 1.25], [x + s * 0.8, y - s * 2.3], [x + s * 0.8, y]);
  if (a === 'dash') pts.push([x - s * 0.8, y], [x - s * 0.6, y + s * 0.9], [x + s * 0.6, y + s * 0.9, true], [x + s * 0.8, y]);
  if (a === 'twirl') {
    pts.push([x - s, y]);
    for (let i = 0; i <= 20; i++) {
      const q = Math.PI / 2 - (i / 20) * Math.PI * 2;
      pts.push([x + Math.cos(q) * s * 0.7 + (i - 10) * s * 0.03, y - s * 0.7 + Math.sin(q) * s * 0.7]);
    }
    pts.push([x + s, y]);
  }
}
/* → [{ pts: [[x,y]…] in units of Tuft's size, part }], eyes separate */
export function hero(form, t) {
  const step = Math.sin(t * 14) * 0.14, f = Math.sin(t * 9) * 0.35;
  if (form === 3) {
    const lift = -(0.55 + f * 0.2), up = (p) => p.map(([x, y]) => [x, y + lift]);
    return { lines: [
      { part: 'body', pts: up([[-0.9, -0.2], [0, -0.55], [1, -0.75], [0.55, -0.15], [0, 0.15], [-0.9, -0.2]]) },
      { part: 'wing', pts: up([[0, -0.55], [-0.45, -1.35 - f], [0.25, -0.5]]) },
      { part: 'wing', pts: up([[0, 0.15], [-0.35, 0.65 + f], [0.3, 0]]) },
      { part: 'tail', pts: up([[-0.9, -0.2], [-1.4, 0.05 + f * 0.4], [-1.8, -0.2 - f * 0.4], [-2.2, 0]]) },
    ], eyes: [[0.65, -0.55 + lift]] };
  }
  if (form === 2) return { lines: [
    { part: 'tail', pts: [[-0.55, -0.45], [-1.35, -0.55], [-1.55, -1.2], [-0.95, -1.05], [-0.5, -0.75]] },
    { part: 'body', pts: [[-0.55, -0.45], [-0.5, -0.75], [0.25, -0.8], [0.3, -1.55], [0.55, -1.2], [0.8, -1.55], [0.85, -1.1], [1.3, -0.82], [0.75, -0.65], [0.45, -0.4], [-0.55, -0.45]] },
    { part: 'body', pts: [[-0.45, -0.45], [-0.55 - step, 0]] }, { part: 'body', pts: [[-0.2, -0.43], [-0.1 + step, 0]] },
    { part: 'body', pts: [[0.22, -0.42], [0.15 - step, 0]] }, { part: 'body', pts: [[0.45, -0.4], [0.55 + step, 0]] },
  ], eyes: [[0.78, -1.02]] };
  const spiral = [];
  for (let i = 0; i <= 34; i++) { const q = (i / 34) * Math.PI * 4, r = 0.62 * (1 - i / 40); spiral.push([-0.3 + Math.sin(q) * r, -0.72 + Math.cos(q) * r]); }
  return { lines: [
    { part: 'shell', pts: spiral },
    { part: 'body', pts: [[-1.1, 0], [0.55, -0.05], [0.75, -0.65], [1, -0.6], [1.05, 0], [-1.1, 0]] },
    { part: 'body', pts: [[0.75, -0.65], [0.7, -1.1 + step]] }, { part: 'body', pts: [[1, -0.6], [1.2, -1.05 - step]] },
  ], eyes: [[0.7, -1.1 + step], [1.2, -1.05 - step]] };
}
