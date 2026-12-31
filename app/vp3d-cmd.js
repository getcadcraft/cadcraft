/* SPDX-License-Identifier: Apache-2.0 */
/**
 * vp3d-cmd.js — VP3D (MW.504): what a sheet viewport shows of the 3D solids. Pick a view (plan = the drawing as before, front, back,
 * left, right, or an isometric corner) and a visual style (hidden line, wireframe, shaded, shaded with edges). The viewport is the
 * selected one, the only one on the sheet, or the one clicked. One undo step. The fields are viewport3d.js's.
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { setViewFields, viewFromDirection, VIEW_KEYS, STYLES, normView, normStyle } from './viewport3d.js';

const def = commandRegistry.add, opt = commandRegistry.option;
const VIEW_OPTS = [['P', 'plan'], ['F', 'front'], ['B', 'back'], ['L', 'left'], ['R', 'right'], ['SW', 'iso-sw'], ['SE', 'iso-se'], ['NE', 'iso-ne'], ['NW', 'iso-nw']];
const STYLE_OPTS = [['H', 'hidden'], ['W', 'wireframe'], ['S', 'shaded'], ['E', 'shaded-edges']];
export const viewLabel = (k) => t('vp3d.view.' + k);
export const styleLabel = (k) => t('vp3d.style.' + k);

/** Set a viewport's view and style as one undo step (also what Properties calls). Returns false when the viewport is locked or gone. */
export function setViewport3d(doc, id, { view, style }, label = 'VP3D') {
  const cur = doc.get(id);
  if (!cur || cur.type !== 'viewport' || !doc.editable(cur)) return false;
  const next = setViewFields({ ...cur }, { ...(view !== undefined ? { view } : {}), ...(style !== undefined ? { style } : {}) });
  doc.change(label, () => doc.update(id, next));
  return true;
}

def('VP3D', ['VPVIEW3D'], async (c) => {
  const doc = c.doc, host = c.host;
  if (!doc.layout) { c.print(t('vp3d.sheet')); return; }
  const vps = doc.all().filter((e) => e.type === 'viewport');
  if (!vps.length) { c.print(t('vp3d.novp')); return; }
  let vp = [...(host.selection || [])].map((id) => doc.get(id)).find((e) => e?.type === 'viewport') || (vps.length === 1 ? vps[0] : null);
  while (!vp) {
    const p = await c.point(t('vp3d.pick'));
    if (!p || p.option) return;
    vp = host.viewportAt?.(p) || null;
    if (!vp) c.print(t('vphide.notinside'));
  }
  if (!c.doc.model3d || c.doc.model3d.empty) c.print(t('vp3d.empty'));
  const cv = normView(vp.view), cs = normStyle(vp.style);
  const k1 = await c.keyword(t('vp3d.prompt.view', { now: viewLabel(cv) }), { options: VIEW_OPTS.map(([k, v]) => opt(k, viewLabel(v))), default: VIEW_OPTS.find(([, v]) => v === cv)?.[0] || 'F' });
  const o1 = String(k1?.option ?? k1 ?? '').toUpperCase();
  if (!o1) return;
  const view = VIEW_OPTS.find(([k]) => k === o1)?.[1];
  if (!view) return;
  let style = cs;
  if (view !== 'plan') {
    const k2 = await c.keyword(t('vp3d.prompt.style', { now: styleLabel(cs) }), { options: STYLE_OPTS.map(([k, v]) => opt(k, styleLabel(v))), default: STYLE_OPTS.find(([, v]) => v === cs)?.[0] || 'H' });
    const o2 = String(k2?.option ?? k2 ?? '').toUpperCase();
    if (!o2) return;
    style = STYLE_OPTS.find(([k]) => k === o2)?.[1] || cs;
  }
  if (!setViewport3d(doc, vp.id, { view, style })) { c.print(t('props.err.vplocked')); return; }
  c.print(t('vp3d.done', { view: viewLabel(view), style: view === 'plan' ? '' : styleLabel(style) }));
}, { noRepeat: true, helpKey: 'vp3d.help' });

/** The direction and up of the 3D tab's view (its camera when the tab was opened, else the view the drawing saved), or null.
 *  vdir = from the target toward the eye, as a viewport keeps it. Only the direction is taken: a sheet view is parallel. */
export function tabView(host, doc) {
  const cam = host?.ws3d?.foreign ? null : host?.ws3d?.cam;   // foreign: the 3D tab has not looked at this drawing yet
  if (cam && typeof cam.axes === 'function') { const a = cam.axes(); return { vdir: a.z.slice(), vup: a.y.slice() }; }
  const v = doc?.model3d?.savedView;
  if (v && v.eye && v.target) {
    const d = [v.eye[0] - v.target[0], v.eye[1] - v.target[1], v.eye[2] - v.target[2]];
    return Math.hypot(...d) > 1e-9 ? { vdir: d, vup: [0, 0, 1] } : null;
  }
  return null;
}

/** Copy the 3D tab's view direction into a viewport as a kept direction (one undo step). false when locked, gone, or there is no 3D view. */
export function useTabView(doc, host, id) {
  const cur = doc.get(id), tv = tabView(host, doc);
  if (!cur || cur.type !== 'viewport' || !tv || !doc.editable(cur)) return false;
  const next = setViewFields({ ...cur }, { view: viewFromDirection(tv.vdir, tv.vup), vdir: tv.vdir, vup: tv.vup });   // a direction that is a named view becomes that view
  doc.change('VP3DTAB', () => doc.update(id, next));
  return true;
}

def('VP3DTAB', ['VPUSE3DTAB'], async (c) => {
  const doc = c.doc;
  if (!doc.layout) { c.print(t('vp3d.sheet')); return; }
  const vps = doc.all().filter((e) => e.type === 'viewport');
  const vp = [...(c.host.selection || [])].map((id) => doc.get(id)).find((e) => e?.type === 'viewport') || (vps.length === 1 ? vps[0] : null);
  if (!vp) { c.print(vps.length ? t('vp3d.tab.select') : t('vp3d.novp')); return; }
  if (!tabView(c.host, doc)) { c.print(t('vp3d.tab.none')); return; }
  if (!useTabView(doc, c.host, vp.id)) { c.print(t('props.err.vplocked')); return; }
  c.print(t(normView(doc.get(vp.id).view) === 'plan' ? 'vp3d.tab.plan' : 'vp3d.tab.done'));   // straight down is the plan, which leaves CadCraft's own solids out
}, { noRepeat: true, helpKey: 'vp3d.help' });
