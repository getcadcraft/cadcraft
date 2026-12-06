/* SPDX-License-Identifier: Apache-2.0 */
/**
 * whatcan.js: the Fluid power add-on's entries for the "What can I do here?" bubble (SG-2463; shell: assets/js/app-whatcan.js, dev builds with the "whatcan" flag).
 * Registered through window.ccWhatCan when the shell has put it on the page (a build without it: nothing happens). Every entry runs a command or action
 * the add-on already has (FPPART, FPLINE, FPPILOT, FPEXAMPLE, FPCHECK, FPRUN, FPLIVE, the Results palette) or, with the Fluid power 3D add-on on, its own
 * "Send circuit to 3D" (window.ccFluid3dCad). "Run" and "Check" need a drawn circuit and offer an example when there is none.
 * ctx = the add-on's own ctx (main.js); handles = its palettes.
 */
import { EXAMPLES } from './core/examples.js';

export function registerWhatCan(ctx, handles) {
  const t = ctx.t;
  const W = () => (typeof window !== 'undefined' ? window.ccWhatCan : null);
  const part = (c) => c.selection.some((s) => s && s.kind === 'fluidpart');
  const free = (c) => !c.selection.length;
  const here = (c) => free(c) || part(c) || c.selection.some((s) => s && (s.kind === 'line' || s.kind === 'poly'));
  const drawn = () => { try { return ctx.read().circuit.parts.length > 0; } catch { return false; } };
  const example = { label: t('fluidpower.wc.offer.example'), run: () => ctx.actions.example(EXAMPLES[0].id) };
  const needCircuit = () => (drawn() ? null : { missing: t('fluidpower.wc.missing.circuit'), offer: example });
  const have = () => !!ctx.store.ours();
  const fresh = () => { const o = ctx.store.ours(); return !!o && !o.stale; };
  const runIt = { label: t('fluidpower.wc.offer.run'), run: () => ctx.actions.run() };
  const e = (id, group, run, extra = {}) => ({ id: 'fp.' + id, module: 'fluidpower', group: t('fluidpower.wc.group.' + group), label: t('fluidpower.wc.' + id + '.label'), desc: t('fluidpower.wc.' + id + '.desc'), keywords: t('fluidpower.wc.' + id + '.keywords'), run, ...extra });
  const entries = [
    e('part', 'draw', () => ctx.cmd('FPPART'), { when: here }),
    e('line', 'draw', () => ctx.cmd('FPLINE'), { when: here }),
    e('pilot', 'draw', () => ctx.cmd('FPPILOT'), { when: here }),
    e('example', 'draw', () => ctx.actions.example(EXAMPLES[0].id), { when: free }),
    e('check', 'run', () => ctx.cmd('FPCHECK'), { when: here, needs: needCircuit }),
    e('run', 'run', () => ctx.cmd('FPRUN'), { when: here, needs: needCircuit }),
    e('results', 'run', () => { if (handles.results && handles.results.show) handles.results.show(); }, { when: here, needs: () => (have() ? null : { missing: t('fluidpower.wc.missing.result'), offer: drawn() ? runIt : example }) }),
    e('live', 'run', () => ctx.cmd('FPLIVE'), { when: here, needs: () => (fresh() ? null : { missing: have() ? t('fluidpower.wc.missing.fresh') : t('fluidpower.wc.missing.result'), offer: drawn() ? runIt : example }) }),
  ];
  const f3 = () => (typeof window !== 'undefined' ? window.ccFluid3dCad : null);
  const to3d = (withRun) => () => f3() && f3().send(withRun);
  const entries3 = [
    { id: 'fp.to3d', module: 'fluidpower3d', group: t('fluidpower.wc.group.3d'), label: t('fluidpower.wc.to3d.label'), desc: t('fluidpower.wc.to3d.desc'), keywords: t('fluidpower.wc.to3d.keywords'), when: here, needs: needCircuit, run: to3d(false) },
    { id: 'fp.to3d.run', module: 'fluidpower3d', group: t('fluidpower.wc.group.3d'), label: t('fluidpower.wc.to3drun.label'), desc: t('fluidpower.wc.to3drun.desc'), keywords: t('fluidpower.wc.to3drun.keywords'), when: here, needs: needCircuit, run: to3d(true) },
  ];
  let off = [];
  const go = () => {
    const w = W();
    if (!w || off.length) return off.length > 0;
    off = [w.register(entries, { moduleLabel: t('fluidpower.wc.module') }), w.register(entries3, { moduleLabel: t('fluidpower.wc.module3d') })];
    return true;
  };
  if (!go()) addEventListener('cc-whatcan-ready', go, { once: true });
  return () => { removeEventListener('cc-whatcan-ready', go); for (const f of off.splice(0)) f(); };
}
