#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** s-3285, s-3287, s-3289, s-3253 in Node (the lab build's engine): setting names, SETVAR, 'ZOOM / 'PAN inside a command, @, M2P,
 *  -LAYER, typed picks, Did you mean. The page side (clickable options, the command line's Enter) is browser-cmdline-1223b.mjs. */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const APP = path.join(ROOT, 'public_html/assets/apps/cadcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const G = await load('geom.js');
const { Doc } = await load('doc.js');
const { Engine, commandList, lookup } = await load('commands.js');
await load('drawvars-cmd.js');
const CL = await load('cmdline-cmds.js');
await load('layerline-cmd.js');
const M = await load('cmdmatch.js');

let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (extra !== '' ? ' - ' + extra : '')); } };
const near = (a, b) => Math.abs(a - b) < 1e-6;

function harness() {
  const doc = new Doc(), log = [];
  const view = { cx: 0, cy: 0, w: 100, h: 80 };
  const toggles = { osnap: true, ortho: false, gsnap: false, grid: true }, kinds = new Set(['end', 'mid']);
  const host = {
    cursor: { x: 0, y: 0 }, selection: new Set(), shift: false, settings: {},
    print: (s) => log.push(s), prompt: (s) => { host.lastPrompt = s; },
    setSelection: (s) => { host.selection = new Set(s); }, preview: () => {},
    pickAt: (p) => { let best = null, bd = 0.5; for (const e of doc.all()) { const d = G.distToEntity(e, p, doc.blocks); if (d < bd) { bd = d; best = e.id; } } return best; },
    pickWindow: () => [], zoomExtents: () => { host.zoomed = (host.zoomed || 0) + 1; }, zoomBy: () => {},
    viewRect: () => ({ ...view }), zoomWindow: (a, b) => { view.cx = (a.x + b.x) / 2; view.cy = (a.y + b.y) / 2; },
    getToggle: (n) => toggles[n], setToggle: (n, v) => { toggles[n] = v; },
    getSnapState: () => ({ on: toggles.osnap, kinds: [...kinds] }),
    setSnapState: (k, on) => { kinds.clear(); for (const x of k) kinds.add(x); toggles.osnap = on; },
  };
  const eng = new Engine(doc, host);
  const tick = () => new Promise((r) => setTimeout(r, 5));
  const type = async (...lines) => { for (const l of lines) { eng.text(l); await tick(); } };
  const lisp = async (...lines) => { for (const l of lines) { eng.text(l, { script: true }); await tick(); } };
  return { doc, host, eng, log, view, toggles, kinds, type, lisp, tick, last: (n = 4) => log.slice(-n).join(' | ') };
}

// ---- s-3285: setting names
{
  const h = harness();
  await h.type('CLAYER');
  ok(h.eng.running === 'CLAYER' && /CLAYER <"0">/.test(h.host.lastPrompt), 'CLAYER asks for a value, showing the current one', h.host.lastPrompt);
  h.doc.setLayer('WALLS', {});
  await h.type('WALLS');
  ok(!h.eng.running && h.doc.current.layer === 'WALLS', 'and sets it', h.doc.current.layer);
  await h.type('clayer', '');
  ok(h.doc.current.layer === 'WALLS', 'Enter keeps it');
  await h.type('CLAYER', 'NOPE');
  ok(h.doc.current.layer === 'WALLS' && /not accepted/.test(h.last()), 'a layer that is not there is refused', h.last());
  await h.type('OSMODE');
  ok(/OSMODE <3>/.test(h.host.lastPrompt), 'OSMODE shows the snaps that are on', h.host.lastPrompt);
  await h.type('4');
  ok([...h.kinds].join() === 'cen' && h.toggles.osnap, 'OSMODE 4 = center only');
  await h.type('OSMODE', '16388');
  ok(!h.toggles.osnap, '16384 turns running snaps off');
  await h.type('ORTHOMODE', '1');
  ok(h.toggles.ortho, 'ORTHOMODE drives Ortho');
  await h.type('SNAPMODE', '1');
  ok(h.toggles.gsnap, 'SNAPMODE drives grid snap');
  await h.type('FILLETRAD', '2.5');
  ok(h.eng.filletR === 2.5, 'FILLETRAD is the FILLET radius');
  await h.type('MIRRTEXT');
  ok(/MIRRTEXT <0>/.test(h.host.lastPrompt), 'MIRRTEXT shows');
  await h.type('1');
  ok(/does not act on it/.test(h.last()), 'and says it is only kept', h.last());
  for (const n of ['PICKFIRST', 'PDMODE', 'DIMZIN', 'DIMEXO', 'DIMEXE', 'DIMGAP', 'DIMCEN', 'INSUNITS', 'ORTHOMODE']) {
    await h.type(n);
    ok(h.eng.running === n, n + ' is known at the command line', h.last(2));
    await h.type('');
  }
  await h.type('DIMEXO', '2');
  ok(h.doc.current.dim.exo === 2, 'DIMEXO sets the dimension style field');
  await h.type('INSUNITS', '4');
  ok(h.doc.meta.units === 'millimeters', 'INSUNITS 4 = millimeters', h.doc.meta.units);
  await h.type('DWGNAME');
  ok(!h.eng.running && /read only/.test(h.last()), 'a read-only one only shows', h.last());
  await h.type('SETVAR', 'CLAYER', '0');
  ok(h.doc.current.layer === '0', 'SETVAR name value', h.doc.current.layer);
  await h.type('SETVAR', '?', 'DIM*');
  ok(/DIMEXO = 2/.test(h.last(2)) && /DIMSCALE = 1/.test(h.last(2)), 'SETVAR ? lists by wildcard', h.last(1).slice(0, 200));
  await h.type('DIMSCALE', '6');
  ok(h.doc.current.dim.scale === 6, 'a name that is already a command stays that command');
  ok(CL.isVariable('clayer') && !CL.isVariable('line'), 'isVariable');
}

// ---- s-3285: no unasked guess
{
  const list = commandList();
  ok(M.closest('clayer', list)?.name === undefined, 'CLAYER never runs COPYTOLAYER from the command line', JSON.stringify(M.closest('clayer', list)));
  ok(M.closest('lirect', [{ name: 'LINE', aliases: [] }, { name: 'RECT', aliases: [] }, { name: 'LINERECT', aliases: [] }])?.ask === true, 'a skipped-letters guess is marked to be asked', JSON.stringify(M.closest('lirect', [{ name: 'LINE', aliases: [] }, { name: 'RECT', aliases: [] }, { name: 'LINERECT', aliases: [] }])));
  ok(M.closest('cir', list)?.name === 'CIRCLE' && !M.closest('cir', list).ask, 'a beginning still runs');
  ok(M.didYouMean('CIRCEL', list.map((c) => c.name)) === 'CIRCLE', 'CIRCEL → CIRCLE', M.didYouMean('CIRCEL', list.map((c) => c.name)));
  ok(M.didYouMean('XYZZYQ', list.map((c) => c.name)) === null, 'nonsense: nothing offered');
  const h = harness();
  h.eng.askMean('CIRCEL', 'CIRCLE'); await h.tick();
  ok(/Did you mean CIRCLE/.test(h.host.lastPrompt) && h.eng.running !== 'CIRCLE', 'asks, runs nothing yet', h.host.lastPrompt);
  await h.type('');
  ok(!h.eng.running, 'Enter = no');
  h.eng.askMean('CIRCEL', 'CIRCLE'); await h.tick(); await h.type('Y'); await h.tick();
  ok(h.eng.running === 'CIRCLE', 'Yes runs it', String(h.eng.running));
  h.eng.escape(); await h.tick();
  h.eng.askMean('CIRCEL', 'CIRCLE'); await h.tick(); await h.type('LINE'); await h.tick();
  ok(h.eng.running === 'LINE', 'something else typed is the next command', String(h.eng.running));
  h.eng.escape();
}

// ---- s-3287: transparent
{
  const h = harness();
  await h.type('L', '0,0', "'Z");
  ok(h.eng.running === 'LINE' && /^>>/.test(h.host.lastPrompt), "'Z opens ZOOM inside LINE with >> prompts", h.host.lastPrompt);
  await h.type('E');
  ok(h.host.zoomed === 1 && /Resuming LINE/.test(h.last(2)) && !/^>>/.test(h.host.lastPrompt), 'E zooms, LINE resumes', h.last());
  await h.type('10,0', '');
  ok(h.doc.count() === 1 && near(h.doc.all()[0].x2, 10), 'the line is drawn from the first point');
  await h.type('L', '0,0', "'PAN", '0,0', '5,0');
  ok(near(h.view.cx, -5) && h.eng.running === 'LINE', "'PAN moves the view and LINE goes on", h.view.cx + ' ' + h.eng.running);
  await h.type("'OSMODE", '8');
  ok([...h.kinds].join() === 'node' && h.eng.running === 'LINE', "'OSMODE inside LINE");
  await h.type("'ZOOM"); h.eng.escapeView(); await h.tick();
  ok(h.eng.running === 'LINE' && !!h.eng.waiting, 'Esc ends only the zoom');
  await h.type("'ERASE");
  ok(/cannot be run inside/.test(h.last()) && h.eng.running === 'LINE', "'ERASE is refused", h.last());
  await h.type("'ZOOM");
  h.eng.run('CIRCLE'); await h.tick();
  ok(h.eng.running === 'CIRCLE', 'a new command during the zoom ends both (no hang)', String(h.eng.running));
  h.eng.escape(); await h.tick();
  await h.type('PAN', '0,0', '3,0');
  ok(!h.eng.running, 'PAN on its own');
}

// ---- s-3289: @, M2P
{
  const h = harness();
  await h.type('L', '0,0', '10,0', '', 'L', '@', '10,5', '');
  const l = h.doc.all()[1];
  ok(l && near(l.x1, 10) && near(l.y1, 0), '@ alone is the last point', JSON.stringify(l));
  await h.type('L', 'M2P', '0,0', '20,10', '30,0', '');
  const m = h.doc.all()[2];
  ok(m && near(m.x1, 10) && near(m.y1, 5), 'M2P: midway between two points', JSON.stringify(m));
  await h.type('L', 'mtp', '0,0'); h.eng.click({ x: 4, y: 0 }); await h.tick(); await h.type('2,8', '');
  const n = h.doc.all()[3];
  ok(n && near(n.x1, 2) && near(n.y1, 0), 'MTP with a click', JSON.stringify(n));
}

// ---- s-3253: -LAYER as the report's script has it, typed picks
{
  const h = harness();
  h.host.layerManager = () => { h.host.opened = true; };
  await h.lisp('_.-LAYER', '_M', 'TESTLAYER', '_C', '3', '', '');
  const l = h.doc.layers.get('TESTLAYER');
  ok(!h.host.opened && !h.eng.running && l?.color === 3 && h.doc.current.layer === 'TESTLAYER', '_.-LAYER makes, sets and colors with no window', JSON.stringify(l) + ' ' + h.last());
  await h.type('-LAYER', 'N', 'A,B', 'OFF', 'A', 'L', 'Continuous', 'B', 'LO', 'B', 'S', 'B', '');
  ok(h.doc.layers.get('A')?.on === false && h.doc.layers.get('B')?.locked && h.doc.current.layer === 'B', 'New, OFF, Ltype, LOck, Set');
  ok(lookup('LAYER').name === 'LAYER' && lookup('-LAYER').name === '-LAYER' && lookup('-HATCH').name === 'HATCH', 'lookup keeps the other dashed forms');
  await h.type('CLAYER', '0', 'C', '0,0', '1', 'DIMDIAMETER', '#1,0', '@3,3');
  ok(h.doc.all().some((e) => e.type === 'dim' && e.kind === 'diameter'), 'DIMDIAMETER takes a typed point on the circle', h.last(6));
  await h.type('ERASE', '#0,1', '');
  ok(!h.doc.all().some((e) => e.type === 'circle'), 'Select objects takes #x,y', h.last());
}

// ---- from LISP
{
  const { installLisp } = await load('lisp/install.js');
  const h = harness();
  const s = installLisp.ctx.session(h.eng);
  await s.evalText('(command "_.-LAYER" "_M" "FROMLISP" "_C" "1" "" "")');
  ok(h.doc.current.layer === 'FROMLISP' && h.doc.layers.get('FROMLISP').color === 1, '(command "_.-LAYER" …)', h.last());
  await s.evalText('(setvar "OSMODE" 1) (setvar "DIMZIN" 4) (command "CLAYER" "0") (princ (getvar "osmode"))');
  ok(h.kinds.has('end') && h.doc.current.dim.zin === 4 && h.doc.current.layer === '0', 'setvar and (command "CLAYER" …)', h.last());
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
