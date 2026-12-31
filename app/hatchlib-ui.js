/* SPDX-License-Identifier: Apache-2.0 */
/**
 * hatchlib-ui.js — the hatch library and the pattern editor (0.12 PLAN2D.6, part 1; command HATCHLIB). Rules: hatch-lib.js, hatch-real.js.
 *
 * The library shows a preview of every pattern a person can pick: the built-in ones, brick and timber at real size (their sizes are
 * fields, marked as defaults a person changes), patterns loaded from .pat files, "My patterns" (kept in this browser, localStorage
 * "cadcraft.hatchlib") and the patterns the drawing's own hatches carry. A picked pattern can be used for new hatches (HATCH), applied
 * to the selected hatches, copied into the editor, exported as .pat, or (a file's, or one of mine) removed from the list.
 * The editor is a table of pattern lines: angle, origin x and y, offset along and across, dash list, with a live preview.
 * Add to this drawing: the pattern joins HATCH's list and goes to the selected hatches; the file keeps it through the hatches that use it.
 *
 *   installHatchLibrary({ root, doc, host, el, t, print, focusCommandLine })  sets host.hatchLibrary({ engine }) → Promise<void>
 */
import { PATTERNS, hatchIsMetric } from './hatch.js';
import { libraryEntries, entryLines, previewPrims, cleanLines, linesToRows, toPatText, patMap, patternExtent } from './hatch-lib.js';
import { realLines, cleanReal, withReal, realName, defaultReal } from './hatch-real.js';
import { mmPerUnit } from './fill-edit.js';
import { parsePat } from './patfile.js';
import { prims as primsOf } from './geom.js';
import { typedNumber } from './decimalcomma.js';
import { tileToLines, piecesFromObjects } from './hatch-capture.js';   // MW.1111: a pattern from lines drawn in the drawing

const KEY = 'cadcraft.hatchlib', MAX_MINE = 200;
const FILTERS = ['all', 'builtin', 'real', 'file', 'mine', 'drawing'];

export function installHatchLibrary({ root, doc, host, el, t, print, focusCommandLine }) {
  const icon = (n) => el('i', { className: 'bi bi-' + n, 'aria-hidden': 'true' });   // i18n-ignore (icon class)  cmp-integration
  const loadMine = () => {
    try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'), m = new Map(); for (const [k, v] of Object.entries(o)) if (v && Array.isArray(v.lines)) m.set(k, { description: String(v.description || ''), lines: v.lines, ...(v.real && cleanReal(v.real) ? { real: cleanReal(v.real) } : {}) }); return m; } catch { return new Map(); }
  };
  const saveMine = (m) => { try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries([...m].slice(0, MAX_MINE)))); } catch { /* storage off: the list lasts this visit */ } };
  const inkColor = () => getComputedStyle(document.documentElement).getPropertyValue('--ink').trim() || '#17202b';

  function drawPreview(canvas, lines, solid = false) {
    const size = canvas.width, g = canvas.getContext('2d');
    g.clearRect(0, 0, size, size);
    g.strokeStyle = inkColor(); g.fillStyle = inkColor(); g.lineWidth = 1;
    if (solid) { g.globalAlpha = 0.6; g.fillRect(2, 2, size - 4, size - 4); g.globalAlpha = 1; return; }
    const p = previewPrims(lines, size);
    g.beginPath();
    for (const s of p.prims) { if (s.k === 'L') { g.moveTo(s.x1, size - s.y1); g.lineTo(s.x2, size - s.y2); } }
    g.stroke();
    g.strokeStyle = 'rgba(128,128,128,.5)'; g.strokeRect(0.5, 0.5, size - 1, size - 1);
  }

  host.hatchLibrary = ({ engine }) => new Promise((done) => {
    const E = engine;
    E.hatch ??= { pattern: 'ANSI31', scale: 1, angle: 0 };
    E.hatchLib ??= new Map();
    const mm = mmPerUnit(doc);
    const mine = loadMine();
    let filter = 'all', sel = E.hatch.pattern || 'ANSI31', mode = 'browse', picking = false;   // browse | edit
    const sizes = new Map();   // real-size entry name → its sizes as edited in this dialog
    let entries = [];
    const note = el('p', { className: 'cc-note', role: 'status', 'aria-live': 'polite', dataset: { hlNote: '' } });
    const say = (s) => { note.textContent = s; print(s); };
    const refresh = () => {
      entries = libraryEntries({ fileLib: E.hatchLib, mine, doc, mmPerUnit: mm });
      for (const e of entries) if ((e.kind === 'file' || e.kind === 'mine') && (e.kind === 'mine' ? mine : E.hatchLib).get(e.name)?.real) e.real = (e.kind === 'mine' ? mine : E.hatchLib).get(e.name).real;   // MW.1150
      for (const e of entries) if (e.kind === 'real') { const cur = sizes.get(e.name); if (cur) { e.real = cur; e.lines = realLines(cur) || e.lines; } }
    };
    const entryOf = (name) => entries.find((e) => e.name === name) || null;

    const grid = el('div', { className: 'cc-hl-grid', role: 'listbox', 'aria-label': t('hatchlib.list'), dataset: { hlGrid: '' } });
    const side = el('div', { className: 'cc-hl-side', dataset: { hlSide: '' } });
    const filterSel = el('select', { className: 'cc-input', 'aria-label': t('hatchlib.filter'), dataset: { hlFilter: '' } }, ...FILTERS.map((f) => el('option', { value: f }, t('hatchlib.filter.' + f))));
    filterSel.addEventListener('change', () => { filter = filterSel.value; renderGrid(); });

    const btn = (key, label, ic, fn, title = '', primary = false) => el('button', { type: 'button', className: (primary ? 'btn-plot btn-sm-cc' : 'btn-line btn-sm-cc') + (key === 'remove' ? ' btn-danger' : ''), dataset: { hlAct: key }, title: title || label, onclick: () => fn() }, icon(ic), ' ', label);

    // ------------------------------------------------------------ the grid
    // removing a focused field fires its blur and change handlers, which can ask for another render: one at a time, the later asks wait
    let busy = false, again = false;
    const once = (fn) => (...a) => { if (busy) { again = true; return; } busy = true; try { fn(...a); } finally { busy = false; } if (again) { again = false; setTimeout(() => { renderGrid(); renderSide(); }, 0); } };
    const renderGrid = once(renderGridNow);
    function renderGridNow() {
      refresh();
      const list = entries.filter((e) => filter === 'all' || e.kind === filter || (filter === 'builtin' && e.kind === 'solid'));
      if (!entries.some((e) => e.name === sel)) sel = 'ANSI31';
      grid.replaceChildren(...list.map((e) => {
        const canvas = el('canvas', { width: 64, height: 64, className: 'cc-hl-prev', 'aria-hidden': 'true' });
        drawPreview(canvas, e.lines ? entryLines(e, mm) : null, e.kind === 'solid');
        const tile = el('button', { type: 'button', role: 'option', 'aria-selected': String(e.name === sel), className: 'cc-hl-tile' + (e.name === sel ? ' is-sel' : ''), dataset: { hlName: e.name, hlKind: e.kind }, title: e.name + (e.description ? ' — ' + e.description : '') }, canvas, el('span', { className: 'cc-hl-name' }, e.name));
        tile.addEventListener('click', () => { sel = e.name; mode = 'browse'; renderGrid(); renderSide(); });
        tile.addEventListener('dblclick', () => useIt());
        return tile;
      }));
    }

    // ------------------------------------------------------------ actions on the picked pattern
    const picked = () => entryOf(sel);
    function setHatchSettings(e) {
      const S = E.hatch;
      if (e.kind === 'solid') { S.pattern = 'SOLID'; S.real = null; return; }
      if (e.kind === 'builtin') { S.pattern = e.name; S.real = null; return; }
      if (e.kind === 'real' || e.real) { S.real = e.real; S.pattern = realName(e.real); S.scale = 1; return; }
      E.hatchLib.set(e.name, { description: e.description || '', lines: e.lines });
      S.pattern = e.name; S.real = null; S.scale = 1;
    }
    function useIt() {
      const e = picked();
      if (!e) return;
      setHatchSettings(e);
      say(t('hatchlib.used', { name: e.name }));
    }
    function selectedHatches() { return [...host.selection].map((id) => doc.get(id)).filter((x) => x?.type === 'hatch'); }
    function applyIt() {
      const e = picked(), hs = selectedHatches();
      if (!e) return;
      if (!hs.length) { say(t('hatchlib.apply.none')); return; }
      doc.change('HATCHLIB', () => {
        for (const h of hs) {
          if (!doc.editable(h)) continue;
          if (e.kind === 'solid') { const n = { ...h, solid: true }; for (const k of ['pattern', 'pscale', 'patdef', 'patlines', 'piso']) delete n[k]; doc.update(h.id, n); continue; }
          if (e.kind === 'builtin') { const n = { ...h, solid: false, pattern: e.name, pscale: h.pscale > 0 ? h.pscale : 1, piso: hatchIsMetric(h, doc) }; delete n.patdef; delete n.patlines; if (n.xd) { const xd = { ...n.xd }; delete xd.CADCRAFT_PATREAL; if (Object.keys(xd).length) n.xd = xd; else delete n.xd; } doc.update(h.id, n); continue; }
          if (e.real) { doc.update(h.id, withReal({ ...h, solid: false }, e.real)); continue; }
          const n = { ...h, solid: false, pattern: e.name, pscale: 1, patdef: e.lines }; delete n.patlines; delete n.piso;
          if (n.xd) { const xd = { ...n.xd }; delete xd.CADCRAFT_PATREAL; if (Object.keys(xd).length) n.xd = xd; else delete n.xd; }
          doc.update(h.id, n);
        }
      });
      say(t('hatchlib.applied', { n: hs.length, name: e.name }));
    }
    function download(name, text) {
      const a = el('a', { href: URL.createObjectURL(new Blob([text], { type: 'text/plain' })), download: name });
      document.body.append(a); a.click(); a.remove();
    }
    function exportIt() {
      const e = picked();
      if (!e?.lines) return;
      download(e.name.toLowerCase().replace(/[^a-z0-9_-]+/g, '_') + '.pat', toPatText(e.name, e.description, entryLines(e, mm)));
      say(t('hatchlib.exported', { name: e.name }));
    }
    async function loadFile() {
      if (!host.pickText) { say(t('cmd.hatch.pat.nofile')); return; }
      const file = await host.pickText({ accept: '.pat' });
      if (!file) return;
      const r = parsePat(file.text);
      if (!r.patterns.length) { say(t('cmd.hatch.pat.none', { name: file.name })); return; }
      for (const q of r.patterns) E.hatchLib.set(q.name, { description: q.description, lines: q.lines });
      sel = r.patterns[0].name; filter = 'all'; filterSel.value = 'all';
      say(t('cmd.hatch.pat.loaded', { n: r.patterns.length, name: file.name }));
      renderGrid(); renderSide();
    }
    function removeIt() {
      const e = picked();
      if (!e) return;
      if (e.kind === 'mine') { mine.delete(e.name); saveMine(mine); } else if (e.kind === 'file') E.hatchLib.delete(e.name); else return;
      say(t('hatchlib.removed', { name: e.name }));
      sel = 'ANSI31'; renderGrid(); renderSide();
    }

    // ------------------------------------------------------------ the detail pane (browse)
    function sizeFields(e) {
      const r = sizes.get(e.name) || e.real;
      const field = (key, label, input) => el('label', { className: 'cc-hl-field' }, el('span', {}, label), input);
      const num = (v) => { const n = typedNumber(v); return Number.isFinite(n) ? n : NaN; };
      const update = (patch, inputs) => {
        const next = cleanReal({ ...r, ...patch, isDefault: false });
        for (const i of inputs) i.classList.toggle('is-invalid', !next);
        if (!next) { say(t('sfill.real.' + (r.kind === 'timber' ? 'timber' : 'brick') + '.bad')); return; }
        sizes.set(e.name, next);
        const mineEntry = entryOf(e.name);
        if (mineEntry) { mineEntry.real = next; mineEntry.lines = realLines(next); }
        renderGrid(); renderSide();
      };
      const defaultNote = (r.isDefault ? el('p', { className: 'cc-note', dataset: { hlDefault: '' } }, icon('info-circle'), ' ', t('sfill.prop.real.defaultnote')) : null);
      if (r.kind === 'timber') {
        const seq = el('input', { type: 'text', className: 'cc-input', value: r.seq.join(', '), dataset: { hlSeq: '' }, 'aria-label': t('sfill.prop.real.seq') });
        seq.addEventListener('change', () => update({ seq: seq.value.split(/[\s,;]+/).filter(Boolean).map(Number) }, [seq]));
        return [field('seq', t('sfill.prop.real.seq'), seq), el('p', { className: 'cc-note' }, t('hatchlib.timber.hint')), defaultNote];
      }
      const L = el('input', { type: 'text', inputMode: 'decimal', className: 'cc-input', value: String(r.length), dataset: { hlLength: '' } });
      const H = el('input', { type: 'text', inputMode: 'decimal', className: 'cc-input', value: String(r.height), dataset: { hlHeight: '' } });
      const J = el('input', { type: 'text', inputMode: 'decimal', className: 'cc-input', value: String(r.joint), dataset: { hlJoint: '' } });
      const all = [L, H, J];
      L.addEventListener('change', () => update({ length: num(L.value) }, all));
      H.addEventListener('change', () => update({ height: num(H.value) }, all));
      J.addEventListener('change', () => update({ joint: num(J.value) }, all));
      return [field('length', t('sfill.prop.real.length'), L), field('height', t('sfill.prop.real.height'), H), field('joint', t('sfill.prop.real.joint'), J), defaultNote];
    }

    const renderSide = once(renderSideNow);
    function renderSideNow() {
      if (mode === 'edit') { renderEditor(); return; }
      const e = picked();
      if (!e) { side.replaceChildren(); return; }
      const big = el('canvas', { width: 160, height: 160, className: 'cc-hl-big', dataset: { hlBig: '' }, 'aria-label': t('hatchlib.preview') });
      drawPreview(big, e.lines ? entryLines(e, mm) : null, e.kind === 'solid');
      const canEdit = !!e.lines;
      side.replaceChildren(
        el('h3', { className: 'cc-h', dataset: { hlTitle: '' } }, e.name),
        el('p', { className: 'cc-note' }, t('hatchlib.kind.' + e.kind), e.description ? ' — ' + e.description : ''),
        big,
        ...(e.kind === 'real' ? sizeFields(e) : []),
        el('div', { className: 'cc-hl-actions' },
          btn('use', t('hatchlib.use'), 'check2-square', useIt, t('hatchlib.use.title'), true),
          btn('apply', t('hatchlib.apply'), 'arrow-right-square', applyIt, t('hatchlib.apply.title')),
          ...(canEdit ? [btn('edit', t('hatchlib.edit'), 'pencil-square', () => startEdit(e), t('hatchlib.edit.title')), btn('export', t('hatchlib.export'), 'download', exportIt)] : []),
          ...(e.kind === 'mine' || e.kind === 'file' ? [btn('remove', t('hatchlib.remove'), 'x-lg', removeIt)] : [])));
    }

    // ------------------------------------------------------------ the pattern editor
    let ed = null;   // { name, description, rows: [{angle, x, y, dx, dy, dashes}] }
    function startEdit(e) {
      const src = e.lines ? entryLines(e, mm) : [];
      ed = { name: e.kind === 'mine' || e.kind === 'file' ? e.name : (e.name + '_COPY').slice(0, 31), description: e.description || '', rows: linesToRows(src.length ? src : [{ angle: 45, x: 0, y: 0, dx: 0, dy: mm > 0 ? 3.175 / mm : 3.175, dashes: [] }]) };
      mode = 'edit'; renderSide();
    }
    function startNew() {
      ed = { name: '', description: '', rows: linesToRows([{ angle: 45, x: 0, y: 0, dx: 0, dy: mm > 0 ? 3.175 / mm : 3.175, dashes: [] }]) };
      mode = 'edit'; renderSide();
    }
    /** MW.1111: hide the dialog, ask for the two corners of one repeat, and fill the rows from the lines drawn there. */
    async function captureFromDrawing(onDone) {
      const C = E.c;
      if (!C?.point) { say(t('hatchlib.capture.unavailable')); return; }
      picking = true; dlg.close();
      let a = null, b = null;
      try {
        a = await C.point(t('hatchlib.capture.p1'));
        C.preview((cur) => (cur && Math.abs(cur.x - a.x) > 1e-12 && Math.abs(cur.y - a.y) > 1e-12 ? [{ type: 'poly', closed: true, pts: [{ x: a.x, y: a.y, b: 0 }, { x: cur.x, y: a.y, b: 0 }, { x: cur.x, y: cur.y, b: 0 }, { x: a.x, y: cur.y, b: 0 }] }] : []));
        b = await C.point(t('hatchlib.capture.p2'), { base: a });
      } catch (err) { if (err?.message !== 'Cancel') throw err; a = b = null; }
      finally { try { C.preview(null); E.host.prompt?.(''); } catch { /* no preview to clear */ } picking = false; dlg.showModal(); }
      if (!a || !b) { say(t('hatchlib.capture.cancelled')); return; }
      const tile = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) };
      if (!(tile.w > 1e-9 && tile.h > 1e-9)) { say(t('hatchlib.capture.flat')); return; }
      const objs = doc.all().filter((e) => doc.visible(e));
      const got = piecesFromObjects(objs, (e) => primsOf(e, doc.blocks), tile);
      const r = tileToLines(got.segments, tile);
      if (r.refused) { say(t('hatchlib.capture.toomany', { n: r.count, max: 64 })); return; }
      if (!r.lines.length) { say(t('hatchlib.capture.none')); return; }
      onDone(r, got);
    }
    function renderEditor() {
      const big = el('canvas', { width: 200, height: 200, className: 'cc-hl-big', dataset: { hlBig: '' }, 'aria-label': t('hatchlib.preview') });
      const rowsBox = el('div', { className: 'cc-hl-rows', dataset: { hlRows: '' } });
      const nameIn = el('input', { type: 'text', className: 'cc-input', value: ed.name, maxLength: 31, dataset: { hlName: 'edit' }, 'aria-label': t('hatchlib.ed.name') });
      const descIn = el('input', { type: 'text', className: 'cc-input', value: ed.description, maxLength: 120, 'aria-label': t('hatchlib.ed.desc') });
      nameIn.addEventListener('input', () => { ed.name = nameIn.value; });
      descIn.addEventListener('input', () => { ed.description = descIn.value; });
      const capNote = el('p', { className: 'cc-note', role: 'status', 'aria-live': 'polite', dataset: { hlCapture: '' } });
      const FIELDS = ['angle', 'x', 'y', 'dx', 'dy', 'dashes'];
      const live = () => {
        const r = cleanLines(ed.rows);
        for (const inp of rowsBox.querySelectorAll('input')) inp.classList.remove('is-invalid');
        for (const er of r.errors) rowsBox.querySelector(`[data-hl-row="${er.row}"][data-hl-f="${er.field}"]`)?.classList.add('is-invalid');
        drawPreview(big, r.lines);
        return r;
      };
      const drawRows = () => {
        rowsBox.replaceChildren(
          el('div', { className: 'cc-hl-rowhead' }, ...FIELDS.map((f) => el('span', {}, t('hatchlib.ed.' + f))), el('span', {})),
          ...ed.rows.map((row, i) => el('div', { className: 'cc-hl-row' },
            ...FIELDS.map((f) => {
              const inp = el('input', { type: 'text', inputMode: 'decimal', className: 'cc-input', value: String(row[f] ?? ''), dataset: { hlRow: String(i), hlF: f }, 'aria-label': t('hatchlib.ed.' + f) + ' ' + (i + 1) });
              inp.addEventListener('input', () => { row[f] = inp.value; live(); });
              return inp;
            }),
            el('button', { type: 'button', className: 'btn-line btn-sm-cc cc-hl-x', title: t('hatchlib.ed.removeline'), 'aria-label': t('hatchlib.ed.removeline'), dataset: { hlRemoveRow: String(i) }, onclick: () => { ed.rows.splice(i, 1); drawRows(); } }, icon('x-lg')))));
        live();
      };
      const check = () => {
        const r = cleanLines(ed.rows), nm = ed.name.trim();
        if (!nm) { say(t('hatchlib.ed.noname')); return null; }
        if (!r.lines.length || r.errors.length) { say(t('hatchlib.ed.bad')); return null; }
        return { name: nm.toUpperCase().replace(/[\s,]+/g, '_').slice(0, 31), description: ed.description.trim(), lines: r.lines };
      };
      const saveMineAct = () => { const p = check(); if (!p) return; if (PATTERNS[p.name]) { say(t('hatchlib.ed.builtin', { name: p.name })); return; } mine.set(p.name, { description: p.description, lines: p.lines }); saveMine(mine); sel = p.name; say(t('hatchlib.ed.saved', { name: p.name })); };
      const toDrawing = () => {
        const p = check(); if (!p) return;
        if (PATTERNS[p.name]) { say(t('hatchlib.ed.builtin', { name: p.name })); return; }
        E.hatchLib.set(p.name, { description: p.description, lines: p.lines });
        E.hatch.pattern = p.name; E.hatch.real = null; E.hatch.scale = 1;
        const hs = selectedHatches();
        if (hs.length) doc.change('HATCHLIB', () => { for (const h of hs) { if (!doc.editable(h)) continue; const n = { ...h, solid: false, pattern: p.name, pscale: 1, patdef: p.lines }; delete n.patlines; delete n.piso; doc.update(h.id, n); } });
        sel = p.name;
        say(hs.length ? t('hatchlib.ed.todrawing.n', { name: p.name, n: hs.length }) : t('hatchlib.ed.todrawing', { name: p.name }));
      };
      const exportAct = () => { const p = check(); if (!p) return; download(p.name.toLowerCase().replace(/[^a-z0-9_-]+/g, '_') + '.pat', toPatText(p.name, p.description, p.lines)); say(t('hatchlib.exported', { name: p.name })); };
      side.replaceChildren(
        el('h3', { className: 'cc-h' }, t('hatchlib.ed.title')),
        el('label', { className: 'cc-hl-field' }, el('span', {}, t('hatchlib.ed.name')), nameIn),
        el('label', { className: 'cc-hl-field' }, el('span', {}, t('hatchlib.ed.desc')), descIn),
        big, rowsBox,
        el('p', { className: 'cc-note' }, t('hatchlib.ed.hint')),
        capNote,
        el('div', { className: 'cc-hl-actions' },
          btn('capture', t('hatchlib.capture.btn'), 'bounding-box', () => captureFromDrawing((r, got) => {
            ed.rows = linesToRows(r.lines); drawRows();
            const deg = r.turned.reduce((m, x) => Math.max(m, x.by), 0);
            const msg = t('hatchlib.capture.done', { n: r.lines.length, m: got.objects, turned: r.turned.length, deg: Number(deg.toFixed(2)), skipped: got.skipped + r.dropped, curved: got.curved });
            capNote.textContent = msg; print(msg);
            for (const w of r.warnings.slice(0, 3)) print(t(w.key, w.vars));
            if (r.warnings.length > 3) print(t('hatchlib.capture.w.more', { n: r.warnings.length - 3 }));
          }), t('hatchlib.capture.title')),
          btn('addline', t('hatchlib.ed.addline'), 'plus-lg', () => { ed.rows.push({ angle: 0, x: 0, y: 0, dx: 0, dy: ed.rows[0] ? ed.rows[0].dy : 1, dashes: '' }); drawRows(); }),
          btn('save-mine', t('hatchlib.ed.savemine'), 'bookmark-plus', () => { saveMineAct(); renderGrid(); }, t('hatchlib.ed.savemine.title')),
          btn('save-drawing', t('hatchlib.ed.todrawing.btn'), 'file-earmark-plus', () => { toDrawing(); renderGrid(); }, t('hatchlib.ed.todrawing.title'), true),
          btn('export-ed', t('hatchlib.export'), 'download', exportAct),
          btn('back', t('hatchlib.ed.back'), 'arrow-left', () => { mode = 'browse'; renderGrid(); renderSide(); })));
      drawRows();
    }

    const dlg = el('dialog', { className: 'cc-dialog cc-ask cc-hldlg', 'aria-labelledby': 'cc-hl-title', dataset: { hatchLib: '' } },
      el('div', { className: 'cc-plot-head dlg-head-cc' }, el('h2', { className: 'cc-h', id: 'cc-hl-title' }, t('hatchlib.title'))),
      el('div', { className: 'cc-hl-body' },
        el('div', { className: 'cc-hl-left' },
          el('div', { className: 'cc-hl-bar' }, filterSel, btn('load', t('hatchlib.load'), 'folder2-open', loadFile, t('hatchlib.load.title')), btn('new', t('hatchlib.new'), 'plus-square', startNew, t('hatchlib.new.title'))),
          grid),
        side),
      note,
      el('div', { className: 'cc-plot-foot dlg-foot-cc' }, el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { hlClose: '' }, onclick: () => dlg.close() }, t('hatchlib.close'))));
    dlg.addEventListener('keydown', (ev) => ev.stopPropagation());
    dlg.addEventListener('close', () => { if (picking) return; dlg.remove(); focusCommandLine(); done(); });   // picking: the dialog is only out of the way while the repeat is picked
    renderGrid(); renderSide();
    root.append(dlg);
    dlg.showModal();
  });
}

export { patMap, patternExtent, defaultReal };
