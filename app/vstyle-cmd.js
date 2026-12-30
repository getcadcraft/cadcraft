/* SPDX-License-Identifier: Apache-2.0 */
/**
 * vstyle-cmd.js — MW.1373: VISUALSTYLES (the manager dialog, vstyle-ui.js), -VISUALSTYLES (the same at the command line) and VSSAVE.
 * No DOM. commands3d.js installs them.
 */
import { t } from './i18n.js';
import { READY_KEYS, READY, stylesOf, currentOf, findStyle, userKey, isUserKey, recordOf, cleanName, freeName, putStyle, deleteStyle, setCurrent, MAX_STYLES } from './vstyles.js';

export const readyLabel = (k) => t('model3d.style.' + k);
export const keyLabel = (k) => (isUserKey(k) ? k.slice(2) : readyLabel(k));
/** The style shown now: the drawing's current one, else the 3D tab's. */
export const shownKey = (doc, host) => currentOf(doc) || host?.ws3d?.styleKey || 'edges';

export function installVstyle(def, opt) {
  /** A name or a ready style's label typed at a prompt → its key, or null. */
  const keyOf = (doc, s) => {
    const n = String(s ?? '').trim().toLowerCase();
    const own = findStyle(doc, n);
    if (own) return userKey(own.name);
    return READY_KEYS.find((k) => k === n || readyLabel(k).toLowerCase() === n) || null;
  };
  const askName = async (c, prompt) => {
    const s = await c.string(prompt);
    if (s === null || s === undefined || !String(s).trim()) return null;
    const name = cleanName(s);
    if (!name || READY_KEYS.includes(name.toLowerCase())) { c.print(t('vstyle.badname')); return null; }
    return name;
  };
  const list = (c) => {
    const cur = shownKey(c.doc, c.host);
    for (const k of [...READY_KEYS, ...stylesOf(c.doc).map((s) => userKey(s.name))]) {
      c.print('  ' + keyLabel(k) + (isUserKey(k) ? '' : ' ' + t('vstyle.ready')) + (k === cur ? ' ' + t('vstyle.iscurrent') : ''));
    }
  };
  const use = (c, key) => {
    setCurrent(c.doc, key);
    c.host.ws3d?.setStyle(key);
    c.print(t('cmd3d.vscurrent.set', { style: keyLabel(recordOf(c.doc, key) && isUserKey(key) ? userKey(recordOf(c.doc, key).name) : key) }));
  };
  async function vstyleLine(c) {
    const v = await c.keyword(t('vstyle.cmd.prompt'), { options: [opt('?', '?'), opt('N', t('vstyle.opt.new')), opt('S', t('vstyle.opt.set')), opt('D', t('vstyle.opt.delete'))] });
    const o = v?.option;
    if (o === '?') { list(c); return; }
    if (o === 'N') {
      const name = await askName(c, t('vstyle.cmd.name'));
      if (!name) return;
      if (findStyle(c.doc, name)) { c.print(t('vstyle.taken', { name })); return; }
      const from = await c.string(t('vstyle.cmd.from', { cur: keyLabel(shownKey(c.doc, c.host)) }));
      const key = String(from ?? '').trim() ? keyOf(c.doc, from) : shownKey(c.doc, c.host);
      const base = key && recordOf(c.doc, key);
      if (!base) { c.print(t('vstyle.unknown', { name: from })); return; }
      if (!putStyle(c.doc, { ...base, name }, 'VISUALSTYLES')) { c.print(t('vstyle.full', { n: MAX_STYLES })); return; }
      c.print(t('vstyle.made', { name }));
    } else if (o === 'S') {
      const s = await c.string(t('vstyle.cmd.set'));
      const key = keyOf(c.doc, s);
      if (key) use(c, key); else if (String(s ?? '').trim()) c.print(t('vstyle.unknown', { name: s }));
    } else if (o === 'D') {
      const s = await c.string(t('vstyle.cmd.delete'));
      if (!String(s ?? '').trim()) return;
      const hit = findStyle(c.doc, String(s).trim());
      if (!hit) { c.print(keyOf(c.doc, s) ? t('vstyle.locked') : t('vstyle.unknown', { name: s })); return; }
      let next = '';
      if (shownKey(c.doc, c.host) === userKey(hit.name)) {
        const n = await c.string(t('vstyle.cmd.next', { name: hit.name }));
        next = keyOf(c.doc, n);
        if (!next || next === userKey(hit.name)) { c.print(t('vstyle.needother')); return; }
        setCurrent(c.doc, userKey(hit.name));
      }
      if (deleteStyle(c.doc, hit.name, next)) { if (next) c.host.ws3d?.setStyle(next); c.print(t('vstyle.deleted', { name: hit.name })); }
    }
  }
  def('VISUALSTYLES', [], async (c) => {
    if (!c.host.vstyleManager) return vstyleLine(c);
    await c.host.vstyleManager();
  }, { help: t('vstyle.help.manager') });
  def('-VISUALSTYLES', [], (c) => vstyleLine(c), { help: t('vstyle.help.line') });
  def('VSSAVE', [], async (c) => {
    const key = c.host.ws3d?.styleKey || shownKey(c.doc, c.host);
    const name = await askName(c, t('vstyle.cmd.save', { name: freeName(c.doc, t('vstyle.newname')) }));
    if (!name) return;
    const base = recordOf(c.doc, key) || READY.edges;
    if (!putStyle(c.doc, { ...base, name }, 'VSSAVE')) { c.print(t('vstyle.full', { n: MAX_STYLES })); return; }
    c.print(t('vstyle.made', { name }));
  }, { help: t('vstyle.help.save') });
}
