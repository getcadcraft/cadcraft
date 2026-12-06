/* SPDX-License-Identifier: Apache-2.0 */
/**
 * qr-cmd.js — QRCODE (MW.32): a QR code for a text or a link, as geometry that plots, exports and engraves.
 *   QRCODE   Text or link, then the options Ecc (L/M/Q/H), Size (the whole square, margin included), Module (one square),
 *            Margin (4 squares on/off), Outline (closed polylines instead of fills), Invert; then the insertion point
 *            (the lower-left corner) and the rotation angle, with a preview.
 *   With a code selected, QRCODE opens it again with its values: same place, size and turn, new pattern, one undo step.
 * What is made: an unnamed block (*U<n>) of one solid hatch per horizontal run of dark squares (or one closed polyline per
 * run), and one block reference to it on the current layer. The reference carries the recipe as extended data CADCRAFT_QR
 * (JSON, ASCII, 200 characters per string); another program sees a block of hatches. EXPLODE gives plain hatches.
 * The encoder is qr-encode.js. DOM-free: bin/test-qr-cmd.mjs drives it with a stub host.
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { encodeQr, runsOf, maxBytes, MAX_VERSION } from './qr-encode.js';
import { anonName } from './arrays.js';

export const QR_APP = 'CADCRAFT_QR';
const CHUNK = 200, MARGIN = 4, ECCS = ['L', 'M', 'Q', 'H'];
const def = commandRegistry.add, opt = commandRegistry.option;
const O = (key, label) => ({ key, label, en: label });   // our own option words, shown as written
const kw = (k) => String(typeof k === 'string' ? k : k?.option || '').toUpperCase();
const fin = Number.isFinite;
const num = (n) => String(Number(Number(n).toPrecision(6)));

export const defaultSpec = () => ({ v: 1, text: '', ecc: 'M', size: 30, module: 0, margin: true, outline: false, invert: false });

/** Check a recipe (from a file or a command) → clean spec or null. */
export function cleanSpec(o) {
  if (!o || typeof o !== 'object' || typeof o.text !== 'string' || !o.text) return null;
  const s = { v: 1, text: o.text.slice(0, 2000), ecc: ECCS.includes(o.ecc) ? o.ecc : 'M', size: 0, module: 0, margin: o.margin !== false, outline: !!o.outline, invert: !!o.invert };
  if (fin(o.module) && o.module > 0) s.module = o.module; else if (fin(o.size) && o.size > 0) s.size = o.size; else return null;
  return s;
}
const ascii = (json) => json.replace(/[^\x20-\x7e]/g, (ch) => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0'));
/** The reference with the recipe (null takes it off). */
export function withQr(e, s) {
  const xd = { ...(e.xd || {}) };
  if (s) { const text = ascii(JSON.stringify(s)), rows = []; for (let i = 0; i < text.length; i += CHUNK) rows.push([1000, text.slice(i, i + CHUNK)]); xd[QR_APP] = rows; } else delete xd[QR_APP];
  const o = { ...e };
  if (Object.keys(xd).length) o.xd = xd; else delete o.xd;
  return o;
}
const parsed = new WeakMap();
/** The recipe a reference carries, or null. */
export function qrOf(e) {
  const x = e?.type === 'insert' ? e.xd?.[QR_APP] : null;
  if (!Array.isArray(x)) return null;
  if (parsed.has(x)) return parsed.get(x);
  let s = null;
  try { s = cleanSpec(JSON.parse(x.map((r) => String(r?.[1] ?? '')).join(''))); } catch { s = null; }
  parsed.set(x, s);
  return s;
}

/** The code for a recipe → { ok, code, n (squares per side), total (squares including the margin), mod (one square's side), whole (side of everything) } | { ok: false, max }. */
export function qrLayout(s) {
  const code = encodeQr(s.text, { ecc: s.ecc });
  if (!code.ok) return { ok: false, max: code.max };
  const m = s.margin ? MARGIN : 0, total = code.size + 2 * m, mod = s.module > 0 ? s.module : s.size / total;
  return { ok: true, code, n: code.size, m, total, mod, whole: mod * total };
}
/** The runs of squares to draw (margin included; Invert swaps dark and light over the whole square): [{ x, y, w }] in squares, y = 0 the top row. */
export function qrRuns(s, L) {
  const N = L.total, g = new Uint8Array(N * N);
  for (let y = 0; y < L.n; y++) for (let x = 0; x < L.n; x++) g[(y + L.m) * N + x + L.m] = L.code.modules[y * L.n + x];
  if (s.invert) for (let i = 0; i < g.length; i++) g[i] ^= 1;
  return runsOf(g, N);
}
/** The objects of a code with its lower-left corner at (ox, oy), turned by `rot` about it (layer 0 / ByBlock: for a block, or the preview). */
export function qrEntities(s, L, ox = 0, oy = 0, rot = 0) {
  const c = Math.cos(rot), sn = Math.sin(rot), P = (x, y) => [ox + x * c - y * sn, oy + x * sn + y * c];
  return qrRuns(s, L).map(({ x, y, w }) => {
    const x0 = x * L.mod, x1 = (x + w) * L.mod, y1 = (L.total - y) * L.mod, y0 = y1 - L.mod;
    const a = P(x0, y0), b = P(x1, y0), d = P(x1, y1), e = P(x0, y1);
    if (s.outline) return { type: 'poly', layer: '0', color: 0, closed: true, pts: [a, b, d, e].map(([px, py]) => ({ x: px, y: py, b: 0 })) };
    return { type: 'hatch', layer: '0', color: 0, solid: true, loops: [[...a, ...b, ...d, ...e, ...a]] };
  });
}
/** One line saying what the code is now. */
export function qrLine(s) {
  const L = qrLayout(s);
  const size = s.module > 0 ? t('qr.now.module', { module: num(s.module) }) : t('qr.now.size', { size: num(s.size) });
  return t('qr.now', { ecc: s.ecc, size, margin: t(s.margin ? 'opt.yes' : 'opt.no'), outline: t(s.outline ? 'opt.yes' : 'opt.no'), invert: t(s.invert ? 'opt.yes' : 'opt.no'), info: L.ok ? t('qr.now.info', { version: L.code.version, n: L.n, whole: num(L.whole) }) : t('qr.toolong', { max: L.max }) });
}

/** Inside doc.change: build (or rebuild) the block and the reference. `at` = { x, y, rot } for a new code; `e` = the reference to change. */
export function placeQr(doc, s, at, e = null) {
  const L = qrLayout(s);
  if (!L.ok) return null;
  const ents = qrEntities(s, L);
  if (e) {
    const shared = !doc.blocks.has(e.block) || doc.blockUses(e.block) > 1;
    const name = shared ? anonName(doc) : e.block;
    doc.defineBlock({ name, base: { x: 0, y: 0 }, entities: ents });
    return doc.update(e.id, withQr({ ...e, block: name }, s)) || e;
  }
  const name = anonName(doc);
  doc.defineBlock({ name, base: { x: 0, y: 0 }, entities: ents });
  return doc.add(withQr({ type: 'insert', layer: doc.current.layer, color: null, block: name, x: at.x, y: at.y, sx: 1, sy: 1, rot: at.rot || 0 }, s));
}

def('QRCODE', [], async (c) => {
  const doc = c.doc;
  const S = (c.engine.qrSpec ??= defaultSpec());
  const pre = [...(c.host.selection || [])].map((id) => doc.get(id)).find((x) => qrOf(x));
  let e = pre || null, s;
  if (e) {
    if (!doc.editable(e)) { c.print(t('qr.locked')); return; }
    s = { ...qrOf(e) };
  } else s = { ...S, text: '' };
  // the text
  for (;;) {
    const v = String((await c.string(t('qr.prompt.text'), s.text ? { default: s.text } : {})) ?? '').trim() || s.text;
    if (!v) { c.print(t('qr.empty')); continue; }
    const r = encodeQr(v, { ecc: s.ecc });
    if (!r.ok) { c.print(t('qr.toolong.chars', { n: new TextEncoder().encode(v).length, max: r.max })); continue; }
    s.text = v;
    break;
  }
  // the options, then the place
  const options = () => [O('E', 'Ecc'), O('S', t('qr.opt.size')), O('MO', t('qr.opt.module')), O('MA', t('qr.opt.margin')), O('O', t('qr.opt.outline')), O('I', t('qr.opt.invert'))];
  let at = null;
  for (;;) {
    c.print(qrLine(s));
    const L = qrLayout(s);
    if (e) c.preview(() => (L.ok ? qrEntities(s, L, e.x, e.y, e.rot || 0) : []));
    else c.preview((cur) => (L.ok && cur ? qrEntities(s, L, cur.x, cur.y, 0) : []));
    const r = await c.point(t(e ? 'qr.prompt.edit' : 'qr.prompt.point'), { options: options(), none: !!e });
    if (!r) break;                       // Enter on an edit: take the values as they are
    if (!r.option) { if (e) continue; at = r; break; }
    const o = kw(r);
    if (o === 'E') { const k = kw(await c.keyword(t('qr.ask.ecc'), { options: ECCS.map((x) => opt(x, x)), default: s.ecc })); if (ECCS.includes(k)) s.ecc = k; }
    else if (o === 'S') { const v = await c.number(t('qr.ask.size'), { default: s.size || undefined, length: true }); if (fin(v) && v > 0) { s.size = v; s.module = 0; } else c.print(t('qr.number')); }
    else if (o === 'MO') { const v = await c.number(t('qr.ask.module'), { default: s.module || undefined, length: true }); if (fin(v) && v > 0) { s.module = v; s.size = 0; } else c.print(t('qr.number')); }
    else if (o === 'MA') { s.margin = !s.margin; c.print(t(s.margin ? 'qr.margin.on' : 'qr.margin.off')); }
    else if (o === 'O') { s.outline = !s.outline; c.print(t(s.outline ? 'qr.outline.on' : 'qr.outline.off')); }
    else if (o === 'I') { s.invert = !s.invert; c.print(t(s.invert ? 'qr.invert.on' : 'qr.invert.off')); }
    // a recipe that does not fit any more (a longer text kept; a level that is too large) is told at once
    const chk = encodeQr(s.text, { ecc: s.ecc });
    if (!chk.ok) { c.print(t('qr.toolong.chars', { n: new TextEncoder().encode(s.text).length, max: chk.max })); s.ecc = ECCS.find((x) => encodeQr(s.text, { ecc: x }).ok) || 'L'; }
  }
  let rot = 0;
  if (!e && at) {
    c.preview((cur) => { const L = qrLayout(s); return L.ok && cur ? qrEntities(s, L, at.x, at.y, Math.atan2(cur.y - at.y, cur.x - at.x)) : []; });
    const a = await c.angle(t('qr.prompt.angle'), { default: 0, base: at });
    rot = fin(a) ? a : 0;
  }
  c.preview(null);
  const clean = cleanSpec(s);
  if (!clean || (!e && !at)) return;
  Object.assign(S, { ecc: clean.ecc, size: clean.size || S.size, module: clean.module, margin: clean.margin, outline: clean.outline, invert: clean.invert });
  const made = doc.change('QRCODE', () => placeQr(doc, clean, { x: at?.x ?? 0, y: at?.y ?? 0, rot }, e));
  if (!made) { c.print(t('qr.failed')); return; }
  c.host.setSelection?.(new Set([made.id]));
  const L = qrLayout(clean);
  c.print(t(e ? 'qr.changed' : 'qr.made', { version: L.code.version, n: L.n, runs: qrRuns(clean, L).length }));
  c.host.redraw?.();
}, { noRepeat: true, help: () => t('qr.help') });

export { maxBytes, MAX_VERSION };
