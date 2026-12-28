/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ifc-link-ui.js — the dialogs of an IFC link (MW.1364): the level, cut height and below-the-cut choice, the progress card with
 * Cancel, the big-file questions and the lines about what was read. Loaded on first use; the reader runs in ifc-link-worker.js.
 *
 *   await readIfcLink(file, ifc, { el, t, root, print, units }) → { drawing } | null (the person cancelled)
 *       ifc = the link's kept choices (a reload: nothing is asked) or null (ask). units = the drawing's units word.
 *   await askIfcSettings(file, ifc, ctx) → new choices | null
 */
import { mmPerUnit, blockNameFromFile, unitWord } from './blockcopy.js';

export const BIG_BYTES = 200 * 1024 * 1024;
const DEFAULT_CUT = 1200;

/** One question in the worker. ui = { progress(done, total), big(triangles) → bool }; signal.cancel is set to stop it. */
function run(cmd, bytes, opts, ui, signal) {
  return new Promise((resolve, reject) => {
    const w = new Worker(new URL('./ifc-link-worker.js', import.meta.url), { type: 'module' });
    const end = (f, v) => { w.terminate(); f(v); };
    signal.cancel = () => end(reject, Object.assign(new Error('cancelled'), { code: 'ifc.cancel' }));
    let manifoldUrl = null;
    try { manifoldUrl = import.meta.resolve('manifold-3d'); } catch { /* no import map entry: openings stay uncut, and that is said */ }
    w.onmessage = async (e) => {
      const d = e.data || {};
      if (d.progress) ui.progress(...d.progress);
      else if (d.big !== undefined) w.postMessage({ go: await ui.big(d.big) });
      else if (d.error) end(reject, Object.assign(new Error(d.error), { code: d.code }));
      else end(resolve, d.out);
    };
    w.onerror = (e) => end(reject, new Error(e.message || 'worker'));
    w.postMessage({ cmd, bytes, opts, manifoldUrl });
  });
}

function dialog({ el, root }, { title, body, buttons, data, onCancel }) {
  const dlg = el('dialog', { className: 'cc-dialog cc-ask', 'aria-label': title, dataset: data },
    el('div', { className: 'cc-plot-head dlg-head-cc' }, el('h2', { className: 'cc-h' }, title)),
    el('div', { className: 'cc-ask-text' }, body),
    el('div', { className: 'cc-plot-foot dlg-foot-cc' }, ...buttons));
  dlg.addEventListener('keydown', (e) => e.stopPropagation());
  dlg.addEventListener('cancel', () => onCancel?.());
  root.append(dlg);
  dlg.showModal();
  return dlg;
}

function yesNo(ctx, title, text, yes) {
  return new Promise((done) => {
    let ok = false;
    const no = ctx.el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { ifcNo: '' } }, ctx.t('opt.cancel'));
    const go = ctx.el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { ifcYes: '' } }, yes);
    const dlg = dialog(ctx, { title, body: ctx.el('p', {}, text), buttons: [no, go], data: { ifcBig: '' } });
    go.addEventListener('click', () => { ok = true; dlg.close(); });
    no.addEventListener('click', () => dlg.close());
    dlg.addEventListener('close', () => { dlg.remove(); done(ok); });
  });
}

/** Run a worker step behind a progress card with Cancel. → the result, or null when cancelled. */
async function withProgress(ctx, file, cmd, bytes, opts) {
  const { el, t } = ctx;
  const bar = el('progress', { max: 1, style: 'width:100%', 'aria-label': t('ifclink.reading', { file }) });
  const stop = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { ifcStop: '' } }, t('opt.cancel'));
  const signal = {};
  const dlg = dialog(ctx, { title: t('ifclink.reading', { file }), body: bar, buttons: [stop], data: { ifcProgress: '' }, onCancel: () => signal.cancel?.() });
  stop.addEventListener('click', () => signal.cancel?.());
  try {
    return await run(cmd, bytes, opts, {
      progress: (done, total) => { bar.value = total ? done / total : 0; },
      big: (n) => yesNo(ctx, t('ifclink.big.title'), t('ifclink.big.triangles', { n: n.toLocaleString() }), t('ifclink.big.go')),
    }, signal);
  } catch (err) {
    if (err.code === 'ifc.cancel') return null;
    throw new Error(err.code === 'ifc.bad' ? t('ifclink.notifc') : err.message);
  } finally { dlg.close(); dlg.remove(); }
}

/** The dialog: level, cut height, below the cut, and for a model far from 0,0 where it goes. → choices | null. */
export async function askIfcSettings(file, ifc, ctx, bytes = null) {
  const { el, t } = ctx;
  const data = bytes || new Uint8Array(await file.arrayBuffer());
  const levels = await withProgress(ctx, file.name, 'levels', data, {});
  if (!levels) return null;
  if (!levels.length) throw new Error(t('ifclink.nolevels'));
  const unit = mmPerUnit(ctx.units) || 1, word = ctx.units ? unitWord(ctx.units) : unitWord('millimeters');
  const shown = (mm) => Number((mm / unit).toPrecision(9));
  const far = levels.some((l) => Math.max(Math.abs(l.x), Math.abs(l.y)) / unit > 1e6);
  return new Promise((done) => {
    let out = null;
    const level = el('select', { className: 'form-select', style: 'background:var(--sheet-2,#fff)', dataset: { ifcLevel: '' } },
      levels.map((l) => el('option', { value: l.name }, t('ifclink.level.item', { name: l.name, h: shown(l.elevation), unit: word, n: l.count }))));
    if (ifc?.level && levels.some((l) => l.name === ifc.level)) level.value = ifc.level;
    const cut = el('input', { type: 'number', className: 'form-control', style: 'background:var(--sheet-2,#fff)', step: 'any', value: String(shown(ifc?.cut ?? DEFAULT_CUT)), dataset: { ifcCut: '' } });
    const below = el('input', { type: 'checkbox', className: 'form-check-input', checked: ifc ? ifc.below !== false : true, dataset: { ifcBelow: '' } });
    const corner = el('input', { type: 'checkbox', className: 'form-check-input', checked: !!ifc?.base, dataset: { ifcCorner: '' } });
    const row = (label, input) => el('label', { style: 'display:block;margin-bottom:.6rem' }, el('span', { style: 'display:block' }, label), input);
    const check = (input, label) => el('label', { style: 'display:flex;gap:.4rem;align-items:center;margin-bottom:.4rem' }, input, el('span', {}, label));
    const no = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { ifcNo: '' } }, t('opt.cancel'));
    const go = el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { ifcGo: '' } }, t('ifclink.ok'));
    const body = el('div', {},
      row(t('ifclink.level'), level), row(t('ifclink.cut', { unit: word }), cut), check(below, t('ifclink.below')),
      far ? check(corner, t('ifclink.atpoint')) : null,
      el('p', { className: 'cc-note' }, t('ifclink.note')));
    const dlg = dialog(ctx, { title: t('ifclink.title', { file: file.name }), body, buttons: [no, go], data: { ifcAsk: '' } });
    go.addEventListener('click', () => {
      const v = Number(cut.value);
      if (!Number.isFinite(v) || cut.value === '') { cut.focus(); return; }
      const l = levels.find((x) => x.name === level.value) || levels[0];
      out = { level: l.name, elevation: Math.round(l.elevation * 1000) / 1000, cut: v * unit, below: below.checked, ...(far && corner.checked ? { base: ifc?.base || 'corner' } : {}) };
      dlg.close();
    });
    no.addEventListener('click', () => dlg.close());
    dlg.addEventListener('close', () => { dlg.remove(); done(out); });
    level.focus();
  });
}

function say(ctx, file, r) {
  const { t, print } = ctx;
  const kinds = Object.entries(r.byKind).map(([k, n]) => t('ifclink.kind.' + k.toLowerCase()) + ' ' + n).join(', ');
  print(t('ifclink.read', { file, level: r.level, n: r.elements, kinds: kinds || '0', s: r.seconds.toFixed(1) }));
  if (r.levelMoved) print(t('ifclink.levelmoved', { level: r.level }));
  const none = Object.entries(r.noShape);
  if (none.length) print(t('ifclink.noshape', { list: none.map(([c, n]) => c + ' ' + n).join(', ') }));
  if (!r.openings) print(t('ifclink.noopenings'));
  for (const note of r.notes) print(t('ifclink.note.reader', { text: note }));
}

export async function readIfcLink(file, ifc, ctx) {
  const { t } = ctx;
  if (file.size > BIG_BYTES && !(await yesNo(ctx, t('ifclink.big.title'), t('ifclink.big.bytes', { mb: Math.round(file.size / 1048576) }), t('ifclink.big.go')))) return null;
  const data = new Uint8Array(await file.arrayBuffer());
  const opts = ifc || await askIfcSettings(file, null, ctx, data);
  if (!opts) return null;
  const corner = opts.base === 'corner';
  const out = await withProgress(ctx, file.name, 'plan', data, { level: opts.level, elevation: opts.elevation, cutHeight: opts.cut, below: opts.below, base: corner ? null : opts.base || null });
  if (!out) return null;
  const { report, levelElevation, ...drawing } = out;
  const base = corner && report.bounds ? { x: Math.floor(report.bounds.x0), y: Math.floor(report.bounds.y0) } : corner ? null : opts.base || null;
  const kept = { level: report.level, elevation: Math.round(levelElevation * 1000) / 1000, cut: opts.cut, below: opts.below !== false, ...(base ? { base } : {}) };
  drawing.meta = { ...drawing.meta, insbase: base || { x: 0, y: 0 }, ifcLink: kept,
    linkName: blockNameFromFile(file.name.replace(/\.ifc$/i, '') + '-' + report.level.replace(/[.\\/]/g, ' ') + '.ifc') || undefined };
  say(ctx, file.name, report);
  return { drawing };
}
