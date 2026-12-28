#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** FX.1414: a DWG with DIMASSOC opened in the lab and saved again (the page's own worker path) keeps them. The sample goes with: // gpu-with: */
// lane: browser
import fs from 'node:fs';
import path from 'node:path';
import { start, finish, ok, REPO } from './msg1206-harness.mjs';

const sample = path.resolve(REPO, '../testfiles/dwg-samples/example_2018.dwg');
const H = await start('fx1414', 'fx1414');
const T = await H.open({ url: '/lab/cadcraft' });
await T.page.setInputFiles('[data-file]', sample);
await T.page.waitForSelector('dialog[open]', { timeout: 60000 });   // the sample's 3D solids ask how finely to draw them
await T.cc(() => { window.showSaveFilePicker = undefined; document.querySelectorAll('dialog[open]').forEach((d) => d.close()); });
await T.page.waitForFunction(() => window.cadcraft.doc.count() > 0, null, { timeout: 60000 });
await T.shot('opened');
const [dl] = await Promise.all([T.page.waitForEvent('download', { timeout: 30000 }), T.cc(() => { window.cadcraft.host.saveFile('dwg'); })]);
const bytes = new Uint8Array(fs.readFileSync(await dl.path()));
const { readDwg } = await import(path.join(REPO, 'public_html/assets/apps/cadcraft/dev/dwg/read.js'));
const db = readDwg(bytes), v = db.version;
const n = db.objects.filter((o) => o.type === 'DIMASSOC').length;
ok(n === 6, `saved from the page as ${v}: ${n} DIMASSOC objects (6 expected of the file's 8)`, String(n));
ok(db.objects.filter((o) => o.type === 'DICTIONARY' && o.entries?.ACAD_DIMASSOC).length === 6, 'each with its dictionary');
await H.done(); finish();
