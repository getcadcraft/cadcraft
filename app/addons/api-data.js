/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — the thrown messages here are errors for add-on developers, never shown to people. */
/**
 * addons/api-data.js: api.drawing.data for CadCraft add-ons (add-on API 1.8, 0.15 VX.8; docs/ADDONS-SPEC.md § 5.4).
 * What an add-on keeps IN the drawing file, per add-on id: JSON values under keys. Saved with the drawing (DWG, DXF: block CADCRAFT_ADDONDATA,
 * addondata-file.js) and back on open; other programs open the file unchanged. One implementation: doc.meta.addonData.
 *
 *   api.drawing.data.get(key) → a copy of the value, or undefined       api.drawing.data.keys() → [key…]
 *   api.drawing.data.set(key, value, { undo? }) → true | false          api.drawing.data.remove(key, { undo? }) → true when there was one
 *
 * The add-on's data is at most ADDON_DATA_CAP (256 KB of JSON text) in total: a set that would go beyond it saves nothing, says so in the command history and
 * returns false. A write is NOT an undo step by default (the drawing counts as changed so it is saved); `{ undo: true }` makes it one step, or joins the
 * change you are in. A key is 1-80 characters of a-z A-Z 0-9 _ . : - ; a value must be JSON (functions, undefined and cycles are refused).
 */
import { validKey, cleanAddonData, dataSize, ADDON_DATA_CAP } from '../addondata-file.js';
import { t } from '../i18n.js';

const bad = (what) => { throw new Error('api.drawing.data.' + what); };

export function makeDrawingData(ctx, addonId) {
  const doc = () => ctx.doc;
  const mine = () => doc().meta.addonData?.[addonId] || null;
  const check = (key) => { if (!validKey(key)) bad('a key is 1-80 characters of a-z A-Z 0-9 _ . : -'); };
  const write = (next, opts, label) => {
    const d = doc();
    const all = { ...(d.meta.addonData || {}) };
    if (next && Object.keys(next).length) all[addonId] = next; else delete all[addonId];
    const value = Object.keys(all).length ? all : undefined;
    if (opts && opts.undo) {
      if (d.pending) d.setMeta({ addonData: value });
      else d.change(label, () => d.setMeta({ addonData: value }));
    } else {
      if (value === undefined) delete d.meta.addonData; else d.meta.addonData = value;
      d.touch();   // not an undo step; the drawing counts as changed and the next save keeps it
    }
  };
  return {
    keys: () => Object.keys(mine() || {}),
    get(key) { check(key); const m = mine(); return m && key in m ? structuredClone(m[key]) : undefined; },
    set(key, value, opts) {
      check(key);
      let text;
      try { text = JSON.stringify(value); } catch { bad('set: the value must be JSON'); }
      if (text === undefined) bad('set: the value must be JSON (not undefined or a function)');
      const copy = JSON.parse(text);
      const next = { ...(mine() || {}), [key]: copy };
      const size = dataSize(next);
      if (size > ADDON_DATA_CAP) { ctx.print?.(t('api.drawingdata.toobig', { kb: Math.ceil(size / 1024), cap: ADDON_DATA_CAP / 1024 })); return false; }
      if (!cleanAddonData({ [addonId]: next })) return false;
      if (mine() && JSON.stringify(mine()[key]) === text) return true;   // no change, no step
      write(next, opts, 'ADD-ON DATA');
      return true;
    },
    remove(key, opts) {
      check(key);
      const m = mine();
      if (!m || !(key in m)) return false;
      const next = { ...m }; delete next[key];
      write(next, opts, 'ADD-ON DATA');
      return true;
    },
  };
}
