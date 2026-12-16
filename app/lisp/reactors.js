/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: LISP names and the language's own error texts; lines a person reads go through t(). */
/**
 * reactors.js — the interpreter's side of reactors (MW.789): vlr-command-reactor, vlr-acdb-reactor, vlr-object-reactor and
 * vlr-add / -remove / -remove-all / -reactors / -added-p / -data. DOM-free; runs where the interpreter runs.
 *
 * Reactors live in this interpreter only: never saved in a drawing. The page (react-watch.js) is told how many of each
 * kind are added (host.reactorsChanged) and, after a command, sends the events; L.react(events) calls the callbacks.
 *   events: { kind: 'cmd', event: 'commandWillStart' | 'commandEnded' | 'commandCancelled' | 'commandFailed', name }
 *           { kind: 'db', event: 'appended' | 'modified' | 'erased', id, dwg }
 */
import { sym, Sym, Cons, Ename, Lambda, Builtin, LispError, T, list, fromArray, toArray, show } from './types.js';
import { arity } from './builtins.js';
import { VlaObject } from './vla.js';
import { t } from '../i18n.js';

const EVENTS = {
  command: ['COMMANDWILLSTART', 'COMMANDENDED', 'COMMANDCANCELLED', 'COMMANDFAILED'],
  acdb: ['OBJECTAPPENDED', 'OBJECTMODIFIED', 'OBJECTERASED'],
  object: ['MODIFIED', 'ERASED'],
};
const TYPE_SYM = { command: sym(':VLR-COMMAND-REACTOR'), acdb: sym(':VLR-ACDB-REACTOR'), object: sym(':VLR-OBJECT-REACTOR') };
const TYPE_NAME = { command: 'VLR-Command-Reactor', acdb: 'VLR-AcDb-Reactor', object: 'VLR-Object-Reactor' };

export class Reactor {
  constructor(type, data, callbacks, owners = [], dwg = null) {
    Object.assign(this, { type, data, callbacks, owners, dwg, added: false });
    this.lispType = TYPE_NAME[type].toUpperCase();
  }
  show() { return '#<' + TYPE_NAME[this.type] + '>'; }
}

export function installReactors(L) {
  const d = (name, fn) => L.def(name, fn);
  L.reactors = [];   // the added ones, oldest first
  // the event and type keywords stand for themselves, quoted or not
  for (const s of [...Object.values(TYPE_SYM), ...Object.values(EVENTS).flat().map((e) => sym(':VLR-' + e))]) L.set(s, s);

  const changed = async () => {
    const n = { cmd: 0, db: 0, obj: 0 };
    for (const r of L.reactors) n[r.type === 'command' ? 'cmd' : r.type === 'acdb' ? 'db' : 'obj']++;
    await L.host?.reactorsChanged?.(n);
  };
  const reactor = (x) => { if (!(x instanceof Reactor)) throw new LispError('bad argument type: VLR-Reactor: ' + show(x)); return x; };
  const add = async (r) => { if (!r.added) { r.added = true; L.reactors.push(r); await changed(); } return r; };
  const drop = (r) => { r.added = false; L.reactors = L.reactors.filter((x) => x !== r); };

  function callbacksOf(type, v) {
    if (v !== null && !(v instanceof Cons)) throw new LispError('bad argument type: listp: ' + show(v));
    const map = new Map();
    for (const pair of toArray(v)) {
      if (!(pair instanceof Cons) || !(pair.car instanceof Sym) || !pair.cdr) throw new LispError('bad argument type: consp: ' + show(pair));
      const event = pair.car.name.replace(/^:VLR-/, '');
      if (!EVENTS[type].includes(event)) L.out(t('lisp.react.noevent', { name: pair.car.name.toLowerCase() }) + '\n');
      map.set(event, pair.cdr);
    }
    return map;
  }

  d('VLR-COMMAND-REACTOR', async (a) => { arity(a, 2); return add(new Reactor('command', a[0], callbacksOf('command', a[1]))); });
  d('VLR-ACDB-REACTOR', async (a) => { arity(a, 2); return add(new Reactor('acdb', a[0], callbacksOf('acdb', a[1]))); });
  d('VLR-OBJECT-REACTOR', async (a) => {
    arity(a, 3);
    if (a[0] !== null && !(a[0] instanceof Cons)) throw new LispError('bad argument type: listp: ' + show(a[0]));
    const owners = toArray(a[0]).map((o) => {
      const id = o instanceof Ename ? o.id : o instanceof VlaObject && o.h.kind === 'Ent' ? o.h.key : null;
      if (typeof id !== 'number') throw new LispError('bad argument type: VLA-OBJECT ' + show(o));
      return id;
    });
    const dwg = (await L.host?.drawingKey?.()) ?? null;
    return add(new Reactor('object', a[1], callbacksOf('object', a[2]), owners, dwg));
  });
  d('VLR-ADD', async (a) => { arity(a, 1); return add(reactor(a[0])); });
  d('VLR-REMOVE', async (a) => { arity(a, 1); const r = reactor(a[0]); if (!r.added) return null; drop(r); await changed(); return r; });
  d('VLR-ADDED-P', (a) => { arity(a, 1); return reactor(a[0]).added ? T : null; });
  d('VLR-DATA', (a) => { arity(a, 1); return reactor(a[0]).data; });
  /** The added reactors of the asked types (all with none) as ((type reactor…) …). */
  const groups = (types) => {
    const out = [];
    for (const [type, s] of Object.entries(TYPE_SYM)) {
      if (types.length && !types.includes(s)) continue;
      const rs = L.reactors.filter((r) => r.type === type);
      if (rs.length) out.push(fromArray([s, ...rs]));
    }
    return out;
  };
  d('VLR-REACTORS', (a) => fromArray(groups(a)));
  d('VLR-REMOVE-ALL', async (a) => {
    const gone = groups(a);
    if (!gone.length) return null;
    for (const g of gone) for (const r of toArray(g.cdr)) drop(r);
    await changed();
    return fromArray(gone);
  });

  /** Drop every reactor (Stop, a new worker). */
  L.clearReactors = async () => { for (const r of L.reactors) r.added = false; L.reactors = []; await changed(); return { ok: true }; };

  /** One callback: its own errors are printed (or go to *error*) and nothing else stops; only Esc / Stop ends the batch. */
  async function call(r, fn, args) {
    try {
      const f = fn instanceof Lambda || fn instanceof Builtin ? fn : L.fnOf(fn);
      await L.apply(f, args);
    } catch (err) {
      const e = L.lispError(err);
      if (!e.handled) await L.handleError(e);
      if (e.cancel) throw e;
    }
  }

  L.react = async (events) => {
    try {
      for (const ev of events) {
        for (const r of L.reactors.slice()) {
          if (!r.added) continue;
          if (L.stopped) return { ok: false, cancel: true };
          if (ev.kind === 'cmd') {
            const fn = r.type === 'command' ? r.callbacks.get(ev.event.toUpperCase()) : null;
            if (fn) await call(r, fn, [r, list(ev.name)]);
          } else if (r.type === 'acdb') {
            const fn = r.callbacks.get('OBJECT' + ev.event.toUpperCase());
            if (fn) await call(r, fn, [r, list(new Ename(ev.id))]);
          } else if (r.type === 'object' && ev.event !== 'appended' && r.dwg === ev.dwg && r.owners.includes(ev.id)) {
            const fn = r.callbacks.get(ev.event.toUpperCase());
            if (fn) await call(r, fn, [new VlaObject({ kind: 'Ent', key: ev.id }), r, null]);
          }
        }
      }
      return { ok: true };
    } catch (err) {
      const e = L.lispError(err);
      return { ok: false, error: e.message, cancel: !!e.cancel };
    }
  };
}
