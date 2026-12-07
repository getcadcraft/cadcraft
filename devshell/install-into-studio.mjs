/* SPDX-License-Identifier: Apache-2.0 */
/**
 * install-into-studio.mjs — put this branch's work into an installed CadCraft Studio (Windows), so it can be used
 * before a release carries it.
 *
 *   node devshell/install-into-studio.mjs [--studio "<folder of CadCraft Studio.exe>"] [--dry-run] [--running-ok]
 *   node devshell/install-into-studio.mjs --restore "<backup folder>" [--studio "<folder>"]
 *   node devshell/install-into-studio.mjs --check
 *
 * Only for the Studio release this branch is merged with (BASE below): the branch is that release plus its own changes, so
 * the installed app becomes the branch's app when the files that differ (FILES) are copied over it. The release's page
 * already holds every button and dialog this branch uses (the DWF button and dialog came with 0.13.0), so the page only
 * gets the English words this branch adds or changes, in its catalog; other languages come from the copied lang/ files.
 *
 * Nothing is changed unless everything is as expected: the version folder, every file to replace, the page and its
 * catalog are checked first. What is replaced goes to a backup folder beside the install (backup-before-branch-<time>),
 * with a list (backup.json); --restore puts that backup back and removes the files that were added. If a copy fails half
 * way, the backup is put back at once. --dry-run only says what would be done. --check (for whoever changes this branch)
 * compares FILES with git: every file under app/ that differs from the release's tag must be listed.
 *
 * Close Studio first; open it again afterwards. A Studio update replaces the files again: update, then run this again
 * from the branch made for that release.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const BASE = '0.13.0';
const TAG = 'cadcraft-v' + BASE;
/** Files of this branch the release does not have. */
const NEW = ['blockforms.js', 'glgeom.js', 'glpaint.js'];   // block forms and levels of detail; the view's lines and fills drawn by the graphics card
/** Every file under app/ that differs from the release (git diff --name-only cadcraft-v0.13.0 -- app), but for the sources a packed app does not hold (.md, .inc). */
const FILES = [...NEW,
  'view.js', 'walk.js', 'geom.js', 'doc.js', 'cadcraft.js', 'cadui-toolbar.js', 'drawaids-ui.js', 'lwdisplay.js', 'linetypes.js', 'hatch-gradient.js', 'blocks-panel.js',   // the view, colours, lineweights and sheets as AutoCAD shows them
  'mtext.js', 'mtext-draw.js', 'text-edit.js', 'font.js', 'shx.js', 'shx-text.js',   // MTEXT layout, SHX fonts
  'metafile.js', 'ole.js', 'pastepic.js', 'pictures.js', 'cadui-keys-paste.js', 'clipexport.js',   // OLE objects drawn from their metafile, pictures pasted as OLE
  'plot.js', 'dwf.js', 'plot-ui.js',   // plots and the DWF file (plot-ui.js: the DWF made from the dialog was empty, in the release too)
  'dwg-import.js', 'dwg-save.js', 'dxf.js', 'dxf2000.js', 'dxfver.js',
  'dwg/container-write.js', 'dwg/lz-r2004-write.js', 'dwg/objects-read.js', 'dwg/objects-write.js', 'dwg/r2007-write.js', 'dwg/r2007.js', 'dwg/read.js', 'dwg/write.js',
  'help/help.js', 'help/help.en.c8.js', 'help/help.en.search.js', 'help/help.sr-Cyrl.c8.js', 'help/help.sr-Cyrl.search.js',   // one row of "Not built yet"
  'lang/en.json', 'lang/pt-BR.json'];
/** What the edition packer leaves out of a packed app (devshell/edition.mjs): sources rendered into the page or compiled already. */
const NOT_PACKED = /^(ui|settings)\.inc$|\.md$|(^|\/)\.|^addons\/[^/]+\/test(\/|$)/;
/** Sources that become the page's markup: this script does not change markup, so they must be the release's own. */
const MARKUP = /^(ui|settings)\.inc$/;

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(REPO, 'app');
const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const STUDIO = path.resolve(opt('--studio') || path.join(process.env.LOCALAPPDATA || '', 'CadCraft Studio'));
const APP = path.join(STUDIO, 'app/apps/cadcraft');
const PAGE = path.join(APP, 'index.html');
const VER = [BASE, BASE.replace(/\.0$/, '')].map((v) => path.join(APP, 'assets/apps/cadcraft', v)).find((d) => fs.existsSync(d)) || path.join(APP, 'assets/apps/cadcraft', BASE);   // the packer names 0.13.0's folder 0.13
const DRY = args.includes('--dry-run');
const fail = (why) => { console.error(why); process.exit(1); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sameFile = (a, b) => { try { return fs.readFileSync(a).equals(fs.readFileSync(b)); } catch { return false; } };   // a missing file is never the same
const copyTo = (from, to) => { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to); };

if (args.includes('--check')) {
  const r = spawnSync('git', ['diff', '--name-only', TAG, '--', 'app'], { cwd: REPO, encoding: 'utf8' });
  if (r.status !== 0) fail(`git could not compare with the tag ${TAG} (fetch it first): ${(r.stderr || '').trim()}`);
  const all = r.stdout.split(/\r?\n/).filter(Boolean).map((f) => f.replace(/^app\//, ''));
  const want = all.filter((f) => !NOT_PACKED.test(f));
  const markup = all.filter((f) => MARKUP.test(f));
  const missing = want.filter((f) => !FILES.includes(f)), extra = FILES.filter((f) => !want.includes(f));
  const notNew = NEW.filter((f) => spawnSync('git', ['cat-file', '-e', `${TAG}:app/${f}`], { cwd: REPO }).status === 0);
  if (missing.length) console.error(`Differ from ${TAG} but are not in FILES: ${missing.join(', ')}`);
  if (extra.length) console.error(`In FILES but the same as ${TAG}: ${extra.join(', ')}`);
  if (notNew.length) console.error(`In NEW but ${TAG} has them: ${notNew.join(', ')}`);
  if (markup.length) console.error(`The page's markup differs from ${TAG} (${markup.join(', ')}): this script does not change markup.`);
  if (missing.length || extra.length || notNew.length || markup.length) process.exit(1);
  console.log(`FILES holds the ${FILES.length} files that differ from ${TAG}; the page's markup is the release's.`);
  process.exit(0);
}

if (!fs.existsSync(PAGE)) fail(`No CadCraft in "${STUDIO}" (give the folder of CadCraft Studio.exe with --studio). Nothing changed.`);
if (!fs.existsSync(VER)) {
  const has = fs.existsSync(path.dirname(VER)) ? fs.readdirSync(path.dirname(VER)).join(', ') : 'no version folder';
  fail(`This Studio has CadCraft ${has}, not ${BASE}. This branch is made for ${BASE}: update Studio to ${BASE} first. Nothing changed.`);
}
/** Is the Studio in this folder open? (Windows; a copy of the folder without the program is never "open".) */
function studioRuns() {
  if (process.platform !== 'win32' || !fs.existsSync(path.join(STUDIO, 'CadCraft Studio.exe'))) return false;
  const r = spawnSync('tasklist', ['/FI', 'IMAGENAME eq CadCraft Studio.exe', '/FO', 'CSV', '/NH'], { encoding: 'utf8' });
  return r.status === 0 && /CadCraft Studio\.exe/i.test(r.stdout || '');
}
if (!DRY && !args.includes('--running-ok') && studioRuns()) fail('CadCraft Studio is open: close it first, then run this again. Nothing changed.');

/** Put a backup back: the replaced files and the page as they were, the added files removed. → what it did, in words */
function putBack(BK) {
  const list = JSON.parse(fs.readFileSync(path.join(BK, 'backup.json'), 'utf8'));
  for (const f of list.replaced) if (!sameFile(path.join(BK, f), path.join(VER, f))) fs.copyFileSync(path.join(BK, f), path.join(VER, f));   // only what was changed: a file that could not be written is as it was
  for (const f of list.added) fs.rmSync(path.join(VER, f), { force: true });
  if (list.page && !sameFile(path.join(BK, 'index.html'), PAGE)) fs.copyFileSync(path.join(BK, 'index.html'), PAGE);
  return `${list.replaced.length} files put back, ${list.added.length} removed${list.page ? ', the page put back' : ''}`;
}

if (args.includes('--restore')) {
  const BK = path.resolve(opt('--restore') || '');
  if (!opt('--restore') || !fs.existsSync(path.join(BK, 'backup.json'))) fail(`"${BK}" is not a backup made by this script (no backup.json in it). Nothing changed.`);
  let list;
  try { list = JSON.parse(fs.readFileSync(path.join(BK, 'backup.json'), 'utf8')); } catch (e) { fail(`The list in "${BK}" cannot be read (${e.message}). Nothing changed.`); }
  if (list.base !== BASE || !Array.isArray(list.replaced) || !Array.isArray(list.added)) fail(`That backup is for CadCraft ${list.base}, not ${BASE}. Nothing changed.`);
  const gone = [...list.replaced, ...(list.page ? ['index.html'] : [])].filter((f) => !fs.existsSync(path.join(BK, f)));
  if (gone.length) fail(`The backup lacks ${gone.length} of its files (${gone.slice(0, 5).join(', ')}). Nothing changed.`);
  console.log(`Restored from ${BK}: ${putBack(BK)}.`);
  process.exit(0);
}

// ---- what there is to do, found before anything is changed
const noSrc = FILES.filter((f) => !fs.existsSync(path.join(SRC, f)));
if (noSrc.length) fail(`This checkout lacks ${noSrc.join(', ')}: run the script from the whole branch. Nothing changed.`);
const noDst = FILES.filter((f) => !NEW.includes(f) && !fs.existsSync(path.join(VER, f)));
if (noDst.length) fail(`The installed CadCraft ${BASE} lacks files that release has (${noDst.slice(0, 8).join(', ')}${noDst.length > 8 ? ', …' : ''}): it is not laid out as expected. Nothing changed.`);
const todo = FILES.filter((f) => !sameFile(path.join(SRC, f), path.join(VER, f)));

/** The page's English catalog as the release writes it (PHP's json_encode with its HEX flags: no <, >, &, ' or " inside a string, so "</script>" can never be in it). */
const pageJson = (o) => JSON.stringify(o).replace(/\\(.)/g, (m, c) => (c === '"' ? '\\u0022' : m)).replace(/</g, '\\u003C').replace(/>/g, '\\u003E').replace(/&/g, '\\u0026').replace(/'/g, '\\u0027')
  .replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
const CATALOG = /(<script type="application\/json" id="cc-lang">)([\s\S]*?)(<\/script>)/;
const PRINTED = /<script type="application\/json" id="cc-lang-printed">([\s\S]*?)<\/script>/;
const pageBytes = fs.readFileSync(PAGE);
const html = pageBytes.toString('utf8');
if (!Buffer.from(html, 'utf8').equals(pageBytes)) fail('The page is not UTF-8 text: it is not as expected. Nothing changed.');
if (!html.includes('data-plot-dwf')) fail(`The page has no DWF button, so it is not the page of CadCraft ${BASE}. Nothing changed.`);
const at = html.match(CATALOG);
if (!at) fail('The page has no catalog of English words (script id="cc-lang"): it is not as expected. Nothing changed.');
let cat;
try { cat = JSON.parse(at[2]); } catch (e) { fail(`The page's catalog of words cannot be read (${e.message}). Nothing changed.`); }
if (!cat || typeof cat.strings !== 'object' || !cat.strings || Array.isArray(cat.strings)) fail('The page\'s catalog has no "strings": it is not as expected. Nothing changed.');

const en = JSON.parse(fs.readFileSync(path.join(SRC, 'lang/en.json'), 'utf8'));
let enWas = {};
try { enWas = JSON.parse(fs.readFileSync(path.join(VER, 'lang/en.json'), 'utf8')); } catch (e) { fail(`The installed lang/en.json cannot be read (${e.message}). Nothing changed.`); }
// A word goes into the page when the page lacks it or holds what the installed en.json holds; a word the page words
// in its own way (neither the installed file's nor this branch's) is left as it is and named.
const words = [], kept = [];
for (const k of Object.keys(en)) {
  if (k.startsWith('@') || same(cat.strings[k], en[k])) continue;
  if (k in cat.strings && !same(cat.strings[k], enWas[k])) { kept.push(k); continue; }
  cat.strings[k] = en[k]; words.push(k);
}
let page = null;
if (words.length) {
  page = html.slice(0, at.index) + at[1] + pageJson(cat) + at[3] + html.slice(at.index + at[0].length);
  const back = page.match(CATALOG);   // read it back as the browser will
  if (!back || !same(JSON.parse(back[2]), cat) || page.split('</script>').length !== html.split('</script>').length) fail('The changed page does not read back as written. Nothing changed.');
}
let printed = [];
try { const p = html.match(PRINTED); if (p) { const list = JSON.parse(p[1]); printed = words.filter((k) => list.some((e) => e && e[0] === k)); } } catch { /* a list this script does not need */ }

const added = todo.filter((f) => !fs.existsSync(path.join(VER, f))), replaced = todo.filter((f) => !added.includes(f));
console.log(`CadCraft ${BASE} in ${STUDIO}`);
console.log(`  files: ${replaced.length} to replace, ${added.length} to add, ${FILES.length - todo.length} already this branch's`);
console.log(`  page:  ${words.length ? `${words.length} English words to put in its catalog (${words.join(', ')})` : 'has every word already'}`);
if (kept.length) console.log(`  note:  ${kept.length} words the page words in its own way are left as they are (${kept.slice(0, 6).join(', ')}${kept.length > 6 ? ', …' : ''})`);
if (printed.length) console.log(`  note:  ${printed.join(', ')} ${printed.length > 1 ? 'are' : 'is'} also written in the page itself, in English as the release had ${printed.length > 1 ? 'them' : 'it'}`);
if (!todo.length && !page) { console.log('Already installed: nothing to do.'); process.exit(0); }
if (DRY) { console.log('Dry run: nothing changed.'); process.exit(0); }

// ---- the backup, then the change; a failure half way puts the backup back
const BK = path.join(STUDIO, `backup-before-branch-${new Date().toISOString().replace(/[:.]/g, '-')}`);
try {
  for (const f of replaced) copyTo(path.join(VER, f), path.join(BK, f));
  if (page) copyTo(PAGE, path.join(BK, 'index.html'));
  fs.mkdirSync(BK, { recursive: true });
  fs.writeFileSync(path.join(BK, 'backup.json'), JSON.stringify({ format: 'cadcraft-branch-backup', base: BASE, at: new Date().toISOString(), studio: STUDIO, replaced, added, page: !!page, words }, null, 2) + '\n');
} catch (e) { fail(`The backup could not be written (${e.message}). Nothing changed.`); }
try {
  for (const f of todo) copyTo(path.join(SRC, f), path.join(VER, f));
  if (page) fs.writeFileSync(PAGE, page);
  const wrong = FILES.filter((f) => !sameFile(path.join(SRC, f), path.join(VER, f)));
  if (wrong.length) throw new Error(`${wrong.length} files did not arrive (${wrong.slice(0, 5).join(', ')})`);
} catch (e) {
  let undone;
  try { undone = putBack(BK); } catch (e2) { fail(`The install failed (${e.message}) and the backup could not be put back (${e2.message}). Put it back by hand: index.html → ${APP}, the rest → ${VER}, from ${BK}`); }
  fail(`The install failed (${e.message}). The backup was put back (${undone}): Studio is as it was. Is Studio closed?`);
}
console.log(`Installed. Backup: ${BK}`);
console.log(`To go back: node devshell/install-into-studio.mjs --restore "${BK}"`);
