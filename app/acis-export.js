/* SPDX-License-Identifier: Apache-2.0 */
/**
 * acis-export.js — the 3D solids other programs put in a drawing (acis-cad.js), added to the STL, OBJ and GLB the 3D group
 * exports (MW.88). They are read-only and were not in those files; they now are, at the fineness chosen in Settings
 * (acis-plan.js acisChoice), so the triangle count of an export follows it. No DOM: Node tests run it.
 *
 *   solidTriangles(doc, cc, k) → [{ pos: Float32Array (x y z, metres, Z up), idx: Uint32Array }]   layers off or frozen left out; k = metres per drawing unit
 *   countTriangles(list) → number
 *   addToSTL(bytes, list) → bytes     (binary STL, millimetres)       addToOBJ(text, list) → text     (metres, Y up)
 *   addToGLB(bytes, list) → bytes     (a node under the Z-up → Y-up root)
 */
import { solidMeshes } from './acis-cad.js';

export function solidTriangles(doc, cc, k) {
  if (!doc.solids?.length) return [];
  const sm = solidMeshes(doc, cc), out = [];
  for (const x of sm.list) {
    const l = doc.layers.get(x.layer);
    if (l && (!l.on || l.frozen)) continue;
    const P = x.body.positions, pos = new Float32Array(P.length);
    for (let i = 0; i < P.length; i++) pos[i] = P[i] * k;
    out.push({ pos, idx: x.body.triangles });
  }
  return out;
}

export const countTriangles = (list) => list.reduce((n, m) => n + m.idx.length / 3, 0);

const normalOf = (p, a, b, c) => {
  const ux = p[3 * b] - p[3 * a], uy = p[3 * b + 1] - p[3 * a + 1], uz = p[3 * b + 2] - p[3 * a + 2];
  const vx = p[3 * c] - p[3 * a], vy = p[3 * c + 1] - p[3 * a + 1], vz = p[3 * c + 2] - p[3 * a + 2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
  return [nx / l, ny / l, nz / l];
};

export function addToSTL(bytes, list) {
  const extra = countTriangles(list);
  if (!extra) return bytes;
  const have = bytes && bytes.length >= 84 ? new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(80, true) : 0;
  const out = new Uint8Array(84 + (have + extra) * 50);
  if (have) out.set(bytes.subarray(0, 84 + have * 50)); else out.set(new TextEncoder().encode('CadCraft STL, millimeters').slice(0, 80));   // i18n-ignore: the STL header
  const dv = new DataView(out.buffer);
  dv.setUint32(80, have + extra, true);
  let o = 84 + have * 50;
  for (const m of list) for (let t = 0; t < m.idx.length; t += 3) {
    const [a, b, c] = [m.idx[t], m.idx[t + 1], m.idx[t + 2]];
    const n = normalOf(m.pos, a, b, c);
    for (let i = 0; i < 3; i++) dv.setFloat32(o + 4 * i, n[i], true);
    o += 12;
    for (const i of [a, b, c]) { for (let q = 0; q < 3; q++) dv.setFloat32(o + 4 * q, m.pos[3 * i + q] * 1000, true); o += 12; }
    o += 2;
  }
  return out;
}

export function addToOBJ(text, list) {
  if (!countTriangles(list)) return text;
  let vBase = 1;
  for (const line of text.split('\n')) if (line.startsWith('v ')) vBase++;
  const lines = ['o Solids_from_other_programs'];
  for (const m of list) {
    for (let i = 0; i < m.pos.length; i += 3) lines.push('v ' + [m.pos[i], m.pos[i + 2], -m.pos[i + 1]].map((x) => +x.toFixed(6) || 0).join(' '));   // Z up → Y up
    for (let t = 0; t < m.idx.length; t += 3) lines.push('f ' + [m.idx[t], m.idx[t + 1], m.idx[t + 2]].map((i) => i + vBase).join(' '));
    vBase += m.pos.length / 3;
  }
  return text + lines.join('\n') + '\n';
}

export function addToGLB(bytes, list) {
  if (!countTriangles(list)) return bytes;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const jl = dv.getUint32(12, true);
  const gltf = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + jl)));
  let bin = new Uint8Array(0);
  const p = 20 + jl;
  if (p + 8 <= bytes.length) bin = bytes.slice(p + 8, p + 8 + dv.getUint32(p, true));
  const chunks = [bin];
  let len = bin.length;
  const push = (arr, target) => {
    const pad = (4 - (len % 4)) % 4;
    if (pad) { chunks.push(new Uint8Array(pad)); len += pad; }
    (gltf.bufferViews ||= []).push({ buffer: 0, byteOffset: len, byteLength: arr.byteLength, target });
    chunks.push(new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength));
    len += arr.byteLength;
    return gltf.bufferViews.length - 1;
  };
  gltf.meshes ||= []; gltf.accessors ||= []; gltf.materials ||= [];
  gltf.materials.push({ name: 'Solids from other programs',   // i18n-ignore: a name written into the exported glTF file, as stored
    pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.9 }, doubleSided: true });
  const mat = gltf.materials.length - 1;
  const prims = [];
  for (const m of list) {
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < m.pos.length; i++) { const a = i % 3; if (m.pos[i] < min[a]) min[a] = m.pos[i]; if (m.pos[i] > max[a]) max[a] = m.pos[i]; }
    const pv = push(m.pos, 34962), iv = push(m.idx, 34963);
    gltf.accessors.push({ bufferView: pv, componentType: 5126, count: m.pos.length / 3, type: 'VEC3', min, max });
    const pa = gltf.accessors.length - 1;
    gltf.accessors.push({ bufferView: iv, componentType: 5125, count: m.idx.length, type: 'SCALAR' });
    prims.push({ attributes: { POSITION: pa }, indices: gltf.accessors.length - 1, material: mat, mode: 4 });
  }
  gltf.meshes.push({ name: 'Solids from other programs', primitives: prims });   // i18n-ignore: a name written into the exported glTF file, as stored
  gltf.nodes.push({ name: 'Solids from other programs', mesh: gltf.meshes.length - 1 });   // i18n-ignore: a name written into the exported glTF file, as stored
  (gltf.nodes[0].children ||= []).push(gltf.nodes.length - 1);
  gltf.buffers = [{ byteLength: len }];
  const json = new TextEncoder().encode(JSON.stringify(gltf));
  const jpad = (4 - (json.length % 4)) % 4, jsonChunk = new Uint8Array(json.length + jpad).fill(0x20);
  jsonChunk.set(json);
  const binLen = len + ((4 - (len % 4)) % 4), total = 12 + 8 + jsonChunk.length + 8 + binLen;
  const out = new Uint8Array(total), o = new DataView(out.buffer);
  o.setUint32(0, 0x46546c67, true); o.setUint32(4, 2, true); o.setUint32(8, total, true);
  o.setUint32(12, jsonChunk.length, true); o.setUint32(16, 0x4e4f534a, true);
  out.set(jsonChunk, 20);
  let q = 20 + jsonChunk.length;
  o.setUint32(q, binLen, true); o.setUint32(q + 4, 0x004e4942, true); q += 8;
  for (const c of chunks) { out.set(c, q); q += c.byteLength; }
  return out;
}
