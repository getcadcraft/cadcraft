/* SPDX-License-Identifier: Apache-2.0 */
/**
 * view-page.js: the light viewer for a prerendered view folder (MW.1198). Imports nothing from the editor: it shows what
 * `cadcraft prerender` wrote (view.json, <n>.png, <n>.svg, <n>.snap.json), so a phone or a plain page needs no drawing engine.
 *
 *   mountView(box, base, words, { fetchFn })  -> { select(n), views, destroy() }
 *      box    an element to fill;   base  the address of the view folder, with a trailing slash;
 *      words  { fit, zoom_in, … } the `view.*` keys of the language file (missing ones fall back to English in htmlpage-viewer.js)
 *   cleanSvgTree(root)  removes script, foreignObject and the like, every on* attribute and every link that leaves the file; false when the root is not <svg>
 *   svgFromText(text, DOMParserClass)  -> an <svg> element ready to put in the page, or throws
 *
 * Order for a view: the small PNG is shown at once, scaled to the box; the SVG is fetched as text, parsed as image/svg+xml, cleaned and
 * put in the page (it is never put in as markup text of the page); then the pan, zoom, layer list and measure of htmlpage-viewer.js
 * (the same code the saved web page carries) take over and the PNG is taken away.
 */
import { viewerKit } from './htmlpage-viewer.js';

const BAD_TAGS = new Set(['script', 'foreignobject', 'iframe', 'object', 'embed', 'animate', 'animatetransform', 'animatemotion', 'set', 'a', 'style', 'link', 'meta', 'image', 'use', 'audio', 'video', 'canvas']);

/** Cleans an element tree in place (works on any node with nodeType, localName, attributes, childNodes, removeAttribute and removeChild). → count of things removed */
export function cleanSvgTree(node) {
  let removed = 0;
  const strip = (k) => {
    for (const a of Array.from(k.attributes || [])) {
      const n = String(a.name).toLowerCase(), v = String(a.value || '').trim().toLowerCase();
      const link = n === 'href' || n.endsWith(':href');
      if (n.startsWith('on') || (link && !v.startsWith('#')) || (n === 'style' && /url\s*\(|expression|javascript:|@import/.test(v)) || /javascript:/.test(v)) { k.removeAttribute(a.name); removed++; }
    }
  };
  if (node.nodeType === 1) strip(node);
  const kids = Array.from(node.childNodes || []);
  for (const k of kids) {
    if (k.nodeType === 1) {
      if (BAD_TAGS.has(String(k.localName || k.nodeName || '').toLowerCase())) { node.removeChild(k); removed++; continue; }
      removed += cleanSvgTree(k);
    } else if (k.nodeType !== 3 && k.nodeType !== 4) { node.removeChild(k); removed++; }   // comments, processing instructions
  }
  return removed;
}

export function svgFromText(text, Parser = globalThis.DOMParser) {
  const doc = new Parser().parseFromString(text, 'image/svg+xml');
  const root = doc.documentElement;
  if (!root || String(root.localName || root.nodeName).toLowerCase() !== 'svg' || (doc.getElementsByTagName && doc.getElementsByTagName('parsererror').length)) throw new Error('not an SVG file');   // i18n-ignore: English fallback for a page that gives no words, or a technical reason
  const removed = cleanSvgTree(root);
  root.__removed = removed;
  return root;
}

const LABELS = { fit: 'fit', zoomIn: 'zoom_in', zoomOut: 'zoom_out', measure: 'measure', layers: 'layers', all: 'all', none: 'none', pickFirst: 'pick_first', pickSecond: 'pick_second', distance: 'distance', units: 'units', scale: 'scale', mixed: 'mixed', pictures: 'pictures', cap: 'cap', made: 'made' };
const labelsFrom = (words) => { const o = {}; for (const [k, w] of Object.entries(LABELS)) if (words && typeof words[w] === 'string') o[k] = words[w]; return o; };
const say = (s, o) => String(s).replace(/\{(\w+)\}/g, (m, k) => (o && k in o ? String(o[k]) : m));

export async function mountView(box, base, words = {}, { fetchFn = (u) => fetch(u) } = {}) {
  const doc = box.ownerDocument, kit = viewerKit();
  const W = (k, d) => (typeof words[k] === 'string' ? words[k] : d);
  const el = (tag, attrs, text) => { const e = doc.createElement(tag); if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; return e; };
  const t0 = performance.now();
  box.classList.add('vp'); box.textContent = ''; box.dataset.state = 'loading';
  const fail = (why) => { box.textContent = ''; box.dataset.state = 'error'; const p = el('p', { class: 'vp-error', role: 'alert' }, say(W('failed', 'This view could not be shown: {why}'), { why })); box.appendChild(p); };   // i18n-ignore: English fallback for a page that gives no words, or a technical reason
  let view;
  try {
    const r = await fetchFn(base + 'view.json');
    if (!r.ok) throw new Error('view.json ' + r.status);
    view = await r.json();
    if (view.format !== 'cadcraft-view' || !Array.isArray(view.views) || !view.views.length) throw new Error('not a view folder');   // i18n-ignore: English fallback for a page that gives no words, or a technical reason
  } catch (e) { fail(e.message); return null; }
  const file = (n) => { if (!/^[A-Za-z0-9._-]{1,64}$/.test(String(n))) throw new Error('bad file name'); return base + n; };   // i18n-ignore: English fallback for a page that gives no words, or a technical reason
  const tabs = el('div', { class: 'vp-tabs', role: 'tablist', 'aria-label': W('tabs', 'Sheets') });
  const body = el('div', { class: 'vp-body' });
  if (view.views.length > 1) box.appendChild(tabs);
  box.appendChild(body);
  const state = new Map();   // n → { root, booted, tab }
  let current = null;

  const tabButtons = view.views.map((v) => {
    const b = el('button', { type: 'button', role: 'tab', class: 'vp-tab', 'aria-selected': 'false', tabindex: '-1', 'data-view': String(v.n) }, v.name);   // textContent: a layout name is the drawing's own text
    b.addEventListener('click', () => select(v.n));
    b.addEventListener('keydown', (e) => {
      const i = view.views.findIndex((x) => x.n === v.n), j = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : -1;
      if (j >= 0 && j < view.views.length) { e.preventDefault(); select(view.views[j].n); tabButtons[j].focus(); }
    });
    tabs.appendChild(b);
    return b;
  });

  async function select(n) {
    const v = view.views.find((x) => x.n === n);
    if (!v || current === n) return;
    if (current != null) { const c = state.get(current); c.root.remove(); }
    current = n;
    tabButtons.forEach((b, i) => { const on = view.views[i].n === n; b.setAttribute('aria-selected', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; });
    let s = state.get(n);
    if (s) {
      body.appendChild(s.root); box.dataset.state = s.booted ? 'vector' : 'png'; box.dataset.view = String(n);
      if (s.finish) { const f = s.finish; s.finish = null; f(); } else if (s.booted) window.dispatchEvent(new Event('resize'));
      return;
    }
    s = { root: el('div', { class: 'vp-view' }), booted: false };
    state.set(n, s);
    body.appendChild(s.root);
    box.dataset.view = String(n);
    // 1. the small picture, at once
    const stage = el('div', { id: 'cc-stage', class: 'vp-stage-early' });
    const img = el('img', { class: 'vp-pic', alt: v.name, width: String(v.pixels?.[0] || ''), height: String(v.pixels?.[1] || '') });
    img.src = file(v.png);
    stage.appendChild(img);
    const note = el('div', { class: 'vp-note', role: 'status' }, W('loading_vector', 'Loading the vector view…'));   // i18n-ignore: English fallback for a page that gives no words, or a technical reason
    stage.appendChild(note);
    s.root.appendChild(stage);
    box.dataset.state = 'png';
    const tp = performance.now();
    if (img.complete) box.dataset.pngMs = '0'; else img.addEventListener('load', () => { box.dataset.pngMs = String(Math.round(performance.now() - tp)); }, { once: true });
    // 2. the vector view
    try {
      const [sr, pr] = await Promise.all([fetchFn(file(v.svg)), v.snap ? fetchFn(file(v.snap)) : Promise.resolve(null)]);
      if (!sr.ok) throw new Error(v.svg + ' ' + sr.status);
      const svgEl = svgFromText(await sr.text());
      const snap = pr && pr.ok ? await pr.json() : { pts: [], capped: false, total: 0 };
      // the page structure htmlpage-viewer.js boots on
      const root = s.root;
      root.textContent = '';
      const bar = el('div', { id: 'cc-bar', role: 'toolbar' });
      bar.appendChild(el('span', { id: 'cc-read', role: 'status', 'aria-live': 'polite' }));
      const main = el('div', { id: 'cc-main' });
      const st = el('div', { id: 'cc-stage' });
      const imported = doc.importNode(svgEl, true);
      imported.setAttribute('id', 'cc-svg'); imported.removeAttribute('width'); imported.removeAttribute('height');
      imported.setAttribute('preserveAspectRatio', 'xMidYMid meet'); imported.setAttribute('role', 'img'); imported.setAttribute('aria-label', v.name);
      imported.appendChild(doc.createElementNS('http://www.w3.org/2000/svg', 'g')).setAttribute('id', 'cc-over');
      st.appendChild(imported);
      main.append(st, el('aside', { id: 'cc-layers' }));
      const foot = el('div', { id: 'cc-foot' });
      const data = el('script', { type: 'application/json', id: 'cc-data' });
      data.textContent = JSON.stringify({ v: 1, name: view.name, date: String(view.made || '').slice(0, 10), units: view.units || '', scale: v.scale || '', mixed: !!v.mixed, mmPerUnit: v.mmPerUnit || 1, sheet: { w: v.w, h: v.h }, layers: v.layers.map((l) => l.name), snap: snap.pts, snapN: snap.pts.length / 3, snapCap: !!snap.capped, leftOut: { pictures: v.pictures || 0 }, labels: labelsFrom(words) }).replace(/</g, '\\u003c');
      root.append(bar, main, foot, data);
      // the viewer finds its parts by id, so it boots only while this view is the one in the page (another tab may have been picked meanwhile)
      const finish = () => {
        kit.boot();
        s.booted = true;
        box.dataset.state = 'vector'; box.dataset.vectorMs = String(Math.round(performance.now() - t0)); box.dataset.removed = String(svgEl.__removed || 0);
        data.remove();
      };
      if (current === n) finish(); else s.finish = finish;
    } catch (e) {
      note.textContent = say(W('failed', 'This view could not be shown: {why}'), { why: e.message });   // i18n-ignore: English fallback for a page that gives no words, or a technical reason
      note.setAttribute('role', 'alert'); box.dataset.state = 'png-only';
    }
  }
  await select(view.views[0].n);
  return { select, views: view.views, view, destroy() { box.textContent = ''; } };
}
