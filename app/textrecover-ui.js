/* SPDX-License-Identifier: Apache-2.0 */
/**
 * textrecover-ui.js — TXTRECOVER's review window (MW.868): the words found, unsure letters marked, each word editable, Accept or
 * Cancel. Not modal: zoom and pan keep working. A click on a row zooms to its lines and marks them (view.extraOverlay: never
 * saved, plotted or in Undo).
 *
 *   installTextRecoverUi({ root, doc, host, view, el, t, print, focusCommandLine }) → sets host.textRecover(result)
 */
import { applyRecover, madeWords } from './textrecover-cmd.js';

export const LOW = 0.6;   // a letter read with less confidence than this is marked

export function installTextRecoverUi({ root, doc, host, view, el, t, print, focusCommandLine }) {
  let marked = null, hooked = false, close = null;
  const hook = () => {
    if (hooked) return;
    hooked = true;
    const prev = view.extraOverlay;
    view.extraOverlay = (ctx, v) => {
      if (prev) prev(ctx, v);
      if (!marked) return;
      ctx.save();
      ctx.strokeStyle = '#d6336c'; ctx.lineWidth = 3; ctx.setLineDash([]);
      for (const id of marked) {
        const e = doc.get(id);
        if (!e) continue;
        ctx.beginPath();
        try { v.traceEntity(ctx, e); } catch { continue; }
        ctx.stroke();
      }
      ctx.restore();
    };
  };

  host.textRecover = (result) => {
    close?.();
    hook();
    const version = doc.version;
    const words = result.words.map((w) => ({ ...w, edited: w.text, take: true }));
    let sel = -1;

    const summary = el('p', { className: 'cc-note', dataset: { trSummary: '' } }, t('txtrec.review', { n: words.length }) + (result.capped ? ' ' + t('txtrec.capped.short', { n: result.looked }) : ''));
    const list = el('div', { className: 'cc-gc-list', dataset: { trList: '' } });
    const bOk = el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { trOk: '' } }, t('txtrec.accept'));
    const bClose = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { trCancel: '' } }, t('txtrec.cancel'));
    const buttons = () => { bOk.disabled = version !== doc.version || !words.some((w) => w.take && w.edited.trim()); };

    function zoomTo(w) {
      const c = Math.cos(w.rot), s = Math.sin(w.rot), width = Math.max(w.width, w.h);
      view.fitPoints([[0, -0.4], [width, -0.4], [width, 1.4], [0, 1.4]].map(([x, v]) => { const y = v * w.h; return { x: w.x + x * c - y * s, y: w.y + x * s + y * c }; }), 0.6);
    }
    function choose(i) {
      sel = i;
      marked = words[i].ids;
      zoomTo(words[i]);
      view.invalidate(false);
      list.querySelectorAll('[data-tr-item]').forEach((r, k) => r.classList.toggle('is-sel', k === i));
    }
    list.replaceChildren(...words.map((w, i) => {
      const tick = el('input', { type: 'checkbox', checked: true, 'aria-label': t('txtrec.tick', { n: i + 1 }), dataset: { trTick: String(i) } });
      tick.addEventListener('change', () => { w.take = tick.checked; buttons(); });
      const low = w.chars.filter((k) => k.ch !== ' ' && k.conf < LOW).length;
      const read = el('div', { className: 'cc-tr-read', dataset: { trRead: '' } }, ...w.chars.map((k) => (k.ch !== ' ' && k.conf < LOW ? el('mark', { dataset: { trLow: '' } }, k.ch) : el('span', {}, k.ch))));
      const input = el('input', { type: 'text', className: 'cc-input', value: w.text, autocomplete: 'off', spellcheck: false, 'aria-label': t('txtrec.text', { n: i + 1 }), dataset: { trText: String(i) } });
      input.addEventListener('input', () => { w.edited = input.value; buttons(); });
      input.addEventListener('focus', () => choose(i));
      const row = el('div', { className: 'cc-gc-item', dataset: { trItem: String(i) } }, tick, el('div', { className: 'cc-tr-word' }, read, input,
        ...(w.by === 'ocr' ? [el('span', { className: 'cc-note', dataset: { trOcr: '' } }, t('txtrec.ocr.mark', { pct: Math.round(w.conf * 100) }))] : []),
        ...(low ? [el('span', { className: 'cc-note' }, t('txtrec.unsure', { n: low }))] : [])));
      row.addEventListener('click', (e) => { if (e.target !== tick && e.target !== input) choose(i); });
      return row;
    }));

    const panel = el('div', { className: 'cc-geomclean cc-textrecover', role: 'dialog', 'aria-label': t('txtrec.title'), dataset: { textRecover: '' } },
      el('div', { className: 'cc-lw-head' }, el('strong', {}, t('txtrec.title'))), summary, list,
      el('p', { className: 'cc-note' }, t('txtrec.kept')),
      el('div', { className: 'cc-lf-actions' }, bOk, bClose));
    const off = doc.on((kind) => {   // the drawing changed after the reading: the list is old
      if ((kind !== 'change' && kind !== 'load') || version === doc.version) return;
      marked = null; view.invalidate(false);
      summary.textContent = t('txtrec.changed'); buttons();
    });
    close = () => { marked = null; view.invalidate(false); off(); panel.remove(); close = null; focusCommandLine(); };
    bClose.addEventListener('click', () => { close(); print(t('txtrec.cancelled')); });
    bOk.addEventListener('click', () => {
      if (version !== doc.version) return;
      off();
      const done = applyRecover(doc, words.filter((w) => w.take));
      close?.();
      print(madeWords(done));
      host.redraw?.();
    });
    panel.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); close?.(); print(t('txtrec.cancelled')); }
      else if (e.key === 'Enter' && e.target.matches('input[type="text"]') && !bOk.disabled) { e.preventDefault(); bOk.click(); }
      if (e.key !== 'F1') e.stopPropagation();
    });
    buttons();
    root.append(panel);
    (bOk.disabled ? bClose : bOk).focus();
  };
}
