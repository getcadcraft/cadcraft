/* SPDX-License-Identifier: Apache-2.0 */
/**
 * dim-rebuild-ui.js — DIMREBUILD's window (MW.155): the list to check before anything changes. Not modal: zoom and pan keep
 * working. A click on a row zooms to its loose pieces and marks them (view.extraOverlay: never saved, plotted or in Undo).
 *
 *   installDimRebuildUi({ root, doc, host, view, el, t, print, focusCommandLine }) → sets host.dimRebuild(ids)
 */
import { listStyles } from './dimstyles.js';
import { layerForNew } from './kind-layers.js';
import { textCorners } from './geom.js';
import { doubtAt } from './dim-rebuild.js';
import { typedNumber } from './decimalcomma.js';
import { scanLoose, applyRebuild, keepsText, summary, scaleWords, rowWords, madeWords, piecesLayer, sizeWords } from './dim-rebuild-cmd.js';

export function installDimRebuildUi({ root, doc, host, view, el, t, print, focusCommandLine }) {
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
        if (e.type === 'text') textCorners(e).map((p) => v.toScreen(p.x, p.y)).forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))), ctx.closePath();
        else try { v.traceEntity(ctx, e); } catch { /* not drawable */ }
        ctx.stroke();
      }
      ctx.restore();
    };
  };

  function zoomTo(ids) {
    const pts = [];
    for (const id of ids) {
      const e = doc.get(id);
      if (!e) continue;
      if (e.type === 'line') pts.push({ x: e.x1, y: e.y1 }, { x: e.x2, y: e.y2 });
      else if (e.type === 'text') pts.push(...textCorners(e));
      else if (e.type === 'hatch') for (const l of e.loops) for (let i = 0; i + 1 < l.length; i += 2) pts.push({ x: l[i], y: l[i + 1] });
      else if (e.pts) pts.push(...e.pts);
    }
    if (!pts.length) return;
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    for (const p of pts) { a = Math.min(a, p.x); b = Math.min(b, p.y); c = Math.max(c, p.x); d = Math.max(d, p.y); }
    view.fitPoints([{ x: a, y: b }, { x: c, y: d }], 0.6);
  }

  host.dimRebuild = (ids) => {
    close?.();
    hook();
    let result = scanLoose(doc, ids);
    let version = doc.version, sel = -1;
    let scale = result.scale || 1;
    let ticked = new Set();
    const tickClean = () => { ticked = new Set(result.finds.map((f, i) => (doubtAt(f, scale) ? -1 : i)).filter((i) => i >= 0)); };
    tickClean();

    const head = el('p', { className: 'cc-note', dataset: { drSummary: '' } });
    const scaleIn = el('input', { type: 'text', inputMode: 'decimal', className: 'cc-input', autocomplete: 'off', value: String(Number(scale.toPrecision(7))), dataset: { drScale: '' } });
    const scaleNote = el('p', { className: 'cc-note', dataset: { drScaleNote: '' } });
    const list = el('div', { className: 'cc-gc-list', role: 'listbox', tabIndex: 0, 'aria-label': t('dimreb.title'), dataset: { drList: '' } });
    const styles = listStyles(doc).sort((a, b) => Number(b.current) - Number(a.current));
    const styleSel = el('select', { className: 'cc-select', dataset: { drStyle: '' } }, ...styles.map((s) => el('option', { value: s.name }, s.name)));
    const sizeNote = el('p', { className: 'cc-note', dataset: { drSizeNote: '' } });
    const layerIn = el('input', { type: 'text', className: 'cc-input', autocomplete: 'off', value: layerForNew(doc, 'dimension'), dataset: { drLayer: '' } });
    layerIn.setAttribute('list', 'cc-dr-layers');
    const layers = el('datalist', { id: 'cc-dr-layers' }, ...[...doc.layers.keys()].map((n) => el('option', { value: n })));
    const piecesSel = el('select', { className: 'cc-select', dataset: { drPieces: '' } }, el('option', { value: 'delete' }, t('dimreb.pieces.delete')), el('option', { value: 'move' }, t('dimreb.pieces.move')));
    const piecesNote = el('p', { className: 'cc-note', dataset: { drPiecesNote: '' } });
    const bOk = el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { drOk: '' } }, t('dimreb.ok'));
    const bClose = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { drCancel: '' } }, t('dimreb.cancel'));

    const scaleOk = () => Number.isFinite(scale) && scale > 0;
    const buttons = () => { bOk.disabled = !ticked.size || !scaleOk() || version !== doc.version; };
    function notes() {
      head.textContent = summary(result, scale) + (result.stats.capped ? ' ' + t('dimreb.capped', { n: result.stats.looked }) : '');
      scaleNote.textContent = scaleOk() ? scaleWords(scale) : t('dimreb.scale.bad');
      sizeNote.textContent = sizeWords(doc, result, styleSel.value);
      const names = [...new Set(result.finds.map(piecesLayer))];
      piecesNote.textContent = piecesSel.value === 'move' && names.length ? t('dimreb.pieces.note', { layers: names.join(', ') }) : '';
    }
    function render() {
      list.replaceChildren(...result.finds.map((f, i) => {
        const doubt = scaleOk() ? doubtAt(f, scale) : null;
        const tick = el('input', { type: 'checkbox', checked: ticked.has(i), tabIndex: -1, 'aria-label': t('dimreb.tick', { n: i + 1 }), dataset: { drTick: String(i) } });
        tick.addEventListener('click', (e) => e.stopPropagation());
        tick.addEventListener('change', () => { if (tick.checked) ticked.add(i); else ticked.delete(i); buttons(); });
        const words = [el('span', {}, rowWords(f, scale))];
        if (doubt) words.push(el('span', { className: 'cc-note', dataset: { drDoubt: doubt } }, ' · ' + t('dimreb.doubt.' + doubt)));
        if (scaleOk() && keepsText(f, scale)) words.push(el('span', { className: 'cc-note', dataset: { drKept: '' } }, ' · ' + t('dimreb.kept')));
        const row = el('div', { role: 'option', className: 'cc-gc-item' + (i === sel ? ' is-sel' : ''), 'aria-selected': String(i === sel), dataset: { drItem: String(i), drKind: f.kind } }, tick, el('span', {}, ...words));
        row.addEventListener('click', () => choose(i));
        return row;
      }));
      list.querySelector('.is-sel')?.scrollIntoView({ block: 'nearest' });
      notes(); buttons();
    }
    function choose(i) {
      sel = i;
      marked = result.finds[i]?.pieces || null;
      if (marked) zoomTo(marked);
      view.invalidate(false); render();
    }
    scaleIn.addEventListener('input', () => { scale = typedNumber(scaleIn.value); if (scaleOk()) tickClean(); else ticked.clear(); render(); });
    piecesSel.addEventListener('change', notes);
    styleSel.addEventListener('change', notes);
    list.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (result.finds.length) choose(Math.max(0, Math.min(result.finds.length - 1, sel + (e.key === 'ArrowDown' ? 1 : -1)))); }
      else if (e.key === ' ' && sel >= 0) { e.preventDefault(); if (ticked.has(sel)) ticked.delete(sel); else ticked.add(sel); render(); list.focus(); }
    });

    const panel = el('div', { className: 'cc-geomclean cc-dimrebuild', role: 'dialog', 'aria-label': t('dimreb.title'), dataset: { dimRebuild: '' } },
      el('div', { className: 'cc-lw-head' }, el('strong', {}, t('dimreb.title'))),
      head,
      el('div', { className: 'cc-dr-field' }, el('label', {}, t('dimreb.scale.label'), ' ', scaleIn)),
      scaleNote, list,
      el('div', { className: 'cc-dr-field' }, el('label', {}, t('dimreb.style.label'), ' ', styleSel)),
      sizeNote,
      el('div', { className: 'cc-dr-field' }, el('label', {}, t('dimreb.layer.label'), ' ', layerIn), layers),
      el('div', { className: 'cc-dr-field' }, el('label', {}, t('dimreb.pieces.label'), ' ', piecesSel)),
      piecesNote,
      el('div', { className: 'cc-lf-actions' }, bOk, bClose));
    const off = doc.on((kind) => {   // the drawing changed after the look: the list is old
      if ((kind !== 'change' && kind !== 'load') || version === doc.version) return;
      marked = null; view.invalidate(false);
      head.textContent = t('dimreb.stale'); bOk.disabled = true;
    });
    close = () => {
      marked = null; view.invalidate(false); off(); panel.remove(); close = null; focusCommandLine();
    };
    bClose.addEventListener('click', () => close());
    bOk.addEventListener('click', () => {
      if (version !== doc.version) return;
      const done = applyRebuild(doc, result, { picked: ticked, style: styleSel.value, layer: layerIn.value.trim().replace(/[<>/\\":;?*|=`]/g, '') || undefined, scale, pieces: piecesSel.value });
      close?.();
      host.setSelection(new Set());
      print(madeWords(done));
      host.redraw?.();
    });
    panel.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); close?.(); }
      if (e.key !== 'F1') e.stopPropagation();
    });
    print(summary(result, scale));
    render();
    root.append(panel);
    (result.finds.length ? list : bClose).focus();
  };
}
