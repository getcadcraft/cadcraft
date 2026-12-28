/* SPDX-License-Identifier: Apache-2.0 */
/**
 * xdata-api.js — api.xdata for CadCraft add-ons (add-on API 1.8; docs/ADDONS-SPEC.md § 5.4): the extended data an object holds under
 * any application name. api.data stays the add-on's own JSON; this is the raw [code, value] list XDLIST and LISP's -3 group show.
 * The rules for items, sizes and names are xdata.js's, the same the XDATA command and LISP use. No DOM.
 *
 *   api.xdata.apps(id)                 → [name…]                                   the names stored on it; [] when none or not there
 *   api.xdata.get(id, app)             → [[code, value]…] (a copy) | null
 *   api.xdata.set(id, app, items)      → { ok: true } | { ok: false, reason, message }     replaces that application's list; [] removes it
 *   api.xdata.remove(id, app)          → the same
 *
 * reason: 'id' · 'name' · 'reserved' · 'code' · 'value' · 'braces' · 'room' · 'locked' · 'readonly'. A refusal changes nothing.
 */
import { t } from '../i18n.js';
import { propsXdata, KNOWN_APPS } from '../dwg-props.js';
import { XD_LIMIT, isOwn, checkName, isRegistered, registerApp, listOf, withApp } from '../xdata.js';
import { appIdFor, decodeItems, OBJ } from './objects.js';

const GIS_APP = 'CCGIS';   // gis-import.js XD_APP (not imported: that file brings the whole GIS reader)
const upper = (s) => String(s).toUpperCase();
const copy = (items) => items.map(([c, v]) => [c, Array.isArray(v) ? [...v] : v]);

export function makeXdataApi({ ctx, addon }) {
  const find = (id) => {
    const d = ctx.doc;
    for (const map of [d.entities, d.model, ...d.layouts.map((l) => l.entities)]) { const e = map.get(id); if (e) return { e, map }; }
    return null;
  };
  const refuse = (reason, message) => { ctx.print?.(message); return { ok: false, reason, message }; };

  /** Names the app keeps its own data under, and other add-ons' (CC_…): read, never written. */
  const reserved = (app, e) => {
    const up = upper(app);
    if (isOwn(app) || KNOWN_APPS.has(up) || up === GIS_APP) return true;
    if (!up.startsWith('CC_')) return false;
    if (up !== appIdFor(addon.id)) return true;
    const have = e?.xd?.[appIdFor(addon.id)];
    return !!have && decodeItems(have)?.marker === OBJ;   // one of its own objects: api.objects.update
  };

  const write = (id, app, items, step) => {
    if (!Array.isArray(items)) return refuse('value', t('api.xdata.items'));
    const f = find(id);
    if (!f) return refuse('id', t('api.xdata.noid', { id: String(id).slice(0, 40) }));
    if (typeof app !== 'string' || checkName(app)) return refuse('name', t('xd.err.name'));
    if (reserved(app, f.e)) return refuse('reserved', t('api.xdata.reserved', { app }));
    const layer = ctx.doc.layers.get(f.e.layer);
    if (layer && layer.locked) return refuse('locked', t('api.xdata.locked'));
    const next = withApp(f.e, app, items);
    if (next.error === 'room') return refuse('room', t('xd.err.room', { over: next.over, limit: XD_LIMIT }));
    if (next.error === 'braces') return refuse('braces', t('xd.err.braces'));
    if (next.error) return refuse(next.error, t('xd.err.item', { n: next.at ?? 0 }));
    const had = Object.keys(f.e.xd || {}).some((k) => upper(k) === upper(app));
    if (!had && !items.length) return { ok: true };   // nothing to take away: no empty undo step
    let done = false;
    ctx.doc.change(t(step), () => {
      done = true;
      if (items.length && !isRegistered(ctx.doc, app)) registerApp(ctx.doc, app);   // REGAPP and the file's application table know the name
      ctx.doc.update(f.e.id, next, f.map);
    });
    return done ? { ok: true } : refuse('readonly', t('api.xdata.readonly'));   // an embedded drawing that is only being looked at
  };

  const list = (id) => { const f = find(id); return f ? listOf(f.e, propsXdata) : []; };
  return {
    // the names stored on the object. What CadCraft writes from the object's own settings (CADCRAFT: its key, material …) is not stored there: get() reads it by name
    apps: (id) => Object.entries(find(id)?.e.xd || {}).filter(([, items]) => Array.isArray(items) && items.length).map(([app]) => app).sort((a, b) => a.localeCompare(b)),
    get(id, app) {
      const hit = list(id).find((x) => upper(x.app) === upper(app));
      return hit ? copy(hit.items) : null;
    },
    set: (id, app, items) => write(id, app, items, 'api.xdata.step.set'),
    remove: (id, app) => write(id, app, [], 'api.xdata.step.remove'),
  };
}
