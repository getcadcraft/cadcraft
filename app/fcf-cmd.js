/* SPDX-License-Identifier: Apache-2.0 */
/**
 * fcf-cmd.js — TOLERANCE (TOL) (MW.1342): the Tolerance dialog (fcf-ui.js), then the place. Without the dialog (a script, a
 * test) the content is typed as the text DXF keeps. Also: editing a frame (double-click, TEXTEDIT) and the frame at the end of
 * a leader (fcf-hooks.js).
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { newDimAnno } from './anno-scale-cad.js';
import { layerForNew } from './kind-layers.js';
import { fcfStyle, MAX_STRING } from './fcf.js';
import { tolHooks } from './fcf-hooks.js';

/** The content the person gives: the dialog, or the command line → the string, or null when they give up. */
async function askContent(c, s = '') {
  if (c.host.toleranceDialog) return c.host.toleranceDialog(s);
  const v = await c.string(t('cmd.tol.string'), { default: s, raw: true });
  return String(v ?? '').trim() ? String(v).slice(0, MAX_STRING) : null;
}

/** The current dimension style's values and name, annotative when the style is. */
function styleNow(c) {
  const anno = newDimAnno(c.doc);
  const { st: annoSt, ...flags } = anno;
  return { st: fcfStyle(annoSt || c.doc.current.dim), ...(c.doc.current.dimstyle ? { dimstyle: c.doc.current.dimstyle } : {}), ...flags };
}

commandRegistry.add('TOLERANCE', ['TOL'], async (c) => {
  const s = await askContent(c);
  if (!s) return;
  const e = { type: 'tolerance', layer: layerForNew(c.doc, 'dimension'), color: c.doc.current.color, ...c.doc.currentStyle(), x: 0, y: 0, s, ...styleNow(c) };
  c.preview((cur) => (cur ? [{ ...e, x: cur.x, y: cur.y }] : []));
  const p = await c.point(t('cmd.tol.point'));
  c.preview(null);
  if (!p || p.option) return;
  c.add({ ...e, x: p.x, y: p.y });
}, { helpKey: 'cmd.tol.help' });

tolHooks.edit = async (c, e) => {
  const s = await askContent(c, e.tol ? e.tol.s : e.s);
  if (!s) return;
  const cur = c.doc.get(e.id);
  if (!cur || s === (cur.tol ? cur.tol.s : cur.s)) return;
  c.doc.change('TEXTEDIT', () => c.doc.update(e.id, cur.tol ? { ...cur, tol: { ...cur.tol, s } } : { ...cur, s }));
};

tolHooks.content = async (c) => {
  const s = await askContent(c);
  if (!s) return null;
  const { st, dimstyle } = styleNow(c);
  return { s, st, ...(dimstyle ? { dimstyle } : {}) };
};
