/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — state names and codes; the words a person reads are in xref-panel.js (text keys). */
/**
 * xref-watch.js — has a linked drawing's file changed since it was loaded, and who has it open (0.14 MW.584). DOM-free. It only
 * reads: a lock beside a linked file is looked at, never taken, refreshed or removed.
 *
 *   const w = new XrefWatch({ statOf, lockIo, me, now })
 *     statOf(rec) → { mtime (ms), size } | null (the file is gone) — throws when it cannot be asked. Studio asks by path, a browser
 *                    asks the file handle it was given.
 *     lockIo.read(path) → text | bytes | null — optional; without it nobody's lock can be seen ("unknown")
 *   w.track(name, { base: { mtime, size }, handle?, path?, lockPath? })   remember the file as loaded; no handle and no path = "cannot check"
 *   w.rebase(name, st)   the new copy is loaded: forget Changed and Later          w.untrack(name)   w.later(name)   w.has(name)
 *   await w.check() → [{ name, state, st }]     state: 'same' | 'changed' | 'gone' | 'cannot' | 'error' | 'quiet' (changed, and set to Later)
 *   w.fresh(results) → names that are changed now and were not told about before (so the note comes once per change)
 *   await w.lockOf(name) → { state: 'none' | 'mine' | 'other' | 'stale' | 'foreign' | 'unreadable' | 'unknown', who, computer, since }
 */
import { DrawingLocks, lockPathFor } from './drawing-lock.js';
import { judgeForeign, dwlPathFor, dwl2PathFor, foreignLockable } from './foreign-lock.js';

export const sigOf = (st) => (st ? Math.round(st.mtime) + ':' + st.size : null);
export const WATCH_MS = 30 * 1000;

export class XrefWatch {
  constructor({ statOf, lockIo = null, me = {}, now = () => Date.now() } = {}) {
    this.statOf = statOf; this.lockIo = lockIo; this.me = me; this.now = now;
    this.recs = new Map();
    // the reader hands the lock code a file call that can only read, so no lock can be written from here
    this.locks = lockIo ? new DrawingLocks({ io: { read: (p) => lockIo.read(p) }, me, now }) : null;
  }
  has(name) { return this.recs.has(name); }
  names() { return [...this.recs.keys()]; }
  canCheck(name) { const r = this.recs.get(name); return !!r && !!(r.handle || r.path); }
  track(name, { base = null, handle = null, path = null, lockPath = null } = {}) {
    this.recs.set(name, { name, base: sigOf(base), handle, path, lockPath: lockPath || path, later: null, told: null });
  }
  untrack(name) { this.recs.delete(name); }
  rebase(name, st) { const r = this.recs.get(name); if (r) { r.base = sigOf(st); r.later = null; r.told = null; } }
  /** Later: quiet until the file changes again. */
  later(name, st) { const r = this.recs.get(name); if (r) r.later = r.last || sigOf(st); }

  async check() {
    const out = [];
    for (const r of this.recs.values()) {
      if (!r.handle && !r.path) { out.push({ name: r.name, state: 'cannot', st: null }); continue; }
      let st;
      try { st = await this.statOf(r); } catch { out.push({ name: r.name, state: 'error', st: null }); continue; }
      if (!st) { r.last = null; out.push({ name: r.name, state: 'gone', st: null }); continue; }
      r.last = sigOf(st);
      if (r.last === r.base) { r.later = null; r.told = null; out.push({ name: r.name, state: 'same', st }); continue; }
      out.push({ name: r.name, state: r.later === r.last ? 'quiet' : 'changed', st });
    }
    return out;
  }
  /** Changed files the person has not been told about yet (the note comes once per change; Later sets it quiet). */
  fresh(results) {
    const out = [];
    for (const x of results) {
      const r = this.recs.get(x.name);
      if (x.state === 'changed' && r && r.told !== r.last) { r.told = r.last; out.push(x.name); }
    }
    return out;
  }

  async lockOf(name) {
    const r = this.recs.get(name), none = { state: 'unknown', who: '', computer: null, since: null };
    if (!r || !r.lockPath || !this.locks) return none;
    const mine = await this.locks.look(r.lockPath);
    if (mine.state === 'unreachable') return none;
    if (mine.state === 'mine' || mine.state === 'other' || mine.state === 'stale') return { state: mine.state, who: mine.who, computer: mine.computer, since: mine.since };
    if (foreignLockable(r.lockPath)) {
      try {
        const f = judgeForeign({ dwl: await this.lockIo.read(dwlPathFor(r.lockPath)), dwl2: await this.lockIo.read(dwl2PathFor(r.lockPath)) });
        if (f.state === 'other') return { state: 'foreign', who: f.who, computer: f.computer, since: f.since };
      } catch { /* not readable here: no answer from this kind of lock */ }
    }
    return { state: mine.state === 'unreadable' ? 'unreadable' : 'none', who: '', computer: null, since: null };
  }
}
export { lockPathFor };
