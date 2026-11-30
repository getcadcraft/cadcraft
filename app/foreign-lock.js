/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — file-format names (element names, state names); the words a person reads are in foreign-lock-ui.js (text keys). */
/**
 * foreign-lock.js — the lock files other DWG programs write beside a drawing (0.12 ORS2.10, lane pack): `Plan.dwl` and `Plan.dwl2`. DOM-free
 * and import-free, like drawing-lock.js, which it sits beside (ORS.27: `Plan.dwg.cclock` is our own lock; these two are for an office that mixes
 * programs on a shared drive).
 *
 * Names: the drawing's own name with its `.dwg` ending replaced: `Plan.dwg` → `Plan.dwl` and `Plan.dwl2` (a DXF has no such files).
 * Formats, worked out from the public descriptions (user manuals and forum notes; the formats are not published, so the reader is tolerant and a
 * real two-computer check is a hand item):
 *   .dwl   a few lines of text: the login name, the computer's name, the time it was opened.
 *   .dwl2  a small XML file: <LockFile> with elements for the login name, the full name, the machine name and the time. The reader takes the first
 *          element it finds under any of the usual names (LoginName, UserName, FullName, MachineName, ComputerName, …).
 * Ours carry <Application>CadCraft</Application> in the .dwl2, so a pair left behind by CadCraft itself (the window closed in a crash) is told apart
 * from another program's and overwritten; the .cclock decides between two copies of CadCraft.
 *
 *   dwlPathFor(path) · dwl2PathFor(path) · foreignLockable(name)
 *   encodeDwl({ user, computer, when }) → text      encodeDwl2({ user, fullName, computer, when, app, version }) → text
 *   parseDwl(data) → { user, computer, when (ms | null), whenText } | null          parseDwl2(data) → { user, fullName, computer, when, whenText, app, version } | null
 *   judgeForeign({ dwl, dwl2 }) → { state: 'none' | 'other' | 'ours' | 'unreadable', who, computer, since (ms | null), app, files: ['.dwl', …] }
 *   const f = new ForeignLocks({ io, me: { who, fullName, computer, app, version }, now })
 *     io.read(path) → string | Uint8Array | null (no such file)   io.write(path, text)   io.create?(path, text) → bool   io.remove?(path) → bool
 *     await f.look(path) → { ok, state, who, computer, since, app, files }       never writes
 *     await f.take(path, { force }) → { ok, state: 'mine' | 'other' | 'kept' | 'unreachable', … }   writes both files; another program's pair is left alone
 *                                                    (ok false) unless `force`, which opens anyway and leaves their files as they are (state 'kept')
 *     await f.release(path) · f.releaseAllNow() · await f.sweep(openPaths) · f.holds(path) · f.held()
 */

export const DWL_EXT = '.dwl';
export const DWL2_EXT = '.dwl2';

const stem = (p) => String(p).replace(/\.dwg$/i, '');
export const dwlPathFor = (path) => stem(path) + DWL_EXT;
export const dwl2PathFor = (path) => stem(path) + DWL2_EXT;
export const foreignLockable = (name) => /\.dwg$/i.test(String(name || ''));
/** `…/Plan.dwl` or `…/Plan.dwl2` → `…/Plan.dwg`, or null. */
export const drawingOfForeign = (p) => { const m = /^(.+)\.dwl2?$/i.exec(String(p || '')); return m && !/[\\/]$/.test(m[1]) ? m[1] + '.dwg' : null; };

const clip = (s, n) => String(s ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
const pad = (n) => String(n).padStart(2, '0');
const stamp = (ms) => { const d = new Date(ms); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()); };
const xml = (s) => String(s ?? '').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]);
const unxml = (s) => String(s ?? '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const textOf = (data) => { if (data == null) return null; if (typeof data === 'string') return data; try { return new TextDecoder().decode(data); } catch { return null; } };

export const encodeDwl = ({ user, computer, when }) => [clip(user, 120), clip(computer, 120), stamp(when)].join('\r\n') + '\r\n';
export function encodeDwl2({ user, fullName, computer, when, app = 'CadCraft', version = '' }) {
  return '<?xml version="1.0" encoding="utf-8"?>\r\n<LockFile>\r\n'
    + '  <LoginName>' + xml(clip(user, 120)) + '</LoginName>\r\n'
    + '  <FullName>' + xml(clip(fullName || user, 120)) + '</FullName>\r\n'
    + '  <MachineName>' + xml(clip(computer, 120)) + '</MachineName>\r\n'
    + '  <LockedTime>' + xml(stamp(when)) + '</LockedTime>\r\n'
    + '  <Application>' + xml(clip(app, 60)) + '</Application>\r\n'
    + (version ? '  <Version>' + xml(clip(version, 30)) + '</Version>\r\n' : '')
    + '</LockFile>\r\n';
}

/** A time written as text by some program → ms, or null. Tries what the Date parser takes, then day/month/year and month/day/year with a clock. */
function timeOf(text) {
  const s = String(text || '').trim();
  if (!s) return null;
  let ms = Date.parse(s);
  if (Number.isFinite(ms)) return ms;
  const m = /^(\d{1,4})[/.-](\d{1,2})[/.-](\d{1,4})[ T,]+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?/i.exec(s);
  if (m) {
    let [, a, b, c, hh, mi, ss, ap] = m; a = +a; b = +b; c = +c; let h = +hh;
    if (ap) { h = h % 12 + (/pm/i.test(ap) ? 12 : 0); }
    const [y, mo, d] = a > 31 ? [a, b, c] : c > 31 ? (a > 12 ? [c, b, a] : [c, a, b]) : [c, a, b];
    ms = new Date(y, mo - 1, d, h, +mi, +(ss || 0)).getTime();
    if (Number.isFinite(ms)) return ms;
  }
  return null;
}

export function parseDwl(data) {
  const text = textOf(data);
  if (text == null || text.length > 4000) return null;
  const lines = text.split(/\r?\n/).map((l) => l.replace(/\u0000/g, '').trim()).filter(Boolean);
  if (!lines.length) return null;
  const whenText = lines[2] || '';
  return { user: clip(lines[0], 120), computer: clip(lines[1] || '', 120), whenText: clip(whenText, 80), when: timeOf(whenText) };
}

export function parseDwl2(data) {
  const text = textOf(data);
  if (text == null || text.length > 20000 || !/<[A-Za-z]/.test(text)) return null;
  const all = new Map();
  for (const m of text.matchAll(/<([A-Za-z_][\w.-]*)(?:\s[^>]*)?>([^<]*)<\/\1\s*>/g)) { const k = m[1].toLowerCase(); if (!all.has(k)) all.set(k, unxml(m[2]).trim()); }
  if (!all.size) return null;
  const first = (names) => { for (const n of names) { const v = all.get(n.toLowerCase()); if (v) return v; } return ''; };
  const user = first(['LoginName', 'UserName', 'User', 'Login', 'Owner']);
  const fullName = first(['FullName', 'DisplayName', 'Name']);
  const computer = first(['MachineName', 'ComputerName', 'Machine', 'Computer', 'NodeName', 'Node', 'Host', 'HostName']);
  const whenText = [first(['Date']), first(['Time'])].filter(Boolean).join(' ') || first(['LockedTime', 'LockTime', 'DateTime', 'Timestamp', 'Opened', 'Created']);
  if (!user && !fullName && !computer) return null;
  return { user: clip(user || fullName, 120), fullName: clip(fullName, 120), computer: clip(computer, 120), whenText: clip(whenText, 80), when: timeOf(whenText), app: clip(first(['Application', 'App', 'Program']), 60), version: clip(first(['Version']), 30) };
}

/** What the two files mean together. `dwl` / `dwl2` = the files' text or bytes, or null when there is no such file. */
export function judgeForeign({ dwl = null, dwl2 = null } = {}) {
  const files = [];
  const has = (d) => d != null && (typeof d === 'string' ? d.length > 0 : d.length > 0);
  if (has(dwl)) files.push(DWL_EXT);
  if (has(dwl2)) files.push(DWL2_EXT);
  const blank = { who: '', computer: null, since: null, app: '', files };
  if (!files.length) return { state: 'none', ...blank };
  const a = has(dwl2) ? parseDwl2(dwl2) : null, b = has(dwl) ? parseDwl(dwl) : null;
  if (a && /^cadcraft$/i.test(a.app)) return { state: 'ours', who: a.user, computer: a.computer || null, since: a.when, app: a.app, files };
  const info = a || b;
  if (!info) return { state: 'unreadable', ...blank };
  return { state: 'other', who: info.user || info.fullName || '', computer: info.computer || null, since: info.when ?? (b?.when ?? null), app: a?.app || '', files };
}

export class ForeignLocks {
  constructor({ io, me, now = () => Date.now() } = {}) { this.io = io; this.me = me || {}; this.now = now; this.mine = new Map(); }
  holds(path) { return this.mine.has(path); }
  held() { return [...this.mine.keys()]; }
  unreachable(err) { return { ok: false, state: 'unreachable', why: String(err?.message || err || ''), who: '', computer: null, since: null, app: '', files: [] }; }
  async #read(path) { return { dwl: await this.io.read(dwlPathFor(path)), dwl2: await this.io.read(dwl2PathFor(path)) }; }

  async look(path) {
    try { return { ok: true, ...judgeForeign(await this.#read(path)) }; } catch (err) { return this.unreachable(err); }
  }

  async take(path, { force = false } = {}) {
    try {
      const had = judgeForeign(await this.#read(path));
      if (had.state === 'other' || had.state === 'unreadable') {
        if (!force) return { ok: false, ...had };
        this.mine.delete(path);
        return { ok: true, ...had, state: 'kept' };   // open anyway: their files stay as they are, and are not ours to remove
      }
      const now = this.now();
      const info = { user: this.me.who, fullName: this.me.fullName || this.me.who, computer: this.me.computer || '', when: now, app: this.me.app || 'CadCraft', version: this.me.version || '' };
      await this.io.write(dwlPathFor(path), encodeDwl(info));
      await this.io.write(dwl2PathFor(path), encodeDwl2(info));
      this.mine.set(path, { since: now });
      return { ok: true, ...had, state: 'mine', replaced: had.state };
    } catch (err) { return this.unreachable(err); }
  }

  /** Give the pair back, if it is still ours (a pair another program has taken since is left alone). */
  async release(path) {
    if (!this.mine.has(path)) return false;
    this.mine.delete(path);
    try {
      const had = judgeForeign(await this.#read(path));
      if (had.state !== 'ours') return false;
      if (typeof this.io.remove !== 'function') return false;
      await this.io.remove(dwlPathFor(path)); await this.io.remove(dwl2PathFor(path));
      return true;
    } catch { return false; }
  }
  async releaseAll() { for (const p of this.held()) await this.release(p); }

  /** The window is going away: remove without reading first (a read's answer may never come), only paths this window holds. → a promise. */
  releaseAllNow() {
    const out = [];
    for (const p of this.held()) {
      this.mine.delete(p);
      if (typeof this.io.remove !== 'function') continue;
      for (const f of [dwlPathFor(p), dwl2PathFor(p)]) { try { const r = this.io.remove(f); if (r && typeof r.catch === 'function') out.push(r.catch(() => {})); } catch { /* left behind: the next opener sees "ours" and takes over */ } }
    }
    return Promise.all(out);
  }

  async sweep(open) {
    const keep = new Set(open), gone = this.held().filter((p) => !keep.has(p));
    for (const p of gone) await this.release(p);
    return gone;
  }
}
