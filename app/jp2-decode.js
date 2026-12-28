/* SPDX-License-Identifier: Apache-2.0 */
/**
 * jp2-decode.js — a JPEG 2000 file's pixels (MW.1520): in a worker, one at a time; a picture over 64 million pixels is
 * decoded at a reduced resolution (each step halves both sides). Where there is no worker (Node) it runs here.
 *   decodeJp2(bytes) → Promise<{ w, h, rgb, alpha, reduced: null | { w, h } }>, rejects with words.
 */
import { t } from './i18n.js';
import { readJp2, reductionFor } from './jp2-read.js';

export const JP2_MAX_SHOWN = 64e6;
let base = null, maxShown = JP2_MAX_SHOWN, worker = null, seq = 0, inline = null, fetcher;
const waiting = new Map();

/** Tests: where the decoder files are, how to read them, and a smaller limit. */
export function setJp2Assets({ url, fetchBytes, max } = {}) { if (url) base = url; if (fetchBytes) fetcher = fetchBytes; maxShown = max || JP2_MAX_SHOWN; inline = null; }

async function assets() {
  if (!base) {
    const dir = (await import('./pdfhost.js')).pdfWasmDir();
    if (!dir) throw new Error(t('jp2.fail.nodecoder'));
    base = new URL(dir.endsWith('/') ? dir : dir + '/', globalThis.location?.href).href;
  }
  return base;
}

/** What the decoder is asked for: the size it will give and the halvings. */
export function decodePlan(info, max = maxShown) {
  const reduce = reductionFor(info.w, info.h, max);
  if (reduce > info.levels) return null;
  const side = (from, len) => Math.ceil((from + len) / 2 ** reduce) - Math.ceil(from / 2 ** reduce);
  return { reduce, w: side(info.x0 || 0, info.w), h: side(info.y0 || 0, info.h) };
}

function inWorker(msg) {
  if (!worker) {
    worker = new Worker(new URL('./jp2-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = (e) => { const w = waiting.get(e.data.id); if (!w) return; waiting.delete(e.data.id); if (e.data.error) w.fail(new Error(e.data.error)); else w.done(e.data.out); };
    worker.onerror = () => { for (const w of waiting.values()) w.fail(new Error('worker')); waiting.clear(); worker.terminate(); worker = null; };
  }
  return new Promise((done, fail) => { const id = ++seq; waiting.set(id, { done, fail }); worker.postMessage({ ...msg, id }); });
}

export async function decodeJp2(bytes) {
  const info = readJp2(bytes);
  if (!info || info.broken) throw new Error(t('jp2.fail.damaged'));
  const size = decodePlan(info);
  if (!size) throw new Error(t('jp2.fail.toolarge', { w: info.w, h: info.h }));
  const url = await assets();
  let out;
  try {
    if (typeof Worker === 'function') out = await inWorker({ bytes, base: url, size });
    else { inline ||= (await import('./jp2-openjpeg.js')).openJpeg(url, fetcher); out = (await inline)(bytes, size); }
  } catch (err) { inline = null; throw new Error(t('jp2.fail.decode', { why: err.message })); }
  return { ...out, reduced: size.reduce ? { w: out.w, h: out.h } : null };
}
