#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// lane: light
/**
 * test-cadcraft-record.mjs — CadCraft's RECORD command (script-record.js, PY.7): what is done becomes a Python script, and the
 * script run on a new drawing makes the same objects. Headless: the drawing is made with typed and clicked input as a person
 * gives it, then the script's calls are run through the runners the tools use (command_run, script_run) and compared.
 * The script's lines are read here as they are: its literals are the same in JavaScript (True aside).
 *   node bin/test-cadcraft-record.mjs
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { CadSession } = await import(pathToFileURL(path.join(ROOT, 'tools/cli/headless/cad.mjs')).href);
const { load } = await import(pathToFileURL(path.join(ROOT, 'tools/cli/headless/apps.mjs')).href);
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (extra ? '  ' + extra : '')); } };

await CadSession.blank();   // loads commands.js first
const R = await load('cadcraft', 'script-record.js');   // registers RECORD in the same registry
const A = await load('cadcraft', 'agents.js');
const H = await load('cadcraft', 'host.js');
await load('cadcraft', 'spline-cmd.js');   // SPLINE and DIVIDE register from their own modules, as the page imports them
await load('cadcraft', 'draft-small-cmd.js');

const settle = async () => { for (let i = 0; i < 12; i++) await new Promise((r) => setImmediate(r)); };
const type = async (s, ...lines) => { for (const l of lines) { s.eng.text(l); await settle(); } };
const click = async (s, x, y) => { s.eng.click({ x, y }); await settle(); };
const escape = async (s) => { s.eng.escape(); await settle(); };
const last = (s) => [...s.doc.model.keys()].pop();
const script = (s) => s.eng.recorder.script();
const stop = async (s) => { await type(s, 'RECORD'); return s.eng.lastRecording; };
async function recording() { const s = await CadSession.blank(); await type(s, 'RECORD'); return s; }

/** The drawing as it can be compared: the objects without their ids and keys, and the layer table. */
function picture(doc) {
  const tidy = (v) => (typeof v === 'number' ? Math.round(v * 1e6) / 1e6 + 0 : Array.isArray(v) ? v.map(tidy) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).filter((k) => k !== 'id' && k !== 'key').sort().map((k) => [k, tidy(v[k])])) : v);
  const objects = [...doc.model.values()].map((e) => JSON.stringify(tidy(e))).sort();
  const layers = [...doc.layers.values()].map((l) => [l.name, l.color, l.on !== false, !!l.frozen, !!l.locked].join()).sort();
  return JSON.stringify({ objects, layers });
}

/** Run a recorded script's calls on a session. → the problems (none when every line ran). */
async function replay(text, s) {
  const vars = {}, problems = [];
  const value = (src) => new Function('True', ...Object.keys(vars), 'return (' + src + ');')(true, ...Object.values(vars));
  for (const line of text.split('\n')) {
    let m;
    if (!line || line.startsWith('#') || line === 'import cadcraft as cc') continue;
    if ((m = /^cc\.script_run\(language="lisp", script=(.*)\)$/.exec(line))) {
      const r = await s.runLisp(JSON.parse(m[1]));
      if (r.error) problems.push(line + ' → ' + r.error);
    } else if ((m = /^(?:(r\d+) = )?cc\.command_run\(input=(.*)\)$/.exec(line))) {
      const input = value(m[2]);
      const bad = H.checkSchema(A.INPUT_SCHEMA, structuredClone(input));
      if (bad.length) problems.push(line + ' → the tool refuses it: ' + bad.join(' '));
      const r = await s.run(input);
      if (r.error) problems.push(line + ' → ' + r.error);
      if (m[1]) vars[m[1]] = r;
    } else if ((m = /^(old\d+) = cc\.objects_list\(offset=(\d+), limit=1\)\["objects"\]\[0\]\["id"\]/.exec(line))) {
      vars[m[1]] = A.listObjects(s.doc, { offset: +m[2], limit: 1 }).objects[0].id;
    } else problems.push('not a line a script can have: ' + line);
  }
  return problems;
}
async function same(name, made, text, start = null) {
  const s = start || await CadSession.blank();
  const problems = await replay(text, s);
  ok(!problems.length, name + ': every line runs', problems.join(' | '));
  const a = picture(made.doc), b = picture(s.doc);
  ok(a === b, name + ': the same drawing', '\n    ' + a + '\n    ' + b + '\n' + text);
}

console.log('drawing: lines, polyline, circle, arc, rectangle, polygon, point, text');
{
  const s = await recording();
  await type(s, 'LINE', '0,0', '100,0', '@0,50', 'C');
  await type(s, 'LINE', '', '@10,10', '');               // Enter at the first point: on from the last one
  await type(s, 'PLINE', '0,100'); await click(s, 40, 100); await type(s, 'A', '@20,20', 'L', '@0,30', '');
  await type(s, 'CIRCLE', '200,0', '25');
  await type(s, 'CIRCLE', '260,0', '');                  // Enter takes the last radius: written as its value
  await type(s, 'CIRCLE', '320,0', 'D', '30');
  await type(s, 'CIRCLE', '2P', '360,0', '400,0');
  await type(s, 'ARC', '0,200', '50,230', '100,200');
  await type(s, 'ARC', 'C', '200,200', '230,200', 'A', '90');
  await type(s, 'RECTANG', '0,300', '80,340');
  await type(s, 'POLYGON', '6', '200,320', 'C', '30');
  await type(s, 'POLYGON', '', '300,320', '', '30');     // the number and the mode from before
  await type(s, 'POINT', '5,5', '6,6'); await escape(s);
  await type(s, 'TEXT', '10,400', '8', '15', 'Hello "drawing" \\ 2', 'second line', '');
  const r = await stop(s);
  ok(r.calls === 14 && r.skipped === 0, 'one call for each finished command', `calls ${r.calls}, skipped ${r.skipped}\n${r.text}`);
  ok(/^# Recorded in CadCraft\./.test(r.text) && r.text.includes('\nimport cadcraft as cc\n'), 'a Python script that imports cadcraft');
  ok(r.text.includes('cc.command_run(input=["LINE", {"pick": [0, 0]}, {"pick": [100, 0]}, {"pick": [100, 50]}, "C"])'), 'points are the points they came to', r.text);
  ok(!s.eng.recorder, 'RECORD again stops');
  await same('drawing', s, r.text);
}

console.log('editing: move, copy, rotate, scale, mirror, erase; picked, windowed and selected first');
{
  const s = await recording();
  await type(s, 'LINE', '0,0', '100,0', '');
  const a = last(s);
  await type(s, 'CIRCLE', '50,50', '10');
  const c = last(s);
  await type(s, 'RECTANG', '200,0', '240,20');
  const box = last(s);
  await type(s, 'MOVE'); await click(s, 50, 0); await type(s, '', '0,0', '0,-20');
  s.host.setSelection(new Set([c])); await type(s, 'COPY', '50,50', '90,50', '130,50', '');
  await type(s, 'ROTATE'); s.eng.window({ minX: 190, minY: -10, maxX: 250, maxY: 30 }, false); await settle(); await type(s, '', '200,0', '30');
  await type(s, 'SCALE', 'ALL', '', '0,0', '2');
  await type(s, 'MIRROR', 'L', '', '0,0', '0,10', 'N');
  s.host.setSelection(new Set([a, box])); await type(s, 'ERASE');
  const r = await stop(s);
  ok(r.skipped === 0 && r.calls === 9 && r.older === 0, 'nine calls, all on objects of the script', r.text);
  ok(/r1 = cc\.command_run\(input=\["LINE"/.test(r.text) && r.text.includes('{"entity": r1["added"][0]}'), 'an edit names the call that made its object', r.text);
  await same('editing', s, r.text);
}

console.log('layers and the current settings, made in the panel and by a command');
{
  const s = await recording();
  s.doc.setLayer('Walls', { color: 1 }, { current: true });   // the Layers panel: a new layer, made current
  await settle();
  await type(s, 'LINE', '0,0', '10,0', '');
  s.doc.setLayer('Hidden "B"', { color: 3, locked: true });
  await settle();
  await type(s, 'LAYOFF'); await click(s, 5, 0); await escape(s);
  s.doc.current.color = 5; s.doc.current.lineweight = 0.5; s.doc.current.linetype = 'HIDDEN';
  s.doc.setLayer('0', {}, { current: true });
  await type(s, 'CIRCLE', '0,0', '5');
  s.doc.current.color = '#112233'; s.doc.current.lineweight = null; s.doc.current.linetype = null;
  await type(s, 'CIRCLE', '20,0', '5');
  const r = await stop(s);
  ok(r.skipped === 0, 'all of it has a tool', r.text);
  ok(r.text.includes('(setvar \\"CLAYER\\" \\"Walls\\")') && r.text.includes('(setvar \\"CECOLOR\\" \\"5\\")'), 'the current layer and color are set by the script', r.text);
  await same('layers', s, r.text);
}

console.log('what has no tool becomes a "# not recorded" line, counted');
{
  const s = await recording();
  await type(s, 'LINE', '0,0', '10,0', '');
  const id = last(s);
  s.doc.change('PROPERTIES', () => s.doc.update(id, { ...s.doc.get(id), color: 2 }));   // the Properties panel
  await settle();
  s.doc.change('Assistant: Diagram from text', () => s.doc.add({ type: 'circle', cx: 100, cy: 100, r: 3, layer: '0' }));
  await settle();
  const other = last(s);
  s.host.setSelection(new Set([other])); await type(s, 'MOVE', '0,0', '5,5');
  await type(s, 'DIVIDE'); await click(s, 5, 0); await type(s, '4');
  s.doc.setLayer('Thin', { lineweight: 0.13 });
  await settle();
  const r = await stop(s);
  ok(r.text.includes('# not recorded: PROPERTIES') && r.text.includes('# not recorded: Assistant: Diagram from text'), 'an edit without a command is named', r.text);
  ok(r.text.includes('# not recorded: MOVE (it needs an object that is not in this script)'), 'and so is an edit of what such a line stands for', r.text);
  ok(r.text.includes('# not recorded: DIVIDE') && r.text.includes('# not recorded: lineweight of layer Thin'), 'a command without a replay, and a layer property', r.text);
  const lines = r.text.split('\n').filter((l) => l.startsWith('# not recorded: ')).length;
  ok(r.skipped === lines && lines === 5 && r.calls === 1, 'the person is told how many', `skipped ${r.skipped}, lines ${lines}, calls ${r.calls}`);
  const s2 = await CadSession.blank();
  ok(!(await replay(r.text, s2)).length, 'the rest of the script still runs');
}

console.log('Undo and Redo keep the script matching the drawing');
{
  const s = await recording();
  await type(s, 'LINE', '0,0', '10,0', '');
  await type(s, 'CIRCLE', '0,0', '5');
  await type(s, 'U');
  ok(script(s).calls === 1 && !script(s).text.includes('CIRCLE'), 'U takes the line of the script out', script(s).text);
  await type(s, 'REDO');
  ok(script(s).calls === 2 && script(s).text.includes('CIRCLE'), 'REDO puts it back');
  s.doc.undo(); await settle();   // the toolbar's Undo
  await type(s, 'RECTANG', '0,0', '5,5');
  const text = script(s).text;
  ok(!text.includes('CIRCLE') && text.includes('RECTANG'), 'a line undone and drawn over stays out', text);
  await type(s, 'LINE', '0,50', '10,50', '20,50', 'U', '30,50', '');   // U inside LINE
  const r = await stop(s);
  await same('undo', s, r.text);
}

console.log('commands a script run made one undo step of');
{
  const s = await recording();
  await s.run('LINE 0,0 10,0 \nCIRCLE 0,0 3\n', { label: 'SCRIPT two.scr' });   // as SCRIPT and the assistant tools run them
  ok(script(s).calls === 2, 'each command is written', script(s).text);
  s.doc.undo(); await settle();
  ok(script(s).calls === 0, 'one Undo takes both out', script(s).text);
  s.doc.redo(); await settle();
  const r = await stop(s);
  await same('squashed', s, r.text);
}

console.log('objects that were there before Record');
{
  const before = async () => { const s = await CadSession.blank(); await type(s, 'LINE', '0,0', '10,0', ''); await type(s, 'CIRCLE', '50,0', '5'); return s; };
  const s = await before();
  await type(s, 'RECORD');
  await type(s, 'MOVE'); await click(s, 55, 0); await type(s, '', '0,0', '0,30');
  const r = await stop(s);
  ok(r.older === 1 && r.text.includes('old1 = cc.objects_list(offset=1, limit=1)') && r.text.includes('on a copy of the drawing'), 'found by its place, and the script says so', r.text);
  await same('older', s, r.text, await before());
  const s2 = await before();
  await type(s2, 'RECORD');
  await type(s2, 'U');
  ok(script(s2).skipped === 1 && script(s2).text.includes('# not recorded: Undo of CIRCLE, done before Record'), 'undoing what came before Record is said', script(s2).text);
}

console.log('nothing done, a cancelled command, another drawing');
{
  const s = await recording();
  await type(s, 'ZOOM', 'E'); await escape(s);
  await type(s, 'CIRCLE', '0,0'); await escape(s);
  ok(script(s).calls === 0 && script(s).skipped === 0, 'what changes nothing writes nothing', script(s).text);
  await type(s, 'LINE', '0,0', '10,0'); await escape(s);
  ok(script(s).calls === 1, 'a LINE ended with Esc keeps its lines', script(s).text);
  s.doc.load({ meta: { name: 'Other' } }); await settle();
  ok(!s.eng.recorder && s.eng.lastRecording.calls === 1, 'opening another drawing stops the recording');
  ok(s.out.some((l) => /another drawing was opened/.test(l)), 'and says so');
}

console.log('more commands: corners, offset, trim, break, join, explode, curves, dimensions');
{
  /** Settings a session keeps: the script has to say its own. */
  const settings = async (s, r, d, mode) => { await type(s, 'FILLET', 'R', r); await escape(s); await type(s, 'CHAMFER', 'D', d, d); await escape(s); await type(s, 'TRIMEXTENDMODE', mode); };
  const s = await CadSession.blank();
  await settings(s, '5', '4', '1');
  await type(s, 'RECORD');
  await type(s, 'LINE', '0,0', '100,0', ''); await type(s, 'LINE', '0,0', '0,100', '');
  await type(s, 'FILLET'); await click(s, 60, 0); await click(s, 0, 60);
  await type(s, 'LINE', '200,0', '300,0', ''); await type(s, 'LINE', '200,0', '200,100', '');
  await type(s, 'CHAMFER'); await click(s, 260, 0); await click(s, 200, 60);
  await type(s, 'CIRCLE', '50,200', '20');
  await type(s, 'OFFSET', '5'); await click(s, 70, 200); await click(s, 90, 200); await type(s, '');
  await type(s, 'OFFSET', ''); await click(s, 30, 200); await click(s, 40, 200); await type(s, '');   // Enter: the last distance
  await type(s, 'OFFSET', 'T'); await click(s, 70, 200); await type(s, '90,200', '');
  await type(s, 'LINE', '0,300', '100,300', ''); await type(s, 'LINE', '50,280', '50,320', '');
  await type(s, 'TRIM'); await click(s, 80, 300); await type(s, '');
  await type(s, 'LINE', '200,300', '240,300', ''); await type(s, 'LINE', '260,280', '260,320', '');
  await type(s, 'EXTEND'); await click(s, 238, 300); await type(s, '');
  await type(s, 'LINE', '0,400', '100,400', '');
  await type(s, 'BREAK'); await click(s, 20, 400); await type(s, '40,400');
  await type(s, 'LINE', '0,450', '50,450', ''); const one = last(s);
  await type(s, 'LINE', '50,450', '100,450', '');
  s.host.setSelection(new Set([one])); await type(s, 'JOIN'); await click(s, 75, 450); await type(s, '');
  await type(s, 'RECTANG', '200,400', '240,420');
  s.host.setSelection(new Set([last(s)])); await type(s, 'EXPLODE');
  await type(s, 'MOVE'); await click(s, 220, 420); await type(s, '', '0,0', '0,30');   // a piece of it, afterwards
  await type(s, 'ELLIPSE', '300,200', '340,200', '10');
  await type(s, 'ELLIPSE', 'C', '400,200', '430,200', '50');
  await type(s, 'XLINE', '0,500', '10,510', '');
  await type(s, 'RAY', '0,600', '10,600', '');
  await type(s, 'SPLINE', '400,0', '420,30', '440,0', '460,30', '', '', '');   // the last two: no end tangents
  await type(s, 'DIMLINEAR', '0,700', '50,700', '25,720');
  await type(s, 'DIMALIGNED', '100,700', '130,740', '100,730');
  await type(s, 'DIMRADIUS'); await click(s, 50, 220); await type(s, '50,235');
  await type(s, 'DIMDIAMETER'); await click(s, 50, 180); await type(s, '50,160');
  await type(s, 'DIMANGULAR'); await click(s, 60, 0); await click(s, 0, 60); await type(s, '40,40');
  const r = await stop(s);
  ok(r.skipped === 0, 'every one of them is written', r.text);
  // that the commands did their work (two drawings can match because a click missed in both)
  const census = {};
  for (const e of s.doc.model.values()) census[e.type] = (census[e.type] || 0) + 1;
  const ends = [...s.doc.model.values()].filter((e) => e.type === 'line' && (e.y1 === 300 || e.y1 === 400)).map((e) => e.x1 + '-' + e.x2 + '@' + e.y1).sort().join(' ');
  ok(census.arc === 1 && census.circle === 4 && census.dim === 5 && census.line === 16 && census.ellipse === 2 && census.spline === 1, 'a fillet arc, a chamfer, three offsets, five dimensions', JSON.stringify(census));
  ok(ends === '0-20@400 0-50@300 200-240@400 200-260@300 240-240@400 40-100@400', 'trimmed, extended and broken', ends);
  ok(r.text.includes('cc.command_run(input=["FILLET", "R", "5", "T", "T", ') && r.text.includes('"CHAMFER", "D", "4", "4"'), 'a remembered radius and distances are said', r.text);
  ok(r.text.includes('cc.command_run(input=["TRIMEXTENDMODE", "1"])'), 'and the trim mode', r.text);
  await same('more', s, r.text);
  const other = await CadSession.blank();
  await settings(other, '9', '1', '0');
  await same('more, in a session set up differently', s, r.text, other);
}

console.log('what a script cannot make again is said, not written wrong');
{
  const s = await recording();
  await type(s, 'CIRCLE', '0,0', '20');
  await type(s, 'OFFSET', '5', 'B'); await click(s, 20, 0); await type(s, '');
  await type(s, 'TRIMEXTENDMODE', '0');
  await type(s, 'LINE', '0,50', '100,50', ''); await type(s, 'LINE', '50,40', '50,60', '');
  await type(s, 'TRIM', ''); await click(s, 80, 50); await type(s, '');
  s.doc.current.dim = { ...s.doc.current.dim, txt: 7 };
  await type(s, 'DIMLINEAR', '0,0', '50,0', '25,30');
  const r = await stop(s);
  ok(r.text.includes('# not recorded: OFFSET (on both sides)'), 'OFFSET on both sides', r.text);
  ok(r.text.includes('# not recorded: TRIM (with chosen cutting edges)'), 'TRIM with chosen cutting edges', r.text);
  ok(r.text.includes('# not recorded: DIMLINEAR (with a dimension style that a new drawing does not have)'), 'a dimension with its own style', r.text);
}

console.log('text from someone else\'s drawing stays in comments and literals');
{
  /** Where Python's str.splitlines() ends a line. None of these but the script's own "\n" may be in it. */
  const ENDS = ['\n', '\r', '\r\n', '\v', '\f', '\x1c', '\x1d', '\x1e', '\x85', '\u2028', '\u2029'];
  const OWN = [/^$/, /^#/, /^import cadcraft as cc$/, /^(r\d+ = )?cc\.command_run\(input=.*\)$/, /^cc\.script_run\(language="lisp", script=.*\)$/, /^old\d+ = cc\.objects_list\(/];
  /** → what is wrong with the script's lines, or '' */
  const broken = (text) => {
    const raw = text.match(/[\x00-\x09\x0b-\x1f\x7f-\x9f\u2028\u2029]/);
    const stray = text.split(/\r\n|[\n\r\v\f\x1c-\x1e\x85\u2028\u2029]/).filter((l) => !OWN.some((re) => l.match(re)));
    return raw || stray.length ? JSON.stringify({ raw: raw?.[0], stray }) : '';
  };
  /** Each line end in turn inside a name from the drawing; `run` returns the script and the comment it must hold. */
  async function inComments(what, run) {
    const bad = [];
    for (const end of [...ENDS, '\0']) {
      const { text, want } = await run('A' + end + 'import os', 'A import os');
      if (broken(text) || !want.every((w) => text.split('\n').includes(w))) bad.push(JSON.stringify(end) + ' ' + (broken(text) || text));
    }
    ok(!bad.length, what, '\n    ' + bad.join('\n    '));
  }
  await inComments('a layer name cannot add a line: a layer property, a layer renamed', async (name, plain) => {
    const s = await CadSession.blank();
    s.doc.load({ layers: [{ name }, { name: name + ' 2' }] });
    await type(s, 'RECORD');
    s.doc.setLayer(name, { lineweight: 0.13 }); await settle();
    s.doc.setLayer(name + ' 2', { name: 'B' }); await settle();
    return { text: (await stop(s)).text, want: ['# not recorded: lineweight of layer ' + plain, '# not recorded: layer ' + plain + ' 2 removed or renamed'] };
  });
  await inComments('nor can the layer a file already had, when something is only drawn on it', async (name, plain) => {
    const s = await CadSession.blank();
    s.doc.load({ layers: [{ name, lineweight: 0.13 }] });
    s.doc.setLayer(name, {}, { current: true }); await settle();
    await type(s, 'RECORD', 'LINE', '0,0', '10,0', '');
    return { text: (await stop(s)).text, want: ['# not recorded: lineweight of layer ' + plain] };
  });
  await inComments('nor through a corner, which says the current layer', async (name, plain) => {
    const s = await CadSession.blank();
    s.doc.load({ layers: [{ name, lineweight: 0.13 }] });
    await type(s, 'LINE', '0,0', '100,0', ''); await type(s, 'LINE', '0,0', '0,100', '');
    s.doc.setLayer(name, {}, { current: true }); await settle();
    await type(s, 'RECORD', 'FILLET'); await click(s, 60, 0); await click(s, 0, 60);
    return { text: (await stop(s)).text, want: ['# not recorded: lineweight of layer ' + plain] };
  });
  await inComments('nor can the name of an edit, made while recording or undone and redone from before', async (name, plain) => {
    const edit = (s) => s.doc.change('Edit ' + name, () => s.doc.add({ type: 'circle', cx: 0, cy: 0, r: 1, layer: '0' }));
    const a = await recording(); edit(a); await settle();
    const b = await CadSession.blank(); edit(b); await type(b, 'RECORD', 'U');
    const c = await CadSession.blank(); edit(c); c.doc.undo(); await settle(); await type(c, 'RECORD');
    c.doc.redo(); await settle();   // the toolbar's Redo
    return { text: script(a).text + script(b).text + script(c).text, want: ['# not recorded: Edit ' + plain, '# not recorded: Undo of Edit ' + plain + ', done before Record', '# not recorded: Redo of Edit ' + plain + ', undone before Record'] };
  });
  await inComments('nor can the type of an object a file brought', async (type_, plain) => {
    const s = await CadSession.blank();
    s.doc.load({ entities: [{ type: type_, layer: '0' }] });
    await type(s, 'RECORD');
    s.host.setSelection(new Set([last(s)])); await type(s, 'ERASE');
    return { text: (await stop(s)).text, want: ['old1 = cc.objects_list(offset=0, limit=1)["objects"][0]["id"]  # ' + plain] };
  });
  // in the calls: the same names, written so that they still mean the same
  const odd = 'W' + ENDS.join('x') + '\x7f\x9f';
  const s = await recording();
  s.doc.setLayer(odd, { color: 1 }, { current: true }); await settle();
  await type(s, 'LINE', '0,0', '10,0', '');
  await type(s, 'TEXT', '0,20', '5', '0', 'a\u2028b\x85c', '');
  const r = await stop(s);
  ok(!broken(r.text) && r.skipped === 0 && r.calls === 2, 'a name or a text in a call holds no line end', broken(r.text) || r.text);
  await same('odd names', s, r.text);
}

console.log('Python literals');
ok(R.pyLiteral([true, false, null, 'a"\n', { k: -1.5 }]) === '[True, False, None, "a\\"\\n", {"k": -1.5}]', 'literals as Python writes them', R.pyLiteral([true, false, null, 'a"\n', { k: -1.5 }]));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
