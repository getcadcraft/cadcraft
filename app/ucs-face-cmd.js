/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ucs-face-cmd.js — UCS Face (MW.280): click a flat face of a solid on the 3D tab, then Next / Xflip / Yflip or Enter.
 * commands.js's UCS calls it. The 3D tab hands the click over (ws3d-core.js, input mode 'face'); no DOM here.
 *
 *   ucsFace(c, { opt }) → true when a UCS was set
 */
import { setUcs } from './ucs.js';
import { flipFrame, frameShadow } from './ucs-face.js';
import { t } from './i18n.js';

export async function ucsFace(c, { opt }) {
  const ws = c.host.ws3d;
  if (!ws?.active) { c.print(t('cmd.ucs.face.where')); return false; }
  try {
    let face = null;
    while (!face) {
      const v = await c.string(t('cmd.ucs.face.pick'), { raw: true, ws: 'face' });
      if (v?.face) face = v.face;
      else if (!String(v ?? '').trim()) return false;
      else c.print(t('cmd.ucs.face.click'));
    }
    let i = 0, fx = false, fy = false;
    for (;;) {
      const at = face.at(i);
      let f = at.frame;
      if (fx) f = flipFrame(f, 'x');
      if (fy) f = flipFrame(f, 'y');
      ws.facePreview = { frame: f, segs: at.segs };
      ws.invalidate();
      const k = await c.keyword(t('cmd.ucs.face.ask'), { options: [opt('N', 'Next'), opt('X', 'Xflip'), opt('Y', 'Yflip')], default: t('cmd.ucs.face.accept') });
      if (k?.option === 'N') { if (face.count < 2) c.print(t('cmd.ucs.face.no_next')); else { i = (i + 1) % face.count; fx = fy = false; } continue; }
      if (k?.option === 'X') { fx = !fx; continue; }
      if (k?.option === 'Y') { fy = !fy; continue; }
      setUcs(c.doc, { ...frameShadow(f), frame: f });
      return true;
    }
  } finally {
    ws.facePreview = null;
    ws.clearFaceHover?.();
  }
}
