/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cadui-corner.js: cadcraft.js's 8 bindings for this topic, moved out of init() unchanged (0.11 PERF.71 round two, perf-finish-11 cadcraft; no behaviour change).
 * mountCadCorner(ctx) is called once by init(); ctx carries what the closure shared with this code: values by name, and
 * accessors for the variables init() assigns (read and written as ctx.<name>, exactly as the closure's own variable was).
 */
import { t } from './i18n.js';
import { el } from './ui-util.js';
import { newDrawingUnits } from './units.js';
import { applyNewDrawingPolicy } from './new-drawing-policy.js';
import { desktopFilters, toBytes } from './host.js';

/** FX.604: what a file's ending says it is, so a save dialog can carry the type (the "Save as type" list) and the ending. */
const FILE_KINDS = { pdf: ['file.kind.pdf', 'application/pdf'], zip: ['file.kind.zip', 'application/zip'], png: ['file.kind.png', 'image/png'], svg: ['file.kind.svg', 'image/svg+xml'], csv: ['file.kind.csv', 'text/csv'], dwg: ['file.kind.dwg', 'application/octet-stream'], dxf: ['file.kind.dxf', 'application/octet-stream'], json: ['file.kind.json', 'application/json'], txt: ['file.kind.txt', 'text/plain'] };
export function fileKindOf(name) {
  const m = /\.([a-z0-9]{1,8})$/i.exec(String(name || ''));
  const ext = m && m[1].toLowerCase();
  return ext && FILE_KINDS[ext] ? { ext, description: t(FILE_KINDS[ext][0]), mime: FILE_KINDS[ext][1] } : null;
}
/** True when the path or name ends in `.ext` (any case). */
export const endsWithExt = (path, ext) => String(path || '').toLowerCase().endsWith('.' + ext);

export function mountCadCorner(ctx) {
  const { CS, ui, settings, doc, view, renderInfo, print, focusCommandLine, root } = ctx;

  function applyCorner() {
    view.ucs = settings.corner === 'axes' || settings.corner === 'auto';
    ctx.cube2d.setVisible(settings.corner === 'cube' && doc.inModel && !view.entered && !ctx.host.ws3d?.active);   // not on a sheet, nor in a viewport entered
    ctx.host.ws3d?.setCorner(settings.corner === 'auto' ? 'cube' : settings.corner);
    view.invalidate(true);
    ctx.afterCorner?.();   // the status bar's MODEL / PAPER (space-toggle.js)
  }

  /** A download of bytes or text made here (3D exports). */
  function downloadBlob(name, data, mime) {
    const fh = ctx.fileHost;
    const kind = fileKindOf(name);
    // FX.604 (suggestion #2188): Studio's save dialog was given no file type, so a name typed without the ending ("Bag Design
    // Akebi Template") was saved as a plain "File" nothing opens. The desktop now gets the type (the "Save as type" list, which
    // also adds the ending on Windows) and, when the name still comes back without it, one more ask with the ending on.
    if (kind && fh.desktop && typeof fh.desktop.saveDialog === 'function' && !fh.control?.files?.saving) {
      const filters = desktopFilters([{ description: kind.description, extensions: [kind.ext], mime: kind.mime }]);
      return (async () => {   // VX.8: resolves true when the file was written, false when it was not (api.files.save)
        try {
          let p = await fh.desktop.saveDialog({ defaultPath: name, filters });
          if (p && !endsWithExt(p, kind.ext)) p = await fh.desktop.saveDialog({ defaultPath: p + '.' + kind.ext, filters });
          if (!p) return false;
          const logged = fh.logStep?.('export', data, p.split(/[\\/]/).pop());   // MW.1481: Help > Activity log
          await fh.desktop.writeFile(p, await toBytes(data));
          logged?.();
          try { await fh.recent.add(fh.pathFile(p), 'save'); } catch { /* the recent list is a convenience */ }
          return true;
        } catch (err) { print(t('app.save_failed', { why: String(err?.message || err) })); return false; }
      })();
    }
    // The browser: a download (the file name already carries the ending); the desktop without the dialog: as before.
    fh.download(data, name, mime || (kind && kind.mime));
    return true;
  }

  /** Unsaved changes: ask in the page (Save a copy / Discard / Cancel). Resolves true to go on. */
  async function confirmDiscard() {
    if (!doc.dirty) return true;
    const choice = await ask({
      title: t('app.unsaved_changes'),
      text: t('app.unsaved.text', { name: doc.meta.name }),
      buttons: [['cancel', t('opt.cancel'), 'btn-line'], ['discard', t('app.discard_changes'), 'btn-line btn-danger'], ['save', t('app.save_copy_first'), 'btn-plot']],
    });
    if (choice === 'save') { await ctx.saveFile(); return !doc.dirty; }
    return choice === 'discard';
  }

  /** A small in-page dialog; resolves with the chosen button's key ('cancel' on Esc). */
  function ask({ title, text, body, buttons }) {   // body: an element instead of the text (MW.88)
    return new Promise((done) => {
      const dlg = el('dialog', { className: 'cc-dialog cc-ask', 'aria-labelledby': 'cc-ask-h' },
        el('div', { className: 'cc-plot-head dlg-head-cc' }, el('h2', { className: 'cc-h', id: 'cc-ask-h' }, title)),
        body ? el('div', { className: 'cc-ask-text' }, body) : el('p', { className: 'cc-ask-text' }, text),
        el('div', { className: 'cc-plot-foot dlg-foot-cc' }, ...buttons.map(([key, label, cls]) =>
          el('button', { type: 'button', className: cls + ' btn-sm-cc', dataset: { key } }, label))));
      let result = 'cancel';
      dlg.addEventListener('click', (e) => { const b = e.target.closest('button[data-key]'); if (b) { result = b.dataset.key; dlg.close(); } });
      dlg.addEventListener('close', () => { dlg.remove(); focusCommandLine(); done(result); });
      root.append(dlg);
      dlg.showModal();
      dlg.querySelector('button[data-key="cancel"]')?.focus();
    });
  }

  async function newDrawing() {
    // as AutoCAD: a new drawing opens in its own tab (doctabs.js); an untouched new drawing is simply used
    // MW.1111: with a template kept (NEWTEMPLATE) the new drawing is a copy of it, and Default Policies are not applied; without one nothing changes
    if (!ctx.tabs.pristine()) {
      await ctx.tabs.add();
      const fromTemplate = ctx.host.templateCopy ? await ctx.host.templateCopy(doc.meta.name) : false;
      window.dispatchEvent(new CustomEvent('cc-doc-new')); print(t(fromTemplate ? 'newtemplate.new.done' : 'doctabs.new.done', { name: doc.meta.name })); return;   // DI.1: the shell starts the drawing's details today
    }
    if (ctx.host.templateCopy && (await ctx.host.templateCopy(doc.meta.name || 'Drawing1'))) {
      CS.lastReport = null;
      window.dispatchEvent(new CustomEvent('cc-doc-new'));
      print(t('newtemplate.new.done', { name: doc.meta.name }));
      return;
    }
    doc.load({ meta: { name: doc.meta.name || 'Drawing1', units: newDrawingUnits() } });
    applyNewDrawingPolicy(doc);
    CS.lastReport = null;
    ctx.host.setSelection(new Set());
    view.fit();
    renderInfo();
    window.dispatchEvent(new CustomEvent('cc-doc-new'));   // DI.1
    print(t('app.new_drawing_2'));
  }

  /** `hf` is the file of the drawing whose meta this is: the open one, or the one a save began with (save-ui.js). */
  const keepTarget = (hf, meta = doc.meta) => { const id = 'h' + (++CS.targetSeq); ctx.saveTargets.set(id, hf); meta.hostFile = id; ctx.host.tabs?.publish?.(); };

  function busy(text) { ui.busy.hidden = !text; if (text) ui.busyText.textContent = text; }

  /** Leaving the page: the open drawing as before, then any other open drawing with unsaved changes (doctabs.js). */
  async function confirmLeave() {
    if (doc.dirty && !(await confirmDiscard())) return false;
    const others = ctx.tabs.list.filter((r) => r.store?.dirty).map((r) => r.store.meta.name);
    if (!others.length) return true;
    const k = await ask({ title: t('doctabs.leave.title'), text: t('doctabs.leave.text', { names: others.join(', ') }), buttons: [['cancel', t('doctabs.close.cancel'), 'btn-line'], ['discard', t('doctabs.leave.discard'), 'btn-plot btn-danger']] });
    return k === 'discard';
  }

  return { applyCorner, downloadBlob, ask, newDrawing, keepTarget, busy, confirmLeave };
}
