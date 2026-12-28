/* SPDX-License-Identifier: Apache-2.0 */
/**
 * objmenu-cad.js: the Object menu of CadCraft (0.14 MW.325), beside the marking menu (markmenu-cad.js).
 * Off by default (Settings › CadCraft › Object menu, or the OBJ button in the status bar). When on, a small mark shows beside the
 * pointer once it has rested on an object (or on a selected object) with no command running; moving onto the mark opens a small
 * menu with panels: the commands that fit the kind of object (objmenu-kinds.js), the general ones (Move, Copy, Rotate, Erase, Match
 * properties) and layer, color, linetype and lineweight set in place (the Properties panel's own fields, one undo step each).
 * Arcs, circles and pictures also have values set in place in their panel (radius and angles; radius and diameter; transparency);
 * tables, pictures and splines have their own commands. A mixed selection gets the general panel and the count of each kind. On a touch screen there is no resting pointer: a long press
 * on an object opens it (cadui-pointer.js asks host.objMenu.longPress). The right button keeps its meaning: nothing here listens to
 * contextmenu or to the right button. Keyboard: the command OBJMENU opens it (focus goes into it), Up / Down / Home / End move
 * between entries, Enter runs one, Esc closes it. A command entry is command text typed at the command line, so it is in the
 * typed-command recall and the history, and an editing command is one undo step. With the setting off no listener is bound.
 * Settings: objMenu 'on' | 'off', objPanels { kind: [command text, …] } (a missing kind = the default panel).
 */
import { commandRegistry, lookup } from './commands.js';
import { t } from './i18n.js';
import { typeName } from './doc.js';
import { isTable } from './tables-cad.js';
import { pictureFrame } from './pictures.js';
import { adjustOf } from './picture-adjust.js';
import { adjustPictures } from './pictures-cmd.js';
import { KINDS, DEFAULT_PANELS, KIND_FIELDS, cleanPanels, parseList, kindOf, panelFor, fitting, generalPanel, sharedKind, countsOf, markWanted, hasRested } from './objmenu-kinds.js';

export { cleanPanels };
export const REST_MS = 450, REST_PX = 4, MARK_OFFSET = 16, KEEP_PX = 56;
const known = (text) => !!lookup(String(text).trim().split(/\s+/)[0]);
/** The entries that read better as words than as the command text behind them (by the command text). */
const WORDS = {
  'SPLINEDIT F': () => t('objmenu.cmd.fit'), 'SPLINEDIT E': () => t('objmenu.cmd.ctrl'), 'SPLINEDIT P': () => t('objmenu.cmd.topoly'),
  'SPLINEDIT O X': (list) => (list[0]?.closed ? t('objmenu.cmd.open') : t('objmenu.cmd.close')),
  TABLEDIT: () => t('objmenu.cmd.cell'), 'TABLEDIT R I': () => t('objmenu.cmd.insrow'), 'TABLEDIT C I': () => t('objmenu.cmd.inscol'),
  'TABLEDIT M': () => t('objmenu.cmd.merge'), TABLEEXPORT: () => t('objmenu.cmd.export'),
  VPMODEL: () => t('objmenu.cmd.vpmodel'),   // MW.1762
  IMAGECLIP: () => t('objmenu.cmd.clip'), IMAGEADJUST: () => t('objmenu.cmd.adjust'), IMAGE: () => t('objmenu.cmd.files'),
};

export function mountObjMenuCad({ root, ui, engine, host, doc, view, settings, persist, status, submit, focusCommandLine, settingsDlg, setRadio }) {
  const D = root.ownerDocument, win = D.defaultView;
  const stage = ui.stage;
  let bound = false, mark = null, menu = null, rest = null, restTimer = 0, hit = null, lastP = null, leaveTimer = 0, byKey = false;

  const active = () => settings.objMenu === 'on';
  const dialogOpen = () => !!D.querySelector('dialog[open]');
  const ents = () => [...(host.selection || [])].map((id) => doc.get(id)).filter(Boolean);
  // a table and a picture are block references: told apart by what they carry (an OLE object's preview stays a block)
  const isPic = (e) => { if (e.type !== 'insert') return false; const fr = pictureFrame(doc.blocks.get(e.block)); return !!fr && !fr.ole; };
  const kindFor = (e) => (isTable(e) ? 'table' : isPic(e) ? 'picture' : kindOf(e.type));
  const typeKey = (e) => (isTable(e) ? 'table' : isPic(e) ? 'picture' : e.type);
  const nameOfType = (type) => (type === 'table' || type === 'picture' ? t('objmenu.kind.' + type) : typeName({ type }));
  const local = (e) => { const r = stage.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const worldAt = (p) => { const r = ui.over.getBoundingClientRect(), s = stage.getBoundingClientRect(); return view.toWorld(p.x + s.left - r.left, p.y + s.top - r.top); };
  const hitAt = (p) => { try { const h = view.pick(worldAt(p), undefined, true); return h == null ? null : (typeof h === 'object' ? h.id : h); } catch { return null; } };
  const wanted = (id) => markWanted({ on: active(), busy: engine.busy, waiting: !!engine.waiting, dialogOpen: dialogOpen(), in3d: !!host.ws3d?.active, hitId: id });

  // ---- the mark
  function hideMark() { if (mark) { mark.remove(); mark = null; } clearTimeout(leaveTimer); }
  function showMark(p, id) {
    hideMark();
    hit = id;
    const b = D.createElement('button');
    b.type = 'button'; b.className = 'btn-icon-cc oc-mark'; b.title = t('objmenu.mark.title'); b.setAttribute('aria-label', t('objmenu.mark'));
    b.setAttribute('aria-haspopup', 'menu'); b.dataset.objmark = '';
    b.innerHTML = '<i class="bi bi-three-dots" aria-hidden="true"></i>';
    const r = stage.getBoundingClientRect();
    b.style.left = Math.min(Math.max(2, p.x + MARK_OFFSET), r.width - 30) + 'px'; b.style.top = Math.min(Math.max(2, p.y + MARK_OFFSET), r.height - 30) + 'px';
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' || e.pointerType === 'pen') openFor(hit, false, local(e)); });
    b.addEventListener('click', (e) => { e.preventDefault(); openFor(hit, false, local(e)); });
    b.addEventListener('pointerdown', (e) => e.stopPropagation());
    stage.appendChild(b); mark = b;
    leaveTimer = setTimeout(hideMark, 6000);
  }

  // ---- what the pointer does
  function onMove(e) {
    if (e.target?.closest?.('.oc-mark, .oc-menu')) return;
    const p = local(e);
    if (mark) {
      const m = mark.getBoundingClientRect(), s = stage.getBoundingClientRect();
      if (Math.hypot(p.x - (m.left - s.left + 13), p.y - (m.top - s.top + 13)) > KEEP_PX) hideMark();
    }
    if (menu) return;
    if (e.pointerType === 'touch' || e.buttons) { clearTimeout(restTimer); return; }
    if (!rest || !hasRested(rest.p, p, REST_MS, 0, REST_PX)) rest = { p, at: performance.now() };
    lastP = p;
    clearTimeout(restTimer);
    restTimer = setTimeout(() => {
      if (!active() || menu || !rest) return;
      const id = hitAt(rest.p);
      if (wanted(id)) { if (!mark) showMark(rest.p, id); else hit = id; }
    }, REST_MS);
  }
  function onDown(e) { clearTimeout(restTimer); if (!e.target?.closest?.('.oc-mark, .oc-menu')) { hideMark(); if (menu && !menu.contains(e.target)) closeMenu(false); } }
  function onKey(e) {
    if ((e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) && !menu && !e.ctrlKey && !e.altKey && !e.metaKey && !dialogOpen()) {
      const tg = e.target;
      if (tg && tg !== ui.input && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.tagName === 'SELECT' || tg.isContentEditable)) return;
      if (host.selection && host.selection.size) { e.preventDefault(); e.stopImmediatePropagation(); openFor(null, true, lastP); }
      return;
    }
    if (e.key === 'Escape' && menu) { e.preventDefault(); e.stopImmediatePropagation(); closeMenu(true); }
  }

  // ---- the menu
  function closeMenu(refocus) {
    clearTimeout(leaveTimer);
    if (!menu) return;
    menu.remove(); menu = null; root.dataset.objmenu = '';
    if (refocus) focusCommandLine();
  }
  async function runText(text) {
    const [cmd, ...rest2] = text.trim().split(/\s+/);
    ui.input.value = cmd; submit();
    for (const r of rest2) { await new Promise((ok) => setTimeout(ok, 0)); if (!engine.waiting) break; ui.input.value = r; submit(); }
  }
  const btn = (label, onClick, extra = {}) => {
    const b = D.createElement('button'); b.type = 'button'; b.className = 'btn-line btn-xs-cc oc-item'; b.setAttribute('role', 'menuitem'); b.tabIndex = -1;
    b.textContent = label; if (extra.cmd) b.dataset.cmd = extra.cmd;
    b.addEventListener('click', onClick);
    return b;
  };
  const section = (label, ...kids) => {
    const s = D.createElement('div'); s.className = 'oc-sec'; s.setAttribute('role', 'group'); s.setAttribute('aria-label', label);
    const h = D.createElement('div'); h.className = 'oc-h'; h.textContent = label; s.append(h, ...kids); return s;
  };
  const cmdButtons = (list, sel = []) => {
    const w = D.createElement('div'); w.className = 'oc-btns';
    for (const c of list) {
      const text = c.toUpperCase(), words = Object.hasOwn(WORDS, text) ? WORDS[text](sel) : text;
      w.appendChild(btn(words, () => { closeMenu(false); runText(c); }, { cmd: c }));
    }
    return w;
  };
  /** The values of a kind set in place: an arc's radius and angles, a circle's radius and diameter, a picture's transparency. */
  function valueRows(kind, list) {
    if (!host.props?.fieldRows) return [];
    if (KIND_FIELDS[kind]) return host.props.fieldRows(list, KIND_FIELDS[kind], 'cc-om-', kind);
    if (kind !== 'picture') return [];
    const see = { key: 'transparency', kind: 'num', min: 0, max: 100, label: t('objmenu.pic.transparency'),
      get: (e) => adjustOf(pictureFrame(doc.blocks.get(e.block))?.pic).fade,
      // the picture's Fade, set the way the Adjust section and IMAGEADJUST set it: one undo step; locked layers stay
      apply: (v) => { if (adjustPictures(doc, list.map((e) => doc.get(e.id)).filter((e) => e && doc.editable(e)), { fade: v })) host.redraw?.(); } };
    return host.props.fieldRows(list, [see], 'cc-om-');
  }
  function fillValues(box, kind, list) {
    const keep = box.contains(D.activeElement) ? D.activeElement.id : null;
    const rows = valueRows(kind, list);
    const grid = D.createElement('div'); grid.className = 'cc-props cc-pgrid';
    grid.append(...rows);
    box.replaceChildren(...(rows.length ? [grid] : []));
    if (keep) box.querySelector('#' + CSS.escape(keep))?.focus();
  }
  function fillProps(box, list) {
    const keep = box.contains(D.activeElement) ? D.activeElement.id : null;
    const rows = host.props?.fieldRows ? host.props.fieldRows(list, ['layer', 'color', 'lt', 'lw'], 'cc-om-') : [];
    const grid = D.createElement('div'); grid.className = 'cc-props cc-pgrid';
    grid.append(...rows);
    box.replaceChildren(grid);
    if (keep) box.querySelector('#' + CSS.escape(keep))?.focus();
  }
  function build(list) {
    const kind = sharedKind(list, kindFor);
    const m = D.createElement('div'); m.className = 'oc-menu cc-qp'; m.setAttribute('role', 'menu'); m.dataset.objmenu = kind || 'mixed';
    const counts = countsOf(list, typeKey).map((c) => t('objmenu.count', { n: c.n, type: nameOfType(c.type) })).join(', ');
    const title = kind && list.length === 1 ? (kind === 'table' || kind === 'picture' ? nameOfType(kind) : typeName(list[0])) : counts;
    m.setAttribute('aria-label', t('objmenu.aria', { what: title }));
    const close = D.createElement('button'); close.type = 'button'; close.className = 'btn-icon-cc'; close.title = t('objmenu.close'); close.setAttribute('aria-label', t('objmenu.close'));
    close.innerHTML = '<i class="bi bi-x-lg" aria-hidden="true"></i>'; close.addEventListener('click', () => closeMenu(true));
    const name = D.createElement('span'); name.className = 'cc-qp-name'; name.textContent = title;
    const head = D.createElement('div'); head.className = 'cc-qp-head'; head.append(name, close);
    m.appendChild(head);
    let vbox = null;
    if (kind) {
      const kc = fitting(kind, panelFor(kind, settings.objPanels, known), list);
      vbox = D.createElement('div'); vbox.className = 'oc-props oc-values';
      fillValues(vbox, kind, list);
      const kids = [];
      if (vbox.firstChild) kids.push(vbox); else vbox = null;
      if (kc.length) kids.push(cmdButtons(kc, list));
      if (kids.length) m.appendChild(section(t('objmenu.kind.' + kind), ...kids));
    } else {
      const note = D.createElement('div'); note.className = 'oc-counts oc-btns';
      for (const c of countsOf(list, typeKey)) {
        const cb = btn(t('objmenu.count', { n: c.n, type: nameOfType(c.type) }), () => {   // a click narrows the selection to that kind
          const keep = ents().filter((e) => typeKey(e) === c.type).map((e) => e.id);
          host.setSelection(new Set(keep)); closeMenu(true);
        }, { cmd: '' });
        cb.dataset.narrow = c.type; note.appendChild(cb);
      }
      m.appendChild(section(t('objmenu.panel.counts'), note));
    }
    const gc = generalPanel(known);
    if (gc.length) m.appendChild(section(t('objmenu.panel.general'), cmdButtons(gc)));
    const pbox = D.createElement('div'); pbox.className = 'oc-props';
    m.appendChild(section(t('objmenu.panel.props'), pbox));
    fillProps(pbox, list);
    m._pbox = pbox;
    m.addEventListener('change', () => setTimeout(() => { const l = ents(); if (menu === m && l.length) { if (vbox) fillValues(vbox, kind, l); fillProps(pbox, l); } }, 0));
    m.addEventListener('keydown', (e) => {
      const items = [...m.querySelectorAll('.oc-item')];
      const i = items.indexOf(D.activeElement);
      if (i < 0 || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      const n = e.key === 'ArrowDown' ? (i + 1) % items.length : e.key === 'ArrowUp' ? (i - 1 + items.length) % items.length : e.key === 'Home' ? 0 : items.length - 1;
      items[n].focus();
    });
    m.addEventListener('pointerleave', () => { if (byKey || m.contains(D.activeElement)) return; clearTimeout(leaveTimer); leaveTimer = setTimeout(() => { if (menu === m && !m.contains(D.activeElement)) closeMenu(false); }, 900); });
    m.addEventListener('pointerenter', () => clearTimeout(leaveTimer));
    return m;
  }
  /** Open for an object under the pointer (it becomes the selection when it was not in it) or for the selection (id null). */
  function openFor(id, keyboard, p) {
    if (!active()) return null;
    if (host.ws3d?.active) { status(t('objmenu.no3d')); return null; }
    if (engine.busy || engine.waiting) { status(t('objmenu.busy')); return null; }
    if (id != null && !host.selection.has(id) && doc.get(id)) host.setSelection(new Set([id]));
    const list = ents();
    if (!list.length) { status(t('objmenu.none')); return null; }
    hideMark(); closeMenu(false);
    byKey = !!keyboard;
    menu = build(list);
    stage.appendChild(menu);
    root.dataset.objmenu = menu.dataset.objmenu;
    const r = stage.getBoundingClientRect();
    const base = p || lastP || { x: r.width / 2, y: r.height / 2 };
    const w = menu.offsetWidth, h = menu.offsetHeight;
    let x = base.x + 6, y = base.y + 6;
    if (x + w > r.width - 8) x = Math.max(8, base.x - 6 - w);
    if (y + h > r.height - 8) y = Math.max(8, r.height - 8 - h);
    menu.style.left = x + 'px'; menu.style.top = y + 'px';
    if (keyboard) menu.querySelector('.oc-item')?.focus();
    return menu;
  }

  // ---- on / off
  function bind() {
    if (bound) return; bound = true;
    ui.over.addEventListener('pointermove', onMove, true);
    ui.over.addEventListener('pointerdown', onDown, true);
    ui.over.addEventListener('pointerleave', () => clearTimeout(restTimer), true);
    win.addEventListener('keydown', onKey, true);
  }
  function unbind() {
    if (!bound) return; bound = false;
    clearTimeout(restTimer); hideMark(); closeMenu(false);
    ui.over.removeEventListener('pointermove', onMove, true);
    ui.over.removeEventListener('pointerdown', onDown, true);
    win.removeEventListener('keydown', onKey, true);
  }
  const toggleBtn = root.querySelector('[data-objmenu-toggle]');
  function sync() { if (active()) bind(); else unbind(); toggleBtn?.setAttribute('aria-pressed', String(active())); }
  toggleBtn?.addEventListener('click', () => {
    const on = settings.objMenu !== 'on';
    if (setRadio) setRadio('ccObjMenu', on ? 'on' : 'off'); else { settings.objMenu = on ? 'on' : 'off'; persist(); }
    sync(); status(on ? t('objmenu.status_on') : t('objmenu.status_off'));
  });

  // ---- Settings › CadCraft › Object menu
  const box = settingsDlg?.querySelector('[data-objmenu-settings]');
  let built = false;
  function syncEditor() {
    if (!box) return;
    const sel = box.querySelector('select[name="ccObjKind"]'), inp = box.querySelector('input[name="ccObjList"]');
    if (!sel || !inp) return;
    if (!built) { built = true; for (const k of KINDS) { const o = D.createElement('option'); o.value = k; o.textContent = t('objmenu.kind.' + k); sel.appendChild(o); } }
    const k = sel.value || KINDS[0], mine = settings.objPanels[k];
    inp.value = (Array.isArray(mine) ? mine : DEFAULT_PANELS[k] || []).join(', ');
  }
  if (settingsDlg) {
    settingsDlg.addEventListener('change', (e) => {
      const tg = e.target;
      if (tg.name === 'ccObjKind') syncEditor();
      else if (tg.name === 'ccObjList') {
        const k = box.querySelector('select[name="ccObjKind"]').value, list = parseList(tg.value);
        const same = list.join('|') === (DEFAULT_PANELS[k] || []).join('|');
        const next = { ...settings.objPanels }; if (same) delete next[k]; else next[k] = list;
        settings.objPanels = next; persist(); syncEditor();
      } else if (tg.name === 'ccObjMenu') { sync(); status(settings.objMenu === 'on' ? t('objmenu.status_on') : t('objmenu.status_off')); }
    });
    settingsDlg.addEventListener('click', (e) => { if (e.target.closest?.('[data-om-reset]')) { settings.objPanels = {}; persist(); syncEditor(); status(t('objmenu.reset_done')); } });
    settingsDlg.addEventListener('cc-settings-reset', () => { settings.objPanels = {}; persist(); syncEditor(); sync(); });
    new MutationObserver(() => { if (settingsDlg.open) { syncEditor(); sync(); } }).observe(settingsDlg, { attributes: true, attributeFilter: ['open'] });
  }
  sync();

  const api = {
    sync, active, openFor, isOpen: () => !!menu, markShown: () => !!mark, close: () => closeMenu(false),
    /** The command texts a kind's panel shows now. */
    panel: (kind) => panelFor(kind, settings.objPanels, known),
    /** The kind the page sorts an object into. */
    kindOf: (e) => kindFor(e),
    /** A long press on a touch screen: opens the menu for the object under the finger. Returns true when it did. */
    longPress(down) {
      if (!active() || !down) return false;
      const r = stage.getBoundingClientRect(), p = { x: down.x, y: down.y };
      const id = hitAt(p);
      if (!wanted(id)) return false;
      return !!openFor(id, false, { x: Math.min(p.x, r.width), y: p.y });
    },
    open() { return openFor(null, true, lastP); },
  };
  host.objMenu = api;
  return api;
}

commandRegistry.add('OBJMENU', [], (c) => {
  const om = c.host.objMenu;
  if (!om || !om.active()) { c.print(t('objmenu.off')); return; }
  c.engine.done.then(() => setTimeout(() => om.open(), 0));
}, { help: () => t('objmenu.cmd.help'), noRepeat: true, keepSelection: true });
