/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ucsicon-cmd.js — UCSICON (MW.1203): ON, OFF, Origin, Noorigin, Selectable. One state with three doors: this command,
 * Settings › Corner indicator, and the "UCS icon" tick in the properties panel (host.ucsIcon, ucsicon-ui.js).
 * UCSMAN opens the UCS manager (ucsman-ui.js, host.ucsMan).
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';

const def = commandRegistry.add, opt = commandRegistry.option;

def('UCSICON', [], async (c) => {
  const ctl = c.host.ucsIcon;
  if (!ctl) { c.print(t('cmd.ucsman.browser')); return; }
  const k = await c.keyword(t('cmd.ucsicon.prompt'), { options: [opt('ON', 'ON'), opt('OFF', 'OFF'), opt('OR', 'ORigin'), opt('N', 'Noorigin'), opt('S', 'Selectable')], default: 'keep' });
  const key = k === 'keep' ? '' : k?.option;
  if (key === 'ON') { ctl.setOn(true); c.print(t('cmd.ucsicon.on')); }
  else if (key === 'OFF') { ctl.setOn(false); c.print(t('cmd.ucsicon.off')); }
  else if (key === 'OR') { ctl.setOrigin(true); c.print(t(c.host.cornerHoldsCube?.() ? 'cmd.ucsicon.origin.cube' : 'cmd.ucsicon.origin')); }
  else if (key === 'N') { ctl.setOrigin(false); c.print(t('cmd.ucsicon.noorigin')); }
  else if (key === 'S') {
    const cur = ctl.state().selectable;
    const a = await c.keyword(t('cmd.ucsicon.sel.prompt', { now: t(cur ? 'cmd.ucsicon.sel.on' : 'cmd.ucsicon.sel.off') }), { options: [opt('ON', 'ON'), opt('OFF', 'OFF')], default: cur ? 'ON' : 'OFF' });
    const on = a === 'ON' || a === 'OFF' ? a === 'ON' : a?.option === 'ON';
    ctl.setSelectable(on);
    c.print(t(on ? 'cmd.ucsicon.selectable.on' : 'cmd.ucsicon.selectable.off'));
  }
}, { noRepeat: true, keepSelection: true, helpKey: 'cmd.ucsicon.help' });

def('UCSMAN', ['UC'], async (c) => {
  if (!c.host.ucsMan) { c.print(t('cmd.ucsman.browser')); return; }
  if (!c.doc.inModel) { c.print(t('ucsman.sheet')); return; }
  await c.host.ucsMan({});
}, { noRepeat: true, keepSelection: true, helpKey: 'cmd.ucsman.help' });
