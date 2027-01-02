/* SPDX-License-Identifier: Apache-2.0 */
/**
 * doc.js — the drawing a CadCraft session edits. No DOM (bin/test-cadcraft.mjs runs it in Node).
 *
 * Entities are plain objects in world units (see geom.js for each type's fields):
 *   line {x1,y1,x2,y2} · circle {cx,cy,r} · arc {cx,cy,r,a0,a1} · poly {pts:[{x,y,b}], closed}
 *   ellipse {cx,cy,mx,my,ratio,t0,t1} · text {x,y,h,rot,s,ha,va} · point {x,y}
 *   insert {block,x,y,sx,sy,rot, attrs?:{TAG: value}, attloc?} · hatch {loops:[[x,y,…]], solid} · dim (see dims.js)
 *   viewport {x,y,w,h, cx,cy, s, frz?}   (layouts only: a window on the model; s = paper units per model unit; frz = names
 *                                          of the layers frozen in this viewport, 0.5 VP.1)
 * plus `id`, `layer` and `color` (null = by layer, 0 = by block, 1–255 = ACI, '#rrggbb').
 *
 * Spaces: `model` holds the drawing; each layout (sheet) in `layouts` holds its own paper-space
 * entities, in paper units with the sheet's lower-left corner at paper.x0, paper.y0. `entities`
 * is whichever space is open (setSpace), so every command works in either.
 *
 * Every change goes through `doc.change(label, fn)`: fn calls add/update/remove (entities),
 * defineBlock/removeBlock and setLayouts, and the whole change is one undo step. Listeners hear
 * 'change' after every change, undo and redo, 'layers', 'load' and 'space'.
 */

import { cleanBp } from './blockparams.js';   // 0.10 SU.1804
import { applyBparams } from './blockparams-file.js';   // 0.11 SU.1804: block parameters read back from DWG / DXF
import { DIM_DEFAULTS } from './dims.js';
import { cleanLtShapes } from './linetypes.js';
import { cleanRecord as cleanStandardsRecord } from './standards-file.js';   // MW.240
import { afterEdit, resolveParametric } from './gcons.js';
import { Model3D, split3d } from './model3d.js';
import { cleanSolids } from './acis-cad.js';
import { cleanPanes } from './panes.js';
import { cleanViewState } from './viewstate.js';   // ORS2.13
import { cleanUcs, ucsData, UCS_NAME_RE } from './ucs.js';

import { t } from './i18n.js';
import { cleanPlotStyles } from './plotstyle.js';
import { bookOf } from './book-color.js';   // FX.860: color book names
import { layerNames, moveLayers } from './layer-rename.js';
import { cleanGeo } from './geodwg.js';   // 0.6 GEO-DWG
import { cleanAddons } from './addons-file.js';   // 0.8 AL.6
import { cleanAddonData } from './addondata-file.js';   // VX.8
import { cleanMode } from './vectorfx/blend.js';   // VX.6
import { cleanLayerBlend } from './blend-file.js';
import { cleanKindLayers, ensureLayer } from './kind-layers.js';
import { joinLeaderFrames } from './fcf.js';   // MW.1342
import { landing } from './leader.js';
import { cleanTable as cleanMlStyles, applyAssign as applyMlAssign } from './mleaderstyle.js';   // MW.1204   // MW.71
import { cleanNotes } from './reviewnotes.js';   // MW.1338
import { cleanSet as cleanGuideSet, renameSheet as renameGuideSheet } from './rulers/guides.js';   // VX.1 (lib/rulers)
import { cleanSession, applySession } from './session-file.js';   // FX.840: what was current when the file was saved
import { keptJob } from './laser-file.js';   // 0.7 SU.772
import { shownByFloor, editableOnFloor } from './floors.js';   // 0.9 PLAN2D.3: stacked floors
import { applyClassData } from './classes-file.js';   // 0.8 SU.912 (sx-classes): classes, design layers, viewport class overrides
import { applySelsetsData } from './selsets-file.js';   // MW.190: saved filters and selection set names
import { applyTablesData } from './tables-file.js';   // ORS.1 / ORS.22: table styles, data links, custom properties, the field setting (block CADCRAFT_TABLES)
import { adoptFileTables } from './tables-cad.js';   // ORS.1: tables another program wrote get their record
import { materialsOf, materialsOnLoad } from './materials.js';   // MW.1670: materials with textures
import { fieldsOnLoad } from './fields-cad.js';   // ORS.22: fields other programs wrote get their record; update on open
import { annoHidden } from './anno-scale-cad.js';   // ORS.26
import { shownByClass } from './classes.js';   // 0.8 SU.912: an object in a hidden class is like one on a layer turned off
// Constraints and parameters (gcons.js, params-doc.js): doc.constraints [] and doc.params {vars, links} are part
// of the undoable document — doc.setParametric({constraints, params}) inside a change replaces both. A change that
// moves constrained geometry is re-solved before it is recorded (gcons.afterEdit); one the constraints cannot
// follow is rolled back and doc.note() says why (doc.onNote hears it). load() takes `parametric` (a file's
// payload) and entities' `ccref` keys.

import { newKey, validKey } from './file-keys.js';
import { runNow, runSliced, ticker } from './slices.js';   // 0.11 PERF.9: load() in slices (loadAsync)

const LOG_OPS_MAX = 20000;   // 0.13 PERF.28: a step with more operations than this is logged as "everything changed" (noteVersion)
const LOG_KEEP = 64;         // …and this many versions are kept
const UNDO_STEPS = 500;      // what Undo keeps (dropOldSteps)
/** Live: the layer table when a step from `from` to `to` is taken back or made again. What others did since (`now`, a Map) stays: only the
 *  layers, properties and order the step itself changed move, as live.js sends them, so every window ends with the same table. */
function layersSince(from, to, now) {
  const was = new Map(from.map((l) => [l.name, l])), is = new Map(to.map((l) => [l.name, l])), out = new Map(now);
  for (const [name, l] of is) {
    const w = was.get(name);
    if (!w) { out.set(name, l); continue; }
    if (!out.has(name)) continue;   // someone deleted or renamed it since: it stays gone
    const n = { ...out.get(name) };
    for (const f of new Set([...Object.keys(w), ...Object.keys(l)])) if (w[f] !== l[f] && JSON.stringify(w[f]) !== JSON.stringify(l[f])) { if (l[f] === undefined) delete n[f]; else n[f] = l[f]; }
    out.set(name, n);
  }
  for (const name of was.keys()) if (!is.has(name)) out.delete(name);
  const order = [...is.keys()], moved = [...was.keys()].filter((n) => is.has(n)).concat(order.filter((n) => !was.has(n))).some((n, i) => n !== order[i]);
  return moved ? [...new Map([...order.filter((n) => out.has(n)).map((n) => [n, out.get(n)]), ...out]).values()] : [...out.values()];
}

export class Doc {
  /** (doc, ops) → void, run inside every change before it is recorded (add-ons, docs/ADDONS-SPEC.md §5.4); static, so a
   *  drawing swapped in from another tab (swapContent) keeps them. */
  static editHooks = new Set();
  static removalSteps = 0;   // ORS.4: a number for each change that removed objects (settleRemovals)
  static fileKeys = true;   // the Settings switch for keys on objects (file-keys.js)
  constructor() {
    this.model = new Map();         // id → entity (insertion order = draw order)
    this.space = this.model;        // the Map being edited: the model or a layout's entities
    this.layouts = [];              // [{ name, paper: {w, h, unit: 'mm'|'in', x0, y0, key?}, entities: Map }]
    this.viewState = null;          // ORS2.13: the view on screen to save / the one a file was saved at (viewstate.js: { cx, cy, h, sheets? })
    this.vports = null;             // split screen to save (panes.js cleanPanes shape: { layout, fx, fy, active, list: [{ cx, cy, h, sheet? }] }; the VPORT table)
    this.views = [];                // named views [{ name, cx, cy, w, h, layout? }] (NAMEDVIEW; the file's VIEW table)
    this.ucs = null;                // the current UCS { x, y, ang } (ucs.js; null = world) — not an edit: no undo, no unsaved mark (DR.8)
    this.ucsPrev = [];              // UCS Previous (this session)
    this.ucsNamed = [];             // saved UCSs [{ name, x, y, ang }] (UCS NA; the file's UCS table)
    this.viewTwist = 0;             // one pane's view turn to save / opened (radians; the active VPORT's twist, DR.8); split screen: doc.vports[].tw
    this.blockEdit = null;          // the block editor (BEDIT): { name, map, base, mark, from } while it is open
    this.refEdit = null;            // editing a block in place (REFEDIT, 0.6 DF.5): { ref, name, map, ids (the working set), m, mark }
    this.layers = new Map();        // name → { name, color, on, frozen, locked, plot, linetype, lineweight } (linetypes.js)
    this.linetypes = new Map();     // name → { name, description, pattern, shapes? } that a file brought (linetypes.js; standard ones built in)
    this.textStyles = new Map();    // name → { font, h, wf, obl } — a file's text styles (STYLE table; Properties lists them; dwg-props / cad-files)
    this.dimStyles = new Map();     // name → st — a file's named dimension styles (DIMSTYLE table; a dimension's `dimstyle` names one)
    this.blocks = new Map();        // name → { name, base:{x,y}, entities[], attdefs?[] }  (attributes: geom.attrTexts)
    // blocks.gen: changes whenever a block is set or removed or the drawing changes, so what is kept per block (geom.js blockBox) is checked once per change, not on every pointer move
    { let n = 0; const m = this.blocks; for (const k of ['set', 'delete', 'clear']) { const f = m[k]; m[k] = function (...a) { n++; return f.apply(this, a); }; } Object.defineProperty(m, 'gen', { get: () => this.version + ':' + n }); }
    this.ole = [];                  // OLE objects a DWG held that CadCraft does not show: [{ layer, flags, mode, data (base64) }], written back on save (0.7 D7.23, ole.js)
    this.solids = [];               // other programs' 3D solids (ACIS): [{ type, layer, color, acis }], shown read-only on the 3D tab, written back on save (0.7 D7.25, acis-cad.js)
    this.nextId = 1;
    // stableKeys (getter below): each object carries a key that never changes and is not handed out twice (H2/H4 of DC.27, file-keys.js); the file keeps it in CADCRAFT xdata
    this.current = { layer: '0', color: null, textHeight: 2.5, dim: { ...DIM_DEFAULTS }, linetype: null, lineweight: null };   // null = by layer
    this.meta = { name: 'Drawing1', units: '', source: '', version: '' };
    this.undoStack = [];
    this.redoStack = [];
    Object.defineProperty(this, 'held', { value: 0, writable: true });   // hold(): not part of the drawing, so swapContent leaves it
    this.version = 0;               // bumps on every change (renderers cache on it)
    this.paperOnlySteps = 0;        // steps that changed only sheet objects (modelVersion)
    this.objectOnlySteps = 0;       // steps that changed only objects in the model or on sheets, their order, or which layers show (defsVersion)
    this.changeLog = new Map();     // 0.13 PERF.28: version → the objects an edit changed ({ map → Set of ids }), or null when it was more than objects (noteVersion)
    this.savedVersion = 0;
    this.listeners = new Set();
    this.pending = null;
    this.constraints = [];          // gcons.js (model-space geometry only)
    this.params = { vars: [], links: [] };   // params.js
    this.solving = false;           // gcons/params-doc are writing a solved state: no re-solve
    this.onNote = null;             // (message) → void: constraints said something about an edit
    this.orsHidden = null;          // ORS.5 (objhide.js): a Set of ids hidden for this session (HIDEOBJECTS / ISOLATEOBJECTS); never saved, no undo
    this.liveHook = null;           // Studio Live (0.5 LV.8, live.js): hears each step, routes undo/redo; moves with the drawing in swapContent
    this.addLayer({ name: '0', color: 7 });
    this._m3d = new Model3D(this);   // the 3D model (model3d.js): its edits are ops { m3d } in this history; read it as doc.model3d
  }

  /** MW.1670: the drawing's materials, name → record (materials.js). */
  get materials() { return materialsOf(this); }
  /** The 3D model. 0.11 PERF.9: a big file's 3D faces are welded on first use (model3d.js settle), not while the drawing opens. */
  get model3d() { const m = this._m3d; if (m?.facesWaiting) m.settle(); return m; }

  /** Keys on objects (Settings › CadCraft › Merge-friendly files); a drawing can override the program's setting. */
  get stableKeys() { return this._sk ?? Doc.fileKeys; }
  set stableKeys(v) { this._sk = !!v; }

  /** A message about constraints (an edit refused, objects that followed). */
  note(msg) { this.lastNote = msg; this.onNote?.(msg); }
  /** Replace the constraints and parameters (inside a change: one undo step with the geometry). */
  setParametric({ constraints, params }) {
    this.mustBeInChange();
    this.pending.ops.push({ parametric: true, before: { constraints: this.constraints, params: this.params }, after: { constraints, params } });
    this.constraints = constraints; this.params = params;
  }

  get dirty() { return this.version !== this.savedVersion; }
  /** Like `version`, but the same after a step that changed only objects on sheets (a viewport's view after panning inside it,
   *  a note on a sheet): the model's picture is not built again for those. Any other change, undo and redo move it on. */
  get modelVersion() { return this.version - this.paperOnlySteps; }
  /** Like `version`, but the same after a step (also undone or redone) that changed only objects in the model or on sheets, their draw
   *  order, or which layers are on, thawed, locked or plotted: what a block draws as (its objects, the layers' colours, linetypes and
   *  lineweights, styles, settings) is then what it was, so the screen keeps the blocks it has built (view.js, blockforms.js). Every
   *  other way the version moves (a block, a layer's look, a style, a setting, touch(), a load) moves this too. */
  get defsVersion() { return this.version - this.objectOnlySteps; }
  static objectsOnly(step) {
    const look = (st) => JSON.stringify(st.list.map((l) => ({ ...l, on: 0, frozen: 0, locked: 0, plot: 0, newVpFrozen: 0 })));
    return !!step && step.ops.length > 0 && step.ops.every((op) => !!op.map || !!op.order || (!!op.layerState && look(op.before) === look(op.after)));
  }

  /** A setting the file keeps changed outside an undo step (the current dimension settings, sg-2173): the drawing needs saving. */
  touch() { this.version++; this.emit(); }

  /**
   * 0.13 PERF.28: say what the version just reached changed, so the picture cache (view.js) can rebuild only the objects that moved. `ops` = the step's operations
   * (change, undo, redo). A step made only of objects added, changed or removed is logged as { map → Set of ids }; anything else (layers, blocks, styles, order,
   * 3D, a very big step) as null = "everything". A version raised anywhere else (load, touch, live) has no entry: changedSince answers "everything" for it.
   */
  noteVersion(ops) {
    let d = null;
    if (ops && ops.length && ops.length <= LOG_OPS_MAX) {
      d = new Map();
      for (const op of ops) {
        if (!op.map || op.id === undefined || op.order || op.layouts || op.parametric || op.m3d || op.units || op.meta || op.views || op.layerState || op.style || op.block) { d = null; break; }
        let ids = d.get(op.map); if (!ids) d.set(op.map, ids = new Set()); ids.add(op.id);
      }
    }
    this.changeLog.set(this.version, d);
    if (this.changeLog.size > LOG_KEEP) this.changeLog.delete(this.changeLog.keys().next().value);
  }
  /** The ids on `map` that versions after `version` up to now changed, as a Set; null = more than that (rebuild everything). */
  changedSince(version, map) {
    if (!(version < this.version)) return null;
    const out = new Set();
    for (let v = version + 1; v <= this.version; v++) {
      if (!this.changeLog.has(v)) return null;
      const d = this.changeLog.get(v);
      if (!d) return null;
      const ids = d.get(map);
      if (ids) for (const id of ids) out.add(id);
    }
    return out;
  }

  /**
   * Trade drawings with another Doc (several drawings open, 0.4 part 2 Q.3; doctabs.js): every field moves except the
   * listeners and onNote, so the modules holding this Doc keep working while the drawing in it changes. Emits 'load'.
   */
  swapContent(other) {
    if (this.pending || other.pending) throw new Error('swapContent inside a change');   // i18n-ignore (a programming error)
    for (const k of new Set([...Object.keys(this), ...Object.keys(other)])) {
      if (k === 'listeners' || k === 'onNote') continue;
      const a = this[k]; this[k] = other[k]; other[k] = a;
    }
    if (this._m3d) this._m3d.doc = this;
    if (other._m3d) other._m3d.doc = other;
    this.liveHook?.moved(this); other.liveHook?.moved(other);
    this.emit('load');
  }

  // ---- spaces ----
  get entities() { return this.space; }
  get inModel() { return this.space === this.model; }
  /** The open layout, or null in model space. */
  get layout() { return this.layouts.find((l) => l.entities === this.space) || null; }
  /** Open the model (null) or a layout (object or name). Not an edit: not undone. */
  setSpace(which) {
    const l = which === null || which === undefined ? null : typeof which === 'string' ? this.layouts.find((x) => x.name === which) : which;
    const next = l ? l.entities : this.model;
    if (next === this.space) return;
    this.space = next;
    this.emit('space');
  }
  markSaved() { this.savedVersion = this.version; this.emit(); }

  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit(kind = 'change') { for (const fn of this.listeners) fn(kind, this); }

  // ---- layers ----
  addLayer(l) {
    const layer = { name: l.name, color: l.color ?? 7, on: l.on ?? true, frozen: !!l.frozen, locked: !!l.locked, plot: l.plot ?? true,
      linetype: typeof l.linetype === 'string' && l.linetype ? l.linetype : 'Continuous', lineweight: Number.isFinite(l.lineweight) ? l.lineweight : -3,
      ...(Number.isFinite(l.tr) ? { tr: l.tr } : {}),   // VX.2: the layer's transparency (walk.js trOf reads layer.tr); it was dropped here
      ...(cleanMode(l.bm) ? { bm: cleanMode(l.bm) } : {}),   // VX.6: the layer's blend mode (walk.js reads layer.bm; lib/vectorfx/blend.js)
      ...(typeof l.mat === 'string' && l.mat ? { mat: l.mat.slice(0, 255) } : {}),   // MW.1670: the layer's material
      ...(l.newVpFrozen ? { newVpFrozen: true } : {}),   // frozen in new viewports (VP.2: MVIEW freezes it in the viewports it makes)
      ...(typeof l.pstyle === 'string' && l.pstyle ? { pstyle: l.pstyle.slice(0, 64) } : {}),   // ORS3.2: the layer's named plot style
      ...(bookOf(l) ? { bookColor: { ...l.bookColor } } : {}) };   // FX.860: the color book name of its color
    this.layers.set(layer.name, layer);
    return layer;
  }
  layer(name) { return this.layers.get(name) || this.addLayer({ name }); }
  /** What a new object takes besides layer and colour: the current linetype / lineweight when they are not by layer (C8), the current linetype scale when it is not 1 (CELTSCALE), and the color book name of the current color (FX.860). */
  currentStyle() {
    const o = {};
    if (this.current.linetype) o.lt = this.current.linetype;
    if (Number.isFinite(this.current.lineweight)) o.lw = this.current.lineweight;
    if (this.current.lts > 0 && this.current.lts !== 1) o.lts = this.current.lts;
    if (bookOf(this.current)) o.bookColor = { ...this.current.bookColor };
    return o;
  }
  /** The layer table and the current layer, as an undo step keeps them. */
  layerState() { return { list: [...this.layers.values()].map((l) => ({ ...l })), current: this.current.layer }; }
  /** Replace the layer table and the current layer (inside a change: undoable; the layer tools of layertools.js). */
  setLayerState(state) {
    this.mustBeInChange();
    const before = this.layerState();
    this.layers.clear();
    for (const l of state.list) { const c = { ...l }; if (!bookOf(c)) delete c.bookColor; this.layers.set(l.name, c); }   // FX.860: a name goes with its color
    if (!this.layers.has('0')) this.addLayer({ name: '0', color: 7 });
    this.current.layer = this.layers.has(state.current) ? state.current : '0';
    this.pending.ops.push({ layerState: true, before, after: this.layerState() });
    this.layersMoved = true;
  }
  /**
   * Change a layer (name, color, on, frozen, locked, plot) and/or make it current (`{ current: true }` also turns it on
   * and thaws it). One undo step since 0.4 (C24), or part of the change it runs in. A new name moves the objects on the
   * layer — model, sheets and blocks — in the same step.
   */
  setLayer(name, patch = {}, { current = false } = {}) {
    const rename = patch.name && patch.name !== name ? patch.name : null;
    this.change(rename ? 'RENAME LAYER' : 'LAYER', () => {
      const state = this.layerState();
      let l = state.list.find((x) => x.name === name);
      if (!l) { l = { name, color: 7, on: true, frozen: false, locked: false, plot: true }; state.list.push(l); }
      Object.assign(l, patch);
      if (current) { l.on = true; l.frozen = false; state.current = l.name; }
      if (rename) {
        if (state.current === name) state.current = rename;
        moveLayers(this, layerNames([[name, rename]], { layers: this.layers }));
      }
      this.setLayerState(state);
    });
    this.emitLayers();
  }
  emitLayers() { if (this.layersMoved && !this.pending) { this.layersMoved = false; this.emit('layers'); } }
  visible(e) { const l = this.layers.get(e.layer); return (!l || (l.on && !l.frozen)) && !this.refHidden(e) && shownByClass(this, e) && shownByFloor(this, e) && !(this.orsHidden && this.orsHidden.has(e.id)) && !(e.ann && annoHidden(this, e)); }   // ORS.26: an annotative object not listed for the model's annotation scale, with "show all" off   // ORS.5: hidden objects
  /** ORS.28 (lockedlayers.js): shown and held back from edits by its layer's lock alone (what "pick objects on locked layers" lets a click reach). */
  lockedOnly(e) { const l = this.layers.get(e.layer); return !!(l && l.locked) && this.visible(e) && !this.refFaded(e) && editableOnFloor(this, e); }
  editable(e) { const l = this.layers.get(e.layer); return this.visible(e) && !(l && l.locked) && !this.refFaded(e) && editableOnFloor(this, e); }
  /** REFEDIT (0.6 DF.5): the reference being edited stays out of sight, and only the working set can be changed. */
  refHidden(e) { const r = this.refEdit; return !!r && e?.id === r.ref && this.space === r.map; }
  refFaded(e) { const r = this.refEdit; return !!r && this.space === r.map && !!e && !r.ids.has(e.id); }

  // ---- reading ----
  get(id) { return this.entities.get(id); }
  all() { return [...this.entities.values()]; }
  count() { return this.entities.size; }

  // ---- changes ----
  change(label, fn) {
    if (this.pending) return fn();             // nested: part of the outer change
    this.pending = { label, ops: [] };
    let result;
    try { result = fn(); }
    catch (err) { this.rollback(this.pending.ops); this.pending = null; throw err; }
    // add-ons' follow-up edits (0.4 part 2 A.3/A.4, addons/cadcraft-api.js): inside this step, before it is recorded
    if (this.pending.ops.length && Doc.editHooks.size && !this.solving) {
      const ops = this.pending.ops.slice();
      for (const h of [...Doc.editHooks]) { try { h(this, ops); } catch (err) { console.error('An add-on\'s change hook failed:', err); } }   // i18n-ignore (developer message)
    }
    if (this.pending.ops.length && this.constraints.length && !this.solving) {
      // constrained geometry moved: the rest follows, or the whole change is refused (gcons.afterEdit)
      let verdict = null;
      try { verdict = afterEdit(this, this.pending.ops); } catch (err) { this.rollback(this.pending.ops); this.pending = null; throw err; }
      if (verdict?.refuse) { this.rollback(this.pending.ops); this.pending = null; this.note(verdict.refuse); return result; }
    }
    if (this.pending.snaps) Doc.settleRemovals(this.pending);   // ORS.4
    const step = this.pending;
    this.pending = null;
    if (step.ops.length) {
      this.undoStack.push(step);
      this.dropOldSteps();
      this.redoStack.length = 0;
      this.liveHook?.step(step);
      this.version++;
      // sheets only (not the model, not a block being edited). A block that is NEW in this step and that nothing in the model or in another
      // block names is a sheet's too (a picture pasted on a sheet defines one): the model's picture, which every viewport draws, is kept
      if (step.ops.every((op) => (op.map ? !op.order && this.layouts.some((l) => l.entities === op.map) : !!op.block && !op.before && !this.modelNames(op.block)))) this.paperOnlySteps++;
      if (Doc.objectsOnly(step)) this.objectOnlySteps++;   // no block, layer look, style or setting changed (defsVersion)
      this.noteVersion(step.ops);
      this.emit();
      this.emitLayers();
    }
    return result;
  }

  add(e, map = this.space) {
    this.mustBeInChange();
    const ent = { color: null, ...e, layer: e.layer ?? this.current.layer };
    if (!bookOf(ent)) delete ent.bookColor;   // FX.860: a color book name goes with its color
    ent.id = this.nextId++;
    if (this.stableKeys) ent.key = newKey();   // a copy (...e) never shares its original's key
    // A copy must not share mutable dictionary values with the source or its undo history.
    if (ent._dwgXrecords) ent._dwgXrecords = structuredClone(ent._dwgXrecords);
    delete ent.handle;   // nor the handle its original came with from a DXF (FX.240); the next DXF save gives it one
    if (!this.layers.has(ent.layer)) ensureLayer(this, ent.layer);   // MW.71: a layer made for a kind of object takes the look its table holds
    map.set(ent.id, ent);
    if (this.refEdit && map === this.refEdit.map) this.refEdit.ids.add(ent.id);   // drawn while editing in place: it joins the working set
    this.pending.ops.push({ map, id: ent.id, before: null, after: ent });
    return ent;
  }
  update(id, e, map = this.space) {
    this.mustBeInChange();
    const before = map.get(id);
    if (!before) return null;
    const after = { ...e, id };
    if (!bookOf(after)) delete after.bookColor;   // FX.860
    map.set(id, after);
    this.pending.ops.push({ map, id, before, after });
    return after;
  }
  remove(id, map = this.space) {
    this.mustBeInChange();
    const before = map.get(id);
    if (!before) return;
    const op = { map, id, before, after: null };
    this.noteRemoval(op);   // ORS.4: where it sat in the draw order, so an undo puts it back there
    map.delete(id);
    this.pending.ops.push(op);
  }
  /**
   * OOPS: put objects that an earlier step removed back, as they were and where they were in the draw order. Inside a change. `gone` = that
   * step's removals of one space. Under their own ids; in a live session as new objects, as anything drawn there. `pending.restored` has
   * their ids: for the change hooks that deal with copies, these are none. → [[id it had, id it has], …]
   */
  restoreAll(gone, map = this.space) {
    this.mustBeInChange();
    const back = [], restored = (this.pending.restored ??= new Set());
    for (const op of gone) {
      const e = op.before;
      if (map.has(op.id)) continue;
      let id = op.id;
      if (this.liveHook) id = this.add(e, map).id;
      else {
        if (!this.layers.has(e.layer)) ensureLayer(this, e.layer);
        map.set(id, e);
        this.pending.ops.push({ map, id, before: null, after: e });
      }
      restored.add(id);
      back.push({ was: op.id, map, id, prev: op.prev ?? null, pos: op.pos ?? 0, sid: op.sid });
    }
    const from = [...map.keys()];
    this.placeRestored(back);
    const to = [...map.keys()];
    if (to.some((id, i) => id !== from[i])) { Doc.applyOrder(map, from); this.reorder(to, map); }   // as an op of its own, so Redo has it too
    return back.map((b) => [b.was, b.id]);
  }
  /** ORS.4: before a removal, keep the space's draw order once for this change (one array, not one per object). */
  noteRemoval(op) {
    if (op.map.size < 2 && !this.pending.snaps?.has(op.map)) return;
    const snaps = this.pending.snaps ||= new Map();
    let s = snaps.get(op.map);
    if (!s) { s = { keys: [...op.map.keys()], ops: [] }; snaps.set(op.map, s); }
    s.ops.push(op);
  }
  /** ORS.4: when the change ends, each removed object learns the object before it that stays (`prev`, null = first) and its place (`pos`). */
  static settleRemovals(p) {
    for (const s of p.snaps.values()) {
      const gone = new Map(s.ops.map((o) => [o.id, o]));
      let left = gone.size, lastKept = null;
      const sid = ++Doc.removalSteps;
      for (let i = 0; i < s.keys.length && left; i++) {
        const op = gone.get(s.keys[i]);
        if (op) { op.prev = lastKept; op.pos = i; op.sid = sid; left--; if (!left && gone.size === 1 && i === s.keys.length - 1) op.tail = true; }
        else lastKept = s.keys[i];
      }
    }
    p.snaps = null;
  }
  /** ORS.4: objects an undo brought back were appended; put each after the object that was before it (same neighbour: the order it had). */
  placeRestored(back) {
    const byMap = new Map();
    for (const op of back) { const l = byMap.get(op.map); if (l) l.push(op); else byMap.set(op.map, [op]); }
    for (const [map, list] of byMap) {
      if (list.length === 1 && list[0].tail) continue;   // the last object, appended where it was
      const seq = [];   // in the order they were put back: a later step's first, inside one step the one that sat last first
      for (let i = 0; i < list.length;) {
        let j = i; while (j < list.length && list[j].sid === list[i].sid) j++;
        seq.push(...list.slice(i, j).sort((a, b) => b.pos - a.pos));
        i = j;
      }
      const back2 = new Set(seq.map((o) => o.id)), kids = new Map();
      for (const o of seq) { const l = kids.get(o.prev); if (l) l.unshift(o.id); else kids.set(o.prev, [o.id]); }
      const out = [], seen = new Set();
      const emit = (k) => { for (const id of kids.get(k) || []) { if (seen.has(id)) continue; seen.add(id); out.push(id); emit(id); } };
      emit(null);
      for (const id of map.keys()) { if (back2.has(id)) continue; out.push(id); emit(id); }
      for (const o of seq) if (!seen.has(o.id)) out.push(o.id);   // its neighbour is gone too: at the end, as before
      let same = out.length === map.size, i = 0;
      if (same) for (const id of map.keys()) if (out[i++] !== id) { same = false; break; }
      if (!same) Doc.applyOrder(map, out);
    }
  }
  /** Add or replace a block definition ({ name, base, entities }). Inserts follow it. */
  defineBlock(b) {
    this.mustBeInChange();
    const before = this.blocks.get(b.name) || null;
    const after = { name: b.name, base: { x: b.base?.x || 0, y: b.base?.y || 0 }, entities: b.entities.map((e) => { const c = { ...e }; delete c.id; return c; }) };
    if (b.attdefs?.length) after.attdefs = b.attdefs.map((d) => ({ ...d }));
    if (Array.isArray(b.constr) && b.constr.length) after.constr = b.constr.map((e) => { const c = { ...e, constr: true }; delete c.id; return c; });   // ORS2.9: construction geometry kept apart (bconstruct.js)
    { const so = b.solids ?? before?.solids; if (Array.isArray(so) && so.length) after.solids = so; }   // sg-2323: a redefined block keeps the solids it came with
    if (b.xref && typeof b.xref === 'object') after.xref = { ...b.xref };   // a linked drawing (xref.js, 0.4 C35)
    if (b.dyn && typeof b.dyn === 'object') after.dyn = b.dyn;   // a dynamic block (dyn-blocks.js): saving checks it still lines up
    { const bp = !after.dyn && !after.xref ? cleanBp(b.bp) : null; if (bp) after.bp = bp; }   // 0.10 SU.1804 (blockparams.js)
    this.blocks.set(b.name, after);
    this.pending.ops.push({ block: b.name, before, after });
    return after;
  }
  removeBlock(name) {
    this.mustBeInChange();
    const before = this.blocks.get(name);
    if (!before) return;
    this.blocks.delete(name);
    this.pending.ops.push({ block: name, before, after: null });
  }
  /** Replace the list of layouts (add, remove, rename, re-order, change paper). */
  /** Change drawing settings kept in meta (lunits, luprec) inside a change: undoable, and the drawing counts as changed. */
  setMeta(patch) {
    this.mustBeInChange();
    const before = {};
    for (const k of Object.keys(patch)) before[k] = this.meta[k];
    this.pending.ops.push({ meta: true, before, after: { ...patch } });
    Object.assign(this.meta, patch);
  }
  /** Set (or with null remove) one named style: table 'dimStyles' | 'textStyles' | 'linetypes' (inside a change: undoable; WL.12 copies values with it). */
  setStyle(table, name, value) {
    this.mustBeInChange();
    if (table !== 'dimStyles' && table !== 'textStyles' && table !== 'linetypes') throw new Error('setStyle: dimStyles, textStyles or linetypes');   // i18n-ignore: for developers
    const before = this[table].get(name) || null;
    this.pending.ops.push({ style: table, name, before, after: value ? { ...value } : null });
    if (value) this[table].set(name, { ...value }); else this[table].delete(name);
  }
  /** Replace the named views (inside a change: undoable). */
  setViews(list) {
    this.mustBeInChange();
    this.pending.ops.push({ views: true, before: this.views, after: list });
    this.views = list;
  }
  setLayouts(list) {
    this.mustBeInChange();
    if (this.meta.reviewNotes) {   // MW.1338: a renamed sheet takes its review notes along, in this same step
      let moved = false;
      const names = new Map();
      for (const l of list) { const was = this.layouts.find((o) => o.entities === l.entities); if (was && was.name !== l.name) names.set(was.name, l.name); }
      const next = this.meta.reviewNotes.map((n) => (names.has(n.space) ? ((moved = true), { ...n, space: names.get(n.space) }) : n));
      if (moved) this.setMeta({ reviewNotes: next });
    }
    if (this.meta.guides) {   // VX.1: a sheet renamed (the same entities under another name) takes its guides and zero point along, in this same step
      let g = this.meta.guides;
      for (const l of list) { const was = this.layouts.find((o) => o.entities === l.entities); if (was && was.name !== l.name) g = renameGuideSheet(g, was.name, l.name); }
      if (g !== this.meta.guides) this.setMeta({ guides: g });
    }
    this.pending.ops.push({ layouts: true, before: this.layouts, after: list });
    this.layouts = list;
    if (!this.inModel && !list.some((l) => l.entities === this.space)) this.space = this.model;
  }
  /**
   * ORS.4 (draworder.js): put a space's objects in a new draw order (the Map's insertion order). `ids` = every id of `map` in the new
   * order; ids it leaves out keep their relative order after the listed ones. Inside a change: one undo step. The op carries
   * `space`, not `map`, so the hooks that read object ops (`op.map`) pass over it.
   */
  reorder(ids, map = this.space) {
    this.mustBeInChange();
    const from = [...map.keys()], seen = new Set(), to = [];
    for (const id of ids) if (map.has(id) && !seen.has(id)) { seen.add(id); to.push(id); }
    for (const id of from) if (!seen.has(id)) to.push(id);
    if (to.every((id, i) => id === from[i])) return false;
    this.pending.ops.push({ order: true, space: map, from, to });
    Doc.applyOrder(map, to);
    return true;
  }
  static applyOrder(map, order) {   // ORS.4
    const ents = new Map(map);
    map.clear();
    for (const id of order) if (ents.has(id)) { map.set(id, ents.get(id)); ents.delete(id); }
    for (const [id, e] of ents) map.set(id, e);
  }
  mustBeInChange() { if (!this.pending) throw new Error('Edits go through doc.change()'); }   // i18n-ignore: for developers
  /** The kept solids, surfaces and meshes of model space (acis-cad.js), replaced as part of the undo step. */
  setSolids(list) {
    this.mustBeInChange();
    this.pending.ops.push({ solids: true, before: this.solids, after: list });
    this.solids = list;
  }

  apply(op, forward) {
    const v = forward ? op.after : op.before;
    if (op.order) { Doc.applyOrder(op.space, forward ? op.to : op.from); return; }   // ORS.4: draw order
    if (op.layouts) {
      this.layouts = v;
      if (!this.inModel && !v.some((l) => l.entities === this.space)) { this.space = this.model; this.spaceLost = true; }
    } else if (op.parametric) { this.constraints = v.constraints; this.params = v.params; }
    else if (op.m3d) this.model3d.restore(v);
    else if (op.solids) this.solids = v;   // setSolids: the kept objects of other programs (BOUNDARYCUT)
    else if (op.units) this.meta.units = v;   // model3d.js setUnits: the units and the 3D model's scale, one step
    else if (op.meta) Object.assign(this.meta, v);   // setMeta: the length format (units.js)
    else if (op.dimCurrent) {                         // dimstyles.js setLive: which dimension style is current, and its settings
      const from = forward ? op.before : op.after, dim = op.other ? { ...v } : { ...this.current.dim };
      // not another style: only what this step changed, so a setting typed since (DIMSCALE) stays
      if (!op.other) for (const k of new Set([...Object.keys(from), ...Object.keys(v)])) if (from[k] !== v[k]) { if (v[k] === undefined) delete dim[k]; else dim[k] = v[k]; }
      this.current.dim = dim; this.current.dimstyle = op.names[forward ? 1 : 0];
    }
    else if (op.views) this.views = v;               // setViews: named views
    else if (op.layerState) {                         // setLayerState / setLayer: the layer table and current layer
      const list = this.liveHook ? layersSince((forward ? op.before : op.after).list, v.list, this.layers) : v.list;
      this.layers.clear();
      for (const l of list) this.layers.set(l.name, { ...l });
      this.current.layer = this.liveHook && !this.layers.has(v.current) ? '0' : v.current;
      this.layersMoved = true;
    }
    else if (op.style) { if (v) this[op.style].set(op.name, { ...v }); else this[op.style].delete(op.name); }   // setStyle
    else if (op.block) { if (v) this.blocks.set(op.block, v); else this.blocks.delete(op.block); }
    else if (v) op.map.set(op.id, v); else op.map.delete(op.id);
  }
  rollback(ops) {
    let back = null, i = ops.length - 1;
    try { for (; i >= 0; i--) { const op = ops[i]; this.apply(op, false); if (op.prev !== undefined && op.after === null && op.before) (back ||= []).push(op); } }   // ORS.4
    catch (err) { while (++i < ops.length) this.apply(ops[i], true); throw err; }   // all of a step or none of it
    if (back) this.placeRestored(back);
  }

  /** Undo steps recorded so far — pass to squash() to fold everything after it into one step. */
  mark() { return this.undoStack.length; }
  /**
   * Undo keeps the last UNDO_STEPS steps. An older one is emptied but keeps its place and its name, so a place in the list (a mark, or a length somebody
   * remembers) stays right. While a command or a script runs nothing is emptied, because all its steps become one at the end:
   * `const release = doc.hold()` before the mark, release() after the squash.
   */
  hold() {
    let on = true;
    this.held++;
    return () => { if (on) { on = false; this.held--; this.dropOldSteps(); } };
  }
  dropOldSteps() {
    if (this.held || this.blockEdit || this.refEdit) return;
    const st = this.undoStack;
    for (let i = st.length - UNDO_STEPS - 1; i >= 0 && !st[i].dropped; i--) st[i] = { label: st[i].label, ops: [], dropped: true, live: true };   // live: in a live session its own list decides, as with an empty one
  }
  squash(mark, label) {
    if (this.undoStack.length - mark < 2) { if (this.undoStack.length > mark) this.undoStack[mark].label = label; return; }
    const steps = this.undoStack.splice(mark);
    this.undoStack.push({ label, ops: steps.flatMap((s) => s.ops), ...(steps.some((s) => s.live) ? { live: true } : {}) });
  }

  /** Take back every step made since mark(). `forget`: for good, no Redo (an edit that is discarded, a preview). */
  undoTo(mark, forget = false) {
    // live: undo() goes by person there and leaves this list as long as it was, so counting it down would never end
    if (this.liveHook) { if (this.undoStack.length > mark) this.liveHook.undoTo(mark, forget); }
    else while (this.undoStack.length > mark && this.undo() !== null);
    if (forget) this.redoStack.length = 0;
  }

  get canUndo() { const top = this.undoStack[this.undoStack.length - 1]; return !!top && !top.dropped; }
  get canRedo() { return this.redoStack.length > 0; }
  undo() {
    if (this.liveHook) { const r = this.liveHook.undo('undo'); if (r !== undefined) return r; }   // live: your own work, per person
    const top = this.undoStack[this.undoStack.length - 1];
    if (top?.wall) { this.note(top.wall); return null; }   // MW.1335: a step Undo does not pass (a linked drawing edited in place and written)
    const step = this.undoStack.pop();
    if (!step || step.dropped) return null;
    try { this.rollback(step.ops); } catch (err) { this.undoStack.push(step); throw err; }   // a failed Undo uses up no step
    this.redoStack.push(step);
    this.liveHook?.undone(step, 'undo');
    this.afterHistory(step);
    return step.label;
  }
  redo() {
    if (this.liveHook) { const r = this.liveHook.undo('redo'); if (r !== undefined) return r; }
    const step = this.redoStack.pop();
    if (!step) return null;
    let done = 0;
    try { for (; done < step.ops.length; done++) this.apply(step.ops[done], true); }
    catch (err) { while (done--) this.apply(step.ops[done], false); this.redoStack.push(step); throw err; }
    this.undoStack.push(step);
    this.liveHook?.undone(step, 'redo');
    this.afterHistory(step);
    return step.label;
  }
  afterHistory(step = null) {
    this.version++;
    if (Doc.objectsOnly(step)) this.objectOnlySteps++;
    this.noteVersion(step ? step.ops : null);   // 0.13 PERF.28
    if (this.spaceLost) { this.spaceLost = false; this.emit('space'); }
    this.emit();
    this.emitLayers();
  }

  /** Every entity, in every space (for saving and statistics). */
  *everyEntity() {
    yield* this.model.values();
    for (const l of this.layouts) yield* l.entities.values();
  }
  /** 0.11 PERF.9: blockUses for every block in one pass (block name → count), kept while the drawing's version stays (the Blocks panel
   *  asked blockUses once per row: one walk over every object per block shown). Read it between steps, not inside a doc.change. */
  blockUseCounts() {
    if (this._useCounts && this._useCounts.v === this.version) return this._useCounts.m;
    const m = new Map(), add = (e) => { if (e.block !== undefined) m.set(e.block, (m.get(e.block) || 0) + 1); };
    for (const e of this.everyEntity()) add(e);
    for (const b of this.blocks.values()) for (const e of b.entities) add(e);
    this._useCounts = { v: this.version, m };
    return m;
  }
  /** Inserts (and dimensions) that use a block, in any space or inside other blocks. */
  /** Does the model, or any other block, hold a reference to block `name`? (Sheets are not looked at.) */
  modelNames(name) {
    for (const e of this.model.values()) if (e.block === name) return true;
    for (const b of this.blocks.values()) if (b.name !== name) for (const e of b.entities) if (e.block === name) return true;
    return false;
  }

  blockUses(name) {
    let n = 0;
    for (const e of this.everyEntity()) if (e.block === name) n++;
    for (const b of this.blocks.values()) for (const e of b.entities) if (e.block === name) n++;
    return n;
  }

  /** Replace everything (open / new). Not undoable; the caller asks about unsaved changes first. */
  /** 0.11 PERF.9 / PERF.30 (perf-finish-11): load() runs loadSteps() at once; loadAsync() runs the same steps in slices of about `budget` ms
   *  (slices.js), so a drawing of 100,000 objects never holds the page in one task. Until it resolves the drawing is half filled: callers
   *  (open-ui.js) keep the page busy meanwhile. */
  load(input = {}) { return runNow(this.loadSteps(input)); }
  loadAsync(input = {}, { budget = 40, signal = null } = {}) { return runSliced(this.loadSteps(input), { budget, signal }); }   // MW.1114: signal = Stop; rejects with AbortError, the drawing is then half filled (open-ui.js puts it back)
  *loadSteps({ entities = [], layers = [], blocks = [], layouts = [], meta = {}, dimStyle = null, parametric = null, report = null, views = [], linetypes = [], vports = null, textStyles = null, dimStyles = null, dimStyleName = null, ucs = null, viewTwist = 0, plotStyles = null, geo = null, ole = null, pictures = null, solids = null, laser = null, addons = null, kindLayers = null, mleaderStyles = null, guides = null, standards = null, layerBlend = null, addonData = null, reviewNotes = null } = {}) {
    if (this.liveHook) this.liveHook.replaced();   // another drawing replaces the live one here: the session ends for this window
    this.viewTwist = Number.isFinite(viewTwist) && Math.abs(viewTwist) <= 100 ? viewTwist : 0;
    // the file's UCS (DR.8, cad-files): { current: {x, y, ang} | null, named: [{ name, x, y, ang }] } — checked like any file data
    this.ucs = cleanUcs(ucs?.current);
    this.ucsPrev = [];
    this.ucsNamed = (Array.isArray(ucs?.named) ? ucs.named : []).map((u) => (u && typeof u.name === 'string' && UCS_NAME_RE.test(u.name) && ucsData(u) ? { name: u.name, ...ucsData(u) } : null)).filter(Boolean).slice(0, 1000);
    const in3d = split3d(arguments[0]);   // 3DFACEs and CadCraft's 3D model (model3d.js) are not 2D objects
    this.viewState = cleanViewState(arguments[0]?.viewState);   // ORS2.13: the view the file was saved at (cadcraft.js / open-ui.js put it back)
    this.vports = cleanPanes(vports);   // split screen the file was saved with (its VPORT table, panes.js shape); cadcraft.js restores it
    this.model.clear(); this.layers.clear(); this.blocks.clear();
    this.ole = Array.isArray(ole) ? ole.filter((o) => o && typeof o.data === 'string' && o.data).slice(0, 500).map((o) => ({ layer: String(o.layer || '0'), flags: o.flags | 0, mode: o.mode | 0, data: o.data, ...(typeof o.block === 'string' ? { block: o.block } : {}), ...(typeof o.layout === 'string' ? { layout: o.layout } : {}) })) : [];   // kept OLE data (0.7 D7.23), with its block or sheet
    this.solids = cleanSolids(solids);   // kept 3D solids (0.7 D7.25)
    if (Array.isArray(pictures)) { if (!(this.pictures instanceof Map)) this.pictures = new Map(); for (const p of pictures) if (p && p.key && p.bytes) this.pictures.set(p.key, p); }   // an object's own preview picture (ole.js)
    this.layouts = [];
    this.space = this.model;
    this.blockEdit = null;
    this.refEdit = null;
    this.orsHidden = null;   // ORS.5: ids start again at 1
    this.nextId = 1;
    this.addLayer({ name: '0', color: 7 });
    for (const l of layers) this.addLayer(l);
    for (const b of blocks) this.blocks.set(b.name, { name: b.name, base: b.base || { x: 0, y: 0 }, entities: b.entities, ...(b.attdefs?.length ? { attdefs: b.attdefs } : {}), ...(b.constr?.length ? { constr: b.constr } : {}),   // ORS2.9
      ...(b.solids?.length ? { solids: cleanSolids(b.solids) } : {}),   // sg-2323: solids / surfaces / meshes in the block (acis-cad.js), drawn in plan through every reference
      ...(b.xref && typeof b.xref === 'object' ? { xref: { path: String(b.xref.path || '').slice(0, 1024), ...(typeof b.xref.of === 'string' && b.xref.of ? { of: b.xref.of.slice(0, 255) } : {}), ...(b.xref.overlay === true ? { overlay: true } : {}), ...(b.xref.link && typeof b.xref.link === 'object' ? { link: { state: String(b.xref.link.state || '').slice(0, 16) } } : {}), ...(typeof b.xref.ifc?.level === 'string' && Number.isFinite(b.xref.ifc.cut) ? { ifc: { ...b.xref.ifc } } : {}) } } : {}),   // a linked drawing a file names (xref.js)
      ...(b.dyn && typeof b.dyn === 'object' ? { dyn: b.dyn } : b.bp && !b.xref && cleanBp(b.bp) ? { bp: cleanBp(b.bp) } : {}) });   // a dynamic block's hidden entities and states (dyn-blocks.js, cad-files 0.5)
    this.dynSrc = arguments[0]?.dynSrc && Array.isArray(arguments[0].dynSrc.objects) ? arguments[0].dynSrc : null;   // the file's dynamic-block objects (dwg-save.js)
    const seenKeys = new Set(), seenHandles = new Set();
    const self = this, tick = ticker(256);
    const fill = function* (map, list, space = 'f') {   // a file's keys are kept; an object without one (or sharing one) gets the key its place in the file gives, the same for everyone who opens it
      let i = 0;
      for (const e of list) {
        const ent = { color: null, ...e, layer: e.layer || '0', id: self.nextId++ };
        if (self.stableKeys && e.type !== undefined) { if (!validKey(ent.key) || seenKeys.has(ent.key)) ent.key = space + (i); seenKeys.add(ent.key); } else delete ent.key;
        if (ent.handle !== undefined) { if (typeof ent.handle !== 'string' || seenHandles.has(ent.handle)) delete ent.handle; else seenHandles.add(ent.handle); }   // FX.240: a DXF's handle, never held by two objects
        i++;
        self.layer(ent.layer);
        map.set(ent.id, ent);
        if (tick()) yield;
      }
    };
    yield* fill(this.model, joinLeaderFrames(mleaderStyles?.assign ? applyMlAssign(entities, mleaderStyles.assign) : entities, (l) => landing(l).end));   // MW.1342: a leader and its frame come back as one   // MW.1204: which multileader uses which named style (a DXF or DWG file's copy)
    // constraints from the file: its CCREF keys → this session's ids (gcons.resolveParametric checks everything)
    const refs = new Map();
    for (const e of this.model.values()) if (e.ccref !== undefined) { if (parametric) refs.set(String(e.ccref), { id: e.id, e }); delete e.ccref; }
    this.constraints = []; this.params = { vars: [], links: [] };
    if (parametric) {
      const got = resolveParametric(parametric, refs);
      this.constraints = got.constraints; this.params = got.params;
      if (report && Array.isArray(report.notes)) report.notes.push(...got.notes);
      this.loadNotes = got.notes;
    }
    const psIn = cleanPlotStyles(plotStyles);   // the drawing's plot style tables (plotstyle.js; untrusted)
    for (const l of layouts) {
      const map = new Map();
      yield* fill(map, l.entities || [], 'l' + this.layouts.length + 'f');
      const ps = String(psIn.layouts[l.name] || l.plotStyle || '').trim().replace(/\.ctb$/i, '').slice(0, 64);   // plot style table (0.6 DC.14)
      const psu = psIn.layoutSetups[l.name] || (typeof l.pageSetup === 'string' ? l.pageSetup : '');   // ORS3.1: the sheet's current page setup
      this.layouts.push({ name: l.name, paper: { x0: 0, y0: 0, ...l.paper }, entities: map, ...(ps ? { plotStyle: ps } : {}), ...(psu ? { pageSetup: psu } : {}) });
    }
    this.views = (Array.isArray(views) ? views : []).filter((v) => v && typeof v.name === 'string' && v.name && [v.cx, v.cy, v.w, v.h].every(Number.isFinite) && v.w > 0 && v.h > 0)
      .map((v) => ({ name: v.name.slice(0, 255), cx: v.cx, cy: v.cy, w: v.w, h: v.h, ...(typeof v.layout === 'string' ? { layout: v.layout } : {}) }));
    this.meta = { name: 'Drawing1', units: '', source: '', version: '', ...meta };
    delete this.meta.plotStyles;
    if (psIn.tables.length || psIn.model) this.meta.plotStyles = { tables: psIn.tables, model: psIn.model };
    delete this.meta.pageSetups;
    if (psIn.pageSetups.setups.length || psIn.pageSetups.papers.length) this.meta.pageSetups = psIn.pageSetups;   // ORS3.1: named page setups, kept with the drawing
    delete this.meta.plotWindows;
    if (psIn.windows) this.meta.plotWindows = psIn.windows;   // MW.202: the Plot dialog's several windows, kept with the drawing
    for (const [ln, sn] of Object.entries(psIn.layerStyles)) { const L = this.layers.get(ln); if (L) L.pstyle = sn; }   // ORS3.2: layers' named plot styles
    delete this.meta.laser;
    const lzIn = keptJob(laser ?? meta.laser);   // the Laser panel's settings kept with the drawing (0.7 SU.772, laser-file.js; untrusted)
    if (lzIn) this.meta.laser = lzIn;
    delete this.meta.addons;
    const adIn = cleanAddons(addons ?? meta.addons);   // which add-ons the drawing's data came from (0.8 AL.6, addons-file.js; untrusted)
    if (adIn) this.meta.addons = adIn;
    delete this.meta.kindLayers;
    const klIn = cleanKindLayers(kindLayers ?? meta.kindLayers);   // MW.71: a layer for each kind of new object (kind-layers.js; untrusted)
    if (klIn) this.meta.kindLayers = klIn;
    delete this.meta.mleaderStyles;
    const mlIn = cleanMlStyles(mleaderStyles?.table ?? meta.mleaderStyles);   // MW.1204: named multileader styles (mleaderstyle.js; untrusted)
    if (mlIn) this.meta.mleaderStyles = mlIn;
    for (const [ln, bm] of Object.entries(cleanLayerBlend(layerBlend) || {})) { const L = this.layers.get(ln); if (L) L.bm = bm; }   // VX.6: layer blend modes (blend-file.js; untrusted)
    delete this.meta.addonData;
    const adtIn = cleanAddonData(addonData ?? meta.addonData);   // VX.8: what add-ons keep in the drawing (addondata-file.js; untrusted)
    if (adtIn) this.meta.addonData = adtIn;
    delete this.meta.guides;
    const guIn = cleanGuideSet(guides ?? meta.guides);   // VX.1: guide lines and ruler zero points (guides-file.js; untrusted)
    if (guIn) this.meta.guides = guIn;
    delete this.meta.reviewNotes;
    const rnIn = cleanNotes(reviewNotes ?? meta.reviewNotes);   // MW.1338: review notes (reviewnotes.js; untrusted)
    if (rnIn) this.meta.reviewNotes = rnIn;
    delete this.meta.standards;
    const stIn = cleanStandardsRecord(standards ?? meta.standards);   // MW.240: attached standards files and ignored findings (standards-file.js; untrusted)
    if (stIn) this.meta.standards = stIn;
    delete this.meta.geo;
    const geoIn = cleanGeo(geo ?? meta.geo);   // the coordinate system and map layers kept with the drawing (0.6 GEO-DWG, geodwg.js; untrusted)
    if (geoIn) this.meta.geo = geoIn;
    applyClassData(this, arguments[0]?.classes ?? meta.classes, meta.designLayers); delete this.current.cls;   // 0.8 SU.912 (classes-file.js; untrusted)
    this.bparamsRead = applyBparams(this, arguments[0]?.bparams ?? null);   // 0.11 SU.1804 (blockparams-file.js; untrusted)
    applySelsetsData(this, arguments[0]?.selsetsData ?? null);   // MW.190 (selsets-file.js; untrusted)
    applyTablesData(this, arguments[0]?.tablesData ?? null); adoptFileTables(this); fieldsOnLoad(this);   // ORS.1 / ORS.22 (tables-file.js, tables-cad.js, fields-cad.js; untrusted)
    yield;
    yield* this._m3d.fromFileSteps(in3d, this.meta.units, report);
    materialsOnLoad(this, arguments[0]?.materials ?? null);   // MW.1670 (materials.js; untrusted)
    this.current.layer = '0';
    this.current.linetype = null; this.current.lineweight = null; this.current.lts = null;
    this.linetypes = new Map((Array.isArray(linetypes) ? linetypes : []).filter((l) => l && typeof l.name === 'string' && l.name && Array.isArray(l.pattern) && l.pattern.length <= 64 && l.pattern.every(Number.isFinite))
      .map((l) => { const shapes = cleanLtShapes(l.shapes); return [l.name, { name: l.name, description: String(l.description || '').slice(0, 255), pattern: l.pattern.slice(), ...(shapes ? { shapes } : {}) }]; }));   // shapes: a complex linetype's shapes and texts (linetypes.js)
    this.current.dim = { ...DIM_DEFAULTS, ...(dimStyle || {}) };
    // a file's text and dimension styles (untrusted: names and plain values only)
    const named = (m) => (m instanceof Map ? [...m] : Array.isArray(m) ? m : []).filter(([n, v]) => typeof n === 'string' && n && n.length <= 255 && v && typeof v === 'object').slice(0, 1000);
    this.textStyles = new Map(named(textStyles).map(([n, v]) => [n, { font: String(v.font || '').slice(0, 255), ...(v.big ? { big: String(v.big).slice(0, 255) } : {}), h: Number.isFinite(v.h) && v.h >= 0 ? v.h : 0, wf: Number.isFinite(v.wf) && v.wf > 0 ? v.wf : 1, obl: Number.isFinite(v.obl) ? v.obl : 0, ...(v.ann === true ? { ann: true } : {}) }]));   // MW.568: annotative style
    this.dimStyles = new Map(named(dimStyles).map(([n, v]) => [n, Object.fromEntries(Object.entries(v).filter(([, x]) => x === null || ['number', 'string', 'boolean'].includes(typeof x)).filter(([, x]) => typeof x !== 'number' || Number.isFinite(x)))]));
    // the file's current dimension style ($DIMSTYLE, sg-2173): only a name the file's table holds, else Standard
    this.current.dimstyle = typeof dimStyleName === 'string' && !/^standard$/i.test(dimStyleName) && this.dimStyles.has(dimStyleName) ? dimStyleName : null;
    applySession(this, cleanSession(arguments[0]?.session), arguments[0]?.currentLayer);   // FX.840: the current layer ($CLAYER), color, linetype, lineweight, text style and size, the styles' arrowheads
    this.undoStack.length = 0; this.redoStack.length = 0;
    this.erased = null;   // OOPS
    this.version++;
    this.savedVersion = this.version;
    this.emit('load');
  }
}

// ---------------------------------------------------------------------------
// Colours (AutoCAD Color Index)

const ACI_BASE = { 1: '#ff0000', 2: '#ffff00', 3: '#00ff00', 4: '#00ffff', 5: '#0000ff', 6: '#ff00ff', 7: '#ffffff', 8: '#808080', 9: '#c0c0c0' };
const ACI_GRAYS = ['#333333', '#505050', '#696969', '#828282', '#bebebe', '#ffffff'];

/** The darker shades of a hue, as AutoCAD draws them: colours x2/x3 at 165 of 255, x4/x5 at 127, x6/x7 at 76, x8/x9 at 38. */
export const ACI_SHADES = Object.freeze([255, 165, 127, 76, 38]);
/**
 * '#rrggbb' for an ACI number; ACI 7 is reported as 'ink' (black on paper, white on a dark screen).
 * The colours AutoCAD draws with (sampled on AutoCAD 2027's screen: 92 is 0,165,0; 94 is 0,127,0; 142 is 0,124,165; 172 is 0,0,165),
 * which are darker than the ones its colour dialog names for the same numbers (0,204,0; 0,153,0; 0,153,204; 0,0,204).
 */
export function aciHex(i) {
  if (i === 7) return 'ink';
  if (ACI_BASE[i]) return ACI_BASE[i];
  if (i >= 250 && i <= 255) return ACI_GRAYS[i - 250];
  if (i < 10 || i > 249) return 'ink';
  const hue = Math.floor((i - 10) / 10) * 15, j = (i - 10) % 10;
  return shadeHex(hue, j % 2 === 0 ? 1 : 0.5, ACI_SHADES[j >> 1]);
}
/** A hue at full brightness (each part cut to a whole number), then scaled to the shade. */
function shadeHex(h, s, shade) {
  const f = (n) => { const k = (n + h / 60) % 6; return 1 - s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return '#' + [f(5), f(3), f(1)].map((x) => { const c = Math.floor(x * 255 + 1e-9); return (shade === 255 ? c : Math.round(c * shade / 255)).toString(16).padStart(2, '0'); }).join('');
}

// nearestAci's answers by colour, and the 255 colours as numbers: a plot asks for every object's colour (pen tables), 300 ms on a sheet of 1,000 objects.
// (above the function, so bimcraft's plotstyle-sync cut takes them too)
const nearestMemo = new Map();
let ACI_RGB = null;
/** Nearest ACI (1–255) for a '#rrggbb' — used when writing R12 DXF, which has no true colour. */
export function nearestAci(hex) {
  const key = String(hex).toLowerCase(), hit = nearestMemo.get(key);
  if (hit !== undefined) return hit;
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [r, g, b] = rgb(hex);
  ACI_RGB ||= Array.from({ length: 256 }, (_, i) => (i ? rgb(aciHex(i) === 'ink' ? '#ffffff' : aciHex(i)) : null));
  let best = 7, bd = Infinity;
  for (let i = 1; i <= 255; i++) {
    const [r2, g2, b2] = ACI_RGB[i], d = (r - r2) ** 2 + (g - g2) ** 2 + (b - b2) ** 2;
    if (d < bd) { bd = d; best = i; }
  }
  if (nearestMemo.size > 4096) nearestMemo.clear();
  nearestMemo.set(key, best);
  return best;
}

/** The colour an entity draws in: 'ink' or '#rrggbb'. `byBlock` is the parent insert's colour. */
export function resolveColor(doc, e, byBlock = null, parentLayer = null) {
  let c = e.color;
  if (c === 0) c = byBlock ?? 7;   // ByBlock outside any block is colour 7 (white or black), as AutoCAD draws it, not the layer's
  if (c === null || c === undefined || c === 256) {
    const lname = e.layer === '0' && parentLayer ? parentLayer : e.layer;
    c = doc.layers.get(lname)?.color ?? 7;
  }
  return typeof c === 'string' ? c : aciHex(c);
}

/** What an entity is called (Properties title, LIST): an add-on object's own name (NAME_HOOKS, addons/objects.js), else TYPE_NAMES. */
export const NAME_HOOKS = new Set();
export function typeName(e) {
  if (e?.proxy?.kind) return String(e.proxy.kind);   // MW.513: another program's object is named by its class
  for (const f of NAME_HOOKS) { try { const n = f(e); if (n) return n; } catch { /* an add-on's mistake */ } }
  return TYPE_NAMES[e?.type] || e?.type || '';
}

/** Object type names for people: getters, so they are read in the page's language when used (not at module load). */
export const TYPE_NAMES = Object.fromEntries(['line', 'circle', 'arc', 'poly', 'ellipse', 'text', 'point', 'insert', 'hatch', 'dim', 'viewport', 'mleader', 'xline', 'ray', 'spline', 'tolerance']
  .map((k) => [k, undefined]));
for (const k of Object.keys(TYPE_NAMES)) Object.defineProperty(TYPE_NAMES, k, { get: () => t('type.' + k), enumerable: true });
