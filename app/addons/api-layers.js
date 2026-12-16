/* SPDX-License-Identifier: Apache-2.0 */
/**
 * addons/api-layers.js: api.layers for CadCraft add-ons (add-on API 1.8, 0.15 VX.2; docs/ADDONS-SPEC.md § 5.4). One implementation: it calls
 * the same code as the Layers list and the LAYMCH command (layermove.js, layertools.js, doc.setLayer), so an add-on and a person get the same
 * result and the same undo steps.
 *
 *   list() · get(name) · current() · setCurrent(name) · add(spec) · set(name, patch) · remove(name, { moveTo })
 *   of(ids) · objects(name, { space }) · move(ids, name, { create, groups }) · onChange(fn) → off
 *   nextName() → "Layer N" (N = layers + 1, raised until unused) · duplicate(name, { objects: true }) → the copy's name, or false
 *
 * An edit is one undo step, or part of the change that is open. A refusal (a locked layer, layer 0, the current layer, an unknown name) says
 * why in the command history and returns false; wrong arguments (a developer's mistake) throw.
 */
import { t } from '../i18n.js';
import { layerIndex, moveToLayer, moveSaid, findLayer, layerNameProblem } from '../layermove.js';
import { changeLayers, mergeLayers } from '../layertools.js';
import { aciHex } from '../doc.js';   // 0.15 VX.8: layers also give their color as #rrggbb
import { newLayerName, duplicateLayer } from '../layernames.js';   // 0.15 VX.3: the name a new layer is offered, and a layer copied

const BOOLS = ['on', 'frozen', 'locked', 'plot'];
const bad = (what) => { throw new Error('api.layers.' + what); };   // i18n-ignore (developer error)

export function makeLayersApi(ctx, track) {
  const doc = () => ctx.doc;
  const say = (key, vars) => { ctx.print?.(t(key, vars)); return false; };
  const copy = (l, idx) => ({
    name: l.name, color: l.color, hex: typeof l.color === 'string' && /^#[0-9a-f]{6}$/i.test(l.color) ? l.color.toLowerCase() : (h => (h === 'ink' ? '#000000' : h))(aciHex(Number(l.color) || 7)), on: !!l.on, frozen: !!l.frozen, locked: !!l.locked, plot: l.plot !== false,
    linetype: l.linetype || 'Continuous', lineweight: Number.isFinite(l.lineweight) ? l.lineweight : -3,
    transparency: Number.isFinite(l.tr) ? l.tr : 0, current: doc().current.layer === l.name, count: (idx || layerIndex(doc())).byLayer.get(l.name)?.length || 0,
  });
  /** Check a patch's types; → the stored fields (transparency is stored as tr). */
  const patchOf = (spec, where) => {
    if (!spec || typeof spec !== 'object') bad(where + ': an object');
    const o = {};
    for (const k of BOOLS) if (spec[k] !== undefined) { if (typeof spec[k] !== 'boolean') bad(where + ': ' + k + ' is true or false'); o[k] = spec[k]; }
    if (spec.color !== undefined) { if (!(Number.isInteger(spec.color) && spec.color >= 1 && spec.color <= 255) && !(typeof spec.color === 'string' && /^#[0-9a-f]{6}$/i.test(spec.color))) bad(where + ': color is 1-255 or "#rrggbb"'); o.color = spec.color; }
    if (spec.linetype !== undefined) { if (typeof spec.linetype !== 'string' || !spec.linetype.trim()) bad(where + ': linetype is a name'); o.linetype = spec.linetype.trim(); }
    if (spec.lineweight !== undefined) { if (!Number.isFinite(spec.lineweight)) bad(where + ': lineweight is a number'); o.lineweight = spec.lineweight; }
    if (spec.transparency !== undefined) { if (!Number.isFinite(spec.transparency) || spec.transparency < 0 || spec.transparency > 90) bad(where + ': transparency is 0-90'); o.tr = Math.round(spec.transparency); }
    return o;
  };
  const objectCount = (name) => {
    const d = doc();
    let n = 0;
    for (const e of d.everyEntity()) if (e.layer === name) n++;
    for (const b of d.blocks.values()) for (const e of b.entities) if (e.layer === name) n++;
    return n;
  };
  const spaceMap = (space) => {
    const d = doc();
    if (space === undefined || space === null) return d.entities;
    if (space === 'model') return d.model;
    return d.layouts.find((l) => l.name === space)?.entities || null;
  };

  const api = {
    list() { const idx = layerIndex(doc()); return [...doc().layers.values()].map((l) => copy(l, idx)); },
    get(name) { if (typeof name !== 'string') bad('get: a layer name'); const n = findLayer(doc(), name); return n ? copy(doc().layers.get(n)) : null; },
    current: () => doc().current.layer,
    setCurrent(name) {
      if (typeof name !== 'string') bad('setCurrent: a layer name');
      const n = findLayer(doc(), name);
      if (!n) return say('api.layers.none', { layer: name.slice(0, 60) });
      doc().setLayer(n, {}, { current: true });   // turns it on and thaws it too
      return true;
    },
    add(spec) {
      if (!spec || (spec.name !== undefined && typeof spec.name !== 'string')) bad('add: { name } (name may be left out: it is then "Layer N")');
      const name = spec.name === undefined ? newLayerName(doc()) : spec.name.trim();
      const problem = layerNameProblem(name);
      if (problem) bad('add: ' + name.slice(0, 40) + ' is not a usable layer name');
      const have = findLayer(doc(), name);
      if (have) return copy(doc().layers.get(have));   // exists: returned as it is, never changed
      const patch = patchOf(spec, 'add');
      doc().setLayer(name, { color: 7, ...patch });
      return copy(doc().layers.get(name));
    },
    set(name, patch) {
      if (typeof name !== 'string') bad('set: a layer name');
      const o = patchOf(patch, 'set');
      const n = findLayer(doc(), name);
      if (!n) return say('api.layers.none', { layer: name.slice(0, 60) });
      const d = doc();
      if (n === d.current.layer && (o.on === false || o.frozen === true)) return say('api.layers.current', { layer: n });
      let to = null;
      if (patch.name !== undefined) {
        if (typeof patch.name !== 'string') bad('set: name is a string');
        const w = patch.name.trim();
        if (w !== n) {
          if (n === '0') return say('cmd.rename.zero');
          if (layerNameProblem(w)) return say('api.layers.badname', { name: w.slice(0, 60) });
          if (findLayer(d, w) && findLayer(d, w) !== n) return say('api.layers.taken', { layer: w });
          to = w;
        }
      }
      if (!Object.keys(o).length && !to) return copy(d.layers.get(n));
      d.setLayer(n, { ...o, ...(to ? { name: to } : {}) });   // a rename moves the objects on it, everywhere, in the same step
      return copy(d.layers.get(to || n));
    },
    remove(name, { moveTo } = {}) {
      if (typeof name !== 'string') bad('remove: a layer name');
      const d = doc();
      const n = findLayer(d, name);
      if (!n) return say('api.layers.none', { layer: name.slice(0, 60) });
      if (n === '0') return say('api.layers.zero');
      if (n === d.current.layer) return say('api.layers.current', { layer: n });
      if (d.layers.get(n).locked) return say('api.layers.locked', { layer: n });
      const count = objectCount(n);
      if (count) {
        if (moveTo === undefined || moveTo === null) return say('api.layers.busy', { layer: n });
        if (typeof moveTo !== 'string') bad('remove: moveTo is a layer name');
        const to = findLayer(d, moveTo);
        if (!to || to === n) return say('api.layers.none', { layer: String(moveTo).slice(0, 60) });
        const r = mergeLayers(d, [n], to);
        if (r.error) return say('api.layers.none', { layer: to });
        return true;
      }
      changeLayers(d, 'LAYER', (s) => { s.list = s.list.filter((l) => l.name !== n); });
      return true;
    },
    of(ids) {
      if (!ids || typeof ids[Symbol.iterator] !== 'function') bad('of: a list of ids');
      const out = {};
      for (const id of ids) { const e = doc().get(id); if (e) out[id] = e.layer ?? '0'; }
      return out;
    },
    objects(name, { space } = {}) {
      if (typeof name !== 'string') bad('objects: a layer name');
      const map = spaceMap(space);
      const n = findLayer(doc(), name);
      if (!map || !n) return [];
      return [...(layerIndex(doc(), map).byLayer.get(n) || [])];
    },
    move(ids, name, { create = false, groups = false } = {}) {
      if (!ids || typeof ids[Symbol.iterator] !== 'function' || typeof ids === 'string') bad('move: a list of ids');
      if (typeof name !== 'string') bad('move: a layer name');
      const r = moveToLayer(doc(), ids, name, { create: !!create, groups: !!groups });
      if (r.error) { ctx.print?.(r.error); return false; }
      const n = r.moved;
      if (!n && (r.locked || r.held)) { for (const s of moveSaid(r)) ctx.print?.(s); return false; }
      if (r.locked || r.held) for (const s of moveSaid({ ...r, moved: 0, same: 0 }).filter((x) => x)) ctx.print?.(s);
      return n;
    },
    /** The name a new layer is offered: "Layer N" (the Layers list, the Layer manager). */
    nextName: () => newLayerName(doc()),
    /** Copy a layer (its settings and, unless objects is false, its objects) as "<name> copy", "<name> copy (2)" ...; one undo step. → the new name, or false. */
    duplicate(name, { objects = true } = {}) {
      if (typeof name !== 'string') bad('duplicate: a layer name');
      const r = duplicateLayer(doc(), name, { objects: objects !== false });
      if (r.error) { ctx.print?.(r.error); return false; }
      return r.name;
    },
    onChange(fn) {
      if (typeof fn !== 'function') bad('onChange: a function');
      watchers.add(fn);
      start();
      let gone = false;
      const off = () => { if (gone) return; gone = true; watchers.delete(fn); if (!watchers.size) stop(); };
      track(off);
      return off;
    },
  };

  // onChange: the layer table, the current layer and who is on which layer, compared after each change of the drawing (once per undo step)
  const watchers = new Set();
  let unsub = null, last = null;
  const signature = () => {
    const d = doc(), ix = layerIndex(d);
    return { table: JSON.stringify([...d.layers.values()]), cur: d.current.layer, objs: [...ix.byLayer].map(([k, v]) => k + ':' + v.length + ':' + ix.sums.get(k)).join('|') };
  };
  const check = () => {
    const d = doc();
    if (d.pending || !watchers.size) return;
    const now = signature();
    const kinds = [];
    if (!last || now.table !== last.table) kinds.push('layers');
    if (!last || now.cur !== last.cur) kinds.push('current');
    if (!last || now.objs !== last.objs) kinds.push('objects');
    const was = last;
    last = now;
    if (!was || !kinds.length) return;
    for (const fn of [...watchers]) { try { fn(kinds[0], [...kinds]); } catch (err) { console.warn('add-on layers listener:', err); } }   // i18n-ignore (developer message)
  };
  function start() { if (unsub || typeof doc().on !== 'function') return; last = signature(); unsub = doc().on(check); }
  function stop() { if (unsub) unsub(); unsub = null; last = null; }
  track(() => { watchers.clear(); stop(); });
  return api;
}
