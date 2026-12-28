/* SPDX-License-Identifier: Apache-2.0 */
/**
 * outside-ui.js (MW.1465): the dialogs of the outside file sources (file-sources.js): where to open from, a folder browser
 * for Open and Save as, the add / change form, the password question, the question when a file changed on the drive, and
 * the Settings switch. Everything here is drawn from the source interface and the type's `fields`: a new kind of source
 * needs no change to these dialogs. A drawing's home on a source is doc.meta.outside = { source, path, version }; it is
 * never written into the file.
 */
import { t, locale } from './i18n.js';
import { el } from './ui-util.js';
import { copyName } from './host.js';
import { createSources, sourceType, sourceTypes, joinPath, parentPath, baseName, NEW } from './file-sources.js';
import './file-source-webdav.js';   // registers the WebDAV kind

/** The kinds a drawing can be written back to (the others open as a new drawing or come into the current one). */
const HOMES = /\.(dwg|dxf|cbor)$/i;

export function installOutside({ root, doc, print, ask, settings: settingsRoot, openFile, openExtensions, focusCommandLine, renderInfo }) {
  const sources = createSources();

  const words = (err) => {
    const code = err?.code;
    if (!code) return String(err?.message || err);
    return t('outside.err.' + code, { origin: globalThis.location?.origin || '', detail: err.detail || '' });
  };
  const where = (home) => { const s = sources.get(home.source); return t('outside.info.where', { name: s?.name || '', path: home.path }); };

  // ---- a dialog that stays up while its body changes; → { dlg, body, foot, close(value), done } ----
  function dialog(title, { wide = false, name = '' } = {}) {
    const head = el('h2', { className: 'cc-h', id: 'cc-outside-h-' + name }, title);
    const body = el('div', { className: 'cc-ask-text cc-outside-body' });
    const foot = el('div', { className: 'cc-plot-foot dlg-foot-cc' });
    const dlg = el('dialog', { className: 'cc-dialog cc-ask cc-outside' + (wide ? ' cc-outside-wide' : ''), 'aria-labelledby': 'cc-outside-h-' + name, dataset: { outside: name } },
      el('div', { className: 'cc-plot-head dlg-head-cc' }, head), body, foot);
    let value = null, finish;
    const done = new Promise((r) => { finish = r; });
    dlg.addEventListener('close', () => { dlg.remove(); focusCommandLine(); finish(value); });
    root.append(dlg);
    dlg.showModal();
    return { dlg, head, body, foot, done, close: (v = null) => { value = v; dlg.close(); } };
  }
  const button = (label, fn, cls = 'btn-line', attrs = {}) => {
    const b = el('button', { type: 'button', className: cls + ' btn-sm-cc', ...attrs }, label);
    b.addEventListener('click', fn);
    return b;
  };
  const field = (id, label, input) => el('div', { className: 'cc-outside-field' }, el('label', { className: 'cc-note', for: id }, label), input);
  const input = (id, type, value = '', more = {}) => el('input', { id, type, className: 'field-cc', value, autocomplete: 'off', spellcheck: 'false', ...more });

  // ---- add / change a drive ----
  async function editSource(id = null) {
    const old = id ? sources.get(id) : null;
    const T = sourceType(old?.type) || sourceTypes()[0];
    const d = dialog(t(old ? 'outside.form.edit' : 'outside.form.add'), { name: 'form' });
    const name = input('cc-outside-name', 'text', old?.name || '', { maxlength: '80' });
    const boxes = {};
    for (const f of T.fields) boxes[f.key] = input('cc-outside-' + f.key, f.kind === 'password' ? 'password' : f.kind === 'url' ? 'url' : 'text', f.kind === 'password' ? '' : old?.[f.key] || '', f.kind === 'url' ? { placeholder: 'https://' } : {});
    const remember = el('input', { type: 'checkbox', id: 'cc-outside-remember', checked: !!old?.remembered });
    const error = el('p', { className: 'cc-note cc-outside-error', role: 'alert' });
    d.body.append(field('cc-outside-name', t('outside.form.name'), name),
      ...T.fields.map((f) => field('cc-outside-' + f.key, t('outside.form.' + f.key), boxes[f.key])),
      old ? el('p', { className: 'cc-note' }, t('outside.form.keep')) : null,
      el('label', { className: 'cc-note' }, remember, ' ', t('outside.form.remember')),
      el('p', { className: 'cc-note' }, t('outside.form.remember.note')), error);
    const ok = () => {
      const config = { id: old?.id, type: T.type, name: name.value, remember: remember.checked };
      for (const f of T.fields) config[f.key] = f.kind === 'password' ? boxes[f.key].value : boxes[f.key].value.trim();
      try {
        const newId = sources.save(config);
        if (!remember.checked && old?.remembered && !config.password) sources.forgetPassword(newId);
        d.close(newId);
      } catch (err) { error.textContent = words(err); }
    };
    d.foot.append(button(t('outside.cancel'), () => d.close()), button(t('outside.form.ok'), ok, 'btn-plot', { dataset: { key: 'ok' } }));
    d.dlg.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); ok(); } });
    name.focus();
    const r = await d.done;
    paintSettings();
    return r;
  }

  async function askPassword(id, message = '') {
    const s = sources.get(id);
    if (!s) return false;
    const d = dialog(t('outside.pw.title', { name: s.name }), { name: 'password' });
    const pw = input('cc-outside-pw', 'password');
    const remember = el('input', { type: 'checkbox', id: 'cc-outside-pw-remember', checked: !!s.remembered });
    d.body.append(...[message ? el('p', { className: 'cc-note cc-outside-error', role: 'alert' }, message) : null,
      el('p', { className: 'cc-note' }, t('outside.pw.text', { user: s.user || '' })),
      field('cc-outside-pw', t('outside.form.password'), pw),
      el('label', { className: 'cc-note' }, remember, ' ', t('outside.form.remember')),
      el('p', { className: 'cc-note' }, t('outside.form.remember.note'))].filter(Boolean));
    const ok = () => { sources.setPassword(id, pw.value, remember.checked); d.close(true); };
    d.foot.append(button(t('outside.cancel'), () => d.close(false)), button(t('outside.pw.ok'), ok, 'btn-plot', { dataset: { key: 'ok' } }));
    pw.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); ok(); } });
    pw.focus();
    return !!(await d.done);
  }

  const cancelled = () => Object.assign(new Error('cancelled'), { cancelled: true });
  /** fn(source), asking for the password when there is none, and again while the server refuses it. */
  async function withSource(id, fn) {
    if (sources.needsPassword(id) && !(await askPassword(id))) throw cancelled();
    for (;;) {
      try { return await fn(sources.open(id)); }
      catch (err) {
        if (err?.code !== 'auth' || !sources.get(id)?.user) throw err;
        if (!(await askPassword(id, words(err)))) throw cancelled();
      }
    }
  }

  // ---- the folder browser: open = pick a file; save = pick a folder and a name ----
  const sizeText = (n) => (n == null ? '' : n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : n < 1073741824 ? (n / 1048576).toFixed(1) + ' MB' : (n / 1073741824).toFixed(2) + ' GB');   // i18n-ignore: unit symbols
  const dateText = (ms) => { if (ms == null) return ''; try { return new Date(ms).toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' }); } catch { return new Date(ms).toLocaleString(); } };
  const openable = (name) => { const n = name.toLowerCase(); return openExtensions().some((e) => n.endsWith(e)); };

  /** → { path } (open), { path, exists } (save), 'back', or null (closed). */
  async function browse(id, { save = null, start = '/' } = {}) {
    const s = sources.get(id);
    const d = dialog(t(save ? 'outside.browse.save' : 'outside.browse.open', { name: s.name }), { wide: true, name: 'browse' });
    const at = el('p', { className: 'cc-note cc-outside-at', 'aria-live': 'polite' });
    const list = el('div', { className: 'cc-outside-list' });
    const nameBox = save ? input('cc-outside-file', 'text', save.name, { maxlength: '200' }) : null;
    const error = el('p', { className: 'cc-note cc-outside-error', role: 'alert' });
    let dir = start, entries = [], turn = 0;
    const up = button(t('outside.up'), () => load(parentPath(dir)));
    d.body.append(...[at, list, error, save ? field('cc-outside-file', t('outside.filename'), nameBox) : null].filter(Boolean));

    async function load(path) {
      const mine = ++turn;
      error.textContent = '';
      at.textContent = path;
      list.replaceChildren(el('p', { className: 'cc-note' }, t('outside.loading')));
      let got;
      try { got = await withSource(id, (src) => src.list(path)); }
      catch (err) {
        if (mine !== turn) return;
        if (err.cancelled) { d.close('back'); return; }
        if (err.code === 'notfound' && path !== '/') { load('/'); return; }
        list.replaceChildren(); error.textContent = words(err); return;
      }
      if (mine !== turn) return;
      dir = path; entries = got; up.disabled = dir === '/';
      const rows = got.map((e) => {
        const on = e.dir || (save ? HOMES.test(e.name) : openable(e.name));
        const b = el('button', { type: 'button', className: 'cc-outside-name', disabled: !on, dataset: { path: e.path } },
          el('i', { className: 'bi ' + (e.dir ? 'bi-folder' : 'bi-file-earmark'), 'aria-hidden': 'true' }), ' ', e.name);
        b.addEventListener('click', () => {
          if (e.dir) load(e.path);
          else if (save) { nameBox.value = e.name; nameBox.focus(); }
          else d.close({ path: e.path });
        });
        return el('tr', { className: on ? '' : 'cc-outside-off' }, el('td', {}, b), el('td', { className: 'cc-outside-num' }, e.dir ? '' : sizeText(e.size)), el('td', {}, dateText(e.modified)));
      });
      list.replaceChildren(rows.length
        ? el('table', {}, el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, t('outside.col.name')), el('th', { scope: 'col' }, t('outside.col.size')), el('th', { scope: 'col' }, t('outside.col.date')))), el('tbody', {}, ...rows))
        : el('p', { className: 'cc-note' }, t('outside.empty')));
    }

    const newFolder = async () => {
      const box = input('cc-outside-folder', 'text', '', { maxlength: '120' });
      const key = await ask({ title: t('outside.newfolder'), body: field('cc-outside-folder', t('outside.newfolder.name'), box), buttons: [['cancel', t('outside.cancel'), 'btn-line'], ['ok', t('outside.newfolder.ok'), 'btn-plot']] });
      const name = box.value.replace(/[\\/]+/g, ' ').trim();
      if (key !== 'ok' || !name || name === '.' || name === '..') return;
      try { await withSource(id, (src) => src.mkdir(joinPath(dir, name))); load(joinPath(dir, name)); }
      catch (err) { if (!err.cancelled) error.textContent = words(err); }
    };
    const doSave = async () => {
      let name = nameBox.value.replace(/[\\/]+/g, ' ').trim();
      if (!name || name === '.' || name === '..') { nameBox.focus(); return; }
      if (!name.toLowerCase().endsWith(save.ext)) name += save.ext;
      const path = joinPath(dir, name), there = entries.find((e) => e.name === name);
      if (there?.dir) { error.textContent = t('outside.err.exists'); return; }
      if (there && (await ask({ title: t('outside.replace.title'), text: t('outside.replace.text', { name }), buttons: [['cancel', t('outside.cancel'), 'btn-line'], ['ok', t('outside.replace.ok'), 'btn-plot']] })) !== 'ok') return;
      d.close({ path, exists: !!there });
    };
    d.foot.append(button(t('outside.back'), () => d.close('back')), up, ...(save ? [button(t('outside.newfolder'), newFolder)] : []), button(t('outside.cancel'), () => d.close()),
      ...(save ? [button(t('outside.save'), doSave, 'btn-plot', { dataset: { key: 'ok' } })] : []));
    if (nameBox) nameBox.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); doSave(); } });
    load(dir);
    return d.done;
  }

  // ---- where to open from ----
  async function choosePlace() {
    for (;;) {
      const d = dialog(t('outside.title'), { name: 'places' });
      const list = el('div', { className: 'cc-outside-places' });
      const place = (icon, label, note, value, attrs) => {
        const b = el('button', { type: 'button', className: 'btn-line cc-outside-place', ...attrs }, el('i', { className: 'bi ' + icon, 'aria-hidden': 'true' }), el('span', {}, el('span', { className: 'cc-outside-place-name' }, label), note ? el('span', { className: 'cc-note' }, note) : null));
        b.addEventListener('click', () => d.close(value));
        return b;
      };
      list.append(place('bi-pc-display', t('outside.this'), '', { local: true }, { dataset: { place: 'local' } }));
      for (const s of sources.list()) list.append(place('bi-hdd-network', s.name, s.url || '', { source: s.id }, { dataset: { place: s.id } }));
      d.body.append(list);
      const recent = sources.recent();
      if (recent.length) {
        const r = el('div', { className: 'cc-outside-places' });
        for (const x of recent) r.append(place('bi-clock-history', baseName(x.path), where(x), { source: x.source, path: x.path }, { dataset: { recent: x.path } }));
        d.body.append(el('h3', { className: 'cc-h cc-outside-sub' }, t('outside.recent')), r);
      }
      d.foot.append(button(t('outside.add'), () => d.close({ add: true }), 'btn-line', { dataset: { key: 'add' } }), button(t('outside.cancel'), () => d.close()));
      list.querySelector('button')?.focus();
      const pick = await d.done;
      if (!pick) return null;
      if (pick.add) { await editSource(); continue; }
      return pick;
    }
  }

  async function openFrom(source, path) {
    let got;
    try { got = await withSource(source, async (src) => ({ ...(await src.read(path)), at: await src.stat(path) })); }
    catch (err) { if (!err.cancelled) print(t('app.open.failed', { file: baseName(path), why: words(err) })); return; }
    const name = baseName(path);
    const file = new File([got.bytes], name, { lastModified: got.at.modified ?? Date.now() });
    const before = doc.meta;
    const opened = await openFile(file);
    if (!opened || doc.meta === before) return;   // not a drawing of its own (brought into this one, or refused)
    sources.addRecent(source, path);
    if (HOMES.test(name)) { doc.meta.outside = { source, path, version: got.version }; delete doc.meta.hostFile; }
    print(t('outside.opened', { name: sources.get(source)?.name || '', path }));
    renderInfo();
  }

  /** Open: the places dialog. → 'local' (the computer's own picker is wanted) or 'done'. */
  async function chooseOpen() {
    for (;;) {
      const pick = await choosePlace();
      if (!pick) return 'done';
      if (pick.local) return 'local';
      if (pick.path) { await openFrom(pick.source, pick.path); return 'done'; }
      const r = await browse(pick.source);
      if (r === 'back') continue;
      if (r) await openFrom(pick.source, r.path);
      return 'done';
    }
  }

  /** Save as to a drive: → { source, path, version } (version NEW = must not be there yet) or null. */
  async function chooseSave(source, name, ext) {
    const home = doc.meta.outside?.source === source ? doc.meta.outside : null;
    const r = await browse(source, { save: { name, ext }, start: home ? parentPath(home.path) : '/' });
    if (!r || r === 'back') return null;
    return { source, path: r.path, version: r.exists ? undefined : NEW };
  }

  /** `data` written to `target`; a file that changed on the drive is asked about. → { ok, path, version } | { ok: false, cancelled } | { ok: false, why } */
  async function write(target, data) {
    let { path, version } = target;
    const put = (p, v) => withSource(target.source, (src) => src.write(p, data, v === undefined ? {} : { ifVersion: v }));
    try {
      try { return { ok: true, path, version: (await put(path, version)).version }; }
      catch (err) { if (err.code !== 'conflict') throw err; }
      const s = sources.get(target.source);
      const key = await ask({ title: t('outside.conflict.title'), text: t('outside.conflict.text', { path, name: s?.name || '' }), buttons: [['cancel', t('outside.cancel'), 'btn-line'], ['copy', t('outside.conflict.copy'), 'btn-line'], ['over', t('outside.conflict.over'), 'btn-plot']] });
      if (key === 'over') return { ok: true, path, version: (await put(path, undefined)).version };
      if (key !== 'copy') return { ok: false, cancelled: true };
      let name = baseName(path);
      for (let i = 0; i < 100; i++) {
        name = copyName(name);
        const at = joinPath(parentPath(path), name);
        try { return { ok: true, path: at, version: (await put(at, NEW)).version }; }
        catch (err) { if (err.code !== 'conflict') throw err; }
      }
      return { ok: false, why: t('outside.err.exists') };
    } catch (err) {
      if (err.cancelled) return { ok: false, cancelled: true };
      return { ok: false, why: words(err) };
    }
  }

  /** A file that goes beside the drawing (a pasted picture): written when it is not there yet. */
  async function writeBeside(target, name, bytes) {
    try { await withSource(target.source, (src) => src.write(joinPath(parentPath(target.path), name), bytes, { ifVersion: NEW })); return true; }
    catch (err) { return err.code === 'conflict'; }
  }

  // ---- the Settings switch and the list of drives (settings.inc [data-outside-set]) ----
  const set = settingsRoot?.querySelector('[data-outside-set]') || null;
  function paintSettings() {
    if (!set) return;
    const on = sources.enabled();
    for (const r of set.querySelectorAll('input[name="ccOutside"]')) r.checked = r.value === (on ? 'on' : 'off');
    const box = set.querySelector('[data-outside-list]');
    box.hidden = !on;
    box.replaceChildren();
    if (!on) return;
    for (const s of sources.list()) {
      box.append(el('p', { className: 'cc-outside-row', dataset: { source: s.id } }, el('span', {}, el('strong', {}, s.name), ' ', el('span', { className: 'shell-hint-text' }, s.url || '')),
        button(t('outside.edit'), () => editSource(s.id), 'btn-line', { 'aria-label': t('outside.edit.name', { name: s.name }) }),
        button(t('outside.remove'), async () => {
          if ((await ask({ title: t('outside.remove.title'), text: t('outside.remove.text', { name: s.name }), buttons: [['cancel', t('outside.cancel'), 'btn-line'], ['ok', t('outside.remove'), 'btn-plot']] })) !== 'ok') return;
          sources.remove(s.id); paintSettings(); renderInfo();
        }, 'btn-line', { 'aria-label': t('outside.remove.name', { name: s.name }) })));
    }
    box.append(el('p', {}, button(t('outside.add'), () => editSource(), 'btn-line', { dataset: { outsideAdd: '' } })));
  }
  if (set) {
    set.addEventListener('change', (e) => { if (e.target.name !== 'ccOutside') return; sources.setEnabled(e.target.value === 'on'); paintSettings(); renderInfo(); });
    (set.closest('dialog') || set).addEventListener('cc-settings-reset', () => { sources.setEnabled(false); paintSettings(); renderInfo(); });
  }
  paintSettings();

  return {
    enabled: () => sources.enabled(),
    list: () => sources.list(),
    name: (id) => sources.get(id)?.name || '',
    where,
    chooseOpen, chooseSave, write, writeBeside,
    saved: (target) => sources.addRecent(target.source, target.path),
  };
}
