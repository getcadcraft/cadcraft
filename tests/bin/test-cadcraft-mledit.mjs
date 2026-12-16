#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-mledit.mjs — the MLEDIT geometry (dev/mline-edit.js): crosses, tees, the corner, drawings without the mark,
 * refusals, and what a copy does to the mark.
 *
 *   node bin/test-cadcraft-mledit.mjs
 */
const DEV = new URL('../public_html/assets/apps/cadcraft/dev/', import.meta.url);
const M = await import(new URL('mline-edit.js', DEV));

let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } };

let nid = 0;
const poly = (pts, more = {}) => ({ id: ++nid, type: 'poly', layer: '0', closed: false, pts: pts.map(([x, y]) => ({ x, y, b: 0 })), ...more });
const mark = (list, id) => list.map((e) => M.withMarks(e, [{ id, n: list.length }]));
const r6 = (v) => Math.round(v * 1e6) / 1e6 + 0;
/** Every object as "x,y x,y …", direction made the same, sorted. */
const shape = (list) => list.map((e) => {
  const v = (e.type === 'line' ? [{ x: e.x1, y: e.y1 }, { x: e.x2, y: e.y2 }] : e.pts).map((p) => r6(p.x) + ',' + r6(p.y));
  const a = v.join(' '), b = v.slice().reverse().join(' ');
  return a < b ? a : b;
}).sort();
function apply(pool, r) {
  const map = new Map(pool.map((e) => [e.id, e]));
  for (const [id, e] of r.update) map.set(id, e);
  for (const id of r.remove) map.delete(id);
  for (const e of r.add) { const x = { ...e, id: ++nid }; map.set(x.id, x); }
  return [...map.values()];
}
const run = (kind, pool, e1, p1, e2, p2) => M.planMledit(kind, { e: e1, point: { x: p1[0], y: p1[1] } }, { e: e2, point: { x: p2[0], y: p2[1] } }, pool);
const same = (got, want, m) => { const a = JSON.stringify(shape(got)), b = JSON.stringify(shape(want.map((w) => poly(w)))); ok(a === b, m, a + ' want ' + b); };

// A: 2 lines left to right (y = ±1, x -20..20). B: 3 lines top to bottom (x = -2, 0, 2, y -20..20).
function setup(marked = true) {
  let A = [poly([[-20, 1], [20, 1]]), poly([[-20, -1], [20, -1]])];
  let B = [poly([[-2, 20], [-2, -20]]), poly([[0, 20], [0, -20]]), poly([[2, 20], [2, -20]])];
  if (marked) { A = mark(A, 'a'); B = mark(B, 'b'); }
  return { A, B, pool: [...A, ...B] };
}
const Bwhole = [[[-2, 20], [-2, -20]], [[0, 20], [0, -20]], [[2, 20], [2, -20]]];
const Acut = [[[-20, 1], [-2, 1]], [[2, 1], [20, 1]], [[-20, -1], [-2, -1]], [[2, -1], [20, -1]]];

for (const marked of [true, false]) {
  const how = marked ? 'marked' : 'no mark';
  {
    const { A, B, pool } = setup(marked);
    ok(M.runOf(A[0], pool).length === 2 && M.runOf(B[1], pool).length === 3 && M.runOf(B[0], pool).length === 3, how + ': one pick takes the run');
    const out = apply(pool, run('CC', pool, A[0], [-10, 1], B[1], [0, 10]));
    same(out, [...Acut, ...Bwhole], how + ': closed cross');
    ok(out.filter((e) => M.marksOf(e).length).length >= 4, how + ': the pieces carry a mark');
    // one pick still takes the broken run
    const piece = out.find((e) => e.pts[0].x === -20 && e.pts[0].y === 1);
    ok(M.runOf(piece, out).length === 4, how + ': a broken run is still one', M.runOf(piece, out).length);
  }
  {
    const { A, B, pool } = setup(marked);
    same(apply(pool, run('OC', pool, A[0], [-10, 1], B[0], [-2, 10])), [...Acut, [[0, 20], [0, -20]], [[-2, 20], [-2, 1]], [[-2, -1], [-2, -20]], [[2, 20], [2, 1]], [[2, -1], [2, -20]]], how + ': open cross');
  }
  {
    const { A, B, pool } = setup(marked);
    same(apply(pool, run('MC', pool, A[1], [-10, -1], B[2], [2, 10])), [[[0, 20], [0, -20]],
      [[-20, 1], [-2, 1], [-2, 20]], [[2, 20], [2, 1], [20, 1]], [[-20, -1], [-2, -1], [-2, -20]], [[2, -20], [2, -1], [20, -1]]], how + ': merged cross, four L corners');
  }
}

// a stem (2 lines, y = ±1) coming from the left and ending inside B
for (const [end, label] of [[2, 'ends at the far line'], [0, 'ends in the middle'], [-3, 'ends short'], [8, 'runs through']]) {
  const A = mark([poly([[-20, 1], [end, 1]]), poly([[-20, -1], [end, -1]])], 's'), { B } = setup(), pool = [...A, ...B];
  same(apply(pool, run('CT', pool, A[0], [-10, 1], B[1], [0, 10])), [[[-20, 1], [-2, 1]], [[-20, -1], [-2, -1]], ...Bwhole], 'closed tee, stem ' + label);
  same(apply(pool, run('OT', pool, A[0], [-10, 1], B[1], [0, 10])), [[[-20, 1], [-2, 1]], [[-20, -1], [-2, -1]], [[0, 20], [0, -20]], [[2, 20], [2, -20]], [[-2, 20], [-2, 1]], [[-2, -1], [-2, -20]]], 'open tee, stem ' + label);
  same(apply(pool, run('MT', pool, A[0], [-10, 1], B[1], [0, 10])), [[[-20, 1], [-2, 1], [-2, 20]], [[-20, -1], [-2, -1], [-2, -20]], [[0, 20], [0, -20]], [[2, 20], [2, -20]]], 'merged tee, stem ' + label);
}
{ // merged tee of 3 on 3: the stem's middle line goes on to the through run's middle line
  const A = mark([poly([[-20, 1], [2, 1]]), poly([[-20, 0], [2, 0]]), poly([[-20, -1], [2, -1]])], 's'), { B } = setup(), pool = [...A, ...B];
  same(apply(pool, run('MT', pool, A[1], [-10, 0], B[1], [0, 10])), [[[-20, 1], [-2, 1], [-2, 20]], [[-20, -1], [-2, -1], [-2, -20]], [[-20, 0], [0, 0]], [[0, 20], [0, -20]], [[2, 20], [2, -20]]], 'merged tee 3 on 3');
}

// corner: A comes from the left and ends a little past B; B comes from the top and ends a little past A
{
  const A = mark([poly([[-20, 1], [4, 1]]), poly([[-20, -1], [4, -1]])], 'a'), B = mark([poly([[-1, 20], [-1, -4]]), poly([[1, 20], [1, -4]])], 'b'), pool = [...A, ...B];
  const out = apply(pool, run('CO', pool, A[0], [-10, 1], B[0], [-1, 10]));
  same(out, [[[-20, -1], [1, -1], [1, 20]], [[-20, 1], [-1, 1], [-1, 20]]], 'corner: each line meets its partner, leftovers gone');
  ok(out.every((e) => M.marksOf(e).length === 2), 'a joined corner belongs to both runs');
  const short = mark([poly([[-20, 1], [-2, 1]]), poly([[-20, -1], [-2, -1]])], 'a'), p2 = [...short, ...B];
  same(apply(p2, run('CO', p2, short[0], [-10, 1], B[0], [-1, 10])), [[[-20, -1], [1, -1], [1, 20]], [[-20, 1], [-1, 1], [-1, 20]]], 'corner: a short run is lengthened');
  const red = [A[0], A[1], ...B.map((e) => ({ ...e, color: 1 }))];
  ok(apply(red, run('CO', red, red[0], [-10, 1], red[2], [-1, 10])).length === 4, 'different colors: the pieces meet but stay apart');
}
{ // corner 3 against 2
  const A = [poly([[-20, 1], [4, 1]]), poly([[-20, 0], [4, 0]]), poly([[-20, -1], [4, -1]])], B = [poly([[-1, 20], [-1, -4]]), poly([[1, 20], [1, -4]])], pool = [...A, ...B];
  same(apply(pool, run('CO', pool, A[0], [-10, 1], B[0], [-1, 10])), [[[-20, -1], [1, -1], [1, 20]], [[-20, 0], [-1, 0], [-1, 20]], [[-20, 1], [-1, 1]]], 'corner of 3 and 2 lines');
}

// refusals
{
  const { A, B, pool } = setup();
  const far = mark([poly([[40, 20], [40, -20]]), poly([[42, 20], [42, -20]])], 'f');
  ok(run('CC', [...pool, ...far], A[0], [-10, 1], far[0], [40, 0]).error === 'nocross', 'two runs that do not meet');
  ok(run('CO', [...pool, ...far], A[0], [-10, 1], far[0], [40, 0]).error === 'nocross', 'no corner when they do not meet');
  ok(run('CC', pool, A[0], [-10, 1], A[1], [10, -1]).error === 'same', 'the same multiline twice');
  ok(run('CC', pool, A[0], [-10, 1], A[0], [10, 1]).error === 'same', 'the same line twice');
  const arc = [poly([[-20, 8], [20, 8]]), poly([[-20, 10], [20, 10]])]; arc[0].pts[0].b = 0.3;
  const m = mark(arc, 'c');
  ok(run('CC', [...pool, ...m], m[0], [-10, 8], B[0], [-2, 0]).error === 'arc', 'a run with an arc is refused');
  ok(run('CC', [...pool, ...m], A[0], [-10, 1], m[0], [-10, 8]).error === 'arc', 'an arc run picked second, its chord parallel to the first');
  ok(run('CT', pool, A[0], [-10, 1], { id: 999, type: 'circle' }, [0, 0]).error === 'type', 'not a line');
  const done = apply(pool, run('CC', pool, A[0], [-10, 1], B[1], [0, 10]));
  ok(run('CC', done, done.find((e) => e.id === A[0].id), [-10, 1], done.find((e) => e.id === B[0].id), [-2, 10]).error === 'nocross', 'a crossing already broken');
}
{ // a run crossing the same run twice: the crossing nearest the picks
  const U = mark([poly([[-6, 20], [-6, -10], [6, -10], [6, 20]]), poly([[-5, 20], [-5, -9], [5, -9], [5, 20]])], 'u'), A = mark([poly([[-20, 1], [20, 1]]), poly([[-20, -1], [20, -1]])], 'a');
  const pool = [...A, ...U], out = apply(pool, run('CC', pool, A[0], [8, 1], U[0], [6, 6]));
  same(out.filter((e) => e.pts[0].y === e.pts[1].y && Math.abs(e.pts[0].y) === 1), [[[-20, 1], [5, 1]], [[6, 1], [20, 1]], [[-20, -1], [5, -1]], [[6, -1], [20, -1]]], 'twice crossed: the one by the pick');
}
{ // a closed run is opened where it is crossed
  const box = mark([poly([[0, 10], [20, 10], [20, -10], [0, -10]], { closed: true }), poly([[1, 9], [19, 9], [19, -9], [1, -9]], { closed: true })], 'x');
  const A = mark([poly([[-20, 1], [10, 1]]), poly([[-20, -1], [10, -1]])], 'a'), pool = [...A, ...box];
  const r = run('OC', pool, box[0], [0, 5], A[0], [-10, 1]);
  const out = r.error ? [] : apply(pool, r);
  ok(!r.error && out.filter((e) => M.marksOf(e)[0].id === 'x').every((e) => !e.closed), 'closed run: opened at the crossing', r.error);
}
{ // one line as a multiline of one line, and lines that are not a multiline
  const one = poly([[0, 20], [0, -20]]), { A } = setup(false), pool = [...A, one, poly([[30, 20], [30, -20]])];
  ok(M.runOf(one, pool).length === 1, 'a far parallel line is not part of the run');
  same(apply(pool, run('CC', pool, one, [0, 10], A[0], [-10, 1])).filter((e) => e.pts[0].x === 0), [[[0, 20], [0, 1]], [[0, -1], [0, -20]]], 'a single line broken across a run');
}
{ // large coordinates and a slanted crossing stay exact
  const T = ([x, y]) => [5e6 + x * Math.cos(0.3) - y * Math.sin(0.3), 3e6 + x * Math.sin(0.3) + y * Math.cos(0.3)];
  const L = (a, b) => poly([T(a), T(b)]);
  const A = [L([-20, 1], [20, 1]), L([-20, -1], [20, -1])], B = [L([-12, -20], [12, 20]), L([-10, -20], [14, 20])], pool = [...A, ...B];
  const r = run('MC', pool, A[0], T([-10, 1]), B[0], T([-6, -10]));
  ok(!r.error && apply(pool, r).length === 4 && apply(pool, r).every((e) => e.pts.length === 3), 'slanted merged cross far from the origin', r.error || '');
}

// ---- the commands, undo, BREAK, COPY and the files
{
  const fs = await import('node:fs');
  const load = (f) => import(new URL(f, DEV).href);
  const I18n = await load('i18n.js');
  I18n.init({ strings: JSON.parse(fs.readFileSync(new URL('lang/en.json', DEV), 'utf8')) });
  const G = await load('geom.js'), { Doc } = await load('doc.js'), { Engine } = await load('commands.js');
  await load('mline-cmd.js'); await load('mledit-cmd.js');
  const doc = new Doc(), log = [];
  const host = { cursor: { x: 0, y: 0 }, selection: new Set(), shift: false, print: (s) => log.push(s), prompt: () => {},
    setSelection: (s) => { host.selection = new Set(s); }, preview: () => {},
    pickAt: (p) => { let best = null, bd = 0.3; for (const e of doc.all()) { const d = G.distToEntity(e, p, doc.blocks); if (d < bd) { bd = d; best = e.id; } } return best; },
    pickWindow: () => [], zoomExtents: () => {}, zoomWindow: () => {} };
  const eng = new Engine(doc, host), tick = () => new Promise((r) => setTimeout(r, 0));
  const type = async (...lines) => { for (const l of lines) { eng.text(l); await tick(); } };
  const click = async (x, y) => { eng.click({ x, y }); await tick(); };
  await type('MLINE', 'S', '2', '-20,0', '20,0', '');
  await type('MLINE', 'L', '3', 'S', '4', '0,20', '0,-20', '');
  ok(doc.all().length === 5 && new Set(doc.all().map((e) => M.marksOf(e)[0]?.id)).size === 2, 'MLINE marks each run', doc.all().length);
  const before = JSON.stringify(shape(doc.all()));
  await type('MLEDIT', 'CC');
  await click(-10, 1);
  ok(host.selection.size === 2, 'the first run is shown', host.selection.size);
  await click(-2, 10);
  ok(doc.all().length === 7, 'MLEDIT closed cross', doc.all().length + ' ' + log.slice(-2).join(' / '));
  await type('');
  ok(!eng.waiting, 'Enter ends MLEDIT');
  await type('U');
  ok(JSON.stringify(shape(doc.all())) === before, 'one undo step takes the cross back');
  await type('MLEDIT', 'OC'); await click(-10, 1); await click(-2, 10); await type('');
  ok(doc.all().length === 4 + 1 + 4, 'open cross', doc.all().length);
  const files = [];
  const { writeDxf, readDxf } = await load('dxf.js'), { writeDxf2000 } = await load('dxf2000.js'), { saveDwg } = await load('dwg-save.js'), { readDwg } = await load('dwg/read.js'), { importDwg } = await load('dwg-import.js');
  files.push(['DXF R12', () => readDxf(writeDxf(doc).text)], ['DXF 2000', () => readDxf(writeDxf2000(doc).text)], ['DWG 2018', () => importDwg(readDwg(saveDwg(doc, { version: '2018' }).bytes), { versionTag: 'x' })]);
  const count = (d) => d.all().reduce((m, e) => { const k = M.marksOf(e)[0]?.id; return m.set(k, (m.get(k) || 0) + 1); }, new Map());
  for (const [name, read] of files) {
    const back = new Doc(); back.load(read());
    ok(JSON.stringify([...count(back)].sort()) === JSON.stringify([...count(doc)].sort()), name + ': the marks come back', JSON.stringify([...count(back)]));
    const piece = back.all().find((e) => e.type === 'poly' && Math.min(...e.pts.map((p) => p.x)) < -15);
    ok(M.runOf(piece, back.all()).length === 4, name + ': one pick takes the broken run', M.runOf(piece, back.all()).length);
  }
  await type('U');
  const line = doc.all()[0], n = M.marksOf(line)[0].id;
  await type('BR'); await click(-10, line.pts[0].y); await type('F', '-12,' + line.pts[0].y, '-8,' + line.pts[0].y);
  ok(doc.all().filter((e) => M.marksOf(e)[0].id === n).length === 3, 'BREAK keeps the mark on both pieces', doc.all().filter((e) => M.marksOf(e)[0].id === n).length);
  await type('U');
  host.selection = new Set(doc.all().filter((e) => M.marksOf(e)[0].id === n).map((e) => e.id));
  await type('COPY', '0,0', '0,8', '');
  const ids = count(doc);
  ok(ids.size === 3 && ids.get(n) === 2, 'a copy is a multiline of its own', JSON.stringify([...ids]));
}

console.log(`mledit: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
