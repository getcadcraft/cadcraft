/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pagesetup-ui.js — PAGESETUP and the page setup row of the Plot dialog (0.12 ORS3.1). The list, the papers and the files are
 * pagesetup.js's (DOM-free); this file only builds the dialogs.
 *
 *   installPageSetup({ root, doc, host, el, t, print, pickFile, focusCommandLine })   sets host.pageSetup() → Promise<void>
 *   mountPlotSetups({ ui, doc, host, el, t, print, plotUi, getWindow, setWindow, update, save })
 *                                       the row in the Plot dialog (a setup chooser + Save as…, Update, Manage…); sets host.plotSetups
 */
import { scaleList } from './sheets.js';
import { BUILTIN } from './plotstyle.js';
import { cleanPlotStyles } from './plotstyle.js';
import { typedNumber } from './decimalcomma.js';
import { AREAS, PEN_LIST, paperDefs, paperFor, findSetup, listSetups, upsertSetup, removeSetup, copySetups, addPaper, removePaper, currentName, assignCurrent, storeList,
  setupFromState, emptyPs, cleanSetup, DEFAULT_MARGIN } from './pagesetup.js';

const tableNames = (doc) => [...BUILTIN, ...(doc.meta.plotStyles?.tables || []).map((x) => x.name)];
const num = (v, d = 0) => { const x = typedNumber(v); return Number.isFinite(x) ? x : d; };

export function installPageSetup({ root, doc, host, el, t, print, pickFile, focusCommandLine }) {
  const styleLabel = (n) => (BUILTIN.includes(n) ? t('plotstyle.builtin.' + n) : n);
  const paperLabel = (ps, s) => paperDefs(ps).find((p) => p.key === s.paper)?.label || t('pagesetup.paper.size', { w: s.w, h: s.h });
  const scaleLabel = (s) => (s.scale ? (scaleList(doc).find((x) => Math.abs(x.n - s.scale) < 1e-6 * s.scale)?.label || '1:' + Number(s.scale.toPrecision(6))) : t('pagesetup.scale.fit'));
  const plotLabel = (s) => t('pagesetup.area.' + s.area) + (s.area === 'layout' ? '' : ', ' + scaleLabel(s));

  host.pageSetup = (c = null) => new Promise((done) => {
    let sel = currentName(doc) || listSetups(doc.meta.pageSetups)[0]?.name || '';
    let editing = null;   // { from: name | null }
    const note = el('p', { className: 'cc-note', 'aria-live': 'polite', dataset: { psNote: '' } });
    const say = (s) => { note.textContent = s; };
    const ps = () => doc.meta.pageSetups || emptyPs();
    const where = el('p', { className: 'cc-note', dataset: { psWhere: '' } });
    const body = el('tbody', { dataset: { psRows: '' } });
    const th = (k) => el('th', { scope: 'col' }, t('pagesetup.col.' + k));
    const table = el('table', { className: 'cc-lm-table', dataset: { psTable: '' } }, el('thead', {}, el('tr', {}, th('name'), th('paper'), th('plot'), th('style'), th('current'))), body);
    const btn = (key, text, title = '') => el('button', { type: 'button', className: 'btn-line btn-sm-cc' + (key === 'delete' ? ' btn-danger' : ''), dataset: { psAct: key }, title }, text);
    const bar = el('div', { className: 'cc-ds-actions' }, btn('current', t('pagesetup.current')), btn('new', t('pagesetup.new')), btn('modify', t('pagesetup.modify')), btn('delete', t('pagesetup.delete')), btn('import', t('pagesetup.import'), t('pagesetup.import.title')));
    const form = el('div', { className: 'cc-props cc-ps-form', hidden: true, dataset: { psForm: '' } });
    const sub = el('div', { className: 'cc-ds-sub', hidden: true, dataset: { psSub: '' } });
    const papersBox = el('div', { className: 'cc-props', dataset: { psPapers: '' } });
    const head = el('div', { className: 'cc-plot-head dlg-head-cc' }, el('h2', { className: 'cc-h', id: 'cc-pgs-title' }, t('pagesetup.title')));
    const foot = el('div', { className: 'cc-plot-foot dlg-foot-cc' }, note, el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { key: 'ok' } }, t('pagesetup.close')));
    const dlg = el('dialog', { className: 'cc-dialog cc-ask cc-psdlg', 'aria-labelledby': 'cc-pgs-title', dataset: { pagesetup: '' } }, head,
      el('div', { className: 'cc-ps-body' }, where, table, bar, sub, form, el('h3', { className: 'cc-props-sub' }, t('pagesetup.papers')), papersBox), foot);
    dlg.addEventListener('keydown', (e) => e.stopPropagation());
    root.append(dlg);

    const commit = (label, fn) => { doc.change(label, () => fn()); };
    function render() {
      const cur = currentName(doc);
      where.textContent = doc.layout ? t('pagesetup.where.sheet', { name: doc.layout.name, setup: cur || t('pagesetup.none') }) : t('pagesetup.where.model', { setup: cur || t('pagesetup.none') });
      const rows = listSetups(ps());
      body.replaceChildren(...rows.map((s) => {
        const tr = el('tr', { className: s.name === sel ? 'is-sel' : '', 'aria-selected': String(s.name === sel), dataset: { psRow: s.name } },
          el('td', {}, s.name), el('td', {}, paperLabel(ps(), s) + (s.orient === 'portrait' ? ' ' + t('pagesetup.portrait.short') : '')), el('td', {}, plotLabel(s)), el('td', {}, s.style ? styleLabel(s.style) : ''),
          el('td', { className: 'cc-lm-c' }, s.name === cur ? el('i', { className: 'bi bi-check-lg', title: t('pagesetup.is.current') }) : ''));
        tr.addEventListener('click', () => { sel = s.name; render(); });
        tr.addEventListener('dblclick', () => { sel = s.name; act.modify(); });
        return tr;
      }));
      if (!rows.length) body.append(el('tr', {}, el('td', { colSpan: 5, className: 'cc-note' }, t('pagesetup.none.made'))));
      for (const k of ['current', 'modify', 'delete']) bar.querySelector(`[data-ps-act="${k}"]`).disabled = !findSetup(ps(), sel);
      renderPapers();
    }

    // ---- the form
    function openForm(from) {
      editing = { from };
      const base = (from && findSetup(ps(), from)) || null;
      const s = base || cleanSetup({ name: freeName(t('pagesetup.new.name')), paper: 'iso-a3', orient: 'landscape', area: doc.layout ? 'layout' : 'extents', scale: null, center: true, style: doc.layout?.plotStyle || doc.meta.plotStyles?.model || 'monochrome', pen: 0.25 });
      const f = {}, labels = {};
      const field = (key, label, node) => { f[key] ??= node; labels[key] = el('label', { htmlFor: 'cc-pgs-' + key }, label); return [labels[key], node]; };
      const sel2 = (key, opts, val) => { const n = el('select', { className: 'cc-select', id: 'cc-pgs-' + key, dataset: { psField: key } }, ...opts.map(([v, l]) => el('option', { value: v }, l))); n.value = String(val); return n; };
      const inp = (key, type, val, extra = {}) => el('input', { type, className: 'cc-input', id: 'cc-pgs-' + key, value: String(val), dataset: { psField: key }, ...extra });
      const papers = paperDefs(ps());
      const children = [
        ...field('name', t('pagesetup.f.name'), inp('name', 'text', s.name, { maxLength: 64 })),
        ...field('paper', t('pagesetup.f.paper'), sel2('paper', [...papers.map((p) => [p.key, p.label]), ...(s.paper ? [] : [['', t('pagesetup.paper.size', { w: s.w, h: s.h })]])], s.paper)),
        ...field('orient', t('pagesetup.f.orient'), sel2('orient', [['landscape', t('ui.landscape')], ['portrait', t('ui.portrait')]], s.orient)),
        ...field('area', t('pagesetup.f.area'), sel2('area', AREAS.map((a) => [a, t('pagesetup.area.' + a)]), s.area)),
        ...field('window', t('pagesetup.f.window'), el('div', { className: 'cc-row', dataset: { psWindowRow: '' } },
          ...['minX', 'minY', 'maxX', 'maxY'].map((k) => { const n = inp('w-' + k, 'text', s.window ? String(s.window[k]) : '', { size: 7, 'aria-label': t('pagesetup.f.window.' + k.replace(/([XY])$/, '-$1').toLowerCase()) }); f['w-' + k] = n; return n; }),
          ...(c ? [(f.pick = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { psAct: 'pick' }, title: t('pagesetup.pick.title') }, t('pagesetup.pick')))] : []))),
        ...field('scale', t('pagesetup.f.scale'), sel2('scale', [['', t('pagesetup.scale.fit')], ...scaleList(doc).map((x) => [String(x.n), x.label]), ...(s.scale && !scaleList(doc).some((x) => Math.abs(x.n - s.scale) < 1e-6 * s.scale) ? [[String(s.scale), '1:' + Number(s.scale.toPrecision(6))]] : [])], s.scale ? String(s.scale) : '')),
        ...field('center', t('pagesetup.f.center'), el('span', { className: 'cc-pbool' }, (f.center = el('input', { type: 'checkbox', id: 'cc-pgs-center', checked: s.center, dataset: { psField: 'center' } })))),
        ...field('offset', t('pagesetup.f.offset'), el('div', { className: 'cc-row' }, (f.ox = inp('ox', 'text', s.ox, { size: 6, 'aria-label': t('pagesetup.f.ox') })), (f.oy = inp('oy', 'text', s.oy, { size: 6, 'aria-label': t('pagesetup.f.oy') })))),
        ...field('style', t('pagesetup.f.style'), sel2('style', [['', t('pagesetup.style.none')], ...tableNames(doc).map((n) => [n, styleLabel(n)]), ...(s.style && !tableNames(doc).includes(s.style) ? [[s.style, s.style]] : [])], s.style)),
        ...field('pen', t('pagesetup.f.pen'), sel2('pen', PEN_LIST.map((w) => [String(w), w.toFixed(2) + ' mm']), String(s.pen))),
      ];
      const ok = el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { psAct: 'save' } }, t('pagesetup.save'));
      const cancel = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { psAct: 'cancel' } }, t('pagesetup.cancel'));
      form.replaceChildren(el('p', { className: 'cc-props-sub' }, from ? t('pagesetup.modify.title', { name: from }) : t('pagesetup.new.title')), ...children, el('span', {}), el('div', { className: 'cc-row' }, ok, cancel));
      const sync = () => {
        f.window.hidden = labels.window.hidden = f.area.value !== 'window';
        f.ox.disabled = f.oy.disabled = f.center.checked;
        f.scale.disabled = f.area.value === 'layout';
      };
      f.area.addEventListener('change', sync); f.center.addEventListener('change', sync); sync();
      // "Pick <": the dialog hides, two corners in the drawing (on the open sheet or in the model), and it comes back with the window filled in
      f.pick?.addEventListener('click', async (ev) => {
        ev.stopPropagation();
        dlg.close();
        try {
          const a = await c.point(t('app.specify_first_corner_area'));
          c.preview((cur) => [{ type: 'poly', closed: true, pts: [{ x: a.x, y: a.y }, { x: cur.x, y: a.y }, { x: cur.x, y: cur.y }, { x: a.x, y: cur.y }] }]);
          const b = await c.point(t('app.specify_opposite_corner'), { base: a });
          c.preview(null);
          const r6 = (v) => String(Math.round(v * 1e6) / 1e6);
          if (Math.abs(b.x - a.x) > 1e-9 && Math.abs(b.y - a.y) > 1e-9) {
            f['w-minX'].value = r6(Math.min(a.x, b.x)); f['w-minY'].value = r6(Math.min(a.y, b.y)); f['w-maxX'].value = r6(Math.max(a.x, b.x)); f['w-maxY'].value = r6(Math.max(a.y, b.y));
          }
        } catch { c.preview?.(null); /* Esc: the window stays as it was */ }
        dlg.showModal();
      });
      ok.addEventListener('click', () => {
        const win = f.area.value === 'window' ? { minX: num(f['w-minX'].value, NaN), minY: num(f['w-minY'].value, NaN), maxX: num(f['w-maxX'].value, NaN), maxY: num(f['w-maxY'].value, NaN) } : null;
        const st = { paper: f.paper.value, w: s.w, h: s.h, orient: f.orient.value, area: f.area.value, window: win, scale: f.scale.value ? +f.scale.value : null, center: f.center.checked, ox: num(f.ox.value), oy: num(f.oy.value), style: f.style.value, pen: +f.pen.value };
        if (f.area.value === 'window' && !(win && win.maxX > win.minX && win.maxY > win.minY)) { say(t('pagesetup.err.window')); return; }
        const next = setupFromState(f.name.value.trim(), st, ps());
        if (!next) { say(t('pagesetup.err.bad')); return; }
        const r = upsertSetup(ps(), next, from);
        if (!r.ok) { say(t('pagesetup.err.' + r.error)); return; }
        commit(from ? t('pagesetup.undo.change') : t('pagesetup.undo.make'), () => {
          storeList(doc, r.ps);
          if (from && from !== next.name) doc.setLayouts(doc.layouts.map((l) => (l.pageSetup === from ? { ...l, pageSetup: next.name } : l)));
        });
        sel = next.name; editing = null; form.hidden = true; say(from ? t('pagesetup.changed', { name: next.name }) : t('pagesetup.made', { name: next.name })); render();
      });
      cancel.addEventListener('click', () => { editing = null; form.hidden = true; say(''); });
      form.hidden = false; f.name.focus();
    }
    const freeName = (base) => { let n = base, k = 2; while (findSetup(ps(), n)) n = base + ' (' + k++ + ')'; return n; };

    // ---- papers
    function renderPapers() {
      const list = ps().papers || [];
      const name = el('input', { type: 'text', className: 'cc-input', maxLength: 64, 'aria-label': t('pagesetup.paper.name'), dataset: { psPaperName: '' } });
      const mm = (k, ph) => el('input', { type: 'text', className: 'cc-input', size: 5, placeholder: ph, 'aria-label': t('pagesetup.paper.' + k), dataset: { psPaper: k } });
      const w = mm('w', t('pagesetup.paper.w')), h = mm('h', t('pagesetup.paper.h'));
      const m = ['left', 'bottom', 'right', 'top'].map((k) => mm('m-' + k, t('pagesetup.paper.m-' + k)));
      const add = btn('paper-add', t('pagesetup.paper.add'), t('pagesetup.paper.add.title'));
      add.addEventListener('click', () => {
        const r = addPaper(ps(), { name: name.value, w: num(w.value, NaN), h: num(h.value, NaN), margins: { left: num(m[0].value), bottom: num(m[1].value), right: num(m[2].value), top: num(m[3].value) } });
        if (!r.ok) { say(t('pagesetup.err.paper.' + r.error)); return; }
        commit(t('pagesetup.undo.paper'), () => storeList(doc, r.ps));
        say(t('pagesetup.paper.added', { name: r.paper.name })); render();
      });
      papersBox.replaceChildren(
        ...(list.length ? list.map((p) => {
          const x = el('button', { type: 'button', className: 'cc-x cc-x-sm', title: t('pagesetup.paper.remove'), 'aria-label': t('pagesetup.paper.remove.aria', { name: p.name }), dataset: { psPaperRemove: p.name } }, el('i', { className: 'bi bi-x', 'aria-hidden': 'true' }));
          x.addEventListener('click', () => {
            if (listSetups(ps()).some((s) => s.paper === 'cust:' + p.name)) { say(t('pagesetup.paper.used', { name: p.name })); return; }
            commit(t('pagesetup.undo.paper'), () => storeList(doc, removePaper(ps(), p.name))); say(t('pagesetup.paper.removed', { name: p.name })); render();
          });
          return el('div', { className: 'cc-row', dataset: { psPaperRow: p.name } }, el('span', {}, t('pagesetup.paper.line', { name: p.name, w: p.w, h: p.h, l: p.margins.left, b: p.margins.bottom, r: p.margins.right, tp: p.margins.top })), x);
        }) : [el('p', { className: 'cc-note' }, t('pagesetup.paper.none'))]),
        el('div', { className: 'cc-row' }, name, w, h), el('div', { className: 'cc-row' }, ...m, add));
    }

    // ---- import from another drawing
    async function importFrom() {
      const f = await pickFile('.dxf,.dwg');
      if (!f) return;
      if (f.size > 200_000_000) { say(t('pagesetup.err.big')); return; }
      say(t('pagesetup.import.reading', { file: f.name }));
      let other;
      try {
        const data = new Uint8Array(await f.arrayBuffer());
        const ext = /\.dwg$/i.test(f.name) ? 'dwg' : 'dxf';
        let drawing = null;
        if (ext === 'dxf') { const { readDxfAsync } = await import('./dxf-read-async.js'); drawing = (await readDxfAsync(data, { from: 0 })).drawing; }
        else {
          const tag = new TextDecoder().decode(data.subarray(0, 6));
          const { readDwgDrawingAsync } = await import('./dxf-read-async.js');
          drawing = (await readDwgDrawingAsync(data, { versionTag: tag, from: 0 }))?.drawing || null;
          if (!drawing) { const { readDwg } = await import('./dwg/read.js'); const { importDwg } = await import('./dwg-import.js'); drawing = importDwg(await readDwg(data), { versionTag: tag }); }
        }
        other = cleanPlotStyles(drawing?.plotStyles).pageSetups;
      } catch (err) { say(t('pagesetup.import.failed', { file: f.name, why: String(err?.message || err) })); return; }
      if (!listSetups(other).length) { say(t('pagesetup.import.none', { file: f.name })); return; }
      const boxes = listSetups(other).map((s) => { const c = el('input', { type: 'checkbox', checked: true, dataset: { psImportName: s.name } }); return [s.name, c]; });
      const go = btn('import-go', t('pagesetup.import.add'));
      const stop = btn('import-cancel', t('pagesetup.cancel'));
      sub.replaceChildren(el('span', {}, t('pagesetup.import.pick', { file: f.name })), ...boxes.map(([n, c]) => el('label', { className: 'cc-ds-check' }, c, ' ' + n)), go, stop);
      sub.hidden = false;
      stop.addEventListener('click', () => { sub.hidden = true; sub.replaceChildren(); say(''); });
      go.addEventListener('click', () => {
        const names = boxes.filter(([, c]) => c.checked).map(([n]) => n);
        const r = copySetups(ps(), other, names);
        if (r.added.length) commit(t('pagesetup.undo.import'), () => storeList(doc, r.ps));
        sub.hidden = true; sub.replaceChildren(); say(t('pagesetup.import.done', { n: r.added.length, file: f.name })); render();
      });
      say('');
    }

    const act = {
      current: () => { if (!findSetup(ps(), sel)) return; commit(t('pagesetup.undo.current'), () => assignCurrent(doc, sel)); say(t('pagesetup.set.current', { name: sel })); render(); },
      new: () => { sub.hidden = true; openForm(null); },
      modify: () => { if (findSetup(ps(), sel)) { sub.hidden = true; openForm(sel); } },
      delete: () => {
        const name = sel;
        if (!findSetup(ps(), name)) return;
        commit(t('pagesetup.undo.delete'), () => storeList(doc, removeSetup(ps(), name)));
        sel = listSetups(ps())[0]?.name || ''; say(t('pagesetup.deleted', { name })); render();
      },
      import: () => importFrom(),
    };
    bar.addEventListener('click', (e) => { const a = e.target.closest('[data-ps-act]')?.dataset.psAct; if (a && act[a]) act[a](); });
    const close = () => { dlg.close(); dlg.remove(); done(); focusCommandLine?.(); };
    foot.querySelector('[data-key="ok"]').addEventListener('click', close);
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
    render();
    dlg.showModal();
  });
}

/** The Plot dialog's page setup row. `h` hooks: the dialog's own fields live in plot-ui.js; this reads and writes them through plotUi. */
export function mountPlotSetups({ ui, doc, host, el, t, print, plotUi, getWindow, setWindow, update, save }) {
  const select = el('select', { className: 'cc-select', id: 'cc-plot-setup', dataset: { plotSetup: '' }, title: t('pagesetup.plot.title') });
  const mkBtn = (k, text, title) => el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { plotSetupAct: k }, title }, text);
  const bSave = mkBtn('save', t('pagesetup.plot.save'), t('pagesetup.plot.save.title')), bUpd = mkBtn('update', t('pagesetup.plot.update'), t('pagesetup.plot.update.title')), bMan = mkBtn('manage', t('pagesetup.plot.manage'), t('pagesetup.plot.manage.title'));
  const centre = el('input', { type: 'checkbox', id: 'cc-plot-center', checked: true, dataset: { plotCenter: '' } });
  const ox = el('input', { type: 'text', className: 'cc-input', size: 5, value: '0', 'aria-label': t('pagesetup.f.ox'), dataset: { plotOx: '' } });
  const oy = el('input', { type: 'text', className: 'cc-input', size: 5, value: '0', 'aria-label': t('pagesetup.f.oy'), dataset: { plotOy: '' } });
  const offRow = el('div', { className: 'cc-row', dataset: { plotOffset: '' } }, el('label', { className: 'cc-ds-check', htmlFor: 'cc-plot-center' }, centre, ' ' + t('pagesetup.f.center')), ox, oy);
  const nameIn = el('input', { type: 'text', className: 'cc-input', maxLength: 64, placeholder: t('pagesetup.plot.name.ph'), 'aria-label': t('pagesetup.plot.name.ph'), dataset: { plotSetupName: '' } });
  const row = el('div', { className: 'cc-props', dataset: { plotSetupRow: '' } }, el('label', { htmlFor: 'cc-plot-setup' }, t('pagesetup.plot.label')), el('div', { className: 'cc-row' }, select, bUpd, bMan),
    el('label', {}, t('pagesetup.plot.save.label')), el('div', { className: 'cc-row' }, nameIn, bSave));
  // "New size…" in the paper list: name, width, height and margin; kept in the drawing and on this computer (for the next drawings)
  const npName = el('input', { type: 'text', className: 'cc-input', maxLength: 64, placeholder: t('pagesetup.paper.name'), 'aria-label': t('pagesetup.paper.name'), dataset: { plotNewPaper: 'name' } });
  const npMm = (k, ph, v = '') => el('input', { type: 'text', className: 'cc-input', size: 5, value: v, placeholder: ph, 'aria-label': ph, inputmode: 'decimal', dataset: { plotNewPaper: k } });
  const npW = npMm('w', t('pagesetup.paper.w')), npH = npMm('h', t('pagesetup.paper.h')), npM = npMm('m', t('pagesetup.paper.margin'), '5');
  const npOk = mkBtn('paper-save', t('pagesetup.paper.save'), t('pagesetup.paper.save.title')), npNo = mkBtn('paper-cancel', t('pagesetup.cancel'), '');
  const newRow = el('div', { className: 'cc-row', hidden: true, dataset: { plotNewPaperRow: '' } }, npName, npW, el('span', {}, '×'), npH, npM, npOk, npNo);
  plotUi.paper.parentNode.insertBefore(newRow, plotUi.paper.nextSibling);
  let paperBefore = '';
  plotUi.paper.addEventListener('focus', () => { paperBefore = plotUi.paper.value; });
  plotUi.paper.addEventListener('change', () => {
    if (plotUi.paper.value !== '__new__') { paperBefore = plotUi.paper.value; newRow.hidden = true; ensureInDoc(plotUi.paper.value); return; }
    plotUi.paper.value = paperBefore; newRow.hidden = false; npName.focus();
  });
  npNo.addEventListener('click', () => { newRow.hidden = true; });
  npOk.addEventListener('click', () => {
    const m = num(npM.value, 0);
    const r = addPaper(ps(), { name: npName.value.trim(), w: num(npW.value, NaN), h: num(npH.value, NaN), margins: { left: m, bottom: m, right: m, top: m } });
    if (!r.ok) { plotUi.status.textContent = t('pagesetup.err.paper.' + r.error); return; }
    doc.change(t('pagesetup.undo.paper'), () => storeList(doc, r.ps));
    saveMine(r.paper);
    fillPapers();
    plotUi.paper.value = 'cust:' + r.paper.name; newRow.hidden = true; npName.value = npW.value = npH.value = '';
    plotUi.paper.dispatchEvent(new Event('change'));
    plotUi.status.textContent = t('pagesetup.paper.added', { name: r.paper.name });
  });
  /** The papers a person made, kept on this computer for the next drawings. */
  const MINE = 'cadcraft.papers';
  const mine = () => { try { return (JSON.parse(localStorage.getItem(MINE) || '[]') || []).filter((p) => p && p.name); } catch { return []; } };
  const saveMine = (p) => { try { localStorage.setItem(MINE, JSON.stringify([...mine().filter((x) => x.name.toLowerCase() !== p.name.toLowerCase()), p].slice(-100))); } catch { /* no storage: in the drawing only */ } };
  /** A paper of this computer chosen in a drawing that lacks it goes into the drawing (and so into its DWG). */
  function ensureInDoc(key) {
    const m = /^cust:(.*)$/.exec(key || '');
    if (!m || (ps().papers || []).some((p) => p.name.toLowerCase() === m[1].toLowerCase())) return;
    const def = mine().find((p) => p.name.toLowerCase() === m[1].toLowerCase());
    const r = def ? addPaper(ps(), def) : null;
    if (r?.ok) doc.change(t('pagesetup.undo.paper'), () => storeList(doc, r.ps));
  }
  const opts = ui.plot.querySelector('.cc-plot-opts');
  opts.insertBefore(row, opts.querySelector('[data-plot-what]').nextSibling);
  const modelBox = ui.plot.querySelector('[data-plot-model]');
  modelBox.append(el('label', {}, t('pagesetup.f.offset')), offRow);
  const ps = () => doc.meta.pageSetups || emptyPs();
  const sync = () => { ox.disabled = oy.disabled = centre.checked; };
  centre.addEventListener('change', () => { sync(); save(); update(); });
  for (const i of [ox, oy]) i.addEventListener('change', () => { save(); update(); });

  function fillPapers() {
    const keep = plotUi.paper.value, defs = paperDefs(ps());
    const extra = mine().filter((p) => !defs.some((d) => d.key === 'cust:' + p.name)).map((p) => el('option', { value: 'cust:' + p.name }, p.name + ' (' + p.w + ' × ' + p.h + ' mm)'));
    plotUi.paper.replaceChildren(...defs.map((p) => el('option', { value: p.key }, p.label)), ...extra, el('option', { value: '__new__', dataset: { plotPaperNew: '' } }, t('pagesetup.paper.new')));
    if ([...plotUi.paper.options].some((o) => o.value === keep)) plotUi.paper.value = keep;
  }
  /** A paper by its key: the standard ones, the drawing's and this computer's. → { name, w, h, margins } | null */
  function paperOf(key) {
    if (!key) return null;
    const d = paperDefs(ps()).find((p) => p.key === key);
    if (d) return { name: d.custom ? key.slice(5) : d.label, w: d.w, h: d.h, margins: d.margins };
    const m = /^cust:(.*)$/.exec(key), p = m ? mine().find((x) => x.name.toLowerCase() === m[1].toLowerCase()) : null;
    return p ? { name: p.name, w: p.w, h: p.h, margins: p.margins } : null;
  }
  function fillRow() {
    const names = listSetups(ps()).filter((s) => doc.layout ? true : s.area !== 'layout');
    select.replaceChildren(el('option', { value: '' }, t('pagesetup.none')), ...names.map((s) => el('option', { value: s.name }, s.name)));
    select.value = currentName(doc) && names.some((s) => s.name === currentName(doc)) ? currentName(doc) : '';
    bUpd.disabled = !select.value;
  }
  /** The dialog's choices as a setup state. */
  const read = () => ({ paper: plotUi.paper.value === '__new__' ? '' : plotUi.paper.value, orient: plotUi.orient.value, area: plotUi.area.value, window: plotUi.area.value === 'window' ? getWindow() : null,
    ...(doc.layout ? { w: doc.layout.paper.w * (doc.layout.paper.unit === 'in' ? 25.4 : 1), h: doc.layout.paper.h * (doc.layout.paper.unit === 'in' ? 25.4 : 1) } : {}),
    scale: plotUi.scale.value ? +plotUi.scale.value : null, center: centre.checked, ox: num(ox.value), oy: num(oy.value), style: plotUi.style.value, pen: +plotUi.pen.value,
    tile: !!plotUi.tile?.checked, overlap: plotUi.overlap ? num(plotUi.overlap.value) : 10, skipEmpty: !!plotUi.skipEmpty?.checked,   // MW.61
    blockProps: !!plotUi.blockProps?.checked });   // MW.834
  function write(s, withStyle = true) {   // withStyle: false when the dialog only opens (the sheet's or the model's own table choice stays)
    if (doc.layout) {
      if (s.area !== 'display') plotUi.area.value = s.area;
      setWindow(s.area === 'window' && s.window ? s.window : null);
      const v = s.area === 'layout' ? '1' : s.scale ? String(s.scale) : '';
      if (v && ![...plotUi.scale.options].some((o) => o.value === v)) plotUi.scale.append(el('option', { value: v }, '1:' + v));
      plotUi.scale.value = v;
      centre.checked = s.center; ox.value = String(s.ox); oy.value = String(s.oy); sync();
    }
    if (!doc.layout) {
      if ([...plotUi.paper.options].some((o) => o.value === s.paper)) plotUi.paper.value = s.paper;
      plotUi.orient.value = s.orient;
      plotUi.area.value = s.area === 'layout' ? 'extents' : s.area;
      if (s.area === 'window' && s.window) setWindow(s.window); else setWindow(null);
      if (plotUi.scale && s.scale !== undefined) { const v = s.scale ? String(s.scale) : ''; if (![...plotUi.scale.options].some((o) => o.value === v) && s.scale) plotUi.scale.append(el('option', { value: v }, '1:' + Number(s.scale.toPrecision(6)))); plotUi.scale.value = v; }
      centre.checked = s.center; ox.value = String(s.ox); oy.value = String(s.oy); sync();
      if (plotUi.tile) { plotUi.tile.checked = !!s.tile && !!s.scale; if (plotUi.overlap) plotUi.overlap.value = String(s.overlap ?? 10); if (plotUi.skipEmpty) plotUi.skipEmpty.checked = !!s.skipEmpty; }   // MW.61
    }
    if (plotUi.blockProps) plotUi.blockProps.checked = !!s.blockProps;   // MW.834
    if (!withStyle) return;
    if (s.pen && [...plotUi.pen.options].some((o) => +o.value === s.pen)) plotUi.pen.value = String(s.pen);
    if (s.style) { if (![...plotUi.style.options].some((o) => o.value === s.style)) plotUi.style.append(el('option', { value: s.style }, s.style)); plotUi.style.value = s.style; }
  }
  select.addEventListener('change', () => {
    const s = findSetup(ps(), select.value);
    doc.change(t('pagesetup.undo.current'), () => assignCurrent(doc, s ? s.name : ''));
    if (s) { write(s); plotUi.style.dispatchEvent(new Event('change')); }
    bUpd.disabled = !select.value;
    save(); update();
  });
  bSave.addEventListener('click', () => {
    const name = nameIn.value.trim();
    if (!name) { plotUi.status.textContent = t('pagesetup.plot.save.ask'); nameIn.focus(); return; }
    const s = setupFromState(name, read(), ps());
    const r = s ? upsertSetup(ps(), s) : { ok: false, error: 'bad' };
    if (!r.ok) { plotUi.status.textContent = t('pagesetup.err.' + r.error); return; }
    doc.change(t('pagesetup.undo.make'), () => { storeList(doc, r.ps); assignCurrent(doc, s.name); });
    nameIn.value = ''; fillRow(); plotUi.status.textContent = t('pagesetup.made', { name: s.name });
  });
  bUpd.addEventListener('click', () => {
    const from = select.value, s = setupFromState(from, read(), ps());
    const r = s ? upsertSetup(ps(), s, from) : { ok: false, error: 'bad' };
    if (!r.ok) { plotUi.status.textContent = t('pagesetup.err.' + r.error); return; }
    doc.change(t('pagesetup.undo.change'), () => storeList(doc, r.ps));
    plotUi.status.textContent = t('pagesetup.changed', { name: from });
  });
  bMan.addEventListener('click', async () => {
    ui.plot.close();   // the manager is a dialog of its own; the Plot dialog opens again after it
    await host.pageSetup?.();
    fillPapers(); fillRow(); const s = currentSetupOf(); if (s) write(s, false);
    ui.plot.showModal(); update();
  });
  const currentSetupOf = () => findSetup(ps(), currentName(doc));

  host.plotSetups = {
    /** The dialog opens: custom papers in the list, the row set to the current setup, which is applied. */
    opened() {
      fillPapers(); fillRow();
      const s = currentSetupOf();
      if (s) write(s, false);
      sync();
    },
    /** What modelSheet needs beyond the paper key: a paper of a person's own (with its margins) and the offset. */
    extras() {
      const key = plotUi.paper.value, out = {};
      const custom = key.startsWith('cust:');
      if (custom) {
        const own = paperOf(key), p = own && !paperDefs(ps()).some((d) => d.key === key) ? { key, unit: 'mm', w: plotUi.orient.value === 'portrait' ? own.h : own.w, h: plotUi.orient.value === 'portrait' ? own.w : own.h, x0: 0, y0: 0, margins: own.margins } : paperFor(ps(), { paper: key, w: 0, h: 0, orient: plotUi.orient.value });
        out.paper = p; out.margins = p.margins;
      }
      if (!centre.checked) out.offset = { x: num(ox.value), y: num(oy.value) };
      return out;
    },
    read,
    paperOf,
  };
  void DEFAULT_MARGIN;
  return host.plotSetups;
}
