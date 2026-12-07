/* SPDX-License-Identifier: Apache-2.0 */
/**
 * propsui-picture.js — the Properties section "Adjust" for selected pictures (MW.87): five rows, each a slider, a typed value and
 * its own reset, then Reset all. Every change goes through adjustPictures() (the one path IMAGEADJUST uses); a drag is ONE undo step.
 */
import { t } from './i18n.js';
import { el } from './ui-util.js';
import { section } from './proppanel.js';
import { pictureFrame } from './pictures.js';
import { adjustPictures } from './pictures-cmd.js';
import { adjustOf, checkValue, KEYS, RANGES, NEUTRAL } from './picture-adjust.js';

let dragging = false;
/** True while a slider is being dragged: the panel must not rebuild itself under the pointer. */
export const pictureDragging = () => dragging;

/** The section for `ents` when they are all pictures, else null. */
export function pictureSection(ctx, ents) {
  const { doc, pr, schedule } = ctx;
  const frames = ents.map((e) => (e.type === 'insert' ? pictureFrame(doc.blocks.get(e.block)) : null));
  if (!ents.length || frames.some((f) => !f)) return null;
  const live = () => ents.map((e) => doc.get(e.id)).filter(Boolean);
  const valuesOf = () => live().map((e) => adjustOf(pictureFrame(doc.blocks.get(e.block))?.pic));
  const rows = valuesOf();
  const same = (k) => rows.every((a) => a[k] === rows[0][k]);
  const out = [];
  let dragLen = -1;
  const apply = (patch, drag) => {
    if (drag && dragLen >= 0 && doc.undoStack.length === dragLen) doc.undo();   // the drag's own earlier step is replaced: one undo step per drag
    adjustPictures(doc, live(), patch);
    if (drag) dragLen = doc.undoStack.length;
    ctx.host?.redraw?.();
  };
  const resets = [];
  for (const k of KEYS) {
    const [lo, hi] = RANGES[k], mixed = !same(k), v = rows[0][k], id = 'cc-p-pa-' + k;
    const range = el('input', { type: 'range', id, min: lo, max: hi, step: 1, value: v, className: 'cc-pa-range', style: 'flex:1 1 5rem;min-width:0', 'aria-label': t('pic.adj.' + k) });
    const num = el('input', { type: 'number', id: id + '-n', min: lo, max: hi, step: 1, value: mixed ? '' : String(v), placeholder: mixed ? t('pic.adj.mixed') : '', className: 'cc-pa-num', style: 'width:3.6rem;flex:none', 'aria-label': t('pic.adj.' + k) });
    const rst = el('button', { type: 'button', className: 'cc-linkbtn', id: id + '-r', title: t('props.pic.reset.title', { what: t('pic.adj.' + k) }) }, t('props.pic.reset'));
    range.addEventListener('pointerdown', () => { dragging = true; dragLen = -1; });
    range.addEventListener('input', () => { dragging = true; num.value = range.value; num.placeholder = ''; apply({ [k]: +range.value }, true); });
    const end = () => { if (!dragging) return; dragging = false; dragLen = -1; schedule(); };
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
  return section('pic-adjust', t('props.pic.section'), pr, el('div', { className: 'cc-props cc-pgrid' }, ...out));
}
