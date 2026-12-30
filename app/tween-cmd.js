/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tween-cmd.js — TWEEN (0.12 DC.131): N curves in between two picked curves. The engine is the shared cc-nurbs library's tween.js
 * (nurbs/tween.js, synced from lib/nurbs); tween.js here turns drawing objects into curves and back.
 *   TWEEN (TW)   first curve, second curve, the number of curves in between; options Match (parameter or arc length) and Refit
 *                (fewer control points within a tolerance). The new curves are splines on the first curve's layer; both curves stay.
 */
import { t } from './i18n.js';
import { colorFields } from './book-color.js';   // FX.860: a new object made from another takes its color book name too
import { commandRegistry } from './commands.js';
import { tweenObjects } from './tween.js';
import { MAX_COUNT } from './nurbs/tween.js';

const def = commandRegistry.add, opt = commandRegistry.option;
const kw = (r, d) => (r && typeof r === 'object' ? r.option : r) || d;
const fmt = (x) => String(Number(Number(x).toPrecision(4)));

def('TWEEN', ['TW'], async (c) => {
  const S = c.engine;
  const pickOne = async (key, not) => {
    for (;;) {
      const pick = await c.entity(t(key));
      if (!pick || pick.option) return null;
      const e = c.doc.get(pick.id ?? pick);
      if (!e) continue;
      if (not && e.id === not.id) { c.print(t('tween.err.same')); continue; }
      return e;
    }
  };
  const a = await pickOne('tween.first');
  if (!a) return;
  const b = await pickOne('tween.second', a);
  if (!b) return;
  let count = Number.isInteger(S.tweenCount) && S.tweenCount >= 1 ? S.tweenCount : 3;
  let match = S.tweenMatch === 'length' ? 'length' : 'param', refit = !!S.tweenRefit, tol = S.tweenTol > 0 ? S.tweenTol : 0;
  for (;;) {
    const v = await c.number(t('tween.count', { match: t('tween.match.' + match), refit: t(refit ? 'opt.yes' : 'opt.no') }), { default: count, options: [opt('M', t('tween.match.option')), opt('R', t('tween.refit.option'))] });
    if (v && typeof v === 'object' && v.option === 'M') {
      match = kw(await c.keyword(t('tween.match.ask'), { options: [opt('P', t('tween.match.param')), opt('L', t('tween.match.length'))], default: match === 'length' ? 'L' : 'P' }), 'P') === 'L' ? 'length' : 'param';
      continue;
    }
    if (v && typeof v === 'object' && v.option === 'R') {
      refit = kw(await c.keyword(t('tween.refit.ask'), { options: [opt('Y', t('opt.yes')), opt('N', t('opt.no'))], default: refit ? 'Y' : 'N' }), 'N') === 'Y';
      if (refit) { const x = await c.distance(t('tween.refit.tol'), { default: tol > 0 ? tol : 0.01 }); if (typeof x === 'number' && x > 0) tol = x; }
      continue;
    }
    if (typeof v === 'number') {
      if (!Number.isInteger(v) || v < 1 || v > MAX_COUNT) { c.print(t('tween.err.count', { max: MAX_COUNT })); continue; }
      count = v;
    }
    break;
  }
  S.tweenCount = count; S.tweenMatch = match; S.tweenRefit = refit; S.tweenTol = tol;
  const r = tweenObjects(a, b, count, { match, refit, tol: tol > 0 ? tol : 0 });
  if (r.error) {
    c.print(r.error === 'nurbs.err.tween_count' ? t('tween.err.count', { max: MAX_COUNT }) : r.error === 'type' ? t('tween.err.type') : r.error === 'degree' ? t('tween.err.degree') : t('tween.err.other', { code: r.error }));
    return;
  }
  c.doc.change('TWEEN', () => { for (const s of r.splines) c.doc.add({ ...s, layer: a.layer, ...colorFields(a), ...(a.lt ? { lt: a.lt } : {}), ...(a.lw !== undefined ? { lw: a.lw } : {}) }); });
  c.print(t('tween.made', { n: r.splines.length, how: t('tween.how.' + r.match) }) + (r.reversed ? ' ' + t('tween.turned') : '') + (r.deviation > 0 ? ' ' + t('tween.dev', { d: fmt(r.deviation) }) : ''));
}, { help: () => t('tween.help') });
