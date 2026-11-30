/* SPDX-License-Identifier: Apache-2.0 */
/**
 * bconstruct-cmd.js — BCONSTRUCTION (0.12 ORS2.9): mark objects in the block editor as construction geometry, or make them ordinary again.
 *   BCONSTRUCTION (BCONS)   select objects (the selection is used when there is one), then Construction (default) or Normal
 * The engine is bconstruct.js. Only inside the block editor (BEDIT).
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { planConstruction } from './bconstruct.js';

const def = commandRegistry.add;

def('BCONSTRUCTION', ['BCONS'], async (c) => {
  const doc = c.doc;
  if (!doc.blockEdit) { c.print(t('bconstr.needs_editor')); return; }
  const pre = [...c.host.selection].filter((id) => doc.get(id));
  const ids = pre.length ? new Set(pre) : await c.select(t('bconstr.select'));
  if (!ids || !ids.size) return;
  const how = (await c.string(t('bconstr.how', { default: '<Construction>' }), { default: 'C' })).trim().toUpperCase();
  const on = !how.startsWith('N');
  const plan = planConstruction(doc.entities, ids, on);
  if (!plan.length) { c.print(t(on ? 'bconstr.already' : 'bconstr.none_marked')); return; }
  doc.change('BCONSTRUCTION', () => { for (const u of plan) doc.update(u.id, u.entity); });
  c.print(t(on ? 'bconstr.done' : 'bconstr.undone', { n: plan.length }));
  c.host.redraw?.();
}, { noRepeat: true, help: () => t('bconstr.help') });
