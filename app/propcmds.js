/* SPDX-License-Identifier: Apache-2.0 */
/**
 * propcmds.js — the Properties panel's commands (0.4 track P; owner: session cad-props). commands.js installs them with
 * `installProps(def, opt)`, the way it installs pcommands.js and layertools.js; the panel (props.js) is reached through
 * `c.host.props`:
 *   PROPERTIES (PR, PROPS, CH, MO, DDMODIFY)  open the Properties panel (show it, unfold it from auto-hide, focus it)
 *   PROPERTIESCLOSE (PRCLOSE)                 fold it away (auto-hide)
 *   QPMODE (QP)                               Quick Properties by the cursor on / off (also the QP button in the status bar)
 *   _PROPPICK                                 hidden: the pick button beside a point — asks for the point, with snaps
 * None of them clears the selection.
 *
 * Properties at the command line (GH.28), for scripts, LISP and assistants:
 *   CHPROP            select objects, then Color / LAyer / LType / ltScale / LWeight / Thickness / TRansparency until Enter
 *   CHANGE (-CHANGE)  select objects, then P for the same
 * CH stays PROPERTIES. Objects on locked layers are left as they were; the command is one undo step.
 */

import { t } from './i18n.js';
import { parseColor } from './color-dialog.js';
import { linetypeNames, ltLabel, lwLabel, LINEWEIGHTS } from './linetypes.js';
import { readLength, readNumber, unitsOf } from './units.js';

export const ACI_NAME_KEYS = ['app.aci.red', 'app.aci.yellow', 'app.aci.green', 'app.aci.cyan', 'app.aci.blue', 'app.aci.magenta', 'app.ink_black_white', 'app.aci.gray', 'app.light_gray'];
const THICK_TYPES = new Set(['line', 'circle', 'arc', 'poly', 'point', 'text']);   // as the Properties panel (propdefs.js TH_TYPES)
const same = (a, b) => a.toUpperCase() === b.toUpperCase();
const without = (e, k) => { const o = { ...e }; delete o[k]; return o; };
const withKey = (e, k, v) => (v === null ? without(e, k) : { ...e, [k]: v });

/** A value asked until it can be used: → { value }, or null for Enter (nothing changes). `read(text)` → { value } | null. */
async function ask(c, prompt, read, bad, { list = null, spaceEnds = true } = {}) {
  for (;;) {
    const s = String(await c.string(prompt, { word: true, spaceEnds }) ?? '').trim();
    if (!s) return null;
    if (s === '?' && list) { c.print(list().join(', ')); continue; }
    const v = await read(s);
    if (v) return v;
    c.print(t(bad.key, bad.vars(s.slice(0, 60))));
  }
}

async function askColor(c) {
  const names = Object.fromEntries(ACI_NAME_KEYS.map((k, i) => [i + 1, t(k)]));
  const bad = { key: 'cmd.vplayer.bad_color', vars: (text) => ({ text }) };
  return ask(c, t('cmd.chprop.color'), async (s) => {
    const w = s.replace(/^_/, '');
    if (!/^(t|truecolor)$/i.test(w)) return parseColor(w, names);
    return ask(c, t('cmd.chprop.rgb'), (x) => { const v = parseColor(x, names); return v && typeof v.value === 'string' ? v : null; }, bad);
  }, bad);
}

/** The changes CHPROP makes, by option letters: each asks its value and returns (object) → object, or null for Enter. */
const CHANGES = {
  async C(c) {
    const v = await askColor(c);
    return v && ((e) => ({ ...e, color: v.value }));
  },
  async LA(c) {
    const names = () => [...c.doc.layers.keys()];
    const v = await ask(c, t('cmd.chprop.layer'), (s) => { const hit = names().find((n) => same(n, s)); return hit === undefined ? null : { value: hit }; },
      { key: 'cmd.chprop.no_layer', vars: (name) => ({ name }) }, { list: names, spaceEnds: false });
    return v && ((e) => ({ ...e, layer: v.value }));
  },
  async LT(c) {
    const names = linetypeNames(c.doc);
    const v = await ask(c, t('cmd.chprop.lt'), (s) => {
      const w = s.replace(/^_/, '');
      if (/^bylayer$/i.test(w)) return { value: null };
      if (/^byblock$/i.test(w)) return { value: 'ByBlock' };
      const hit = names.find((n) => same(n, s));
      return hit ? { value: hit } : null;
    }, { key: 'cmd.linetype.unknown', vars: (name) => ({ name }) }, { list: () => ['ByLayer', 'ByBlock', ...names].map(ltLabel) });
    return v && ((e) => withKey(e, 'lt', v.value));
  },
  async S(c) {
    const v = await ask(c, t('cmd.chprop.lts'), (s) => { const r = readNumber(s); return r.ok && r.value > 0 ? { value: r.value } : null; },
      { key: 'cmd.ltscale.positive', vars: () => ({}) });
    return v && ((e) => withKey(e, 'lts', v.value === 1 ? null : v.value));
  },
  async LW(c) {
    const v = await ask(c, t('cmd.chprop.lw'), (s) => {
      const w = s.replace(/^_/, '');
      if (/^bylayer$/i.test(w)) return { value: null };
      if (/^byblock$/i.test(w)) return { value: -2 };
      if (/^default$/i.test(w)) return { value: -3 };
      const n = Number(w.replace(/\s*mm$/i, ''));
      return Number.isFinite(n) && n >= 0 && n <= LINEWEIGHTS[LINEWEIGHTS.length - 1] ? { value: LINEWEIGHTS.reduce((b, x) => (Math.abs(x - n) < Math.abs(b - n) ? x : b), LINEWEIGHTS[0]) } : null;
    }, { key: 'cmd.lweight.unknown', vars: (value) => ({ value }) }, { list: () => [lwLabel(null), lwLabel(-2), lwLabel(-3), ...LINEWEIGHTS.map(String)] });
    return v && ((e) => withKey(e, 'lw', v.value));
  },
  async T(c) {
    const u = unitsOf(c.doc.meta);
    const v = await ask(c, t('cmd.chprop.thickness'), (s) => { const r = readLength(s, u.lunits, c.doc.meta.units); return r.ok ? { value: r.value } : null; },
      { key: 'cmd.chprop.bad_thickness', vars: (text) => ({ text }) });
    if (!v) return null;
    const fn = (e) => (THICK_TYPES.has(e.type) ? withKey(e, 'th', v.value || null) : e);
    fn.skips = (e) => !THICK_TYPES.has(e.type);
    return fn;
  },
  async TR(c) {
    const v = await ask(c, t('cmd.chprop.tr'), (s) => {
      const w = s.replace(/^_/, '');
      if (/^bylayer$/i.test(w)) return { value: null };
      if (/^byblock$/i.test(w)) return { value: 'ByBlock' };
      const n = Number(w.replace(/\s*%$/, ''));
      return Number.isFinite(n) && n >= 0 && n <= 90 ? { value: Math.round(n) } : null;
    }, { key: 'cmd.vplayer.bad_tr', vars: (text) => ({ text }) });
    return v && ((e) => withKey(e, 'tr', v.value));
  },
};

/** The objects to change: the selection, without what is on a locked layer (said). Fixed here, so moving them onto a locked layer does not stop the next option. */
export async function changeable(c, prompt) {
  const locked = (id) => { const e = c.doc.get(id); return !!e && !c.doc.editable(e); };
  let n = [...c.host.selection].filter(locked).length;   // select() takes these out of a selection made beforehand
  const picked = await c.select(prompt);
  const ids = [...picked].filter((id) => c.doc.get(id) && !locked(id));
  n += [...picked].filter(locked).length;
  if (n) c.print(t('props.locked', { n }));
  return ids;
}

async function propertyLoop(c, opt, ids) {
  const options = [opt('C', 'Color'), opt('LA', 'LAyer'), opt('LT', 'LType'), opt('S', 'ltScale'), opt('LW', 'LWeight'), opt('T', 'Thickness'), opt('TR', 'TRansparency')];
  for (;;) {
    const k = await c.keyword(t('cmd.chprop.ask'), { options, none: true });
    if (!k?.option) return;
    const fn = await CHANGES[k.option](c);
    if (!fn) continue;
    let skipped = 0;
    c.doc.change('CHPROP', () => {
      for (const id of ids) {
        const e = c.doc.get(id);
        if (!e) continue;
        if (fn.skips?.(e)) { skipped++; continue; }
        c.doc.update(id, fn(e));
      }
    });
    if (skipped) c.print(t('cmd.chprop.no_thickness', { n: skipped }));
  }
}

export function installProps(def, opt) {
  def('CHPROP', [], async (c) => {
    const ids = await changeable(c);
    if (ids.length) await propertyLoop(c, opt, ids);
  }, { help: () => t('cmd.chprop.help') });
  def('CHANGE', ['-CHANGE'], async (c) => {
    const ids = await changeable(c);
    if (!ids.length) return;
    const k = await c.keyword(t('cmd.change.ask'), { options: [opt('P', 'Properties')], none: true });
    if (k?.option === 'P') await propertyLoop(c, opt, ids);
  }, { help: () => t('cmd.change.help') });

  const keep = { noRepeat: true, keepSelection: true };
  def('PROPERTIES', ['PR', 'PROPS', 'CH', 'MO', 'DDMODIFY'], async (c) => { c.host.props?.open(); }, { ...keep, help: () => t('cmd.properties.help') });
  def('PROPERTIESCLOSE', ['PRCLOSE'], async (c) => { c.host.props?.close(); }, { ...keep, help: () => t('cmd.propertiesclose.help') });
  def('QPMODE', ['QP'], async (c) => { c.host.props?.toggleQuick(); }, { ...keep, help: () => t('cmd.qpmode.help') });
  def('_PROPPICK', [], async (c) => {
    const what = c.host.props?.pickLabel?.() || '';
    const p = await c.point(t('props.pick.prompt', { what }));
    c.host.props?.picked(p);
  }, { ...keep, hidden: true });
}
