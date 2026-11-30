/* SPDX-License-Identifier: Apache-2.0 */
/**
 * foreign-lock-ui.js — the page side of the lock files other DWG programs use (0.12 ORS2.10, lane pack; the formats and rules are foreign-lock.js).
 * It runs beside our own `.cclock` (drawing-lock-ui.js calls these hooks at the same four moments, each a one-line `// ORS2.10` edit there):
 *   await beforeOpen(hf) → 'open' | 'readonly' | 'cancel'    another program's .dwl / .dwl2 beside the file: say who has it, ask
 *   opened(hf)                                              the drawing is open (not read-only): write ours
 *   await saveBlocked(target) → a line to print, or null    another program's lock on the file about to be written: ask first
 *   saved(target)                                           written (Save as to a new file): the pair follows
 *   sweep(paths) · releaseNow()                             give back what is not open any more · the window is going away
 * Same limits as the .cclock: Studio only (a browser has no folder to write in), and only where the shell lets the page write beside the file. The shell
 * must allow the names `Plan.dwl` and `Plan.dwl2` next to a file the person opened, as it allows `Plan.dwg.cclock` (docs/0.12-sessions/cmp-pack.md says
 * the exact change); until then the writes are refused, the app says nothing more than the .cclock already does, and the drawing opens as usual.
 * Setting: Settings › Files › "Lock files other programs read" (radio group ccForeignLocks, on by default; localStorage cadcraft.foreignLocks).
 */
import { ForeignLocks, foreignLockable } from './foreign-lock.js';

const KEY = 'cadcraft.foreignLocks';

export function installForeignLocks({ io, me, t, print, ask, win = window }) {
  const locks = io ? new ForeignLocks({ io, me, now: () => Date.now() }) : null;
  const on = () => { try { return win.localStorage.getItem(KEY) !== 'off'; } catch { return true; } };
  const dlg = typeof document !== 'undefined' ? document.querySelector('[data-app-settings]') : null;
  if (dlg) {
    const paint = () => dlg.querySelectorAll('input[name="ccForeignLocks"]').forEach((r) => { r.checked = r.value === (on() ? 'on' : 'off'); });
    paint();
    dlg.addEventListener('change', (e) => { if (e.target.name === 'ccForeignLocks') { try { win.localStorage.setItem(KEY, e.target.value === 'off' ? 'off' : 'on'); } catch { /* this visit only */ } } });
    dlg.addEventListener('cc-settings-reset', () => { try { win.localStorage.removeItem(KEY); } catch { /* ignore */ } paint(); });
  }
  const when = (ms) => { if (!Number.isFinite(ms)) return ''; try { return new Date(ms).toLocaleString(); } catch { return new Date(ms).toISOString(); } };
  const whoLine = (r) => (r.who || t('dlock.who.unknown')) + (r.computer ? ' (' + r.computer + ')' : '') + (r.app && !/^cadcraft$/i.test(r.app) ? ', ' + r.app : '');
  const active = (name) => !!locks && on() && foreignLockable(name);

  return {
    available: !!locks, locks, enabled: on,
    async beforeOpen(hf) {
      if (!active(hf?.name) || !hf.path) return 'open';
      const r = await locks.look(hf.path);
      if (r.state !== 'other' && r.state !== 'unreadable') return 'open';
      const key = await ask({
        title: t('flock.ask.title', { file: hf.name }),
        text: r.state === 'other' ? t('flock.ask.other', { file: hf.name, who: whoLine(r), since: r.since ? t('flock.since', { when: when(r.since) }) : '' }) : t('flock.ask.unreadable', { file: hf.name }),
        buttons: [['cancel', t('dlock.btn.cancel'), 'btn-line'], ['anyway', t('dlock.btn.anyway'), 'btn-line'], ['readonly', t('dlock.btn.readonly'), 'btn-plot']],
      });
      if (key === 'readonly') return 'readonly';
      if (key === 'anyway') { hf.__foreignForce = true; return 'open'; }
      return 'cancel';
    },
    opened(hf) {
      if (!active(hf?.name) || !hf.path) return null;
      const force = !!hf.__foreignForce; delete hf.__foreignForce;
      return locks.take(hf.path, { force }).then((r) => { if (r.state === 'kept') print(t('flock.kept', { file: hf.name, who: whoLine(r) })); return r; });
    },
    async saveBlocked(target) {
      if (!active(target?.name) || !target.path) return null;
      const r = await locks.look(target.path);
      if (r.state !== 'other') return null;
      const key = await ask({
        title: t('flock.save.title', { file: target.name }),
        text: t('flock.save.other', { file: target.name, who: whoLine(r), since: r.since ? t('flock.since', { when: when(r.since) }) : '' }),
        buttons: [['cancel', t('dlock.btn.cancel'), 'btn-line'], ['save', t('dlock.btn.save'), 'btn-plot']],
      });
      return key === 'save' ? null : t('dlock.save.not', { file: target.name });
    },
    saved(target) {
      if (!active(target?.name) || !target.path) return null;
      return locks.take(target.path, { force: true }).then((r) => r);
    },
    sweep: (paths) => (locks ? locks.sweep(paths) : Promise.resolve([])),
    releaseNow: () => (locks ? locks.releaseAllNow() : Promise.resolve([])),
    look: (path) => (locks ? locks.look(path) : Promise.resolve({ ok: false, state: 'absent' })),
  };
}
