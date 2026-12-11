// SPDX-License-Identifier: Apache-2.0
// MW.260: backup and autosave files (backupfile.js) and the backup written on save (backup-save.js), with fake folders and a fake desktop bridge.
//   node bin/test-cadcraft-backup.mjs
const D = new URL('../public_html/assets/apps/cadcraft/dev/', import.meta.url);
const F = await import(new URL('backupfile.js', D));
const B = await import(new URL('backup-save.js', D));
const { textToBinaryDxf } = await import(new URL('dxf-binary.js', D));

let pass = 0, fail = 0;
const ok = (c, what) => { if (c) pass++; else { fail++; console.log('FAIL ' + what); } };
const enc = (s) => new TextEncoder().encode(s), dec = (b) => new TextDecoder().decode(b);

// ---- the sniff: by content, never by name ----
for (const v of ['AC1012', 'AC1014', 'AC1015', 'AC1018', 'AC1021', 'AC1024', 'AC1027', 'AC1032', 'AC1009']) ok(F.sniffDrawing(enc(v + '\0\0\0\0\0')) === 'dwg', 'DWG ' + v);
const dxf = '  0\nSECTION\n  2\nHEADER\n  0\nENDSEC\n  0\nEOF\n';
ok(F.sniffDrawing(enc(dxf)) === 'dxf', 'text DXF');
ok(F.sniffDrawing(enc(dxf.replace(/\n/g, '\r\n'))) === 'dxf', 'text DXF, CRLF');
ok(F.sniffDrawing(new Uint8Array([0xef, 0xbb, 0xbf, ...enc(dxf)])) === 'dxf', 'text DXF with a byte order mark');
ok(F.sniffDrawing(enc('999\nmade by a program\n999\nanother\n' + dxf)) === 'dxf', 'text DXF after comments');
ok(F.sniffDrawing(textToBinaryDxf(dxf)) === 'dxf', 'binary DXF');
ok(F.sniffDrawing(enc('This is a letter, not a drawing.\n')) === null, 'a text file is refused');
ok(F.sniffDrawing(enc('0\nbananas\n')) === null, 'a 0 line without SECTION is refused');
ok(F.sniffDrawing(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])) === null, 'garbage is refused');
ok(F.sniffDrawing(enc('PK\x03\x04 zip')) === null, 'a zip is refused');
ok(F.sniffDrawing(new Uint8Array(0)) === null && F.sniffDrawing(enc('AC10')) === null, 'empty and cut-off files are refused');

// ---- names ----
ok(F.isBackupName('plan.bak') && F.isBackupName('PLAN.SV$') && !F.isBackupName('plan.dwg') && !F.isBackupName('plan.bak.txt'), 'which names are backups');
ok(F.backupStem('plan.bak') === 'plan' && F.backupStem('plan.sv$') === 'plan' && F.backupStem('plan.dwg.bak') === 'plan' && F.backupStem('a.b.bak') === 'a.b', 'the opened drawing\'s name');
const H = await import(new URL('host.js', D));   // the app's own copy of the shell's host adapter (the one file a one-app clone has)
const types = [{ description: 'Backups', extensions: ['.bak', '.sv$'] }, { description: 'Autosave', extensions: ['.sv$'] }];
ok(H.inputAccept(types) === '.bak,.sv$,.sv$' && H.desktopFilters(types)[0].extensions.join() === 'bak,sv$', 'the file input and the desktop dialog list .sv$');
ok(H.fsaTypes(types).length === 1 && Object.values(H.fsaTypes(types)[0].accept).flat().join() === '.bak', 'the browser picker, which refuses a "$", gets none');
const n1 = F.folderBackupName('C:\\Work\\Site A\\plan.dwg'), n2 = F.folderBackupName('C:\\Other\\Site A\\plan.dwg'), n3 = F.folderBackupName('c:\\work\\site a\\plan.dwg');
ok(/^plan \[Site A [0-9a-f]{8}\]\.bak$/.test(n1), 'one folder: the name carries the folder: ' + n1);
ok(n1 !== n2, 'two folders of one name do not collide');
ok(n1.slice(-13) === n3.slice(-13), 'Windows paths: case does not matter');
ok(!/[\\/:*?"<>|]/.test(F.folderBackupName('/home/a/we:ird*?"<>|/pl|an.dwg')), 'Windows-safe');
ok(/^plan \[top [0-9a-f]{8}\]\.bak$/.test(F.folderBackupName('/plan.dwg')), 'a file at the root');
ok(F.numberedBackupName('plan') === 'plan.bak' && F.numberedBackupName('plan', 2) === 'plan (2).bak', 'numbers');

// ---- fake folders ----
class FileH {
  constructor(name, text = '') { this.kind = 'file'; this.name = name; this.bytes = enc(text); }
  async isSameEntry(o) { return o === this; }
  async getFile() { return new Blob([this.bytes]); }
  async createWritable() { const f = this; let parts = []; return { write: async (b) => parts.push(b), close: async () => { f.bytes = new Uint8Array(await new Blob(parts).arrayBuffer()); } }; }
}
class DirH {
  constructor(name) { this.kind = 'directory'; this.name = name; this.entries = new Map(); this.permission = 'granted'; this.clicked = 'granted'; }
  add(h) { this.entries.set(h.name, h); return h; }
  async isSameEntry(o) { return o === this; }
  async queryPermission() { return this.permission; }
  async requestPermission() { return (this.permission = this.clicked); }
  async getFileHandle(n, o) { let h = this.entries.get(n); if (!h) { if (!o?.create) throw Object.assign(new Error('no'), { name: 'NotFoundError' }); h = this.add(new FileH(n)); } return h; }
  async getDirectoryHandle(n) { return this.entries.get(n); }
  async resolve(f) { for (const [n, h] of this.entries) { if (h === f) return [n]; if (h.kind === 'directory') { const r = await h.resolve(f); if (r) return [n, ...r]; } } return null; }
}
const text = (d, n) => (d.entries.has(n) ? dec(d.entries.get(n).bytes) : null);
const doc = () => ({ meta: {} });
const keeper = ({ mode, picks = [], answer = 'go', desktop = null, folders = [] }) => {
  const said = [], asked = [], m = { mode };
  const win = desktop ? {} : { showDirectoryPicker: async () => { const d = picks.shift(); if (!d) throw Object.assign(new Error('closed'), { name: 'AbortError' }); return d; } };
  const fileHost = { desktop, pickFolder: async () => { const p = folders.shift(); if (!p) return null; desktop.granted.push(p); return { name: p.split('/').pop(), path: p }; } };
  const k = B.createBackupKeeper({ mode: () => m.mode, fileHost, store: B.backupStore(null), win, ask: async (q) => { asked.push(q.text); return answer; }, print: (s) => said.push(s), t: (key, v) => key + (v ? ' ' + JSON.stringify(v) : '') });
  return { k, said, asked, m };
};
const down = (name) => ({ how: 'downloaded', name, path: null, target: null });
const save = async (k, d, data, result = down('plan.dwg'), target = null, handle = null) => { const job = await k.prepare(d, target); return job ? job.commit({ result, data: enc(data), handle }) : null; };

// ---- browser, beside: two saves; the backup holds the state before the last one ----
{
  const work = new DirH('work'), sub = work.add(new DirH('site')), h = sub.add(new FileH('plan.dwg', 'opened'));
  const { k, asked } = keeper({ mode: 'beside', picks: [work] });
  const d = doc();
  await k.opened(d, new File([h.bytes], 'plan.dwg'), { handle: h });
  await save(k, d, 'first');
  ok(text(sub, 'plan.bak') === 'opened', 'first save: the drawing as opened, beside it (a folder above was chosen)');
  await save(k, d, 'second');
  ok(text(sub, 'plan.bak') === 'first', 'second save: the state before the last save');
  ok(asked.length === 1, 'the folder is asked for once');
  ok(dec(h.bytes) === 'opened', 'the drawing file itself is not written by the keeper');
  await save(k, d, 'copy', down('plan-copy.dwg'));
  ok(!sub.entries.has('plan-copy.bak') && text(sub, 'plan.bak') === 'first', 'a save under another name starts afresh');
}
{
  const other = new DirH('elsewhere'), h = new FileH('plan.dwg', 'opened');
  const { k, said } = keeper({ mode: 'beside', picks: [other] });
  const d = doc();
  await k.opened(d, new File([h.bytes], 'plan.dwg'), { handle: h });
  const r = await save(k, d, 'first');
  ok(r.why && said.some((s) => s.startsWith('backup.failed')) && !other.entries.size, 'a folder that does not hold the drawing: said, nothing written');
}
{
  const { k, said } = keeper({ mode: 'beside', answer: 'cancel' });
  const d = doc(), h = new FileH('plan.dwg', 'opened');
  await k.opened(d, new File([h.bytes], 'plan.dwg'), { handle: h });
  ok((await save(k, d, 'first')).skipped && said.includes('backup.skipped'), 'Not this time: said, the save stands');
  const d2 = doc();
  await k.opened(d2, new File([h.bytes], 'plan.dwg'), null);
  ok((await save(k, d2, 'first')).why === 'backup.why.no_place', 'no file handle: no place beside');
}
// ---- browser, one folder: two drawings of one name; a file that is not ours stays ----
{
  const backups = new DirH('backups'); backups.add(new FileH('plan.bak', 'somebody else'));
  const { k } = keeper({ mode: 'folder', picks: [backups] });
  const a = new FileH('plan.dwg', 'A0'), b = new FileH('plan.dwg', 'B0'), da = doc(), db = doc();
  await k.opened(da, new File([a.bytes], 'plan.dwg'), { handle: a });
  await k.opened(db, new File([b.bytes], 'plan.dwg'), { handle: b });
  await save(k, da, 'A1'); await save(k, db, 'B1'); await save(k, da, 'A2');
  ok(text(backups, 'plan.bak') === 'somebody else', 'an existing file we did not write is left alone');
  ok(text(backups, 'plan (2).bak') === 'A1' && text(backups, 'plan (3).bak') === 'B0', 'two drawings of one name keep their own backups: ' + [...backups.entries.keys()].join(', '));
  backups.permission = 'prompt';
  await save(k, db, 'B2');
  ok(text(backups, 'plan (3).bak') === 'B1', 'a lapsed permission is asked for again');
  backups.permission = 'prompt'; backups.clicked = 'denied';
  ok((await save(k, db, 'B3')).why === 'backup.why.permission', 'a refused permission is said');
}
// ---- off by default; switched on after the open; a save while off ----
{
  const work = new DirH('w'), h = work.add(new FileH('plan.dwg', 'opened'));
  const { k, m } = keeper({ mode: 'off', picks: [work] });
  const d = doc();
  await k.opened(d, new File([h.bytes], 'plan.dwg'), { handle: h });
  ok((await k.prepare(d)) === null && !work.entries.has('plan.bak'), 'off: nothing');
  m.mode = 'beside';
  await save(k, d, 'first');
  ok(!work.entries.has('plan.bak'), 'after a save made with the setting off, the older file is not passed off as the previous one');
  await save(k, d, 'second');
  ok(text(work, 'plan.bak') === 'first', 'the next save is backed up');
  const d2 = doc(), k2 = keeper({ mode: 'off', picks: [work] });
  await k2.k.opened(d2, new File([h.bytes], 'plan.dwg'), { handle: h });
  k2.m.mode = 'beside';
  await save(k2.k, d2, 'x');
  ok(text(work, 'plan.bak') === 'opened', 'switched on after the open: read from the file');
}
// ---- Save as in the browser's window ----
{
  const work = new DirH('w'), h = work.add(new FileH('plan.dwg', 'opened')), to = work.add(new FileH('new.dwg'));
  const { k } = keeper({ mode: 'beside', picks: [work] });
  const d = doc();
  await k.opened(d, new File([h.bytes], 'plan.dwg'), { handle: h });
  await save(k, d, 'v1', { how: 'written', name: 'new.dwg', path: null, target: null }, null, to);
  ok(!work.entries.has('new.bak') && !work.entries.has('plan.bak'), 'Save as to a new file: no backup');
  await save(k, d, 'v2', { how: 'written', name: 'new.dwg', path: null, target: null }, null, to);
  ok(text(work, 'new.bak') === 'v1', 'Save as onto the same file again: backed up');
}
// ---- desktop: the shell writes only what the person chose ----
const desktop = () => {
  const files = new Map([['/p/a/plan.dwg', enc('disk0')], ['/p/b/plan.dwg', enc('diskB')]]);
  const d = { files, granted: [], openFolderDialog: async () => null,
    readFile: async (p) => files.get(p),
    writeFile: async (p, bytes) => { if (!d.granted.some((g) => p.startsWith(g + '/'))) throw new Error('not_allowed: outside'); files.set(p, bytes); } };
  return d;
};
const written = (name, path) => ({ how: 'written', name, path, target: null });
{
  const dk = desktop();
  const { k, asked } = keeper({ mode: 'beside', desktop: dk, folders: ['/p/a'] });
  const d = doc();
  await save(k, d, 'first', written('plan.dwg', '/p/a/plan.dwg'), { path: '/p/a/plan.dwg' });
  ok(dec(dk.files.get('/p/a/plan.bak')) === 'disk0' && asked.length === 1, 'desktop beside: the file on disk before the save, after the folder was chosen');
  dk.files.set('/p/a/plan.dwg', enc('first'));
  await save(k, d, 'second', written('plan.dwg', '/p/a/plan.dwg'), { path: '/p/a/plan.dwg' });
  ok(dec(dk.files.get('/p/a/plan.bak')) === 'first' && asked.length === 1, 'desktop beside: second save, not asked again');
}
{
  const dk = desktop();
  const { k } = keeper({ mode: 'folder', desktop: dk, folders: ['/bk'] });
  for (const p of ['/p/a/plan.dwg', '/p/b/plan.dwg']) await save(k, doc(), 'x', written('plan.dwg', p), { path: p });
  const got = [...dk.files.keys()].filter((p) => p.startsWith('/bk/')).sort();
  ok(got.length === 2 && got[0].startsWith('/bk/plan [a ') && got[1].startsWith('/bk/plan [b '), 'desktop one folder: two names: ' + got.join(', '));
}
ok(B.canKeepBackups({ desktop: null }, {}) === false && B.canKeepBackups({ desktop: null }, { showDirectoryPicker() {} }) === true && B.canKeepBackups({ desktop: { writeFile() {} } }, {}) === false, 'offered only with folder access, or a shell with the folder dialog');

console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
