/* SPDX-License-Identifier: Apache-2.0 */
/** Three simple stand-ins with the names of P&ID symbols, for tests/bin/test-cadcraft.mjs. They are not the P&ID add-on's own drawings. */
import { makeSet, line, circle } from '../set.js';

export const symbolSet = makeSet({
  'pump-cf': [circle(0, 0, 5), line(0, 5, 8, 5)],
  gate: [line(-5, -3, 5, 3), line(5, 3, 5, -3), line(5, -3, -5, 3), line(-5, 3, -5, -3)],
  tank: [line(-4, -6, 4, -6), line(4, -6, 4, 6), line(4, 6, -4, 6), line(-4, 6, -4, -6)],
});
