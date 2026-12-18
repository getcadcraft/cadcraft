/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — no words a person reads; those are in textrecover-cmd.js and textrecover-ui.js. */
/**
 * textrecover-ocr.js — TXTRECOVER's second reader (MW.958): a line of lettering the letter shapes did not read well is drawn
 * level at a fixed pixel height and read by the text recognition engine on this computer (assets/js/ocr-engine.js).
 *
 *   isWeak(line, words)                 → does this line need the second reader?
 *   linePicture(parts, H, flip)         → { w, h, scale, x0, y0, fills, strokes, pen } what to draw, in picture pixels
 *   ocrPass(result, items, { read, refs, stopped }) → the result with recognized lines merged in (words marked by: 'ocr')
 *   read(picture) → { text, conf (0–100), symbols: [{ text, conf, x0, x1 }] }
 *   createReader(locale) → { read, close }   (a browser only; the engine loads on the first call)
 */
import { textLines } from './textrecover.js';
import { createOcrWorker, defaultLangs } from '../../../js/ocr-engine.js';

export const CAP_PX = 48;          // the capital height of the picture the engine reads
export const MAX_LINES = 120;      // more lines than this are not sent to it in one run
const SURE_CONF = 0.6, SURE_MEAN = 0.8;
const MIN_OCR = 60, MIN_OCR_ALONE = 65;

/** Is the line badly read by the letter shapes: much of it unread, a doubtful letter, or doubtful on the whole? */
export function isWeak(line, words) {
  const ids = new Set(line.ids);
  const here = words.filter((w) => w.ids.some((id) => ids.has(id)));
  if (!here.length) return true;
  if (here.some((w) => w.taught)) return false;
  const read = new Set(here.flatMap((w) => w.ids));
  const inkOf = (p) => p.paths.reduce((n, q) => { for (let i = 1; i < q.length; i++) n += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); return n; }, 0);
  let all = 0, left = 0;
  for (const p of line.parts) { const k = inkOf(p); all += k; if (!p.ids.some((id) => read.has(id))) left += k; }
  if (left > 0.12 * all) return true;
  const letters = here.flatMap((w) => w.chars).filter((c) => c.ch !== ' ');
  return letters.some((c) => c.conf < SURE_CONF) || letters.reduce((n, c) => n + c.conf, 0) / Math.max(1, letters.length) < SURE_MEAN;
}

/** Segments joined end to end: → { closed: [paths], open: [paths] }. */
export function stitch(paths, tol) {
  const key = ([x, y]) => Math.round(x / tol) + ':' + Math.round(y / tol);
  const shut = (p) => p.length > 2 && Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) <= tol;
  const closed = [], rest = [], ends = new Map();
  for (const p of paths) {
    if (shut(p)) { closed.push(p); continue; }
    const k = rest.push(p) - 1;
    for (const q of [p[0], p[p.length - 1]]) { const n = key(q); if (!ends.has(n)) ends.set(n, []); ends.get(n).push(k); }
  }
  const used = new Set(), open = [];
  for (let i = 0; i < rest.length; i++) {
    if (used.has(i)) continue;
    used.add(i);
    let chain = rest[i].slice();
    for (let side = 0; side < 2; side++) {
      for (;;) {
        const tail = chain[chain.length - 1];
        const j = (ends.get(key(tail)) || []).find((n) => !used.has(n));
        if (j === undefined) break;
        used.add(j);
        const next = key(rest[j][0]) === key(tail) ? rest[j] : rest[j].slice().reverse();
        chain.push(...next.slice(1));
      }
      chain.reverse();
    }
    (shut(chain) ? closed : open).push(chain);
  }
  return { closed, open };
}

/** The line's parts as a picture CAP_PX high: closed outlines are filled (even-odd, so counters stay open), strokes drawn. */
export function linePicture(parts, H, flip = false) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of parts) { x0 = Math.min(x0, p.box.x0); y0 = Math.min(y0, p.box.y0); x1 = Math.max(x1, p.box.x1); y1 = Math.max(y1, p.box.y1); }
  const scale = CAP_PX / H, pad = CAP_PX / 2;
  const w = Math.min(6000, Math.ceil((x1 - x0) * scale + 2 * pad)), h = Math.min(600, Math.ceil((y1 - y0) * scale + 2 * pad));
  const at = ([x, y]) => { const u = (x - x0) * scale + pad, v = (y1 - y) * scale + pad; return flip ? [w - u, h - v] : [u, v]; };
  const { closed, open } = stitch(parts.flatMap((p) => p.paths), H * 0.004);
  return { w, h, scale, x0, pad, flip, fills: closed.map((p) => p.map(at)), strokes: open.map((p) => p.map(at)), pen: CAP_PX * 0.09 };
}

const DESC = /[gjpqy,;_QÇç]/, TALL = /[A-Z0-9bdfhklÀ-ÖØ-Þ!?/\\()[\]#$%&@'"]/;
const median = (v) => { const s = [...v].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] ?? 0; };

/** The word the engine read, placed: baseline, height and start from the line's own shapes. */
function wordFrom(line, got, flip, refs) {
  const text = got.text.replace(/\s+/g, ' ').trim();
  const c = Math.cos(line.theta), s = Math.sin(line.theta);
  // read upside down: turn the parts by 180° and measure them again
  const parts = flip ? line.parts.map((p) => ({ ids: p.ids, box: { x0: -p.box.x1, x1: -p.box.x0, y0: -p.box.y1, y1: -p.box.y0 } })) : line.parts;
  const tall = parts.filter((p) => p.box.y1 - p.box.y0 > 0.45 * line.H);
  const use = tall.length ? tall : parts;
  let base = median(use.map((p) => p.box.y0));
  if (DESC.test(text) && use.length > 2) {   // the letters that stand on the line, not those that hang below it
    const low = Math.min(...use.map((p) => p.box.y0));
    if (base - low > 0.1 * line.H) base = median(use.filter((p) => p.box.y0 > low + 0.1 * line.H).map((p) => p.box.y0));
  }
  const tops = use.map((p) => p.box.y1).sort((a, b) => a - b);
  const top = tops[Math.min(tops.length - 1, Math.floor(0.85 * tops.length))];
  const h = (top - base) / (TALL.test(text) ? 1 : 0.73) || line.H;
  const left = Math.min(...parts.map((p) => p.box.x0)), right = Math.max(...parts.map((p) => p.box.x1));
  const first = refs.find((r) => r.ch === text[0]);
  const x = left - (first ? Math.max(0, Math.min(0.2, first.x0)) : 0.06) * h;
  const sg = flip ? -1 : 1;
  let rot = line.theta + (flip ? Math.PI : 0);
  while (rot > Math.PI) rot -= 2 * Math.PI;
  if (Math.abs(rot) < 2e-4) rot = 0;
  // the turned frame back to the drawing (the flipped frame is the turned one with both signs changed)
  const X = sg * x, Y = sg * base;
  const chars = [...text].map((ch) => ({ ch, conf: got.conf / 100, ids: [] }));
  const symbols = (got.symbols || []).filter((k) => k.text?.trim());
  let n = 0;
  for (const k of chars) if (k.ch !== ' ' && symbols[n]) { k.conf = Math.max(0, Math.min(1, symbols[n].conf / 100)); n++; }
  return {
    text, chars, ids: [...line.ids], by: 'ocr',
    x: X * c - Y * s + line.origin[0], y: X * s + Y * c + line.origin[1], h, rot,
    width: right - left, refWidth: right - left, conf: Math.max(0.05, Math.min(1, got.conf / 100)),
  };
}

const plain = (s) => s.replace(/\s/g, '');
/** Does what the engine read fit the line: letters or digits, and about as many as there is room for? */
function sensible(got, line, alone) {
  const text = plain(got?.text || '');
  const n = (text.match(/[\p{L}\p{N}]/gu) || []).length;
  if (!n || n < 0.6 * text.length || got.conf < (alone ? MIN_OCR_ALONE : MIN_OCR)) return false;
  if (alone && (n < 2 || line.parts.length < 2)) return false;
  const width = Math.max(...line.parts.map((p) => p.box.x1)) - Math.min(...line.parts.map((p) => p.box.x0));
  return width >= 0.15 * line.H * text.length && width <= 2 * line.H * text.length;
}

/** The weak lines of `items` read by `read` and merged into `result` (from recognize). The result says how it went. */
export async function ocrPass(result, items, { read, refs = [], stopped = () => false, progress = null } = {}) {
  const known = new Map();
  for (const w of result.words) if (w.ids.length > 4 && w.chars.every((c) => c.conf > 0.5)) for (const id of w.ids) known.set(id, Math.abs(w.rot) > Math.PI / 2 ? w.rot - Math.sign(w.rot) * Math.PI : w.rot);
  const weak = textLines(items, { known }).filter((l) => l.parts.length > 1 && isWeak(l, result.words));
  let words = result.words.slice(), tried = 0, took = 0;
  for (const line of weak.slice(0, MAX_LINES)) {
    if (stopped()) return { ...result, stopped: true };
    progress?.(tried, Math.min(weak.length, MAX_LINES));
    tried++;
    let got = await read(linePicture(line.parts, line.H)), flip = false;
    if (!got || got.conf < 80) {   // the other way up may read better
      const other = await read(linePicture(line.parts, line.H, true));
      if (other && other.conf > (got?.conf ?? 0) + 8) { got = other; flip = true; }
    }
    const ids = new Set(line.ids);
    const here = words.filter((w) => w.ids.some((id) => ids.has(id)));
    if (!sensible(got || { text: '', conf: 0 }, line, !here.length)) continue;
    const letters = here.flatMap((w) => w.chars).filter((c) => c.ch !== ' ');
    const covered = new Set(here.flatMap((w) => w.ids)), share = line.ids.filter((id) => covered.has(id)).length / line.ids.length;
    const mean = letters.reduce((n, c) => n + c.conf, 0) / Math.max(1, letters.length);
    if (here.length && plain(here.map((w) => w.text).join('')) === plain(got.text)) continue;   // both readers agree: the shapes' reading stays
    if (here.length && share > 0.95 && got.conf / 100 < mean) continue;
    // a word of the shape reader that reaches beyond this line is not thrown away for it
    if (here.some((w) => w.ids.some((id) => !ids.has(id)))) continue;
    words = words.filter((w) => !here.includes(w));
    words.push(wordFrom(line, got, flip, refs));
    took++;
  }
  words.sort((a, b) => b.y - a.y || a.x - b.x);
  return { ...result, words, used: new Set(words.flatMap((w) => w.ids)), ocr: { lines: weak.length, tried, took, capped: weak.length > MAX_LINES } };
}

/** The browser's reader: one worker, kept until close(). */
export function createReader(locale) {
  let worker = null;
  const start = async () => {
    const w = await createOcrWorker(defaultLangs(locale).join('+'));
    await w.setParameters({ tessedit_pageseg_mode: '7' });   // one line of text
    return w;
  };
  return {
    async read(pic) {
      worker ??= start();
      const w = await worker;
      const cv = document.createElement('canvas');
      cv.width = pic.w; cv.height = pic.h;
      const g = cv.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, pic.w, pic.h);
      g.fillStyle = '#000'; g.strokeStyle = '#000'; g.lineWidth = pic.pen; g.lineCap = 'round'; g.lineJoin = 'round';
      const trace = (p) => p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.beginPath();
      for (const p of pic.fills) { trace(p); g.closePath(); }
      g.fill('evenodd');
      g.beginPath();
      for (const p of pic.strokes) trace(p);
      g.stroke();
      const r = await w.recognize(cv, {}, { text: true, blocks: true });
      const symbols = [];
      for (const b of r.data.blocks || []) for (const q of b.paragraphs || []) for (const l of q.lines || []) for (const wd of l.words || []) for (const s of wd.symbols || []) symbols.push({ text: s.text, conf: s.confidence, x0: s.bbox.x0, x1: s.bbox.x1 });
      return { text: String(r.data.text || '').trim(), conf: r.data.confidence || 0, symbols };
    },
    async close() { const w = worker; worker = null; try { await (await w)?.terminate(); } catch { /* already gone */ } },
  };
}
