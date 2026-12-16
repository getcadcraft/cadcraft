/* SPDX-License-Identifier: Apache-2.0 */
/**
 * addon-files-ui.js — the file types add-ons bring, in the app's own places (0.15 VX.7; docs/ADDONS-SPEC.md §5.4 "File types").
 * installFileUi(full) → { acceptTypes, open, canOpen, exportList, exportWith, pickReader, land } (the pieces are on window.ccAddons.files):
 *
 *   File > Open, drag and drop, paste, IMPORT   open(file, { mode: 'open' | 'into', at?, builtin? }) → true when handled here
 *   File > Save as, EXPORT                      exportList() → what Save as lists; exportWith(id) runs the options dialog and writes the file
 *   a picture (PNG, JPEG, GIF, WebP) with no add-on to read it is placed as an image (api-images.js)
 *
 * Several readers for one kind of file: the person is asked once and the pick is remembered per extension (addon-files.js).
 */
import { t } from '../i18n.js';
import * as F from './addon-files.js';
import { placeImage } from './api-images.js';
import { txEntity, mTranslate, entityBounds, emptyBounds, validBounds } from '../geom.js';

const stemOf = (name) => String(name || '').replace(/\.[^.]+$/, '');

export function installFileUi(full) {
  const { registry } = full;
  const store = () => { try { return globalThis.localStorage || null; } catch { return null; } };
  const importers = () => [...registry.importers.values()];
  const exporters = () => [...registry.exporters.values()];
  const hasDom = () => typeof document !== 'undefined' && !!document.body;

  // ------------------------------------------------------------------------------------------ small modal
  /** A plain dialog built from the site's classes. → Promise of the key of the button pressed, or null (Escape). */
  function modal({ title, body, buttons }) {
    return new Promise((done) => {
      const mk = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; for (const k of kids) if (k != null) e.append(k); return e; };
      const dlg = mk('dialog', 'cc-dialog cc-ask', mk('div', 'dlg-head-cc', mk('h2', 'cc-h', title)), mk('div', 'dlg-body-cc cc-ask-text', body),
        mk('div', 'dlg-foot-cc', ...buttons.map(([key, label, cls]) => { const b = mk('button', (cls || 'btn-line') + ' btn-sm-cc', label); b.type = 'button'; b.dataset.key = key; return b; })));
      let result = null;
      dlg.addEventListener('click', (e) => { const b = e.target.closest('button[data-key]'); if (b) { result = b.dataset.key; dlg.close(); } });
      dlg.addEventListener('close', () => { dlg.remove(); full.focusCommandLine?.(); done(result); });
      (full.root || document.body).append(dlg);
      dlg.showModal();
      dlg.querySelector('input, select, button.btn-plot')?.focus();
    });
  }

  // ------------------------------------------------------------------------------------------ which reader
  /** The add-on whose own layout is on now (a code add-on's, api.workspace), else null. */
  const layoutAddon = () => { try { const k = globalThis.ccWorkspaceEngine?.layout || globalThis.ccShellWorkspace?.get?.(); return (k && globalThis.ccWorkspaceCode?.layouts?.get(k)?.addon) || null; } catch { return null; } };
  /** Several readers (or CadCraft's own and an add-on's) for one file → the id picked, 'builtin', or null. */
  async function pickReader(file, cands, { builtin = false, remember = true, prefer = null } = {}) {
    // VX.8: the reader of the add-on whose layout is on comes first, so it is the ticked one; a picture type (JPEG, PNG, WebP, GIF) is never asked about
    const first = prefer ? cands.filter((c) => c.addon === prefer) : [];
    cands = [...first, ...cands.filter((c) => !first.includes(c))];
    const ids = [...cands.map((c) => c.id), ...(builtin ? ['builtin'] : [])];
    if (ids.length === 1) return ids[0];
    const key = F.choiceKey(file.name), saved = remember ? F.rememberedChoice(store(), key, ids) : null;
    if (saved) return saved;
    if (F.isRasterName(file.name)) return first.length ? first[0].id : builtin ? 'builtin' : ids[0];
    if (!hasDom()) return ids[0];
    const form = document.createElement('div');
    const list = [...cands.map((c) => [c.id, c.label + ' (' + (registry.addonName?.(c.addon) || c.addon) + ')']), ...(builtin ? [['builtin', t('addons.pick.builtin')]] : [])];
    list.forEach(([id, label], i) => {
      const row = document.createElement('label'); row.className = 'cc-format';
      const r = document.createElement('input'); r.type = 'radio'; r.name = 'cc-reader'; r.value = id; r.checked = i === 0;
      const s = document.createElement('span'); s.textContent = label;
      row.append(r, s); form.append(row);
    });
    const rem = document.createElement('label'); rem.className = 'cc-note';
    const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = true;
    rem.append(cb, document.createTextNode(' ' + t('addons.pick.remember', { ext: F.extOf(file.name) || t('addons.pick.thiskind') })));
    form.append(rem);
    const k = await modal({ title: t('addons.pick.title', { file: file.name }), body: form, buttons: [['cancel', t('opt.cancel'), 'btn-line'], ['go', t('addons.pick.go'), 'btn-plot']] });
    if (k !== 'go') return null;
    const id = form.querySelector('input[name="cc-reader"]:checked')?.value || null;
    if (id && cb.checked) F.remember(store(), key, id);
    return id;
  }

  // ------------------------------------------------------------------------------------------ landing
  /** Entities moved so the middle of their box lies at `at`. */
  function recentre(entities, at) {
    const b = emptyBounds();
    for (const e of entities) { const eb = entityBounds(e, new Map()); if (validBounds(eb)) { b.minX = Math.min(b.minX, eb.minX); b.minY = Math.min(b.minY, eb.minY); b.maxX = Math.max(b.maxX, eb.maxX); b.maxY = Math.max(b.maxY, eb.maxY); } }
    if (!validBounds(b)) return entities;
    const m = mTranslate(at.x - (b.minX + b.maxX) / 2, at.y - (b.minY + b.maxY) / 2);
    return entities.map((e) => { try { return txEntity(e, m); } catch { return e; } });
  }

  /**
   * What a reader handed back → the drawing. `got`: { drawing } (opens as a new drawing), { entities, blocks?, layers?, images? }, or { images } alone.
   * Returns { objects, pictures, opened }.
   */
  async function land(got, { file, mode = 'into', at = null, imp = null } = {}) {
    const doc = full.doc;
    if (!got || typeof got !== 'object') throw new Error(t('addons.import.shape'));
    if (got.drawing && typeof got.drawing === 'object') {
      if (!full.openDrawing) throw new Error(t('addons.import.shape'));
      await full.openDrawing(got.drawing, stemOf(file.name));
      full.view?.fit?.();
      return { objects: 0, pictures: 0, opened: true };
    }
    const images = Array.isArray(got.images) ? got.images : [];
    const hasEnts = Array.isArray(got.entities) && got.entities.length;
    if (!hasEnts && !images.length && !(Array.isArray(got.entities))) throw new Error(t('addons.import.shape'));
    if (mode === 'open' && full.openDrawing) { await full.openDrawing({}, stemOf(file.name)); }
    const { addImported } = await import('./cadcraft-api.js');
    let objects = 0;
    const place = mode === 'into' && at && Number.isFinite(at.x) && Number.isFinite(at.y) ? at : null;
    if (Array.isArray(got.entities)) {
      const ents = place && !got.blocks?.length && !got.placed ? recentre(got.entities, place) : got.entities;   // `placed: true` = the reader used job.at itself
      objects = addImported(doc, { ...got, entities: ents }, 'IMPORT');
    }
    let pictures = 0;
    for (const im of images) {
      const o = place && !im.at ? { ...im, at: place } : im;
      await placeImage(doc, { ...o, label: 'IMPORT' }); pictures++;
    }
    if (mode === 'open') full.view?.fit?.();
    full.redraw?.();
    return { objects, pictures, opened: mode === 'open' };
  }

  /** Read `file` with an add-on's importer (inside the app's busy card) and land it. Throws a plain sentence on failure. */
  async function readAndLand(imp, file, opts = {}) {
    const { busy } = await import('../app-busy.js');
    const got = await busy({ title: t('content.reading', { file: file.name }), onHide: () => {} }, async (job) => {
      job.canStop?.(false);
      const at = opts.mode === 'into' && opts.at && Number.isFinite(opts.at.x) && Number.isFinite(opts.at.y) ? { x: opts.at.x, y: opts.at.y } : null;
      if (at) job.at = at;   // VX.8: where the file was dropped, in drawing units (read(file, job).at); absent for Open, Import from a menu and paste
      try { return await imp.read(file, job); } catch (err) { if (job.stopped) return null; throw err; }
    });
    if (!got) return null;
    return land(got, { file, imp, ...opts });
  }

  // ------------------------------------------------------------------------------------------ open
  const headOf = async (file) => new Uint8Array(await file.slice(0, 1024).arrayBuffer());

  /** The picture CadCraft places by itself when no add-on reads it: PNG, JPEG, GIF, WebP by content. */
  async function placeDefaultPicture(file, { mode, at }) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (mode === 'open' && full.openDrawing) await full.openDrawing({}, stemOf(file.name));
    const doc = full.doc;
    let where = at;
    if (!where) where = mode === 'open' ? { x: 0, y: 0 } : (() => { const v = full.view; return v ? v.toWorld(v.w / 2, v.h / 2) : { x: 0, y: 0 }; })();
    const v = full.view, vw = v && v.zoom ? v.w / v.zoom : 0;
    // a picture dropped on a drawing is 40 % of the view wide (as a pasted one); in a new drawing it shows at 1 unit a pixel, so the view fits it
    const r = await placeImage(doc, { data: bytes, name: file.name, at: where, width: mode === 'into' && vw ? vw * 0.4 : null, label: 'IMAGE' });
    if (mode === 'open') full.view?.fit?.();
    full.redraw?.();
    return r;
  }

  /**
   * A file that came in through Open, a drop or a paste. → true when it was handled here (done or refused with a message), false = the app goes on
   * with its own readers. `builtin` = CadCraft opens this kind itself (PDF, SVG …): then an add-on that reads it too makes the person choose.
   */
  async function open(file, { mode = 'open', at = null, builtin = false } = {}) {
    const head = await headOf(file);
    const pic = F.sniffPicture(head);
    const cands = F.matchImporters(importers(), { name: file.name, type: file.type, head });
    if (!cands.length && !pic) return false;
    const own = builtin || !!pic;
    let imp = null;
    if (cands.length) {
      const id = await pickReader(file, cands, { builtin: own, prefer: layoutAddon() });
      if (!id) return true;   // cancelled
      if (id === 'builtin') { if (!pic) return false; }
      else imp = registry.importers.get(id);
    }
    try {
      if (!imp) {   // CadCraft's own picture reader
        const r = await placeDefaultPicture(file, { mode, at });
        full.print(t('addons.pic.placed', { name: file.name, w: r.w, h: r.h }));
        return true;
      }
      const r = await readAndLand(imp, file, { mode, at });
      if (r) full.print(r.opened && !r.objects && !r.pictures ? t('addons.import.opened', { name: file.name }) : t('addons.file.landed', { name: file.name, objects: r.objects, pictures: r.pictures, addon: imp.label }));
    } catch (err) { full.print(t('addons.import.failed', { name: file.name, reason: err?.message || String(err) })); }
    return true;
  }

  /** The extensions the picker's accept list gets, as the open dialog's group (File > Open). */
  function acceptTypes() {
    const ext = F.acceptList(importers());
    return ext.length ? [{ description: t('files.type.addons'), extensions: ext }] : [];
  }
  const canOpen = (name) => importers().some((i) => i.extensions.some((e) => F.nameHas(name, e)));

  // ------------------------------------------------------------------------------------------ export
  const OPT_KEY = 'cadcraft.addonExportOptions';
  const savedOptions = (id) => { try { return JSON.parse(store()?.getItem(OPT_KEY) || '{}')[id] || {}; } catch { return {}; } };
  const saveOptions = (id, v) => { try { const m = JSON.parse(store()?.getItem(OPT_KEY) || '{}'); m[id] = v; store()?.setItem(OPT_KEY, JSON.stringify(m)); } catch { /* not remembered */ } };

  /** The export dialog: the exporter's declared fields (+ "Selection only"). → { options, selectionOnly } or null. */
  async function exportDialog(ex, selCount) {
    const fields = ex.options || [], vals = F.coerceOptions(fields, savedOptions(ex.id));
    const body = document.createElement('div');
    const inputs = new Map();
    for (const f of fields) {
      const row = document.createElement('label'); row.className = 'cc-format';
      const name = document.createElement('span'); name.textContent = f.label;
      let inp;
      if (f.type === 'checkbox') { inp = document.createElement('input'); inp.type = 'checkbox'; inp.checked = !!vals[f.id]; row.append(inp, name); }
      else if (f.type === 'select') {
        inp = document.createElement('select'); inp.className = 'select-cc';
        for (const c of f.choices) { const o = document.createElement('option'); o.value = c.value; o.textContent = c.label; inp.append(o); }
        inp.value = String(vals[f.id]); row.append(name, inp);
      } else {
        inp = document.createElement('input'); inp.type = 'number'; inp.className = 'field-cc'; inp.value = String(vals[f.id]);
        if (f.min != null) inp.min = f.min; if (f.max != null) inp.max = f.max; if (f.step != null) inp.step = f.step;
        row.append(name, inp);
      }
      inp.dataset.opt = f.id; inputs.set(f.id, inp); body.append(row);
    }
    let selBox = null;
    if (ex.scope === 'selection' && selCount > 0) {
      const row = document.createElement('label'); row.className = 'cc-format';
      selBox = document.createElement('input'); selBox.type = 'checkbox'; selBox.checked = true; selBox.dataset.opt = '_selection';
      const s = document.createElement('span'); s.textContent = t('addons.export.selection', { n: selCount });
      row.append(selBox, s); body.append(row);
    }
    const k = await modal({ title: t('addons.export.title', { label: ex.label }), body, buttons: [['cancel', t('opt.cancel'), 'btn-line'], ['go', t('addons.export.go'), 'btn-plot']] });
    if (k !== 'go') return null;
    const raw = {};
    for (const f of fields) { const i = inputs.get(f.id); raw[f.id] = f.type === 'checkbox' ? i.checked : i.value; }
    const options = F.coerceOptions(fields, raw);
    saveOptions(ex.id, options);
    return { options, selectionOnly: !!selBox?.checked };
  }

  /** The exporters Save as lists (key 'addon:<id>', one entry per exporter). */
  const exportList = () => F.exportFormats(exporters());

  /** Ask the exporter's questions, write, download. → the file name, or null (cancelled, refused or failed: said on the command line). */
  async function exportWith(id, { ext = null, skipDialog = false } = {}) {
    const ex = registry.exporters.get(String(id).replace(/^addon:/, ''));
    if (!ex) return null;
    const doc = full.doc, sel = [...(full.host?.selection || [])];
    let picked = { options: F.defaultOptions(ex.options), selectionOnly: false };
    if (!skipDialog && hasDom() && (ex.options.length || (ex.scope === 'selection' && sel.length))) {
      picked = await exportDialog(ex, sel.length);
      if (!picked) return null;
    } else if (ex.options.length) picked.options = F.coerceOptions(ex.options, savedOptions(ex.id));
    const name = F.exportName(doc.meta?.name, ex, ext);
    let data;
    try { data = await ex.write(doc, picked.options, { selection: picked.selectionOnly && sel.length ? sel : null, name }); }
    catch (err) { full.print(t('addons.export.failed', { name, reason: err?.message || String(err) })); return null; }
    if (data === null || data === undefined) return null;
    await full.download?.(name, data, ex.mime);
    full.print(t('addons.export.done', { name }));
    return name;
  }

  return { acceptTypes, open, canOpen, exportList, exportWith, pickReader, land, readAndLand, matchFor: async (file) => F.matchImporters(importers(), { name: file.name, type: file.type, head: await headOf(file) }) };
}
