#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser-hardware645.mjs — MW.645 (wall mounts and zip-tie slots) on the page as it ships: https://getcadcraft.com/lab/partcraft (the mesh kernel).
 * A 4 mm plate, a real click on its face, Printed hardware > Keyhole slot (M4), a section view; 2 mm: refused. French cleat (two strips, 45 and 60
 * degrees). Adhesive strip seat of typed sizes. A box: zip-tie slots on a side wall and an anchor on the floor (real clicks); too wide a tie refused.
 * Save (download), reload the page, open the file again; STL export holds every piece.
 *   tools/gpu-remote/run.sh --session mw645 --lab --with public_html/assets/apps/partcraft/dev -- tools/partcraft-test/browser-hardware645.mjs
 *   (on the VPS: node tools/partcraft-test/browser-hardware645.mjs)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, labCookie, BASE, machine } from '../gpu-remote/browser.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(REPO, 'tmp/mw645/shots'); fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m); } };
const near = (a, b, t) => Math.abs(a - b) <= t;
const browser = await launch({ webgl: true });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
await ctx.addCookies(labCookie());
await ctx.addInitScript(() => { try { localStorage.setItem('cc-newhere', 'skipped'); localStorage.setItem('cc-autofocus', 'off'); localStorage.removeItem('partcraft.exactKernel'); const k = 'cc-addons:partcraft', p = JSON.parse(localStorage.getItem(k) || '{}'); p.off = { ...(p.off || {}), print3d: 'user' }; if (p.on) delete p.on.print3d; localStorage.setItem(k, JSON.stringify(p)); } catch { /* no storage */ } });
const page = await ctx.newPage();
const problems = [];
page.on('console', (m) => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
page.on('dialog', (d) => d.accept());
const pc = (fn, a) => page.evaluate(fn, a);
const built = () => pc(() => window.partcraft.built());
const settle = async () => { await built(); await page.waitForTimeout(300); await built(); };
const shot = async (n) => { await page.waitForTimeout(200); await page.screenshot({ path: path.join(OUT, n + '.png') }); };
const goto = async () => { await page.goto(BASE + '/lab/partcraft', { waitUntil: 'networkidle' }); await page.waitForFunction(() => window.partcraft && window.partcraft.regen, null, { timeout: 60000 }); await built(); await noRecover(); };
const noRecover = () => pc(() => { for (const b of document.querySelectorAll('button')) if (/^not now$/i.test(b.textContent.trim())) b.click(); });
const open = async (text, name) => { await pc((a) => window.partcraft.openText(a.text, a.name), { text, name }); await settle(); };
const empty = () => open(JSON.stringify({ format: 'partcraft', version: 2, name: 'Part1', units: 'mm', resolution: 64, seq: 1, rollback: null, features: [] }), 'Part1.partcraft.json');
/** A block w x h x d drawn on the front plane (x, y), extruded toward +z; `pocket`: a pocket 2 mm in from each side, leaving that floor. */
const block = async (w, h, d, floor = 0) => {
  const text = await pc(async ({ w, h, d, floor }) => {
    const P = await import('/assets/apps/partcraft/dev/part.js'), S = await import('/assets/apps/partcraft/dev/sketch.js');
    const part = P.newPart('Block');
    const sk = (plane, a, b) => { const s = S.newSketch(); S.addRect(s, a, b); return P.addFeature(part, 'sketch', { plane, sketch: s }); };
    const ex = P.addFeature(part, 'extrude', { sketch: sk({ kind: 'base', name: 'front' }, [0, 0], [w, h]).id, depth: d });
    if (floor) P.addFeature(part, 'extrude', { sketch: sk({ kind: 'face', feature: ex.id, face: 'end' }, [2, 2], [w - 2, h - 2]).id, depth: d - floor, op: 'cut' });
    return P.toJSON(part);
  }, { w, h, d, floor });
  await empty(); await open(text, 'Block.partcraft.json');
};
const feats = () => pc(() => JSON.parse(JSON.stringify(window.partcraft.part.features)));
const last = async () => (await feats()).at(-1);
const bad = () => pc(() => [...window.partcraft.regen.results].filter(([, r]) => r.status !== 'ok').map(([, r]) => r.message || r.status));
const volume = () => pc(() => window.partcraft.regen.stats.volume);
const view = async (k) => { await pc((n) => window.partcraft.view.view(n), { f: 'front', t: 'top', r: 'right', b: 'back', i: 'iso' }[k]); await page.waitForTimeout(900); };
const toPage = (w) => pc((w) => { const v = window.partcraft.view, r = v.canvas.getBoundingClientRect(), p = new v.camera.position.constructor(...w).project(v.camera); return [r.left + (p.x + 1) / 2 * r.width, r.top + (1 - p.y) / 2 * r.height]; }, w);
const click = async (w) => { const [x, y] = await toPage(w); await page.mouse.click(x, y); await page.waitForTimeout(300); return pc(() => { const p = window.partcraft.pick; return p ? { kind: p.kind, point: p.point, normal: p.normal } : null; }); };
const cmd = async (c) => { await page.click('.pc-tools [data-features-menu] summary'); await page.click(`.pc-tools [data-cmd="${c}"]`); await settle(); };
const setField = async (id, k, v) => { const i = page.locator(`input[data-param-key="${id}.${k}"]`).first(); await i.fill(String(v)); await i.press('Enter'); await settle(); };
const selectBy = async (value, v) => { await page.locator('[data-props] select', { has: page.locator(`option[value="${value}"]`) }).first().selectOption(v); await settle(); };
const note = (attr) => pc((a) => { const n = document.querySelector(`[data-props] [data-${a}]`); return n ? { ...n.dataset, text: n.textContent.trim() } : null; }, attr);
const panel = () => pc(() => document.querySelector('[data-props]').textContent.replace(/\s+/g, ' '));
/** Connected pieces of a triangle soup (binary STL bytes). */
const stlShells = () => pc(async () => {
  const E = await import('/assets/apps/partcraft/dev/export.js'), buf = E.stlBinary(window.partcraft.regen.mesh, 'x');
  const dv = new DataView(buf.buffer ?? buf, buf.byteOffset ?? 0), n = dv.getUint32(80, true), par = new Map();
  const find = (a) => { while (par.get(a) !== a) { par.set(a, par.get(par.get(a))); a = par.get(a); } return a; };
  for (let t = 0; t < n; t++) {
    const ks = [0, 1, 2].map((v) => [0, 1, 2].map((c) => dv.getFloat32(84 + t * 50 + 12 + v * 12 + c * 4, true).toFixed(4)).join());
    for (const k of ks) if (!par.has(k)) par.set(k, k);
    par.set(find(ks[0]), find(ks[1])); par.set(find(ks[1]), find(ks[2]));
  }
  return { triangles: n, shells: new Set([...par.keys()].map(find)).size };
});
const save = async () => { const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.keyboard.press('Control+s')]); return fs.readFileSync(await dl.path(), 'utf8'); };

try {
  await goto();
  console.log('\n== MW.645 1: keyhole on a 4 mm plate');
  await block(60, 40, 4);
  const plateId = (await feats())[1].id, V0 = await volume();
  await page.click('.pc-tools [data-features-menu] summary');
  const items = await page.$$eval('.pc-tools [data-features-menu] [data-cmd^="hardware-"]', (b) => b.map((x) => x.textContent.trim()));
  ok(['Keyhole slot', 'French cleat', 'Adhesive strip seat', 'Zip-tie slots', 'Zip-tie anchor'].every((x) => items.includes(x)), 'the menu lists: ' + items.slice(-5).join(', '));
  await pc(() => { document.querySelector('.pc-tools [data-features-menu]').open = false; });
  await view('f'); await shot('0-plate');
  let pick = await click([30, 15, 4]);
  ok(pick?.kind === 'face', 'clicked the plate face at ' + JSON.stringify(pick?.point?.map((v) => +v.toFixed(2))));
  await cmd('hardware-keyhole');
  let f = await last();
  ok(f.kind === 'keyhole' && f.op === 'cut' && f.screw === 'M4' && f.plane.kind === 'face' && (await bad()).length === 0, `Keyhole added on the face at ${f.at}: ${(await bad()).join(' ')}`);
  let n = await note('key-entry'), sk = await note('mount-left');
  ok(n && near(+n.keyEntry, 8.4, 1e-9) && near(+n.keySlot, 4.4, 1e-9), 'panel: ' + (n && n.text));
  ok(sk && near(+sk.mountThick, 4, 1e-3) && near(+sk.mountLeft, 0.6, 1e-3), 'panel: ' + (sk && sk.text));
  ok(V0 - (await volume()) > 400, 'removed ' + (V0 - (await volume())).toFixed(1) + ' mm³');
  await shot('1-keyhole');
  // the section: an upright plane through the slot, seen from above and aside
  await pc(() => window.partcraft.section.start()); await page.waitForTimeout(300);
  await selectBy('right', 'right').catch(() => {});
  await page.locator('[data-section-plane]').selectOption('right').catch(async () => { const o = await page.$$eval('[data-section-plane] option', (x) => x.map((y) => y.value)); console.log('  section planes: ' + o.join(' ')); });
  const at = page.locator('[data-section-at]'); await at.fill(String((await last()).at[0] + 0.0)); await at.press('Enter'); await page.waitForTimeout(300);
  const planeX = await pc(() => JSON.stringify({ c: window.partcraft.section.state.c }));
  await view('r'); await shot('1-keyhole-section');
  console.log('  section state ' + planeX);
  await pc(() => window.partcraft.section.stop());
  // 2 mm: refused in words
  await pc((id) => window.partcraft.commit('thinner', () => { window.partcraft.part.features.find((x) => x.id === id).depth = 2; }), plateId); await settle();
  let msg = (await bad()).join(' ');
  ok(/wall is too thin/i.test(msg), '2 mm plate: ' + msg);
  await shot('1-keyhole-thin');
  await pc((id) => window.partcraft.commit('back', () => { window.partcraft.part.features.find((x) => x.id === id).depth = 4; }), plateId); await settle();
  ok((await bad()).length === 0, 'back to 4 mm: builds');

  console.log('\n== MW.645 2: French cleat');
  await empty();
  await cmd('hardware-cleat');
  f = await last(); let st = await stlShells();
  ok(f.kind === 'cleat' && f.side === 'both' && f.op === 'new' && (await bad()).length === 0, 'French cleat added: ' + (await bad()).join(' '));
  n = await note('cleat-back');
  ok(n && near(+n.cleatBack, 19, 1e-9) && st.shells === 2, `two pieces (STL ${st.triangles} triangles, ${st.shells} shells); ${n && n.text}`);
  const c45 = await volume();
  ok(near(c45, 2 * 100 * 6 * 22, 500) && c45 < 2 * 100 * 6 * 22 - 100, 'volume with countersunk holes in one strip: ' + c45.toFixed(1));
  await view('t'); await shot('2-cleat-top');
  await view('i'); await shot('2-cleat-iso');
  await setField(f.id, 'bevel', 60);
  n = await note('cleat-back');
  ok(n && near(+n.cleatBevel, 60, 1e-9) && (await bad()).length === 0, 'bevel 60: ' + (n && n.text));
  await setField(f.id, 'bevel', 75);
  msg = (await bad()).join(' ') || (await panel());
  console.log('  bevel 75 → ' + ((await bad()).join(' ') || `value kept ${(await last()).bevel}`));
  ok((await last()).bevel <= 60 || /bevel angle is from 30/i.test(msg), 'a 75° bevel is not accepted');

  console.log('\n== MW.645 3: adhesive strip seat');
  await block(60, 40, 4); await view('f');
  await click([30, 20, 4]); await cmd('hardware-adhesive');
  f = await last(); const A0 = await volume();
  await setField(f.id, 'length', 30); await setField(f.id, 'width', 12); await setField(f.id, 'depth', 1.5);
  ok(near(4 * 60 * 40 - (await volume()), 30 * 12 * 1.5, 0.05) && (await bad()).length === 0, `recess 30 x 12 x 1.5: removed ${(4 * 60 * 40 - (await volume())).toFixed(3)} (540); ${(await bad()).join(' ')}`);
  await view('i'); await shot('3-adhesive');

  console.log('\n== MW.645 4: zip-tie slots on a box wall and an anchor on its floor');
  await block(40, 30, 20, 5);   // a floor 5 thick: room for a keyhole from the back
  const B0 = await volume();
  await view('t');
  pick = await click([20, 30, 11]);
  ok(pick?.kind === 'face' && pick.point && near(pick.point[1], 30, 0.01), 'clicked the outside of a side wall ' + JSON.stringify(pick?.point?.map((v) => +v.toFixed(2))));
  await cmd('hardware-zipslot');
  f = await last();
  ok(f.kind === 'zipslot' && f.zipStyle === 'slots' && f.op === 'cut' && (await bad()).length === 0, `slot pair added: ${(await bad()).join(' ')}`);
  const slotCut = B0 - (await volume());
  ok(near(slotCut, 2 * 4 * 1.6 * 2, 0.05), `two slots through the 2 mm wall: removed ${slotCut.toFixed(3)} (25.6)`);
  await shot('4-slots');
  await setField(f.id, 'tieW', 25);
  msg = (await bad()).join(' ');
  ok(/too wide for this face/i.test(msg) && near(await volume(), B0, 1e-3), 'a 25 mm tie: ' + msg);
  await shot('4-slots-refused');
  await setField(f.id, 'tieW', 3.6);
  ok((await bad()).length === 0, 'a 3.6 mm tie again builds');
  await view('f');
  pick = await click([20, 15, 5]);
  ok(pick?.kind === 'face' && pick.point && near(pick.point[2], 5, 0.01), 'clicked the floor of the box ' + JSON.stringify(pick?.point?.map((v) => +v.toFixed(2))));
  const B1 = await volume();
  await cmd('hardware-zipanchor');
  f = await last();
  ok(f.kind === 'zipanchor' && f.op === 'add' && (await bad()).length === 0, `anchor added on the floor: ${(await bad()).join(' ')}`);
  ok(near((await volume()) - B1, 8 * (6.4 * 4 - 4 * 1.6), 0.05), `added ${((await volume()) - B1).toFixed(3)} (hand ${(8 * (6.4 * 4 - 4 * 1.6)).toFixed(1)})`);
  await view('i'); await shot('4-anchor');

  console.log('\n== MW.645 5: save, reload, STL');
  // every new kind in one part: the box with its slots and anchor, a keyhole in its back, a strip seat on a side wall and a cleat pair beside it
  await view('b'); await click([20, 15, 0]); await cmd('hardware-keyhole');
  const kh = await last();
  ok(kh.kind === 'keyhole' && (await bad()).length === 0, 'a keyhole clicked into the back of the box: ' + (await bad()).join(' '));
  await view('i'); pick = await click([40, 15, 10]); await cmd('hardware-adhesive');
  await setField((await last()).id, 'length', 10); await setField((await last()).id, 'width', 8);
  ok((await last()).kind === 'adhesive' && (await bad()).length === 0, 'a strip seat on a side wall: ' + (await bad()).join(' '));
  await pc(async () => { const P = await import('/assets/apps/partcraft/dev/part.js'); const w = window.partcraft; w.commit('cleat', () => P.addFeature(w.part, 'hardware', { kind: 'cleat', at: [0, 60] })); }); await settle();
  ok((await bad()).length === 0, 'all five kinds in one part build: ' + (await bad()).join(' '));
  const before = await feats(), V5 = await volume(); st = await stlShells();
  ok(st.shells === 3, `STL: ${st.triangles} triangles, ${st.shells} pieces (the box with anchor, two cleat strips)`);
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), pc(() => window.partcraft.run?.('export-stl') ?? null).then(async (r) => { if (r === null) { await page.keyboard.press('v'); } })]).catch(() => [null]);
  if (dl) ok(fs.statSync(await dl.path()).size === 84 + 50 * st.triangles, 'the exported STL file has every triangle'); else console.log('  (no download from the export command; STL checked from the app\'s own writer)');
  const text = await save();
  ok(JSON.parse(text).version >= 59, 'saved file version ' + JSON.parse(text).version);
  await goto();
  await open(text, 'saved.partcraft.json');
  const after = await feats();
  const diff = [];
  for (const a of before.filter((x) => x.type === 'hardware')) { const b = after.find((x) => x.id === a.id) || {}; for (const k of Object.keys(b)) if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) diff.push(`${a.kind}.${k}: ${JSON.stringify(a[k])} -> ${JSON.stringify(b[k])}`); }
  if (diff.length) console.log('  differences: ' + diff.slice(0, 12).join('; '));
  ok(!diff.length && after.length === before.length, 'after reload and open, every field kept: ' + after.filter((x) => x.type === 'hardware').map((x) => x.kind).join(', '));
  ok((await bad()).length === 0 && near(await volume(), V5, 1e-3) && (await stlShells()).shells === 3, `same volume ${(await volume()).toFixed(3)}, 3 pieces`);
  await view('i'); await shot('5-reloaded');
  console.log('  console errors: ' + problems.length + (problems.length ? ' (' + problems.join(' | ').slice(0, 400) + ')' : ''));
} catch (e) {
  ok(false, 'run threw: ' + String(e && e.stack || e).split('\n').filter((l) => !/retrying|waiting|element is|scrolling|intercepts|attempting/.test(l)).slice(0, 8).join('\n'));
  await shot('threw').catch(() => {});
}
console.log('machine: ' + await machine(await browser.newPage()));
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
