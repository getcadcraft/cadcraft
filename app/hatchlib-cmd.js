/* SPDX-License-Identifier: Apache-2.0 */
/**
 * hatchlib-cmd.js — HATCHLIB (0.12 PLAN2D.6): the hatch library with a preview of every pattern, and the pattern editor.
 * The dialog is hatchlib-ui.js (host.hatchLibrary); the rules are hatch-lib.js, hatch-real.js.
 *   HATCHLIB (HPAL)    open the library: pick a pattern for new hatches or for the selected ones, load or export .pat files, edit a copy
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';

commandRegistry.add('HATCHLIB', ['HPAL', 'HATCHPALETTE'], async (c) => {
  if (!c.host.hatchLibrary) { c.print(t('hatchlib.unavailable')); return; }
  await c.host.hatchLibrary({ engine: c.engine });
}, { noRepeat: true, keepSelection: true, help: () => t('hatchlib.help') });
