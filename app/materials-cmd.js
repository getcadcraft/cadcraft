/* SPDX-License-Identifier: Apache-2.0 */
/**
 * materials-cmd.js — MATERIALS (MAT): the drawing's materials and their textures (MW.1670). The table is materials.js, the
 * dialog materials-ui.js (host.materials).
 */
import { commandRegistry } from './commands.js';
import { mw } from './materials-words.js';

commandRegistry.add('MATERIALS', ['MAT'], async (c) => {
  if (!c.host.materials) { c.print(mw('absent')); return; }
  c.host.materials.open();
}, { noRepeat: true, keepSelection: true, help: () => mw('help') });
