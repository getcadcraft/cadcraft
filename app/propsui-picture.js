/* SPDX-License-Identifier: Apache-2.0 */
/**
 * propsui-picture.js — the Properties section "Adjust" for selected pictures or sheet viewports (MW.87): five rows, each a slider,
 * a typed value and its own reset, then Reset all. Every change goes through adjustPictures() or adjustViewports() (the paths
 * IMAGEADJUST uses); a drag is ONE undo step.
 */
import { t } from './i18n.js';
import { el } from './ui-util.js';
import { section } from './proppanel.js';
import { pictureFrame, freePictureName, findPicture } from './pictures.js';
import { PSD_BLENDS, drawnBlend } from './picture-blend.js';   // MW.1344
import { adjustPictures } from './pictures-cmd.js';
import { adjustOf, checkValue, KEYS, RANGES, NEUTRAL } from './picture-adjust.js';
import { adjustViewports } from './viewport-adjust.js';
import { adjustPdfs, isPdfRef, PDF_NEUTRAL } from './pdfunder.js';   // MW.1762
import { pdfFrame } from './pdfmodel.js';

let dragging = false;
/** True while a slider is being dragged: the panel must not rebuild itself under the pointer. */
export const pictureDragging = () => dragging;

/** What can be adjusted: where each kind keeps its values and the one path that changes them. */
const TARGETS = {
  picture: { section: 'pic-adjust', title: 'props.pic.section', is: (doc, e) => e.type === 'insert' && !!pictureFrame(doc.blocks.get(e.block)), values: (doc, e) => pictureFrame(doc.blocks.get(e.block))?.pic, adjust: adjustPictures },
  viewport: { section: 'vp-adjust', title: 'props.vpadj.section', is: (doc, e) => e.type === 'viewport', values: (doc, e) => e.adj, adjust: adjustViewports },
};

/** MW.1344: what a picture from a layered picture file keeps: set on the pictures `refs`, one undo step (a shared block is copied first). */
export function setLayerPicture(doc, refs, patch) {
  const users = new Map();
  for (const m of [doc.model, ...doc.layouts.map((l) => l.entities)]) for (const e of m.values()) if (e.type === 'insert') users.set(e.block, (users.get(e.block) || 0) + 1);
  for (const b of doc.blocks.values()) for (const e of b.entities) if (e.type === 'insert') users.set(e.block, (users.get(e.block) || 0) + 1);
  doc.change('PICTURE LAYER', () => {
    for (const ref of refs) {
      const blk = doc.blocks.get(ref.block), fr = pictureFrame(blk);
      if (!fr) continue;
      const name = (users.get(blk.name) || 0) > 1 ? freePictureName(doc) : blk.name;
      const pic = { ...fr.pic, ...patch };
      for (const k of ['lname', 'blend', 'hidden', 'fade']) if (pic[k] === undefined || pic[k] === '' || pic[k] === false || pic[k] === 0 || (k === 'blend' && pic[k] === 'normal')) delete pic[k];
      doc.defineBlock({ ...blk, name, entities: blk.entities.map((e) => (e === fr ? { ...fr, pic } : e)) });
      if (name !== blk.name) { users.set(blk.name, users.get(blk.name) - 1); doc.update(ref.id, { ...ref, block: name }); }
    }
  });
  doc.pictureVersion = (doc.pictureVersion || 0) + 1;
}

/** MW.1344: Properties, "Picture layer": name, opacity, blend mode and visibility of the selected pictures. */
export function layerSection(ctx, ents) {
  const { doc, pr, schedule } = ctx;
  if (!ents.length || !ents.every((e) => TARGETS.picture.is(doc, e))) return null;
  const live = () => ents.map((e) => doc.get(e.id)).filter(Boolean);
  const pics = live().map((e) => pictureFrame(doc.blocks.get(e.block)).pic);
  const value = (f) => (pics.every((p) => f(p) === f(pics[0])) ? f(pics[0]) : null);
  const set = (patch) => { setLayerPicture(doc, live(), patch); ctx.host?.redraw?.(); schedule(); };
  const mixed = t('pic.adj.mixed');
  const name = value((p) => p.lname ?? ''), op = value((p) => Math.round((1 - (p.fade || 0) / 100) * 1000) / 10), blend = value((p) => p.blend || 'normal'), shown = value((p) => !p.hidden);
  const nameBox = el('input', { type: 'text', id: 'cc-p-pl-name', value: name ?? '', placeholder: name === null ? mixed : '', maxLength: 200, autocomplete: 'off' });
  nameBox.addEventListener('change', () => set({ lname: nameBox.value.trim() }));
  const opBox = el('input', { type: 'number', id: 'cc-p-pl-op', min: 0, max: 100, step: 'any', value: op === null ? '' : String(op), placeholder: op === null ? mixed : '' });
  opBox.addEventListener('change', () => {
    const x = Number(opBox.value);
    if (opBox.value === '' || !(x >= 0 && x <= 100)) { ctx.note?.(t('pic.adj.refused', { what: t('props.pic.opacity'), v: opBox.value, lo: 0, hi: 100 })); schedule(); return; }
    set({ fade: 100 - x });
  });
  const sel = el('select', { id: 'cc-p-pl-blend' }, ...(blend === null ? [el('option', { value: '', selected: true, disabled: true }, mixed)] : []),
    ...[...PSD_BLENDS, ...(blend && !PSD_BLENDS.includes(blend) ? [blend] : [])].map((b) => el('option', { value: b, selected: b === blend }, PSD_BLENDS.includes(b) ? t('psd.blend.' + b) : b)));
  sel.addEventListener('change', () => set({ blend: sel.value }));
  const vis = el('input', { type: 'checkbox', id: 'cc-p-pl-vis', checked: shown === true });
  vis.indeterminate = shown === null;
  vis.addEventListener('change', () => set({ hidden: !vis.checked }));
  const out = [
    el('label', { htmlFor: 'cc-p-pl-name' }, t('props.pic.name')), nameBox,
    el('label', { htmlFor: 'cc-p-pl-op' }, t('props.pic.opacity')), opBox,
    el('label', { htmlFor: 'cc-p-pl-blend' }, t('props.pic.blend')), sel,
    el('label', { htmlFor: 'cc-p-pl-vis' }, t('props.pic.visible')), el('div', {}, vis),
  ];
  const note = blend && blend !== 'normal' && !drawnBlend(blend) ? el('p', { className: 'cc-note' }, t('props.pic.blend.kept')) : null;
  return section('pic-layer', t('props.pic.layer'), pr, el('div', { className: 'cc-props cc-pgrid' }, ...out), ...(note ? [note] : []));
}

/** MW.1520: what a JPEG 2000 picture says of itself when it is shown reduced or cannot be shown; else null. */
export function jp2Section({ doc, pr }, ents) {
  const fr = ents.length === 1 && ents[0].type === 'insert' ? pictureFrame(doc.blocks.get(ents[0].block)) : null;
  const rec = fr && !fr.ole ? findPicture(doc, fr.pic.file) : null;
  if (!rec?.shown && !rec?.failed) return null;
  const text = rec.failed ? t('jp2.props.failed', { why: rec.failed }) : t('jp2.props.size', { w: rec.w, h: rec.h, sw: rec.shown.w, sh: rec.shown.h });
  return section('pic-jp2', t('jp2.props.title'), pr, el('p', { className: 'cc-note' }, text));
}

/** The section for `ents` when they are all pictures or all sheet viewports, else null. */
export function pictureSection(ctx, ents) {
  const { doc, pr, schedule } = ctx;
  const kind = ents.length ? Object.values(TARGETS).find((x) => ents.every((e) => x.is(doc, e))) : null;
  if (!kind) return null;
  const live = () => ents.map((e) => doc.get(e.id)).filter(Boolean);
  const rows = live().map((e) => adjustOf(kind.values(doc, e)));
  const same = (k) => rows.every((a) => a[k] === rows[0][k]);
  const out = [];
  let dragStep = null;
  const apply = (patch, drag) => {
    if (drag && dragStep && doc.undoStack[doc.undoStack.length - 1] === dragStep) doc.undo();   // the drag's own earlier step is replaced: one undo step per drag
    const before = doc.undoStack[doc.undoStack.length - 1];
    kind.adjust(doc, live(), patch);
    const top = doc.undoStack[doc.undoStack.length - 1];
    if (drag) dragStep = top !== before ? top : null;   // dragged back to where it was: no step of our own to replace
    ctx.host?.redraw?.();
  };
  const resets = [];
  for (const k of KEYS) {
    const [lo, hi] = RANGES[k], mixed = !same(k), v = rows[0][k], id = 'cc-p-pa-' + k;
    const range = el('input', { type: 'range', id, min: lo, max: hi, step: 1, value: v, className: 'cc-pa-range', style: 'flex:1 1 5rem;min-width:0', 'aria-label': t('pic.adj.' + k) });
    const num = el('input', { type: 'number', id: id + '-n', min: lo, max: hi, step: 1, value: mixed ? '' : String(v), placeholder: mixed ? t('pic.adj.mixed') : '', className: 'cc-pa-num', style: 'width:3.6rem;flex:none', 'aria-label': t('pic.adj.' + k) });
    const rst = el('button', { type: 'button', className: 'cc-linkbtn', id: id + '-r', title: t('props.pic.reset.title', { what: t('pic.adj.' + k) }) }, t('props.pic.reset'));
    range.addEventListener('pointerdown', () => { dragging = true; dragStep = null; });
    range.addEventListener('input', () => { dragging = true; num.value = range.value; num.placeholder = ''; apply({ [k]: +range.value }, true); });
    const end = () => { if (!dragging) return; dragging = false; dragStep = null; schedule(); };
    range.addEventListener('change', end); range.addEventListener('pointerup', () => { end(); range.blur(); });   // let go: the slider gives up the keys, so Ctrl+Z undoes the drag
     range.addEventListener('blur', end);
    num.addEventListener('change', () => {
      const x = Number(num.value);
      if (num.value === '' || checkValue(k, x) === null) { ctx.note?.(t('pic.adj.refused', { what: t('pic.adj.' + k), v: num.value, lo, hi })); schedule(); return; }
      apply({ [k]: x }, false); schedule();
    });
    rst.addEventListener('click', () => { apply({ [k]: NEUTRAL[k] }, false); schedule(); });
    resets.push(rst);
    out.push(el('label', { htmlFor: id }, t('pic.adj.' + k)), el('div', { className: 'cc-pa-row', style: 'display:flex;flex-wrap:wrap;gap:.2rem .4rem;align-items:center' }, range, num, rst));
  }
  const all = el('button', { type: 'button', className: 'cc-linkbtn', id: 'cc-p-pa-all' }, t('props.pic.resetall'));
  all.addEventListener('click', () => { const p = {}; for (const k of KEYS) p[k] = NEUTRAL[k]; apply(p, false); schedule(); });
  out.push(el('span'), all);
  return section(kind.section, t(kind.title), pr, el('div', { className: 'cc-props cc-pgrid' }, ...out));
}

/**
 * MW.1762: the section for selected PDF underlays: Fade (0 to 80), Contrast (0 to 100) and Monochrome, for one or several at once.
 * A drag is one undo step, as the pictures' sliders are.
 */
export function pdfSection(ctx, ents) {
  const { doc, pr, schedule } = ctx;
  if (!ents.length || !ents.every((e) => isPdfRef(doc, e))) return null;
  const live = () => ents.map((e) => doc.get(e.id)).filter(Boolean);
  const vals = live().map((e) => ({ ...PDF_NEUTRAL, ...pdfFrame(doc.blocks.get(e.block)).pdf }));
  const same = (k) => vals.every((a) => a[k] === vals[0][k]);
  let dragStep = null;
  const apply = (patch, drag) => {
    if (drag && dragStep && doc.undoStack[doc.undoStack.length - 1] === dragStep) doc.undo();   // the drag's own earlier step is replaced
    const before = doc.undoStack[doc.undoStack.length - 1];
    adjustPdfs(doc, live(), patch);
    const top = doc.undoStack[doc.undoStack.length - 1];
    if (drag) dragStep = top !== before ? top : null;
    ctx.host?.redraw?.();
  };
  const out = [];
  for (const [k, lo, hi] of [['fade', 0, 80], ['contrast', 0, 100]]) {
    const mixed = !same(k), v = vals[0][k], id = 'cc-p-pdf-' + k, label = t('props.pdf.' + k);
    const range = el('input', { type: 'range', id, min: lo, max: hi, step: 1, value: v, className: 'cc-pa-range', style: 'flex:1 1 5rem;min-width:0', 'aria-label': label });
    const num = el('input', { type: 'number', id: id + '-n', min: lo, max: hi, step: 1, value: mixed ? '' : String(v), placeholder: mixed ? t('pic.adj.mixed') : '', className: 'cc-pa-num', style: 'width:3.6rem;flex:none', 'aria-label': label });
    range.addEventListener('pointerdown', () => { dragging = true; dragStep = null; });
    range.addEventListener('input', () => { dragging = true; num.value = range.value; num.placeholder = ''; apply({ [k]: +range.value }, true); });
    const end = () => { if (!dragging) return; dragging = false; dragStep = null; schedule(); };
    range.addEventListener('change', end); range.addEventListener('pointerup', () => { end(); range.blur(); });
    range.addEventListener('blur', end);
    num.addEventListener('change', () => {
      const x = Math.round(Number(num.value));
      if (num.value === '' || !(x >= lo && x <= hi)) { ctx.note?.(t('pic.adj.refused', { what: label, v: num.value, lo, hi })); schedule(); return; }
      apply({ [k]: x }, false); schedule();
    });
    out.push(el('label', { htmlFor: id }, label), el('div', { className: 'cc-pa-row', style: 'display:flex;flex-wrap:wrap;gap:.2rem .4rem;align-items:center' }, range, num));
  }
  const mono = el('input', { type: 'checkbox', id: 'cc-p-pdf-mono', checked: same('mono') && !!vals[0].mono });
  mono.indeterminate = !vals.every((a) => !!a.mono === !!vals[0].mono);
  mono.addEventListener('change', () => { apply({ mono: mono.checked }, false); schedule(); });
  out.push(el('label', { htmlFor: 'cc-p-pdf-mono' }, t('props.pdf.mono')), el('div', {}, mono));
  return section('pdf-adjust', t('props.pdf.section'), pr, el('div', { className: 'cc-props cc-pgrid' }, ...out), el('p', { className: 'cc-note' }, t('props.pdf.dwgnote')));
}
