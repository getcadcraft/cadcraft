/** WORKSPACE / WSSAVE (workspace-cmd.js): matchLayout, ownId and both commands against a stub of the layout engine.  node tools/cadcraft-test/test-workspace-cmd.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../public_html/assets/apps/cadcraft/dev') + '/';
const load = (f) => import(pathToFileURL(APP + f).href);
const I = await load('i18n.js');
I.init({ strings: JSON.parse(fs.readFileSync(APP + 'lang/en.json', 'utf8')) });
const W = await load('workspace-cmd.js');
let n = 0, bad = 0;
const ok = (c, name, more = '') => { n++; if (!c) { bad++; console.log('FAIL ' + name + ' ' + more); } };
const eq = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name, JSON.stringify(a));

const names = ['Toolbox', 'PRO-cad1', 'PRO-cad2', 'Site work', 'Rail'];
eq(W.matchLayout(names, 'Site work'), { name: 'Site work' }, 'exact');
eq(W.matchLayout(names, 'SITE  WORK '), { name: 'Site work' }, 'capitals and spaces');
eq(W.matchLayout(names, 'si'), { name: 'Site work' }, 'unique start');
eq(W.matchLayout(names, 'x'), { none: true }, 'none');
eq(W.matchLayout(names, ''), { none: true }, 'empty');
eq(W.matchLayout(names, 'pro'), { several: ['PRO-cad1', 'PRO-cad2'] }, 'several');
eq(W.matchLayout(['Rail', 'Rail two'], 'rail'), { name: 'Rail' }, 'a whole name wins');
ok(W.ownId('Site work') === 'my-site-work', 'id');
ok(W.ownId('Site work', ['my-site-work']) === 'my-site-work-2', 'id taken');
ok(W.ownId('图层') === 'my-layout', 'id of a name with no latin letters');
ok(/^[a-z][a-z0-9-]{1,39}$/.test(W.ownId('x'.repeat(60), [W.ownId('x'.repeat(60))])), 'long id stays valid');

const defs = {};
W.installWorkspaceCommands((name, aliases, fn) => { defs[name] = { fn, aliases }; }, (k, label) => ({ key: k, label }));
eq(defs.WORKSPACE.aliases, ['WSCURRENT'], 'alias');

/** The stub engine and one command run over typed answers → the printed lines. */
const files = {};
let current = 'toolbox';
const builtins = [{ key: 'toolbox', name: 'Toolbox' }, { key: 'rail', name: 'Rail' }];
const stub = () => {
  globalThis.ccWorkspaceEngine = {
    get layout() { return current; },
    layouts: () => [...builtins.map((b) => ({ ...b, source: 'builtin', ok: true })), ...Object.entries(files).map(([id, l]) => ({ key: 'file:' + id, name: l.name, source: 'file', ok: true }))],
    editor: { derive: () => (current === 'standard' ? null : { id: 'my-' + current, name: 'My thing', blocks: [] }) },
    importText: (text) => { const l = JSON.parse(text); files[l.id] = l; return { ok: true, key: 'file:' + l.id }; },
    decide: () => {},
  };
  globalThis.ccShellWorkspace = { set: (k) => { current = k; } };
};
const run = async (cmd, answers) => {
  const out = [], asked = [];
  const next = async (p) => { asked.push(p); return answers.length ? answers.shift() : ''; };
  await defs[cmd].fn({ print: (s) => out.push(s), string: next, keyword: next, engine: { running: cmd } });
  return { out, asked };
};
stub();
let r = await run('WORKSPACE', ['?', 'nope', 'ra']);
ok(r.out.includes('  Toolbox (in use)') && r.out.includes('  Rail'), 'list marks the one in use', r.out.join('|'));
ok(r.out.filter((l) => l === 'Layouts:').length === 2, '? lists again');
ok(r.out.some((l) => l.includes('nope')) && r.asked.length === 3, 'none asks again');
ok(current === 'rail' && r.out.at(-1) === 'Layout: Rail', 'switched');
await run('WORKSPACE', ['']);
ok(current === 'rail', 'Enter leaves it');
r = await run('WSSAVE', ['Site work']);
ok(current === 'file:my-site-work' && files['my-site-work'].name === 'Site work', 'saved and in use', current);
r = await run('WSSAVE', ['site WORK', { option: 'N' }]);
ok(r.out.at(-1) === 'Nothing changed.' && files['my-site-work'].name === 'Site work', 'No changes nothing');
r = await run('WSSAVE', ['site work', 'Y']);
ok(Object.keys(files).length === 1, 'Yes replaces');
r = await run('WSSAVE', ['toolbox']);
ok(r.out[0].startsWith('Toolbox comes with') && Object.keys(files).length === 1, 'built-in refused', r.out[0]);
current = 'standard';
r = await run('WSSAVE', ['X']);
ok(r.asked.length === 0 && /classic|not one of/.test(r.out[0]), 'classic has nothing to save');
globalThis.ccWorkspaceEngine = null;
for (const c of ['WORKSPACE', 'WSSAVE']) { r = await run(c, ['a']); ok(r.out[0] === 'Layouts are not available here.' && !r.asked.length, c + ' without layouts'); }

console.log(`${n - bad} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
