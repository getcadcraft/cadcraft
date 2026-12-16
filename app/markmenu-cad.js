/* SPDX-License-Identifier: Apache-2.0 */
/**
 * markmenu-cad.js: CadCraft's side of the marking menu (0.13 MW.22; the ring itself is marking-menu.js, shared by sync).
 * Off by default (Settings › CadCraft › Marking menu). The ring opens by a key (Alt+M) and by the command MARKMENU only: what the
 * right button does on the drawing (a click is Enter, a drag pans, a click on a rectangle may offer Make viewport) is not touched.
 * A ring entry is command text as typed at the command line ("MOVE", "ZOOM E"): it goes through the command line itself, so it is
 * in the typed-command recall and the history, and an editing command is one undo step. While a command is waiting for an answer
 * the entries are greyed and do not run. With the setting off nothing here listens to the keyboard: no listener until it is on.
 * Settings: markMenu 'on' | 'off', markRings { none: [8], sel: [8] } (a string = a command, '' = the default, null = empty slot).
 */
import { openRing, resolveRing, RING_SLOTS } from './marking-menu.js';
import { commandRegistry, commandList, lookup } from './commands.js';
import { t } from './i18n.js';

export const CONTEXTS = ['none', 'sel'];
export const MARK_KEY = 'Alt+M';
// up first, then clockwise
export const DEFAULT_RINGS = {
  none: ['LINE', 'PLINE', 'CIRCLE', 'ARC', 'DIMLINEAR', 'HATCH', 'MTEXT', 'ZOOM E'],
  sel: ['MOVE', 'COPY', 'ROTATE', 'MIRROR', 'SCALE', 'OFFSET', 'TRIM', 'ERASE'],
};

/** Clean what was stored: only the two contexts, eight entries each, strings, '' or null. */
export function cleanRings(v) {
  const out = {};
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
  for (const c of CONTEXTS) {
    if (!Array.isArray(v[c])) continue;
    const a = [];
    for (let i = 0; i < RING_SLOTS; i++) { const u = v[c][i]; a.push(u === null ? null : typeof u === 'string' && u.length <= 60 ? u : ''); }
    out[c] = a;
  }
  return out;
}

const known = (text) => !!lookup(String(text).trim().split(/\s+/)[0]);

export function mountMarkMenuCad({ root, ui, engine, host, settings, persist, status, submit, focusCommandLine, settingsDlg }) {
  const doc = root.ownerDocument, win = doc.defaultView;
  let ring = null, last = null, bound = false;

  const context = () => (host.selection && host.selection.size ? 'sel' : 'none');
  const slotsFor = (ctx) => {
    const cant = !!engine.waiting;   // a command is asking something: another one cannot start now
    return resolveRing(ctx, settings.markRings, DEFAULT_RINGS, known, RING_SLOTS).map((id) => (id ? { id, label: id.toUpperCase(), icon: '', disabled: cant } : null));
  };
  /** Run command text like typed text: the command name, then each further word as the answer to the next prompt. */
  async function runText(text) {
    const [cmd, ...rest] = text.trim().split(/\s+/);
    ui.input.value = cmd; submit();
    for (const r of rest) { await new Promise((ok) => setTimeout(ok, 0)); if (!engine.waiting) break; ui.input.value = r; submit(); }
  }
  function show(x, y, keyboard) {
    if (ring?.isOpen()) ring.close(false);
    if (host.ws3d?.active) { status(t('markmenu.no3d')); return null; }
    const ctx = context();
    ring = openRing(x, y, slotsFor(ctx), {
      doc, keyboard, label: t('markmenu.aria.' + ctx),
      onRun: (s) => { if (s.disabled) return; runText(s.id); },
      onClose: () => { root.dataset.markmenu = ''; focusCommandLine(); },
    });
    root.dataset.markmenu = ctx;
    return ring;
  }
  const at = () => {
    if (last) return last;
    const r = ui.stage.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };
  const active = () => settings.markMenu === 'on';
  function onMove(e) { last = { x: e.clientX, y: e.clientY }; }
  function onKey(e) {
    if (e.code !== 'KeyM' || !e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || ring?.isOpen()) return;
    const tg = e.target;
    if (tg && tg !== ui.input && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.tagName === 'SELECT' || tg.isContentEditable)) return;
    if (doc.querySelector('dialog[open]') || !active()) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const p = at();
    show(p.x, p.y, true);
  }
  function bind() { if (bound) return; bound = true; ui.over.addEventListener('pointermove', onMove, true); win.addEventListener('keydown', onKey, true); }
  function unbind() { if (!bound) return; bound = false; ring?.close(false); ui.over.removeEventListener('pointermove', onMove, true); win.removeEventListener('keydown', onKey, true); }
  /** Called whenever the setting changes: listen only while it is on. */
  function sync() { if (active()) bind(); else unbind(); }

  // ---- Settings › CadCraft › Marking menu: the ring editor (two contexts, eight direction slots, Reset)
  const box = settingsDlg?.querySelector('[data-markmenu-settings]');
  let built = false;
  function syncEditor() {
    if (!box) return;
    const sel = box.querySelector('select[name="ccMarkCtx"]'), grid = box.querySelector('[data-mm-grid]');
    if (!sel || !grid) return;
    if (!built) {
      built = true;
      const opts = doc.createDocumentFragment();
      const add = (v, label, to = opts) => { const o = doc.createElement('option'); o.value = v; o.textContent = label; to.appendChild(o); };
      add('', t('markmenu.slot.empty')); add('*', t('markmenu.slot.default'));
      const og = doc.createElement('optgroup'); og.label = t('markmenu.slot.commands');
      const names = commandList().map((c) => c.name);
      names.splice(names.indexOf('ZOOM') + 1, 0, 'ZOOM E');
      for (const n of names) if (n !== 'MARKMENU') add(n, n, og);
      opts.appendChild(og);
      for (let i = 0; i < RING_SLOTS; i++) {
        const s = doc.createElement('select'); s.name = 'ccMarkSlot'; s.dataset.slot = String(i); s.className = 'cc-mm-slot field-cc';
        s.setAttribute('aria-label', t('markmenu.dir.' + i)); s.appendChild(opts.cloneNode(true)); grid.appendChild(s);
      }
      const pos = [[1, 2], [1, 3], [2, 3], [3, 3], [3, 2], [3, 1], [2, 1], [1, 1]];   // the compass: slots round the middle cell
      grid.querySelectorAll('select').forEach((s, i) => { s.style.gridColumn = pos[i][1]; s.style.gridRow = pos[i][0]; });
    }
    const ctx = sel.value || 'none', mine = settings.markRings[ctx];
    grid.querySelectorAll('select').forEach((s, i) => {
      const u = Array.isArray(mine) ? mine[i] : undefined;
      const want = u === null ? '' : (typeof u === 'string' && u !== '' && known(u)) ? u : (DEFAULT_RINGS[ctx][i] || '');
      s.value = want;
      if (s.value !== want) s.value = '';
    });
  }
  function setSlot(ctx, i, v) {
    const cur = Array.isArray(settings.markRings[ctx]) ? settings.markRings[ctx].slice() : Array(RING_SLOTS).fill('');
    cur[i] = v === '*' ? '' : v === '' ? null : v;
    settings.markRings = { ...settings.markRings, [ctx]: cur };
    persist();
  }
  if (settingsDlg) {
    settingsDlg.addEventListener('change', (e) => {
      const tg = e.target;
      if (tg.name === 'ccMarkCtx') syncEditor();
      else if (tg.name === 'ccMarkSlot') setSlot(box.querySelector('select[name="ccMarkCtx"]').value, Number(tg.dataset.slot), tg.value);
      else if (tg.name === 'ccMarkMenu') { sync(); status(settings.markMenu === 'on' ? t('markmenu.status_on', { key: MARK_KEY }) : t('markmenu.status_off')); }
    });
    settingsDlg.addEventListener('click', (e) => {
      if (e.target.closest?.('[data-mm-reset]')) { settings.markRings = {}; persist(); syncEditor(); status(t('markmenu.reset_done')); }
    });
    settingsDlg.addEventListener('cc-settings-reset', () => { settings.markRings = {}; persist(); syncEditor(); sync(); });
    // owner 2026-12-13: the dialog is shown first; the editor's lists are filled once it is on screen
    new MutationObserver(() => { if (!settingsDlg.open) return; const fill = () => { if (settingsDlg.open) syncEditor(); }; if (settingsDlg.ccWhenOpen) settingsDlg.ccWhenOpen(fill); else requestAnimationFrame(() => setTimeout(fill, 0)); }).observe(settingsDlg, { attributes: true, attributeFilter: ['open'] });
  }
  sync();

  const api = { sync, show, context, slotsFor, runText, isOpen: () => !!ring?.isOpen(), open: () => { const p = at(); return show(p.x, p.y, true); }, active };
  host.markMenu = api;
  return api;
}

commandRegistry.add('MARKMENU', [], (c) => {
  const mm = c.host.markMenu;
  if (!mm || !mm.active()) { c.print(t('markmenu.cmd.off', { key: MARK_KEY })); return; }
  // open it once this command has ended: the command line takes the focus back as a command finishes, and the ring must keep it
  c.engine.done.then(() => setTimeout(() => mm.open(), 0));
}, { help: () => t('markmenu.cmd.help', { key: MARK_KEY }), noRepeat: true, keepSelection: true });   // Enter and the right button never repeat it: they stay what they were
