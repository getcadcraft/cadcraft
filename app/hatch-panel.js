/* SPDX-License-Identifier: Apache-2.0 */
/**
 * hatch-panel.js — the Hatch panel: what HATCH asks for, picked with the mouse (AutoCAD's Hatch Creation tab, kept small).
 *
 * HATCH opens it (not -HATCH) and closes it when it ends; the command line keeps working beside it. It does not hold the drawing:
 * a person still clicks inside areas, and the panel only changes the settings HATCH draws with (engine.hatch) or types the
 * command's own option letters for it (S select objects, U undo an area, G gradient, F a .pat file, O origin, Enter to finish).
 *
 *   installHatchPanel({ root, doc, host, el, t, has, colorLabel, pickColor? })  sets host.hatchPanel({ engine, refresh, count }) → { update, mode, close }
 *
 * Patterns: libraryEntries (hatch-lib.js): the built-in ones, brick and timber at real size, a .pat file's, "My patterns" and the
 * drawing's own. Recent patterns are kept in this browser (localStorage "cadcraft.hatch.recent"); so is where the panel was dragged.
 */
import { libraryEntries } from './hatch-lib.js';
import { drawPatternTile, gradualScale } from './hatch-bar.js';   // the tiles' pictures; the scale's arrows step gradually (… 0.9, 1, 2 …)
import { realName } from './hatch-real.js';
import { mmPerUnit } from './fill-edit.js';
import { loadGrads } from './fills-store.js';   // MW.1150: Your gradients
import { gradientColors, stopsOf } from './hatch-gradient.js';

const RECENT_KEY = 'cadcraft.hatch.recent', POS_KEY = 'cadcraft.hatch.panel', MAX_RECENT = 8;
const GROUPS = {
  ansi: (e) => /^ANSI/.test(e.name),
  lines: (e) => ['LINE', 'NET', 'NET3', 'DASH', 'SQUARE', 'DOTS'].includes(e.name),
  paving: (e) => e.kind === 'real' || ['BRICK', 'RUNBOND12', 'RUNBOND13', 'STACKBOND', 'BASKETWEAVE', 'HERRINGBONE', 'ASHLAR', 'FLAGSTONE', 'SETTS', 'HEXAGON'].includes(e.name),
  landscape: (e) => ['EARTH', 'GRASS', 'GRAVEL', 'PLANTING', 'MULCH', 'BARK'].includes(e.name),
  other: (e) => ['file', 'mine', 'drawing'].includes(e.kind) || !!e.grad,
};
const ISLANDS = ['normal', 'outer', 'ignore'];
const SWATCH = [1, 2, 3, 4, 5, 6, 7, 8, 9];   // the first ACI colours; "More…" opens the colour dialog

export function installHatchPanel({ root, doc, host, el, t, has, colorLabel, pickColor = null }) {
  const icon = (n) => el('i', { className: 'bi bi-' + n, 'aria-hidden': 'true' });   // i18n-ignore (icon class)
  const loadRecent = () => { try { const a = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]'); return Array.isArray(a) ? a.filter((x) => typeof x === 'string').slice(0, MAX_RECENT) : []; } catch { return []; } };
  const saveRecent = (a) => { try { localStorage.setItem(RECENT_KEY, JSON.stringify(a.slice(0, MAX_RECENT))); } catch { /* storage off */ } };
  /** The browser's colour picker: '#rrggbb', or null when closed without a choice. */
  const nativeColor = (start) => new Promise((done) => {
    const inp = el('input', { type: 'color', value: start, style: 'position:fixed;left:-99px;top:0;opacity:0' });
    let settled = false;
    const end = (v) => { if (settled) return; settled = true; inp.remove(); done(v); };
    inp.addEventListener('change', () => end(inp.value));
    inp.addEventListener('cancel', () => end(null));
    root.append(inp);
    inp.click();
  });
  const words = (name) => { const k = 'hatch.pat.' + name.toLowerCase(); return has && has(k) ? t(k) : ''; };

  host.hatchPanel = ({ engine, refresh, count }) => {
    const E = engine;
    E.hatch ??= { pattern: 'ANSI31', scale: 1, angle: 0 };
    E.hatchLib ??= new Map();
    const S = E.hatch, mm = mmPerUnit(doc);
    let group = 'all', query = '', mode = 'pick', entries = [], shown = '';

    // ---- typing the command's option letters (built-in English, as a toolbar macro does) ----
    const waiting = (kind) => !!E.waiting && (!kind || E.waiting.kind === kind);
    const feed = (s) => { if (E.waiting) E.text(s, { script: true }); };
    const atPick = (fn) => () => { if (mode === 'select') { feed(''); setTimeout(() => { if (waiting('point')) fn(); }, 0); } else if (waiting('point')) fn(); };

    // ---- the parts ----
    const pickBtn = el('button', { type: 'button', className: 'btn-line btn-xs-cc', dataset: { hpMode: 'pick' } }, icon('plus-square-dotted'), ' ' + t('hatchpanel.pick'));
    const selBtn = el('button', { type: 'button', className: 'btn-line btn-xs-cc', dataset: { hpMode: 'select' } }, icon('bounding-box-circles'), ' ' + t('hatchpanel.select'));
    pickBtn.title = t('hatchpanel.pick.title'); selBtn.title = t('hatchpanel.select.title');
    pickBtn.addEventListener('click', () => { if (mode === 'select') feed(''); });
    selBtn.addEventListener('click', () => { if (mode !== 'select' && waiting('point')) feed('S'); });
    const undoBtn = el('button', { type: 'button', className: 'btn-line btn-xs-cc', dataset: { hpAct: 'undo' }, title: t('hatchpanel.undo.title') }, icon('arrow-counterclockwise'), ' ' + t('hatchpanel.undo'));
    undoBtn.addEventListener('click', atPick(() => { if (count() > 0) feed('U'); }));

    const recentBox = el('div', { className: 'cc-hp-recent', dataset: { hpRecent: '' } });
    const search = el('input', { type: 'search', className: 'cc-input', placeholder: t('hatchpanel.search'), 'aria-label': t('hatchpanel.search'), dataset: { hpSearch: '' } });
    search.addEventListener('input', () => { query = search.value.trim().toLowerCase(); renderGrid(); });
    const chips = el('div', { className: 'cc-hp-chips', role: 'tablist' }, ...['all', ...Object.keys(GROUPS)].map((g) => {
      const b = el('button', { type: 'button', className: 'cc-hp-chip btn-line btn-xs-cc', role: 'tab', dataset: { hpGroup: g } }, t('hatchpanel.group.' + g));
      b.addEventListener('click', () => { group = g; renderGrid(); });
      return b;
    }));
    const fileBtn = el('button', { type: 'button', className: 'cc-hp-chip btn-line btn-xs-cc', dataset: { hpAct: 'file' }, title: t('hatchpanel.file.title') }, icon('folder2-open'), ' ' + t('hatchpanel.file'));
    fileBtn.addEventListener('click', atPick(() => feed('F')));
    chips.append(fileBtn);
    const grid = el('div', { className: 'cc-hp-grid', role: 'listbox', 'aria-label': t('hatchpanel.patterns'), dataset: { hpGrid: '' } });

    const scaleIn = el('input', { type: 'number', className: 'cc-input', min: '0', step: 'any', dataset: { hpScale: '' }, 'aria-label': t('hatchpanel.scale') });
    const angleIn = el('input', { type: 'number', className: 'cc-input', step: 'any', dataset: { hpAngle: '' }, 'aria-label': t('hatchpanel.angle') });
    const colorSel = el('select', { className: 'cc-input', dataset: { hpColor: '' }, 'aria-label': t('hatchpanel.color') });
    const trIn = el('input', { type: 'number', className: 'cc-input', min: '0', max: '90', step: '1', placeholder: t('hatchpanel.current'), dataset: { hpTr: '' }, 'aria-label': t('hatchpanel.tr') });
    const islandSel = el('select', { className: 'cc-input', dataset: { hpIsland: '' }, 'aria-label': t('hatchpanel.island') }, ...ISLANDS.map((k) => el('option', { value: k }, t('hatchpanel.island.' + k))));
    const originBtn = el('button', { type: 'button', className: 'btn-line btn-xs-cc', dataset: { hpAct: 'origin' }, title: t('hatchpanel.origin.title') }, icon('crosshair'), ' ' + t('hatchpanel.origin.set'));
    originBtn.addEventListener('click', atPick(() => feed('O')));
    const assocIn = el('input', { type: 'checkbox', dataset: { hpAssoc: '' } });
    const sepIn = el('input', { type: 'checkbox', dataset: { hpSeparate: '' } });
    const status = el('span', { className: 'cc-hp-status', role: 'status', 'aria-live': 'polite', dataset: { hpStatus: '' } });

    const changed = () => { refresh(); showProps(); };
    gradualScale(scaleIn, { get: () => (S.scale > 0 ? S.scale : 1), set: (v) => { S.scale = v; changed(); } });   // each step drawn at once
    angleIn.addEventListener('change', () => { const v = +angleIn.value; if (Number.isFinite(v)) S.angle = ((v % 360) + 360) % 360 * Math.PI / 180; changed(); });
    trIn.addEventListener('change', () => { const s = trIn.value.trim(); if (!s) delete S.tr; else { const v = Math.round(+s); if (Number.isFinite(v)) S.tr = Math.max(0, Math.min(90, v)); } changed(); });
    islandSel.addEventListener('change', () => { S.island = islandSel.value; changed(); });
    assocIn.addEventListener('change', () => { S.assoc = assocIn.checked; changed(); });
    sepIn.addEventListener('change', () => { S.separate = sepIn.checked; changed(); });
    colorSel.addEventListener('change', async () => {
      const v = colorSel.value;
      if (v === 'more') {
        if (pickColor) { const got = await pickColor({ root, colorLabel, value: S.color === undefined ? null : S.color, layerColor: null }); if (got !== undefined) S.color = got; }
        else { const got = await nativeColor(typeof S.color === 'string' ? S.color : '#ff0000'); if (got) S.color = got; }   // no Select Color dialog in this build: the browser's own
      } else if (v === 'current') delete S.color;
      else if (v === 'bylayer') S.color = null;
      else if (v === 'byblock') S.color = 0;
      else if (v.startsWith('#')) S.color = v;
      else S.color = +v;
      changed();
    });

    const head = el('div', { className: 'cc-plot-head cc-hp-head' }, el('h2', { className: 'cc-h' }, icon('grid-3x3'), ' ' + t('hatchpanel.title')),
      el('button', { type: 'button', 'aria-label': t('hatchpanel.hide'), title: t('hatchpanel.hide'), dataset: { hpAct: 'hide' } }, icon('x-lg')));
    const row = (label, ...kids) => el('div', { className: 'cc-hp-row' }, el('span', { className: 'cc-hp-label' }, label), ...kids);
    const field = (label, input) => [el('label', {}, label), input];
    const body = el('div', { className: 'cc-hp-body' },
      row(t('hatchpanel.boundary'), el('span', { className: 'cc-hp-seg' }, pickBtn, selBtn), undoBtn),
      row(t('hatchpanel.recent'), recentBox),
      search, chips, grid,
      el('div', { className: 'cc-hp-props' },
        ...field(t('hatchpanel.scale'), scaleIn), ...field(t('hatchpanel.angle'), angleIn),
        ...field(t('hatchpanel.color'), colorSel), ...field(t('hatchpanel.tr'), trIn),
        ...field(t('hatchpanel.island'), islandSel), ...field(t('hatchpanel.origin'), originBtn)),
      el('div', { className: 'cc-hp-row' }, el('label', {}, assocIn, ' ' + t('hatchpanel.assoc')), el('label', {}, sepIn, ' ' + t('hatchpanel.separate'))));
    const cancelBtn = el('button', { type: 'button', className: 'btn-line btn-xs-cc', dataset: { hpAct: 'cancel' } }, t('hatchpanel.cancel'));
    const doneBtn = el('button', { type: 'button', className: 'btn-plot btn-xs-cc', dataset: { hpAct: 'done' } }, t('hatchpanel.done'));
    cancelBtn.addEventListener('click', () => E.escape());
    doneBtn.addEventListener('click', () => { if (mode === 'select') { feed(''); setTimeout(() => feed(''), 0); } else feed(''); });
    const foot = el('div', { className: 'cc-plot-foot' }, status, cancelBtn, doneBtn);
    const pan = el('div', { className: 'cc-dialog cc-hp', role: 'dialog', 'aria-label': t('hatchpanel.title'), dataset: { hatchPanel: '' } }, head, body, foot);
    head.querySelector('[data-hp-act="hide"]').addEventListener('click', () => { pan.hidden = true; });

    // ---- where it sits: under the Hatch button, or where it was dragged ----
    const place = () => {
      let pos = null;
      try { pos = JSON.parse(localStorage.getItem(POS_KEY) || 'null'); } catch { pos = null; }
      const vw = window.innerWidth, vh = window.innerHeight;
      if (!pos) { const b = root.querySelector('[data-split="draw.hatch+draw.hatchsel"], [data-cmd="HATCH"]'); const r = b && b.getClientRects().length ? b.getBoundingClientRect() : { left: 80, bottom: 120 }; pos = { x: r.left - 24, y: r.bottom + 6 }; }
      pan.style.left = Math.max(4, Math.min(pos.x, vw - pan.offsetWidth - 4)) + 'px';
      pan.style.top = Math.max(4, Math.min(pos.y, vh - 80)) + 'px';
    };
    head.addEventListener('pointerdown', (ev) => {
      if (ev.target.closest('button')) return;
      const r = pan.getBoundingClientRect(), dx = ev.clientX - r.left, dy = ev.clientY - r.top;
      head.setPointerCapture(ev.pointerId);
      const move = (m) => { pan.style.left = Math.max(0, m.clientX - dx) + 'px'; pan.style.top = Math.max(0, m.clientY - dy) + 'px'; };
      const up = () => { head.removeEventListener('pointermove', move); head.removeEventListener('pointerup', up); try { localStorage.setItem(POS_KEY, JSON.stringify({ x: parseFloat(pan.style.left), y: parseFloat(pan.style.top) })); } catch { /* storage off */ } };
      head.addEventListener('pointermove', move); head.addEventListener('pointerup', up);
    });

    // ---- the patterns ----
    // MW.1150: Your gradients (kept ones and this visit's) follow the Gradient tile; each carries its own colors, angle, centered state and stops
    const yourGrads = () => [...new Map([...loadGrads(), ...(E.hatchGrads || [])])].map(([name, grad]) => ({ name, kind: 'gradient', grad }));
    const sameGrad = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const all = () => [...entries.filter((e) => e.kind === 'solid'), { name: 'GRADIENT', kind: 'gradient' }, ...yourGrads(), ...entries.filter((e) => e.kind !== 'solid')];
    const current = () => (S.pattern === 'GRADIENT' ? 'GRADIENT' : S.pattern || 'ANSI31');
    const labelOf = (e) => (e.kind === 'solid' ? t('hatchpanel.solid') : e.kind === 'gradient' && !e.grad ? t('hatchpanel.gradient') : e.name);
    function choose(e) {
      if (e.grad) { S.grad = e.grad; S.pattern = 'GRADIENT'; S.real = null; renderGrid(); renderRecent(); changed(); return; }
      if (e.kind === 'gradient') { atPick(() => feed('G'))(); return; }
      if (e.kind === 'solid') { S.pattern = 'SOLID'; S.real = null; }
      else if (e.kind === 'builtin') { S.pattern = e.name; S.real = null; }
      else if (e.kind === 'real' || e.real) { S.real = e.real; S.pattern = realName(e.real); S.scale = 1; }
      else { E.hatchLib.set(e.name, { description: e.description || '', lines: e.lines }); S.pattern = e.name; S.real = null; }
      renderGrid(); renderRecent(); changed();
    }
    const tile = (e, small = false) => {
      const c = el('canvas', { width: small ? 32 : 48, height: small ? 32 : 48, className: 'cc-hp-prev', 'aria-hidden': 'true' });
      drawPatternTile(c, e, mm);
      if (e.grad) { const g2 = c.getContext('2d'), n = c.width, cols = e.grad.s ? stopsOf(e.grad).map((x) => [x.at, x.color]) : [[0, gradientColors(e.grad)[0]], [1, gradientColors(e.grad)[1]]]; const gr = g2.createLinearGradient(0, 0, n, 0); for (const [at, col] of cols) gr.addColorStop(Math.max(0, Math.min(1, at)), col); g2.fillStyle = gr; g2.fillRect(0, 0, n, n); }
      const on = e.grad ? S.pattern === 'GRADIENT' && sameGrad(S.grad, e.grad) : e.name === current();
      const b = el('button', { type: 'button', role: 'option', 'aria-selected': String(on), className: 'cc-hp-tile' + (small ? ' is-small' : '') + (on ? ' is-on' : ''), title: e.name + (words(e.name) ? ' — ' + words(e.name) : e.description ? ' — ' + e.description : ''), dataset: { hpName: e.name } },
        c, el('span', { className: 'cc-hp-name' }, labelOf(e)));
      b.addEventListener('click', () => choose(e));
      return b;
    };
    function renderGrid() {
      entries = libraryEntries({ fileLib: E.hatchLib, mine: new Map(), doc, mmPerUnit: mm });
      for (const e of entries) if (e.kind === 'file' && E.hatchLib.get(e.name)?.real) e.real = E.hatchLib.get(e.name).real;   // MW.1150: a brought-in real-size pattern keeps its kind
      for (const b of chips.querySelectorAll('[data-hp-group]')) { const on = b.dataset.hpGroup === group; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', String(on)); b.setAttribute('aria-pressed', String(on)); }
      const list = all().filter((e) => (group === 'all' || (GROUPS[group] && GROUPS[group](e)))
        && (!query || e.name.toLowerCase().includes(query) || words(e.name).toLowerCase().includes(query) || labelOf(e).toLowerCase().includes(query) || String(e.description || '').toLowerCase().includes(query)));
      grid.replaceChildren(...(list.length ? list.map((e) => tile(e)) : [el('p', { className: 'cc-note' }, t('hatchpanel.none'))]));
    }
    function renderRecent() {
      const names = loadRecent(), known = all();
      const list = names.map((n) => known.find((e) => e.name === n)).filter(Boolean);
      recentBox.replaceChildren(...(list.length ? list.map((e) => tile(e, true)) : [el('span', { className: 'cc-hp-muted' }, t('hatchpanel.recent.none'))]));
    }
    function showProps() {
      scaleIn.value = String(+(S.scale || 1).toFixed(6)); scaleIn.disabled = !!S.real || S.pattern === 'SOLID' || S.pattern === 'GRADIENT';
      angleIn.value = String(+((S.angle || 0) * 180 / Math.PI).toFixed(4)); angleIn.disabled = S.pattern === 'SOLID';
      trIn.value = S.tr === undefined ? '' : String(S.tr);
      islandSel.value = S.island || 'normal';
      assocIn.checked = S.assoc !== false; sepIn.checked = !!S.separate;
      const opts = [['current', t('hatchpanel.current')], ['bylayer', t('props.color.bylayer')], ['byblock', t('props.color.byblock')], ...SWATCH.map((i) => [String(i), colorLabel(i)])];
      const val = S.color === undefined ? 'current' : S.color === null ? 'bylayer' : S.color === 0 ? 'byblock' : String(S.color);
      if (!opts.some(([k]) => k === val)) opts.push([val, typeof S.color === 'number' ? colorLabel(S.color) : String(S.color)]);
      opts.push(['more', t('hatchpanel.color.more')]);
      colorSel.replaceChildren(...opts.map(([k, l]) => el('option', { value: k }, l)));
      colorSel.value = val;
    }
    function update() {
      const n = count();
      status.textContent = n ? t('hatchpanel.status.n', { n }) : t('hatchpanel.status.none');
      undoBtn.disabled = !n;
      pickBtn.classList.toggle('is-on', mode !== 'select'); selBtn.classList.toggle('is-on', mode === 'select');
      pickBtn.setAttribute('aria-pressed', String(mode !== 'select')); selBtn.setAttribute('aria-pressed', String(mode === 'select'));
      const now = current() + '|' + S.scale + '|' + S.angle + '|' + S.real?.kind;
      if (now !== shown) { shown = now; renderGrid(); showProps(); }   // a setting typed on the command line (P, SC, A, G, F)
    }

    root.append(pan);
    renderGrid(); renderRecent(); showProps(); update();
    place();
    return {
      update,
      mode(m) { mode = m; update(); },
      /** The command ended; `kept`: it made a hatch (its pattern joins Recent). */
      close(kept = false) {
        if (kept) { const name = current(); saveRecent([name, ...loadRecent().filter((x) => x !== name)]); }
        pan.remove();
      },
      el: pan,
    };
  };
}
