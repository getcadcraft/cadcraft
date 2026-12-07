/* SPDX-License-Identifier: Apache-2.0 */
/**
 * geomclean-cmd.js — CLEANUP (MW.25): find ends that almost meet and lines that are almost level, plumb, parallel or square.
 * With the window (geomclean-ui.js) CLEANUP opens it; without (a script, a test) it lists on the command line:
 *   CLEANUP   Gap / Angle / Kinds, then List (Enter) or Fix all
 * The settings last for the session. Looking changes nothing; Fix all is one undo step. The engine is geomclean.js.
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { scanGeometry, planGeomClean, applyGeomClean, defaultTolerances, KINDS, MAX_ANGLE } from './geomclean.js';

const def = commandRegistry.add, opt = commandRegistry.option;
const num = (n) => String(Number(Number(n).toPrecision(6)));

export function countsByKind(findings) {
  const c = {};
  for (const f of findings) c[f.kind] = (c[f.kind] || 0) + 1;
  return c;
}

def('CLEANUP', [], async (c) => {
  if (c.host.geomClean) { c.host.geomClean(); return; }
  const S = (c.engine.geomClean ??= { gap: null, angle: null, kinds: new Set(KINDS) });
  let go = null;
  for (;;) {
    const d = defaultTolerances(c.doc);
    c.print(t('geomclean.now', { gap: num(S.gap ?? d.gap), angle: num(S.angle ?? d.angle), kinds: [...S.kinds].map((k) => t('geomclean.kind.' + k)).join(', ') }));
    const k = await c.keyword(t('geomclean.prompt'), { options: [opt('G', t('geomclean.opt.gap')), opt('A', t('opt.angle')), opt('K', t('geomclean.opt.kinds')), opt('F', t('geomclean.opt.fixall'))], none: true });
    const key = k?.option || k;
    if (!key) { go = 'list'; break; }
    if (key === 'F') { go = 'fix'; break; }
    if (key === 'G' || key === 'A') {
      const v = await c.number(t(key === 'G' ? 'geomclean.gap' : 'geomclean.angle'), { default: key === 'G' ? S.gap ?? d.gap : S.angle ?? d.angle });
      if (typeof v === 'number' && Number.isFinite(v) && v > 0 && (key === 'G' || v <= MAX_ANGLE)) S[key === 'G' ? 'gap' : 'angle'] = v; else c.print(t('geomclean.bad', { max: MAX_ANGLE }));
    } else if (key === 'K') {
      const r = await c.keyword(t('geomclean.kinds.prompt'), { options: [...KINDS.map((x) => opt(x.slice(0, 2).toUpperCase(), x)), opt('A', 'All')], none: true });
      const p = r?.option || r;
      if (p === 'A') S.kinds = new Set(KINDS);
      else if (p) { const kind = KINDS.find((x) => x.slice(0, 2).toUpperCase() === p); if (kind) { if (S.kinds.has(kind)) S.kinds.delete(kind); else S.kinds.add(kind); if (!S.kinds.size) S.kinds = new Set(KINDS); } }
    }
  }
  const scan = scanGeometry(c.doc, null, { gap: S.gap, angle: S.angle, kinds: [...S.kinds] });
  const counts = countsByKind(scan.findings), nc = scan.notChecked;
  if (!scan.findings.length) c.print(t('geomclean.none', { looked: scan.looked }));
  else c.print(t('geomclean.found', { n: scan.findings.length, list: KINDS.filter((k) => counts[k]).map((k) => counts[k] + ' ' + t('geomclean.kind.' + k)).join(', ') }));
  const skipTxt = [nc.splines + nc.ellipses ? t('geomclean.nc.curves', { n: nc.splines + nc.ellipses }) : '', nc.blocks ? t('geomclean.nc.blocks', { n: nc.blocks }) : '', nc.linked ? t('geomclean.nc.linked', { n: nc.linked }) : ''].filter(Boolean).join(', ');
  if (skipTxt) c.print(t('geomclean.nc', { list: skipTxt }));
  const locked = scan.findings.filter((f) => f.locked).length;
  if (locked) c.print(t('geomclean.locked', { n: locked }));
  if (go === 'fix' && scan.findings.length) {
    const plan = planGeomClean(c.doc, scan.findings, {}, { gap: scan.gap });
    const n = applyGeomClean(c.doc, plan, 'CLEANUP');
    c.print(t('geomclean.fixed', { n: plan.fixed.length, left: plan.skipped.length, changed: n }));
    c.host.redraw?.();
  }
}, { noRepeat: true, keepSelection: true, help: () => t('geomclean.help') });
