/* SPDX-License-Identifier: Apache-2.0 */
/**
 * compare-file-ui.js — the bar of Compare with a file (MW.230; COMPAREFILE): the open drawing against a DWG or DXF picked from
 * disk. Unchanged objects turn gray, the differences are drawn over them (view.js `compareMarks`), Previous / Next go from change
 * to change, Side by side shows the other file read-only in a second pane that pans and zooms with this one, and Close puts
 * everything back. The compare writes nothing into the drawing; only "Clouds round changes" does (compare-clouds.js).
 * Text through t(); the file's name only through el() text nodes.
 *
 *   openCompareBar({ stage, el, t, doc, view, print, other: Doc, otherName, otherIs, result, blocks: { a, b },
 *                    words(), clouds(gapText), gapText, onPanes(), onClose() }) → { close({ dropped }), side(on) }
 */
import { fileSides, fileMarks } from './compare-file.js';
import { changeItems, textSize } from './compare-clouds.js';

const FILTER = 'grayscale(1) opacity(.45)';

export function openCompareBar(o) {
  const { stage, el, t, doc, view, print, other, otherName, otherIs, result, blocks } = o;
  const marks = fileMarks(result, blocks.a, blocks.b, otherIs);
  const sides = fileSides(result, otherIs);
  let at = -1, atSpace = null, before = null, closed = false;

  const spaceName = () => (doc.layout ? doc.layout.name : '');
  const items = () => changeItems(result.spaces.find((s) => s.name === spaceName()), blocks.a, blocks.b)
    .sort((p, q) => q.box.maxY - p.box.maxY || p.box.minX - q.box.minX);   // reading order: top to bottom, left to right

  function go(step) {
    const list = items();
    if (!list.length) { where.textContent = t('cmpf.none_here'); return; }
    if (atSpace !== spaceName()) { at = -1; atSpace = spaceName(); }
    at = at < 0 ? (step > 0 ? 0 : list.length - 1) : (at + step + list.length) % list.length;
    const b = list[at].box, pad = Math.max((b.maxX - b.minX) * 0.5, (b.maxY - b.minY) * 0.5, textSize(doc) * 4);
    view.fit({ minX: b.minX - pad, minY: b.minY - pad, maxX: b.maxX + pad, maxY: b.maxY + pad }, 1);
    where.textContent = t('cmpf.position', { i: at + 1, n: list.length });
  }

  // ---- side by side: a second pane showing the other file; it is never the active pane (view.js `cmp`), so it stays read-only
  let paneDocBefore = null;
  function side(on, dropped = false) {
    if (on === !!before) return;
    if (on) {
      if (view.entered) return;
      view.syncPane();
      before = { panes: view.panes ? view.paneState() : null, linked: view.linked, zoom: view.zoom };
      view.cmpSaved = before.panes;
      if (view.panes) view.setPanes('single');
      paneDocBefore = view.paneDoc;
      view.paneDoc = (p) => p.cmp || paneDocBefore(p);
      const mine = { space: doc.space, ...view.vs, doc: null };
      view.setPanes('2v', { list: [mine, { ...mine, space: other.model, cmp: other }], active: 0 });
      view.linked = true;
      view.zoom = before.zoom / 2;   // half the width: what was on screen still fits
    } else {
      view.setPanes('single');
      view.paneDoc = paneDocBefore;
      view.linked = before.linked;
      if (!dropped) { view.zoom = before.zoom; if (before.panes) view.restorePanes(before.panes); }   // another drawing came in: its own view
      view.cmpSaved = null;
      before = null;
    }
    sideBtn.setAttribute('aria-pressed', String(!!before));   // the pressed look comes from this alone (site.css); the bar has no rule of its own
    view.invalidate(true);
    o.onPanes?.();
  }

  function close({ dropped = false } = {}) {
    if (closed) return;
    closed = true;
    side(false, dropped === true);
    view.compareMarks = null;
    view.base.style.filter = '';
    bar.remove();
    view.invalidate(true);
    o.onClose?.();
  }

  const btn = (act, label, fn, cls = 'btn-line') => el('button', { type: 'button', className: cls + ' btn-sm-cc', dataset: { cmpf: act }, onclick: fn }, label);
  const chip = (kind, key, n) => el('li', { className: 'is-' + kind, dataset: { cmpfTotal: kind } }, el('span', { className: 'cc-hist-chip', 'aria-hidden': 'true' }), t(key, { n }));
  const where = el('span', { className: 'cc-cmpbar-where', role: 'status', 'aria-live': 'polite' });
  const gap = el('input', { type: 'text', className: 'cc-input cc-cmpbar-gap', id: 'cc-cmpf-gap', value: o.gapText, autocomplete: 'off', inputMode: 'decimal' });
  const sideBtn = btn('side', t('cmpf.side'), () => side(!before));
  sideBtn.setAttribute('aria-pressed', 'false');
  const bar = el('section', { className: 'cc-cmpbar', 'aria-label': t('cmpf.bar') },
    el('strong', { className: 'cc-cmpbar-title' }, t(otherIs === 'newer' ? 'cmpf.title.newer' : 'cmpf.title.older', { name: otherName })),
    el('ul', { className: 'cc-hist-legend' }, chip('added', 'cmpf.here', sides.here), chip('removed', 'cmpf.there', sides.there),
      chip('changed', 'cmpf.changed', sides.changed), chip('same', 'cmpf.same', sides.same)),
    el('div', { className: 'cc-cmpbar-row' },
      btn('prev', t('cmpf.prev'), () => go(-1)), btn('next', t('cmpf.next'), () => go(1)), where, sideBtn,
      el('span', { className: 'cc-cmpbar-clouds' }, el('label', { htmlFor: 'cc-cmpf-gap' }, t('cmpf.gap')), gap,
        btn('clouds', t('cmpf.clouds'), () => o.clouds(gap.value))),
      btn('words', t('hist.words'), () => o.words()),
      o.review ? btn('review', t('rev.btn'), () => o.review()) : null,   // MW.449
      btn('close', t('cmpf.close'), () => close(), 'btn-plot')));
  stage.append(bar);
  view.compareMarks = marks;
  view.base.style.filter = FILTER;
  view.invalidate(true);
  if (!sides.here && !sides.there && !sides.changed) print(t('cmpf.identical'));
  return { close, side: (on) => side(!!on) };
}
