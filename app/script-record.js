/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — the literals are Python source for the Python add-on (calls and "# not recorded" comments); what the person reads on screen goes through t(). */
/**
 * script-record.js — RECORD (PY.7): what is done while it is on, written as a Python script for the Python scripting add-on,
 * where `import cadcraft as cc` gives one function per tool. DOM-free; script-record-ui.js shows the sign and the script.
 *
 *   RECORD registers itself in commands.js's registry when this module is imported (cadcraft.js imports it; Node tests too).
 *   createRecorder(engine, { onChange, onStop }) → { start(), stop() → script(), script() → { text, calls, skipped, older } }
 *
 * One finished command = one cc.command_run(input=[…]) call. It holds what each prompt was answered with, not what was typed
 * or clicked: a point as the point it came to (osnap, "@", tracking and direct distance are worked out already), a default
 * taken with Enter as its value, a selection as its objects. The engine tells the recorder through `engine.recorder`
 * (begin, answer, selecting, selected, end). Layers come from the layer table and the current layer, color, linetype and
 * lineweight from what a new object got: both are written as cc.script_run(language="lisp", …) calls.
 *
 * Only the commands in REPLAY are written: their answers, given again on a new drawing, make the same objects. Anything else
 * that changes the drawing becomes a "# not recorded: …" line, never dropped, and so does a step that needs an object such a
 * line stands for. Undo and Redo need no hook: each line keeps its undo step and is written only while that step is done.
 * An object that was there before Record is found again by its place in cc.objects_list().
 */
import { commandRegistry } from './commands.js';
import { deg } from './geom.js';
import { t } from './i18n.js';
import { activeUcs, faceDrawing } from './ucs.js';
import { currentName, styleOf } from './textstyles.js';

/** Command → the object types it may add (null: it edits or copies what is there). */
export const REPLAY = Object.freeze({
  LINE: ['line'], PLINE: ['poly'], RECTANG: ['poly'], POLYGON: ['poly'], CIRCLE: ['circle'], ARC: ['arc'], POINT: ['point'], TEXT: ['text'],
  ELLIPSE: ['ellipse'], XLINE: ['xline'], RAY: ['ray'], SPLINE: ['spline'],
  DIMLINEAR: ['dim'], DIMALIGNED: ['dim'], DIMRADIUS: ['dim'], DIMDIAMETER: ['dim'], DIMANGULAR: ['dim'],
  MOVE: null, COPY: null, ROTATE: null, SCALE: null, MIRROR: null, ERASE: null,
  OFFSET: null, TRIM: null, EXTEND: null, FILLET: null, CHAMFER: null, BREAK: null, JOIN: null, EXPLODE: null,
});
/** Commands with nothing to write of their own: history moves the lines by their undo steps. */
const SILENT = new Set(['U', 'UNDO', 'REDO', 'MREDO', 'RECORD']);
const LAYER_WRITTEN = ['color', 'on', 'frozen', 'locked'];   // what a LAYER record made with entmake carries
const LAYER_PLAIN = { linetype: 'Continuous', lineweight: -3, plot: true };

const round = (v) => { const n = Math.round(v * 1e10) / 1e10; return Object.is(n, -0) ? 0 : n; };
const numText = (v) => { const s = String(round(v)); return s.includes('e') ? round(v).toFixed(10) : s; };   // a typed answer: no exponent
const at = (p) => [round(p.x), round(p.y)];

/** Text from the drawing (a layer's name, an edit's label, an object's type) kept on the one line of its comment: what Python can end
 *  a line at (\n \r \v \f \x1c-\x1e \x85 U+2028 U+2029), and every other control character, becomes a space. */
const oneLine = (s) => String(s).replace(/[\x00-\x1f\x7f-\x9f\u2028\u2029]+/g, ' ');
/** A string as a Python literal. JSON's escapes are Python's too, but JSON leaves DEL, U+0080–U+009F, U+2028 and U+2029 as they are. */
const pyString = (s) => JSON.stringify(s).replace(/[\x7f-\x9f\u2028\u2029]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));

/** A value as a Python literal. { $py } is Python already (a variable of the script). */
export function pyLiteral(v) {
  if (v === null || v === undefined) return 'None';
  if (v === true) return 'True';
  if (v === false) return 'False';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'string') return pyString(v);
  if (Array.isArray(v)) return '[' + v.map(pyLiteral).join(', ') + ']';
  if (v.$py) return v.$py;
  return '{' + Object.entries(v).map(([k, x]) => pyString(k) + ': ' + pyLiteral(x)).join(', ') + '}';
}

const cornerTrim = (E) => ['T', E.cornerTrim === false ? 'N' : 'T'];
const trimFirst = (E) => ({ before: [['TRIMEXTENDMODE', '1']], first: ['E', E.edgeMode === 1 ? 'E' : 'N'] });
/** What a command keeps from earlier in the session. The script says it, so that it does not depend on the session it runs in:
 *  `before` = calls made ahead of the command, `first` = answers to its first prompt. Read when the command starts. */
const REMEMBERED = {
  FILLET: (E) => ({ first: ['R', numText(E.filletR ?? 0), ...cornerTrim(E)] }),
  CHAMFER: (E) => {
    const s = E.chamfer || { method: 'D', d1: 0, d2: 0 };
    return { first: [...(s.method === 'A' ? ['A', numText(s.len), numText(deg(s.ang))] : ['D', numText(s.d1), numText(s.d2)]), ...cornerTrim(E)] };
  },
  SPLINE: (E) => ({ first: E.splineMethod === 'C' ? ['M', 'C', String(E.splineDegree || 3)] : ['M', 'F'] }),
  TRIM: trimFirst, EXTEND: trimFirst,
  OFFSET: (E) => ({ before: [['OFFSETGAPTYPE', String(E.offsetGapType | 0)]] }),
};

/** What a prompt was answered with → one item of command_run's input, or undefined when it cannot be given again. */
function answerItem(w, v) {
  if (v && typeof v === 'object' && v.option !== undefined) return v.option === '_typed' ? undefined : String(v.option);
  if (w.kind === 'string' || w.kind === 'keyword') return typeof v === 'string' ? v : '';
  if (v === null || v === undefined) return '';
  switch (w.kind) {
    case 'point': return v.tan || v.per ? undefined : { pick: at(v) };
    case 'distance': case 'number': return typeof v === 'number' ? numText(v) : v === 'Through' ? 'T' : undefined;   // OFFSET, XLINE: Enter for Through
    case 'angle': return typeof v === 'number' ? numText(deg(v)) : undefined;
    case 'entity': return v.id ? { object: v.id, ...(v.point ? { at: at(v.point) } : {}), ...(v.shift ? { shift: true } : {}) } : undefined;
    default: return undefined;
  }
}

const lispString = (s) => '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
const lisp = (forms) => 'cc.script_run(language="lisp", script=' + pyLiteral(forms.join(' ')) + ')';
const colorVar = (c) => (c === null || c === undefined ? 'BYLAYER' : c === 0 ? 'BYBLOCK' : typeof c === 'number' ? String(c) : 'RGB:' + [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)).join(','));
/** [the key of `use`, the system variable, its value] */
const SETTINGS = [
  ['layer', 'CLAYER', (v) => lispString(v)],
  ['color', 'CECOLOR', (v) => lispString(colorVar(v))],
  ['lt', 'CELTYPE', (v) => lispString(v || 'ByLayer')],
  ['lw', 'CELWEIGHT', (v) => String(v === null ? -1 : v < 0 ? v : Math.round(v * 100))],
];
const NEW_DRAWING = { layer: '0', color: null, lt: null, lw: null };

function layerForm(name, l) {
  const color = typeof l.color === 'number' && l.color > 0 ? l.color : 7;
  return "(entmake '((0 . \"LAYER\") (2 . " + lispString(name) + ') (70 . ' + ((l.frozen ? 1 : 0) | (l.locked ? 4 : 0)) + ') (62 . ' + (l.on === false ? -color : color) + ')))';
}
/** What of a layer the entmake record leaves behind, as words for a "not recorded" line. */
function layerLeft(l, was) {
  const out = [];
  if (typeof l.color === 'string' && l.color !== was?.color) out.push('true color');
  for (const [k, plain] of Object.entries(LAYER_PLAIN)) if ((l[k] ?? plain) !== (was ? was[k] ?? plain : plain)) out.push(k);
  if ((l.tr || 0) !== (was?.tr || 0)) out.push('transparency');
  return out;
}

/** What was made and what an edit of the drawing did, from an undo step's operations: ids of new objects still there, in order. */
function madeBy(step) {
  const made = new Set();
  for (const op of step.ops) {
    if (!op.map || op.order) continue;
    if (!op.before && op.after) made.add(op.id);
    else if (!op.after) made.delete(op.id);
  }
  return [...made];
}
const touchesDrawing = (step) => step.ops.some((op) => !op.layerState);
const stepLabel = (step) => oneLine(step.label || 'an edit').replace(/^_/, '').slice(0, 80);

export function createRecorder(engine, { onChange = null, onStop = null } = {}) {
  const doc = engine.doc;
  let lines = [];                 // { step, op, off, kind: 'call' | 'skip' | 'layers', … } in the order done
  let frame = null, depth = 0;    // the command running now
  let off = null;                 // stops listening to the drawing
  let layers = new Map();         // the table as last seen
  let older = new Map();          // id → { place, type }: the model's objects when Record was pressed
  let earlier = { done: [], undone: [] };   // undo and redo steps from before Record
  const made = new Set();         // ids of objects made by a written call
  const seen = new WeakSet();     // the last operation of every step already looked at
  let last = null;                // the script, kept after Stop

  const table = () => new Map([...doc.layers].map(([n, l]) => [n, { ...l }]));
  const top = () => doc.undoStack[doc.undoStack.length - 1] || null;
  const isNew = (step) => !!step && step.ops.length > 0 && !seen.has(step.ops[step.ops.length - 1]);
  const look = (step) => { if (step?.ops.length) seen.add(step.ops[step.ops.length - 1]); };
  const push = (line, step) => lines.push({ ...line, step, op: step?.ops[0] || null, off: false });

  /** The layer table's changes since it was last seen → [{ name, form, left }] and names that are gone. */
  function layerChanges() {
    const now = table(), defs = [], gone = [];
    for (const [name, l] of now) {
      const was = layers.get(name);
      const written = !was || LAYER_WRITTEN.some((k) => was[k] !== l[k]);
      const left = layerLeft(l, was);
      if (written || left.length) defs.push({ name, form: written ? layerForm(name, l) : null, left });
    }
    for (const name of layers.keys()) if (!now.has(name)) gone.push(name);
    layers = now;
    return { defs, gone };
  }
  function pushLayers(step) {
    const { defs, gone } = layerChanges();
    if (defs.length || gone.length) push({ kind: 'layers', defs, gone }, step);
  }

  /** Each line follows its undo step: done = written, undone = not. A script run squashes steps into one: found by operation. */
  function follow() {
    const done = new Set(doc.undoStack), undone = new Set(doc.redoStack);
    for (const line of lines) {
      if (!line.step) continue;
      if (!done.has(line.step) && !undone.has(line.step) && !line.off) {
        const has = (s) => s.ops.includes(line.op);
        line.step = doc.undoStack.find(has) || doc.redoStack.find(has) || null;   // null: past the undo limit, so it stays
        if (!line.step) continue;
      }
      if (done.has(line.step)) line.off = false; else if (undone.has(line.step)) line.off = true;
    }
  }

  function heard(kind) {
    if (kind === 'load') { rec.stop('load'); return; }   // another drawing is open: the script ends with the one it was made on
    if (engine.busy) return;   // a command's changes are looked at when it ends
    follow();
    const step = top();
    if (isNew(step)) {   // a panel, a grip, a dialog, an add-on: no command to write
      look(step);
      if (touchesDrawing(step)) push({ kind: 'skip', what: stepLabel(step) }, step);
      pushLayers(step);
    } else layers = table();   // Undo, Redo, or nothing of the table's
    onChange?.();
  }

  /** Why this command's answers would not make the same objects again, or null. */
  function cannot(f, step, ids) {
    if (!Object.hasOwn(REPLAY, f.name)) return '';
    if (f.bad) return f.bad;
    const typed = (...keys) => f.items.some((x) => keys.includes(x));
    if (f.name === 'OFFSET' && (f.both || typed('B'))) return 'on both sides';   // Both can only be switched, not set
    if (f.name === 'ELLIPSE' && typed('I')) return 'an isometric circle';
    if (f.name === 'SPLINE' && typed('O')) return 'from objects';
    if ((f.name === 'TRIM' || f.name === 'EXTEND') && (f.standard || typed('O', 'T', 'B'))) return 'with chosen cutting edges';
    const types = REPLAY[f.name];
    if (!types) return null;
    const objects = ids.map((id) => doc.get(id));
    if (objects.some((e) => !e || !types.includes(e.type))) return 'with a fill';
    if (types[0] === 'dim') {   // a dimension takes the drawing's dimension style: a script's new drawing has the standard one
      const plain = JSON.stringify(new doc.constructor().current.dim);
      if (objects.some((e) => e.dimstyle || e.anno || JSON.stringify(e.st) !== plain)) return 'with a dimension style that a new drawing does not have';
    }
    const same = (k) => objects.every((e) => (e[k] ?? null) === (objects[0][k] ?? null));
    if (!['layer', 'color', 'lt', 'lw'].every(same)) return 'the settings changed during the command';
    const own = new Set(step.ops.filter((op) => op.map && !op.before).map((op) => op.id));   // LINE's U takes its own back
    if (step.ops.some((op) => op.map && op.before && !own.has(op.id))) return 'it changed other objects too';
    return null;
  }

  function write(f, step) {
    const ids = madeBy(step);
    const why = cannot(f, step, ids);
    const refs = f.items.filter((x) => x && x.object !== undefined).map((x) => x.object);
    const lost = why === null && refs.some((id) => !made.has(id) && !older.has(id));
    if (why !== null || lost) {
      const because = lost ? 'it needs an object that is not in this script' : why;
      push({ kind: 'skip', what: f.name.replace(/^_/, '') + (because ? ' (' + because + ')' : '') }, step);
      return;
    }
    const items = f.items.slice();
    const first = REPLAY[f.name] ? doc.get(ids[0]) : null;
    if (f.name === 'LINE' && items[0] === '' && first) items[0] = { pick: at({ x: first.x1, y: first.y1 }) };   // Enter: from the last point
    for (const id of ids) made.add(id);
    // JOIN asks again when one object was already selected: given again, the objects answer one prompt
    const answers = f.name === 'JOIN' ? [...items.filter((x) => x !== ''), ''] : items;
    push({ kind: 'call', items: [f.name, ...(f.pre?.first || []), ...answers], before: f.pre?.before || [], made: ids,
      use: f.use || (first ? { layer: first.layer, color: first.color ?? null, lt: first.lt ?? null, lw: first.lw ?? null, table: { ...doc.layers.get(first.layer) } } : null) }, step);
  }

  /** The script as it stands. */
  function build() {
    const vars = new Map();       // line → its variable, once something refers to it
    const oldVars = new Map();    // id → variable
    const madeIn = new Map();     // id → [line, index]
    const shown = lines.filter((l) => !l.off);
    for (const line of shown) if (line.kind === 'call') line.made.forEach((id, i) => madeIn.set(id, [line, i]));
    for (const line of shown) {
      if (line.kind !== 'call') continue;
      for (const x of line.items) {
        if (!x || x.object === undefined) continue;
        const from = madeIn.get(x.object);
        if (from) { if (!vars.has(from[0])) vars.set(from[0], 'r' + (vars.size + 1)); }
        else if (!oldVars.has(x.object)) oldVars.set(x.object, 'old' + (oldVars.size + 1));
      }
    }
    const state = { ...NEW_DRAWING };
    const told = new Map();       // a call made ahead of a command → its last value
    const inScript = new Set(['0']);
    const body = [];
    let calls = 0, skipped = 0;
    const skip = (what) => { skipped++; body.push('# not recorded: ' + oneLine(what)); };
    const define = (d) => {
      if (d.form) { body.push(lisp([d.form])); inScript.add(d.name); }
      if (d.left.length) skip(d.left.join(', ') + ' of layer ' + d.name);
    };
    for (const step of earlier.done) if (doc.redoStack.includes(step)) skip('Undo of ' + stepLabel(step) + ', done before Record');
    for (const step of earlier.undone) if (doc.undoStack.includes(step)) skip('Redo of ' + stepLabel(step) + ', undone before Record');
    for (const line of shown) {
      if (line.kind === 'skip') { skip(line.what); continue; }
      if (line.kind === 'layers') {
        for (const d of line.defs) define(d);
        for (const name of line.gone) skip('layer ' + name + ' removed or renamed');
        continue;
      }
      if (line.use) {
        const changed = SETTINGS.filter(([k]) => state[k] !== line.use[k]);
        if (changed.some(([k]) => k === 'layer') && !inScript.has(line.use.layer)) define({ name: line.use.layer, form: layerForm(line.use.layer, line.use.table), left: layerLeft(line.use.table) });
        if (changed.length) body.push(lisp(changed.map(([k, name, value]) => '(setvar "' + name + '" ' + value(line.use[k]) + ')')));
        for (const [k] of changed) state[k] = line.use[k];
      }
      for (const [name, value] of line.before) {
        if (told.get(name) !== value) body.push('cc.command_run(input=' + pyLiteral([name, value]) + ')');
        told.set(name, value);
      }
      const input = line.items.map((x) => {
        if (!x || x.object === undefined) return x;
        const { object, ...rest } = x;
        const from = madeIn.get(object);
        return { entity: { $py: from ? vars.get(from[0]) + '["added"][' + from[1] + ']' : oldVars.get(object) }, ...rest };
      });
      // a select prompt ends with "": the objects are its answers
      body.push((vars.has(line) ? vars.get(line) + ' = ' : '') + 'cc.command_run(input=' + pyLiteral(input) + ')');
      calls++;
    }
    const head = ['# Recorded in CadCraft. Run it with the Python scripting add-on' + (oldVars.size ? ', on a copy of the drawing it was recorded on.' : ', on a new drawing.')];
    if (skipped) head.push('# Lines that start "# not recorded" are actions this script does not do: ' + skipped + '.');
    head.push('import cadcraft as cc', '');
    if (oldVars.size) {
      head.push('# Objects that were there before Record, found again by their place in the list.');
      for (const [id, name] of oldVars) { const o = older.get(id); head.push(name + ' = cc.objects_list(offset=' + o.place + ', limit=1)["objects"][0]["id"]  # ' + oneLine(o.type)); }
      head.push('');
    }
    return { text: head.concat(body).join('\n') + '\n', calls, skipped, older: oldVars.size };
  }

  const rec = {
    get active() { return !!off; },
    start() {
      lines = []; frame = null; depth = 0; last = null; made.clear();
      layers = table();
      older = new Map([...doc.model].map(([id, e], place) => [id, { place, type: e.type }]));
      earlier = { done: doc.undoStack.slice(), undone: doc.redoStack.slice() };
      for (const step of [...earlier.done, ...earlier.undone]) look(step);
      off = doc.on(heard);
      engine.recorder = rec;
      return rec;
    },
    stop(why = null) {
      if (!off) return last;
      if (why !== 'load') follow();
      last = build();
      off(); off = null;
      engine.recorder = null;
      onStop?.(last, why);
      return last;
    },
    script() { if (!off) return last; follow(); return build(); },

    // ---- told by the engine (commands.js)
    begin(cmd) {
      if (frame) { depth++; return; }
      follow();
      const now = doc.current;
      frame = { name: cmd.name, items: [], selecting: false, bad: null, pre: REMEMBERED[cmd.name]?.(engine),
        both: !!engine.offsetBoth, standard: engine.trimMode === 'standard',
        // a new fillet arc or chamfer line can take the current settings
        use: cmd.name === 'FILLET' || cmd.name === 'CHAMFER' ? { layer: now.layer, color: now.color ?? null, lt: now.linetype ?? null, lw: now.lineweight ?? null, table: { ...doc.layers.get(now.layer) } } : null };
      if (doc.space !== doc.model) frame.bad = 'on a sheet';
      else if (faceDrawing(doc)) frame.bad = 'on a face of a solid';
      else if ((cmd.name === 'RECTANG' || cmd.name.startsWith('DIM')) && activeUcs(doc)) frame.bad = 'with a user coordinate system';
      else if (cmd.name === 'TEXT') {
        const name = currentName(doc), s = styleOf(doc, name) || {};
        if (name !== 'Standard' || s.h || s.font || s.obl || s.ann || (s.wf && s.wf !== 1)) frame.bad = 'with a text style that a new drawing does not have';
      }
    },
    answer(w, v) {
      if (!frame || depth || frame.selecting) return;
      const item = answerItem(w, v);
      if (item === undefined) frame.bad ||= w.kind === 'point' ? 'a tangent or perpendicular point' : 'an answer a script cannot give';
      else if (frame.name === 'ARC' && !frame.items.length && (item === '' || item === 'CON')) { frame.items.push(item); frame.bad ||= 'continued from the last object'; }
      else frame.items.push(item);
    },
    /** A "Select objects" prompt starts: what is answered inside it (window corners, options) is not kept, only the objects. */
    selecting() { if (frame && !depth) frame.selecting = true; },
    selected(set) {
      if (!frame || depth) return;
      frame.selecting = false;
      frame.items.push(...[...set].map((id) => ({ object: id })), '');
    },
    end() {
      if (depth) { depth--; return; }
      const f = frame;
      frame = null;
      if (!f) return;
      follow();
      const step = top();
      const changed = isNew(step);
      look(step);
      if (SILENT.has(f.name) || !changed) layers = table();
      else {
        pushLayers(step);
        if (touchesDrawing(step)) write(f, step);
      }
      onChange?.();
    },
  };
  return rec;
}

{
  const def = commandRegistry.add;
  def('RECORD', [], async (c) => {
    const E = c.engine;
    if (E.recorder) { E.recorder.stop(); return; }
    const show = c.host.recordingUi;
    const said = (r, why) => {
      c.host.print(t(why === 'load' ? 'record.stopped_load' : 'record.stopped', { calls: r.calls, skipped: r.skipped }));
      E.lastRecording = r;
      show?.stopped(r);
    };
    const rec = createRecorder(E, { onStop: said, onChange: () => show?.changed(rec.script()) });
    rec.start();
    c.print(t('record.started'));
    show?.started(rec.script());
  }, { noRepeat: true, keepSelection: true, help: () => t('record.help') });
}
