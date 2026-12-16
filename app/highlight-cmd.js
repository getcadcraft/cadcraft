/* SPDX-License-Identifier: Apache-2.0 */
/**
 * highlight-cmd.js — HIGHLIGHT: opens Settings › Highlight (highlight-ui.js sets host.openHighlight).
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';

commandRegistry.add('HIGHLIGHT', [], async (c) => {
  if (!c.host.openHighlight) { c.print(t('highlight.unavailable')); return; }
  c.host.openHighlight();
}, { noRepeat: true, keepSelection: true, help: () => t('highlight.help') });
