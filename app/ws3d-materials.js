/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ws3d-materials.js — the materials on the 3D tab (MW.1670): solids, their groups and meshes, extruded objects (thickness) and
 * other programs' solids drawn with their material: color, shine, see-through and the texture, placed by a box projection in
 * drawing units with the material's size, turn and offset. Shaded and Realistic styles; the other styles stay as they are.
 *
 * The 3D view reads `view.textures` (m3d/view3d.js) for a face whose paint is 'mat:<id>'. For the length of one build the
 * placements that have a material carry that paint (their own colour is put back at once).
 */
import * as THREE from 'three';
import { setMaterialColors } from './m3d/model.js';
import { planarUV } from './m3d/materials.js';
import * as M from './materials.js';
import { textureImage } from './materials-ui.js';
import { walk } from './walk.js';

const shows = (view) => view.style.mode === 'shaded' || view.style.mode === 'realistic';

export function mountMaterials3d(view, ws, host) {
  // the Properties panel shows a selected solid's material (materials-ui.js solidMaterialSection)
  const before = ws.onChanged;
  let last = '';
  ws.onChanged = () => { before?.(); const now = JSON.stringify(ws.th?.sel || []); if (now !== last) { last = now; host?.props?.schedule(); } };
  const ids = new Map();   // material name → 'dm<n>', kept for the view's life (the geometry cache is keyed by paint)
  const byId = new Map();  // 'dm<n>' → record
  const made = new Map();  // 'dm<n>' → { sig, mat, tex }
  const idOf = (rec) => {
    let id = ids.get(rec.name);
    if (!id) ids.set(rec.name, (id = 'dm' + ids.size));
    byId.set(id, rec);
    return id;
  };
  setMaterialColors((id) => byId.get(id)?.color ?? null);
  const redraw = () => { view.builtFor = null; view.solidsKey = null; view.extrudeKey = null; view.invalidate(); };
  // another drawing (ws3d.js forget): a material of the same name there may show another picture
  view.forgetMaterials = () => { for (const g of made.values()) { g.mat.dispose(); g.tex?.dispose(); } made.clear(); ids.clear(); byId.clear(); view.extrudeKey = null; };

  function material(key) {
    const id = key.slice(4), rec = byId.get(id);
    if (!rec) return null;
    const doc = ws.doc, img = textureImage(doc, rec, redraw), k = ws.k;
    const sig = JSON.stringify([rec, k, !!img]);
    let got = made.get(id);
    if (got && got.sig === sig) { got.mat.clippingPlanes = view.clip; return got.mat; }
    got?.mat.dispose(); got?.tex?.dispose();
    let tex = null;
    if (img && rec.map) {
      const cv = document.createElement('canvas');
      cv.width = img.width; cv.height = img.height;
      cv.getContext('2d').drawImage(img, 0, 0);
      tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = view.renderer?.capabilities?.getMaxAnisotropy?.() || 1;
      // the surface's coordinates are meters: turned by the material's turn, then measured in copies of the picture
      const m = rec.map;
      tex.rotation = (m.turn * Math.PI) / 180;
      tex.repeat.set(1 / (m.w * k), 1 / (m.h * k));
      tex.offset.set(-m.ox / m.w, -m.oy / m.h);
    }
    const s = rec.shine;
    const mat = new THREE.MeshPhongMaterial({ color: tex ? 0xffffff : new THREE.Color(rec.color), map: tex, shininess: 4 + s * s * 120, specular: new THREE.Color(s * 0.35, s * 0.35, s * 0.35),
      transparent: rec.tr > 0, opacity: 1 - rec.tr * 0.9, depthWrite: !(rec.tr > 0.05), polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    mat.clippingPlanes = view.clip;
    mat.userData.material = rec.name;
    made.set(id, { sig, mat, tex });
    return mat;
  }
  view.textures = {
    material,
    uv: (p, n) => planarUV(p, n, [0, 0, 1]),
    // a mesh's own UVs: one unit = one copy of the picture
    tile: (key) => { const m = byId.get(key.slice(4))?.map; return m ? [m.w * ws.k, m.h * ws.k] : null; },
  };

  /** Run one build with the placements' materials as their paint. */
  view.withMaterials = (build) => {
    const doc = ws.doc, undo = [];
    if (shows(view) && M.listOf(doc).length) {
      for (const d of doc.model3d.defs.values()) for (const inst of d.insts.values()) {
        const rec = M.effectiveSolid(doc, inst);
        if (!rec) continue;
        undo.push([inst, inst.color]);
        inst.color = 'mat:' + idOf(rec);
      }
    }
    try { build(); } finally { for (const [inst, c] of undo) { if (c === undefined) delete inst.color; else inst.color = c; } }
  };

  /** The material of another program's solid (its layer's), for buildSolids: → a THREE material or null. */
  view.acisMaterial = (x) => {
    if (!shows(view)) return null;
    const rec = M.effective(ws.doc, { layer: x.colorLayer });
    return rec ? material('mat:' + idOf(rec)) : null;
  };

  /** Box-projection UVs (meters) for a triangle soup's positions, which are relative to (ox, oy, oz) meters. */
  view.boxUVs = (g, o) => {
    const flat = g.index ? g.toNonIndexed() : g;
    const P = flat.attributes.position.array, uv = new Float32Array((P.length / 3) * 2);
    for (let i = 0; i < P.length; i += 9) {
      const p = [0, 3, 6].map((j) => [P[i + j] + o[0], P[i + j + 1] + o[1], P[i + j + 2] + o[2]]);
      const a = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]], b = [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]];
      const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      for (let j = 0; j < 3; j++) uv.set(planarUV(p[j], n, [0, 0, 1]), ((i / 3) + j) * 2);
    }
    flat.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    flat.computeVertexNormals();
    return flat;
  };

  // ---- extruded objects (thickness): their walls, in their material ----
  const group = new THREE.Group();
  view.scene.add(group);
  view.materialGroup = group;
  view.buildExtruded = () => {
    const doc = ws.doc, k = ws.k;
    const key = [doc.version, k, view.style.mode, doc.orsHiddenVersion || 0].join('|');
    if (key === view.extrudeKey) return;
    view.extrudeKey = key;
    for (const o of [...group.children]) { group.remove(o); o.geometry.dispose(); }
    if (!shows(view) || !M.listOf(doc).length) return;
    let count = 0;
    for (const e of doc.model.values()) {
      if (!e.th || e.plane || !['line', 'circle', 'arc', 'poly', 'ellipse'].includes(e.type) || !doc.visible(e)) continue;
      const rec = M.effective(doc, e);
      if (!rec || count++ > 5000) continue;
      const rings = [];
      walk(doc, [e], { stroke: (c, ps) => rings.push(...ps), fill: () => {}, text: () => {}, point: () => {} }, {});
      const pos = [], z0 = (e.z || 0) * k, z1 = z0 + e.th * k;
      for (const p of rings) for (const [x1, y1, x2, y2] of segments(p)) {
        const a = [x1 * k, y1 * k], b = [x2 * k, y2 * k];
        pos.push(a[0], a[1], z0, b[0], b[1], z0, b[0], b[1], z1, a[0], a[1], z0, b[0], b[1], z1, a[0], a[1], z1);
      }
      if (!pos.length) continue;
      const o = [pos[0], pos[1], pos[2]];
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos.map((v, i) => v - o[i % 3])), 3));
      view.boxUVs(g, o);
      const mat = material('mat:' + idOf(rec)).clone();
      mat.side = THREE.DoubleSide; mat.clippingPlanes = view.clip;
      const mesh = new THREE.Mesh(g, mat);
      mesh.position.set(o[0], o[1], o[2]);
      mesh.userData.material = rec.name;
      group.add(mesh);
    }
    group.updateMatrixWorld(true);
  };
  return view;
}

/** A stroke path as walk() gives it → its segments [x1, y1, x2, y2]. */
function segments(p) {
  if (p.k === 'L') return [[p.x1, p.y1, p.x2, p.y2]];
  if (p.k !== 'A') return [];
  const sweep = p.a1 - p.a0, n = Math.max(2, Math.ceil(Math.abs(sweep) / (Math.PI / 24))), out = [];
  const at = (a) => [p.cx + p.r * Math.cos(a), p.cy + p.r * Math.sin(a)];
  for (let i = 0; i < n; i++) out.push([...at(p.a0 + (sweep * i) / n), ...at(p.a0 + (sweep * (i + 1)) / n)]);
  return out;
}
