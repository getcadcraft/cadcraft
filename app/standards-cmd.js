/* SPDX-License-Identifier: Apache-2.0 */
/**
 * standards-cmd.js — STANDARDS (save, attach and detach standards files) and CHECKSTANDARDS (the findings, with Fix and
 * Ignore). The rules are standards.js, the windows standards-ui.js (host.standards). MW.240.
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';

commandRegistry.add('STANDARDS', [], async (c) => {
  if (!c.host.standards) { c.print(t('stds.absent')); return; }
  c.host.standards.openFiles();
}, { noRepeat: true, keepSelection: true, help: () => t('stds.help.files') });

commandRegistry.add('CHECKSTANDARDS', [], async (c) => {
  if (!c.host.standards) { c.print(t('stds.absent')); return; }
  c.host.standards.openCheck();
}, { noRepeat: true, keepSelection: true, help: () => t('stds.help.check') });
