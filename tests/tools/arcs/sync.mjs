#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sync.mjs — lib/arcs/ (cc-arcs, 0.9 FX.137) is canonical; each host carries a byte-identical copy in <app>/dev/arcs/.
 * Run it after every change to lib/arcs (nobody edits a copy). Name the hosts.
 *   node tools/arcs/sync.mjs [--check] cadcraft modelcraft …
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const LIB = path.join(ROOT, 'lib/arcs');
const args = process.argv.slice(2), check = args.includes('--check'), names = args.filter((a) => !a.startsWith('--'));
if (!names.length) { console.error('Name the hosts: node tools/arcs/sync.mjs [--check] cadcraft modelcraft'); process.exit(1); }
let diff = 0;
for (const name of names) {
  const dir = path.join(ROOT, 'public_html/assets/apps', name, 'dev/arcs');
  if (!fs.existsSync(path.dirname(dir))) { console.error(name + ': no such app'); diff++; continue; }
  if (!check) fs.mkdirSync(dir, { recursive: true });
  for (const n of fs.readdirSync(LIB).filter((f) => f.endsWith('.js'))) {
    const src = fs.readFileSync(path.join(LIB, n)), to = path.join(dir, n);
    if (fs.existsSync(to) && fs.readFileSync(to).equals(src)) continue;
    diff++;
    console.log((check ? 'differs: ' : 'copied: ') + name + '/dev/arcs/' + n);
    if (!check) fs.writeFileSync(to, src);
  }
}
process.exit(check && diff ? 1 : 0);
