/* SPDX-License-Identifier: Apache-2.0 */
/**
 * hatch-bar.js — the hatch bar: select a hatch and a small bar over the drawing changes its look (AutoCAD's Hatch Editor tab, kept small).
 *
 *   mountHatchBar({ root, stage, doc, host, engine, el, t, colorLabel, pickColor?, openProps? }) → { sync }
 *        Shown while the selection is only hatches that can be changed and no command runs; hidden otherwise, or after its ✕ until
 *        the selection changes. The pattern (a click opens the patterns), scale, angle, colour and transparency; each change is drawn
 *        at once and is one undo step (the scale's arrows held in a row make one step). "More…" opens Properties for the rest.
 *   drawPatternTile(canvas, entry, mm)   a pattern's small picture (also the Hatch panel's tiles)
 *   gradualScale(input, { get, set })    a number input whose arrows (keys, wheel, spinner) step the scale with scaleStep (hatch-restyle.js)
 */
import { libraryEntries, entryLines, previewPrims } from './hatch-lib.js';
import { mmPerUnit } from './fill-edit.js';
import { lookOf, restyle, scaleStep } from './hatch-restyle.js';

const INK = '#17202b';   // the tiles are white in every theme, so the lines are dark
const SWATCH = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const RUN_MS = 1500;   // scale arrows clicked within this of each other: one undo step

export function drawPatternTile(canvas, e, mm) {
  const size = canvas.width, g = canvas.getContext('2d');
  if (!g) return;
  g.clearRect(0, 0, size, size);
  g.fillStyle = '#fff'; g.fillRect(0, 0, size, size);
  if (e.kind === 'gradient') { const gr = g.createLinearGradient(0, 0, size, 0); gr.addColorStop(0, '#2f6fd6'); gr.addColorStop(1, '#f2f6ff'); g.fillStyle = gr; g.fillRect(0, 0, size, size); return; }
  g.strokeStyle = INK; g.fillStyle = INK; g.lineWidth = 1;
  if (e.kind === 'solid') { g.fillRect(0, 0, size, size); return; }
  const lines = e.lines ? entryLines(e, mm) : null;
  if (!lines) return;
  const p = previewPrims(lines, size);
  g.beginPath();
  for (const s of p.prims) if (s.k === 'L') { g.moveTo(s.x1, size - s.y1); g.lineTo(s.x2, size - s.y2); }
  g.stroke();
}

/**
 * The arrows of a scale box step gradually (… 0.9, 1, 2 …), never to 0. Typing is left alone. set(v, { step }) is called for each
 * arrow step (step: true) and when a typed value is done (change); get() → the scale now.
 */
export function gradualScale(input, { get, set }) {
  const stepBy = (dir) => { const v = scaleStep(get(), dir); input.value = String(v); set(v, { step: true }); };
  input.addEventListener('keydown', (ev) => { if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') { ev.preventDefault(); stepBy(ev.key === 'ArrowUp' ? 1 : -1); } });
  input.addEventListener('wheel', (ev) => { if (document.activeElement !== input || !ev.deltaY) return; ev.preventDefault(); stepBy(ev.deltaY < 0 ? 1 : -1); }, { passive: false });
  // the spinner: the browser moves the value by 1 with no inputType; take only its direction
  input.addEventListener('input', (ev) => {
    if (ev.inputType) return;
    const was = get(), now = +input.value;
    if (!Number.isFinite(now) || now === was) return;
    stepBy(now > was ? 1 : -1);
  });
  input.addEventListener('change', () => { const v = +input.value; if (v > 0 && v !== get()) set(v, { step: false }); else input.value = String(get()); });
}

export function mountHatchBar({ root, stage, doc, host, engine, el, t, colorLabel, pickColor = null, openProps = null }) {
  const icon = (n) => el('i', { className: 'bi bi-' + n, 'aria-hidden': 'true' });   // i18n-ignore (icon class)
  const mm = () => mmPerUnit(doc);
  let closedFor = null, shownKey = '', runMark = null, runAt = 0, query = '';

  const hatches = () => {
    const ids = [...host.selection];
    if (!ids.length || ids.length > 5000) return [];
    const ents = ids.map((id) => doc.get(id));
    return ents.every((e) => e && e.type === 'hatch' && doc.editable(e)) ? ents : [];
  };

  // ---- the parts ----
  const tileCanvas = el('canvas', { width: 22, height: 22, className: 'cc-hbar-tile', 'aria-hidden': 'true' });
  const patName = el('span', { className: 'cc-hbar-name' });
  const patBtn = el('button', { type: 'button', className: 'cc-hbar-pat', 'aria-haspopup': 'listbox', 'aria-expanded': 'false', dataset: { hbarPattern: '' } }, tileCanvas, patName, icon('chevron-down'));
  const scaleIn = el('input', { type: 'number', className: 'cc-input', min: '0', step: 'any', dataset: { hbarScale: '' }, 'aria-label': t('hatchpanel.scale') });
  const angleIn = el('input', { type: 'number', className: 'cc-input', step: 'any', dataset: { hbarAngle: '' }, 'aria-label': t('hatchpanel.angle') });
  const colorSel = el('select', { className: 'cc-input', dataset: { hbarColor: '' }, 'aria-label': t('hatchpanel.color') });
  const trIn = el('input', { type: 'number', className: 'cc-input', min: '0', max: '90', step: '1', placeholder: '0', dataset: { hbarTr: '' }, 'aria-label': t('hatchpanel.tr') });
  const moreBtn = el('button', { type: 'button', className: 'cc-hbar-more', title: t('hbar.more.title'), dataset: { hbarMore: '' } }, t('hbar.more'));
  const closeBtn = el('button', { type: 'button', className: 'cc-hbar-x', title: t('hbar.close'), 'aria-label': t('hbar.close'), dataset: { hbarClose: '' } }, icon('x-lg'));
  const field = (label, input) => el('label', { className: 'cc-hbar-f' }, el('span', {}, label), input);
  const search = el('input', { type: 'search', className: 'cc-input', placeholder: t('hatchpanel.search'), 'aria-label': t('hatchpanel.search'), dataset: { hbarSearch: '' } });
  const grid = el('div', { className: 'cc-hbar-grid', role: 'listbox', 'aria-label': t('hatchpanel.patterns') });
  const gallery = el('div', { className: 'cc-hbar-gal', hidden: true, dataset: { hbarGallery: '' } }, search, grid);
  const bar = el('div', { className: 'cc-hbar', hidden: true, role: 'toolbar', 'aria-label': t('hbar.aria'), dataset: { hatchBar: '' } },
    patBtn, field(t('hatchpanel.scale'), scaleIn), field(t('hatchpanel.angle'), angleIn), field(t('hatchpanel.color'), colorSel), field(t('hbar.tr'), trIn),
    moreBtn, closeBtn, gallery);
  stage.append(bar);

  // ---- changing the hatches: every selected one takes what changed, the rest of its look stays its own ----
  function apply(change, { run = false } = {}) {
    const ents = hatches();
    if (!ents.length) return;
    const now = performance.now();
    const keep = run && runMark !== null && now - runAt < RUN_MS && doc.mark() === runMark + 1;
    const mark = keep ? runMark : doc.mark();
    doc.change(t('hbar.undo'), () => { for (const e of ents) { const cur = doc.get(e.id); if (cur) doc.update(cur.id, restyle(cur, change, engine.hatchLib)); } });
    if (keep) doc.squash(mark, t('hbar.undo'));
    runMark = run ? mark : null; runAt = now;
    shownKey = '';
    show();
  }

  gradualScale(scaleIn, { get: () => lookOf(hatches()[0] || {}).scale, set: (v, o) => apply({ scale: v }, { run: o.step }) });
  angleIn.addEventListener('change', () => { const v = +angleIn.value; if (Number.isFinite(v)) apply({ angle: ((v % 360) + 360) % 360 * Math.PI / 180 }); });
  trIn.addEventListener('change', () => { const v = Math.round(+trIn.value); if (Number.isFinite(v)) apply({ tr: Math.max(0, Math.min(90, v)) }); });
  colorSel.addEventListener('change', async () => {
    const v = colorSel.value, h = hatches()[0];
    if (!h) return;
    if (v === 'more') {
      let got, book = null;
      if (pickColor) got = await pickColor({ root, colorLabel, value: h.color ?? null, layerColor: null, onBook: (b) => { book = b; } });
      if (got !== undefined) apply({ color: got, ...(book ? { bookColor: book } : {}) }); else { shownKey = ''; show(); }   // null: By layer; FX.860: a color book's color keeps its name
      return;
    }
    apply({ color: v === 'bylayer' ? null : v === 'byblock' ? 0 : v.startsWith('#') ? v : +v });
  });
  moreBtn.addEventListener('click', () => { closeGallery(); openProps?.(); });
  closeBtn.addEventListener('click', () => { closedFor = selKey(); closeGallery(); bar.hidden = true; });

  // ---- the patterns ----
  const entries = () => libraryEntries({ fileLib: engine.hatchLib || new Map(), mine: new Map(), doc, mmPerUnit: mm() })
    .filter((e) => e.kind !== 'real' && !e.real && (e.kind === 'solid' || e.lines));   // real-size brick and timber, and gradients, are the Hatch panel's
  const sameName = (a, b) => String(a || '').toUpperCase() === String(b || '').toUpperCase();
  function renderGrid() {
    const cur = lookOf(hatches()[0] || {}).pattern;
    const q = query.trim().toLowerCase();
    const list = entries().filter((e) => !q || e.name.toLowerCase().includes(q) || String(e.description || '').toLowerCase().includes(q));
    grid.replaceChildren(...list.map((e) => {
      const c = el('canvas', { width: 32, height: 32, className: 'cc-hp-prev', 'aria-hidden': 'true' });
      drawPatternTile(c, e, mm());
      const on = e.kind === 'solid' ? cur === 'SOLID' : sameName(e.name, cur);
      const b = el('button', { type: 'button', role: 'option', 'aria-selected': String(on), className: 'cc-hp-tile is-small' + (on ? ' is-on' : ''), title: e.name },
        c, el('span', { className: 'cc-hp-name' }, e.kind === 'solid' ? t('hatchpanel.solid') : e.name));
      b.addEventListener('click', () => {
        if (e.kind !== 'solid' && e.kind !== 'builtin' && e.lines) { engine.hatchLib ??= new Map(); engine.hatchLib.set(e.name, { description: e.description || '', lines: e.lines }); }
        closeGallery();
        apply({ pattern: e.kind === 'solid' ? 'SOLID' : e.name });
      });
      return b;
    }));
  }
  const closeGallery = () => { gallery.hidden = true; patBtn.setAttribute('aria-expanded', 'false'); };
  patBtn.addEventListener('click', () => {
    if (!gallery.hidden) { closeGallery(); return; }
    gallery.hidden = false; patBtn.setAttribute('aria-expanded', 'true');
    renderGrid();
    (grid.querySelector('[aria-selected="true"]') || grid.firstElementChild)?.scrollIntoView?.({ block: 'nearest' });
    search.focus({ preventScroll: true });
  });
  search.addEventListener('input', () => { query = search.value; renderGrid(); });
  bar.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && !gallery.hidden) { ev.stopPropagation(); closeGallery(); patBtn.focus(); } });
  root.ownerDocument.addEventListener('pointerdown', (ev) => { if (!gallery.hidden && !bar.contains(ev.target)) closeGallery(); }, true);

  // ---- showing it ----
  const selKey = () => [...host.selection].join(',');
  function show() {
    const ents = hatches();
    const on = ents.length > 0 && !engine.busy && closedFor !== selKey();
    if (!on) { if (!bar.hidden) { bar.hidden = true; closeGallery(); } shownKey = ''; return; }
    if (closedFor !== null && closedFor !== selKey()) closedFor = null;
    const h = ents[0], L = lookOf(h);
    const key = selKey() + '|' + JSON.stringify(L) + '|' + (h.patlines ? 1 : 0);
    bar.hidden = false;
    if (key === shownKey) return;
    shownKey = key;
    const ent = L.pattern === 'SOLID' ? { kind: 'solid', name: 'SOLID' } : L.pattern === 'GRADIENT' ? { kind: 'gradient', name: 'GRADIENT' } : entries().find((e) => sameName(e.name, L.pattern)) || { kind: 'none', name: L.pattern };
    drawPatternTile(tileCanvas, ent, mm());
    const name = L.pattern === 'SOLID' ? t('hatchpanel.solid') : L.pattern === 'GRADIENT' ? t('hatchpanel.gradient') : L.pattern;
    patName.textContent = ents.length > 1 ? name + ' · ' + t('hbar.n', { n: ents.length }) : name;
    patBtn.title = t('hbar.pattern.title', { name });
    patBtn.disabled = L.pattern === 'GRADIENT';
    const fixed = L.pattern === 'SOLID' || L.pattern === 'GRADIENT';
    if (root.ownerDocument.activeElement !== scaleIn) scaleIn.value = String(+L.scale.toFixed(6));
    scaleIn.disabled = fixed;
    if (root.ownerDocument.activeElement !== angleIn) angleIn.value = String(+(L.angle * 180 / Math.PI).toFixed(4));
    angleIn.disabled = fixed;
    if (root.ownerDocument.activeElement !== trIn) trIn.value = L.tr ? String(L.tr) : '';
    const opts = [['bylayer', t('props.color.bylayer')], ['byblock', t('props.color.byblock')], ...SWATCH.map((i) => [String(i), colorLabel(i)])];
    const val = L.color === null || L.color === undefined ? 'bylayer' : L.color === 0 ? 'byblock' : String(L.color);
    if (!opts.some(([k]) => k === val)) opts.push([val, typeof L.color === 'number' ? colorLabel(L.color) : String(L.color)]);
    if (pickColor) opts.push(['more', t('hatchpanel.color.more')]);
    colorSel.replaceChildren(...opts.map(([k, l]) => el('option', { value: k }, l)));
    colorSel.value = val;
    colorSel.disabled = L.pattern === 'GRADIENT';
    if (!gallery.hidden) renderGrid();
  }

  host.onSelectionChange(() => { if (closedFor !== null && closedFor !== selKey()) closedFor = null; runMark = null; show(); });
  host.addCommandHook(() => show());
  doc.on(() => show());
  return { sync: show, el: bar };
}
