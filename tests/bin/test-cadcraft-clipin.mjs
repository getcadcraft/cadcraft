#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
// lane: node
/**
 * test-cadcraft-clipin.mjs — MW.1206: objects on the system clipboard and what other programs put there (clipin.js, clipexport.js opts.clip,
 * clipboard.js readClip as the door).   node bin/test-cadcraft-clipin.mjs [--build dev]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const APP = path.join(ROOT, 'public_html/assets/apps/cadcraft', args.includes('--build') ? args[args.indexOf('--build') + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Doc } = await load('doc.js');
const { selectionSvg } = await load('clipexport.js');
const { makeClip, readClip, CLIP_FORMAT } = await load('clipboard.js');
const CI = await load('clipin.js');

let pass = 0, fail = 0;
const ok = (c, name) => { if (c) pass++; else { fail++; console.log('FAIL: ' + name); } };

// a drawing: a line, a circle, text with awkward characters, on two layers
const d = new Doc();
d.change('t', () => {
d.setLayer('Walls', { color: 1 }); d.setLayer('Notes', { color: 3 });
d.add({ type: 'line', x1: 0, y1: 0, x2: 10, y2: 5, layer: 'Walls' });
d.add({ type: 'circle', cx: 4, cy: 4, r: 2, layer: 'Walls' });
d.add({ type: 'text', x: 1, y: 1, h: 2, s: 'a<b>&"c', layer: 'Notes', rot: 0, ha: 'left', va: 'baseline', wf: 1 });
});
const ids = new Set([...d.entities.values()].map((e) => e.id));
const clip = makeClip(d, ids);

// the metadata round trip
const plain = selectionSvg(d, ids, { layers: true });
ok(!plain.svg.includes('<metadata'), 'no option: no metadata');
ok(plain.svg === selectionSvg(d, ids, { layers: true }).svg, 'no option: same bytes twice');
const r = selectionSvg(d, ids, { layers: true, clip });
ok(r.svg.includes('<metadata><cc:clip') && r.svg.includes('data-layer="Walls"') && r.svg.includes('data-layer="Notes"'), 'metadata and one group per layer');
ok(r.svg.replace(/<metadata>.*?<\/metadata>\n/s, '') === plain.svg, 'the picture is the same besides the metadata');
const back = CI.clipFromSvg(r.svg);
ok(back && back.clip && JSON.stringify(back.clip) === JSON.stringify(readClip(clip).clip), 'SVG metadata → readClip → same clip');
ok(back.clip.entities.some((e) => e.s === 'a<b>&"c'), 'escaped characters survive');
ok(CI.clipFromSvg(plain.svg) === null, 'no metadata → null');
// too big: header only
const bigMeta = CI.metaFor(clip, 10);
ok(bigMeta.endsWith('/></metadata>') && CI.metaOf('<svg>' + bigMeta + '</svg>').json === null, 'over the limit: header only');
ok(CI.clipFromSvg('<svg>' + bigMeta + '</svg>') === null, 'over the limit: no objects');
// a tampered length is refused
ok(CI.metaOf(r.svg.replace(/length="\d+"/, 'length="5"')) === null, 'wrong length refused');

// hostile clips: readClip is the only door
const bad = (o) => readClip(typeof o === 'string' ? o : JSON.stringify(o)).error;
ok(bad('not json'), 'not json refused');
ok(bad({ format: 'other', version: 1 }), 'wrong format refused');
const selfRef = JSON.parse(JSON.stringify(clip));
selfRef.blocks = [{ name: 'LOOP', base: { x: 0, y: 0 }, entities: [{ type: 'insert', block: 'LOOP', x: 0, y: 0, sx: 1, sy: 1, rot: 0, layer: '0' }] }];
selfRef.entities = [{ type: 'insert', block: 'LOOP', x: 0, y: 0, sx: 1, sy: 1, rot: 0, layer: '0' }];
const sr = readClip(selfRef);
ok(sr.error || (sr.clip && sr.clip.blocks.length <= 1), 'self-referring block: refused or cut');
const huge = JSON.parse(JSON.stringify(clip)); huge.entities[0].x1 = 1e30;
ok(bad(huge), 'huge number refused');
const proto = JSON.parse(JSON.stringify(clip)); proto.entities[0].__proto__ = { x: 1 }; proto.entities[0].constructor = 'x';
ok(readClip(JSON.stringify(proto).replace('"constructor"', '"constructor"')) && true, 'prototype keys do not crash');
const tooMany = JSON.parse(JSON.stringify(clip)); tooMany.entities = Array.from({ length: 200001 }, () => tooMany.entities[0]);
ok(bad(tooMany), '200,001 entities refused');
const svgBomb = '<svg>' + '<metadata><cc:clip xmlns:cc="' + CI.CLIP_NS + '" length="3">{}x</cc:clip></metadata>';
ok(CI.clipFromSvg(svgBomb) === null || CI.clipFromSvg(svgBomb).error, 'broken metadata is not objects');

// sniffClip samples
const sn = (o) => CI.sniffClip({ types: ['text/plain'], ...o }).join(',');
ok(sn({ text: '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0"/></svg>' }) === 'svg', 'svg as text');
ok(sn({ text: '  \n<?xml version="1.0"?>\n<!-- c --><svg viewBox="0 0 1 1"/>' }) === 'svg', 'xml prolog then svg');
ok(sn({ text: '<!--?xml version="1.0" encoding="UTF-8"?--><svg viewBox="0 0 1 1"/>' }) === 'svg', 'prolog turned into a comment by a browser');
ok(sn({ text: '<?xml version="1.0"?><html>' + ' '.repeat(2100) + '<svg/>' }) === 'text', 'svg root past 2000 characters is not svg');
ok(sn({ text: '<html><body>hi</body></html>' }) === 'text', 'html is text');
ok(sn({ text: '0\nSECTION\n2\nENTITIES\n0\nLINE\n8\n0\n10\n0\n20\n0\n11\n1\n21\n1\n0\nENDSEC\n0\nEOF\n' }) === 'dxf', 'full dxf');
ok(sn({ text: '0\nLINE\n8\n0\n10\n0.0\n20\n0.0\n11\n1.0\n21\n1.0\n' }) === 'dxf', 'entities-only dxf');
ok(sn({ text: '0\r\nCIRCLE\r\n8\r\n0\r\n10\r\n0\r\n20\r\n0\r\n40\r\n5\r\n' }) === 'dxf', 'dxf with CRLF');
ok(sn({ text: 'one\ntwo\nthree' }) === 'text', 'three lines of text');
ok(sn({ text: '1\n2\n3\n4\n5' }) === 'text', 'numbers are text');
ok(sn({ text: '' }) === '', 'nothing');
ok(sn({ text: 'a\tb\nc\td', cells: (t) => t.includes('\t') }) === 'cells', 'cells');
ok(CI.sniffClip({ types: ['image/png', 'text/plain'], text: 'x' }).join() === 'text,picture', 'text and picture');
ok(CI.sniffClip({ types: [CI.CUSTOM_TYPE, 'image/svg+xml'], svg: r.svg, text: '' }).join() === 'ours,svg', 'ours first, then svg');
ok(CI.sniffClip({ types: ['text/html'], html: '<p>x</p><svg viewBox="0 0 1 1"><path d="M0 0L1 1"/></svg><p>y</p>' }).join() === 'svg', 'svg cut out of html');
ok(CI.sniffClip({ types: ['text/html'], html: '<p>x</p>' }).join() === '', 'html without svg ignored');
ok(CI.svgFromText('x'.repeat(CI.TEXT_LIMIT + 1)) === '', 'svg text over 5 MB ignored');
ok(!CI.looksLikeDxf('0\nSECTION\n' + 'x'.repeat(CI.TEXT_LIMIT)), 'dxf text over 5 MB ignored');

// newer wins, a tie goes to our own
ok(CI.chooseObjects({ time: 5 }, { time: 4 }) === 'system', 'newer system clip wins');
ok(CI.chooseObjects({ time: 4 }, { time: 4 }) === 'own', 'tie goes to our own');
ok(CI.chooseObjects({ time: 3 }, { time: 4 }) === 'own', 'older system clip loses');
ok(CI.chooseObjects({ time: 3 }, null) === 'system' && CI.chooseObjects(null, { time: 1 }) === 'own', 'one side only');
ok(CLIP_FORMAT === readClip(clip).clip.format, 'format kept');

console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
