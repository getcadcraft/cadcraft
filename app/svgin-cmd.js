/* SPDX-License-Identifier: Apache-2.0 */
/**
 * svgin-cmd.js — SVGIN (MW.310): an SVG drawing as objects you can edit. The reader is svgread.js, the objects are svgin.js.
 *   SVGIN   choose the file (or it comes from Open / drag and drop), a dialog (the size found in the file, a width or a scale, loose objects or one
 *           block named after the file, the groups of the file as layers), then the click where its lower-left corner goes. One undo step.
 * A zipped SVG (.svgz) opens the same way. DOM-free except the file picker and askDialog().
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { parseLength, mmPerDrawingUnit } from './units.js';
import { readSvg, MAX_BYTES } from './svgread.js';
import { sizeOf, scaleFor, placeSvg, cleanBlockName } from './svgin.js';

const def = commandRegistry.add;
const num = (v) => String(Math.round(Number(v) * 1e4) / 1e4);
const mmOf = (doc) => mmPerDrawingUnit(doc.meta?.lunits, doc.meta?.units) || 1;
const UNIT_WORD = { millimeters: 'mm', centimeters: 'cm', meters: 'm', inches: 'in', feet: 'ft', ussurveyfeet: 'US ft', yards: 'yd', kilometers: 'km', miles: 'mi' };

/** The text of an SVG file's bytes (a zipped one is unzipped first). Throws Error('svg.big' | 'svg.read'). */
export async function svgTextOf(bytes) {
  const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (u.length > MAX_BYTES) throw new Error('svg.big');
  let raw = u;
  if (u.length > 2 && u[0] === 0x1f && u[1] === 0x8b) {
    try {
      const ds = new DecompressionStream('gzip'), w = ds.writable.getWriter();
      w.write(u).catch(() => {}); w.close().catch(() => {});
      const chunks = []; let n = 0;
      const r = ds.readable.getReader();
      for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > MAX_BYTES) throw new Error('svg.big'); chunks.push(value); }
      raw = new Uint8Array(n); let o = 0; for (const c of chunks) { raw.set(c, o); o += c.length; }
    } catch (e) { throw e && e.message === 'svg.big' ? e : new Error('svg.read'); }
  }
  return new TextDecoder('utf-8').decode(raw);
}
/** The words for a reading error. */
export const svgError = (e) => t('svgin.err.' + String(e && e.message || '').replace(/^svg\./, '').replace(/[^a-z_]/g, '') );

const pickFile = () => new Promise((resolve) => {
  const i = document.createElement('input');
  i.type = 'file'; i.accept = '.svg,.svgz,image/svg+xml'; i.style.display = 'none';
  i.addEventListener('change', () => { resolve(i.files[0] || null); i.remove(); });
  i.addEventListener('cancel', () => { resolve(null); i.remove(); });
  document.body.appendChild(i); i.click();
});

function skippedLine(skipped) {
  const parts = Object.entries(skipped).filter(([, n]) => n > 0).map(([k, n]) => { const key = 'svgin.skip.' + k; return t(['text', 'image', 'gradient', 'pattern', 'clip', 'use'].includes(k) ? (k === 'image' && n === 1 ? 'svgin.skip.image.one' : key) : 'svgin.skip.other', { n }); });
  return parts.length ? t('svgin.skipped', { list: parts.join(', ') }) : '';
}

/** The dialog → { k, layers, block } or null. */
function askDialog(c, data, name) {
  const mm = mmOf(c.doc), lunits = c.doc.meta?.lunits, units = c.doc.meta?.units, size = sizeOf(data, mm);
  const unitWord = UNIT_WORD[units] || t('outline.units.none');
  return new Promise((resolve) => {
    const h = (tag, props = {}, ...kids) => {
      const e = document.createElement(tag);
      for (const [k, v] of Object.entries(props)) { if (k === 'dataset') Object.assign(e.dataset, v); else if (k === 'className' || k === 'value' || k === 'id' || k === 'checked' || k === 'disabled') e[k] = v; else e.setAttribute(k, v); }
      e.append(...kids.filter((x) => x !== null));
      return e;
    };
    const field = 'width:100%;min-width:0';
    const inp = (key, value) => h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', spellcheck: 'false', className: 'field-cc', style: field, value, dataset: { svg: key } });
    const width = inp('width', num(size.w)), scale = inp('scale', '1');
    const radio = (v, label, checked) => h('label', { style: 'display:flex;gap:.4rem;align-items:center' }, h('input', { type: 'radio', name: 'svgas', value: v, checked, dataset: { svg: 'as-' + v } }), h('span', {}, label));
    const asLoose = radio('loose', t('svgin.as.loose'), true), asBlock = radio('block', t('svgin.as.block'), false);
    const blockName = inp('blockname', cleanBlockName(name)); blockName.inputMode = 'text';
    const layers = h('input', { type: 'checkbox', dataset: { svg: 'layers' } });
    const hasGroups = data.items.some((i) => i.layer);
    const warn = h('p', { style: 'margin:0;color:var(--bs-danger,#b02a37)', role: 'alert', dataset: { svgError: '' } });
    const cancel = h('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { svg: 'cancel' } }, t('svgin.cancel'));
    const okb = h('button', { type: 'submit', className: 'btn-plot btn-sm-cc', dataset: { svg: 'ok' } }, t('svgin.ok'));
    const found = t(data.unit === 'file' ? 'svgin.found' : 'svgin.found.px', { w: num(size.w), h: num(size.h), units: unitWord, n: data.count });
    const sk = skippedLine(data.skipped);
    const form = h('form', { method: 'dialog', novalidate: '' },
      h('div', { className: 'cc-plot-head dlg-head-cc' }, h('h2', { className: 'cc-h', id: 'cc-svg-title' }, t('svgin.title'))),
      h('div', { style: 'display:grid;gap:.6rem;padding:.75rem;overflow:auto;max-height:calc(100vh - 10rem)' },
        h('p', { style: 'margin:0' }, t('svgin.file', { name })),
        h('p', { className: 'cc-note', style: 'margin:0', dataset: { svg: 'found' } }, found),
        h('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:.5rem' }, h('label', { style: 'display:grid;gap:.15rem' }, h('span', {}, t('svgin.width') + ' (' + unitWord + ')'), width), h('label', { style: 'display:grid;gap:.15rem' }, h('span', {}, t('svgin.scale')), scale)),
        h('fieldset', { style: 'border:0;padding:0;margin:0;display:grid;gap:.3rem' }, h('legend', { style: 'padding:0;font-weight:600' }, t('svgin.as')), asLoose, asBlock, h('label', { style: 'display:grid;gap:.15rem' }, h('span', {}, t('svgin.blockname')), blockName)),
        hasGroups ? h('label', { style: 'display:flex;gap:.4rem;align-items:center' }, layers, h('span', {}, t('svgin.layers'))) : null,
        sk ? h('p', { className: 'cc-note', style: 'margin:0', dataset: { svg: 'skipped' } }, sk) : null, warn,
        h('p', { className: 'cc-note', style: 'margin:0' }, t('svgin.note'))),
      h('div', { className: 'cc-plot-foot dlg-foot-cc' }, cancel, okb));
    const dlg = h('dialog', { className: 'cc-dialog', style: 'width:min(34rem,calc(100vw - 2rem))', 'aria-labelledby': 'cc-svg-title', dataset: { svgin: '' } }, form);
    const parse = (s) => { const raw = s.trim().replace(/^(\d*),(\d+)$/, '$1.$2'); const v = parseLength(raw, lunits, units); return v === null ? NaN : v; };
    let last = 'width';
    const sync = (from) => {   // typing a width sets the scale and the other way round
      last = from;
      if (from === 'width') { const w = parse(width.value); scale.value = w > 0 ? num((w * mm) / data.size.w) : ''; }
      else { const s = Number(String(scale.value).replace(',', '.')); width.value = s > 0 ? num((s * data.size.w) / mm) : ''; }
    };
    width.addEventListener('input', () => sync('width')); scale.addEventListener('input', () => sync('scale'));
    const result = () => {
      const w = last === 'width' ? parse(width.value) : null, s = last === 'scale' ? Number(String(scale.value).replace(',', '.')) : null;
      const k = scaleFor(last === 'width' ? { width: w } : { scale: s }, data, mm);
      if (k === null || !Number.isFinite(k)) { warn.textContent = t('svgin.err.number'); return null; }
      const block = asBlock.querySelector('input').checked ? blockName.value.trim() : null;
      if (block !== null && !block) { warn.textContent = t('svgin.err.name'); return null; }
      warn.textContent = '';
      return { k, layers: layers.checked, block };
    };
    let done = false;
    const end = (v) => { if (done) return; done = true; dlg.close(); dlg.remove(); resolve(v); };
    cancel.addEventListener('click', () => end(null));
    dlg.addEventListener('cancel', () => end(null));
    form.addEventListener('submit', (ev) => { ev.preventDefault(); const r = result(); if (r) end(r); });
    dlg.addEventListener('keydown', (e) => e.stopPropagation());
    document.body.appendChild(dlg);
    dlg.showModal();
    width.focus(); width.select();
  });
}

/** Bring in a file's bytes: read, ask, place. `c` = the command's api. */
export async function bringInSvg(c, bytes, name) {
  let data;
  try { data = readSvg(await svgTextOf(bytes)); } catch (e) { c.print(svgError(e)); return null; }
  const useDialog = typeof document !== 'undefined' && !!document.body && !c.host.headless;
  let opts = { k: scaleFor({}, data, mmOf(c.doc)), layers: false, block: null };
  if (useDialog) { opts = await askDialog(c, data, name); c.host.focusCommandLine?.(); if (!opts) { c.print(t('svgin.cancelled')); return null; } }
  const box = (at, k) => ({ type: 'poly', closed: true, pts: [[0, 0], [1, 0], [1, 1], [0, 1]].map(([i, j]) => ({ x: at.x + i * data.size.w * k, y: at.y + j * data.size.h * k, b: 0 })) });
  c.preview((cur) => (cur ? [box(cur, opts.k)] : []));
  const p = await c.point(t('svgin.prompt.point'));
  c.preview(null);
  if (!p || p.option) return null;
  const style = { color: undefined };
  const r = placeSvg(c.doc, data, { k: opts.k, at: { x: p.x, y: p.y }, layers: opts.layers, block: opts.block, style });
  const n = r.blockName ? r.counts.poly + r.counts.line + r.counts.circle + r.counts.arc + r.counts.ellipse + r.counts.spline + r.counts.hatch : r.ids.length;
  c.print(r.blockName ? t('svgin.done.block', { block: r.blockName, n, name }) : t('svgin.done', { n, name }));
  c.print(t('svgin.made', { list: Object.entries(r.counts).filter(([, n]) => n > 0).map(([kind, n]) => t('svgin.kind.' + kind, { n })).join(', ') }));
  const sk = skippedLine(data.skipped); if (sk) c.print(sk);
  c.host.redraw?.();
  return r;
}

def('SVGIN', ['SVGIMPORT'], async (c) => {
  if (typeof document === 'undefined' || !document.body) { c.print(t('svgin.help')); return; }
  const pending = c.host.svgPending; c.host.svgPending = null;   // a file chosen in Open or dropped on the drawing
  let bytes, name;
  if (pending) { bytes = pending.bytes; name = pending.name; }
  else {
    const f = await pickFile();
    if (!f) return;
    name = f.name; bytes = new Uint8Array(await f.arrayBuffer());
  }
  await bringInSvg(c, bytes, name);
}, { noRepeat: true, help: () => t('svgin.help') });
