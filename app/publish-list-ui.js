/* SPDX-License-Identifier: Apache-2.0 */
/**
 * publish-list-ui.js — the Publish dialog: a list of sheets from the open drawing and others, kept in a .dsd file (MW.1343).
 *
 *   installPublishUi({ root, el, t, doc, host, print, ask, fileHost, hostPath() }) → { dialog(c, { askDsd }), dsd(c) }
 *     dialog()  PUBLISH / +PUBLISH: the list; Enter publishes it (the open drawing's sheets until it is changed)
 *     dsd()     -PUBLISH: ask for a .dsd (its drawings may be picked with it) and publish it without the dialog
 *
 * A .dsd holds paths of the computer that wrote it. A browser cannot open them, so drawings are matched by file name among the open
 * drawing, the files added and a folder the person chooses; in Studio the written paths are tried first (xref-open.js).
 */
import { parseDsd, encodeDsd, isPdfType, TYPE, setupText } from './dsd.js';
import { publishRows, rowsOfDrawing, rowsOfDsd, sourceFromBytes, sourceOf, statusOf, docOf, uniqueName, baseName, stem, MODEL } from './publish-list.js';
import { linkCandidates } from './xref-open.js';
import { setupsIn } from './sheetset-ps.js';
import { zip } from './sheetset-archive.js';
import { pdfNotes } from './plotreport.js';

const DRAWING = /\.(dwg|dxf)$/i, PICTURE = /\.(png|jpe?g|bmp|gif|tiff?)$/i, LIST = /\.dsd$/i;
const DPIS = [0, 150, 300, 600];

export function installPublishUi({ root, el, t, doc, host, print, ask, fileHost, hostPath = () => '' }) {
  let state = null, box = null, dialog = null;

  const listOf = (a) => { try { return new Intl.ListFormat(document.documentElement.lang || 'en').format(a); } catch { return a.join(', '); } };

  /** A file chooser → [File] ([] when dismissed). */
  function choose({ accept = '', multiple = true, folder = false } = {}) {
    return new Promise((done) => {
      const inp = document.createElement('input');
      inp.type = 'file'; inp.multiple = multiple; inp.accept = accept; inp.hidden = true;
      if (folder) inp.webkitdirectory = true;
      const end = () => { done([...inp.files]); inp.remove(); };
      inp.addEventListener('change', end, { once: true });
      inp.addEventListener('cancel', end, { once: true });
      (dialog?.open ? dialog : document.body).append(inp);
      inp.click();
    });
  }

  function openSource() {
    const name = doc.meta.source || (doc.meta.name || 'Drawing1') + '.dwg';
    return { name: baseName(name), path: hostPath() || '', doc, current: true };
  }

  function fresh() {
    const src = openSource();
    return { sources: [src], pictures: [], rows: rowsOfDrawing(src, doc), dsd: null, dsdName: '', mode: 'one', bookmarks: true, links: true, views: false, dpi: 0, model: false, pending: [], notice: '' };
  }

  /** Files the person gave: drawings become sources (one of the same name is replaced), pictures are kept for them. → new sources */
  async function takeFiles(st, files, { paths = null } = {}) {
    const added = [];
    for (const f of files) {
      if (PICTURE.test(f.name)) st.pictures.push({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) });
      else if (DRAWING.test(f.name)) {
        const path = paths?.get(f) || f.webkitRelativePath || '';
        if (st.sources.some((s) => s.current && s.name.toLowerCase() === f.name.toLowerCase())) continue;
        const i = st.sources.findIndex((s) => !s.current && s.name.toLowerCase() === f.name.toLowerCase() && s.path === path);
        const src = sourceFromBytes(f.name, async () => new Uint8Array(await f.arrayBuffer()), { path });
        if (i >= 0) { for (const r of st.rows) if (r.source === st.sources[i]) r.source = src; st.sources[i] = src; } else st.sources.push(src);
        added.push(src);
      }
    }
    return added;
  }

  /** Studio: the paths a list names are read directly where they are (or beside the list). */
  async function fromDesktop(st) {
    const desk = fileHost?.desktop;
    if (!desk?.readFile) return;
    for (const row of st.rows) {
      for (const path of [row.dwg, row.setup?.from]) {
        if (!path || sourceOf({ dwg: path }, st.sources)) continue;
        for (const p of linkCandidates(path, st.dsdPath || hostPath())) {
          let bytes = null;
          try { bytes = await desk.readFile(p); } catch { continue; }
          if (bytes?.length) { st.sources.push(sourceFromBytes(baseName(p), bytes, { path: p })); break; }
        }
      }
    }
  }

  /** The drawings the list names that no file answers for. */
  const wanted = (st) => [...new Set(st.rows.flatMap((r) => [sourceOf(r, st.sources) ? null : r.dwg, r.setup?.from && !sourceOf({ dwg: r.setup.from }, st.sources) ? r.setup.from : null]).filter(Boolean).map(baseName))];

  async function loadList(st, file) {
    const dsd = parseDsd(new Uint8Array(await file.arrayBuffer()));
    if (!dsd.sheets.length) { st.notice = t('publist.dsd.empty', { file: file.name }); print(st.notice); return false; }
    st.dsd = dsd; st.dsdName = file.name; st.dsdPath = '';
    st.rows = rowsOfDsd(dsd);
    st.pending = [];
    st.mode = dsd.target.type === TYPE.PDF_EACH || dsd.target.type === TYPE.DWF_EACH ? 'each' : 'one';
    st.bookmarks = dsd.pdf.bookmarks !== false;
    st.links = dsd.pdf.links !== false;
    st.notice = isPdfType(dsd.target.type) ? '' : t('publist.dsd.dwf');
    if (st.notice) print(st.notice);
    await fromDesktop(st);
    print(t('publist.dsd.loaded', { n: st.rows.length, file: file.name }));
    return true;
  }

  function dsdData(st) {
    const rows = st.rows.map((r) => ({ ...r, sheetPath: r.sheetPath || r.dwg }));
    const prev = st.dsd;
    // a DWF or plotter target read from a file stays as it was: PDF is only what is made here
    const type = prev && !isPdfType(prev.target.type) ? prev.target.type : st.mode === 'each' ? TYPE.PDF_EACH : TYPE.PDF_ONE;
    const first = stem(rows[0]?.dwg || doc.meta.name || 'Drawing1');
    return {
      sheets: rows,
      target: prev ? { ...prev.target, type } : { type, dwf: st.mode === 'each' ? '' : first + '.pdf', out: '', pwd: '' },
      pdf: { ...(prev?.pdf || { links: null, bookmarks: null, fonts: 'TRUE', asGeometry: 'FALSE', vectorDpi: '1200', rasterDpi: '400' }), links: st.links, bookmarks: st.bookmarks },
      other: prev?.other, bom: prev?.bom,
    };
  }

  async function publish(st) {
    const prefs = host.plotPrefs?.() || { ink: 'mono', pen: 0.25 };
    const dwf = st.dsd?.target?.dwf;
    const named = dwf ? stem(baseName(dwf).replace(/\.(pdf|dwf|dwfx)$/i, '')) : '';
    print(t('publist.working', { n: st.rows.length }));
    const { files, report } = await publishRows(st.rows, st.sources, {
      mode: st.mode, bookmarks: st.bookmarks, links: st.links, views: st.views, dpi: st.dpi, pictureFiles: st.pictures,
      pen: prefs.pen, ink: prefs.ink, style: prefs.style, blockProps: !!prefs.blockProps, name: named || stem(st.rows[0]?.dwg || ''),
    });
    for (const n of report.notes) print('  ' + t('publist.note.' + n.key, n));
    for (const m of report.missing) print('  ' + t('publist.missing.' + m.why, m));
    if (!files.length) { print(t('publist.nothing')); return report; }
    if (files.length === 1) host.saveBlob(files[0].name, files[0].bytes, 'application/pdf');
    else {
      const name = (named || stem(st.rows[0].dwg) || 'Sheets') + '.zip';
      host.saveBlob(name, await zip(files.map((f) => ({ name: f.name, data: f.bytes }))), 'application/zip');
    }
    print(files.length === 1 ? t('publist.done', { n: report.pages, file: files[0].name, size: report.bytes, list: listOf(report.names) }) : t('publist.done.each', { n: files.length, size: report.bytes, list: listOf(report.names) }));
    if (report.pictures || report.formsStored) print('  ' + t('publist.shared', { pictures: report.pictures, placed: report.picturePlacements, blocks: report.formsStored, links: report.links, shadings: report.shadings }));
    if (report.missing.length) print(t('publist.left_out', { n: report.missing.length, list: listOf([...new Set(report.missing.map((m) => m.dwg))]) }));
    for (const r of report.pdf) for (const line of pdfNotes(r)) print(line);
    return report;
  }

  // ---- the dialog ----

  const button = (text, cls, on, attrs = {}) => { const b = el('button', { type: 'button', className: 'btn btn-sm ' + cls, ...attrs }, text); b.addEventListener('click', on); return b; };
  const check = (key, label) => {
    const input = el('input', { type: 'checkbox', className: 'form-check-input' });
    input.dataset.pub = key;
    input.addEventListener('change', () => { state[key] = input.checked; });
    return { input, row: el('label', { className: 'cc-pub-check' }, input, el('span', {}, label)) };
  };
  const select = (key, label, options) => {
    const input = el('select', { className: 'form-select form-select-sm cc-select' }, ...options.map(([v, text]) => el('option', { value: v }, text)));
    input.dataset.pub = key;
    return { input, row: el('label', { className: 'cc-pub-field' }, el('span', {}, label), input) };
  };

  function build() {
    dialog = el('dialog', { className: 'cc-dialog cc-publist' });
    dialog.setAttribute('aria-labelledby', 'cc-publist-title');
    const title = el('h2', { id: 'cc-publist-title', className: 'h5' }, t('publist.title'));
    const bar = el('div', { className: 'cc-pub-bar' },
      button(t('publist.add'), 'btn-line', () => addDrawings(false), { title: t('publist.add.tip') }),
      button(t('publist.folder'), 'btn-line', () => addDrawings(true), { title: t('publist.folder.tip') }),
      button(t('publist.load'), 'btn-line', async () => { const [f] = await choose({ accept: '.dsd', multiple: false }); if (f && (await loadList(state, f))) refresh(); else render(); }),
      button(t('publist.save'), 'btn-line', saveList));
    box = {
      notice: el('p', { className: 'cc-note', hidden: true }),
      need: el('p', { className: 'cc-pub-need', hidden: true }),
      pending: el('fieldset', { className: 'cc-pub-pending', hidden: true }),
      body: el('tbody'),
      mode: select('mode', t('publist.to'), [['one', t('publist.to.one')], ['each', t('publist.to.each')]]),
      dpi: select('dpi', t('publist.dpi'), DPIS.map((d) => [String(d), d ? t('publist.dpi.n', { n: d }) : t('publist.dpi.full')])),
      bookmarks: check('bookmarks', t('publist.bookmarks')),
      views: check('views', t('publist.views')),
      links: check('links', t('publist.links')),
    };
    box.mode.input.addEventListener('change', () => { state.mode = box.mode.input.value; });
    box.dpi.input.addEventListener('change', () => { state.dpi = +box.dpi.input.value; });
    const table = el('table', { className: 'cc-pub-table' },
      el('thead', {}, el('tr', {}, ...['publist.col.sheet', 'publist.col.drawing', 'publist.col.layout', 'publist.col.setup', 'publist.col.status'].map((k) => el('th', { scope: 'col' }, t(k))), el('th', { scope: 'col' }))),
      box.body);
    box.go = el('button', { type: 'submit', className: 'btn btn-sm btn-plot' }, t('publist.go'));
    const form = el('form', { method: 'dialog', className: 'cc-pub-form' },
      title, bar, box.notice, box.need, box.pending, el('div', { className: 'cc-pub-scroll' }, table),
      el('div', { className: 'cc-pub-options' }, box.mode.row, box.dpi.row, box.bookmarks.row, box.views.row, box.links.row),
      el('div', { className: 'cc-pub-foot' }, button(t('publist.cancel'), 'btn-line', () => dialog.close('')), box.go));
    form.addEventListener('submit', (e) => { e.preventDefault(); dialog.close('go'); });
    dialog.append(form);
    (root || document.body).append(dialog);
  }

  async function addDrawings(folder) {
    const st = state;
    const files = await choose(folder ? { folder: true } : { accept: '.dwg,.dxf,.png,.jpg,.jpeg,.bmp,.gif,.tif,.tiff' });
    if (!files.length) return;
    // a folder is where the list's drawings are looked for; files picked one by one are also offered as new sheets
    const named = new Set(st.rows.flatMap((r) => [r.dwg, r.setup?.from].filter(Boolean).map((p) => baseName(p).toLowerCase())));
    const use = folder ? files.filter((f) => PICTURE.test(f.name) || named.has(f.name.toLowerCase())) : files;
    const answered = new Set(wanted(st).map((n) => n.toLowerCase()));
    const added = await takeFiles(st, use);
    for (const src of added) {
      if (folder || answered.has(src.name.toLowerCase())) continue;
      try { const d = await docOf(src); st.pending.push({ src, layouts: d.layouts.map((l) => ({ name: l.name, on: true })), model: !d.layouts.length }); }
      catch (err) { print(t('publist.note.unreadable', { sheet: src.name, why: String(err?.message || err) })); }
    }
    refresh();
  }

  function addPending() {
    for (const p of state.pending) {
      const names = p.layouts.filter((l) => l.on).map((l) => l.name);
      const rows = rowsOfDrawing(p.src, p.src.doc, { layouts: names, model: p.model });
      for (const r of rows) { r.name = uniqueName(r.name, state.rows.map((x) => x.name)); state.rows.push(r); }
    }
    state.pending = [];
    refresh();
  }

  function renderPending() {
    const f = box.pending;
    f.hidden = !state.pending.length;
    f.replaceChildren();
    if (f.hidden) return;
    f.append(el('legend', {}, t('publist.pick')));
    for (const p of state.pending) {
      const line = el('div', { className: 'cc-pub-pick' }, el('strong', {}, p.src.name));
      for (const l of [...p.layouts, { name: t('publist.model'), model: true, on: p.model }]) {
        const input = el('input', { type: 'checkbox', className: 'form-check-input', checked: l.on });
        if (l.model) input.dataset.pubModel = p.src.name; else input.dataset.pubLayout = l.name;
        input.addEventListener('change', () => { if (l.model) p.model = input.checked; else l.on = input.checked; });
        line.append(el('label', { className: 'cc-pub-check' }, input, el('span', {}, l.name)));
      }
      f.append(line);
    }
    const addOpen = button(t('publist.pick.add'), 'btn-plot', addPending);
    addOpen.dataset.pubAdd = '1';
    f.append(addOpen);
  }

  function move(from, to) {
    if (to < 0 || to >= state.rows.length || from === to) return;
    const [r] = state.rows.splice(from, 1);
    state.rows.splice(to, 0, r);
    render();
    box.body.children[to]?.querySelector('input')?.focus();
  }

  function renderRows() {
    let drag = -1;
    box.body.replaceChildren(...state.rows.map((row, i) => {
      const name = el('input', { type: 'text', className: 'form-control form-control-sm', value: row.name });
      name.setAttribute('aria-label', t('publist.col.sheet'));
      name.addEventListener('change', () => { row.name = uniqueName(name.value, state.rows.filter((x) => x !== row).map((x) => x.name)); name.value = row.name; });
      name.addEventListener('keydown', (e) => { if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); move(i, i + (e.key === 'ArrowUp' ? -1 : 1)); } });
      const src = sourceOf(row, state.sources);
      const current = setupText(row.setup);
      const setups = src?.doc ? setupsIn(src.doc) : [];
      const opts = [['', t('publist.setup.saved')], ...setups.map((s) => [s, s])];
      if (current && !opts.some((o) => o[0] === current)) opts.push([current, current]);
      const setup = el('select', { className: 'form-select form-select-sm cc-select' }, ...opts.map(([v, text]) => el('option', { value: v }, text)));
      setup.setAttribute('aria-label', t('publist.col.setup'));
      setup.value = current;
      setup.addEventListener('change', () => { if (setup.value !== current) row.setup = { name: setup.value, from: '' }; refresh(); });
      const status = el('td', { className: 'cc-pub-status' }, row.status ? t('publist.status.' + row.status) : '…');
      status.dataset.status = row.status || '';
      const remove = button('×', 'btn-line', () => { state.rows.splice(state.rows.indexOf(row), 1); render(); }, { title: t('publist.remove') });
      remove.setAttribute('aria-label', t('publist.remove'));
      const tr = el('tr', { draggable: true, title: t('publist.drag') }, el('td', {}, name), el('td', { title: row.dwg }, baseName(row.dwg)),
        el('td', {}, row.layout.toLowerCase() === MODEL.toLowerCase() ? t('publist.model') : row.layout), el('td', {}, setup), status, el('td', {}, remove));
      tr.addEventListener('dragstart', (e) => { drag = i; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)); });
      tr.addEventListener('dragover', (e) => { if (drag >= 0) { e.preventDefault(); e.stopPropagation(); } });
      tr.addEventListener('drop', (e) => { if (drag >= 0) { e.preventDefault(); e.stopPropagation(); move(drag, i); } });
      tr.addEventListener('dragend', () => { drag = -1; });
      return tr;
    }));
  }

  function render() {
    if (!box) return;
    renderRows();
    renderPending();
    box.notice.textContent = state.notice; box.notice.hidden = !state.notice;
    const need = wanted(state);
    box.need.textContent = need.length ? t('publist.need', { list: listOf(need) }) : ''; box.need.hidden = !need.length;
    box.mode.input.value = state.mode; box.dpi.input.value = String(state.dpi);
    for (const k of ['bookmarks', 'views', 'links']) box[k].input.checked = state[k];
    box.go.disabled = !state.rows.length;
  }

  /** Show the list, then find out each row's status (drawings are read for it). */
  async function refresh() {
    const st = state;
    render();
    for (const row of [...st.rows]) row.status = await statusOf(row, st.sources);
    if (st === state) render();
  }

  async function saveList() {
    if (!state.rows.length) return;
    const bytes = encodeDsd(dsdData(state));
    const name = state.dsdName || stem(state.rows[0].dwg || 'Sheets') + '.dsd';
    host.saveBlob(name, bytes, 'text/plain');
    print(t('publist.dsd.saved', { n: state.rows.length, file: name }));
  }

  async function show(st) {
    if (!dialog) build();
    state = st;
    dialog.returnValue = '';
    dialog.showModal();
    box.go.disabled = !st.rows.length;
    box.go.focus();
    const drop = (e) => { if (e.dataTransfer?.types?.includes('Files')) { e.preventDefault(); e.stopPropagation(); if (e.type === 'drop') dropped([...e.dataTransfer.files]); } };
    const dropped = async (files) => {
      const list = files.find((f) => LIST.test(f.name));
      const rest = files.filter((f) => f !== list);
      const added = await takeFiles(st, rest);
      if (list) await loadList(st, list);
      else for (const src of added) if (!st.rows.some((r) => sourceOf(r, st.sources) === src)) { try { const d = await docOf(src); st.pending.push({ src, layouts: d.layouts.map((l) => ({ name: l.name, on: true })), model: !d.layouts.length }); } catch (err) { print(t('publist.note.unreadable', { sheet: src.name, why: String(err?.message || err) })); } }
      refresh();
    };
    dialog.addEventListener('dragover', drop);
    dialog.addEventListener('drop', drop);
    const closed = new Promise((done) => dialog.addEventListener('close', done, { once: true }));
    refresh();
    await closed;
    dialog.removeEventListener('dragover', drop);
    dialog.removeEventListener('drop', drop);
    return dialog.returnValue === 'go';
  }

  return {
    async dialog(c, { askDsd = false } = {}) {
      const st = fresh();
      if (askDsd) {
        const files = await choose({ accept: '.dsd,.dwg,.dxf,.png,.jpg,.jpeg' });
        const list = files.find((f) => LIST.test(f.name));
        await takeFiles(st, files.filter((f) => f !== list));
        if (list) await loadList(st, list);
      }
      if (!st.rows.length && !askDsd) st.notice = t('publist.none');
      if (await show(st)) await publish(st);
    },
    async dsd() {
      const st = fresh();
      const files = await choose({ accept: '.dsd,.dwg,.dxf,.png,.jpg,.jpeg' });
      const list = files.find((f) => LIST.test(f.name));
      if (!list) { print(t('publist.dsd.none')); return; }
      await takeFiles(st, files.filter((f) => f !== list));
      if (!(await loadList(st, list))) return;
      while (wanted(st).length) {
        const need = listOf(wanted(st));
        const k = await ask({ title: t('publist.title'), text: t('publist.need', { list: need }), buttons: [['cancel', t('publist.cancel'), 'btn-line'], ['rest', t('publist.rest'), 'btn-line'], ['choose', t('publist.choose'), 'btn-plot']] });
        if (k === 'rest') break;
        if (k !== 'choose') return;
        const more = await choose({ accept: '.dwg,.dxf,.png,.jpg,.jpeg' });
        if (!more.length) break;
        await takeFiles(st, more);
      }
      await publish(st);
    },
  };
}
