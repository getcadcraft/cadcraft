/* SPDX-License-Identifier: Apache-2.0 */
/**
 * propsui-picture.js — the Properties section "Adjust" for selected pictures or sheet viewports (MW.87): five rows, each a slider,
 * a typed value and its own reset, then Reset all. Every change goes through adjustPictures() or adjustViewports() (the paths
 * IMAGEADJUST uses); a drag is ONE undo step.
 */
import { t } from './i18n.js';
import { el } from './ui-util.js';
import { section } from './proppanel.js';
import { pictureFrame } from './pictures.js';
import { adjustPictures } from './pictures-cmd.js';
import { adjustOf, checkValue, KEYS, RANGES, NEUTRAL } from './picture-adjust.js';
import { adjustViewports } from './viewport-adjust.js';

let dragging = false;
/** True while a slider is being dragged: the panel must not rebuild itself under the pointer. */
export const pictureDragging = () => dragging;

/** What can be adjusted: where each kind keeps its values and the one path that changes them. */
const TARGETS = {
  picture: { section: 'pic-adjust', title: 'props.pic.section', is: (doc, e) => e.type === 'insert' && !!pictureFrame(doc.blocks.get(e.block)), values: (doc, e) => pictureFrame(doc.blocks.get(e.block))?.pic, adjust: adjustPictures },
  viewport: { section: 'vp-adjust', title: 'props.vpadj.section', is: (doc, e) => e.type === 'viewport', values: (doc, e) => e.adj, adjust: adjustViewports },
};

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
