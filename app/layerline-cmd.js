/* SPDX-License-Identifier: Apache-2.0 */
/**
 * layerline-cmd.js — -LAYER: layers by typed prompts, no window (s-3253, s-3289), so scripts and LISP can make and set them.
 *   ? list · Make (create and set current) · Set · New · ON · OFF · Color · Ltype · LWeight · Freeze · Thaw · LOck · Unlock · Plot
 * Color, Ltype, LWeight and the switches take a list of names (commas, wildcards). Enter at the first prompt ends it. DOM-free.
 */
import { commandRegistry } from './commands.js';
import { parseColor } from './color-dialog.js';
import { linetypeNames, LINEWEIGHTS } from './linetypes.js';
import { wcmatch } from './lisp/wild.js';
import { t } from './i18n.js';

const BAD_NAME = /[<>/\\":;?*|,=`]/;

const find = (doc, name) => [...doc.layers.keys()].find((n) => n.toUpperCase() === name.toUpperCase());
/** "A,wall*" → the layers named; a part that matches none is said. */
function matching(c, list) {
  const out = new Set();
  for (const part of list.split(',').map((s) => s.trim()).filter(Boolean)) {
    const hits = [...c.doc.layers.keys()].filter((n) => wcmatch(n.toUpperCase(), part.toUpperCase()));
    if (!hits.length) c.print(t('cmd.layerline.nolayer', { name: part }));
    for (const n of hits) out.add(n);
  }
  return [...out];
}
const text = async (c, key, opts = {}) => String(await c.string(t(key, opts.vars), { word: true, ...(opts.default !== undefined ? { default: opts.default } : {}) })).trim();

async function layerLine(c) {
  const o = (key, label) => ({ key, label: t('cmd.layerline.opt.' + label.toLowerCase()), en: label });
  const options = [{ key: '?', label: '?' }, o('M', 'Make'), o('S', 'Set'), o('N', 'New'), o('ON', 'ON'), o('OFF', 'OFF'), o('C', 'Color'), o('L', 'Ltype'), o('LW', 'LWeight'), o('F', 'Freeze'), o('T', 'Thaw'), o('LO', 'LOck'), o('U', 'Unlock'), o('PL', 'PLot'), ...(c.engine.ahead ? [{ key: 'P', label: 'Plot', hidden: true }] : [])];   // P: what routines write; typed by a person it may be another option in their language
  /** Before the current layer goes off: a person is asked; a routine or a script only when Yes or No is its next answer (N before a name is New). */
  const asks = () => {
    if (!c.engine.ahead) return true;
    const [a, b] = c.engine.ahead().map((s) => (typeof s === 'string' ? s.trim().replace(/^_/, '').toUpperCase() : 0));
    return /^(Y|YES|NO)$/.test(a) || (a === 'N' && (!b || options.some((x) => x.key === b || x.en?.toUpperCase() === b)));
  };
  c.print(t('cmd.layerline.current', { name: c.doc.current.layer }));
  const make = (name) => {
    if (BAD_NAME.test(name) || name.length > 255) { c.print(t('cmd.layerline.badname', { name })); return null; }
    const have = find(c.doc, name);
    if (have) return have;
    c.doc.setLayer(name, {});
    return name;
  };
  for (;;) {
    const r = await c.keyword(t('cmd.layerline.ask'), { options, none: true });
    const k = r?.option || r;
    if (!k) return;
    if (k === '?') {
      const pat = (await text(c, 'cmd.layerline.listwhich', { default: '*' })) || '*';
      for (const n of matching(c, pat)) {
        const l = c.doc.layers.get(n);
        c.print(t('cmd.layerline.row', { name: n, color: String(l.color), linetype: l.linetype || 'Continuous', state: [l.on === false ? 'OFF' : 'ON', l.frozen ? t('cmd.layerline.opt.freeze') : '', l.locked ? t('cmd.layerline.opt.lock') : ''].filter(Boolean).join(' ') }));
      }
    } else if (k === 'M') {
      const name = await text(c, 'cmd.layerline.make', { default: c.doc.current.layer });
      const n = name && make(name);
      if (n) c.doc.setLayer(n, {}, { current: true });
    } else if (k === 'S') {
      const name = await text(c, 'cmd.layerline.set', { default: c.doc.current.layer });
      const n = name && find(c.doc, name);
      if (n) c.doc.setLayer(n, {}, { current: true }); else if (name) c.print(t('cmd.layerline.nolayer', { name }));
    } else if (k === 'N') {
      for (const name of (await text(c, 'cmd.layerline.new')).split(',').map((s) => s.trim()).filter(Boolean)) make(name);
    } else {
      let patch = null;
      if (k === 'C') {
        let s = (await text(c, 'cmd.layerline.color')).replace(/^_/, '');
        if (/^t(rue(color)?)?$/i.test(s)) s = await text(c, 'cmd.layerline.truecolor');   // as routines give one: _T, then 255,128,0
        const v = parseColor(s);
        if (!v || v.value === null || v.value === 0) { c.print(t('cmd.layerline.badcolor')); continue; }
        patch = { color: v.value };
      } else if (k === 'L') {
        const want = await text(c, 'cmd.layerline.ltype', { default: 'Continuous' });
        const lt = linetypeNames(c.doc).find((n) => n.toUpperCase() === want.toUpperCase());
        if (!lt) { c.print(t('cmd.linetype.unknown', { name: want })); continue; }
        patch = { linetype: lt };
      } else if (k === 'LW') {
        const want = await text(c, 'cmd.layerline.lweight');
        const n = /^default$/i.test(want) ? -3 : Number(want);   // mm
        if (!want || (n !== -3 && !LINEWEIGHTS.includes(n))) { c.print(t('cmd.layerline.badweight')); continue; }
        patch = { lineweight: n };
      } else if (k === 'P' || k === 'PL') {
        const a = await c.keyword(t('cmd.layerline.plot'), { options: [o('P', 'Plot'), o('N', 'Noplot')], default: 'P' });
        patch = { plot: (a?.option ?? 'P') !== 'N' };
      } else patch = { ON: { on: true }, OFF: { on: false }, F: { frozen: true }, T: { frozen: false }, LO: { locked: true }, U: { locked: false } }[k];
      if (!patch) continue;
      const names = await text(c, 'cmd.layerline.which', { default: c.doc.current.layer });
      for (const n of matching(c, names || c.doc.current.layer)) {
        if (patch.frozen && n === c.doc.current.layer) { c.print(t('cmd.layerline.nofreeze', { name: n })); continue; }
        if (patch.on === false && n === c.doc.current.layer && c.doc.layers.get(n).on !== false && asks()) {   // what is drawn next would not be seen: asked first, as routines expect
          const a = await c.keyword(t('cmd.layerline.offcurrent', { name: n }), { options: [{ key: 'Y', label: t('opt.yes'), en: 'Yes' }, { key: 'N', label: t('opt.no'), en: 'No' }], default: 'N' });
          if ((a?.option ?? 'N') !== 'Y') continue;
        }
        c.doc.setLayer(n, patch);
      }
    }
  }
}

/** One undo step for the whole command, in a LISP routine too: LAYERP takes it back as one. */
async function oneStep(c, engine) {
  const mark = c.doc.mark();
  try { return await layerLine(c, engine); } finally { c.doc.squash(mark, '-LAYER'); }
}
commandRegistry.add('-LAYER', ['-LA'], oneStep, { noRepeat: false, keepSelection: true, help: () => t('cmd.layerline.help') });
