/* SPDX-License-Identifier: Apache-2.0 */
/**
 * fillmode-cmd.js — ORS2.6: FILL and FILLMODE. The engine is fillmode.js.
 *   FILL        Enter mode [ON/OFF] <current>: on or off, one undo step
 *   FILLMODE    the same as a number: 1 = on, 0 = off (what a script or a typed variable name would use)
 * The drawing redraws at once; the setting is saved in the file header and followed by the display, picking and plots.
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { fillOn, setFill } from './fillmode.js';

const def = commandRegistry.add, opt = commandRegistry.option;

def('FILL', [], async (c) => {
  const now = fillOn(c.doc);
  const r = await c.keyword(t('fill.prompt'), { options: [opt('ON', 'ON'), opt('OF', 'OFF')], default: now ? 'ON' : 'OFF' });
  const k = r === null || r === undefined ? (now ? 'ON' : 'OFF') : (r.option || r);
  const on = String(k).toUpperCase().startsWith('ON');
  const changed = setFill(c.doc, on, 'FILL');
  c.print(t(on ? 'fill.is_on' : 'fill.is_off') + (changed ? '' : ' ' + t('fill.unchanged')));
  c.host.redraw?.();
}, { help: () => t('fill.help') });

def('FILLMODE', [], async (c) => {
  const now = fillOn(c.doc) ? 1 : 0;
  const r = await c.number(t('fillmode.prompt'), { default: now });
  const v = typeof r === 'number' ? r : now;
  if (v !== 0 && v !== 1) { c.print(t('fillmode.bad')); return; }
  const changed = setFill(c.doc, v === 1, 'FILLMODE');
  c.print(t(v === 1 ? 'fill.is_on' : 'fill.is_off') + (changed ? '' : ' ' + t('fill.unchanged')));
  c.host.redraw?.();
}, { help: () => t('fillmode.help') });
