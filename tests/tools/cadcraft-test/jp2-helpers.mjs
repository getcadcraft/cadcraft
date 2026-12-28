/* SPDX-License-Identifier: Apache-2.0 */
/** jp2-helpers.mjs (MW.1520): our own test helper: appends the location boxes to a JP2 file made by make-jp2.py. */
const UUID = [0xb1, 0x4b, 0xf8, 0xbd, 0x08, 0x3d, 0x4b, 0x43, 0xa5, 0xae, 0x8c, 0xd7, 0xd5, 0xa6, 0xce, 0x03];

/** The tiny TIFF of a GeoJP2 box: one 1 × 1 pixel and location tags. `keys` = { id: short value }. */
export function geoTiff({ scale, tie, matrix, keys }) {
  const tags = [[256, 3, [1]], [257, 3, [1]], [258, 3, [8]], [259, 3, [1]], [262, 3, [1]], [273, 4, [8]], [278, 3, [1]], [279, 4, [1]]];
  if (scale) tags.push([33550, 12, scale]);
  if (tie) tags.push([33922, 12, tie]);
  if (matrix) tags.push([34264, 12, matrix]);
  if (keys) { const e = Object.entries(keys); tags.push([34735, 3, [1, 1, 0, e.length, ...e.flatMap(([id, v]) => [Number(id), 0, 1, v])]]); }
  const size = { 3: 2, 4: 4, 12: 8 };
  const ifd = 10, extra = ifd + 2 + tags.length * 12 + 4;
  const total = extra + tags.reduce((n, [, type, v]) => n + (size[type] * v.length > 4 ? size[type] * v.length : 0), 0);
  const b = new Uint8Array(total), dv = new DataView(b.buffer);
  b.set([0x49, 0x49]); dv.setUint16(2, 42, true); dv.setUint32(4, ifd, true); dv.setUint16(ifd, tags.length, true);
  let at = extra;
  tags.forEach(([tag, type, values], i) => {
    const e = ifd + 2 + i * 12, n = size[type] * values.length;
    dv.setUint16(e, tag, true); dv.setUint16(e + 2, type, true); dv.setUint32(e + 4, values.length, true);
    const put = n > 4 ? at : e + 8;
    if (n > 4) { dv.setUint32(e + 8, at, true); at += n; }
    values.forEach((v, k) => (type === 3 ? dv.setUint16(put + k * 2, v, true) : type === 4 ? dv.setUint32(put + k * 4, v, true) : dv.setFloat64(put + k * 8, v, true)));
  });
  return b;
}

/** `jp2` with one more box, placed before its codestream box. */
export function addBox(jp2, type, payload) {
  const dv = new DataView(jp2.buffer, jp2.byteOffset, jp2.byteLength);
  let p = 0;
  while (p + 8 <= jp2.length && String.fromCharCode(...jp2.subarray(p + 4, p + 8)) !== 'jp2c') p += dv.getUint32(p);
  const box = new Uint8Array(8 + payload.length);
  new DataView(box.buffer).setUint32(0, box.length);
  for (let i = 0; i < 4; i++) box[4 + i] = type.charCodeAt(i);
  box.set(payload, 8);
  const out = new Uint8Array(jp2.length + box.length);
  out.set(jp2.subarray(0, p)); out.set(box, p); out.set(jp2.subarray(p), p + box.length);
  return out;
}

export const addGeoBox = (jp2, tags) => { const t = geoTiff(tags), body = new Uint8Array(16 + t.length); body.set(UUID); body.set(t, 16); return addBox(jp2, 'uuid', body); };

/** Origin E, N (top-left corner), `px` meters a pixel, a projected EPSG system. */
export const geoAt = (e, n, px, code = 2056) => ({ scale: [px, px, 0], tie: [0, 0, 0, e, n, 0], keys: { 1024: 1, 1025: 1, 3072: code } });

export const gmlXml = (e, n, px, srs = 'urn:ogc:def:crs:EPSG::2056') => new TextEncoder().encode(
  `<gml:FeatureCollection xmlns:gml="http://www.opengis.net/gml"><gml:rectifiedGridDomain><gml:RectifiedGrid dimension="2"><gml:origin><gml:Point srsName="${srs}"><gml:pos>${e + px / 2} ${n - px / 2}</gml:pos></gml:Point></gml:origin>`
  + `<gml:offsetVector srsName="${srs}">${px} 0</gml:offsetVector><gml:offsetVector srsName="${srs}">0 ${-px}</gml:offsetVector></gml:RectifiedGrid></gml:rectifiedGridDomain></gml:FeatureCollection>`);

export const worldText = (e, n, px) => [px, 0, 0, -px, e + px / 2, n - px / 2].join('\n') + '\n';
