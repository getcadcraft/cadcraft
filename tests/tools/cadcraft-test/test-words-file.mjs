#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-words-file.mjs — a person's own words for the interface (MW.1225): the file names, the refusal rules, the saved file,
 * the overlay on the catalog, and the support folder kind.   node tools/cadcraft-test/test-words-file.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../public_html/assets/apps/cadcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL', m, extra); } };

const I = await load('i18n.js');
const en = {};
for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')))) if (!k.startsWith('@')) en[k] = v;
I.init({ strings: { ...en } });
const { wordsName, wordsRank, checkWords, wordsFileText, MAX_TEXT } = await load('words-file.js');
const { kindOf } = await load('supportfolder.js');

ok(wordsName('words.json').lang === '' && wordsName('words.de.json').lang === 'de' && wordsName('Words.pt-BR.JSON').lang === 'pt-BR', 'names');
ok(['words.txt', 'mywords.json', 'words.final.json', 'words..json', 'package.json', 'words.de.json.bak'].every((n) => wordsName(n) === null), 'other names are not words files');
ok(kindOf('words.json') === 'words' && kindOf('words.de.json') === 'words' && kindOf('settings.json') === null, 'support folder kind, other .json left alone');
ok(wordsRank('', 'de') === 1 && wordsRank('de', 'de') === 3 && wordsRank('de', 'de-AT') === 2 && wordsRank('de-AT', 'de-AT') === 3 && wordsRank('de', 'en') === 0, 'language rank');

const cat = { 'a.b': 'File', 'a.n': { one: '{n} line', other: '{n} lines' }, 'a.f': 'Open {file}', 'a.amp': 'A & B', 'a.x': 'X', 'a.y': 'Y', 'a.z': 'Z', 'a.w': 'W' };
const r = checkWords(JSON.stringify({ '@note': 'x', 'a.b': 'Datei X', 'a.n': { one: '{n} Zeile', other: '{n} Zeilen' }, 'a.f': 'Öffne {datei}', 'a.amp': 'A & B', 'no.such': 'x', 'toString': 'x', 'a.x': 5, 'a.y': 'y'.repeat(MAX_TEXT + 1), 'a.z': '<b>z</b>', 'a.w': { other: 'w' } }), cat);
const why = Object.fromEntries(r.refused.map((x) => [x.key, x.why]));
ok(r.take['a.b'] === 'Datei X' && r.take['a.n'].other === '{n} Zeilen' && Object.keys(r.take).length === 2, 'good lines taken', JSON.stringify(r.take));
ok(r.same.join() === 'a.amp', 'a text equal to the built-in one is accepted and changes nothing');
ok(why['no.such'] === 'unknown' && why.toString === 'unknown' && why['a.f'] === 'fills' && why['a.x'] === 'value' && why['a.y'] === 'long' && why['a.z'] === 'markup' && why['a.w'] === 'forms', 'reasons', JSON.stringify(why));
ok(checkWords(JSON.stringify({ 'a.n': 'x' }), cat).refused[0].why === 'forms' && checkWords(JSON.stringify({ 'a.n': { other: '{n}' } }), cat).refused[0].why === 'forms', 'plural forms must be the same');
for (const bad of ['', '[1]', 'null', '"a"', '{']) ok(checkWords(bad, cat).refused[0]?.why === 'json', 'not an object: ' + bad);
ok(checkWords('﻿{"a.b":"Q"}', cat).take['a.b'] === 'Q', 'a byte order mark is read past');

const saved = wordsFileText(en), back = checkWords(saved, en);
ok(Object.keys(JSON.parse(saved)).length === Object.keys(en).length && back.same.length === Object.keys(en).length && !back.refused.length, 'the saved file holds every key and loads with nothing refused', back.refused.length);
const lines = saved.trim().split('\n').slice(1, -1).map((l) => l.trim().split('":')[0]);
ok(lines.length === Object.keys(en).length && lines.join() === [...lines].sort().join(), 'one a line, sorted');

I.overlay({ 'toolbar.group.file': 'Datei X' });
ok(I.t('toolbar.group.file') === 'Datei X', 'overlay');
I.overlay({ 'toolbar.group.edit': 'E2' });
ok(I.t('toolbar.group.file') === en['toolbar.group.file'] && I.t('toolbar.group.edit') === 'E2', 'each overlay replaces the last');
I.overlay(null);
ok(I.t('toolbar.group.edit') === en['toolbar.group.edit'], 'overlay(null) gives the built-in words back');

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
