/* SPDX-License-Identifier: Apache-2.0 */
/**
 * new-template-ui.js — the NEWTEMPLATE dialog and its words (0.16 MW.1111). Rules and store: new-template.js.
 *   installNewTemplateUi({ root, doc, host, el, t, print, ask, focusCommandLine, bytesOfDrawing })   sets host.newTemplate(what)
 *     what: 'dialog' (the small window) | 'use' | 'file' | 'none' | 'show'
 * "Use this drawing" keeps the open drawing as our own DWG; "Choose a file…" keeps a DWG or DXF as picked (read at every use).
 */
import { MAX_TEMPLATE_BYTES } from './new-template.js';
import { sniffDrawing } from './backupfile.js';

export function installNewTemplateUi({ root, doc, host, el, t, print, ask, focusCommandLine, bytesOfDrawing }) {
  const mb = (n) => (n / 1048576).toFixed(n < 10485760 ? 1 : 0);
  const infoText = (i) => (i ? t('newtemplate.info', { name: i.name, date: new Date(i.savedAt).toLocaleString(), objects: i.objects, layers: i.layers, size: mb(i.size) }) : t('newtemplate.none'));

  async function keep(bytes, name, format, counts) {
    const T = host.templates();
    let r = await T.saveTemplate(bytes, { name, format, ...counts });
    if (!r.ok && r.why === 'exists') {
      const k = await ask({ title: t('newtemplate.replace.title'), text: t('newtemplate.replace.text', { old: r.current.name, name }), buttons: [['cancel', t('newtemplate.cancel'), 'btn-line'], ['replace', t('newtemplate.replace.yes'), 'btn-plot']] });
      if (k !== 'replace') { print(t('newtemplate.kept.old', { name: r.current.name })); return false; }
      r = await T.saveTemplate(bytes, { name, format, ...counts, replace: true });
    }
    if (r.ok) { print(t('newtemplate.saved', { name })); return true; }
    if (r.why === 'size') print(t('newtemplate.toobig', { size: mb(r.size), max: mb(MAX_TEMPLATE_BYTES) }));
    else if (r.why === 'empty') print(t('newtemplate.empty'));
    else print(t('newtemplate.storefail', { why: r.error || '' }));
    return false;
  }

  async function useThis() {
    let bytes;
    try { bytes = await bytesOfDrawing(); } catch (err) { print(t('newtemplate.storefail', { why: err?.message || '' })); return false; }
    return keep(bytes, doc.meta.name || 'Drawing1', 'dwg', { objects: doc.count(), layers: doc.layers.size });
  }

  function pickFile() {
    return new Promise((resolve) => {
      const inp = el('input', { type: 'file', accept: '.dwg,.dxf,.dwt,.cbor', className: 'visually-hidden', tabIndex: -1, 'aria-hidden': 'true', dataset: { newtemplateFile: '' } });
      inp.addEventListener('change', () => { const f = inp.files[0] || null; inp.remove(); resolve(f); });
      inp.addEventListener('cancel', () => { inp.remove(); resolve(null); });
      root.append(inp); inp.click();
    });
  }
  async function chooseFile() {
    const f = await pickFile();
    if (!f) return false;
    if (f.size > MAX_TEMPLATE_BYTES) { print(t('newtemplate.toobig', { size: mb(f.size), max: mb(MAX_TEMPLATE_BYTES) })); return false; }
    const bytes = new Uint8Array(await f.arrayBuffer());
    const ext = (f.name.match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase();
    let kind = ext === 'dwg' || ext === 'dxf' ? ext : ext === 'cbor' ? 'dxf' : sniffDrawing(bytes.subarray(0, 32768));
    if (kind === 'cbor') kind = 'dxf';
    if (ext === 'dwt') { kind = sniffDrawing(bytes.subarray(0, 32768)); if (kind === 'cbor') kind = 'dxf'; }
    if (kind !== 'dwg' && kind !== 'dxf') { print(t('newtemplate.wrongtype', { file: f.name })); return false; }
    let counts = { objects: 0, layers: 0 };
    try { const { drawing } = await host.readDrawingFile(new File([bytes], f.name), kind); counts = { objects: drawing.entities?.length || 0, layers: drawing.layers?.length || 0 }; }
    catch (err) { print(t('newtemplate.unreadablefile', { file: f.name, why: err?.message || String(err) })); return false; }
    return keep(bytes, f.name.replace(/\.[^.]+$/, ''), kind, counts);
  }
  async function noTemplate() {
    if (!host.templates().templateInfo()) { print(t('newtemplate.none')); return; }
    await host.templates().clearTemplate();
    print(t('newtemplate.cleared'));
  }

  function dialog() {
    return new Promise((done) => {
      const info = el('p', { className: 'cc-ask-text', role: 'status', 'aria-live': 'polite', dataset: { ntInfo: '' } });
      const refresh = () => { let i = null; try { i = host.templates().templateInfo(); } catch { /* no store here */ } info.textContent = infoText(i); noneBtn.disabled = !i; };
      const b = (key, label, cls, fn, title) => el('button', { type: 'button', className: cls + ' btn-sm-cc', dataset: { ntAct: key }, title: title || label, onclick: async () => { await fn(); refresh(); } }, label);
      const noneBtn = b('none', t('newtemplate.btn.none'), 'btn-line', noTemplate, t('newtemplate.btn.none.title'));
      const dlg = el('dialog', { className: 'cc-dialog cc-ask', 'aria-labelledby': 'cc-nt-h', dataset: { newTemplate: '' } },
        el('div', { className: 'cc-plot-head dlg-head-cc' }, el('h2', { className: 'cc-h', id: 'cc-nt-h' }, t('newtemplate.title'))),
        el('p', { className: 'cc-note' }, t('newtemplate.about')),
        info,
        el('p', { className: 'cc-note' }, t('newtemplate.policies')),
        el('div', { className: 'cc-plot-foot dlg-foot-cc' },
          b('use', t('newtemplate.btn.use'), 'btn-plot', useThis, t('newtemplate.btn.use.title')),
          b('file', t('newtemplate.btn.file'), 'btn-line', chooseFile, t('newtemplate.btn.file.title')),
          noneBtn,
          el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { ntAct: 'close' }, onclick: () => dlg.close() }, t('newtemplate.btn.close'))));
      dlg.addEventListener('keydown', (ev) => ev.stopPropagation());
      dlg.addEventListener('close', () => { dlg.remove(); focusCommandLine(); done(); });
      refresh();
      root.append(dlg);
      dlg.showModal();
    });
  }

  host.newTemplate = async (what = 'dialog') => {
    try {
      host.templates();   // no IndexedDB here (a private window): said in words, nothing else changes
    } catch (err) { print(t('newtemplate.storefail', { why: err?.message || '' })); return; }
    if (what === 'use') await useThis();
    else if (what === 'file') await chooseFile();
    else if (what === 'none') await noTemplate();
    else if (what === 'show') { let i = null; try { i = host.templates().templateInfo(); } catch { /* none */ } print(infoText(i)); }
    else await dialog();
  };
}
