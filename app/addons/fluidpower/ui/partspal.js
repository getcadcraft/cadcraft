/* SPDX-License-Identifier: Apache-2.0 */
/**
 * partspal.js: the Parts palette (FX.760): every part type of the engine's catalogue by family (hydraulic, pneumatic) and group (supply, valves, actuators,
 * lines and accessories), the Line and Net name tools, and the example circuits. One click starts FPPART with that type; a double-click keeps placing.
 */
import { h, icon, tip } from './dom.js';
import { EXAMPLES } from '../core/examples.js';

/** the group of each part type in the palette */
export const GROUP_OF = {
  tank: 'supply', primemover: 'supply', pump: 'supply', accumulator: 'supply', airsupply: 'supply', reservoir: 'supply', exhaust: 'supply',
  valve22: 'valves', valve32: 'valves', valve42: 'valves', valve43: 'valves', valve52: 'valves', relief: 'valves', reducer: 'valves', regulator: 'valves', quickexhaust: 'valves', check: 'valves', orifice: 'valves', flowcontrol1: 'valves',
  cylinder2: 'actuators', cylinder1: 'actuators', motor: 'actuators',
  line: 'lines', filter: 'lines', flowmeter: 'lines', gauge: 'lines',
};
export const GROUPS = ['supply', 'valves', 'actuators', 'lines'];
export const FAMILIES = [['hydraulic', 'oil'], ['pneumatic', 'air']];

export function mountPartsPalette(ctx) {
  const { t, PARTS, api } = ctx;
  const btns = new Map();
  const paint = (st) => { for (const [type, bs] of btns) for (const b of bs) { const on = !!st && st.type === type; b.setAttribute('aria-pressed', String(on)); b.classList.toggle('is-many', on && st.many); } };
  const info = h('div', { class: 'fp-info fp-note', 'data-fp-info': '1', role: 'status' });
  const showInfo = (type) => {
    info.textContent = '';
    if (!type) { info.append(h('span', { text: t('fluidpower.pal.parts.info') })); return; }
    const def = PARTS[type];
    info.append(h('strong', { text: t('fluidpower.part.' + type) }), h('div', { text: t('fluidpower.pal.parts.ports', { ports: def.ports.map((p) => p.name + (p.domain === 'shaft' ? ' (' + t('fluidpower.pal.parts.shaft') + ')' : '')).join(', '), media: def.media.map((m) => t('fluidpower.medium.' + m)).join(', ') }) }), h('div', { text: def.limits || '' }));
  };
  showInfo(null);
  const partBtn = (type) => {
    const b = h('button', { type: 'button', class: 'fp-btn btn-line btn-xs-cc', 'aria-pressed': 'false', 'data-fp-part': type, text: t('fluidpower.part.' + type) });
    tip(b, t('fluidpower.pal.part.tip', { part: t('fluidpower.part.' + type) }));
    b.addEventListener('click', (e) => { showInfo(type); const d = ctx.drawing(); if (d) d.parts.start(type, { many: e.detail >= 2 }); });
    b.addEventListener('mouseenter', () => showInfo(type)); b.addEventListener('focus', () => showInfo(type));
    if (!btns.has(type)) btns.set(type, []); btns.get(type).push(b);
    return b;
  };
  const fold = (label, kids, { open = false, key = '' } = {}) => {
    const d = h('details', { class: 'fp-fold', 'data-fp-fold': key }, [h('summary', {}, [h('span', { text: label }), icon('chevron-right')]), h('div', { class: 'fp-foldbody' }, kids)]);
    if (open) d.open = true;
    return d;
  };
  const families = FAMILIES.map(([fam, medium]) => {
    const inner = GROUPS.map((g) => {
      const types = Object.keys(PARTS).filter((ty) => GROUP_OF[ty] === g && PARTS[ty].media.includes(medium));
      if (!types.length) return null;
      return h('div', { 'data-fp-group': fam + '-' + g }, [h('div', { class: 'fp-note', text: t('fluidpower.group.' + g) }), h('div', { class: 'fp-row' }, types.map(partBtn))]);
    }).filter(Boolean);
    return fold(t('fluidpower.family.' + fam), inner, { open: fam === 'hydraulic', key: fam });
  });
  const tool = (key, run, id, tipKey) => { const b = h('button', { type: 'button', class: 'fp-btn btn-line btn-xs-cc', 'data-fp-tool': id, text: t(key) }); tip(b, t(tipKey)); b.addEventListener('click', run); return b; };
  const tools = h('div', { class: 'fp-row' }, [
    tool('fluidpower.pal.line', () => ctx.cmd('FPLINE'), 'line', 'fluidpower.pal.line.tip'),
    tool('fluidpower.pal.pilot', () => ctx.cmd('FPPILOT'), 'pilot', 'fluidpower.pal.pilot.tip'),
    tool('fluidpower.pal.name', () => ctx.cmd('FPNAME'), 'name', 'fluidpower.pal.name.tip'),
  ]);
  const files = h('div', { class: 'fp-row' }, [
    tool('fluidpower.pal.new', () => ctx.actions.newDrawing(), 'new', 'fluidpower.pal.new.tip'),
  ]);
  const sel = h('select', { class: 'fp-select field-cc', 'data-fp-example': 'select', 'aria-label': t('fluidpower.pal.example.label') }, EXAMPLES.map((e) => h('option', { value: e.id, text: t('fluidpower.example.' + e.id) })));
  const go = tool('fluidpower.pal.example.place', () => ctx.actions.example(sel.value), 'example', 'fluidpower.pal.example.tip');
  const examples = fold(t('fluidpower.pal.examples'), [h('p', { class: 'fp-note', text: t('fluidpower.pal.examples.note') }), h('div', { class: 'fp-row' }, [sel, go])], { open: true, key: 'examples' });
  const stat = h('p', { class: 'fp-status', role: 'status', 'data-fp-status': 'parts' });
  const d = ctx.drawing();
  const offs = [];
  if (d && d.parts) offs.push(d.parts.onChange(paint));
  const say = (s) => { stat.textContent = s; };
  const el = h('div', { class: 'fp-pal', 'data-fp-pal': 'parts' }, [h('p', { class: 'fp-note', text: t('fluidpower.pal.parts.hint') }), files, tools, examples, ...families, info, stat]);
  return { el, say, showInfo, paint, dispose() { for (const f of offs) f(); } };
}
