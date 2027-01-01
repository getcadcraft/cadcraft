/* SPDX-License-Identifier: Apache-2.0 */
/**
 * react-watch.js — the page's side of reactors (MW.789): what happened in the drawing, told to the interpreter after the
 * command has finished. DOM-free. It is `engine.reactHook` only while the session has a reactor added, so with none the
 * Engine runs exactly as before.
 *
 *   commands.js Engine.run     begin() · after(command, outcome, mark)
 *   host-cad.js                nested(name, outcome) — a command a routine ran with (command …)
 *   doc.on                     a change made with no command running (a grip drag, the properties panel)
 *
 * Changed objects come from the undo steps not seen before, one event per object per step. Steps already seen (made by a
 * callback, brought back by Redo, another drawing tab's) are never reported; Undo adds no step, so it reports nothing.
 * What callbacks change joins the undo step of the command that caused it.
 */
const HISTORY = new Set(['UNDO', 'REDO', 'MREDO']);

export class ReactorWatch {
  constructor(session) {
    this.session = session;
    this.state = { cmd: 0, db: 0, obj: 0 };
    this.seen = new WeakSet();
    this.fresh = false;        // reactors added by the running command: its own changes are not reported
    this.queued = [];          // events of commands run inside the running one
    this.delivering = false;   // callbacks are running
    this.listening = false;
  }
  get engine() { return this.session.engine; }
  get doc() { return this.engine.doc; }
  get active() { return this.engine.reactHook === this; }

  set(state) {
    this.state = state;
    const on = state.cmd + state.db + state.obj > 0;
    if (on && !this.active) {
      this.markAll();
      this.queued = [];
      this.fresh = this.engine.busy && !this.delivering;
      this.engine.reactHook = this;
      this.listen();
    } else if (!on && this.active) { this.engine.reactHook = null; this.queued = []; }
  }

  markAll() { for (const s of this.doc.undoStack) this.seen.add(s); for (const s of this.doc.redoStack) this.seen.add(s); }
  /** The steps added since the last look. */
  take() {
    const st = this.doc.undoStack, out = [];
    for (let i = st.length - 1; i >= 0 && !this.seen.has(st[i]); i--) out.unshift(st[i]);
    for (const s of out) this.seen.add(s);
    return out;
  }

  listen() {
    if (this.listening || !this.doc.on) return;
    this.listening = true;
    this.doc.on((kind) => {
      if (!this.active) return;
      if (kind === 'load') { this.markAll(); return; }   // a drawing opened, or another tab's drawing moved in
      if (this.engine.busy || this.doc.pending) return;
      queueMicrotask(() => this.outside());
    });
  }

  objectEvents(steps) {
    if (!this.state.db && !this.state.obj) return [];
    const doc = this.doc, spaces = new Set([doc.model, ...doc.layouts.map((l) => l.entities)]), dwg = this.session.cad.drawingKey();
    const events = [];
    for (const step of steps) {
      const seen = new Map();   // id → { was: existed before, is: exists after }
      for (const op of step.ops) {
        if (op.id === undefined || !spaces.has(op.map)) continue;
        const o = seen.get(op.id);
        if (o) o.is = !!op.after; else seen.set(op.id, { was: !!op.before, is: !!op.after });
      }
      for (const [id, o] of seen) {
        if (!o.was && !o.is) continue;
        events.push({ kind: 'db', event: !o.was ? 'appended' : !o.is ? 'erased' : 'modified', id, dwg });
      }
    }
    return events;
  }

  begin() { this.fresh = false; this.queued = []; this.take(); }

  nested(name, outcome) {
    if (!this.state.cmd || this.delivering || HISTORY.has(name)) return;
    this.queued.push(cmdEvent('WillStart', name), cmdEvent(END[outcome], name));
  }

  async after(cmd, outcome, mark) {
    if (this.fresh) { this.fresh = false; this.take(); return; }
    const steps = this.take(), queued = this.queued;
    this.queued = [];
    if (HISTORY.has(cmd.name)) return;
    const own = !cmd.hidden && !cmd.lisp && this.state.cmd > 0;
    const events = [...(own ? [cmdEvent('WillStart', cmd.name)] : []), ...queued, ...this.objectEvents(steps), ...(own ? [cmdEvent(END[outcome], cmd.name)] : [])];
    if (!events.length) return;
    await this.deliver(events);
    this.doc.squash(mark, cmd.name);
    this.take();
  }

  /** A change made with no command running: the callbacks run now, as a command of their own would. */
  async outside() {
    const E = this.engine;
    if (!this.active || E.busy || this.doc.pending) return;
    const steps = this.take(), events = this.objectEvents(steps);
    if (!events.length) return;
    const release = this.doc.hold(), mark = this.doc.undoStack.length - steps.length;
    let finish;
    E.running = '_REACTOR';
    E.done = new Promise((r) => { finish = r; });
    try {
      await this.deliver(events);
      this.doc.squash(mark, steps[0].label);
      this.take();
    } finally {
      release();
      E.running = null; E.waiting = null; E.base = null; E.previewFn = null;
      E.host.preview?.([]); E.host.prompt?.('');
      finish();
    }
  }

  async deliver(events) {
    this.delivering = true;
    try { await this.session.react(events); }
    catch (err) { console.error(err); this.engine.host.print(String(err?.message || err)); }
    finally { this.delivering = false; }
  }
}
const END = { ended: 'Ended', cancelled: 'Cancelled', failed: 'Failed' };
const cmdEvent = (what, name) => ({ kind: 'cmd', event: 'command' + what, name });
