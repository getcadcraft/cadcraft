/* SPDX-License-Identifier: Apache-2.0 */
/**
 * guides-file.js — the guide lines and ruler zero points a drawing keeps (VX.1). DOM-free. `doc.meta.guides` is the set from
 * lib/rulers (rulers/guides.js): { model: [...], sheets: { name: [...] }, locked, origins }. Guides are never objects of the drawing: they
 * are not plotted, not exported as geometry, not counted, and take part in undo through doc.setMeta.
 *
 * Kept in the file the way the Laser panel's settings are (laser-file.js) and the layer table is (kind-layers.js): an unused block
 * CADCRAFT_GUIDES whose POINTs carry one JSON text as CADCRAFT xdata ("CCGUIDES:<n>:<230 characters>"), in DWG and DXF; other programs
 * open the file unchanged and show nothing for it.
 *
 *   guidesPayload(doc), guidesFromPayload(ents), isGuidesBlock(name), GUIDES_BLOCK
 */
import { toChunks, fromChunks } from './rulers/guides.js';

export const GUIDES_BLOCK = 'CADCRAFT_GUIDES';
export const isGuidesBlock = (name) => String(name || '').toUpperCase() === GUIDES_BLOCK;

/** The POINT strings to write (one array per POINT, as the other payloads), or null when the drawing has no guides. */
export function guidesPayload(doc) {
  const ch = toChunks(doc?.meta?.guides);
  return ch ? ch.map((c, i) => ['CCGUIDES:' + (i + 1) + ':' + c]) : null;
}

export function guidesFromPayload(ents) {
  const parts = [];
  for (const e of ents || []) {
    const m = /^CCGUIDES:(\d{1,7}):(.*)$/s.exec(String(e?.cc?.[0] ?? ''));
    if (m) parts.push([+m[1], m[2]]);
  }
  if (!parts.length) return null;
  parts.sort((a, b) => a[0] - b[0]);
  return fromChunks(parts.map((p) => p[1]));
}
