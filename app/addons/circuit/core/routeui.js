/* SPDX-License-Identifier: Apache-2.0 */
/**
 * routeui.js — the two commands of core/route.js (MW.134):
 *   CRROUTE    click two or more pins or wires, Enter: the wires between them are drawn
 *   CRREROUTE  the selected wires, or every wire of the nets of the selected parts, are drawn afresh
 * It also remembers, while the add-on runs, what a moved or turned part was joined to, so CRREROUTE can reach its pins again.
 */
import { routeNet, reroute, applyPlan, pickTerminal, noteMoves } from './route.js';
import { readMeta, isWireLayer } from './drawblocks.js';

export function mountRoute(api, { t }) {
  const memory = new WeakMap();   // space → Map pin ref → { mates, at }
  api.drawing.afterChange((doc, ops) => noteMoves(doc, ops, memory));
  const cmd = (name, fn, helpKey) => api.commands.add(name, [], fn, { help: () => t(helpKey) });
  const srcOf = (doc) => ({ map: doc.space, blocks: doc.blocks });

  /** Write the plan and say what happened. */
  function finish(c, plan, label) {
    if (plan.bad) { c.print(t('circuit.route.bad', plan.bad)); return plan; }
    applyPlan(c.doc, plan, label);
    const parts = [];
    if (plan.add.length || !plan.failed.length) parts.push(t('circuit.route.done', { n: plan.add.length }));
    if (plan.failed.length) {
      const list = plan.failed.map((f) => t(f.why === 'cap' ? 'circuit.route.pair.cap' : 'circuit.route.pair', { from: f.from, to: f.to })).join('; ');
      parts.push(t('circuit.route.noway', { n: plan.failed.length, list }));
    }
    c.print(parts.join(' '));
    return plan;
  }

  let last = null;
  cmd('CRROUTE', async (c) => {
    const picked = [];
    const marks = () => picked.map((p) => ({ type: 'circle', cx: p.x, cy: p.y, r: 5 }));
    try {
      for (;;) {
        c.preview(() => marks());
        const p = await c.point(t(picked.length ? 'circuit.route.ask.next' : 'circuit.route.ask.first'), { none: true, options: picked.length ? [api.commands.option('U', t('circuit.draw.opt.undo'))] : [] });
        if (p?.option === 'U') { picked.pop(); continue; }
        if (!p || p.option) break;
        const hit = pickTerminal(srcOf(c.doc), p);
        if (!hit) { c.print(t('circuit.route.nothingthere')); continue; }
        picked.push(hit);
        c.print(t('circuit.route.picked', { what: hit.label ?? t('circuit.route.awire') }));
      }
    } finally { c.preview(null); }
    if (picked.length < 2) { if (picked.length) c.print(t('circuit.route.two')); return; }
    const plan = routeNet(srcOf(c.doc), picked);
    last = plan;
    if (plan.already) { c.print(t('circuit.route.already')); return; }
    finish(c, plan, 'CRROUTE');
  }, 'circuit.route.cmd.route.help');

  cmd('CRREROUTE', async (c) => {
    const doc = c.doc;
    const set = await c.select(t('circuit.route.ask.select'));
    const wireIds = [], partIds = [];
    for (const id of set || []) {
      const e = doc.space.get(id);
      if (!e) continue;
      if ((e.type === 'line' || e.type === 'poly') && isWireLayer(e.layer)) wireIds.push(id);
      else if (e.type === 'insert' && readMeta(doc.blocks.get(e.block))?.role === 'part') partIds.push(id);
    }
    if (!wireIds.length && !partIds.length) { c.print(t('circuit.route.selectnone')); return; }
    const plan = reroute(srcOf(doc), { wireIds, partIds, memory: memory.get(doc.space) });
    last = plan;
    if (plan.nothing && !plan.bad) { c.print(t('circuit.route.nothing')); return; }
    finish(c, plan, 'CRREROUTE');
  }, 'circuit.route.cmd.reroute.help');

  api.onDeactivate(() => { if (globalThis.ccCircuitDrawing) delete globalThis.ccCircuitDrawing.route; });
  if (globalThis.ccCircuitDrawing) globalThis.ccCircuitDrawing.route = { last: () => last };   // for tests
}
