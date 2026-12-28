/* SPDX-License-Identifier: Apache-2.0 */
/**
 * wmfout-cmd.js — MW.1326: WMFOUT, the selected objects as a Windows metafile (EMF or WMF). The current selection is taken as it is (objects
 * on locked layers too, since nothing is changed), else the command asks. The writers: metafile-out.js, cvt2d/emf-write.js, cvt2d/wmf-write.js;
 * the dialog and the download: save-ui.js (host.exportMetafile).
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';

commandRegistry.add('WMFOUT', ['EMFOUT', 'EXPORTWMF', 'EXPORTEMF'], async (c) => {
  if (!c.host.exportMetafile) { c.print(t('wmfout.nothing')); return; }
  let ids = c.host.selection;
  if (![...ids].some((id) => c.doc.get(id))) ids = await c.select(t('wmfout.select'));
  await c.host.exportMetafile(ids);
}, { noRepeat: true, keepSelection: true, help: () => t('wmfout.help') });
