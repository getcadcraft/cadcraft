/* SPDX-License-Identifier: Apache-2.0 */
/**
 * symbolset.js: the Electrical symbols as the core's text diagrams read them (0.14 SZ.7). main.js hands this to api.symbols.register('el', symbolSet)
 * while the add-on is on; CadCraft's diagram.js asks the registry (addon-registry.js) and never imports this folder. DOM-free.
 *   has(id) → bool · shape(id) → the drawing in the symbol's own units (y up, about the origin; the IEC drawing, else the first one), or null · list() → keys
 */
import { symbol, symbolList } from './symbols.js';

export const symbolSet = {
  has: (id) => !!symbol(id),
  shape(id) { const d = symbol(id); return d ? (d.draw.iec || Object.values(d.draw)[0])() : null; },
  list: () => symbolList().map((x) => x.key || x),
};
