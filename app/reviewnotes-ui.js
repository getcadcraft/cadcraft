/* SPDX-License-Identifier: Apache-2.0 */
/**
 * reviewnotes-ui.js — the screen side of review notes (MW.1338): the numbered marks over the drawing, a note's card and the
 * Review notes panel (REVNOTES). The marks are page elements over the canvas, never objects of the drawing: a window does not select
 * them, Zoom extents, counts, PURGE and the 3D view do not see them. Text from a file is only ever set as text. Words: rnote.*.
 * Test hooks: [data-rnote-mark="id"] · [data-rnote-card] with [data-rnote-reply] [data-rnote-send] [data-rnote-state] [data-rnote-delete]
 * [data-rnote-close] · [data-rnote-panel] with [data-rnote-filter="open|done|mine|layout"] [data-rnote-search] [data-rnote-hide]
 * [data-rnote-row="id"] [data-rnote-csv] [data-rnote-name].
 */
import { locale } from './i18n.js';
import { notesOf, addReply, setState, removeNote, tokenOf, objectErased, toCsv, numberOf, cleanName, MAX_TEXT } from './reviewnotes.js';
import { spaceName } from './reviewnotes-cmd.js';

export function installReviewNotes({ el, t, doc, host, view, canvas, stage, ask, download, settings, persist, engine, focusCommandLine }) {
  const layer = el('div', { className: 'cc-rnote-layer' });
  canvas.parentElement.append(layer);
  let card = null, cardId = null, panel = null, key = '', raf = 0;
  const filters = { open: false, done: false, mine: false, layout: false };
  let query = '';

  const stored = () => cleanName(settings.reviewName);
  /** The person's name: the one set here, else the one the app has (Studio's account or the name set for drawing locks); '' = not known. */
  function name() {
    if (stored()) return stored();
    const n = cleanName(host.drawingLock?.name?.() || '');
    return n && n !== t('dlock.who.unknown') ? n : '';
  }
  function setName(n) { settings.reviewName = cleanName(n); persist(); }
  const hideDone = () => !!settings.reviewHideDone;
  const when = (ms) => (ms ? new Date(ms).toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' }) : '');
  const stateWord = (s) => t(s === 'done' ? 'rnote.done' : 'rnote.open');
  const spaceWord = (s) => (s === 'model' ? t('rnote.model') : s);
  const here = () => spaceName(doc) ?? 'model';
  const tokens = (space) => {
    const map = space === 'model' ? doc.model : doc.layouts.find((l) => l.name === space)?.entities, set = new Set();
    for (const e of map?.values() || []) { const k = tokenOf(e); if (k) set.add(k); }
    return set;
  };
  const change = (label, list) => doc.change(label, () => doc.setMeta({ reviewNotes: list }));

  // ---- the marks ----
  function place() {
    const list = notesOf(doc), space = here();
    const off = !list.length || host.ws3d?.active || view.entered;
    if (layer.hidden !== !!off) layer.hidden = !!off;   // written only when it changes: cadcraft.js and the shell watch [hidden] and measure the toolbar after each write
    if (off) { if (card && (!list.length || host.ws3d?.active)) closeCard(); return; }
    Object.assign(layer.style, { left: canvas.offsetLeft + 'px', top: canvas.offsetTop + 'px', width: canvas.clientWidth + 'px', height: canvas.clientHeight + 'px' });
    const taken = [], marks = [];
    list.forEach((n, i) => {
      if (n.space !== space || (hideDone() && n.state === 'done' && n.id !== cardId)) return;
      const p = view.toScreen(n.at[0], n.at[1]);
      let x = p.x;
      while (taken.some((q) => Math.abs(q.x - x) < 20 && Math.abs(q.y - p.y) < 20)) x += 24;   // notes at one place fan out
      taken.push({ x, y: p.y });
      const b = el('button', { type: 'button', className: 'cc-rnote-mark' + (n.state === 'done' ? ' is-done' : ''), 'data-rnote-mark': n.id, 'data-state': n.state,
        'aria-label': t('rnote.mark', { n: i + 1, state: stateWord(n.state), text: n.text.slice(0, 80) }), onclick: () => openCard(n.id) }, String(i + 1));
      b.style.left = x + 'px'; b.style.top = p.y + 'px';
      marks.push(b);
    });
    layer.replaceChildren(...marks);
    placeCard();
  }
  function tick() {
    raf = requestAnimationFrame(tick);
    const list = notesOf(doc);
    // while a command waits for a point or an object the marks let the click through
    layer.classList.toggle('is-passing', !!engine.busy);
    const k = [list.length, doc.version, doc.space === doc.model, doc.layout?.name, view.cx, view.cy, view.zoom, view.rot, view.w, view.h, hideDone(), cardId, !!host.ws3d?.active, !!view.entered, canvas.offsetTop].join('|');
    if (k === key && list === tick.list) return;
    const changed = list !== tick.list || String(doc.version) !== tick.v;
    key = k; tick.list = list; tick.v = String(doc.version);
    place();
    if (changed) { renderCard(); renderPanel(); }
  }
  raf = requestAnimationFrame(tick);

  // ---- the card ----
  function closeCard() { card?.remove(); card = null; cardId = null; }
  function openCard(id) {
    if (!notesOf(doc).some((n) => n.id === id)) return;
    if (!card) {
      card = el('div', { className: 'cc-rnote-card', role: 'dialog', 'data-rnote-card': '' });
      card.addEventListener('keydown', (ev) => { ev.stopPropagation(); if (ev.key === 'Escape') { closeCard(); focusCommandLine(); } });
      stage.append(card);
    }
    if (cardId !== id) card.replaceChildren();
    cardId = id;
    renderCard();
    place();
    card?.querySelector('[data-rnote-reply]')?.focus();
  }
  function placeCard() {
    if (!card) return;
    const mark = layer.querySelector(`[data-rnote-mark="${CSS.escape(cardId)}"]`), box = stage.getBoundingClientRect(), m = mark?.getBoundingClientRect();
    const w = card.offsetWidth, h = card.offsetHeight;
    let x = m ? m.right - box.left + 8 : 16, y = m ? m.top - box.top : 16;
    if (x + w > box.width - 8) x = Math.max(8, (m ? m.left - box.left : box.width) - w - 8);
    y = Math.max(8, Math.min(y, box.height - h - 8));
    card.style.left = x + 'px'; card.style.top = y + 'px';
  }
  const btn = (label, onclick, data, cls = 'btn-line') => el('button', { type: 'button', className: cls + ' btn-sm-cc', onclick, ...data }, label);
  function renderCard() {
    if (!card) return;
    const list = notesOf(doc), n = list.find((x) => x.id === cardId);
    if (!n) { closeCard(); return; }
    const draft = card.querySelector('[data-rnote-reply]')?.value || '';
    const who = card.querySelector('[data-rnote-name]')?.value || '';
    const said = (p) => el('div', { className: 'cc-rnote-said' }, el('div', { className: 'cc-rnote-by' }, (p.by || t('rnote.nobody')) + ' · ' + when(p.when)), el('div', { className: 'cc-rnote-text' }, p.text));
    const reply = el('textarea', { className: 'cc-input', rows: 2, maxLength: MAX_TEXT, 'data-rnote-reply': '', 'aria-label': t('rnote.reply'), placeholder: t('rnote.reply') });
    reply.value = draft;
    const nameBox = name() ? null : el('input', { type: 'text', className: 'cc-input', maxLength: 120, 'data-rnote-name': '', 'aria-label': t('rnote.yourname'), placeholder: t('rnote.yourname'), value: who });
    const send = () => {
      const text = reply.value.trim();
      if (!text) return;
      if (nameBox) { if (!nameBox.value.trim()) { nameBox.focus(); return; } setName(nameBox.value); }
      const r = addReply(notesOf(doc), n.id, { text, by: name() });
      if (!r.reply) return;
      reply.value = '';
      change('REVNOTE_REPLY', r.list);
      renderCard(); card?.querySelector('[data-rnote-reply]')?.focus();
    };
    reply.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); send(); } });
    const remove = async () => {
      const own = n.by && n.by === name();
      if (!own && (await ask({ title: t('rnote.delete'), text: t('rnote.delete.ask', { who: n.by || t('rnote.nobody') }), buttons: [['cancel', t('opt.cancel'), 'btn-line'], ['ok', t('rnote.delete'), 'btn-plot btn-danger']] })) !== 'ok') return;
      closeCard();
      change('REVNOTE_DELETE', removeNote(notesOf(doc), n.id));
    };
    const erased = objectErased(n, tokens(n.space));
    card.setAttribute('aria-label', t('rnote.card', { n: numberOf(list, n.id) }));
    card.replaceChildren(...[
      el('div', { className: 'cc-rnote-head' }, el('strong', {}, t('rnote.card', { n: numberOf(list, n.id) })), el('span', { 'data-rnote-is': n.state }, stateWord(n.state)),
        el('button', { type: 'button', className: 'cc-x', 'aria-label': t('rnote.close'), 'data-rnote-close': '', onclick: () => { closeCard(); place(); focusCommandLine(); } }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))),
      erased ? el('p', { className: 'cc-note', 'data-rnote-erased': '' }, t('rnote.erased')) : null,
      el('div', { className: 'cc-rnote-thread' }, said(n), ...n.replies.map(said)),
      nameBox, reply,
      el('div', { className: 'cc-rnote-acts' }, btn(t('rnote.send'), send, { 'data-rnote-send': '' }, 'btn-plot'),
        btn(t(n.state === 'done' ? 'rnote.reopen' : 'rnote.markdone'), () => { change('REVNOTE_STATE', setState(notesOf(doc), n.id, n.state === 'done' ? 'open' : 'done')); renderCard(); }, { 'data-rnote-state': '' }),
        btn(t('rnote.delete'), remove, { 'data-rnote-delete': '' })),
    ].filter(Boolean));
  }

  // ---- the panel ----
  const shownRows = () => {
    const q = query.trim().toLowerCase(), me = name(), space = here();
    return notesOf(doc).map((note, i) => ({ note, n: i + 1 })).filter(({ note }) => {
      if (filters.open && !filters.done && note.state !== 'open') return false;
      if (filters.done && !filters.open && note.state !== 'done') return false;
      if (filters.mine && !(me && note.by === me)) return false;
      if (filters.layout && note.space !== space) return false;
      return !q || [note.text, ...note.replies.map((r) => r.text)].some((s) => s.toLowerCase().includes(q));
    });
  };
  function goTo(note) {
    if (host.ws3d?.active) host.ws3d.hide?.();
    if (note.space !== here()) {
      const l = note.space === 'model' ? null : doc.layouts.find((x) => x.name === note.space);
      if (note.space !== 'model' && !l) return;
      host.showSpace?.(l);
    }
    view.cx = note.at[0]; view.cy = note.at[1];
    view.invalidate(true);
    openCard(note.id);
  }
  function saveList() {
    const head = ['number', 'state', 'name', 'time', 'text', 'replies', 'x', 'y', 'layout'].map((k) => t('rnote.csv.' + k));
    const rows = notesOf(doc).map((note, i) => ({ note: { ...note, space: spaceWord(note.space) }, n: i + 1 }));
    const stem = String(doc.meta.name || 'Drawing1').replace(/\.(dwg|dxf)$/i, '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').slice(0, 100);
    download(stem + ' - ' + t('rnote.csv.file') + '.csv', '\ufeff' + toCsv(head, rows, { when, state: stateWord }), 'text/csv');
  }
  function renderPanel() {
    if (!panel) return;
    const list = panel.querySelector('[data-rnote-list]'), rows = shownRows();
    list.replaceChildren(...rows.map(({ note, n }) => el('li', {}, el('button', { type: 'button', className: 'cc-rnote-row', 'data-rnote-row': note.id, 'data-state': note.state, onclick: () => goTo(note) },
      el('span', { className: 'cc-rnote-first' }, el('b', {}, n + '. '), note.text.split('\n')[0]),
      el('span', { className: 'cc-rnote-by' }, [note.by || t('rnote.nobody'), when(note.when), t('rnote.replies', { n: note.replies.length }), stateWord(note.state)].join(' · '))))));
    panel.querySelector('[data-rnote-none]').hidden = rows.length > 0;
    panel.querySelector('[data-rnote-none]').textContent = notesOf(doc).length ? t('rnote.nomatch') : t('rnote.none');
    panel.querySelector('[data-rnote-csv]').disabled = !notesOf(doc).length;
  }
  function openPanel() {
    if (!panel) {
      const check = (label, on, set, data) => {
        const box = el('input', { type: 'checkbox', ...data });
        box.checked = on;
        box.addEventListener('change', () => { set(box.checked); renderPanel(); });
        return el('label', { className: 'cc-rnote-check' }, box, ' ', label);
      };
      const search = el('input', { type: 'search', className: 'cc-input', 'data-rnote-search': '', 'aria-label': t('rnote.search'), placeholder: t('rnote.search') });
      search.addEventListener('input', () => { query = search.value; renderPanel(); });
      panel = el('section', { className: 'cc-rnote-panel', 'data-rnote-panel': '', 'aria-label': t('rnote.title') },
        el('div', { className: 'cc-rnote-head' }, el('h2', { className: 'cc-h' }, t('rnote.title')),
          el('button', { type: 'button', className: 'cc-x', 'aria-label': t('rnote.close'), 'data-rnote-panel-close': '', onclick: () => { panel.remove(); panel = null; focusCommandLine(); } }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))),
        el('div', { className: 'cc-rnote-filters' }, ...['open', 'done', 'mine', 'layout'].map((k) => check(t('rnote.filter.' + k), filters[k], (v) => { filters[k] = v; }, { 'data-rnote-filter': k }))),
        search,
        check(t('rnote.hidedone'), hideDone(), (v) => { settings.reviewHideDone = v; persist(); key = ''; }, { 'data-rnote-hide': '' }),
        el('p', { className: 'cc-note', 'data-rnote-none': '' }),
        el('ul', { className: 'cc-rnote-list', 'data-rnote-list': '' }),
        el('div', { className: 'cc-rnote-acts' }, btn(t('rnote.save'), saveList, { 'data-rnote-csv': '' })),
        el('p', { className: 'cc-note' }, t('rnote.file')));
      panel.addEventListener('keydown', (ev) => ev.stopPropagation());
      stage.append(panel);
    }
    renderPanel();
    panel.querySelector('[data-rnote-search]').focus();
  }

  return { openPanel, openCard, name, setName, hideDone, redraw: () => { key = ''; }, stop: () => cancelAnimationFrame(raf) };
}
