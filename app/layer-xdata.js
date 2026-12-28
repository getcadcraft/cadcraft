/* SPDX-License-Identifier: Apache-2.0 */
/**
 * layer-xdata.js (MW.1344): what a picture from a layered picture file keeps in a DWG or DXF, beside IMAGE's own fields:
 * CadCraft's extra data, one or more strings "CCLYR:<piece>" which joined are the URL-encoded JSON of the layer's name,
 * blend mode, visibility, group names and place in the page. IMAGE's fade is a whole number, so the exact one rides too.
 */
const PIECE = 240;

export function layerRows(layer, fade) {
  const s = encodeURIComponent(JSON.stringify({ ...layer, ...(fade && fade !== Math.trunc(fade) ? { fade } : {}) }));
  const out = [];
  for (let i = 0; i < s.length; i += PIECE) out.push([1000, 'CCLYR:' + s.slice(i, i + PIECE)]);
  return out;
}

/** The strings of CadCraft's extra data → the pic fields to merge ({} when there are none or they cannot be read). */
export function readLayerRows(strings, fileFade) {
  const s = strings.filter((v) => v.startsWith('CCLYR:')).map((v) => v.slice(6)).join('');
  if (!s) return {};
  let j;
  try { j = JSON.parse(decodeURIComponent(s)); } catch { return {}; }
  if (!j || typeof j !== 'object') return {};
  const out = {}, text = (v) => typeof v === 'string' && v.length <= 300;
  if (text(j.lname)) out.lname = j.lname;
  if (text(j.blend) && /^[a-z-]{3,20}$/.test(j.blend)) out.blend = j.blend;
  if (j.hidden === true) out.hidden = true;
  if (Array.isArray(j.lgroups) && j.lgroups.length <= 32 && j.lgroups.every(text)) out.lgroups = j.lgroups;
  if (Array.isArray(j.canvas) && j.canvas.length === 4 && j.canvas.every(Number.isFinite)) out.canvas = j.canvas;
  if (Number.isFinite(j.fade) && Math.trunc(j.fade) === (fileFade | 0) && j.fade > 0 && j.fade <= 100) out.fade = j.fade;   // unchanged elsewhere: the exact opacity
  return out;
}
