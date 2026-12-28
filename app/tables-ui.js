/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tables-ui.js — the browser's part of tables (1.0 ORS.1): the cell editor over the drawing and the clipboard's text.
 * cadcraft.js calls installTablesUi once; everything else is tables-cmd.js (TABLEDIT asks host.tablesCellEdit when it is there,
 * the command line when not).
 *
 *   host.tablesCellEdit({ id, r, c, text, name }) → Promise<string | { text, move } | null>
 *       a text box over the cell. Enter keeps the text, Alt+Enter (or Shift+Enter) starts a new line in the cell, Tab keeps it
 *       and goes on to the next cell (Shift+Tab the one before), Esc leaves the cell as it was, a click elsewhere keeps it.
 *       While the cell's text is as it was (all selected), the cell is in focus: drag over cells or Shift+arrows choose a
 *       block, Ctrl+C / Ctrl+X / Ctrl+V copy, cut and paste it, and a click on a cell of any table moves there.
 *       → also { text, goto: { id, r, c } } | { paste: { r, c, block } } | { cut: { r0, c0, r1, c1 } }
 *   host.tablesClipWrite(text)        the system clipboard gets a copied block's text (TABLEDIT COpy)
 *   host.tablesClipText() → Promise<string>   the system clipboard's text (TABLE Paste, TABLEPASTE)
 *   host.tablesCellsWin() → boolean           Ctrl+V: are spreadsheet cells on the system clipboard newer than CadCraft's own copy?
 */
import { t } from './i18n.js';
import { cellCorners, cellAtPoint, tableOf } from './tables-cad.js';
import { anchorOf, wholeRange, cellName, blockFromRows, parseDelimited } from './tables.js';
import { tablesCopy, tablesCellClip, tablesKeepSizes, tablesSetKeepSizes } from './tables-cmd.js';

const SYNC_KEY = 'cadcraft.tables.clipSynced';   // the id of CadCraft's copy that also reached the system clipboard

export function installTablesUi({ host, doc, view, stage, engine = null, focus = () => {} }) {
  // Which copy is newer, CadCraft's own or spreadsheet cells? A browser does not say when the system clipboard was filled, so
  // each CadCraft copy also puts one line of text on it. Cells found there afterwards were copied later, and Ctrl+V makes a
  // table of them; when that line could not be written (no permission) CadCraft's own copy wins, as before.
  const clipboard = engine?.clipboard || null;
  if (clipboard && typeof clipboard.put === 'function') {
    const put = clipboard.put.bind(clipboard);
    clipboard.put = (clip) => {
      const r = put(clip);
      try { localStorage.removeItem(SYNC_KEY); } catch { /* no storage */ }
      try {
        const n = Array.isArray(clip?.entities) ? clip.entities.length : 0;
        navigator.clipboard?.writeText?.(t('tables.clip.marker', { n }))?.then(() => { try { localStorage.setItem(SYNC_KEY, String(clip?.id ?? '')); } catch { /* no storage */ } }, () => {});
      } catch { /* the system clipboard is not ours to write here */ }
      return r;
    };
  }
  /** May spreadsheet cells on the system clipboard be pasted as a table now (cadcraft.js asks on Ctrl+V)? */
  host.tablesCellsWin = () => {
    const clip = clipboard ? clipboard.get().clip : null;
    if (!clip) return true;
    try { return !!clip.id && localStorage.getItem(SYNC_KEY) === String(clip.id); } catch { return false; }
  };
  let cancel = null;
  const prevCancel = host.cancelEdit;
  host.cancelEdit = () => { if (cancel) { cancel(); return true; } return prevCancel ? prevCancel() : false; };

  host.tablesClipText = async () => {
    if (!navigator.clipboard?.readText) return '';
    return navigator.clipboard.readText();
  };

  host.tablesClipWrite = (s) => { try { navigator.clipboard?.writeText?.(s)?.catch(() => {}); } catch { /* not ours to write here */ } };

  /** A cell's box on the stage (stage pixels), from its corners. */
  const screenBox = (corners) => {
    const pts = corners.map((p) => { const s = view.toScreen(p.x, p.y); return { x: s.x + (view.x0 || 0), y: s.y + (view.y0 || 0) }; });
    return { x0: Math.min(...pts.map((p) => p.x)), x1: Math.max(...pts.map((p) => p.x)), y0: Math.min(...pts.map((p) => p.y)), y1: Math.max(...pts.map((p) => p.y)) };
  };
  /** The table cell under a pointer event, or null. */
  const cellUnder = (ev) => {
    const b = stage.getBoundingClientRect();
    const p = view.toWorld(ev.clientX - b.left - (view.x0 || 0), ev.clientY - b.top - (view.y0 || 0));
    for (const e of [...doc.entities.values()].reverse()) {
      if (e.type !== 'insert' || !e.xd || !doc.visible(e) || !doc.editable(e)) continue;
      const rec = tableOf(e, doc);
      if (!rec) continue;
      const cell = cellAtPoint(doc, e, p);
      if (cell) { const a = anchorOf(rec, cell.r, cell.c); return { id: e.id, r: a.r, c: a.c }; }
    }
    return null;
  };

  host.tablesCellEdit = ({ id, r, c, text, name, end: chosen = null }) => new Promise((resolve) => {
    const e = doc.get(id), corners = e ? cellCorners(doc, e, r, c) : null;
    if (!corners || !stage) { resolve(null); return; }
    const { x0, x1, y0, y1 } = screenBox(corners);
    const sw = stage.clientWidth || 800, sh = stage.clientHeight || 600;
    const w = Math.max(140, Math.min(x1 - x0, sw - 16)), h = Math.max(30, Math.min(y1 - y0, sh - 60));
    const box = document.createElement('div');
    box.dataset.tablesCellEdit = name;
    Object.assign(box.style, { position: 'absolute', zIndex: '5', left: Math.max(4, Math.min(sw - w - 4, x0)).toFixed(0) + 'px', top: Math.max(4, Math.min(sh - h - 28, y0)).toFixed(0) + 'px', display: 'flex', flexDirection: 'column', gap: '2px' });
    const ta = document.createElement('textarea');
    ta.className = 'cc-input';
    ta.value = text;
    ta.spellcheck = false;
    ta.setAttribute('aria-label', t('tables.ui.label', { cell: name }));
    // i18n-ignore: CSS, selector, class name or search keywords: no words a person reads (words-11)
    Object.assign(ta.style, { width: w.toFixed(0) + 'px', height: h.toFixed(0) + 'px', resize: 'both', background: '#fff', color: '#111', font: '13px/1.35 ui-monospace, Menlo, Consolas, monospace', padding: '3px 5px', boxSizing: 'border-box' });
    const hint = document.createElement('div');
    hint.textContent = t('tables.ui.hint', { cell: name }) + ' ' + t('tables.ui.cells');
    // i18n-ignore: CSS, selector, class name or search keywords: no words a person reads (words-11)
    Object.assign(hint.style, { pointerEvents: 'none', font: '11px/1.3 system-ui, sans-serif', background: 'rgba(20,24,32,.88)', color: '#fff', padding: '2px 6px', borderRadius: '3px', alignSelf: 'flex-start', maxWidth: '26rem' });
    // the paste's choice, kept as a setting
    const opts = document.createElement('label');
    // i18n-ignore: CSS, selector, class name or search keywords: no words a person reads (words-11)
    Object.assign(opts.style, { font: '11px/1.3 system-ui, sans-serif', background: 'rgba(20,24,32,.88)', color: '#fff', padding: '2px 6px', borderRadius: '3px', alignSelf: 'flex-start', display: 'flex', gap: '4px', alignItems: 'center' });
    const sizes = document.createElement('input');
    sizes.type = 'checkbox';
    sizes.dataset.tablesKeepSizes = '1';
    sizes.checked = tablesKeepSizes();
    sizes.addEventListener('change', () => { tablesSetKeepSizes(sizes.checked); ta.focus(); });
    opts.title = t('tables.ui.sizes.tip');
    opts.append(sizes, document.createTextNode(t('tables.ui.sizes')));
    box.append(ta, hint, opts);
    stage.append(box);
    // the chosen block of cells: from this cell to `end`, grown to take whole merged cells
    const marks = document.createElement('div');
    marks.dataset.tablesRange = '';
    // i18n-ignore: CSS, selector, class name or search keywords: no words a person reads (words-11)
    Object.assign(marks.style, { position: 'absolute', zIndex: '4', pointerEvents: 'none', border: '2px solid #2f81f7', background: 'rgba(47,129,247,.18)', boxSizing: 'border-box', display: 'none' });
    stage.append(marks);
    let end = { r, c };
    const range = () => { const rec = tableOf(doc.get(id), doc); return rec ? wholeRange(rec, { r0: r, c0: c, r1: end.r, c1: end.c }) : { r0: r, c0: c, r1: r, c1: c }; };
    const many = () => end.r !== r || end.c !== c;
    const showRange = () => {
      const g = range(), ent = doc.get(id);
      if (!many()) { marks.style.display = 'none'; delete marks.dataset.tablesRange; marks.dataset.tablesRange = ''; return; }
      const a = screenBox(cellCorners(doc, ent, g.r0, g.c0)), b = screenBox(cellCorners(doc, ent, g.r1, g.c1));
      const left = Math.min(a.x0, b.x0), top = Math.min(a.y0, b.y0);
      Object.assign(marks.style, { display: 'block', left: left + 'px', top: top + 'px', width: (Math.max(a.x1, b.x1) - left) + 'px', height: (Math.max(a.y1, b.y1) - top) + 'px' });
      marks.dataset.tablesRange = cellName(g.r0, g.c0) + ':' + cellName(g.r1, g.c1);
      // the text box steps aside below the block, so every chosen cell can be seen
      box.style.top = Math.max(4, Math.min(sh - h - 44, Math.max(a.y1, b.y1) + 4)).toFixed(0) + 'px';
    };
    /** The cell is in focus (its text untouched and all selected): the keys and the clipboard act on cells. */
    const onCells = () => ta.value === text && (ta.value === '' || (ta.selectionStart === 0 && ta.selectionEnd === ta.value.length));
    let done = false;
    const finish = (value) => {
      if (done) return;
      done = true; cancel = null;
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('dblclick', dbl, true);
      box.remove();
      marks.remove();
      focus();
      resolve(value);
    };
    cancel = () => finish(null);
    // a press on a table's cell stays in the editor: a drag chooses a block of this table, a click moves to that cell
    function down(ev) {
      const inBox = ev.target === ta;
      // the box can cover its neighbors: a press in it is on this cell (a click types; a drag out of the cell chooses a block)
      if (ev.button !== 0 || (inBox ? !onCells() : ev.target.tagName !== 'CANVAS' || !stage.contains(ev.target))) return;
      const hit = inBox ? { id, r, c } : cellUnder(ev);
      if (!hit) return;   // outside every table: the drawing takes the press, and the box keeps its text as it loses the focus
      ev.preventDefault(); ev.stopImmediatePropagation();
      let dragged = false;
      const same = hit.id === id;
      const from = same && ev.shiftKey;
      if (from) { end = { r: hit.r, c: hit.c }; showRange(); dragged = true; }
      const move = (m) => {
        const over = cellUnder(m);
        if (!over || over.id !== id || !same || (inBox && Math.hypot(m.clientX - ev.clientX, m.clientY - ev.clientY) < 8)) return;
        // a drag that starts on another cell of this table moves there first
        if (!from && (hit.r !== r || hit.c !== c)) return;
        if (over.r !== end.r || over.c !== end.c) { dragged = true; end = { r: over.r, c: over.c }; showRange(); }
        m.stopImmediatePropagation();
      };
      const up = (u) => {
        window.removeEventListener('pointermove', move, true);
        window.removeEventListener('pointerup', up, true);
        u.preventDefault(); u.stopImmediatePropagation();
        const to = inBox ? null : cellUnder(u);
        if (!from && same && to && (hit.r !== r || hit.c !== c) && to.id === id && (to.r !== hit.r || to.c !== hit.c)) { finish({ text: ta.value, goto: { ...hit, end: { r: to.r, c: to.c } } }); return; }
        if (!dragged && (!same || hit.r !== r || hit.c !== c)) finish({ text: ta.value, goto: hit });
        else {
          ta.focus();
          if (dragged && ta.value === text) ta.select();
          else if (inBox) ta.setSelectionRange(ta.value.length, ta.value.length);   // a plain click in the box starts typing
        }
      };
      window.addEventListener('pointermove', move, true);
      window.addEventListener('pointerup', up, true);
    }
    window.addEventListener('pointerdown', down, true);
    // a second click on a cell is part of choosing it here, not a new TABLEDIT
    function dbl(ev) { if (ev.target.tagName === 'CANVAS' && stage.contains(ev.target) && cellUnder(ev)) ev.stopImmediatePropagation(); }
    window.addEventListener('dblclick', dbl, true);
    const ARROWS = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    const step = ([dr, dc]) => {
      const rec = tableOf(doc.get(id), doc);
      if (!rec) return;
      let g = range(), er = end.r, ec = end.c;
      do { er += dr; ec += dc; if (er < 0 || ec < 0 || er >= rec.rows.length || ec >= rec.cols.length) return; end = { r: er, c: ec }; } while (JSON.stringify(range()) === JSON.stringify(g));
      showRange();
    };
    const copy = (ev) => {
      if (!onCells()) return false;
      const got = tablesCopy(doc, id, range());
      if (!got || !ev.clipboardData) return false;
      ev.preventDefault();
      ev.clipboardData.setData('text/plain', got.text);
      hint.textContent = t('tables.copy.done', { range: cellName(got.range.r0, got.range.c0) + ':' + cellName(got.range.r1, got.range.c1) });
      return got;
    };
    ta.addEventListener('copy', (ev) => { copy(ev); });
    ta.addEventListener('cut', (ev) => { const got = copy(ev); if (got) finish({ cut: got.range }); });
    ta.addEventListener('paste', (ev) => {
      if (!onCells()) return;
      const s = ev.clipboardData?.getData('text/plain') || '';
      // CadCraft's own cells, or cells from a spreadsheet; any other text goes into the box as usual
      const block = tablesCellClip(s) || (s.includes('\t') ? blockFromRows(parseDelimited(s).rows) : null);
      if (!block) return;
      ev.preventDefault();
      const g = range();
      finish({ paste: { r: g.r0, c: g.c0, block } });
    });
    ta.addEventListener('keydown', (ev) => {
      ev.stopPropagation();
      if (ev.shiftKey && !ev.ctrlKey && !ev.metaKey && !ev.altKey && ARROWS[ev.key] && onCells()) { ev.preventDefault(); step(ARROWS[ev.key]); return; }
      if (ev.key === 'Escape') { ev.preventDefault(); finish(null); }
      else if (ev.key === 'Enter' && (ev.altKey || ev.shiftKey)) {
        ev.preventDefault();
        const a = ta.selectionStart, b = ta.selectionEnd;
        ta.value = ta.value.slice(0, a) + '\n' + ta.value.slice(b);
        ta.selectionStart = ta.selectionEnd = a + 1;
      } else if (ev.key === 'Enter') { ev.preventDefault(); finish(ta.value); }
      else if (ev.key === 'Tab') { ev.preventDefault(); finish({ text: ta.value, move: ev.shiftKey ? 'left' : 'right' }); }
    });
    for (const k of ['keyup', 'keypress', 'pointerdown', 'mousedown', 'wheel', 'dblclick', 'paste', 'copy', 'cut']) ta.addEventListener(k, (ev) => ev.stopPropagation());
    ta.addEventListener('blur', () => setTimeout(() => { if (!done && document.activeElement !== ta) finish(ta.value); }, 0));
    setTimeout(() => { ta.focus(); ta.select(); if (chosen) { end = chosen; showRange(); } }, 0);
  });
}
