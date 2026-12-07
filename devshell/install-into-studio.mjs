/* SPDX-License-Identifier: Apache-2.0 */
/**
 * install-into-studio.mjs — put this branch's DWF export into an installed CadCraft Studio (Windows), so it can be used
 * before a release carries it.
 *
 *   node devshell/install-into-studio.mjs [--studio "<folder of CadCraft Studio.exe>"]
 *
 * Only for the Studio release this branch was made on (BASE below): its files are those of that release plus this change.
 * It copies the changed modules, styles and language files into the installed app, adds the DWF button and dialog to the
 * packed page (in English; the page's own language boot translates them by key) and keeps a backup of everything it
 * replaces beside the install. Close Studio first; open it again afterwards. A Studio update replaces the files again.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = '0.12.1';
const FILES = ['dwf.js', 'plot-ui.js', 'view.js', 'mtext.js', 'geom.js', 'plot.js', 'sheetset-archive.js', 'dwg-import.js', 'dxf.js', 'mtext-draw.js', 'doc.js', 'font.js', 'text-edit.js',
  'blockforms.js', 'blocks-panel.js', 'cadui-keys-paste.js', 'clipexport.js', 'hatch-gradient.js', 'metafile.js', 'ole.js', 'pastepic.js', 'pictures.js', 'walk.js', 'dwg-save.js', 'dxf2000.js', 'linetypes.js', 'shx-text.js', 'shx.js',
  'lwdisplay.js', 'drawaids-ui.js', 'cadcraft.js', 'cadui-toolbar.js', 'dwg/objects-write.js',   // the sheet as AutoCAD shows a layout; lineweights as AutoCAD shows them
  'dxfver.js', 'dwg/container-write.js', 'dwg/lz-r2004-write.js', 'dwg/objects-read.js', 'dwg/r2007-write.js', 'dwg/r2007.js', 'dwg/read.js', 'dwg/write.js',
  'glgeom.js', 'glpaint.js',   // the view's lines and fills drawn by the graphics card
  'cadcraft.css', 'lang/en.json', 'lang/pt-BR.json'];
/** Words of this branch that are not in the DWF dialog: the page keeps its English in a catalog of its own. */
const MORE_KEYS = (k) => k.startsWith('drawaids.') || k === 'status.lwt.title';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(REPO, 'app');
const arg = process.argv.indexOf('--studio');
const STUDIO = arg > 0 ? process.argv[arg + 1] : path.join(process.env.LOCALAPPDATA || '', 'CadCraft Studio');
const APP = path.join(STUDIO, 'app/apps/cadcraft');
const VER = path.join(APP, 'assets/apps/cadcraft', BASE);
const fail = (why) => { console.error(why); process.exit(1); };

if (!fs.existsSync(path.join(APP, 'index.html'))) fail(`No CadCraft in "${STUDIO}" (give the folder with --studio).`);
if (!fs.existsSync(VER)) fail(`This Studio has CadCraft ${fs.readdirSync(path.join(APP, 'assets/apps/cadcraft')).join(', ')}, not ${BASE}: nothing changed.`);

let html = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
const en = JSON.parse(fs.readFileSync(path.join(SRC, 'lang/en.json'), 'utf8'));
const backupDirs = (BK) => { for (const f of FILES) fs.mkdirSync(path.dirname(path.join(BK, f)), { recursive: true }); };
/** The page's own English catalog with this branch's other words (MORE_KEYS) → the page, or null when it has them all. */
const withWords = (page) => {
  let changed = false;
  const out = page.replace(/(<script type="application\/json" id="cc-lang">)([\s\S]*?)(<\/script>)/, (_, a, j, c) => {
    const o = JSON.parse(j);
    for (const k of Object.keys(en).filter(MORE_KEYS)) if (o.strings[k] !== en[k]) { o.strings[k] = en[k]; changed = true; }
    return a + JSON.stringify(o).replace(/</g, '\\u003c') + c;
  });
  return changed ? out : null;
};
if (html.includes('data-plot-dwf')) {   // installed before: the modules are copied again (an update of this branch); the page only gets the words it lacks
  const BK = path.join(STUDIO, `backup-before-update-${new Date().toISOString().replace(/[:.]/g, '-')}`);
  backupDirs(BK);
  for (const f of FILES) { if (fs.existsSync(path.join(VER, f))) fs.copyFileSync(path.join(VER, f), path.join(BK, f)); fs.copyFileSync(path.join(SRC, f), path.join(VER, f)); }
  const page = withWords(html);
  if (page) { fs.copyFileSync(path.join(APP, 'index.html'), path.join(BK, 'index.html')); fs.writeFileSync(path.join(APP, 'index.html'), page); }
  console.log(`Updated (the page already had the DWF dialog). Backup of the files replaced: ${BK}`);
  process.exit(0);
}

// the page: this change's markup (from ui.inc, in English), its strings in the catalog, its keys in the printed list
const inc = fs.readFileSync(path.join(SRC, 'ui.inc'), 'utf8').split('\r\n').join('\n');
const used = [];
const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const php = (x) => x.replace(/<\?php[\s\S]*?\?>\n?/g, '').replace(/<\?= Lang::e\('([^']+)'\) \?>/g, (_, k) => { used.push(k); return esc(en[k]); });
const btn = php(inc.match(/ *<button[^\n]*data-plot-dwf[^\n]*\n/)[0]);
const dlg = php(inc.match(/ *<dialog class="cc-dialog" data-dwf[\s\S]*?<\/dialog>\n/)[0]);
const nl = html.includes('\r\n') ? '\r\n' : '\n';
const fix = (s) => s.split('\n').join(nl);
let n = 0;
html = html.replace(/( *<button[^\n]*data-plot-png)/, (m) => { n++; return fix(btn) + m; });
html = html.replace(/( *<footer class="cc-status")/, (m) => { n++; return fix(dlg + '\n') + m; });
const keys = Object.keys(en).filter((k) => k.startsWith('plot.dwf') || k === 'plot.making_dwf' || MORE_KEYS(k));
html = html.replace(/(<script type="application\/json" id="cc-lang">)([\s\S]*?)(<\/script>)/, (_, a, j, c) => {
  n++; const o = JSON.parse(j); for (const k of keys) o.strings[k] = en[k];
  return a + JSON.stringify(o).replace(/</g, '\\u003c') + c;
});
html = html.replace(/(<script type="application\/json" id="cc-lang-printed">)([\s\S]*?)(<\/script>)/, (_, a, j, c) => {
  n++; const list = JSON.parse(j);
  const iPng = list.findIndex((p) => p[0] === 'plot.png.title');
  list.splice(iPng < 0 ? list.length : iPng, 0, ...used.slice(0, 2).map((k) => [k]));   // the button, before the PNG one
  const iFoot = list.findIndex((p) => p[0] === 'ui.status');
  list.splice(iFoot < 0 ? list.length : iFoot, 0, ...used.slice(2).map((k) => [k]));   // the dialog, before the status bar
  return a + JSON.stringify(list).replace(/</g, '\\u003c') + c;
});
if (n !== 4) fail(`The page is not as expected (${n} of 4 places found): nothing changed.`);

const BK = path.join(STUDIO, `backup-before-dwf-${new Date().toISOString().replace(/[:.]/g, '-')}`);
backupDirs(BK);
fs.copyFileSync(path.join(APP, 'index.html'), path.join(BK, 'index.html'));
for (const f of FILES) if (fs.existsSync(path.join(VER, f))) fs.copyFileSync(path.join(VER, f), path.join(BK, f));
for (const f of FILES) fs.copyFileSync(path.join(SRC, f), path.join(VER, f));
fs.writeFileSync(path.join(APP, 'index.html'), html);
console.log(`Installed. Backup (index.html → ${APP}, the rest → ${VER}): ${BK}`);
