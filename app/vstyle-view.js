/* SPDX-License-Identifier: Apache-2.0 */
/**
 * vstyle-view.js — MW.1373: the 3D tab drawn from a visual style record (vstyles.js). The ready styles do not come here: they draw
 * as the kernel's own view draws them. For a style of the drawing's own, after the kernel has built its scene, the faces get the
 * record's materials and the edges are replaced by lines of our own shader (width and dashes in screen pixels, clipped by the section),
 * a second time with the depth test turned round for the hidden ones.
 */
import * as THREE from 'three';
import { faceNormal } from './m3d/model.js';
import { patternOf } from './linetypes.js';
import { cssOf } from './vstyle-draw.js';

/** The linetype as screen pixels: [on, off, on, off …] (at most 8), or [] for a continuous line. */
export function screenDash(doc, name) {
  const p = patternOf(doc, name);
  if (!p) return [];
  const longest = Math.max(...p.map(Math.abs)) || 1, f = 8 / longest;
  const out = [];
  for (const v of p) {
    const on = v >= 0, len = Math.max(on ? 1.5 : 3, Math.abs(v) * f);
    if (out.length % 2 === (on ? 0 : 1)) out.push(len); else if (out.length) out[out.length - 1] += len; else out.push(0.0001, len);
  }
  if (out.length % 2) out.push(3);
  return out.slice(0, 8);
}

const VERT = `
attribute vec3 other; attribute vec2 corner;
uniform vec2 res; uniform float width; uniform float bias;
varying float vD; varying float vW;
#include <clipping_planes_pars_vertex>
void main() {
  vec3 a = corner.x < 0.5 ? position : other, b = corner.x < 0.5 ? other : position;
  vec4 mvA = modelViewMatrix * vec4(a, 1.0), mvB = modelViewMatrix * vec4(b, 1.0);
  vec4 ca = projectionMatrix * mvA, cb = projectionMatrix * mvB;
  float near = 1e-4;
  if (ca.w < near && cb.w > near) ca = mix(ca, cb, (near - ca.w) / (cb.w - ca.w));
  if (cb.w < near && ca.w > near) cb = mix(cb, ca, (near - cb.w) / (ca.w - cb.w));
  vec2 sa = ca.xy / ca.w * res * 0.5, sb = cb.xy / cb.w * res * 0.5;
  vec2 d = sb - sa; float len = length(d); d = len > 1e-6 ? d / len : vec2(1.0, 0.0);
  vec4 c = corner.x < 0.5 ? ca : cb;
  c.xy += vec2(-d.y, d.x) * corner.y * width * 0.5 / (res * 0.5) * c.w;
  c.z -= bias * c.w;
  vD = corner.x * len * c.w; vW = c.w;
  gl_Position = c;
  vec4 mvPosition = corner.x < 0.5 ? mvA : mvB;
  #include <clipping_planes_vertex>
}`;
const FRAG = `
uniform vec3 color; uniform float dash[8]; uniform int count; uniform float period; uniform float unit;
varying float vD; varying float vW;
#include <clipping_planes_pars_fragment>
void main() {
  #include <clipping_planes_fragment>
  if (count > 0) {
    float d = mod(vD / vW / unit, period), at = 0.0; bool on = true;
    for (int i = 0; i < 8; i++) { if (i >= count) break; at += dash[i]; if (d < at) { on = i == 0 || i == 2 || i == 4 || i == 6; break; } }
    if (!on) discard;
  }
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}`;

function lineMaterial(view, color, width, pattern, hidden) {
  const dash = new Array(8).fill(0); pattern.forEach((v, i) => { dash[i] = v; });
  const m = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, clipping: true, clippingPlanes: view.clip, transparent: true, depthWrite: false,
    depthFunc: hidden ? THREE.GreaterDepth : THREE.LessEqualDepth, side: THREE.DoubleSide,
    uniforms: { color: { value: new THREE.Color(color) }, res: { value: new THREE.Vector2(1, 1) }, width: { value: width }, bias: { value: hidden ? 0.0004 : 0.0002 },
      dash: { value: dash }, count: { value: pattern.length }, period: { value: pattern.reduce((s, v) => s + v, 0) || 1 }, unit: { value: 1 } },
  });
  return m;
}

function lineMesh(view, pts, material, width, order) {
  const n = pts.length / 6, pos = new Float32Array(n * 18), oth = new Float32Array(n * 18), cor = new Float32Array(n * 12);
  const CORNERS = [[0, -1], [1, -1], [1, 1], [0, -1], [1, 1], [0, 1]];
  for (let s = 0; s < n; s++) for (let v = 0; v < 6; v++) {
    const [end, side] = CORNERS[v], i = s * 18 + v * 3, a = s * 6 + (end ? 3 : 0), b = s * 6 + (end ? 0 : 3);
    for (let k = 0; k < 3; k++) { pos[i + k] = pts[a + k]; oth[i + k] = pts[b + k]; }
    cor[s * 12 + v * 2] = end; cor[s * 12 + v * 2 + 1] = side;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('other', new THREE.BufferAttribute(oth, 3));
  g.setAttribute('corner', new THREE.BufferAttribute(cor, 2));
  const mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = false; mesh.renderOrder = order; mesh.userData.noCover = true; mesh.userData.vstyle = true;
  const size = new THREE.Vector4();
  mesh.onBeforeRender = (renderer) => {
    renderer.getCurrentViewport(size);
    const pr = size.z / Math.max(1, view.w);
    material.uniforms.res.value.set(size.z, size.w);
    material.uniforms.width.value = width * pr; material.uniforms.unit.value = pr;
    material.uniformsNeedUpdate = true;
  };
  return mesh;
}

/** A definition's edges with their faces, for the three kinds of edge. */
function edgeInfo(def) {
  const faces = new Map(), normals = new Map();
  for (const [fid, f] of def.faces) {
    normals.set(fid, faceNormal(def, f));
    for (const l of f.loops) for (let i = 0; i < l.length; i++) {
      const a = l[i], b = l[(i + 1) % l.length], k = a < b ? a + '|' + b : b + '|' + a;
      let x = faces.get(k); if (!x) faces.set(k, (x = [])); x.push(fid);
    }
  }
  const out = [];
  for (const e of def.edges.values()) {
    if (e.hidden) continue;
    const k = e.a < e.b ? e.a + '|' + e.b : e.b + '|' + e.a;
    out.push({ a: def.verts.get(e.a), b: def.verts.get(e.b), soft: !!e.soft, faces: (faces.get(k) || []).map((f) => ({ n: normals.get(f) })) });
  }
  return out;
}

/** Flat [ax, ay, az, bx, by, bz …] of the edges a record shows; `eye(p, n)` says whether a face turned by n at p is seen. */
function edgePoints(info, want, eye) {
  const out = [];
  for (const e of info) {
    let show = e.soft ? want.facets : want.creases;
    if (!show && want.outline) {
      if (e.faces.length < 2) show = !e.soft;
      else { const s = e.faces.map((f) => eye(e.a, f.n)); show = s[0] !== s[1]; }
    }
    if (show) out.push(...e.a, ...e.b);
  }
  return out;
}

function eyeTest(view, group) {
  group.updateWorldMatrix(true, false);
  const inv = group.matrixWorld.clone().invert(), c = view.cam;
  if (c.persp) {
    const p = new THREE.Vector3(...c.eye).applyMatrix4(inv);
    return (at, n) => n[0] * (p.x - at[0]) + n[1] * (p.y - at[1]) + n[2] * (p.z - at[2]) > 0;
  }
  const d = new THREE.Vector3(c.eye[0] - c.target[0], c.eye[1] - c.target[1], c.eye[2] - c.target[2]).transformDirection(inv);
  return (at, n) => n[0] * d.x + n[1] * d.y + n[2] * d.z > 1e-9;
}

function faceMaterial(view, r, color, vertex) {
  const see = r.opacity < 1;
  const o = { vertexColors: vertex, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, transparent: see, opacity: r.opacity, depthWrite: !see, clippingPlanes: view.clip, clipShadows: true };
  if (!vertex) o.color = new THREE.Color(color);
  const lit = r.light && r.faces !== 'flat';
  const m = lit || r.faces === 'coolwarm' ? new THREE.MeshLambertMaterial(o) : new THREE.MeshBasicMaterial(o);
  if (r.faces === 'coolwarm') {
    m.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `float ccT = smoothstep(0.2, 0.8, dot(normalize(normal), normalize(vec3(-0.45, 0.6, 0.65))) * 0.5 + 0.5);
\toutgoingLight = mix(vec3(0.22, 0.38, 0.85), vec3(1.0, 0.78, 0.42), ccT) * mix(vec3(1.0), diffuseColor.rgb, 0.55);
#include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'cc-vs-coolwarm';
  }
  return m;
}

function dispose(view) {
  for (const x of view._vsOwn || []) x.dispose();
  view._vsOwn = []; view._vsOutline = [];
}

/** Call after the kernel's build(): `view.style.rec` is the record (none: a ready style, only the background is put back). */
export function styleScene(view, doc) {
  dispose(view);
  const r = view.style.rec;
  view.scene.background = new THREE.Color(r && r.background !== 'drawing' ? r.background : view.c.bg);
  if (!r) return;
  const ink = view.c.ink, model = view.model, dashed = screenDash(doc, r.hiddenLinetype);
  const instOf = new Map();
  for (const d of model.defs.values()) for (const i of d.insts.values()) instOf.set(i.m, i);
  for (const i of model.root.insts.values()) instOf.set(i.m, i);
  const own = (x) => (view._vsOwn.push(x), x);
  const mats = new Map(), faceMat = (color, vertex) => { const k = vertex ? 'v' : color; let m = mats.get(k); if (!m) mats.set(k, (m = own(faceMaterial(view, r, color, vertex)))); return m; };
  const lines = new Map(), lineMat = (color, hidden) => { const k = color + '|' + hidden; let m = lines.get(k); if (!m) lines.set(k, (m = own(lineMaterial(view, color, r.edgeWidth, hidden ? dashed : [], hidden)))); return m; };
  const depthOnly = own(new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, clippingPlanes: view.clip }));
  const prepass = r.hidden === 'show' && (r.faces === 'none' || r.opacity < 1);
  const layerCss = (tag) => cssOf(doc.layers.get(tag || 'CC-3D')?.color, ink);
  const infos = new Map();
  const info = (def) => { let x = infos.get(def); if (!x) infos.set(def, (x = edgeInfo(def))); return x; };

  const visit = (group, def, dflt, tag) => {
    const g = view.geometryOf(view.softShadow?.get(def.id) || def, dflt);
    const faceGeos = new Set([g.faces, ...(g.mats || []).map((x) => x.geometry)]);
    const color = r.faceColor === 'layer' ? layerCss(tag) : r.oneColor === 'background' ? (r.background === 'drawing' ? view.c.bg : r.background) : r.oneColor === 'ink' ? ink : r.oneColor;
    let hadFaces = false, hadEdges = false;
    const extra = [];
    for (const o of [...group.children]) {
      if (o.userData.base) {
        const inst = instOf.get(o.userData.base);
        const d = inst && model.def(inst.def);
        if (d) visit(o, d, inst.color || dflt, inst.tag || tag);
      } else if (o.isMesh && faceGeos.has(o.geometry)) {
        if (r.faces === 'none' || (o.material.side === THREE.BackSide)) group.remove(o);
        else {
          // a textured face keeps its picture when the style shows the objects' own paint, lit
          const textured = o.material.map && r.faceColor === 'object' && r.faces === 'shaded' && r.opacity >= 1 && r.light;
          if (!textured) o.material = faceMat(color, r.faceColor === 'object');
        }
        hadFaces = true;
        if (prepass && !extra.some((x) => x.geometry === o.geometry)) { const p = new THREE.Mesh(o.geometry, depthOnly); p.renderOrder = 1; p.userData.noCover = true; extra.push(p); }
      } else if (o.isLineSegments && o.geometry === g.edges) { group.remove(o); hadEdges = true; }
    }
    if (extra.length) group.add(...extra);
    // a group whose kernel drawing had neither faces nor edges (hidden rest, a cutter) gets no edges of ours
    if (!hadFaces && !hadEdges) return;
    const inst = instOf.get(group.userData.base);
    const edgeCss = r.edgeColor === 'layer' ? layerCss(tag) : r.edgeColor === 'one' ? (r.edgeOneColor === 'ink' ? ink : r.edgeOneColor) : cssOf(dflt || inst?.color, ink);
    const hidCss = r.hiddenColor === 'ink' ? ink : r.hiddenColor;
    const anyEdge = r.edges.outline || r.edges.creases || r.edges.facets;
    const want = r.faces === 'none' && !anyEdge ? { creases: true } : r.edges;   // a wire picture always shows its edges
    if (!(want.outline || want.creases || want.facets)) return;
    const list = def.mesh ? null : info(def);
    const points = () => (list ? edgePoints(list, want, want.outline ? eyeTest(view, group) : null) : Array.from(g.edges.attributes.position?.array || []));
    const add = (pts) => {
      if (!pts.length) return [];
      const made = [lineMesh(view, pts, lineMat(edgeCss, false), r.edgeWidth, 2)];
      if (r.hidden === 'show') made.push(lineMesh(view, pts, lineMat(hidCss, true), r.edgeWidth, 3));
      group.add(...made); for (const m of made) own(m.geometry);
      return made;
    };
    const made = add(points());
    if (want.outline && list) view._vsOutline.push({ group, made, points, add });
  };
  visit(view.root, model.root, null, '');
  view.root.updateMatrixWorld(true);
  view._vsCam = camKey(view);
}

const camKey = (view) => { const c = view.cam; return [...c.eye, ...c.target, c.persp].join(); };
/** Before a frame: outlines are of the view, so a moved camera works them out again. */
export function styleFrame(view) {
  if (!view._vsOutline?.length || view._vsCam === camKey(view)) return;
  view._vsCam = camKey(view);
  for (const x of view._vsOutline) {
    for (const m of x.made) { x.group.remove(m); m.geometry.dispose(); }
    x.made = x.add(x.points());
    for (const m of x.made) m.updateMatrixWorld(true);
  }
  view.root.updateMatrixWorld(true);
}
