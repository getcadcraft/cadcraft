/* SPDX-License-Identifier: Apache-2.0 */
/**
 * review-cmd.js — REVIEWCHANGES (MW.449): the review rules on a compare; the list opens over the drawing. The rules are
 * review-rules.js, the window review-ui.js (host.review). With no compare open it shows the findings the drawing kept.
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';

commandRegistry.add('REVIEWCHANGES', ['REVIEW'], async (c) => {
  if (!c.host.review) { c.print(t('rev.absent')); return; }
  c.host.review.open();
}, { noRepeat: true, keepSelection: true, help: () => t('rev.help') });
