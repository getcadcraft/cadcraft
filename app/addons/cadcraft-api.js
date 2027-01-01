/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cadcraft-api.js — CadCraft's add-on API 1.0 and its own add-on loader (0.4 part 2, A.3 / A.4 / W2.9;
 * docs/ADDONS-SPEC.md §5.4 and §6). CadCraft's manifest says "addons": "own", so the shell's boot (app-addons.js) steps aside
 * and cadcraft.js calls startAddons() with the drawing, the command line and a few page helpers.
 *
 *   api = { ...sharedApi (ui.toolbarGroup, ui.panelSection, ui.settingsSection, files.importer / exporter),
 *           commands: { add, option, has, run }, toolbar: { group, menuItem }, props: { section },
 *           doc, engine, print, selection, select, onSelection(fn) → stop, zoomTo({min,max}), redraw, drawing: { afterChange }, data: { get, set },
 *           menu: { context }, grips: { list, move }, objects: { define, create, update, is, kindOf, dataOf, refresh },
 *           solids: { set, remove, apply, keys, mesh } (0.5, cad-mep: solids on the 3D tab kept in step with the drawing) }
 * Everything an add-on registers is taken away again when it is switched off (api.onDeactivate).
 *
 * DOM-free except the toolbar/menu parts, which do nothing without a document: bin/test-cadcraft-addons.mjs runs it in Node
 * with a stub host.
 */

import { bringInDocx, isDocx } from '../docx-cmd.js';   // MW.1667
import { AddonLoader, sharedApi, hostApi } from '../addons.js';
import { commandRegistry, lookup } from '../commands.js';
import { addSection } from '../propdefs.js';
import { Doc, TYPE_NAMES } from '../doc.js';
import { ObjectKinds } from './objects.js';
import { installTrust, bundledOnly, NO_PACKAGES } from './trust.js';
import { meshDef, softenEdges } from '../m3d/model.js';
import { translation } from '../m3d/vec.js';
import { grips as entityGrips, gripMove } from '../geom.js';
import { dynGrips } from '../dyngrips.js';
import { t } from '../i18n.js';
import { makeToolHub, makeToolsApi } from './tool-hub.js';   // 1.6 (AC.23): assistant tools from add-ons, one implementation with BimCraft (canonical public_html/assets/js/addons-tool-hub.js)
import { defaults as currentDefaults, setDefaults, defaultsChanged } from '../defaults-hook.js';   // 0.10 DP.1
import { hostRegistryApi } from '../addon-registry.js';   // 1.7 (0.14 SZ.7): api.symbols.register, api.services.provide / get
import { makeLayersApi } from './api-layers.js';   // 1.8 (0.15 VX.3): api.workspace (register, block, menu, menuItems, onChange, current; shared, addons.js); 1.8 (0.15 VX.2): api.layers
import { makeRulersApi } from './api-rulers.js';   // 1.8 (0.15 VX.1): api.rulers, api.guides
import { makeViewApis } from './api-view.js';   // 1.8 (0.15 VX.4): api.view, api.overlay
import { makePointerApi } from './api-pointer.js';   // 1.8 (VX.4): api.pointer.tool
import { makeDraworderApi } from './api-draworder.js';   // 1.8 (VX.4): api.draworder
import { makeFillsApi } from './api-fills.js';   // 1.8 (VX.4): api.fills
import { makeBlendApi } from './api-blend.js';   // 1.8 (VX.6): api.blend
import { makeClipApi } from './api-clip.js';   // 1.8 (VX.6): api.clip
import { makeImagesApi } from './api-images.js';   // 1.8 (VX.7): api.images (place, get, data, list)
import { makeStrokesApi, makeLinetypesApi } from './api-strokes.js';   // 1.8 (VX.8): api.strokes, api.linetypes
import { makeKeysApi, createKeyHub, installKeyListener } from './api-keys.js';   // 1.8 (VX.8): api.keys (bind, check, list)
import { makeTextApi } from './api-text.js';   // 1.8 (VX.8): api.text (measure, outlines, onPath)
import { makeSaveApi } from './api-save.js';   // 1.8 (VX.8): api.files.save, saveMany
import { makeDrawingData } from './api-data.js';   // 1.8 (VX.8): api.drawing.data (kept in the drawing file)
import { makeXdataApi } from './xdata-api.js';   // 1.8: api.xdata (extended data of any application name)
import { installFileUi } from './addon-files-ui.js';   // 1.8 (VX.7): add-on file types in Open, drops, paste, Save as, EXPORT

export const GRANTS_KEY = 'cadcraft.addonToolGrants';
export const CADCRAFT_API_VERSION = '1.9';   // 1.9 (MW.1402): an assistant tool may answer with a card (ADDONS-SPEC § 11); 1.8 (0.15 VX.2): api.layers (list, get, current, setCurrent, add, set, remove, of, objects, move, onChange; addons/api-layers.js); 1.8 (0.15 VX.6): api.blend (modes, get, set, getLayer, setLayer: blend modes of objects and layers), api.clip (make, release, of, list, setMembers, edit: clipping masks); 1.8 (0.15 VX.4): api.view, api.overlay, api.pointer.tool, c.drag / c.raw({ press }), api.draworder, api.fills (gradient color stops, finer opacity); 1.7 (0.14 SZ.7): api.symbols.register (a symbol set the core's text diagrams draw) and api.services.provide / get (one add-on offers a named thing to another, never a path into its folder; addon-registry.js); 1.6 (AC.23): api.tools.add / granted, assistant tools behind a grant the person gives per add-on (ADDONS-SPEC § 11); 1.5 (0.10 DP.1, bk-defaults-10): api.defaults.provide / changed (defaults-hook.js: what a new drawing starts with); 1.3 (0.8): api.problems (ADDONS-SPEC §5.3); 1.4 (0.8 REG.1 step 4): api.rules, api.model, api.ui.panelTab (addons.js)

const SAFE_ID = /^[a-z0-9][a-z0-9-]{0,40}$/;
const hasDom = () => typeof document !== 'undefined';

/** Run a command line as a toolbar button does: "ZOOM E" = the command, then its option once the prompt is up. */
async function runLine(engine, line) {
  const [cmd, ...rest] = String(line).trim().split(/\s+/);
  const p = engine.run(cmd);
  if (rest.length) setTimeout(() => { if (engine.waiting) engine.text(rest.join(' ')); }, 0);
  await p;
}

const ICON = /^bi-[a-z0-9-]{1,60}$/;

/**
 * A menu entry's run(ids) as one undo step: the synchronous part is one change (a throw takes it back); what an async run
 * changes after its first await is folded into the same step when it ends. A failure is logged, never passed on.
 */
function runAsOneStep(doc, label, fn, addonId) {
  const failed = (err) => console.warn('add-on ' + addonId + ': its menu entry failed:', err);   // i18n-ignore (developer message)
  const release = doc.hold(), mark = doc.mark();
  let out;
  try { doc.change(label, () => { out = fn(); }); } catch (err) { release(); failed(err); return Promise.resolve(); }
  if (typeof out?.then !== 'function') { release(); return Promise.resolve(); }
  return Promise.resolve(out).then(() => doc.squash(mark, label), (err) => { failed(err); doc.squash(mark, label); }).finally(release);
}

/** The API one add-on gets. `ctx` = { doc, engine, host, print, redraw, focusCommandLine, registry, kinds, menuEntries }. */
export function makeCadcraftApi(base, addon, ctx) {
  const wsHost = {};   // VX.3: api.workspace asks the app to run and check this add-on's own commands (filled below, once `commands` exists)
  const shared = sharedApi(base, addon, ctx.registry, wsHost);
  const track = (fn) => base.onDeactivate(fn);
  const cmds = commandRegistry.scoped(addon.id);
  track(() => cmds.removeAll());
  const kinds = ctx.kinds;
  // the shared page parts do nothing without a page (Node: bin/test-cadcraft-addons.mjs, the CLI)
  const ui = Object.fromEntries(Object.entries(shared.ui).map(([k, fn]) => [k, (...a) => (hasDom() ? fn(...a) : null)]));
  const run = (line) => {
    if (hasDom()) for (const d of document.querySelectorAll('details.cc-menu[open]')) d.open = false;
    ctx.focusCommandLine?.();
    return runLine(ctx.engine, line);
  };

  const commands = {
    add: (name, aliases, fn, extra) => cmds.add(name, aliases, fn, extra),
    option: cmds.option,
    has: cmds.has,
    run,
  };

  wsHost.commands = { has: (name) => commandRegistry.owner(name) === addon.id, run: (name) => commands.run(name) };   // VX.3: a layout names these as `addon:<COMMAND>`

  const toolbar = {
    /** A group at the end of the toolbar: tools run a command (`command: 'WIRE'`) or `run()`. */
    group({ id, label, tools = [] } = {}) {
      if (!hasDom()) return null;
      const list = tools.map((tl) => ({ ...tl, run: tl.command ? () => run(tl.command) : tl.run }));
      const g = ui.toolbarGroup({ id, label, tools: list });
      if (g) {
        // CadCraft marks the button of the running command (cadcraft.js reads data-cmd); clicks are the add-on's own
        for (const tl of tools) {
          const b = g.querySelector('[data-addon-tool="' + addon.id + ':' + tl.id + '"]');
          if (b && tl.command) b.setAttribute('data-cmd', String(tl.command));
          if (b) b.classList.add('cc-tool');
        }
      }
      return g;
    },
    /** An item in a More menu: CadCraft's (Annotate, Blocks, Modify, View, Edit) or one of the add-on's own groups. */
    menuItem({ group, command, label, key = '' } = {}) {
      if (!hasDom() || typeof command !== 'string' || !command.trim()) return null;
      const tb = document.querySelector('[data-cadcraft] > [role="toolbar"]');
      if (!tb) return null;
      let list = null;
      if (group === 'Edit') list = tb.querySelector('[data-edit-menu] .cc-menu-list');
      else if (typeof group === 'string' && tb.querySelector('details[data-group-menu="' + CSS.escape(group) + '"]')) list = tb.querySelector('details[data-group-menu="' + CSS.escape(group) + '"] .cc-menu-list');   // i18n-ignore: a CSS selector
      else if (SAFE_ID.test(String(group))) {
        const own = tb.querySelector('[data-addon-group="' + addon.id + ':' + group + '"]');
        if (!own) return null;
        let menu = own.querySelector('details.cc-menu');
        if (!menu) {
          const row = own.querySelector('[class$="-tool-row"]') || own;
          menu = document.createElement('details');
          menu.className = 'cc-menu';
          const sum = document.createElement('summary');
          sum.className = 'cc-tool';
          sum.title = t('toolbar.more.title', { group: own.getAttribute('aria-label') || addon.manifest.name });
          const i = document.createElement('i'); i.className = 'bi bi-three-dots'; i.setAttribute('aria-hidden', 'true');
          const sp = document.createElement('span'); sp.textContent = t('toolbar.more');
          sum.append(i, sp);
          const box = document.createElement('div');
          box.className = 'cc-menu-list'; box.setAttribute('role', 'menu'); box.setAttribute('aria-label', sum.title);
          menu.append(sum, box);
          row.append(menu);
        }
        list = menu.querySelector('.cc-menu-list');
      }
      if (!list) return null;
      const b = document.createElement('button');
      b.type = 'button'; b.setAttribute('role', 'menuitem'); b.setAttribute('data-cmd', command); b.setAttribute('data-addon-item', addon.id);
      b.append(String(label || command));
      if (key) { const k = document.createElement('kbd'); k.textContent = String(key); b.append(' ', k); }
      b.addEventListener('click', (e) => { e.stopPropagation(); run(command); });
      list.append(b);
      track(() => b.remove());
      return b;
    },
  };

  const props = {
    /** A section of the Properties panel (cad-props' P.13 hook). Its key is the add-on's id, or starts with "<id>.". */
    section(spec = {}) {
      const key = String(spec.key ?? addon.id);
      if (key !== addon.id && !key.startsWith(addon.id + '.')) throw new Error('props.section: the key must be "' + addon.id + '" or start with "' + addon.id + '."');   // i18n-ignore (developer error)
      const rm = addSection({ ...spec, key });
      let gone = false;
      const remove = () => { if (gone) return; gone = true; rm(); ctx.host?.props?.schedule?.(); };
      track(remove);
      ctx.host?.props?.schedule?.();
      return remove;
    },
  };

  /** MW.827: entries in the drawing's right-click menu (rightmenu-cad.js reads them through the add-on host's contextEntries). */
  const menu = {
    context({ id, label, icon = '', command, run: act, when } = {}) {
      if (!SAFE_ID.test(String(id)) || typeof label !== 'string' || !label.trim()) throw new Error('menu.context: an id (a–z, 0–9, -) and a label');   // i18n-ignore (developer error)
      const byCommand = typeof command === 'string' && !!command.trim();
      if (byCommand === (typeof act === 'function')) throw new Error('menu.context: either command (a string) or run (a function)');   // i18n-ignore (developer error)
      if (when !== undefined && typeof when !== 'function') throw new Error('menu.context: when is a function');   // i18n-ignore (developer error)
      const key = addon.id + ':' + id;
      if (ctx.menuEntries.has(key)) throw new Error('menu.context: ' + id + ' is already in the menu');   // i18n-ignore (developer error)
      const entry = { key, addonId: addon.id, label: label.trim(), icon: ICON.test(icon) ? icon : '', when };
      if (byCommand) entry.command = command.trim();
      // switched off while the menu is open: the entry that is still showing does nothing
      else entry.run = (ids) => (ctx.menuEntries.get(key) === entry ? runAsOneStep(ctx.doc, entry.label, () => act(ids), addon.id) : Promise.resolve());
      ctx.menuEntries.set(key, entry);
      const remove = () => { if (ctx.menuEntries.get(key) === entry) ctx.menuEntries.delete(key); };
      track(remove);
      return remove;
    },
  };

  /** MW.827: the grips of any object, read and moved as a drag on the drawing does it (geom.js grips / gripMove with their hooks). */
  const gripsOf = (e) => [...entityGrips(e), ...(e.type === 'insert' ? dynGrips(ctx.doc, e) : [])].filter((g) => Number.isFinite(g.x) && Number.isFinite(g.y));
  const refuse = (key) => { ctx.print?.(t(key)); return false; };
  const grips = {
    /** [{ id, key, x, y }] for these ids (unknown ids give nothing). Some objects repeat a key (a circle's four radius grips). */
    list(ids) {
      const out = [];
      for (const id of Array.isArray(ids) || ids instanceof Set ? ids : [ids]) {
        const e = ctx.doc.get(id);
        if (e) for (const g of gripsOf(e)) out.push({ id, key: g.key, x: g.x, y: g.y });
      }
      return out;
    },
    /** Move one grip to point {x, y} as one undo step. → true when the object changed; a refusal is said in the command history. */
    move(id, key, point) {
      if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) throw new Error('grips.move: a point {x, y} with finite numbers');   // i18n-ignore (developer error)
      const doc = ctx.doc, e = doc.get(id);
      if (!e) return refuse('api.grips.none');
      if (!doc.editable(e)) return refuse(doc.layers.get(e.layer)?.locked ? 'api.grips.locked' : 'api.grips.held');
      if (!gripsOf(e).some((g) => g.key === key)) return refuse('api.grips.none');   // an unknown key would fall through to "move the whole object"
      const next = gripMove(e, key, { x: point.x, y: point.y });
      if (!next || JSON.stringify(next) === JSON.stringify(e)) return false;
      doc.change(t('app.grip_edit'), () => doc.update(e.id, next));
      ctx.redraw?.();
      return doc.get(id) !== e;
    },
  };

  const drawing = {
    /** fn(doc, ops) after every change, inside the same undo step (follow-up edits with doc.update / doc.add). */
    afterChange(fn) {
      if (typeof fn !== 'function') throw new Error('drawing.afterChange: a function');   // i18n-ignore (developer error)
      const h = (doc, ops) => fn(doc, ops);
      Doc.editHooks.add(h);
      const remove = () => Doc.editHooks.delete(h);
      track(remove);
      return remove;
    },
  };

  const objects = {
    define(kind, spec) {
      const rm = kinds.define(addon.id, kind, spec);
      let gone = false;
      const remove = () => { if (gone) return; gone = true; rm(); ctx.redraw?.(); };
      track(remove);
      ctx.redraw?.();
      return remove;
    },
    create: (kind, data, opts) => kinds.create(addon.id, kind, data, opts),
    update: (e, data) => {
      const i = kinds.info(e);
      if (!i || i.addonId !== addon.id) throw new Error('objects.update: not one of this add-on\'s objects');   // i18n-ignore (developer error)
      const out = kinds.update(e, data);
      // 0.5 api.update-in-hook (cad-mep): inside an open change its graphics block is defined at once, so an afterChange hook
      // (which runs after CadCraft has drawn the change's objects) can update other objects of its own
      const d = ctx.doc;
      if (d?.pending && !d.blocks.has(out.block)) { const g = kinds.graphics(i.def, data); d.defineBlock({ name: g.name, base: { x: 0, y: 0 }, entities: g.entities }); }
      return out;
    },
    is: (e, kind = null) => { const i = kinds.info(e); return !!i && i.addonId === addon.id && (!kind || i.kind === kind); },
    kindOf: (e) => { const i = kinds.info(e); return i && i.addonId === addon.id ? i.kind : null; },
    dataOf: (e) => { const i = kinds.info(e); return i && i.addonId === addon.id && !i.newer ? structuredClone(i.data) : null; },
    refresh: (kind = null) => kinds.refresh(ctx.doc, addon.id, kind),
  };

  /**
   * 0.5 api.solids (cad-mep): solids on the 3D tab that the add-on keeps in step with its drawing (a duct run, a pipe run).
   * Each has a key; set() replaces the solid of that key (or removes it: spec null) in one 3D edit, which joins the open
   * drawing change (one undo step with the 2D edit). Polygons are in drawing units, faces pointing outward; CadCraft turns
   * them into meters. A solid is an ordinary 3D group: without the add-on it stays, shows, saves and can be edited.
   */
  const SOLID_KEY = /^[A-Za-z0-9_.-]{1,64}$/;
  const mark = (key) => ' [' + addon.id + ':' + key + ']';
  const ownSolid = (inst) => typeof inst.name === 'string' && inst.name.endsWith(']') && inst.name.includes(' [' + addon.id + ':');
  const solids = {
    /** set(key, {name, polys: [[[x, y, z]…]…], color?: '#rrggbb', tag?, smooth?: degrees} | null, doc?) → the placement id or null. */
    set(key, spec, doc = ctx.doc) { return solids.apply({ [key]: spec }, doc)[key] ?? null; },
    remove(key, doc = ctx.doc) { solids.apply({ [key]: null }, doc); },
    /** Many at once, one 3D edit: { key: spec | null }. → { key: placement id | null }. */
    apply(map, doc = ctx.doc) {
      const M3 = doc?.model3d, out = {};
      if (!M3) return out;
      const entries = Object.entries(map || {});
      for (const [key] of entries) if (!SOLID_KEY.test(key)) throw new Error('solids: a key is ' + SOLID_KEY);   // i18n-ignore (developer error)
      const k = M3.k;
      M3.change('3D', (M) => {
        for (const [key, spec] of entries) {
          const tail = mark(key);
          for (const [iid, inst] of [...M.root.insts]) {
            if (inst.name !== undefined && String(inst.name).endsWith(tail)) {
              M.root.insts.delete(iid);
              if (![...M.defs.values()].some((d) => [...d.insts.values()].some((x) => x.def === inst.def))) M.defs.delete(inst.def);
            }
          }
          out[key] = null;
          const polys = spec && Array.isArray(spec.polys) ? spec.polys.filter((p) => Array.isArray(p) && p.length >= 3 && p.every((q) => Array.isArray(q) && q.length === 3 && q.every(Number.isFinite))) : [];
          if (!polys.length) continue;
          const o = polys[0][0];
          const P = polys.map((p) => p.map((q) => [(q[0] - o[0]) * k, (q[1] - o[1]) * k, (q[2] - o[2]) * k]));
          const name = String(spec.name || addon.manifest?.name || addon.id).replace(/[\u0000-\u001f]/g, ' ').slice(0, 60);
          const d = meshDef(M, P, M.uniqueName(name));
          if (!d.faces.size) { M.defs.delete(d.id); continue; }
          if (Number(spec.smooth) > 0) softenEdges(d, [...d.edges.keys()], Math.min(60, Number(spec.smooth)));   // round surfaces shade smooth
          const iid = M.place(M.root, d.id, translation([o[0] * k, o[1] * k, o[2] * k]));
          const inst = M.root.insts.get(iid);
          inst.name = name + tail;
          if (typeof spec.color === 'string' && /^#[0-9a-f]{6}$/i.test(spec.color)) inst.color = spec.color;
          if (typeof spec.tag === 'string' && spec.tag.trim()) inst.tag = M.tag(spec.tag)?.name || M.addTag(spec.tag);
          out[key] = iid;
        }
      });
      return out;
    },
    /**
     * MW.639 (read only, no permission beyond reading the drawing): the triangles of the 3D tab, in DRAWING units, Z up.
     * mesh({ picked }) → Promise<{ positions: Float32Array (9 numbers per triangle), count, units: millimetres per drawing unit, picked: number | null }>.
     * picked absent/false = every solid, mesh and other program's solid that shows; picked = true = the placements picked on the 3D tab;
     * picked = [placement ids] = those placements (solids from other programs have no id: only in "all").
     */
    async mesh({ picked = false } = {}, doc = ctx.doc) {
      const M3 = doc?.model3d, k = M3 ? M3.k : 1;
      const mm = { '': 1, inches: 25.4, feet: 304.8, ussurveyfeet: 1200000 / 3937, millimeters: 1, centimeters: 10, meters: 1000, yards: 914.4 }[String(doc?.meta?.units || '')] ?? 1;
      let ids = null;
      if (picked === true) ids = (ctx.host?.ws3d?.th?.sel || []).filter((s) => s.t === 'i' && !(ctx.host.ws3d.th.path || []).length).map((s) => s.id);
      else if (Array.isArray(picked)) ids = picked;
      const parts = [];
      if (M3 && !M3.empty) { const io = await import('../m3d/io.js'); parts.push(io.placementPositions(M3, ids)); }
      if (!ids && doc?.solids?.length) {
        const [ex, cc] = await Promise.all([import('../acis-export.js'), import('../acis/index.js')]);
        for (const m of ex.solidTriangles(doc, cc, k)) { const a = new Float32Array(m.idx.length * 3); m.idx.forEach((v, i) => { a[3 * i] = m.pos[3 * v]; a[3 * i + 1] = m.pos[3 * v + 1]; a[3 * i + 2] = m.pos[3 * v + 2]; }); parts.push(a); }
      }
      const n = parts.reduce((s, a) => s + a.length, 0), positions = new Float32Array(n);
      let o = 0;
      for (const a of parts) { for (let i = 0; i < a.length; i++) positions[o + i] = a[i] / k; o += a.length; }   // meters → drawing units
      return { positions, count: n / 9, units: mm, picked: ids ? ids.length : null };
    },
    /** The keys of this add-on's solids in the drawing. */
    keys(doc = ctx.doc) {
      const M = doc?.model3d;
      if (!M) return [];
      const pre = ' [' + addon.id + ':';
      return [...M.root.insts.values()].filter(ownSolid).map((i) => i.name.slice(i.name.lastIndexOf(pre) + pre.length, -1));
    },
  };

  /** 1.5 (0.10 DP.1): the person's defaults for new drawings (defaults-hook.js); one add-on at a time, removed when it is switched off. */
  const defaultsApi = {
    provide(provider) {
      if (!provider || typeof provider !== 'object' || typeof provider.get !== 'function') throw new Error('defaults.provide: (provider with get(id, ctx))');   // i18n-ignore (developer assertion for add-on code)
      setDefaults(provider);
      const off = () => { if (currentDefaults() === provider) setDefaults(null); };
      track(off);
      return off;
    },
    changed() { defaultsChanged(); },
  };

  return {
    ...shared,
    files: { ...shared.files, ...makeSaveApi(ctx) },
    text: makeTextApi(ctx),
    strokes: makeStrokesApi(ctx),
    linetypes: makeLinetypesApi(ctx),
    keys: makeKeysApi({ hub: ctx.keyHub, run, runStep: (label, fn) => runAsOneStep(ctx.doc, label, fn, addon.id), addonId: addon.id, track, print: (s) => ctx.print?.(String(s)) }),
    defaults: defaultsApi,
    ...hostRegistryApi(track),
    tools: makeToolsApi({ id: addon.id, toolHub: ctx.toolHub || makeToolHub({ grantsKey: GRANTS_KEY }), track }),
    ...makeViewApis({ ctx, track, addonId: addon.id }),   // 1.8 (VX.4): view, overlay
    pointer: makePointerApi({ ctx, track, addonId: addon.id }),
    draworder: makeDraworderApi({ ctx }),
    fills: makeFillsApi({ ctx }),
    blend: makeBlendApi({ ctx }),
    clip: makeClipApi({ ctx }),
    images: makeImagesApi({ ctx }),
    ui,
    commands,
    toolbar,
    props,
    drawing: Object.assign(drawing, { data: makeDrawingData(ctx, addon.id) }),
    menu,
    grips,
    objects,
    solids,
    layers: makeLayersApi(ctx, track),
    ...makeRulersApi(ctx, track, addon.id),   // 1.8 (0.15 VX.1): rulers, guides
    data: { get: (e) => kinds.getData(addon.id, e), set: (e, v) => kinds.setData(addon.id, e, v) },
    xdata: makeXdataApi({ ctx, addon }),
    get doc() { return ctx.doc; },
    get engine() { return ctx.engine; },
    print: (s) => ctx.print?.(String(s)),
    selection: Object.assign(() => [...(ctx.host?.selection || [])], {
      /**
       * api.selection.handleColor() (0.15 VX.3): how the grips and the outline of selected objects are colored right now: 'layer' (each object's layer color; the default,
       * owner 2026-12-15) or 'default' (one color). The person's choice is Settings > Global, so an add-on does not ask: it reads this to draw its own selection box to match.
       * Read a layer's color with api.layers.get(name).color.
       */
      handleColor: () => (ctx.view && ctx.view.handleLayer === false ? 'default' : 'layer'),
    }),
    select: (ids) => ctx.host?.setSelection?.(new Set(ids)),
    /** fn(ids) with a copy of the selected ids after each change; → a function that stops it. Gone when the add-on is removed or switched off. */
    onSelection(fn) {
      if (typeof fn !== 'function') throw new Error('onSelection: a function');   // i18n-ignore (developer error)
      if (typeof ctx.host?.onSelectionChange !== 'function') return () => {};
      const h = () => { try { fn([...(ctx.host.selection || [])]); } catch (err) { console.warn('add-on selection listener:', err); } };   // i18n-ignore (developer message)
      const off = ctx.host.onSelectionChange(h);
      let gone = false;
      const remove = () => { if (gone) return; gone = true; if (typeof off === 'function') off(); };
      track(remove);
      return remove;
    },
    /** Zoom the view to a box { min: {x, y}, max: {x, y} } in drawing units. */
    zoomTo(box) {
      const ok = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y);
      if (!box || !ok(box.min) || !ok(box.max)) throw new Error('zoomTo: a box { min: {x, y}, max: {x, y} } with finite numbers');   // i18n-ignore (developer error)
      ctx.host?.zoomWindow?.({ x: box.min.x, y: box.min.y }, { x: box.max.x, y: box.max.y });
    },
    redraw: () => ctx.redraw?.(),
  };
}

// ---------------------------------------------------------------------------------------------- IMPORT and EXPORT

const IMPORT_TYPES = new Set([...Object.keys(TYPE_NAMES), 'attdef']);

/** What an importer handed back → added to the drawing as one undo step. → how many objects. */
export function addImported(doc, got, label = 'IMPORT') {
  if (!got || typeof got !== 'object' || !Array.isArray(got.entities)) throw new Error(t('addons.import.shape'));
  const ents = got.entities.filter((e) => e && typeof e === 'object' && IMPORT_TYPES.has(e.type));
  let n = 0;
  doc.change(label, () => {
    for (const l of Array.isArray(got.layers) ? got.layers : []) if (l && typeof l.name === 'string' && l.name && !doc.layers.has(l.name)) doc.addLayer(l);
    for (const b of Array.isArray(got.blocks) ? got.blocks : []) {
      if (!b || typeof b.name !== 'string' || !b.name || !Array.isArray(b.entities) || doc.blocks.has(b.name)) continue;   // a block already here wins
      doc.defineBlock(b);
    }
    for (const e of ents) { const c = { ...e }; delete c.id; doc.add(c); n++; }
  });
  return n;
}

/** IMPORT and EXPORT: the file types add-ons bring (api.files.importer / exporter). Registered once, as CadCraft's own. */
export function installFileCommands(ctx) {   // exported for tools/cadcraft-test/make-command-map.mjs
  if (commandRegistry.has('IMPORT')) return;
  const opt = commandRegistry.option;
  const choose = async (c, list, prompt) => {
    if (list.length === 1) return list[0];
    const r = await c.keyword(prompt, { options: list.map((x, i) => opt(String(i + 1), x.label)), default: '1' });
    const k = r?.option ?? r;
    return list[Number(k) - 1] || null;
  };
  commandRegistry.add('IMPORT', ['IMP'], async (c, engine) => {
    const list = [...ctx.registry.importers.values()];
    // MW.1667: CadCraft reads a text document (.docx) itself, with or without add-ons
    const imp = list.length ? await choose(c, list, t('addons.import.which')) : { extensions: [], mime: [] };
    if (!imp) return;
    const file = await ctx.pickFile?.([...imp.extensions, ...(imp.mime || []), '.docx'].join(','));
    if (!file) return;
    if (isDocx(file.name)) {
      await bringInDocx({ doc: c.doc, print: (s) => c.print(s), host: c.host, point: (p) => c.point(p) }, new Uint8Array(await file.arrayBuffer()), file.name);
      return;
    }
    if (!imp.read) { c.print(t('addons.import.none')); return; }
    // MW.867: the read shows the shell's card. An importer that reads in a worker offers Hide on it: the command then ends, the person goes on
    // drawing, and the result lands in the drawing that was open at the start, as its own undo step, once no command is running.
    const doc = c.doc;
    const failed = (err) => c.print(t('addons.import.failed', { name: file.name, reason: err?.message || String(err) }));
    const land = async (got) => {
    if (got && got.drawing && typeof got.drawing === 'object') {
      if (!ctx.openDrawing) { c.print(t('addons.import.shape')); return; }
      await ctx.openDrawing(got.drawing, String(file.name).replace(/\.[^.]+$/, ''));
      c.print(t('addons.import.opened', { name: file.name }));
      return;
    }
    try { const r = await ctx.files.land(got, { file, mode: 'into', imp }); c.print(r.pictures ? t('addons.file.landed', { name: file.name, objects: r.objects, pictures: r.pictures, addon: imp.label }) : t('addons.import.done', { n: r.objects, name: file.name })); }   // 1.8 (VX.7): { images } too
    catch (err) { failed(err); }
    };
    let hid; const hidden = new Promise((r) => { hid = r; });
    const { busy } = await import('../app-busy.js');
    const reading = busy({ title: t('content.reading', { file: file.name }), onHide: () => hid('hidden') }, async (job) => {
      job.canStop(false);
      try { return await imp.read(file, job); } catch (err) { if (job.stopped) return null; throw err; }
    });
    const settled = reading.then((got) => ({ got }), (err) => ({ err }));
    const finish = async (r) => { if (r.err) failed(r.err); else if (r.got) await land(r.got); };
    const first = await Promise.race([settled, hidden]);
    if (first !== 'hidden') { await finish(first); return; }
    settled.then(async (r) => { while (engine?.busy) await engine.done; await finish(r); });
  }, { noRepeat: true, help: () => t('addons.import.help') });
  commandRegistry.add('EXPORT', ['EXP'], async (c) => {
    const list = [...ctx.registry.exporters.values()];
    if (!list.length) { c.print(t('addons.export.none')); return; }
    const ex = await choose(c, list, t('addons.export.which'));
    if (!ex) return;
    await ctx.files.exportWith(ex.id);   // 1.8 (VX.7): the options dialog, scope, write(doc, options, info), the download and the message
  }, { noRepeat: true, keepSelection: true, help: () => t('addons.export.help') });
}

// ---------------------------------------------------------------------------------------------- start

/**
 * Start CadCraft's add-ons. ctx = { doc, engine, host, view?, print, redraw, focusCommandLine, pickFile(accept) → File|null,
 * download(name, data, mime), openDrawing(drawing, name), loader options for tests (packages, storage, importer, fetchJson,
 * base) }. → { loader, list, installPackage, uninstall, importers, exporters, importerFor, onChange, kinds } (also
 * window.ccAddons in the page, the shape the shell gives the other apps).
 */
export async function startAddons(ctx) {
  const registry = {
    importers: new Map(), exporters: new Map(), listeners: new Set(),
    changed() { for (const fn of this.listeners) { try { fn(); } catch { /* app */ } } },
  };
  const kinds = new ObjectKinds();
  kinds.attach(ctx.doc);
  const menuEntries = new Map();   // '<add-on>:<id>' → a right-click menu entry (api.menu.context)
  const full = { ...ctx, registry, kinds, menuEntries };
  full.keyHub = createKeyHub(full);   // 1.8 (VX.8): api.keys; one listener for every add-on
  installKeyListener(full.keyHub, full);
  full.files = installFileUi(full);   // 1.8 (VX.7)
  installFileCommands(full);
  const opts = { app: 'cadcraft', appName: ctx.appName || 'CadCraft', apiVersion: CADCRAFT_API_VERSION, makeApi: (b, a) => makeCadcraftApi(b, a, full) };
  for (const k of ['packages', 'storage', 'importer', 'fetchJson', 'base', 'locale', 'timeout']) if (ctx[k] !== undefined) opts[k] = ctx[k];
  if (ctx.bundledOnly ?? bundledOnly()) opts.packages = NO_PACKAGES;   // a store build: only the add-ons it ships with (A.11)
  if (!ctx.verify) installTrust(AddonLoader);   // installed packages load only with getcadcraft.com's signature (A.8)
  else AddonLoader.verify = ctx.verify;          // tests
  const loader = new AddonLoader(opts);
  // 1.6 (AC.23): add-on assistant tools reach host.control (ctx.control) only with the person's grant for that add-on and version (Settings › Add-ons)
  const grantStorage = ctx.grantStorage !== undefined ? ctx.grantStorage : (() => { try { return globalThis.localStorage || null; } catch { return null; } })();
  full.toolHub = makeToolHub({ control: ctx.control || null, storage: grantStorage, grantsKey: GRANTS_KEY, info: (aid) => { const e = loader.list().find((x) => x.id === aid && (x.state === 'active' || x.state === 'ready')); return e ? { name: e.name, version: e.version, signed: e.reason !== 'unsigned-dev' } : null; } });
  const api = {
    ...hostApi(registry),
    toolHub: full.toolHub,   // Settings › Add-ons lists, grants and revokes add-on assistant tools through it   // rules(), onRules(), setModelHost(), modelChanged() (add-on API 1.4)
    loader,
    kinds,
    keyHub: full.keyHub,   // 1.8 (VX.8): the key bindings of every add-on (tests drive hub.dispatch)
    contextEntries: () => [...menuEntries.values()],
    list: () => loader.list(),
    installPackage: (p) => loader.installPackage(p),
    uninstall: (id) => loader.uninstall(id),
    importers: () => [...registry.importers.values()],
    exporters: () => [...registry.exporters.values()],
    files: full.files,   // 1.8 (VX.7): acceptTypes(), open(file, {mode, at, builtin}), exportList(), exportWith(id), canOpen(name) — the app's Open, drop, paste and Save as call these
    importerFor: (name) => { const n = String(name || '').toLowerCase(); return [...registry.importers.values()].find((e) => e.extensions.some((x) => n.endsWith(x))) || null; },
    onChange: (fn) => { registry.listeners.add(fn); const off = loader.on(fn); return () => { registry.listeners.delete(fn); off(); }; },
    /**
     * Commands the active add-ons added (X.8: an assistant's MCP server offers each as a tool of its own, under the add-on's
     * permissions): [{ name, aliases, help, addon: {id, name, version, permissions} }].
     */
    commands: () => loader.list().filter((a) => a.state === 'active').flatMap((a) => commandRegistry.ownedBy(a.id).map((name) => {
      const c = lookup(name);
      return c ? { name, aliases: [...(c.aliases || [])], help: String((typeof c.help === 'function' ? c.help() : c.help) || ''), addon: { id: a.id, name: a.name, version: a.version, permissions: [...(a.manifest?.permissions || [])] } } : null;
    }).filter(Boolean)),
  };
  // api.model for add-ons (1.4): the drawing, read through fn(doc); the add-ons hear every change of it
  api.setModelHost({ current: () => ({ name: String(ctx.doc.meta?.name || 'Drawing1') }), read: (fn) => fn(ctx.doc) });
  if (typeof ctx.doc.on === 'function') ctx.doc.on((kind) => api.modelChanged(kind));
  if (typeof window !== 'undefined' && !ctx.noGlobal) window.ccAddons = api;
  loader.on(() => full.toolHub.refresh());   // a granted add-on's tools once it is active (its tools.add ran while it was still starting), and gone when it is switched off
  await loader.start();
  full.toolHub.refresh();
  return api;
}
