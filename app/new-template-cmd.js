/* SPDX-License-Identifier: Apache-2.0 */
/**
 * new-template-cmd.js — NEWTEMPLATE (0.16 MW.1111): a drawing of your own as the template every new drawing starts from.
 *   NEWTEMPLATE    a small dialog: what is in force (name, date, counts) and Use this drawing / Choose a file… / None / Close
 *   -NEWTEMPLATE   the same by words at the command line: Use, File, None, Show
 * The rules are new-template.js (the store); the dialog is new-template-ui.js; NEW and the first drawing read it (open-ui.js templateCopy).
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';

commandRegistry.add('NEWTEMPLATE', ['-NEWTEMPLATE', 'NEWDRAWINGTEMPLATE'], async (c) => {
  if (!c.host.newTemplate) { c.print(t('newtemplate.unavailable')); return; }
  if (String(c.engine.invoked || '').startsWith('-')) {
    const k = await c.keyword(t('newtemplate.prompt'), { options: [
      { key: 'U', label: t('newtemplate.opt.use'), en: 'Use' }, { key: 'F', label: t('newtemplate.opt.file'), en: 'File' },
      { key: 'N', label: t('newtemplate.opt.none'), en: 'None' }, { key: 'S', label: t('newtemplate.opt.show'), en: 'Show' }], default: 'S' });
    const key = (k && k.option) || (typeof k === 'string' ? k : 'S');
    await c.host.newTemplate(({ U: 'use', F: 'file', N: 'none', S: 'show' })[key] || 'show');
    return;
  }
  await c.host.newTemplate('dialog');
}, { noRepeat: true, keepSelection: true, help: () => t('newtemplate.help') });
