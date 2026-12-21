/* SPDX-License-Identifier: Apache-2.0 */
/**
 * dim-rebuild-cmd.js — DIMREBUILD (MW.155): loose lines, arrow heads and numbers become dimensions again. The finder is
 * dim-rebuild.js, the window dim-rebuild-ui.js. Without the window (a script, a test): DIMREBUILD, then A takes every find
 * that has no doubt. On the selection, or with none the whole current space. One undo step.
 *
 *   scanLoose(doc, ids?, style?), dimFor(doc, find, opts), applyRebuild(doc, result, opts), piecesLayer(find)
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { DIM_DEFAULTS, formatMeasure } from './dims.js';
import { styleOf, currentName, isStandard } from './dimstyles.js';
import { layerForNew, ensureLayer } from './kind-layers.js';
import { findDimensions, doubtAt } from './dim-rebuild.js';

const def = commandRegistry.add, opt = commandRegistry.option;

export function scanLoose(doc, ids = null, styleName = currentName(doc)) {
  const list = (ids ? ids.map((id) => doc.get(id)) : doc.all()).filter((e) => e && doc.visible(e));
  const st = styleOf(doc, styleName) || doc.current.dim || DIM_DEFAULTS;
  return findDimensions(list, { exoPerExe: st.exe > 0 ? (st.exo ?? 0) / st.exe : 0.5 });
}

/** Is the number what the dimension itself will say at this scale (to the digits written)? */
const sameNumber = (f, scale) => f.kind === 'angular' ? Math.abs(f.value - f.measured) <= 0.5001 * 10 ** -f.decimals + 1e-9 : f.value != null && Math.abs(f.value - f.measured * scale) <= 0.5001 * 10 ** -f.decimals + 2e-4 * f.measured * scale;

/** Will this find keep the number as typed (an override) instead of measuring? */
export function keepsText(f, scale) {
  if (f.feet || !sameNumber(f, scale)) return true;
  return (f.kind === 'linear' || f.kind === 'aligned') && !!f.prefix;
}

/** The dimension entity for a find: the chosen style, with the scale factor, decimals and comma the old number shows. */
export function dimFor(doc, f, { style = currentName(doc), layer = layerForNew(doc, 'dimension'), scale = 1 } = {}) {
  const st = { ...(styleOf(doc, style) || doc.current.dim || DIM_DEFAULTS) };
  const factor = Math.abs(scale - 1) <= 5e-4 ? 1 : scale;
  if (Math.abs((st.lfac || 1) - factor) > 1e-9) st.lfac = factor;
  if (f.comma) st.dsep = ',';
  const e = {
    type: 'dim', kind: f.kind, layer, color: doc.current.color, ...doc.currentStyle(), st, ...(isStandard(style) ? {} : { dimstyle: style }),
    p1: { ...f.p1 }, loc: { ...f.loc }, text: keepsText(f, factor) ? f.text : '',
    ...(f.kind === 'radius' || f.kind === 'diameter' ? { c: { ...f.c } }
      : f.kind === 'angular' ? { c: { ...f.c }, p2: { ...f.p2 } }
        : f.kind === 'ordinate' ? { c: { ...f.c }, axis: f.axis, rot: f.rot || 0 }
          : { p2: { ...f.p2 }, ...(f.kind === 'linear' ? { rot: f.rot } : {}) }),
  };
  if (f.kind === 'angular') {   // the angle style writes the digits the old number had; one it cannot match (minutes and seconds) keeps the text
    if (e.text === '') {
      const shows = () => Number(formatMeasure(e).replace(/[^\d.,]/g, '').replace(',', '.'));
      if (!(Math.abs(shows() - f.value) < 1e-9)) st.adec = f.decimals;
      if (!(Math.abs(shows() - f.value) < 1e-9)) e.text = f.text;
    }
    return e;
  }
  if (e.text === '' && (st.lunit ?? 2) === 2) {
    const shown = Number(formatMeasure(e).replace(/[^\d.,]/g, '').replace(',', '.'));
    if (!(Math.abs(shown - f.value) < 1e-9)) st.dec = f.decimals;
  }
  return e;
}

/** The layer a find's loose pieces move to: the source's name with " pieces" added. */
export const piecesLayer = (f) => (String(f.layer || '0').replace(/-(TEXT|FILL)$/i, '').slice(0, 240)) + ' ' + t('dimreb.layer.suffix');

/**
 * Make the ticked finds into dimensions and take their pieces away (or move them to a layer that is off). One undo step.
 * A find with a piece on a locked layer is left. → { made: [ids], locked, removed, moved }
 */
export function applyRebuild(doc, result, { picked, style, layer, scale = result.scale || 1, pieces = 'delete' } = {}) {
  const take = new Set(), keep = new Set();
  let locked = 0;
  result.finds.forEach((f, i) => {
    const here = picked.has(i);
    const ok = here && f.pieces.every((id) => { const e = doc.get(id); return e && doc.editable(e); });
    if (ok) take.add(i);
    else {
      if (here) locked++;
      // what an unticked find is made of stays; one that only shares another's lines keeps just its own number
      for (const id of f.flags.shared ? [f.textId] : f.pieces) keep.add(id);
    }
  });
  const out = { made: [], locked, removed: 0, moved: 0 };
  if (!take.size) return out;
  doc.change('DIMREBUILD', () => {
    const done = new Set();
    const to = layer || layerForNew(doc, 'dimension');
    ensureLayer(doc, to);
    for (const i of take) {
      const f = result.finds[i];
      out.made.push(doc.add(dimFor(doc, f, { style, layer: to, scale })).id);
      for (const id of f.pieces) {
        if (keep.has(id) || done.has(id)) continue;
        done.add(id);
        if (pieces === 'move') {
          const name = piecesLayer(f);
          const e = doc.get(id);
          if (doc.layers.get(name)?.on !== false) doc.setLayer(name, { on: false });
          doc.update(id, { ...e, layer: name });
          out.moved++;
        } else { doc.remove(id); out.removed++; }
      }
    }
  });
  doc.emitLayers?.();
  return out;
}

/** "5 found (2 linear, …), 1 doubtful." */
export function summary(result, scale = result.scale || 1) {
  const n = result.finds.length;
  if (!n) return t('dimreb.none', { looked: result.stats.looked });
  const kinds = ['linear', 'aligned', 'radius', 'diameter', 'angular', 'ordinate'].filter((k) => result.stats.kinds[k]).map((k) => result.stats.kinds[k] + ' ' + t('dimreb.kind.' + k).toLowerCase()).join(', ');
  const doubtful = result.finds.filter((f) => doubtAt(f, scale)).length;
  return t('dimreb.found', { n, kinds, doubtful });
}
export const scaleWords = (scale) => (!(scale > 0) || Math.abs(scale - 1) <= 5e-4 ? '' : t('dimreb.scale.note', { n: String(Number(scale.toPrecision(5))) }));
/** Said when the style's text is far from the height of the old numbers (a page imported at its paper size), else ''. */
export function sizeWords(doc, result, style = currentName(doc)) {
  const h = result.finds.map((f) => f.textHeight).sort((a, b) => a - b)[result.finds.length >> 1];
  const st = styleOf(doc, style) || doc.current.dim || DIM_DEFAULTS;
  const now = st.txt * (st.scale || 1);
  const n = (v) => String(Number(v.toPrecision(3)));
  return h > 0 && now > 0 && (now / h > 1.6 || h / now > 1.6) ? t('dimreb.size.note', { old: n(h), now: n(now) }) : '';
}
export const rowWords = (f, scale) => t('dimreb.row', { kind: t('dimreb.kind.' + f.kind), number: f.text, measured: String(Number(f.measured.toPrecision(6))) + (f.kind === 'angular' ? '°' : '') });
export const madeWords = (r) => t('dimreb.made', { n: r.made.length }) + (r.moved ? ' ' + t('dimreb.moved', { n: r.moved }) : r.removed ? ' ' + t('dimreb.removed', { n: r.removed }) : '') + (r.locked ? ' ' + t('dimreb.locked', { n: r.locked }) : '');

def('DIMREBUILD', ['DIMRB'], async (c) => {
  const ids = c.host.selection?.size ? [...c.host.selection] : null;
  if (c.host.dimRebuild) { c.host.dimRebuild(ids); return; }
  const result = scanLoose(c.doc, ids);
  c.print(summary(result));
  if (result.stats.capped) c.print(t('dimreb.capped', { n: result.stats.looked }));
  if (!result.finds.length) return;
  const scale = result.scale || 1;
  if (scaleWords(scale)) c.print(scaleWords(scale));
  if (sizeWords(c.doc, result)) c.print(sizeWords(c.doc, result));
  result.finds.forEach((f, i) => c.print('  ' + (i + 1) + '. ' + rowWords(f, scale) + (f.doubt ? ' · ' + t('dimreb.doubt.' + f.doubt) : '')));
  const k = await c.keyword(t('dimreb.prompt'), { options: [opt('A', t('dimreb.opt.all'))], none: true });
  if ((k?.option || k) !== 'A') return;
  const picked = new Set(result.finds.map((f, i) => (f.doubt ? -1 : i)).filter((i) => i >= 0));
  c.print(madeWords(applyRebuild(c.doc, result, { picked, scale })));
  c.host.setSelection?.(new Set());
  c.host.redraw?.();
}, { noRepeat: true, keepSelection: true, help: () => t('dimreb.help.v2') });
