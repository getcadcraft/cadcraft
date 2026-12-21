/* SPDX-License-Identifier: Apache-2.0 */
/**
 * fills-store.js — the browser's own lists of fills: "Your patterns" (localStorage "cadcraft.hatchlib", the hatch library's store) and
 * "Your gradients" (localStorage "cadcraft.hatchgrads", at most 50). Data read back is checked: nothing odd gets through.
 *   loadMinePatterns() → Map name → { description, lines, real? }     saveMinePatterns(map) → true | false (storage off)
 *   loadGrads() → Map name → gradient                                  saveGrads(map) → true | false
 */
import { cleanGradient } from './hatch-gradient.js';
import { cleanReal } from './hatch-real.js';
import { MAX_GRADS } from './drawing-content.js';

export const PATTERN_KEY = 'cadcraft.hatchlib', GRAD_KEY = 'cadcraft.hatchgrads', MAX_MINE = 200;

export function loadMinePatterns() {
  const m = new Map();
  try {
    for (const [k, v] of Object.entries(JSON.parse(localStorage.getItem(PATTERN_KEY) || '{}'))) {
      if (!v || !Array.isArray(v.lines)) continue;
      const real = v.real ? cleanReal(v.real) : null;
      m.set(k, { description: String(v.description || ''), lines: v.lines, ...(real ? { real } : {}) });
    }
  } catch { /* nothing kept, or unreadable */ }
  return m;
}
export function saveMinePatterns(m) {
  try { localStorage.setItem(PATTERN_KEY, JSON.stringify(Object.fromEntries([...m].slice(0, MAX_MINE)))); return true; } catch { return false; }
}
export function loadGrads() {
  const m = new Map();
  try {
    for (const [k, v] of Object.entries(JSON.parse(localStorage.getItem(GRAD_KEY) || '{}'))) { const g = cleanGradient(v); if (g && k && m.size < MAX_GRADS) m.set(k, g); }
  } catch { /* nothing kept */ }
  return m;
}
export function saveGrads(m) {
  try { localStorage.setItem(GRAD_KEY, JSON.stringify(Object.fromEntries([...m].slice(0, MAX_GRADS)))); return true; } catch { return false; }
}
