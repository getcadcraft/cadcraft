/* SPDX-License-Identifier: Apache-2.0 */
/**
 * textrecover-cmd.js — TXTRECOVER (MW.868): lettering that was broken into lines becomes text again. The reader is
 * textrecover.js, its reference letters textrecover-refs.js, the review window textrecover-ui.js. Without the window (a script,
 * a test) the words are listed and A takes them.
 *
 *   TXTRECOVER (TXTREC)   select the lettering (Teach: teach a letter; Forget: forget the taught letters) → review → Accept
 *   TXTTEACH              select the lines of one letter, type it
 *
 *   entityPaths(e, blocks), standardRefs(), readLettering(c, ids), applyRecover(doc, words)
 */
import { t } from './i18n.js';
import { colorFields } from './book-color.js';   // FX.860: a new object made from another takes its color book name too
import { busy } from './app-busy.js';
import { commandRegistry } from './commands.js';
import { prims, textWidth } from './geom.js';
import * as TS from './textstyles.js';
import { plotFont } from './plot.js';
import { loadStyleFont } from './pdf-textfont.js';
import { LIB } from './shx-text.js';
import { recognizeSteps, MAX_OBJECTS } from './textrecover.js';
import { fontRefs, shxRefs, teachLetter, taughtRefs, MAX_SHX } from './textrecover-refs.js';
import { ocrPass, createReader, MAX_LINES } from './textrecover-ocr.js';   // MW.958: lines the letter shapes read badly

const def = commandRegistry.add, opt = commandRegistry.option;
const TYPES = new Set(['line', 'arc', 'circle', 'poly', 'spline', 'ellipse']);
const KEY = 'cadcraft.txtrecover.letters';
export const MAX_TAUGHT = 400;
let memory = [];   // where the browser keeps nothing (a private window, a test)
export const taught = {
  all() {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || '[]');
      return Array.isArray(v) ? v.filter((x) => x && typeof x.ch === 'string' && Array.isArray(x.paths) && x.paths.every((p) => Array.isArray(p) && p.every((q) => Array.isArray(q) && q.every(Number.isFinite)))) : [];
    } catch { return memory; }
  },
  save(list) { memory = list; try { list.length ? localStorage.setItem(KEY, JSON.stringify(list)) : localStorage.removeItem(KEY); } catch { /* this session keeps it */ } },
};

/** An object's lines and curves as point paths (an arc in chords of 10° or finer). */
export function entityPaths(e, blocks) {
  // a solid fill (how a PDF import brings in text drawn as outlines): its outlines
  if (e.type === 'hatch') return (e.loops || []).filter((l) => l.length >= 6).map((l) => { const p = []; for (let i = 0; i + 1 < l.length; i += 2) p.push([l[i], l[i + 1]]); p.push(p[0].slice()); return p; });
  const out = [];
  let cur = null;
  const near = (a, b, tol) => Math.abs(a[0] - b[0]) <= tol && Math.abs(a[1] - b[1]) <= tol;
  for (const p of prims(e, blocks)) {
    let pts;
    if (p.k === 'L') pts = [[p.x1, p.y1], [p.x2, p.y2]];
    else if (p.k === 'A') {
      const n = Math.max(2, Math.ceil((p.a1 - p.a0) / (Math.PI / 18)));
      pts = Array.from({ length: n + 1 }, (_, i) => { const a = p.a0 + (p.a1 - p.a0) * i / n; return [p.cx + p.r * Math.cos(a), p.cy + p.r * Math.sin(a)]; });
      if (p.rev) pts.reverse();
    } else continue;
    const tol = 1e-9 * Math.max(1, Math.abs(pts[0][0]), Math.abs(pts[0][1]));
    if (cur && near(cur[cur.length - 1], pts[0], tol)) cur.push(...pts.slice(1));
    else out.push(cur = pts);
  }
  return out;
}

let standard = null;
/** The outline letters of the fonts CadCraft carries (read once). */
export function standardRefs(c = null) {
  standard ??= (async () => {
    const refs = [];
    try { refs.push(...fontRefs(await plotFont())); } catch { /* no font: taught and SHX letters still work */ }
    try { const r = await loadStyleFont('DejaVu Sans'); if (r.font) refs.push(...fontRefs(r.font)); } catch { /* the first font is enough */ }
    if (!refs.length) standard = null;   // try again next time
    return refs;
  })();
  return standard;
}
async function allRefs() {
  const shx = LIB.list().slice(0, MAX_SHX).flatMap((f) => shxRefs(LIB.get(f.key)));
  return [...taughtRefs(taught.all()), ...shx, ...(await standardRefs())];
}

const usable = (doc, id) => { const e = doc.get(id); return e && (TYPES.has(e.type) || (e.type === 'hatch' && e.solid)) && doc.visible(e) && doc.editable(e) ? e : null; };
const itemsOf = (doc, ids) => ids.map((id) => { const e = usable(doc, id); return e ? { id, paths: entityPaths(e, doc.blocks) } : null; }).filter((x) => x && x.paths.length);

/** Read the lettering among `ids`, letting the page breathe; the shared busy card shows when it takes a while.
 *  → the reader's result, null when the drawing changed meanwhile, or { stopped: true } when Stop was pressed. */
export async function readLettering(doc, ids, { reader = null } = {}) {
  const version = doc.version;
  return busy({ title: t('txtrec.busy') }, async (job) => {
    job.progress(null);   // how many rows there are is not known beforehand
    const refs = await allRefs();
    const items = itemsOf(doc, ids);
    const run = recognizeSteps(items, refs);
    for (;;) {
      const until = Date.now() + 40;
      let r;
      do { r = run.next(); } while (!r.done && Date.now() < until);
      if (r.done) {
        if (doc.version !== version) return null;
        const out = await secondReader(r.value, items, refs, job, reader);
        return out.stopped ? { stopped: true } : doc.version === version ? out : null;
      }
      await new Promise((res) => setTimeout(res, 0));
      if (job.signal?.aborted) return { stopped: true };
      if (doc.version !== version) return null;
    }
  });
}

/** Lines read badly go to the text recognition engine on this computer (a browser only). Without it the first reading stands. */
async function secondReader(result, items, refs, job, given) {
  const own = !given && typeof document !== 'undefined' && typeof Worker === 'function';
  const reader = given || (own ? createReader(document.documentElement.lang || 'en') : null);
  if (!reader) return result;
  try {
    return await ocrPass(result, items, {
      read: (pic) => reader.read(pic), refs, stopped: () => !!job?.signal?.aborted,
      progress: (i, n) => job?.progress?.(i / Math.max(1, n)),
    });
  } catch (err) {
    console.warn('TXTRECOVER: text recognition did not run', err);
    return { ...result, ocrFailed: true };
  } finally {
    if (own) await reader.close();
  }
}

/** The text a word becomes: the current text style, on the layer and in the colour of the lines it was read from. */
export function textFor(doc, word, s = word.text) {
  const from = doc.get(word.ids[0]);
  const e = { type: 'text', layer: from?.layer ?? doc.current.layer, ...colorFields(from), x: word.x, y: word.y, h: word.h, rot: word.rot < 0 ? word.rot + 2 * Math.PI : word.rot, ha: 'left', va: 'baseline', ...TS.newTextProps(doc), s };
  delete e.wf;
  // as wide as the lettering was, when the text's font is noticeably narrower or wider
  const w = textWidth(word.text, { ...e, s: word.text, wf: 1 }) - 0.12 * word.h;
  const wf = w > 0 && word.text.length > 1 ? word.width / w : 1;
  return { ...e, wf: Math.abs(wf - 1) > 0.08 && wf > 0.5 && wf < 1.8 ? Math.round(wf * 100) / 100 : 1 };
}

/** Accept: each word becomes TEXT and the objects it was read from go. One undo step. `words` may carry an edited .text / .edited. */
export function applyRecover(doc, words) {
  const take = words.filter((w) => String(w.edited ?? w.text).trim() && w.ids.every((id) => usable(doc, id)));
  const made = [];
  let removed = 0;
  if (!take.length) return { made, removed };
  doc.change('TXTRECOVER', () => {
    const gone = new Set();
    for (const w of take) {
      made.push(doc.add(textFor(doc, w, String(w.edited ?? w.text))).id);
      for (const id of w.ids) if (!gone.has(id)) { gone.add(id); doc.remove(id); removed++; }
    }
  });
  return { made, removed };
}

export const madeWords = (r) => t('txtrec.made', { n: r.made.length, removed: r.removed });

async function teach(c) {
  const set = await c.select(t('txtrec.teach.select'), { fresh: false });
  if (!set || !set.size) return;
  const items = itemsOf(c.doc, [...set]);
  if (!items.length) { c.print(t('txtrec.nothing')); return; }
  const ch = String((await c.string(t('txtrec.teach.letter'))) || '').trim();
  if ([...ch].length !== 1) { c.print(t('txtrec.teach.one')); return; }
  const deg = await c.number(t('txtrec.teach.angle'), { default: 0 });
  if (typeof deg !== 'number' || !Number.isFinite(deg)) return;
  const a = deg * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a);
  const all = items.flatMap((i) => i.paths);
  const [ox, oy] = all[0][0];
  const level = all.map((p) => p.map(([x, y]) => [(x - ox) * cos + (y - oy) * sin, -(x - ox) * sin + (y - oy) * cos]));
  const std = (await standardRefs()).find((r) => r.ch === ch) || null;
  const entry = teachLetter(ch, level, std);
  if (!entry) { c.print(t('txtrec.nothing')); return; }
  const list = taught.all().slice(-(MAX_TAUGHT - 1));
  list.push(entry);
  taught.save(list);
  c.host.setSelection(new Set());
  c.print(t('txtrec.taught', { ch, n: list.length }));
}

def('TXTTEACH', [], teach, { noRepeat: false, help: () => t('txtrec.teach.help') });

def('TXTRECOVER', ['TXTREC'], async (c) => {
  let set;
  for (;;) {
    set = await c.select(t('txtrec.select'), { options: [opt('T', 'Teach'), opt('FO', 'Forget')] });
    if (set?.option === 'T') { await teach(c); return; }
    if (set?.option === 'FO') { const n = taught.all().length; taught.save([]); c.print(t('txtrec.forgot', { n })); return; }
    break;
  }
  if (!set || !set.size) return;
  const all = [...set];
  const ids = all.filter((id) => usable(c.doc, id));
  if (!ids.length) { c.print(t('txtrec.nothing')); return; }
  if (ids.length > MAX_OBJECTS) c.print(t('txtrec.capped', { n: MAX_OBJECTS, all: ids.length }));
  c.print(t('txtrec.reading', { n: Math.min(ids.length, MAX_OBJECTS) }));
  const result = await readLettering(c.doc, ids);
  if (!result) { c.print(t('txtrec.changed')); return; }
  if (result.stopped) { c.print(t('txtrec.cancelled')); return; }
  c.host.setSelection(new Set());
  if (!result.words.length) { c.print(t('txtrec.none')); return; }
  if (result.ocrFailed) c.print(t('txtrec.ocr.failed'));
  else if (result.ocr?.took) c.print(t('txtrec.ocr.read', { n: result.ocr.took }));
  if (result.ocr?.capped) c.print(t('txtrec.ocr.capped', { n: MAX_LINES }));
  c.print(t('txtrec.found', { n: result.words.length, used: result.used.size, left: ids.length - result.used.size }));
  if (c.host.textRecover) { c.host.textRecover(result); return; }
  result.words.forEach((w, i) => c.print('  ' + (i + 1) + '. ' + w.text + (w.by === 'ocr' ? ' ' + t('txtrec.ocr.mark', { pct: Math.round(w.conf * 100) }) : '')));
  const k = await c.keyword(t('txtrec.prompt'), { options: [opt('A', 'Accept')], none: true });
  if ((k?.option || k) !== 'A') return;
  c.print(madeWords(applyRecover(c.doc, result.words)));
  c.host.redraw?.();
}, { noRepeat: true, help: () => t('txtrec.help') });
