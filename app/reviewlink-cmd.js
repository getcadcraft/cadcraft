/* SPDX-License-Identifier: Apache-2.0 */
/**
 * reviewlink-cmd.js — REVIEWLINK (MW.961): a link on which others mark up the current layout or model view. The window is
 * reviewlink-ui.js (host.reviewLink).
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';

commandRegistry.add('REVIEWLINK', [], async (c) => {
  if (!c.host.reviewLink) { c.print(t('rlink.absent')); return; }
  c.host.reviewLink.open();
}, { noRepeat: true, help: () => t('rlink.help') });
