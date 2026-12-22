/* SPDX-License-Identifier: Apache-2.0 */
/**
 * symbolset.js: the P&ID symbols as the core's text diagrams read them (0.14 SZ.7). main.js hands this to api.symbols.register('pid', symbolSet)
 * while the add-on is on; CadCraft's diagram.js asks the registry (addon-registry.js) and never imports this folder. DOM-free.
 *   has(id) → bool · shape(id) → the drawing in units of the symbol's size, about the origin (y up), or null · list() → ids
 */
import { SYMBOLS, SYMBOL_IDS } from './symbols.js';

export const symbolSet = {
  has: (id) => Object.prototype.hasOwnProperty.call(SYMBOLS, id),
  shape(id) { const d = Object.prototype.hasOwnProperty.call(SYMBOLS, id) ? SYMBOLS[id] : null; return d ? d.shape() : null; },
  list: () => [...SYMBOL_IDS],
};
