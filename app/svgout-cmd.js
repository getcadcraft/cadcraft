/* SPDX-License-Identifier: Apache-2.0 */
/**
 * svgout-cmd.js — SVGOUT and AIOUT (FX.1270, suggestion 2847): the selected objects (else the open layout, else the whole drawing) as an
 * SVG picture or a layered PDF-compatible .ai file, for vector drawing programs. The writers are svgout.js; the file goes out through
 * host.exportVector (save-ui.js), which Save As › SVG / AI calls too. The selection is kept and the drawing is not changed.
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';

commandRegistry.add('SVGOUT', ['EXPORTSVG', 'SVGEXPORT'], async (c) => {
  if (!c.host.exportVector) { c.print(t('vout.empty')); return; }
  await c.host.exportVector('svg', c.host.selection);
}, { noRepeat: true, keepSelection: true, help: () => t('vout.svg.help') });

commandRegistry.add('AIOUT', ['EXPORTAI', 'AIEXPORT'], async (c) => {
  if (!c.host.exportVector) { c.print(t('vout.empty')); return; }
  await c.host.exportVector('ai', c.host.selection);
}, { noRepeat: true, keepSelection: true, help: () => t('vout.ai.help') });
