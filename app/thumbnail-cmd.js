/* SPDX-License-Identifier: Apache-2.0 */
/**
 * thumbnail-cmd.js — PREVIEWFILE (0.12 ORS.19 step 1): look at the preview pictures saved in DWG and DXF files before opening one.
 * The rules are thumbnail.js, the dialog thumbnail-ui.js (host.thumbnail). Save puts the picture in; Settings › Files turns that off.
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';

commandRegistry.add('PREVIEWFILE', ['PVF'], async (c) => {
  const api = c.host.thumbnail;
  if (!api) { c.print(t('pv.absent')); return; }
  await api.showFiles();
}, { noRepeat: true, help: () => t('pv.help') });
