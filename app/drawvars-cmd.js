/* SPDX-License-Identifier: Apache-2.0 */
/** drawvars-cmd.js — s-3261, s-3269: OSOPTIONS, DYNPIFORMAT, DYNPICOORDS typed as commands (drawvars.js holds what they mean). */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { getDrawVar, setDrawVar, DRAWVAR_MAX } from './drawvars.js';

const def = commandRegistry.add;

for (const [name, key] of [['OSOPTIONS', 'osoptions'], ['DYNPIFORMAT', 'dynpiformat'], ['DYNPICOORDS', 'dynpicoords']]) {
  def(name, [], async (c) => {
    if (!c.host.settings) { c.print(t('cmd.drawvar.browser')); return; }
    const now = getDrawVar(c.host, name);
    const v = await c.number(t('cmd.' + key + '.ask'), { default: now });
    if (typeof v !== 'number') return;
    if (!setDrawVar(c.host, name, v)) c.print(t('cmd.drawvar.range', { max: DRAWVAR_MAX[name] }));
  }, { noRepeat: true, keepSelection: true, helpKey: 'cmd.' + key + '.help' });
}
