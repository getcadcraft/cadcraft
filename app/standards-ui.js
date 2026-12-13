/* SPDX-License-Identifier: Apache-2.0 */
/**
 * standards-ui.js — the windows of STANDARDS and CHECKSTANDARDS (MW.240). The format, the checks and the fixes are
 * standards.js; what the drawing keeps (attached files, ignored findings) is standards-file.js.
 *
 * A browser page cannot open a path again, so the text of each attached file is kept on this computer (localStorage
 * "cadcraft.standards.files", the last eight) and found by its name; CadCraft Studio keeps the path and reads the file again.
 * The named sets of checks are the person's own (localStorage "cadcraft.standards.routines").
 *
 * Test hooks: dialog[data-stds-files] ([data-stds-attach] [data-stds-name] [data-stds-save] [data-stds-check]
 * li[data-stds-file="name"]); dialog[data-stds-check-panel] (li[data-stds-finding="key"] with [data-stds-go] [data-stds-fix]
 * [data-stds-target] [data-stds-ignore]; [data-stds-fixall="code"]; [data-stds-ignored] [data-stds-restore];
 * [data-stds-routines] li[data-stds-routine="id"], [data-stds-up] [data-stds-set-name] [data-stds-set-save] [data-stds-set]).
 */
import { check, fix, fixAll, ignore, restore, attach, detach, record, mergeStandards, parseStandards, writeStandards, standardsFromDoc, cleanStandards, cleanRoutines, EXTENSION } from './standards.js';
import { entityBounds } from './geom.js';
import { LUNITS } from './units.js';

const FILES = 'cadcraft.standards.files', SETS = 'cadcraft.standards.routines';
const KEEP = 8, KEEP_CHARS = 1_500_000, SHOWN = 300;
const CSS = `
.cc-stds-files { width: min(34rem, calc(100vw - 2rem)); max-width: none; }
.cc-stds-panel { width: min(30rem, calc(100vw - 2rem)); position: fixed; inset: auto 1rem auto auto; top: 5.5rem; margin: 0; z-index: 60; }
.cc:has(.cc-rev-panel[open]) .cc-stds-panel { right: calc(min(32rem, 100vw - 2rem) + 2rem); }   /* FX.1097: beside Review changes, not over it */
@media (max-width: 68rem) { .cc:has(.cc-rev-panel[open]) .cc-stds-panel { right: 1rem; top: 14rem; } }
.cc-stds-body { padding: .6rem 1rem; max-height: min(70vh, calc(100vh - 12rem)); overflow: auto; }
.cc-stds :is(input[type=text], select) { min-width: 0; }
.cc-stds ul { list-style: none; margin: 0; padding: 0; }
.cc-stds-row > select { width: auto; max-width: 14rem; flex: 0 1 auto; }
.cc-stds-row > input[type=text] { width: auto; flex: 1 1 8rem; }
.cc-stds-row { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; padding: .3rem 0; border-bottom: var(--pen-1) solid var(--grid); }
.cc-stds-what { flex: 1 1 12rem; min-width: 0; text-align: left; overflow-wrap: anywhere; }
button.cc-stds-what { background: none; border: 0; padding: 0; color: var(--ink); font: inherit; cursor: pointer; }
button.cc-stds-what:hover { text-decoration: underline; }
.cc-stds-group { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; margin: .7rem 0 .1rem; }
.cc-stds-group h3 { font-size: .8125rem; font-weight: 700; margin: 0; flex: 1 1 auto; }
.cc-stds details { margin-top: .75rem; border-top: var(--pen-1) solid var(--line); padding-top: .35rem; }
.cc-stds summary { font-weight: 600; cursor: pointer; }
.cc-stds label { display: flex; gap: .45rem; align-items: center; margin: 0; }
.cc-stds fieldset { border: var(--pen-1) solid var(--line); border-radius: var(--radius); padding: .5rem .7rem .7rem; margin: .75rem 0 0; display: grid; gap: .35rem; }
.cc-stds legend { float: none; width: auto; font-size: .8125rem; font-weight: 700; padding: 0 .3rem; margin: 0; }
.cc-stds-routine { cursor: grab; }
.cc-stds-routine label { flex: 1 1 auto; }
`;

export function installStandardsUi({ root, el, t, doc, host, print, download, userName, run, focusCommandLine }) {
  if (!document.querySelector('style[data-stds-css]')) { const st = el('style', { 'data-stds-css': '' }); st.textContent = CSS; document.head.append(st); }
  const bridge = () => { const b = window.cadcraftDesktop; return b && typeof b.readFile === 'function' && typeof b.openDialog === 'function' ? b : null; };
  const readStore = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') || d; } catch { return d; } };
  const writeStore = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* a closed or full store: it lasts for this page */ } };
  const memory = new Map();   // lower-case name → the file's text, for this page

  function keepText(name, text) {
    memory.set(name.toLowerCase(), text);
    let all = readStore(FILES, []);
    all = [{ name, text }, ...(Array.isArray(all) ? all : []).filter((f) => f?.name?.toLowerCase() !== name.toLowerCase())].slice(0, KEEP);
    while (all.length > 1 && all.reduce((n, f) => n + String(f.text).length, 0) > KEEP_CHARS) all.pop();
    writeStore(FILES, all);
  }
  const keptText = (name) => memory.get(name.toLowerCase()) ?? readStore(FILES, []).find?.((f) => f?.name?.toLowerCase() === name.toLowerCase())?.text ?? null;

  let loaded = { sig: null, files: [], std: null };
  const sigOf = () => JSON.stringify(record(doc).files);
  /** Read every attached file; one that cannot be read is listed with why, and the rest still check. */
  async function load() {
    const sig = sigOf();
    const files = [];
    for (const f of record(doc).files) {
      let text = null;
      if (f.path && bridge()) { try { text = new TextDecoder().decode(await bridge().readFile(f.path)); } catch { text = null; } }
      else text = keptText(f.name);
      const r = text === null ? { error: 'missing' } : parseStandards(text);
      files.push({ ...f, standards: r.standards || null, error: r.error || null });
    }
    const good = files.filter((f) => f.standards).map((f) => f.standards);
    loaded = { sig, files, std: good.length ? mergeStandards(good) : null };
  }
  const stateText = (f) => (f.error ? t('stds.file.' + f.error) : t('stds.file.ok'));

  // ---- the sets of checks ----
  const sets = () => { const s = readStore(SETS, {}); return { current: typeof s.current === 'string' ? s.current : '', sets: s.sets && typeof s.sets === 'object' ? s.sets : {} }; };
  let edited = null;   // changed in this window and not saved under a name yet
  const routines = () => { if (edited) return edited; const s = sets(); return cleanRoutines(s.current && s.sets[s.current] ? s.sets[s.current] : loaded.std?.routines); };

  // ---- STANDARDS ----
  let filesDlg = null;
  async function take(text, name, path) {
    const r = parseStandards(text);
    if (!r.standards) { say(filesDlg, t('stds.attach.bad', { file: name, why: t('stds.file.' + r.error) })); return; }
    keepText(name, text);
    attach(doc, path ? { name, path } : { name });
    print(t('stds.attached', { file: name }));
    await refreshFiles();
    say(filesDlg, t('stds.attached', { file: name }));
  }
  async function chooseFile() {
    const b = bridge();
    if (b) {
      const path = (await b.openDialog({ title: t('stds.attach'), filters: [{ name: 'CadCraft standards', extensions: [EXTENSION, 'json'] }] }))?.[0];   // i18n-ignore (file type name)
      if (!path) return;
      try { await take(new TextDecoder().decode(await b.readFile(path)), path.split(/[\\/]/).pop(), path); }
      catch (err) { say(filesDlg, t('stds.attach.bad', { file: path, why: String(err?.message || err) })); }
      return;
    }
    const input = el('input', { type: 'file', accept: '.' + EXTENSION + ',.json', hidden: true });
    input.addEventListener('change', async () => {
      const list = [...input.files];
      input.remove();
      for (const f of list) await take(await f.text(), f.name, '');
    });
    input.multiple = true;
    (filesDlg || root).append(input);
    input.click();
  }
  const say = (dlg, s) => { const n = dlg?.querySelector('[data-stds-status]'); if (n) n.textContent = s; else print(s); };
  const closeX = (dlg) => el('button', { type: 'button', 'aria-label': t('stds.close'), onclick: () => dlg().close() }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }));
  const button = (label, onclick, data, cls = 'btn-line') => el('button', { type: 'button', className: cls + ' btn-sm-cc', onclick, ...(data || {}) }, label);

  async function refreshFiles() {
    if (!filesDlg) return;
    await load();
    if (!filesDlg) return;
    const rows = loaded.files.map((f) => el('li', { className: 'cc-stds-row', 'data-stds-file': f.name },
      el('span', { className: 'cc-stds-what' }, f.name, ' ', el('span', { className: 'cc-muted' }, stateText(f))),
      button(t('stds.detach'), async () => { detach(doc, f.name); print(t('stds.detached', { file: f.name })); await refreshFiles(); }, { 'data-stds-detach': '' })));
    filesDlg.querySelector('[data-stds-list]').replaceChildren(...(rows.length ? rows : [el('li', { className: 'cc-muted' }, t('stds.none'))]));
  }

  function openFiles() {
    if (filesDlg) return;
    const name = el('input', { type: 'text', className: 'cc-input', maxLength: 120, value: String(doc.meta.name || '').replace(/\.(dwg|dxf)$/i, ''), 'data-stds-name': '' });
    const box = (key, on) => { const i = el('input', { type: 'checkbox', checked: on, 'data-stds-rule': key }); return [i, el('label', {}, i, el('span', {}, t('stds.save.' + key)))]; };
    const [color, colorL] = box('color', true), [lt, ltL] = box('linetype', true), [lw, lwL] = box('lineweight', true), [blocks, blocksL] = box('blocks', true);
    const heights = el('input', { type: 'text', className: 'cc-input', inputMode: 'decimal', placeholder: t('stds.save.heights.any'), 'data-stds-heights': '' });
    const save = () => {
      const list = heights.value.split(/[;\s]+|,(?=\s)/).map((s) => s.trim().replace(/,$/, '').replace(',', '.')).filter(Boolean).map(Number);
      if (list.some((h) => !(h > 0 && Number.isFinite(h)))) { say(filesDlg, t('stds.save.heights.bad')); return; }
      const label = name.value.trim() || 'standards';   // i18n-ignore: a file name
      const std = standardsFromDoc(doc, { name: label, blocks: blocks.checked, routines: routines(), rules: { colorByLayer: color.checked, linetypeByLayer: lt.checked, lineweightByLayer: lw.checked, textHeights: list } });
      const file = label.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_') + '.' + EXTENSION;
      const text = writeStandards(std);
      keepText(file, text);
      download(file, text, 'application/json');
      const s = t('stds.saved', { file, layers: std.layers.length, blocks: std.blocks.length });
      print(s); say(filesDlg, s);
    };
    filesDlg = el('dialog', { className: 'cc-dialog cc-stds cc-stds-files', 'aria-labelledby': 'cc-stds-h', 'data-stds-files': '' },
      el('div', { className: 'cc-plot-head dlg-head-cc' }, el('h2', { className: 'cc-h', id: 'cc-stds-h' }, t('stds.title')), closeX(() => filesDlg)),
      el('div', { className: 'cc-stds-body' },
        el('p', { className: 'cc-note' }, t('stds.lead')),
        el('ul', { 'data-stds-list': '' }),
        el('p', {}, button(t('stds.attach'), chooseFile, { 'data-stds-attach': '' })),
        el('p', { className: 'cc-note' }, t(bridge() ? 'stds.note.path' : 'stds.note.browser')),
        el('fieldset', {}, el('legend', {}, t('stds.save.title')),
          el('label', {}, el('span', {}, t('stds.save.name')), name),
          colorL, ltL, lwL, blocksL,
          el('label', {}, el('span', {}, t('stds.save.heights')), heights),
          el('div', {}, button(t('stds.save'), save, { 'data-stds-save': '' })))),
      el('div', { className: 'cc-plot-foot dlg-foot-cc' }, el('p', { className: 'cc-note', 'aria-live': 'polite', 'data-stds-status': '' }),
        button(t('stds.close'), () => filesDlg.close()),
        button(t('stds.check'), () => { filesDlg.close(); openCheck(); }, { 'data-stds-check': '' }, 'btn-plot')));
    filesDlg.addEventListener('keydown', (e) => e.stopPropagation());   // typing here never reaches the command line
    filesDlg.addEventListener('close', () => { filesDlg.remove(); filesDlg = null; focusCommandLine(); });
    root.append(filesDlg);
    filesDlg.showModal();
    refreshFiles();
  }

  // ---- CHECKSTANDARDS ----
  let panel = null, off = null, timer = 0, painted = -1;
  const open = { ignored: false, routines: false };
  const targets = new Map();   // finding key (or code, for Fix all) → the layer chosen

  const propList = (f) => String(f.args.props || '').split(',').filter(Boolean).map((p) => (f.code === 'dimstyle-diff' ? p : t('stds.prop.' + p))).join(', ');
  function words(f) {
    const a = { ...f.args };
    if (f.args.props !== undefined) a.props = propList(f);
    if (f.code === 'units-lunits') { a.have = LUNITS[a.have] || a.have; a.want = LUNITS[a.want] || a.want; }
    if (f.code === 'units-insunits' && !a.have) a.have = t('stds.unitless');
    let s = t('stds.f.' + f.code, a);
    if (f.code === 'layer-extra' && f.args.blocks) s += ' ' + t('stds.f.in_blocks', { n: f.args.blocks });
    if (f.code === 'layer-diff' && f.args.note) s += ' (' + f.args.note + ')';
    return s;
  }

  /** Show the space the objects are in, select them and zoom to them, left of the panel. */
  function go(f) {
    if (!f.ids.length) { say(panel, t('stds.go.none')); return; }
    const spaces = [null, ...doc.layouts];
    const mapOf = (l) => (l ? l.entities : doc.model);
    const space = spaces.find((l) => f.ids.some((id) => mapOf(l).has(id)));
    if (space === undefined) { say(panel, t('stds.go.none')); return; }
    if (doc.space !== mapOf(space)) host.showSpace(space);
    const ids = f.ids.filter((id) => mapOf(space).has(id));
    host.setSelection(new Set(ids));
    let box = null;
    for (const id of ids) {
      const b = entityBounds(mapOf(space).get(id), doc.blocks);
      if (!b || ![b.minX, b.minY, b.maxX, b.maxY].every(Number.isFinite)) continue;
      box = box ? { minX: Math.min(box.minX, b.minX), minY: Math.min(box.minY, b.minY), maxX: Math.max(box.maxX, b.maxX), maxY: Math.max(box.maxY, b.maxY) } : { ...b };
    }
    if (box) {
      const pad = Math.max(box.maxX - box.minX, box.maxY - box.minY) * 0.15 || 10;
      const w = box.maxX - box.minX + 2 * pad;
      const share = Math.min(0.5, panel.offsetWidth / Math.max(1, window.innerWidth));
      host.zoomWindow({ x: box.minX - pad, y: box.minY - pad }, { x: box.maxX + pad + w * share / (1 - share), y: box.maxY + pad });
    }
    const hidden = ids.length - ids.filter((id) => doc.visible(mapOf(space).get(id))).length;
    say(panel, t('stds.go.selected', { n: ids.length }) + (hidden ? ' ' + t('stds.go.hidden', { n: hidden }) : '') + (ids.length < f.ids.length ? ' ' + t('stds.go.other', { n: f.ids.length - ids.length }) : ''));
  }

  const busyEdit = () => { if (doc.blockEdit || doc.refEdit) { say(panel, t('stds.editing')); return true; } return false; };
  function told(r) {
    const s = r.error ? t('stds.fix.' + r.error) : r.left ? t('stds.fix.left', { n: r.left }) : t('stds.fix.done');
    paint();
    say(panel, s);
  }
  function targetSelect(key) {
    const names = loaded.std.layers.map((l) => l.name);
    const sel = el('select', { className: 'cc-select', 'aria-label': t('stds.moveto'), 'data-stds-target': '' },
      el('option', { value: '' }, t('stds.moveto')), ...names.map((n) => el('option', { value: n, selected: targets.get(key) === n }, n)));
    sel.addEventListener('change', () => targets.set(key, sel.value));
    return sel;
  }
  const standard = () => loaded.std || cleanStandards({});

  function row(f) {
    const std = standard();
    return el('li', { className: 'cc-stds-row', 'data-stds-finding': f.key },
      el('button', { type: 'button', className: 'cc-stds-what', 'data-stds-go': '', title: t('stds.go.title'), onclick: () => go(f) }, words(f)),
      f.fix === 'move' ? targetSelect(f.key) : null,
      f.fix ? button(t('stds.fix'), () => { if (!busyEdit()) told(fix(doc, std, f, { target: targets.get(f.key) })); }, { 'data-stds-fix': '' }) : null,
      f.code === 'audit' ? button(t('stds.runaudit'), () => { panel.close(); run('AUDIT'); }, { 'data-stds-audit': '' }) : null,
      button(t('stds.ignore'), () => { ignore(doc, f, userName(), today()); paint(); say(panel, t('stds.ignored.done')); }, { 'data-stds-ignore': '' }));
  }
  const today = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };

  function fold(key, heading, ...children) {
    const d = el('details', { open: open[key], ['data-stds-' + key]: '' }, el('summary', {}, heading), ...children);
    d.addEventListener('toggle', () => { open[key] = d.open; });
    return d;
  }

  function routineList() {
    const list = routines(), s = sets();
    const change = (next) => { edited = next; paint(); };
    const moveTo = (from, to) => { if (to < 0 || to >= list.length || from === to) return; const next = list.slice(); const [x] = next.splice(from, 1); next.splice(to, 0, x); change(next); };
    const rows = list.map((r, i) => {
      const box = el('input', { type: 'checkbox', checked: r.on });
      box.addEventListener('change', () => change(list.map((x, j) => (j === i ? { ...x, on: box.checked } : x))));
      const name = t('stds.routine.' + r.id);
      const li = el('li', { className: 'cc-stds-row cc-stds-routine', draggable: true, 'data-stds-routine': r.id },
        el('i', { className: 'bi bi-grip-vertical', 'aria-hidden': 'true' }), el('label', {}, box, el('span', {}, name)),
        el('button', { type: 'button', className: 'btn-line btn-sm-cc', disabled: !i, 'aria-label': t('stds.up', { name }), 'data-stds-up': '', onclick: () => moveTo(i, i - 1) }, el('i', { className: 'bi bi-arrow-up', 'aria-hidden': 'true' })),
        el('button', { type: 'button', className: 'btn-line btn-sm-cc', disabled: i === list.length - 1, 'aria-label': t('stds.down', { name }), 'data-stds-down': '', onclick: () => moveTo(i, i + 1) }, el('i', { className: 'bi bi-arrow-down', 'aria-hidden': 'true' })));
      li.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/x-cc-routine', String(i)); e.dataTransfer.effectAllowed = 'move'; });
      li.addEventListener('dragover', (e) => { if (e.dataTransfer.types.includes('text/x-cc-routine')) e.preventDefault(); });
      li.addEventListener('drop', (e) => { const from = e.dataTransfer.getData('text/x-cc-routine'); if (from === '') return; e.preventDefault(); e.stopPropagation(); moveTo(+from, i); });
      return li;
    });
    const pick = el('select', { className: 'cc-select', 'aria-label': t('stds.set'), 'data-stds-set': '' },
      el('option', { value: '' }, t('stds.set.file')), ...Object.keys(s.sets).sort().map((n) => el('option', { value: n, selected: s.current === n }, n)));
    pick.addEventListener('change', () => { writeStore(SETS, { ...sets(), current: pick.value }); edited = null; paint(); });
    const name = el('input', { type: 'text', className: 'cc-input', maxLength: 60, placeholder: t('stds.set.name'), 'aria-label': t('stds.set.name'), value: s.current, 'data-stds-set-name': '' });
    const save = () => {
      const n = name.value.trim();
      if (!n || n === '__proto__') { say(panel, t('stds.set.needname')); return; }
      const all = sets();
      writeStore(SETS, { current: n, sets: { ...all.sets, [n]: list } });
      edited = null; paint(); say(panel, t('stds.set.saved', { name: n }));
    };
    const remove = s.current ? button(t('stds.set.delete'), () => { const all = sets(); delete all.sets[all.current]; writeStore(SETS, { current: '', sets: all.sets }); edited = null; paint(); }, { 'data-stds-set-delete': '' }) : null;
    return fold('routines', t('stds.checks'),
      el('div', { className: 'cc-stds-row' }, pick, remove, edited ? el('span', { className: 'cc-muted' }, t('stds.set.unsaved')) : null),
      el('ul', {}, ...rows),
      el('div', { className: 'cc-stds-row' }, name, button(t('stds.set.save'), save, { 'data-stds-set-save': '' })),
      el('p', { className: 'cc-note' }, t('stds.set.note')));
  }

  function paint() {
    if (!panel) return;
    if (loaded.sig !== sigOf()) { load().then(paint); return; }   // attached or detached (or undone) since
    painted = doc.version;
    const std = standard();
    const { findings, ignored } = check(doc, std, { routines: routines() });
    const out = [];
    for (const f of loaded.files) if (f.error) out.push(el('p', { className: 'cc-note', role: 'alert', 'data-stds-missing': f.name }, f.name + ': ' + stateText(f)));
    if (!loaded.std) out.push(el('p', { className: 'cc-note' }, t('stds.nostandard')));
    out.push(el('p', { 'data-stds-count': String(findings.length) }, findings.length ? t('stds.count', { n: findings.length }) : t('stds.clean')));
    let shown = 0;
    for (const r of routines()) {
      const mine = findings.filter((f) => f.routine === r.id);
      if (!mine.length) continue;
      const alls = [...new Set(mine.map((f) => f.code))].map((code) => {
        const same = mine.filter((f) => f.code === code && f.fix);
        if (same.length < 2) return [];
        const needs = same.some((f) => f.fix === 'move');
        return [needs ? targetSelect(code) : null,
          button(t('stds.fixall', { n: same.length }), () => { if (!busyEdit()) { const x = fixAll(doc, std, code, { routines: routines(), target: targets.get(code) }); told(x.errors.length ? { error: x.errors[0] } : x); } }, { 'data-stds-fixall': code })];
      }).flat();
      const room = Math.max(0, SHOWN - shown);
      shown += Math.min(room, mine.length);
      out.push(el('div', { className: 'cc-stds-group', 'data-stds-group': r.id }, el('h3', {}, t('stds.routine.' + r.id)), ...alls),
        el('ul', {}, ...mine.slice(0, room).map(row), mine.length > room ? el('li', { className: 'cc-muted' }, t('stds.more', { n: mine.length - room })) : null));
    }
    if (ignored.length) {
      out.push(fold('ignored', t('stds.ignored', { n: ignored.length }), el('ul', {}, ...ignored.map((x) => el('li', { className: 'cc-stds-row', 'data-stds-ignored-row': x.key },
        el('span', { className: 'cc-stds-what' }, words({ code: x.code, args: x.args }), el('br'), el('span', { className: 'cc-muted' }, t('stds.ignored.by', { user: x.user, date: x.date }))),
        button(t('stds.restore'), () => { restore(doc, x.key); paint(); }, { 'data-stds-restore': '' }))))));
    }
    out.push(routineList());
    const body = panel.querySelector('.cc-stds-body'), at = body.scrollTop;
    body.replaceChildren(...out);
    body.scrollTop = at;
  }

  async function openCheck() {
    if (panel) { await load(); paint(); return; }
    edited = null;
    panel = el('dialog', { className: 'cc-dialog cc-stds cc-stds-panel', 'aria-labelledby': 'cc-stds-ch', 'data-stds-check-panel': '' },
      el('div', { className: 'cc-plot-head dlg-head-cc' }, el('h2', { className: 'cc-h', id: 'cc-stds-ch' }, t('stds.check.title')), closeX(() => panel)),
      el('div', { className: 'cc-stds-body' }),
      el('div', { className: 'cc-plot-foot dlg-foot-cc' }, el('p', { className: 'cc-note', 'aria-live': 'polite', 'data-stds-status': '' }),
        button(t('stds.title'), () => openFiles(), { 'data-stds-openfiles': '' }),
        button(t('stds.again'), async () => { await load(); paint(); }, { 'data-stds-again': '' })));
    panel.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); panel.close(); }
      else if (e.target.matches('input, select')) e.stopPropagation();
    });
    off = doc.on(() => { clearTimeout(timer); timer = setTimeout(() => { if (panel && (doc.version !== painted || loaded.sig !== sigOf())) paint(); }, 250); });
    panel.addEventListener('close', () => { clearTimeout(timer); off?.(); off = null; panel.remove(); panel = null; focusCommandLine(); });
    root.append(panel);
    panel.show();   // not modal: the drawing stays in reach beside it
    await load();
    paint();
  }

  const standardLayers = async () => { await load(); return loaded.std ? loaded.std.layers.map((l) => l.name) : []; };   // MW.449: the layers of the attached standard
  return { openFiles, openCheck, standardLayers };
}
