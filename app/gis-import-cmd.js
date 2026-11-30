/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gis-import-cmd.js — GISIMPORT (0.12 ORS2.3): bring a shapefile (.shp + .dbf, optional .prj) or a GeoJSON file in as points,
 * polylines and closed polylines. The rules are gis-import.js, the dialog gis-import-ui.js (host.gisImport).
 *   GISIMPORT (GIS)   picks the files, then one dialog: coordinate system, scale, layers, attributes. One undo step.
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';

commandRegistry.add('GISIMPORT', ['GIS', 'SHPIN'], async (c) => {
  const api = c.host.gisImport;
  if (!api) { c.print(t('gisimp.absent')); return; }
  await api.open();
  c.host.redraw?.();
}, { noRepeat: true, help: () => t('gisimp.help') });
