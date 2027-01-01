/* SPDX-License-Identifier: Apache-2.0 */
/**
 * shell-mount.js — CadCraft attaches the shell's seven modules (0.8 round 3, cad_PART_3; docs/apps/shell-modules.md § Mounting): calc sheets (EG.18),
 * design reasons (EG.34), running totals (EG.30), lessons (EG.23), Suggest (AC.12), the activity log (AC.13) and the Ask box (AC.8).
 * The block in mountShellModules is the doc's, unchanged (tools/shell-test/browser-mount-kit.mjs compares them); cadHost() is what CadCraft hands over.
 *
 *   mountCadShell({ doc, control, selection hooks… }) → { host, reload }
 * Calc sheets and reasons are kept in the drawing (doc.meta.calcs / reasons, in the DWG and DXF with the class table: classes-file.js) and reloaded
 * when a drawing opens or an undo/redo moves them. CadCraft's parameters (params.js) are what a sheet reads with @Name and drives.
 * No app feeds a running total yet: a measure nobody feeds is not shown (CadCraft has no cost or weight of its own to stand behind).
 */
import { assistantPrefs, ASSIST_KEY } from './host.js';
import { t as tr } from './i18n.js';
import { evaluateVars, cloneParams, setVar, varByName } from './params.js';
import { commit } from './params-doc.js';
import { extentsOf } from './plot.js';
import { faceTris } from './m3d/model.js';
import { mountShellModules as mountCore } from './shell-mount-core.js';   // the doc's block, shared (0.11 PERF.74)
import { screenTour } from './screen-tour-stops.js';   // the stops of the Tour of the screen

/** The doc's block, now the shared shell-mount-core.js (0.11 PERF.74), with this app's words for "a file was opened". */
export function mountShellModules(host) { return mountCore(host, { opened: () => tr('shellmount.file.opened') }); }

const nameOf = (doc) => doc.meta?.name || 'Drawing1';

/** CadCraft's named parameters as the calc module wants them: { get(name) → number | null, set(name, value) → boolean, list() → [name] }. */
export function paramsAdapter(doc) {
  const values = () => { try { return evaluateVars(doc.params).values; } catch { return new Map(); } };
  return {
    get: (name) => { const v = values().get(name); return Number.isFinite(v) ? v : null; },
    list: () => (doc.params?.vars || []).map((v) => v.name),
    set: (name, value) => {
      if (!Number.isFinite(value) || !varByName(doc.params, name)) return false;
      const p = cloneParams(doc.params);
      const r = setVar(p, name, String(value));
      if (!r.ok) return false;
      return !!commit(doc, 'Calc: ' + name, doc.constraints || [], p).ok;
    },
  };
}

/** The first lesson: steps the drawing itself can answer, so nothing is taken on trust. */
export function lessonsOf(doc) {
  const lines = () => doc.all().filter((e) => e.type === 'line' || e.type === 'poly').length;
  return {
    lessons: [{
      id: 'first-drawing', title: tr('lesson.first.title'), intro: tr('lesson.first.intro'), level: 'beginner',
      steps: [
        { id: 'lines', text: tr('lesson.first.lines'), hints: [tr('lesson.first.lines.h1'), tr('lesson.first.lines.h2')], done: { probe: 'cad-lines' } },
        { id: 'layer', text: tr('lesson.first.layer'), hints: [tr('lesson.first.layer.h1')], done: { probe: 'cad-layer' } },
        { id: 'dim', text: tr('lesson.first.dim'), hints: [tr('lesson.first.dim.h1')], done: { probe: 'cad-dim' } },
        { id: 'save', text: tr('lesson.first.save'), hints: [tr('lesson.first.save.h1')], done: { probe: 'cad-saved' } },
      ],
      badge: { title: tr('lesson.first.badge') },
    }],
    probes: {
      'cad-lines': () => lines() >= 4,
      'cad-layer': () => [...doc.layers.keys()].some((n) => n !== '0'),
      'cad-dim': () => doc.all().some((e) => e.type === 'dim' || e.type === 'dimension'),
      'cad-saved': () => doc.count() > 0 && doc.version === doc.savedVersion,
    },
  };
}

/** DI.1: what CadCraft counts for the Drawing details panel. Triangles only while the 3D model holds something, worked out once per change. */
export function docInfoOf(doc, path) {
  let memo = { v: -1, tris: 0 };
  const triangles = () => {
    const m3 = doc.model3d;
    if (!m3 || m3.empty) return null;
    if (memo.of !== m3 || memo.v !== doc.version) {
      let n = 0;
      m3.walk((def) => { if (def.mesh) { n += (def.shown?.triangulate?.().tri.length || 0) / 3; return; } for (const f of def.faces.values()) n += faceTris(def, f).length; });
      memo = { of: m3, v: doc.version, tris: Math.floor(n) };
    }
    return memo.tris;
  };
  return {
    read: () => {
      let entities = doc.model.size; for (const l of doc.layouts) entities += l.entities.size;
      const b = extentsOf(doc), tris = triangles();
      return { units: doc.meta.units || '', path: path() || nameOf(doc), extents: b ? { min: [b.minX, b.minY], max: [b.maxX, b.maxY] } : null,
        counts: { entities, layers: doc.layers.size, blocks: doc.blocks.size, sheets: doc.layouts.length, ...(tris === null ? {} : { triangles: tris }) } };
    },
    onChange: (fn) => doc.on(() => fn()),
  };
}

/** What CadCraft hands over (the doc's table, § 3). */
export function cadHost({ doc, control, selected, onSelection, setSelection, describe, path, undoTo }) {
  const ASSIST = () => assistantPrefs({ app: 'cadcraft', win: window });
  // The assistants' list keeps rev() with each change and gives it back, less one, to undo that change and what came after it. It keeps its rows
  // after the drawing is closed too, so a step has a number of its own, never its place in the undo list. On its last op: squash() keeps the ops.
  const numbers = new WeakMap();   // op → { n, call }
  let number = Date.now();
  /** The number of the step the last call made. null = it made none, though it may say "undo" (a selection; a calc sheet, written a moment later): the step on top is then the person's own or another call's. */
  const stepOfCall = () => {
    const step = doc.undoStack.at(-1), op = step?.ops.at(-1), call = control.log?.at(-1);
    if (!op || !String(step.label).startsWith('Assistant: ') || (call?.undo && call.undo !== step.label)) return null;
    if (!numbers.has(op)) numbers.set(op, { n: ++number, call });
    const own = numbers.get(op);
    return own.call === call ? own.n : null;
  };
  const host = {
    control,
    // one undo step: the module's changes (and what file.set writes) are the drawing's own
    step: (label, fn) => (doc.pending ? fn() : doc.change(label, fn)),
    suggestStep: (label, fn) => control.step(label, fn),   // Accept applies asynchronously: the control's step joins it into one (MW.1006)
    file: {
      set: (key, json) => {
        if (!['calcs', 'reasons', 'docinfo'].includes(key)) return;
        const run = () => doc.setMeta({ [key]: json == null ? undefined : json });
        if (JSON.stringify(doc.meta[key] ?? null) === JSON.stringify(json ?? null)) return;
        // FX.1197: the first Drawing details stamp of a drawing nobody has changed is not an edit: set it on the meta, no undo step, the drawing stays clean
        if (key === 'docinfo' && !doc.meta.docinfo && !doc.pending && doc.version === doc.savedVersion) { doc.meta.docinfo = json; return; }
        if (doc.pending) run(); else doc.change(key === 'calcs' ? tr('shellmount.sheet.calcs') : key === 'docinfo' ? tr('shellmount.sheet.docinfo') : tr('shellmount.sheet.reasons'), run);
      },
    },
    params: paramsAdapter(doc),
    selection: () => { const ids = selected(); const e = ids.length ? doc.get(ids[0]) : null; return e ? { kind: e.type, id: String(e.id), label: describe(e) + (ids.length > 1 ? ' +' + (ids.length - 1) : '') } : null; },
    onSelection: (fn) => onSelection(fn),
    selectedIds: () => selected(),   // 0.14 MW.589
    select: (el) => { const id = Number(el?.id); if (Number.isFinite(id) && doc.get(id)) setSelection(new Set([id])); },
    totals: [],
    docinfo: docInfoOf(doc, path),
    ...lessonsOf(doc),
    rev: stepOfCall,
    dragRev: () => doc.version,   // "did the drawing change", for Suggest and the running drag
    serial: () => doc.version,
    document: () => ({ docId: nameOf(doc), path: path() || '', name: nameOf(doc), fresh: !doc.meta?.source && nameOf(doc) === 'Drawing1' }),   // fresh: never saved, nothing is kept for it (MW.1006)
    dirty: () => !!doc.dirty,   // 2026-11-09: the tab title's unsaved mark (assets/js/app-doc-title.js)
    perms: {
      get: () => ASSIST(),
      set: (rec) => { try { localStorage.setItem(ASSIST_KEY + 'cadcraft', JSON.stringify(rec)); } catch { /* private mode */ } },
    },
    undoTo: (i) => {
      const at = doc.undoStack.findLastIndex((s) => s.ops.some((op) => numbers.get(op)?.n === i + 1));
      const wall = at < 0 ? null : doc.undoStack.slice(at).find((s) => s.wall);   // MW.1335: Undo does not pass it, and undoTo would try for ever
      if (wall) doc.note(wall.wall);
      else if (at < 0 || (doc.liveHook && !doc.undoTo)) doc.note(tr('cmd.undo.nothing_undo')); else undoTo(at);   // undone already, or another drawing's; live: undo() never shortens the list, only Doc.undoTo can
    },
    version: () => String(doc.version),
    askContext: () => ({ file: nameOf(doc), selection: host.selection() }),
  };
  return host;
}

/** Mounts everything and keeps the calc sheets and reasons in step with the drawing (open, undo, redo). */
export function mountCadShell(dc) {
  { const tour = () => window.ccScreenTour?.set(screenTour(tr));   // Help and the start card get "Tour of the screen"
    if (window.ccScreenTour) tour(); else document.addEventListener('cc-lessons-ready', tour, { once: true }); }
  const host = cadHost(dc);
  mountShellModules(host);
  // BK.147: the drawing's undo list, oldest first, for "Why did this happen?" (assets/js/app-ai-assist.js reads it at each use)
  window.ccHistorySource = { steps: () => dc.doc.undoStack.map((s) => String(s.label || '')) };
  const reload = () => {
    if (window.ccCalc) ccCalc.load(dc.doc.meta.calcs || null);
    if (window.ccReasons) ccReasons.load(dc.doc.meta.reasons || null);
    if (window.ccDocInfo) ccDocInfo.load(dc.doc.meta.docinfo || null);
    if (window.ccLessons) ccLessons.emit('model', {});
    if (window.ccTotals) ccTotals.invalidate();
  };
  // an open replaces the sheets; an undo or redo may move them: reload when what the drawing holds is no longer what the module has
  let calcs = dc.doc.meta.calcs, reasons = dc.doc.meta.reasons, docinfo = dc.doc.meta.docinfo;
  dc.doc.on((why) => {
    if (why === 'load' && window.ccAssist) window.ccAssist.history.reset(tr('shellmount.drawing.opened'));
    if (why === 'load' || dc.doc.meta.calcs !== calcs || dc.doc.meta.reasons !== reasons || dc.doc.meta.docinfo !== docinfo) { calcs = dc.doc.meta.calcs; reasons = dc.doc.meta.reasons; docinfo = dc.doc.meta.docinfo; reload(); }
    else if (window.ccLessons) ccLessons.emit('model', {});
  });
  document.addEventListener('cc-calc-ready', reload, { once: true });
  document.addEventListener('cc-reasons-ready', reload, { once: true });
  document.addEventListener('cc-docinfo-ready', reload, { once: true });
  reload();
  return { host, reload };
}
