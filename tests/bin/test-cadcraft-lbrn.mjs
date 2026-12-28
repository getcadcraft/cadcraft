#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// test-cadcraft-lbrn.mjs — MW.1341: laser project files (.lbrn, .lbrn2), the reader lbrn-read.js. node bin/test-cadcraft-lbrn.mjs
import { readLbrn, lbrnDrawing, parseVertList, parsePrimList } from '../public_html/assets/apps/cadcraft/dev/lbrn-read.js';
import { planCopy, applyCopy } from '../public_html/assets/apps/cadcraft/dev/blockcopy.js';
import { Doc } from '../public_html/assets/apps/cadcraft/dev/doc.js';
import { pointAt, domain, valid } from '../public_html/assets/apps/cadcraft/dev/spline.js';
import { drawingInput } from '../public_html/assets/apps/cadcraft/dev/laser-cad.js';
import { cleanJob } from '../public_html/assets/apps/cadcraft/dev/laser/laser-model.js';
import { listGroups } from '../public_html/assets/apps/cadcraft/dev/groups.js';
import { sample } from '../tools/cadcraft-test/lbrn-sample.mjs';

let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (extra ? ' — ' + extra : '')); } };
const near = (a, b, m, tol = 1e-3) => ok(Math.abs(a - b) <= tol, m, a + ' != ' + b);
const throws = (fn, code, m) => { try { fn(); ok(false, m, 'no error'); } catch (e) { ok(e.message === code, m, e.message); } };

const results = [];
for (const two of [false, true]) {
  const tag = two ? '.lbrn2' : '.lbrn';
  const d = readLbrn(sample(two));
  results.push(d);
  const doc = new Doc();
  doc.load(lbrnDrawing(d));
  const es = [...doc.model.values()];
  ok(d.shapes === 7, tag + ' seven shapes', d.shapes);
  ok(d.used.length === 3, tag + ' three layers used');
  ok(d.counts.group === 1 && d.counts.rect === 1 && d.counts.path === 3 && d.counts.text === 1 && d.counts.picture === 1, tag + ' counts', JSON.stringify(d.counts));

  // rounded rectangle 40 × 20 at (30, 20), r 4
  const rr = es.find((e) => e.type === 'poly' && e.pts.length === 8);
  ok(!!rr && rr.closed, tag + ' rounded rectangle is one closed polyline');
  near(Math.min(...rr.pts.map((p) => p.x)), 10, tag + ' rect left'); near(Math.max(...rr.pts.map((p) => p.x)), 50, tag + ' rect right');
  near(Math.min(...rr.pts.map((p) => p.y)), 10, tag + ' rect bottom'); near(Math.max(...rr.pts.map((p) => p.y)), 30, tag + ' rect top');
  ok(rr.pts.filter((p) => Math.abs(p.b - Math.tan(Math.PI / 8)) < 1e-12).length === 4, tag + ' four quarter arcs');
  near(rr.pts[0].x, 14, tag + ' corner start'); near(rr.pts[1].x, 46, tag + ' corner end');

  const el = es.find((e) => e.type === 'ellipse');
  near(el.cx, 80, tag + ' ellipse x'); near(el.cy, 20, tag + ' ellipse y');
  near(Math.hypot(el.mx, el.my), 12, tag + ' ellipse major'); near(el.ratio * 12, 6, tag + ' ellipse minor');
  near(Math.abs(Math.atan2(el.my, el.mx) * 180 / Math.PI) % 180, 30, tag + ' ellipse turned 30');

  // the path: one spline, ends and end tangents exact
  const sp = es.find((e) => e.type === 'spline');
  ok(!!sp && valid(sp), tag + ' path is one valid spline');
  const [a, b] = domain(sp);
  const P = (u) => pointAt(sp, u);
  near(P(a).x, 0, tag + ' start x'); near(P(a).y, 50, tag + ' start y'); near(P(b).x, 20, tag + ' end x'); near(P(b).y, 42, tag + ' end y');
  near(P(1).x, 10, tag + ' joint 1'); near(P(2).x, 20, tag + ' joint 2'); near(P(2).y, 50, tag + ' joint 2 y');
  const h = 1e-6;
  const dir = (u, s) => { const p = P(u), q = P(u + s * h); return [(q.x - p.x) / (s * h), (q.y - p.y) / (s * h)]; };
  near(dir(a, 1)[1] / dir(a, 1)[0], 5 / 2, tag + ' start tangent', 1e-3);
  near(dir(1, -1)[1] / dir(1, -1)[0], -5 / 3, tag + ' tangent arriving at joint 1');
  near(dir(1, 1)[1] / dir(1, 1)[0], -5 / 3, tag + ' tangent leaving joint 1');
  near(dir(2, -1)[1] / dir(2, -1)[0], 5 / 3, tag + ' tangent arriving at joint 2');
  near(P(0.5).x, 0.125 * 0 + 0.375 * 2 + 0.375 * 7 + 0.125 * 10, tag + ' mid of the first Bezier x');
  near(P(0.5).y, 50 + 0.75 * 5, tag + ' mid of the first Bezier y');
  near(P(2.5).x, 20, tag + ' straight part x'); near(P(2.5).y, 46, tag + ' straight part mid');

  // the group: two 4 × 4 squares, scaled 2 and moved to (50, 60); the second takes the first's lists by id in .lbrn2
  const squares = es.filter((e) => e.type === 'poly' && e.pts.length === 4 && !e.pic);
  ok(squares.length === 2 && squares.every((e) => e.closed), tag + ' two squares');
  near(Math.min(...squares[0].pts.map((p) => p.x)), 46, tag + ' square 1 left'); near(Math.max(...squares[0].pts.map((p) => p.y)), 64, tag + ' square 1 top');
  near(Math.min(...squares[1].pts.map((p) => p.x)), 66, tag + ' square 2 left');
  const g = listGroups(doc);
  ok(g.size === 1 && [...g.values()][0].ids.length === 2, tag + ' one group of two');

  const tx = es.find((e) => e.type === 'text');
  ok(tx && tx.s === 'Hello & welcome' && tx.font === 'Arial' && tx.ha === 'center' && tx.va === 'middle', tag + ' text', JSON.stringify(tx));
  near(tx.h, 8, tag + ' text height'); near(tx.x, 30, tag + ' text x'); near(tx.y, 80, tag + ' text y');

  const pic = es.find((e) => e.type === 'insert');
  near(pic.x, 84, tag + ' picture x'); near(pic.y, 57, tag + ' picture y');
  const inp = drawingInput(doc, { gray: (rec, p) => ({ pw: p.w, ph: p.h, gray: new Uint8Array(p.w * p.h) }) });
  near(inp.pictures[0]?.w ?? 0, 12, tag + ' picture 12 wide'); near(inp.pictures[0]?.h ?? 0, 6, tag + ' picture 6 high');

  const job = doc.meta.laser;
  const L = Object.fromEntries(job.layers.map((l) => [l.name, l]));
  ok(L.C00.mode === 'cut' && L.C00.speed === 600 && L.C00.power === 80 && L.C00.passes === 1, tag + ' C00', JSON.stringify(L.C00));
  ok(L.C01.mode === 'fill' && L.C01.speed === 9000 && L.C01.power === 30 && L.C01.passes === 2 && L.C01.interval === 0.1, tag + ' C01', JSON.stringify(L.C01));
  ok(L.C02.mode === 'off' && L.C02.speed === 1200 && L.C02.power === 50, tag + ' C02 off', JSON.stringify(L.C02));
  ok(L.C02.kept?.mode === 'cut' && L.C02.kept.speed === 1200 && L.C02.kept.power === 50, tag + ' C02 keeps its cut operation', JSON.stringify(L.C02));
  ok(JSON.stringify(cleanJob(job)) === JSON.stringify(job), tag + ' the job is already clean');
  ok(d.skipped.some((s) => s.what === 'setting' && s.name === 'runBlower'), tag + ' runBlower listed as left out');
  ok([...doc.layers.get('C00') ? [1] : []].length === 1 && doc.layers.get('C01').color === 5, tag + ' layers made with colors');
}
const strip = (d) => JSON.stringify([d.entities, d.job, d.counts], (k, v) => (typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v)).replace(/\*ILBRN[a-z0-9-]+/g, 'P');
ok(strip(results[0]) === strip(results[1]), 'both forms give the same drawing');

// INSERT › File: the whole file as one block of the open drawing, the picture's block with it
{
  const into = new Doc(); into.load({ meta: { units: 'millimeters' } });
  const src = lbrnDrawing(results[1]);
  const plan = planCopy(into, src, { whole: 'job.lbrn2' });
  const r = into.change('INSERT', () => applyCopy(into, src, plan, 'rename'));
  const blk = into.blocks.get(r.name);
  ok(blk && blk.entities.length === 7 && [...into.blocks.keys()].some((n) => n.startsWith('*ILBRN')) && into.layers.has('C01'), 'inserted as a block with its picture and layers', blk?.entities.length);
}

// lists
ok(parseVertList('V10.5 20c0x1c0y2c1x3c1y4V-1 -2e1c0x1c1x1').length === 2 && !parseVertList('V1 2c0x1c1x1V3 4')[0].c0, 'packed vertices, dummy controls ignored');
ok(parseVertList('V1') === null && parsePrimList('Q0 1', 2) === null && parsePrimList('L0 1B1 2', 3).length === 2, 'unreadable lists are refused');
ok(parsePrimList('PrimPolyline', 3).length === 2 && parsePrimList('LineClosed', 3).length === 3, 'line forms');

// nested groups and a rounded rectangle stretched unevenly (exact rational spline)
const wrap = (body) => `<LightBurnProject FormatVersion="1">${body}</LightBurnProject>`;
const nested = readLbrn(wrap('<Shape Type="Group"><XForm>1 0 0 1 100 0</XForm><Children><Shape Type="Group"><XForm>0 1 -1 0 0 10</XForm><Children><Shape Type="Rect" CutIndex="3" W="2" H="4" Cr="0"><XForm>1 0 0 1 5 0</XForm></Shape></Children></Shape></Children></Shape>'));
const q = nested.entities[0];
near(Math.min(...q.pts.map((p) => p.x)), 98, 'nested x'); near(Math.max(...q.pts.map((p) => p.y)), 16, 'nested y');
ok(q.xd.CADCRAFT_GROUP.length === 6 && nested.layers[0].name === 'C03' && nested.skipped.some((s) => s.what === 'nosetting'), 'two groups, a layer without settings');
const st = readLbrn(wrap('<Shape Type="Rect" CutIndex="0" W="10" H="10" Cr="2"><XForm>3 0 0 1 0 0</XForm></Shape>')).entities[0];
ok(st.type === 'spline' && st.degree === 2 && valid(st), 'stretched rounded rectangle');
{
  const [a, b] = domain(st);
  let worst = 0, box = [0, 0];
  for (let i = 0; i <= 400; i++) {
    const p = pointAt(st, a + ((b - a) * i) / 400), x = p.x / 3, y = p.y;
    box = [Math.max(box[0], Math.abs(p.x)), Math.max(box[1], Math.abs(p.y))];
    const dx = Math.abs(x) - 3, dy = Math.abs(y) - 3;
    const dist = dx > 0 && dy > 0 ? Math.abs(Math.hypot(dx, dy) - 2) : Math.abs(Math.max(Math.abs(x), Math.abs(y)) - 5);
    worst = Math.max(worst, dist);
  }
  ok(worst < 1e-6, 'every point is on the stretched outline', worst);
  near(box[0], 15, 'stretched width');
}
// picture, offset fill, kerf and a sub layer
{
  const c = (type, kids, tag = 'CutSetting') => `<${tag} type="${type}">${kids}</${tag}>`;
  const v = (o) => Object.entries(o).map(([k, x]) => `<${k} Value="${x}"/>`).join('');
  const d = readLbrn(wrap(c('Image', v({ index: 0, maxPower: 40, minPower: 10, speed: 50, interval: 0.2, ditherMode: 'jarvis' }), 'CutSetting_Img')
    + c('Cut', v({ index: 1, maxPower: 60, speed: 5, kerf: -0.1, priority: 0 }) + `<SubLayer type="Scan">${v({ maxPower: 20, speed: 100 })}</SubLayer>`)
    + c('Offset Fill', v({ index: 2, maxPower: 25, speed: 80, priority: -1 }))));
  const [a, b, e] = cleanJob(d.job).layers;
  ok(a.mode === 'image' && a.minPower === 10 && a.interval === 0.2 && a.speed === 3000, 'picture layer', JSON.stringify(a));
  ok(b.mode === 'cut' && b.kerf === 0.2 && b.kerfSide === 'inside' && b.more?.[0]?.mode === 'fill' && b.more[0].speed === 6000, 'kerf and sub layer', JSON.stringify(b));
  ok(e.mode === 'offsetfill' && d.job.order?.[0] === 'C02' && d.skipped.some((q) => q.name === 'ditherMode'), 'offset fill, order, dither listed');
}

// a missing font: the outline kept in the file is drawn instead
const bk = wrap('<Shape Type="Text" CutIndex="0" Str="x" Font="Nope,1" H="5"><XForm>1 0 0 1 0 0</XForm><BackupPath Type="Path" CutIndex="0"><XForm>1 0 0 1 0 0</XForm><VertList>V0 0V1 0</VertList><PrimList>L0 1</PrimList></BackupPath></Shape>');
ok(readLbrn(bk, { hasFont: () => false }).entities[0].type === 'line', 'missing font → outline');
ok(readLbrn(bk, { hasFont: () => true }).entities[0].type === 'text', 'font there → text');

// refusals
const whole = sample(true);
throws(() => readLbrn(whole.slice(0, whole.length / 2)), 'lbrn.read', 'cut off in the middle');
throws(() => readLbrn(whole.replace('</LightBurnProject>', '')), 'lbrn.read', 'cut off before the end tag');
throws(() => readLbrn('<?xml version="1.0"?><svg xmlns="x"><rect/></svg>'), 'lbrn.kind', 'another kind of XML');
throws(() => readLbrn('not a file'), 'lbrn.read', 'not XML');

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
