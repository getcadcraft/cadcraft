/* SPDX-License-Identifier: Apache-2.0 */
/**
 * plotreport.js — the plain-words lines a PDF plot or PUBLISH adds to its report (0.12 ORS3.3, ORS2.12): the layers, the fonts that
 * were embedded, the fonts that could not be (with the style and why), and the shared blocks. DOM-free.
 *   pdfNotes(report) → [string]  (report = what toPdf / toPdfPages return)
 */
import { t } from './i18n.js';

export function pdfNotes(report) {
  const out = [];
  if (!report) return out;
  if (report.blockProps !== undefined) out.push(report.blockProps ? t('plotpdf.blockprops', { n: report.blockProps }) : t('plotpdf.blockprops_none'));   // MW.834
  if (report.layers) out.push(t('plotpdf.layers', { n: report.layers }));
  if (report.fonts && report.fonts.length) out.push(t('plotpdf.fonts', { fonts: report.fonts.map((f) => f.font).join(', ') }));
  for (const n of report.fontNotes || []) out.push(t('plotpdf.fontnote.' + n.code, { font: n.font, styles: n.styles.join(', ') }));
  if (report.blocksShared) out.push(t('plotpdf.blocks', { n: report.blocksShared }));
  if (report.blocksFlattened) out.push(t('plotpdf.blocks_flat', { n: report.blocksFlattened }));
  return out;
}
