/* SPDX-License-Identifier: Apache-2.0 */
/** Three simple stand-ins with the names of Electrical symbols, for tests/bin/test-cadcraft.mjs. They are not the Electrical add-on's own drawings. */
import { makeSet, line, circle } from '../set.js';

export const symbolSet = makeSet({
  'contact.no': [line(0, -5, 0, -2), line(0, -2, -2, 2), line(0, 2, 0, 5)],
  'motor.3ph': [circle(0, 0, 4), line(-2, 4, -2, 7), line(0, 4, 0, 7), line(2, 4, 2, 7)],
  breaker: [line(0, -5, 0, -2), line(0, -2, -2, 2), line(-1, 1, 1, 3), line(-1, 3, 1, 1), line(0, 2, 0, 5)],
});
