/* SPDX-License-Identifier: Apache-2.0 */
/**
 * wipeout-cmd.js — WIPEOUT (0.14 MW.337): a blank area that hides what is drawn under it. The rules are in wipeout.js; walk.js draws
 * it, plot.js prints it, dwg-save.js and dxf2000.js keep it. Registered through commands.js's registry when imported (cadcraft.js).
 *
 *   WIPEOUT   pick the corners (Enter closes it) · Polyline: turn a closed polyline into one (arcs become short straight sides; the
 *             polyline can be erased) · Frames: shown and plotted, shown but not plotted, hidden (the drawing's setting)
 *
 * A wipeout is a closed polyline marked `wipeout`, so it moves, rotates, scales, mirrors, copies and erases like one, its corners are
 * its grips (add and remove a corner as for a polyline), and the draw order commands work on it.
 */
import { t } from './i18n.js';
import { colorFields } from './book-color.js';   // FX.860: a new object made from another takes its color book name too
import { commandRegistry } from './commands.js';
import { flatten, frameMode, setWipeFrame } from './wipeout.js';

const opt = commandRegistry.option;
const kw = (k, d) => (k && k.option) || (typeof k === 'string' ? k : d);
const FRAME_KEYS = { P: 1, S: 2, H: 0 };

async function askFrames(c) {
  const now = frameMode(c.doc);
  const cur = now === 1 ? 'P' : now === 2 ? 'S' : 'H';
  const k = kw(await c.keyword(t('wipeout.frames.ask', { now: t('wipeout.frames.' + cur) }), { options: [opt('P', t('wipeout.frames.P')), opt('S', t('wipeout.frames.S')), opt('H', t('wipeout.frames.H'))], default: cur }), cur);
  if (!(k in FRAME_KEYS)) return;
  c.print(t(setWipeFrame(c.doc, FRAME_KEYS[k]) ? 'wipeout.frames.done' : 'wipeout.frames.same', { mode: t('wipeout.frames.' + k) }));
  c.host.redraw?.();   // the frames show or go at once
}

function make(c, pts, from = null) {
  const base = from ? { layer: from.layer, ...colorFields(from) } : { layer: c.doc.current.layer, color: c.doc.current.color, ...c.doc.currentStyle() };
  return { ...base, type: 'poly', closed: true, wipeout: true, pts: pts.map((p) => ({ x: p.x, y: p.y, b: 0 })) };
}

commandRegistry.add('WIPEOUT', ['WIPE'], async (c) => {
  const pts = [];
  for (;;) {
    const first = !pts.length;
    c.preview((cur) => (pts.length ? [{ type: 'poly', closed: pts.length >= 2, pts: [...pts, cur].map((p) => ({ x: p.x, y: p.y, b: 0 })) }] : []));
    const p = await c.point(t(first ? 'wipeout.first' : 'wipeout.next'), { none: !first, base: first ? undefined : pts[pts.length - 1], options: first ? [opt('P', t('wipeout.opt.polyline')), opt('F', t('wipeout.opt.frames'))] : [] });
    if (!p) break;   // Enter: close it
    if (p.option === 'F') { await askFrames(c); return; }
    if (p.option === 'P') { await fromPolyline(c); return; }
    if (typeof p.x !== 'number') continue;
    if (pts.length && Math.hypot(p.x - pts[pts.length - 1].x, p.y - pts[pts.length - 1].y) < 1e-12) continue;   // the same point twice
    pts.push({ x: p.x, y: p.y });
  }
  if (pts.length < 3) { if (pts.length) c.print(t('wipeout.few')); return; }
  c.add(make(c, pts));
  c.print(t('wipeout.done', { n: pts.length }));
}, { help: () => t('wipeout.help') });

async function fromPolyline(c) {
  for (;;) {
    const pick = await c.entity(t('wipeout.pick'));
    if (!pick) return;
    const e = c.doc.get(pick.id);
    if (!e || e.type !== 'poly' || e.wipeout || !c.doc.editable(e) || e.pts.length < 3 || (!e.closed && Math.hypot(e.pts[0].x - e.pts[e.pts.length - 1].x, e.pts[0].y - e.pts[e.pts.length - 1].y) > 1e-9)) { c.print(t('wipeout.notclosed')); continue; }
    const k = kw(await c.keyword(t('wipeout.erase'), { options: [opt('Y', t('opt.yes')), opt('N', t('opt.no'))], default: 'Y' }), 'Y');
    const pts = flatten(e.pts, true);
    if (!e.closed && pts.length > 3) pts.pop();   // an open polyline whose last point is its first
    const made = make(c, pts, e);
    c.doc.change('WIPEOUT', () => { c.doc.add(made); if (k === 'Y') c.doc.remove(e.id); });
    c.print(t('wipeout.done', { n: pts.length }));
    return;
  }
}
