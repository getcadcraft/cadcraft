/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mleaderstyle-cmd.js — MLEADERSTYLE (MLS) (MW.1204): the multileader style manager (mleaderstyle-ui.js). Without the dialog
 * (a script, a test) it lists the styles on the command line.
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { listStyles } from './mleaderstyle.js';

commandRegistry.add('MLEADERSTYLE', ['MLS'], async (c) => {
  if (c.host.mleaderStyleManager) { await c.host.mleaderStyleManager(); return; }
  for (const r of listStyles(c.doc)) c.print(r.name + (r.current ? ' (' + t('mls.current') + ')' : '') + ' – ' + t('mls.uses', { n: r.uses }));
}, { noRepeat: true, keepSelection: true, helpKey: 'cmd.mls.help' });
