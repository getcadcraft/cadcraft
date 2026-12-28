/* SPDX-License-Identifier: Apache-2.0 */
/**
 * thumbnail-ui.js — the page side of the preview picture (0.12 ORS.19 step 1, lane pack; the format and readers are thumbnail.js).
 *
 *   capture()          Save calls it (save-ui.js beforeWrite): the picture of the canvas as it is, small, set on doc.previewImage for the writers;
 *                      with the setting off it clears it, so nothing is embedded. Never throws (a canvas the browser will not read gives no picture).
 *   showFiles(files?)  PREVIEWFILE: pick .dwg / .dxf files, see each one's saved picture, open the one you want. Files without a picture say so.
 * Setting: Settings › Files › "Save a preview picture in the file" (radio group ccPreview, on by default; localStorage cadcraft.savePreview).
 * Test hooks: dialog[data-pv] with [data-pv-item] [data-pv-img] [data-pv-open] [data-pv-close].
 */
import { fitSize, previewOf, previewOfFile } from './thumbnail.js';

const KEY = 'cadcraft.savePreview';

export function installThumbnailUi({ root, el, t, doc, canvases = [], picture = null, openFile = null, focusCommandLine = () => {}, win = window }) {
  const on = () => { try { return win.localStorage.getItem(KEY) !== 'off'; } catch { return true; } };
  const set = (v) => { try { win.localStorage.setItem(KEY, v ? 'on' : 'off'); } catch { /* a private window: this visit */ } };

  // the radio group in Settings (settings.inc)
  const dlg = document.querySelector('[data-app-settings]');
  if (dlg) {
    const paint = () => dlg.querySelectorAll('input[name="ccPreview"]').forEach((r) => { r.checked = r.value === (on() ? 'on' : 'off'); });
    paint();
    dlg.addEventListener('change', (e) => { if (e.target.name === 'ccPreview') set(e.target.value !== 'off'); });
    dlg.addEventListener('cc-settings-reset', () => { set(true); paint(); });
  }

  function capture({ force = false } = {}) {   // force: the SAVEAS dialog's Preview box ticked with the setting off (MW.1255)
    if (!force && !on()) { doc.previewImage = null; return null; }
    try {
      const src = picture?.() || canvases.find((c) => c && c.width > 0 && c.height > 0);   // picture(): the view at standard lineweight widths, when the screen's differ
      if (!src) { doc.previewImage = null; return null; }
      const { w, h } = fitSize(src.width, src.height, 256);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
      g.drawImage(src, 0, 0, w, h);
      const px = g.getImageData(0, 0, w, h).data;
      doc.previewImage = previewOf(px, w, h);
      return doc.previewImage;
    } catch { doc.previewImage = null; return null; }   // a tainted canvas, no 2d context, no memory: no picture, the save goes on
  }

  async function pickFiles() {
    return new Promise((resolve) => {
      const i = el('input', { type: 'file', multiple: true, accept: '.dwg,.dxf' });
      i.addEventListener('change', () => resolve([...i.files]));
      i.addEventListener('cancel', () => resolve([]));
      i.click();
    });
  }

  async function showFiles(given = null) {
    const files = given || await pickFiles();
    if (!files.length) return null;
    const items = [];
    for (const f of files) {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const img = previewOfFile(bytes, f.name);
      items.push({ file: f, img, url: img ? URL.createObjectURL(new Blob([img.bytes], { type: img.type })) : null });
    }
    return new Promise((done) => {
      let chosen = null;
      const body = el('div', { className: 'cc-ask-text', style: 'display:grid;grid-template-columns:repeat(auto-fill,minmax(14rem,1fr));gap:.75rem' },
        ...items.map((it) => el('div', { dataset: { pvItem: it.file.name } },
          it.url ? el('img', { src: it.url, alt: t('pv.alt', { file: it.file.name }), style: 'max-width:100%;border:1px solid var(--line,#999)', dataset: { pvImg: '' } }) : el('p', { className: 'cc-note', dataset: { pvNone: '' } }, t('pv.none')),
          el('p', { className: 'cc-note' }, it.file.name),
          el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { pvOpen: it.file.name }, onclick: () => { chosen = it.file; d.close(); } }, t('pv.open')))));
      const d = el('dialog', { className: 'cc-dialog cc-ask', 'aria-labelledby': 'cc-pv-h', dataset: { pv: '' } },
        el('div', { className: 'cc-plot-head dlg-head-cc' }, el('h2', { className: 'cc-h', id: 'cc-pv-h' }, t('pv.title'))), body,
        el('div', { className: 'cc-plot-foot dlg-foot-cc' }, el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { pvClose: '' }, onclick: () => d.close() }, t('pv.close'))));
      d.addEventListener('keydown', (e) => e.stopPropagation());
      d.addEventListener('close', async () => {
        for (const it of items) if (it.url) URL.revokeObjectURL(it.url);
        d.remove(); focusCommandLine();
        if (chosen && openFile) await openFile(chosen);
        done(chosen);
      });
      root.append(d);
      d.showModal();
    });
  }
  return { capture, showFiles, enabled: on };
}
