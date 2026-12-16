/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — the messages here are errors for add-on developers, never shown to people. */
/**
 * addons/api-rulers.js: api.rulers and api.guides for CadCraft add-ons (add-on API 1.8, 0.15 VX.1; docs/ADDONS-SPEC.md § 5.4).
 * Rulers and guide lines are the app's own (rulers-cad.js, lib/rulers); an add-on switches them on in its workspace and works with the
 * guides of the drawing. The calls reach the page's implementation (host.rulers); without a page (the tests) they work on the drawing's
 * data through the same shared library, so an answer is the same either way.
 *
 *   api.rulers.show(bool) · shown() · setOrigin({x, y} | null, { undo?: false }) · units(unit | null) → the unit now   ({ undo: false }: VX.8, a view change with no undo step)
 *   api.guides.list(space?) · add({ axis: 'h' | 'v', at, space? }) → id | null · move(id, at) · remove(id) · clear() · lock(bool) · onChange(fn) → off
 *
 * `show` and `units` are held for the add-on only: the person's own setting is never changed, and when the add-on is switched off the
 * person's setting is back at once. `at` and `setOrigin` are in the space's own coordinates (the model's drawing units, a sheet's paper
 * units); `axis: 'h'` is a horizontal line (a y value), `'v'` a vertical one (an x value). `space` is 'model' or a sheet's name.
 * Guides are saved in the drawing, are one undo step each, and are never plotted or exported as geometry.
 */
import * as G from '../rulers/guides.js';

const bad = (what) => { throw new Error('api.' + what); };   // i18n-ignore (developer error)
const UNITS = new Set(['follow', 'mm', 'cm', 'm', 'in', 'ft', 'pt']);

export function makeRulersApi(ctx, track, addonId) {
  const host = () => ctx.host?.rulers || null;
  const doc = () => ctx.doc;
  const keyNow = () => doc().layout?.name ?? 'model';
  const cur = () => doc().meta.guides || G.emptySet();
  const commit = (label, next, quiet = false) => {
    const clean = G.cleanSet(next);
    if (clean === null && !doc().meta.guides) return;
    if (quiet) { if (clean) doc().meta.guides = clean; else delete doc().meta.guides; doc().touch(); return; }   // VX.8: no undo step
    doc().change(label, () => doc().setMeta({ guides: clean || undefined }));
  };
  let local = { shown: false, unit: 'follow' };   // no page: what the add-on asked for
  track(() => { host()?.release?.(addonId); local = { shown: false, unit: 'follow' }; });

  const rulers = {
    show(on) { const b = !!on; local.shown = b; host()?.force(addonId, { shown: b }); },
    shown: () => (host() ? host().shown() : local.shown),
    setOrigin(pt, opts) {
      if (pt !== null && !(pt && Number.isFinite(pt.x) && Number.isFinite(pt.y))) bad('rulers.setOrigin: { x, y } with finite numbers, or null');
      if (opts !== undefined && (!opts || typeof opts !== 'object')) bad('rulers.setOrigin: the second argument is { undo?: boolean }');
      const o = opts && opts.undo === false ? { undo: false } : undefined;   // VX.8: { undo: false } = view state: no undo step (the default is one step, as ever)
      if (host()) { host().setOrigin(pt, o); return; }
      commit('RULERS ZERO', G.setOrigin(cur(), keyNow(), pt), !!o);
    },
    units(unit) {
      if (unit === undefined) return host() ? host().unit() : local.unit;
      if (unit !== null && !UNITS.has(String(unit))) bad('rulers.units: one of ' + [...UNITS].join(', ') + ', or null');
      local.unit = unit || 'follow';
      host()?.force(addonId, { unit: unit === null ? undefined : String(unit) });
      return rulers.units();
    },
  };

  const guides = {
    list(space) {
      if (space !== undefined && typeof space !== 'string') bad('guides.list: a space name, or nothing for the open space');
      if (host()) return host().list(space);
      return G.listOf(cur(), space === undefined ? keyNow() : space).map((g) => ({ ...g }));
    },
    add(spec) {
      if (!spec || (spec.axis !== 'h' && spec.axis !== 'v') || !Number.isFinite(spec.at)) bad("guides.add: { axis: 'h' | 'v', at: number }");
      const space = typeof spec.space === 'string' ? spec.space : undefined;
      if (host()) return host().add(spec.axis, spec.at, space);
      if (cur().locked) return null;
      const r = G.addGuide(cur(), space ?? keyNow(), spec.axis, spec.at);
      if (r.id) commit('GUIDE', r.set);
      return r.id;
    },
    move(id, at) {
      if (typeof id !== 'string' || !Number.isFinite(at)) bad('guides.move: (id, number)');
      if (host()) return host().move(id, at);
      if (cur().locked || !G.findGuide(cur(), id)) return false;
      commit('GUIDE', G.moveGuide(cur(), id, at)); return true;
    },
    remove(id) {
      if (typeof id !== 'string') bad('guides.remove: an id');
      if (host()) return host().remove(id);
      if (cur().locked || !G.findGuide(cur(), id)) return false;
      commit('GUIDE', G.removeGuide(cur(), id)); return true;
    },
    clear() {
      if (host()) return host().clear(false);
      if (cur().locked) return false;
      commit('GUIDES CLEAR', G.clearGuides(cur(), keyNow())); return true;
    },
    lock(on) { if (host()) { host().lock(!!on); return; } commit(on ? 'GUIDES LOCK' : 'GUIDES UNLOCK', G.setLocked(cur(), !!on)); },
    onChange(fn) {
      if (typeof fn !== 'function') bad('guides.onChange: a function');
      let last = doc().meta.guides, gone = false;
      const safe = () => { const now = doc().meta.guides; if (now === last) return; last = now; try { fn(); } catch (err) { console.warn('add-on guides listener:', err); } };   // i18n-ignore (developer message)
      const offDoc = typeof doc().on === 'function' ? doc().on(safe) : null;
      const off = () => { if (gone) return; gone = true; if (typeof offDoc === 'function') offDoc(); };
      track(off);
      return off;
    },
  };
  return { rulers, guides };
}
