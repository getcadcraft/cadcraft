/* SPDX-License-Identifier: Apache-2.0 */
/**
 * script-record-ui.js — RECORD on screen (PY.7; the recorder is script-record.js): while it records, a sign over the drawing
 * with the count and a Stop button; when it stops, the script in a dialog with Copy and Save as .py.
 *
 *   installScriptRecordUi({ root, stage, doc, engine, host, el, t, print, download, focusCommandLine })
 *     sets host.recordingUi = { started(script), changed(script), stopped(script) }
 */
const fileName = (doc) => (String(doc.meta.name || 'drawing').replace(/\.(dwg|dxf)$/i, '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_').slice(0, 80) || 'drawing') + '.py';

export function installScriptRecordUi({ root, stage, doc, engine, host, el, t, print, download, focusCommandLine }) {
  const count = el('span', { dataset: { recCount: '' } });
  const stop = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { recStop: '' }, onclick: () => { engine.run('RECORD'); focusCommandLine(); } }, t('record.stop'));
  const sign = el('div', { className: 'cc-rec', role: 'status', hidden: true, dataset: { recSign: '' } },
    el('i', { className: 'bi bi-record-circle-fill', 'aria-hidden': 'true' }), count, stop);
  stage.append(sign);
  const show = (s) => { const n = t('record.sign', { calls: s.calls, skipped: s.skipped }); if (count.textContent !== n) count.textContent = n; };

  function dialog(s) {
    const area = el('textarea', { className: 'cc-input cc-rec-text', readOnly: true, rows: 16, spellcheck: false, 'aria-label': t('record.title'), dataset: { recText: '' } });
    area.value = s.text;
    const note = el('p', { className: 'cc-note', role: 'status', 'aria-live': 'polite', dataset: { recNote: '' } },
      t('record.summary', { calls: s.calls, skipped: s.skipped }) + (s.older ? ' ' + t('record.older') : ''));
    const btn = (key, label, fn) => el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { recAct: key }, onclick: fn }, label);
    const copy = async () => {
      try { await navigator.clipboard.writeText(s.text); note.textContent = t('record.copied'); }
      catch { area.focus(); area.select(); note.textContent = t('record.copy_failed'); }
    };
    const save = () => { const name = fileName(doc); download(name, s.text, 'text/x-python'); print(t('record.saved', { name })); };
    const dlg = el('dialog', { className: 'cc-dialog cc-ask cc-rec-dlg', 'aria-labelledby': 'cc-rec-title', dataset: { recScript: '' } },
      el('div', { className: 'cc-plot-head dlg-head-cc' }, el('h2', { className: 'cc-h', id: 'cc-rec-title' }, t('record.title'))),
      el('div', { className: 'cc-rec-body' }, note, area),
      el('div', { className: 'cc-plot-foot dlg-foot-cc' }, btn('copy', t('record.copy'), copy), btn('save', t('record.save'), save), btn('close', t('record.close'), () => dlg.close())));
    dlg.addEventListener('keydown', (e) => e.stopPropagation());
    dlg.addEventListener('close', () => { dlg.remove(); focusCommandLine(); });
    root.append(dlg);
    dlg.showModal();
  }

  host.recordingUi = {
    started: (s) => { show(s); sign.hidden = false; },
    changed: show,
    // after the command that stopped it has ended, so the dialog takes the focus last
    stopped: (s) => { sign.hidden = true; setTimeout(() => dialog(s), 0); },
  };
}
