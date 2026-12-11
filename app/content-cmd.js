/* SPDX-License-Identifier: Apache-2.0 */
/**
 * content-cmd.js — CONTENT (ADC): Content from a drawing. The rules are drawing-content.js, the dialog content-ui.js (host.content).
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';

commandRegistry.add('CONTENT', ['ADC'], async (c) => {
  if (!c.host.content) { c.print(t('content.absent')); return; }
  c.host.content.open();   // the dialog stays; the command is over (Place starts INSERT from it)
}, { noRepeat: true, keepSelection: true, help: () => t('content.help') });
