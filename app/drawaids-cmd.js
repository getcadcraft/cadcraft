/* SPDX-License-Identifier: Apache-2.0 */
/**
 * drawaids-cmd.js — MODELBG and ORIGINMARK on the command line (0.12 PLAN2D.7). The page side is drawaids-ui.js (host.drawAids).
 *   MODELBG (MBG)        Model background [Theme / White / Grey / Black / Custom colour]; Custom asks for #rrggbb or a colour word
 *   ORIGINMARK (OMK)     the marker at the drawing's 0,0: ON / OFF
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { normalizeBg } from './bgpalette.js';

const def = commandRegistry.add;
const O = (key, label) => ({ key, label, en: label });
const kwOf = (k) => String(typeof k === 'string' ? k : k?.option || '').toUpperCase();

def('MODELBG', ['MBG'], async (c) => {
  const api = c.host.drawAids;
  if (!api) { c.print(t('drawaids.unavailable')); return; }
  const p = api.prefs();
  c.print(t('drawaids.bg.now', { what: t('drawaids.bg.' + p.bg) + (p.bg === 'custom' ? ' ' + p.custom : '') }));
  const k = kwOf(await c.keyword(t('drawaids.bg.ask'), { options: [O('T', t('drawaids.bg.theme')), O('W', t('drawaids.bg.white')), O('G', t('drawaids.bg.grey')), O('B', t('drawaids.bg.black')), O('C', t('drawaids.bg.custom'))], default: 'W' }));
  if (!k) return;
  if (k === 'C') {
    const v = normalizeBg(await c.string(t('drawaids.bg.custom.ask'), { default: p.custom }));
    if (!v) { c.print(t('drawaids.bg.custom.bad')); return; }
    api.set({ bg: 'custom', custom: v });
  } else api.set({ bg: { T: 'theme', W: 'white', G: 'grey', B: 'black' }[k[0]] || 'theme' });
  c.print(t('drawaids.bg.done'));
}, { noRepeat: true, keepSelection: true, help: () => t('drawaids.bg.help') });

def('ORIGINMARK', ['OMK'], async (c) => {
  const api = c.host.drawAids;
  if (!api) { c.print(t('drawaids.unavailable')); return; }
  const on = api.prefs().originMark;
  const k = kwOf(await c.keyword(t('drawaids.origin.ask', { now: t(on ? 'drawaids.word.on' : 'drawaids.word.off') }), { options: [O('ON', 'ON'), O('OFF', 'OFF')], default: on ? 'OFF' : 'ON' }));
  if (!k) return;
  api.set({ originMark: k === 'ON' });
  c.print(t(k === 'ON' ? 'drawaids.origin.on' : 'drawaids.origin.off'));
}, { noRepeat: true, keepSelection: true, help: () => t('drawaids.origin.help') });
