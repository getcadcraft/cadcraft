/* SPDX-License-Identifier: Apache-2.0 */
/**
 * leader-cmd.js — LEADER (LEAD) (MW.1204): click the arrowhead's tip, the bends and the last point, Enter; then the note
 * (Enter again = no note). Options before the note: Format (arrow or none, straight or spline) and Undo (the last point).
 *
 * The object is a multileader with no landing and no style, marked `legacy: true` (leader.js): the readers make no other kind
 * of leader object, so the one a LEADER draws and the one a file brings are the same thing. The note sits beside the last point,
 * on the side the last segment runs toward. Sizes come from the current dimension style, as a dimension takes them.
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { mleaderHooks, leaderGeometry } from './leader.js';
import { layerForNew } from './kind-layers.js';
import { tolHooks } from './fcf-hooks.js';   // MW.1342

const def = commandRegistry.add, opt = commandRegistry.option;
const P = (p) => ({ x: p.x, y: p.y });

def('LEADER', ['LEAD', 'QLEADER', 'LE'], async (c) => {
  const E = c.engine, given = !!E.ahead?.().length;   // a routine or a script answers
  const quick = given && (!E.ahead.button || E.ahead().some((a) => a && a !== '\\')) && /(^|[._'])(QLEADER|LE)$/.test(String(E.invoked || ''));   // then QLEADER takes three points at most, and a text width before the note
  const dim = c.doc.current.dim, k = dim.scale || 1;
  E.leaderFmt ??= { arrow: true, spline: false };
  const fmt = E.leaderFmt, pts = [];
  let asFrame = false;   // MW.1342: the annotation is a feature control frame, not a note
  const make = (list, s = '') => {
    const last = list[list.length - 1], prev = list[list.length - 2] || last;
    return {
      type: 'mleader', layer: layerForNew(c.doc, 'leader'), color: c.doc.current.color, ...c.doc.currentStyle(),
      pts: list.map(P), dir: last.x >= prev.x ? 1 : -1, s, h: dim.txt * k, legacy: true,
      st: { asz: dim.asz * k, dogleg: 0, gap: (dim.gap ?? 0.625) * k, ...(fmt.arrow ? {} : { arrow: 'NONE' }) },
      ...(fmt.spline ? { curve: true } : {}),
    };
  };
  for (;;) {
    const first = pts.length === 0;
    if (quick && pts.length === 3) break;
    c.preview((cur) => (pts.length ? [make([...pts, cur])] : []));
    const p = await c.point(t(first ? 'cmd.leader.tip' : 'cmd.leader.next'), {
      base: pts[pts.length - 1], none: pts.length >= 2,
      options: [opt('F', t('cmd.leader.format')), ...(pts.length ? [opt('U', t('cmd.leader.undo'))] : []), ...(tolHooks.content ? [opt('T', t('cmd.tol.option'))] : []), ...(given && pts.length > 1 ? [{ key: 'A', label: 'Annotation', en: 'Annotation' }] : [])],
    });
    c.preview(null);
    if (!p || p.option === 'A') break;   // Enter: the points are done
    if (p.option === 'U') { pts.pop(); continue; }
    if (p.option === 'T') { asFrame = true; c.print(t('cmd.tol.leader.on')); continue; }
    if (p.option === 'F') {
      const a = (await c.string(t('cmd.leader.arrow'), { default: fmt.arrow ? 'A' : 'N' })).trim().toUpperCase();
      if (a.startsWith('A')) fmt.arrow = true; else if (a.startsWith('N')) fmt.arrow = false;
      const l = (await c.string(t('cmd.leader.line'), { default: fmt.spline ? 'S' : 'T' })).trim().toUpperCase();
      if (l.startsWith('S')) fmt.spline = true; else if (l.startsWith('T')) fmt.spline = false;
      continue;
    }
    if (pts.length && Math.hypot(p.x - pts[pts.length - 1].x, p.y - pts[pts.length - 1].y) < 1e-12) { c.print(t('cmd.leader.same')); continue; }
    pts.push(P(p));
  }
  if (pts.length < 2) { c.print(t('cmd.leader.few')); return; }
  const e = make(pts), width = quick ? await c.distance(t('cmd.leader.width'), { default: 0 }) : 0;
  if (given && !quick && E.ahead?.()[0] === '' && /^_?(N|NONE|M|MTEXT|T|TOLERANCE)$/i.test(E.ahead()[1]) && (await c.string(t('cmd.leader.note'), { raw: true })) === '') {   // the options after an empty first line
    const k = await c.keyword(t('cmd.leader.annotation'), { options: [{ key: 'N', label: 'None' }, { key: 'M', label: 'Mtext' }, { key: 'T', label: 'Tolerance' }], default: 'M' }), key = k?.option || k;
    if (key === 'N') { c.add(e); c.print(t('cmd.leader.nonote')); return; }
    if (key === 'T') asFrame = true;
  }
  if (asFrame) { const tol = await tolHooks.content?.(c); if (tol) { c.add({ ...e, tol }); c.print(t('cmd.leader.done')); return; } c.add(e); c.print(t('cmd.leader.nonote')); return; }
  const textPart = leaderGeometry({ ...e, s: ' ' }).find((x) => x.type === 'text');
  const r = mleaderHooks.words ? await mleaderHooks.words(c, { ...textPart, s: '', layer: e.layer, color: e.color }) : null;
  const s = r ? String(r.s ?? '') : '';
  c.add({ ...e, s, ...(r && r.h > 0 ? { h: r.h } : {}), ...(r?.ww > 0 ? { ww: r.ww } : width > 0 ? { ww: width } : {}) });
  c.print(t(s.trim() ? 'cmd.leader.done' : 'cmd.leader.nonote'));
}, { helpKey: 'cmd.leader.help' });
