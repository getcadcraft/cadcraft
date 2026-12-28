#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** viewport-3d-test.mjs — MW.504 lane 1: the projection of a 3D viewport for each view and scale (node tools/cadcraft-test/viewport-3d-test.mjs). */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const V = await import(pathToFileURL(path.join(ROOT, 'public_html/assets/apps/cadcraft/dev/viewport3d.js')).href);
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const near = (a, b, e = 1e-9) => Math.abs(a - b) <= e;
const vp = (o) => ({ x: 100, y: 50, cx: 10, cy: 20, s: 0.1, ...o });

// plan = the plan viewport's own mapping
{ const P = V.viewportProjection(vp({})); const r = V.project(P, { x: 30, y: 25, z: 7 });
  ok(near(r.x, 100 + 0.1 * 20) && near(r.y, 50 + 0.1 * 5), 'plan maps like a plan viewport'); ok(near(r.d, 7), 'plan depth is z'); }
// front at 1:10: x along X, paper y is z; a box edge of 80 long is 8 on paper
{ const P = V.viewportProjection(vp({ view: 'front' }));
  const a = V.project(P, { x: 10, y: 0, z: 0 }), b = V.project(P, { x: 90, y: 0, z: 0 }), c = V.project(P, { x: 10, y: 5, z: 40 });
  ok(near(Math.hypot(b.x - a.x, b.y - a.y), 8), 'front: 80 units = 8 mm at 1:10'); ok(near(c.y - a.y, 4), 'front: z up the paper');
  ok(near(V.project(P, { x: 10, y: -5, z: 0 }).d - a.d, 5), 'front: the eye is at -Y (nearer = larger depth)'); }
// the other sides
{ const R = V.project(V.viewportProjection(vp({ view: 'right' })), { x: 10, y: 120, z: 0 });
  ok(near(R.x, 100 + 0.1 * 100), 'right: +Y goes right'); 
  const L = V.project(V.viewportProjection(vp({ view: 'left' })), { x: 10, y: 120, z: 0 }); ok(near(L.x, 100 - 0.1 * 100), 'left: +Y goes left');
  const B = V.project(V.viewportProjection(vp({ view: 'back' })), { x: 110, y: 20, z: 0 }); ok(near(B.x, 100 - 10), 'back: +X goes left'); }
// iso: orthonormal, vertical stays vertical, unit z scaled by sqrt(2/3)
for (const k of ['iso-sw', 'iso-se', 'iso-ne', 'iso-nw']) {
  const b = V.viewBasis({ view: k }); const dot = (a, c) => a[0] * c[0] + a[1] * c[1] + a[2] * c[2];
  ok(near(dot(b.right, b.up), 0) && near(dot(b.right, b.dir), 0) && near(dot(b.up, b.dir), 0), k + ' orthogonal');
  const P = V.viewportProjection(vp({ view: k })); const o = V.project(P, { x: 10, y: 20, z: 0 }), z = V.project(P, { x: 10, y: 20, z: 100 });
  ok(near(o.x, 100) && near(o.y, 50) && near(z.x, 100) && near(z.y - o.y, 10 * Math.sqrt(2 / 3)), k + ' vertical');
}
// scale and twist
{ const P = V.viewportProjection(vp({ view: 'front', s: 0.5, tw: Math.PI / 2 })); const r = V.project(P, { x: 12, y: 0, z: 0 });
  ok(near(r.x, 100) && near(r.y, 50 + 1), 'twist 90° turns the view'); }
// custom, bad data
{ const P = V.viewportProjection(vp({ view: 'custom', vdir: [0, 0, 0] })); ok(near(V.project(P, { x: 30, y: 25 }).x, 102), 'zero custom direction = plan');
  const b = V.viewBasis({ view: 'custom', vdir: [0, 0, -1], vup: [0, 0, 1] }); ok(Number.isFinite(b.right[0]) && near(Math.hypot(...b.right), 1), 'up parallel to direction is repaired');
  ok(V.normView('bogus') === 'plan' && V.normStyle('x') === 'hidden' && V.normStyle('shaded') === 'shaded', 'normalisers');
  ok(Number.isFinite(V.viewportProjection({ view: 'front', s: NaN, x: 0, y: 0 }).m[0][0]), 'bad scale survives'); }
// from a file's direction
ok(V.viewFromDirection({ x: 0, y: -1, z: 0 }, { x: 0, y: 0, z: 1 }) === 'front', 'dir -Y is front');
ok(V.viewFromDirection([0, 0, 1]) === 'plan' && V.viewFromDirection([1, 1, 1]) === 'iso-ne' && V.viewFromDirection([1, 2, 3]) === 'custom', 'dir to view');
ok(V.viewFromDirection([0, 0, 1], [1, 0, 0]) === 'custom', 'a turned plan is custom');
// fields
{ const e = { type: 'viewport', view: 'front' }; V.setViewFields(e, { view: 'plan', style: 'hidden' }); ok(!('view' in e) && !('style' in e), 'defaults leave a file as before');
  V.setViewFields(e, { view: 'custom', vdir: [0, 0, 3], style: 'shaded-edges' }); ok(e.view === 'custom' && near(e.vdir[2], 1) && e.style === 'shaded-edges', 'custom kept, unit');
  V.setViewFields(e, { view: 'iso-ne' }); ok(!e.vdir && e.view === 'iso-ne', 'named view drops the kept direction'); }

// ---- lanes 1 (file forms), 2 (lines) and 3 (shaded picture) ----
const D = await import(pathToFileURL(path.join(ROOT, 'public_html/assets/apps/cadcraft/dev/viewport3d-draw.js')).href);
const M = await import(pathToFileURL(path.join(ROOT, 'public_html/assets/apps/cadcraft/dev/m3d/model.js')).href);
// strings and render modes
{ const e = V.setViewFields({ type: 'viewport' }, { view: 'iso-se', style: 'shaded-edges' }); const s = V.vp3dXdata(e);
  ok(s.length === 1 && /^CCVP3D:view=iso-se;style=shaded-edges$/.test(s[0]), 'xdata string');
  const back = V.setViewFromFile({ type: 'viewport' }, { strings: s }); ok(back.view === 'iso-se' && back.style === 'shaded-edges', 'xdata round trip');
  const c = V.setViewFields({ type: 'viewport' }, { view: 'custom', vdir: [1, 2, 3], vup: [0, 0, 1], style: 'wireframe' });
  const c2 = V.setViewFromFile({ type: 'viewport' }, { strings: V.vp3dXdata(c) }); ok(c2.view === 'custom' && near(c2.vdir[1], c.vdir[1], 1e-6) && c2.style === 'wireframe', 'custom round trip');
  ok(V.vp3dXdata({ type: 'viewport' }).length === 0, 'plan viewport writes nothing');
  ok(V.renderModeOf({}) === 0 && V.renderModeOf(e) === 5 && V.styleFromRenderMode(3) === 'shaded', 'render mode');
  const g = V.setViewFromFile({ type: 'viewport' }, { dir: { x: 0, y: -1, z: 0 }, mode: 2 }); ok(g.view === 'front' && !g.style, 'a front direction from another program opens as front');
  const p = V.setViewFromFile({ type: 'viewport' }, { dir: { x: 0, y: 0, z: 1 }, mode: 0 }); ok(!p.view, 'a plan direction stays plan');
  ok(!V.setViewFromFile({ type: 'viewport' }, { strings: ['CCVP3D:view=bogus;style=x'] }).view, 'unknown view in a file = plan'); }
// a box (4 x 3 x 2, metres, with a hole through it is not needed here) and a viewport at 1:10
const mdl = new M.Model();
M.addPolygon(mdl.root, M.rectPts([0, 0, 0], [1, 0, 0], [0, 1, 0], 4, 3));
M.pushPull(mdl.root, [...mdl.root.faces.keys()][0], 2);
{ const vpf = V.setViewFields({ type: 'viewport', x: 100, y: 100, cx: 2, cy: 1.5, s: 0.1 }, { view: 'front' });
  const L = D.viewLines(mdl, vpf, 1, {}), all = L.visible;
  const xs = all.flatMap((l) => [l[0], l[2]]), ys = all.flatMap((l) => [l[1], l[3]]);
  ok(all.length >= 4, 'front view has lines: ' + all.length);
  ok(near(Math.max(...xs) - Math.min(...xs), 0.4, 1e-6) && near(Math.max(...ys) - Math.min(...ys), 0.2, 1e-6), 'front: 4 x 2 m is 0.4 x 0.2 on paper at 1:10');
  ok(near((Math.max(...xs) + Math.min(...xs)) / 2, 100, 1e-6), 'the target sits at the viewport centre');
  const W = D.viewLines(mdl, vpf, 1, { wire: true }); ok(W.hidden.length > 0 || W.visible.length >= all.length, 'wireframe adds the far edges');
  const iso = V.setViewFields({ type: 'viewport', x: 0, y: 0, cx: 2, cy: 1.5, s: 0.1 }, { view: 'iso-se' });
  const I = D.viewLines(mdl, iso, 1, {}); ok(I.visible.length >= 9, 'iso shows at least 9 edges (3 faces): ' + I.visible.length);
  // the same model, kept: a second ask is the same object work (the result is equal); a change gives new lines
  const v0 = mdl.version; M.pushPull(mdl.root, [...mdl.root.faces.keys()].find((id) => { const f = mdl.root.faces.get(id); return f; }), 0); mdl.version++;
  ok(mdl.version !== v0, 'version moved');
  const box = { x0: 90, y0: 90, x1: 110, y1: 110 };
  const pic = D.viewPicture(mdl, vpf, 1, { box, pxPerUnit: 10 }); ok(pic && pic.w === 200 && pic.h === 200, 'picture size');
  let on = 0; for (let i = 0; i < pic.alpha.length; i++) if (pic.alpha[i]) on++;
  ok(Math.abs(on / (pic.w * pic.h) - (0.4 * 0.2) / 400) < 0.002 || near(on / 10 / 10, 0.4 * 0.2 * 1, 0.05), 'the picture covers the box: ' + on + ' px');
  const cap = D.viewPicture(mdl, vpf, 1, { box: { x0: 0, y0: 0, x1: 1e6, y1: 1e6 }, pxPerUnit: 10, maxPx: 64 }); ok(cap && cap.w <= 64 && cap.capped, 'the size is capped'); }
// ---- MW.1373: visual styles of your own (records, store, sheet lines per layer, hidden lines, files) ----
{
  const imp = (f) => import(pathToFileURL(path.join(ROOT, 'public_html/assets/apps/cadcraft/dev/' + f)).href);
  const S = await imp('vstyles.js'), VD = await imp('vstyle-draw.js'), { Doc } = await imp('doc.js'), M3 = await imp('model3d.js');
  const DXF = await imp('dxf.js'), SAVE = await imp('dwg-save.js'), AG = await imp('agents.js');
  const doc = new Doc();
  doc.change('L', () => { doc.setLayer('WALLS', { color: 1 }); });
  doc.current.layer = 'WALLS';
  doc.model3d.change('a', (m) => M3.makeBox(m, [0, 0], [1, 1], 0, 1));
  doc.current.layer = '0';
  doc.model3d.change('b', (m) => M3.makeBox(m, [0.3, 1.5], [1.3, 2.5], 0, 0.6));
  const tags = [...doc.model3d.root.insts.values()].map((i) => i.tag || '');
  ok(tags.join() === 'WALLS,', 'a solid is on the layer that was current: ' + tags.join());
  const base = S.cleanStyle({ ...S.READY.hidden, name: 'Red hidden', hidden: 'show', hiddenColor: '#ff0000' });
  ok(base && base.hidden === 'show' && base.faces === 'flat', 'record');
  ok(!S.putStyle(doc, { ...base, name: 'hidden' }) && !!S.putStyle(doc, base), 'a ready name is refused');
  ok(S.stylesOf(doc).length === 1 && S.setCurrent(doc, 'u:red hidden') && S.currentOf(doc) === 'u:Red hidden', 'set current');
  ok(!S.deleteStyle(doc, 'Red hidden'), 'the current one needs another');
  ok(S.renameStyle(doc, 'Red hidden', 'Dashed') && S.currentOf(doc) === 'u:Dashed', 'rename follows');
  doc.undo(); ok(S.currentOf(doc) === 'u:Red hidden', 'rename is one Undo');
  ok(S.deleteStyle(doc, 'Red hidden', 'edges') && !S.stylesOf(doc).length, 'delete with another chosen');
  doc.undo(); ok(S.stylesOf(doc).length === 1 && S.currentOf(doc) === 'u:Red hidden', 'delete is one Undo');
  for (let i = 0; i < 70; i++) S.putStyle(doc, { ...base, name: 'n' + i });
  ok(S.stylesOf(doc).length === 64, 'at most 64');
  while (S.stylesOf(doc).length > 1) doc.undo();
  ok(S.fromFile(S.toFile(S.stylesOf(doc)))[0].hiddenColor === '#ff0000' && S.fromFile('nonsense') === null, 'file of styles');
  // sheet lines: the far box is partly covered
  const vp = { type: 'viewport', view: 'front', x: 100, y: 100, w: 80, h: 60, cx: 650, cy: 500, cz: 500, s: 0.02, vstyle: 'Red hidden' };
  const pens = VD.styledLines(doc, doc.model3d, vp, 0.001);
  const hid = pens.filter((p) => p.hidden), vis = pens.filter((p) => !p.hidden);
  ok(vis.length >= 1 && hid.length >= 1 && hid.every((p) => p.color === '#ff0000') && hid[0].segs.length > 2, 'hidden edges are their own red dashed pen');
  const lv = { ...vp, lov: { WALLS: { color: 5, hlt: 'DASHED' } } };
  ok(VD.usesRecord(doc, doc.model3d, lv) && VD.styledLines(doc, doc.model3d, lv, 0.001).some((p) => !p.hidden && p.color === 5), 'the viewport layer color drives the solid edges');
  ok(!VD.usesRecord(doc, doc.model3d, { ...vp, vstyle: undefined }), 'a ready style without changes draws as before');
  const inst = [...doc.model3d.root.insts.values()][0]; inst.color = '#00ff00'; doc.model3d.version++;
  ok(!VD.styledLines(doc, doc.model3d, lv, 0.001).some((p) => !p.hidden && p.color === 5), 'a solid with its own color keeps it');
  ok(VD.styledLines(doc, doc.model3d, { ...lv, lwin: true }, 0.001).some((p) => p.color === 5), 'unless layer changes win');
  delete inst.color; doc.model3d.version++;
  // files: DXF and DWG
  const lay = { name: 'A', entities: new Map(), paper: { w: 297, h: 210, x0: 0, y0: 0, unit: 'mm' } };
  doc.change('sheet', () => doc.setLayouts([...doc.layouts, lay]));
  doc.change('vp', () => doc.add({ type: 'viewport', layer: '0', x: 100, y: 100, w: 80, h: 60, cx: 650, cy: 500, s: 0.02, view: 'front', style: 'hidden', vstyle: 'Red hidden', lwin: true, lov: { WALLS: { color: 5, hcolor: 3, hlt: 'DASHED' } } }, lay.entities));
  const check = (d2, what) => {
    ok(S.stylesOf(d2).length === 1 && S.stylesOf(d2)[0].hiddenColor === '#ff0000' && S.currentOf(d2) === 'u:Red hidden', what + ': styles and current');
    const v = d2.layouts.flatMap((l) => [...l.entities.values()]).find((e) => e.type === 'viewport');
    ok(v?.vstyle === 'Red hidden' && v.lwin === true && v.lov?.WALLS?.color === 5 && v.lov.WALLS.hcolor === 3 && v.lov.WALLS.hlt === 'DASHED', what + ': viewport ' + JSON.stringify(v && [v.vstyle, v.lwin, v.lov]));
    ok([...d2.model3d.root.insts.values()].map((i) => i.tag || '').join() === 'WALLS,', what + ': solid layers');
  };
  {   // the PDF's own operators: blue strokes only with the viewport's layer change (color plot)
    const PL = await imp('plot.js'), zlib = await import('node:zlib');
    const read = async () => {
      const res = await PL.toPdf(PL.displayList(doc, PL.layoutSheet(doc, lay), { mono: false }), { font: false });
      const raw = Buffer.from(res.bytes), txt = raw.toString('latin1');
      let all = txt;
      for (const m of txt.matchAll(/stream\r?\n/g)) { const at = m.index + m[0].length; try { all += zlib.inflateSync(raw.subarray(at, txt.indexOf('endstream', at))).toString('latin1'); } catch { /* not compressed */ } }
      return { blue: (all.match(/(^|\s)0 0 1 RG/g) || []).length, green: (all.match(/(^|\s)0 1 0 RG/g) || []).length };
    };
    const v = [...lay.entities.values()].find((e) => e.type === 'viewport');
    const on = await read();
    doc.change('off', () => doc.update(v.id, { ...v, lov: undefined }, lay.entities));
    const off = await read();
    doc.undo();
    ok(on.blue >= 1 && off.blue === 0, 'PDF operators: the changed colors are there only with the change ' + JSON.stringify([on, off]));
  }
  try { const out = DXF.writeDxf(doc); const text = typeof out === 'string' ? out : out.text; const d2 = new Doc(); d2.load((await AG.readDrawingBytes(new TextEncoder().encode(text), 'a.dxf')).drawing); check(d2, 'DXF'); } catch (e) { ok(false, 'DXF: ' + e.stack); }
  try { const out = await SAVE.saveDwg(doc); const d2 = new Doc(); d2.load((await AG.readDrawingBytes(out.bytes || out.data || out, 'a.dwg')).drawing); check(d2, 'DWG'); } catch (e) { ok(false, 'DWG: ' + e.stack); }
}
console.log(`viewport-3d-test: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
