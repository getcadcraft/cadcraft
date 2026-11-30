/* SPDX-License-Identifier: Apache-2.0 */
/**
 * selectpoly-cmd.js — ORS3.5: WP and CP at "Select objects". Called by Engine.selectOption (commands.js) for the keys WP and CP.
 * Asks for the corners (U undoes one, Enter closes the polygon), picks with the lasso's tests, and keeps the polygon as a
 * selection window so STRETCH treats a CP as its crossing polygon (the `{ poly }` windows STRETCH already reads).
 */
import { t } from './i18n.js';
import { polyHits, polyKind } from './selectpoly.js';

/** → true (handled). `take(ids)` adds or removes and prints the count; `undoOpt` makes the Undo option for c.point. */
export async function polygonSelect(engine, key, set, remove, take, undoOpt) {
  const c = engine.c, doc = engine.doc, host = engine.host;
  const kind = polyKind(key);
  if (!kind) return false;
  const pts = [];
  for (;;) {
    const last = pts[pts.length - 1];
    c.preview((cur) => (pts.length ? [{ type: 'poly', closed: pts.length > 1, pts: [...pts, cur].map((p) => ({ x: p.x, y: p.y, b: 0 })) }] : []));
    const p = await c.point(pts.length ? t('sel.poly.next') : t(kind === 'window' ? 'sel.wpoly.first' : 'sel.cpoly.first'), { base: last, none: true, options: pts.length ? [undoOpt('U', t('opt.undo'))] : [] });
    if (!p) break;
    if (p.option === 'U') { pts.pop(); continue; }
    pts.push({ x: p.x, y: p.y });
  }
  if (pts.length < 3) { host.print(t('sel.poly.few')); return true; }
  const list = doc.all().filter((e) => doc.editable(e));
  const ids = host.pickLasso ? host.pickLasso(pts, kind) : polyHits(list, pts, key, doc.blocks);
  take(ids);
  if (!remove) (set.windows ||= []).push({ poly: pts.map((p) => ({ x: p.x, y: p.y })) });
  return true;
}
