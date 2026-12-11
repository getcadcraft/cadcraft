/* SPDX-License-Identifier: Apache-2.0 */
/**
 * etransmit-ui.js — the dialog of ETRANSMIT (0.12 ORS2.1, lane pack): the open drawing and everything it uses, in one zip. The rules are
 * etransmit.js. The drawing is saved first the way Save would write it (the export set's own writer), so what is on screen is what is packed.
 *
 * Where the files come from. CadCraft Studio on a computer: the drawing's own path, and the files it names are read from beside it when the
 * shell lets the page (it does for files the person opened, and for folders they chose); anything it refuses is listed under "Not found: pick
 * them", with a button that asks for the folder (the shell then allows it). A browser has no folder to look in: every file the drawing names is
 * listed the same way, and the person picks the files or a folder.
 * Test hooks: dialog[data-etr] with [data-etr-sum] [data-etr-files] [data-etr-missing] [data-etr-pick] [data-etr-folder] [data-etr-save] [data-etr-cancel].
 *
 *   const api = installEtransmitUi({ root, el, t, doc, print, fileHost, exportSet: () => …, hostFile: () => HostFile | null, focusCommandLine }); await api.open()
 */
import { packDrawing, baseName, normPath, dirName } from './etransmit.js';
import { BUILTIN } from './plotstyle.js';
import { xrefs } from './xref.js';

const toBytes = async (r) => (r instanceof Uint8Array ? r : typeof r === 'string' ? new TextEncoder().encode(r) : r?.arrayBuffer ? new Uint8Array(await r.arrayBuffer()) : new Uint8Array(r));

export function installEtransmitUi({ root, el, t, doc, print, fileHost, exportSet, hostFile = () => null, focusCommandLine = () => {} }) {
  const desk = fileHost?.desktop && typeof fileHost.desktop.readFile === 'function' ? fileHost.desktop : null;

  /** Reading beside the drawing (Studio): absolute paths through the shell's file calls. */
  function desktopSource(hf) {
    const native = hf.path.includes('\\') && !hf.path.includes('/') ? (p) => p.replace(/\//g, '\\') : (p) => p;
    const dir = dirName(normPath(hf.path));
    let listed = null;
    return {
      read: async (p) => toBytes(await desk.readFile(native(p))),
      list: async () => {
        if (listed) return listed;
        try { const f = fileHost.folderOf?.(hf); listed = f ? (await f.list({ depth: 6 })).map((rel) => dir + '/' + rel) : []; } catch { listed = []; }
        return listed;
      },
    };
  }

  const embeddedStyles = () => new Set([...(doc.meta?.plotStyles?.tables || []).map((x) => String(x.name || '').toLowerCase()), ...BUILTIN].filter(Boolean).flatMap((n) => [n, n + '.ctb']));

  async function open() {
    const kind = /\.dxf$/i.test(doc.meta?.source || '') ? 'dxf' : 'dwg';
    const es = exportSet();
    if (!es?.can || es.can(kind)) { print(t('etransmit.empty')); return null; }
    print(t('etransmit.working'));
    let saved;
    try { [saved] = await es.run(kind); } catch (err) { print(t('etransmit.failed', { why: String(err?.message || err) })); return null; }
    const name = saved.name, bytes = saved.bytes;
    const bound = xrefs(doc).filter((l) => l.loaded).length;   // FX.862: a loaded link stays a link in the saved copy; its file is packed beside it (below)
    if (bound) print(t('etransmit.linked', { n: bound }));
    const hf = hostFile();
    let folder = desk && hf?.path ? desktopSource(hf) : null;
    const rootPath = desk && hf?.path ? hf.path.replace(/\.[^.\\/]+$/, '') + name.replace(/^.*(\.[^.]+)$/, '$1') : name;
    const extra = new Map();
    let result = null;

    const run = async () => {
      result = await packDrawing({ name, bytes, rootPath, folder, extra, embedded: embeddedStyles() });
      return result;
    };
    await run();

    const sum = el('p', { className: 'cc-note', 'aria-live': 'polite', dataset: { etrSum: '' } });
    const files = el('ul', { className: 'cc-note', style: 'max-height:9rem;overflow:auto;margin:.25rem 0', dataset: { etrFiles: '' } });
    const missing = el('ul', { className: 'cc-note', style: 'max-height:9rem;overflow:auto;margin:.25rem 0', dataset: { etrMissing: '' } });
    const missHead = el('p', { className: 'cc-note' });
    const pickBtn = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { etrPick: '' } }, t('etransmit.pick'));
    const folderBtn = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { etrFolder: '' } }, t('etransmit.folder'));
    const saveBtn = el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { etrSave: '' } }, t('etransmit.save'));
    const kinds = { xref: t('etransmit.kind.xref'), image: t('etransmit.kind.image'), underlay: t('etransmit.kind.underlay'), font: t('etransmit.kind.font'), plotstyle: t('etransmit.kind.plotstyle') };
    const paint = () => {
      const r = result, hard = r.missing.filter((m) => !m.soft);
      sum.textContent = t('etransmit.sum', { n: r.files.length, rewritten: r.rewritten.length });
      files.replaceChildren(...r.files.map((f) => el('li', {}, f.path)));
      missHead.textContent = hard.length ? t('etransmit.notfound', { n: hard.length }) : t('etransmit.complete');
      missing.replaceChildren(...hard.map((m) => el('li', {}, t('etransmit.missing.row', { ref: m.ref, from: baseName(m.from), kind: kinds[m.type] }))));
      pickBtn.hidden = folderBtn.hidden = !hard.length;
    };
    paint();

    const dlg = el('dialog', { className: 'cc-dialog cc-ask', 'aria-labelledby': 'cc-etr-h', dataset: { etr: '' } },
      el('div', { className: 'cc-plot-head dlg-head-cc' }, el('h2', { className: 'cc-h', id: 'cc-etr-h' }, t('etransmit.title'))),
      el('div', { className: 'cc-ask-text' }, sum, files, missHead, missing, el('div', { className: 'cc-row', style: 'gap:.4rem;flex-wrap:wrap' }, pickBtn, folderBtn)),
      el('div', { className: 'cc-plot-foot dlg-foot-cc' }, el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { etrCancel: '' } }, t('etransmit.cancel')), saveBtn));

    return new Promise((done) => {
      let out = null;
      pickBtn.addEventListener('click', () => {
        const i = el('input', { type: 'file', multiple: true });
        i.addEventListener('change', async () => {
          for (const f of i.files) extra.set(f.name.toLowerCase(), new Uint8Array(await f.arrayBuffer()));
          await run(); paint();
        });
        i.click();
      });
      folderBtn.addEventListener('click', async () => {
        let f = null;
        try { f = await fileHost.pickFolder?.({ write: false, id: 'cadcraft-etransmit', title: t('etransmit.folder.title') }); } catch { f = null; }
        if (f) {
          if (desk && f.path) {
            const base = normPath(f.path), prev = folder, nativeSep = f.path.includes('\\') && !f.path.includes('/') ? (p) => p.replace(/\//g, '\\') : (p) => p;
            folder = {
              read: async (p) => { try { return await (prev ? prev.read(p) : Promise.reject(new Error('none'))); } catch { return toBytes(await desk.readFile(nativeSep(p))); } },
              list: async () => [...((prev && prev.list) ? await prev.list() : []), ...(await f.list({ depth: 8 })).map((rel) => base + '/' + rel)],
            };
          } else {   // a browser folder: its paths are the folder's own
            const prev = folder;
            folder = { read: async (p) => { try { return await (prev ? prev.read(p) : Promise.reject(new Error('none'))); } catch { return toBytes(await f.read(p)); } }, list: async () => f.list({ depth: 8 }) };
          }
        } else {   // no folder dialog (some browsers): the page's own folder input, read once
          const i = el('input', { type: 'file', multiple: true, webkitdirectory: true });
          await new Promise((res) => { i.addEventListener('change', async () => { for (const x of i.files) extra.set(x.name.toLowerCase(), new Uint8Array(await x.arrayBuffer())); res(); }); i.addEventListener('cancel', res); i.click(); });
        }
        await run(); paint();
      });
      saveBtn.addEventListener('click', async () => {
        const stem = name.replace(/\.[^.]+$/, '');
        const zipName = stem + '.zip';
        const r = await fileHost.saveAs({ data: result.bytes, name: zipName, types: [{ description: 'ZIP', extensions: ['.zip'], mime: 'application/zip' }], type: 'application/zip', title: t('etransmit.save.title') });
        if (!r.ok) { print(r.cancelled ? t('etransmit.cancelled') : t('etransmit.save.failed', { why: String(r.error?.message || r.error || '') })); return; }
        out = result;
        print(t('etransmit.done', { n: result.files.length, file: r.path || r.name || zipName }));
        for (const m of result.missing.filter((x) => !x.soft)) print('  ' + t('etransmit.missing.row', { ref: m.ref, from: baseName(m.from), kind: kinds[m.type] }));
        for (const n of result.notes) print('  ' + n);
        dlg.close();
      });
      dlg.addEventListener('click', (e) => { if (e.target.closest('button[data-etr-cancel]')) dlg.close(); });
      dlg.addEventListener('keydown', (e) => e.stopPropagation());
      dlg.addEventListener('close', () => { dlg.remove(); focusCommandLine(); done(out); });
      root.append(dlg);
      dlg.showModal();
    });
  }
  return { open };
}
