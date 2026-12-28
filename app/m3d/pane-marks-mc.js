/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pane-marks-mc.js — 0.17 RH.1: the marks of the other views of a four-view window. The axes, the guide lines and the tint of
 * selected faces are part of the 3-D scene, so every view has them already. What the live view draws on its 2-D overlay is drawn
 * here on each other view, by that view's own camera: guide points and the current selection. No tool previews, hover or
 * pointer marks: those belong to the view the pointer is in.
 *
 * A large selection costs as much in each view as in the live one, so a view's picture of it is kept and copied until the model,
 * the selection or that view's camera changes.
 *
 *   drawPaneMarks(view, cam, g)   view: the View3D · cam: the pane's camera, sized like the live view · g: the pane canvas's context
 */
const KEEP_FROM = 200;   // selected things; under this the marks are drawn again every time
const kept = new WeakMap();   // pane canvas → { key, layer }

export function drawPaneMarks(view, cam, g) {
  const u = view.ui();
  if (u.present) return;   // presentation view: the model only, as in the live view
  if (u.sel.length <= KEEP_FROM) { paint(view, cam, g, u); return; }
  // view.builtFor names the model's version, the open group, the selection and the colors; view.sceneStamp() adds a moved joint and
  // a mesh or curve being edited; the rest is what both leave out
  const key = JSON.stringify([view.builtFor, view.sceneStamp(), cam.toJSON(), view.w, view.h, g.canvas.width, g.canvas.height, u.anchor, u.guidesOn !== false,
    view.handleByTag, view.model.tags, view.model.units]);
  let k = kept.get(g.canvas);
  if (!k) kept.set(g.canvas, k = { key: '', layer: document.createElement('canvas') });
  if (k.key !== key) {
    k.layer.width = g.canvas.width; k.layer.height = g.canvas.height;   // this also clears it
    paint(view, cam, k.layer.getContext('2d'), u);
    k.key = key;
  }
  g.drawImage(k.layer, 0, 0);
}

function paint(view, cam, g, u) {
  const ctx = view.model.context(u.path) || view.model.context([]);
  const own = view.cam;
  g.save();
  view.cam = cam;   // the view's own drawing helpers (seg, cross, drawSel) read view.cam
  try {
    g.setTransform(g.canvas.width / view.w, 0, 0, g.canvas.height / view.h, 0, 0);
    const vp = cam.viewProj();
    const line = (a, b, color, width = 1.5, dash = null) => {
      const s = view.seg(a, b, vp);
      if (!s) return;
      g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash || []);
      g.beginPath(); g.moveTo(s[0][0], s[0][1]); g.lineTo(s[1][0], s[1][1]); g.stroke();
    };
    if (u.guidesOn !== false) for (const gp of view.model.guides.values()) if (gp.kind === 'point') view.cross(g, cam.project(gp.p, vp), view.c.ink2);
    view.drawSel(g, u.sel, ctx, line, view.c.sel, 2.5, false, true);
    // the Line up card's one shape that stays, as in the live view
    if (u.anchor != null) view.drawSel(g, [{ t: 'i', id: u.anchor }], ctx, (a, b, color) => line(a, b, color, 3.5), view.c.magenta || view.c.section, 3.5);
  } finally {
    view.cam = own;
    g.restore();
  }
}
