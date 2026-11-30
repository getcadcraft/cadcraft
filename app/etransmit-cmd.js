/* SPDX-License-Identifier: Apache-2.0 */
/**
 * etransmit-cmd.js — ETRANSMIT (0.12 ORS2.1): pack the open drawing with its linked drawings, pictures, PDF underlays, fonts and plot style
 * table into one zip, paths made relative, the original untouched. The rules are etransmit.js, the dialog etransmit-ui.js (host.etransmit).
 *   ETRANSMIT (ARCHIVE, ETR)   saves the drawing the way Save would, finds what it uses, lists what could not be found, then asks where to put the zip.
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';

commandRegistry.add('ETRANSMIT', ['ARCHIVE', 'ETR'], async (c) => {
  const api = c.host.etransmit;
  if (!api) { c.print(t('etransmit.absent')); return; }
  await api.open();
}, { noRepeat: true, help: () => t('etransmit.help') });
