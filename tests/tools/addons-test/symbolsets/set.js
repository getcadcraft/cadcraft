/* SPDX-License-Identifier: Apache-2.0 */
/** A symbol set for the tests, in the form addon-registry.js takes: { has(id), shape(id), list() }. Shapes are entities about the origin, y up. */
export const line = (x1, y1, x2, y2) => ({ type: 'line', x1, y1, x2, y2 });
export const circle = (cx, cy, r) => ({ type: 'circle', cx, cy, r });
export const makeSet = (shapes) => ({
  has: (id) => Object.hasOwn(shapes, id),
  shape: (id) => (Object.hasOwn(shapes, id) ? shapes[id].map((e) => ({ ...e })) : null),
  list: () => Object.keys(shapes),
});
