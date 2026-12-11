/* SPDX-License-Identifier: Apache-2.0 */
/**
 * chamfernote-cmd.js — CHAMFERNOTE (MW.336): a chamfer note placed with one pick. The measuring and the text are chamfernote.js.
 *   CHAMFERNOTE (CHN)   pick the chamfer line: the note reads its distances and angle from the two lines it joins and is written as
 *                       2 x 45°, 2 x 2, C2 or length / angle (the drawing's note settings; option Settings), on a leader or along the chamfer.
 *                       One undo step. The note keeps which chamfer it belongs to: when the corner changes, its text changes in the same step.
 * The drawing's note settings are doc.meta.mech (saved with the drawing, classes-file.js).
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { Doc } from './doc.js';
import { newKey, validKey } from './file-keys.js';
import { chamferAt, chamferText, cleanMech, countPrefix, noteXd, readNoteXd, FORMATS, MULTS, PLACES, APP } from './chamfernote.js';

const def = commandRegistry.add;
const O = (key, label) => ({ key, label, en: label });

/** Writes a length the way the drawing's dimension settings count decimals, without trailing zeros. */
export const lengthWriter = (doc, st = null) => {
  const own = st && Number.isInteger(st.dec) ? st.dec : null;   // the Mechanical page's own decimals for notes
  const dec = own !== null ? own : Number.isInteger(doc.current?.dim?.dec) ? Math.max(0, Math.min(8, doc.current.dim.dec)) : 2;
  return (v) => String(Math.round(v * 10 ** dec) / 10 ** dec);
};
export const settingsOf = (doc) => cleanMech(doc.meta?.mech);

/** Place a note for the chamfer m; one undo step → the new note's id. */
export function placeNote(doc, m, st, count = 1) {
  const set = cleanMech(st), num = lengthWriter(doc, set), made = chamferText(m, set, num), pre = countPrefix(count, set.mult);
  made.text = pre + made.text;
  const mid = { x: (m.A.x + m.B.x) / 2, y: (m.A.y + m.B.y) / 2 };
  const h = (doc.current?.dim?.txt || 2.5) * (doc.current?.dim?.scale || 1);
  const out = { x: m.V.x - mid.x, y: m.V.y - mid.y }, L = Math.hypot(out.x, out.y) || 1, u = { x: out.x / L, y: out.y / L };   // from the chamfer outward, toward the cut-off corner
  const style = { layer: doc.current?.layer || '0', color: doc.current?.color ?? null, ...(doc.currentStyle ? doc.currentStyle() : {}) };
  return doc.change('CHAMFERNOTE', () => {
    // the chamfer and its sides need keys, so the note can find them again after a save
    const keys = [m.ref.id, ...m.sides.map((o) => o.id)].map((id) => {
      const o = doc.get(id);
      if (validKey(o.key)) return o.key;
      const k = newKey(); doc.update(id, { ...o, key: k }); return k;
    });
    const xd = noteXd(keys[0], m.ref.i, set, keys[1], keys[2], count);
    if (set.place === 'along') {
      let rot = Math.atan2(m.B.y - m.A.y, m.B.x - m.A.x);
      if (Math.cos(rot) < -1e-9 || (Math.abs(Math.cos(rot)) <= 1e-9 && Math.sin(rot) < 0)) rot += Math.PI;
      const nx = -Math.sin(rot), ny = Math.cos(rot), sgn = nx * u.x + ny * u.y >= 0 ? 1 : -1, off = h * 0.6;
      return doc.add({ type: 'text', ...style, x: mid.x + sgn * nx * off, y: mid.y + sgn * ny * off, h, rot, s: made.text, ha: 'center', va: 'baseline', wf: 1, xd }).id;
    }
    const reach = h * 5, to = { x: mid.x + u.x * reach, y: mid.y + u.y * reach }, asz = (doc.current?.dim?.asz || 2.5) * (doc.current?.dim?.scale || 1);
    return doc.add({ type: 'mleader', ...style, pts: [{ x: mid.x, y: mid.y }, to], dir: to.x >= mid.x ? 1 : -1, s: made.text, h, st: { asz, dogleg: asz, gap: (doc.current?.dim?.gap ?? 0.625) * (doc.current?.dim?.scale || 1) }, xd }).id;
  });
}

def('CHAMFERNOTE', ['CHN'], async (c) => {
  const doc = c.doc;
  for (;;) {
    const r = await c.entity(t('chamfer.prompt'), { none: true, options: [O('S', t('chamfer.opt.settings'))] });
    if (!r) return;
    if (r.option) { if (String(r.option).toUpperCase() === 'S') await askSettings(c); continue; }
    const m = chamferAt(doc, r.id, r.point);
    if (!m.ok) { c.print(t('chamfer.err.' + m.code)); continue; }
    const st = settingsOf(doc);
    let n = 1;
    if (st.count) { const q = await c.number?.(t('chamfer.count'), { default: 1, integer: true, min: 1 }); n = Number.isInteger(q) && q > 0 && q <= 999 ? q : 1; }
    const made = chamferText(m, st, lengthWriter(doc, st));
    made.text = countPrefix(n, st.mult) + made.text;
    placeNote(doc, m, st, n);
    c.print(t('chamfer.done', { text: made.text }));
    if (made.fell) c.print(t('chamfer.fell', { text: made.text }));
    c.host.setSelection?.(new Set());
    return;
  }
}, { noRepeat: false, help: () => t('chamfer.help') });

async function askSettings(c) {
  const doc = c.doc, cur = settingsOf(doc);
  const kw = (k) => String(typeof k === 'string' ? k : k?.option || '').toUpperCase();
  const f = kw(await c.keyword(t('chamfer.set.fmt'), { options: FORMATS.map((k, i) => O(['D', 'T', 'C', 'L'][i], t('chamfer.fmt.' + k))), default: ['D', 'T', 'C', 'L'][FORMATS.indexOf(cur.fmt)] }));
  const fmt = FORMATS[['D', 'T', 'C', 'L'].indexOf(f[0])] || cur.fmt;
  const m = kw(await c.keyword(t('chamfer.set.mult'), { options: [O('X', t('chamfer.mult.x')), O('M', t('chamfer.mult.times'))], default: cur.mult === 'x' ? 'X' : 'M' }));
  const mult = m[0] === 'M' ? MULTS[1] : MULTS[0];
  const p = kw(await c.keyword(t('chamfer.set.place'), { options: [O('L', t('chamfer.place.leader')), O('A', t('chamfer.place.along'))], default: cur.place === 'along' ? 'A' : 'L' }));
  const place = p[0] === 'A' ? PLACES[1] : PLACES[0];
  doc.meta.mech = cleanMech({ ...cur, fmt, mult, place });
  c.print(t('chamfer.set.done', { fmt: t('chamfer.fmt.' + fmt), mult: t('chamfer.mult.' + (mult === 'x' ? 'x' : 'times')), place: t('chamfer.place.' + place).toLowerCase() }));
}

// ---- the note follows its chamfer: when the chamfer or a side changes, the text changes in the same undo step ----
const state = new WeakMap();   // doc → { ids: Set of note ids, n: doc.nextId at the last look }
const scan = (doc) => { const ids = new Set(); for (const e of doc.model.values()) if (e.xd && e.xd[APP]) ids.add(e.id); return ids; };
Doc.editHooks.add((doc, ops) => {
  let s = state.get(doc);
  if (!s || doc.nextId < s.n) { s = { ids: scan(doc), n: doc.nextId }; state.set(doc, s); }
  s.n = doc.nextId;
  for (const op of ops) if (op.after && op.after.xd && op.after.xd[APP] && op.map === doc.model) s.ids.add(op.id);
  if (!s.ids.size) return;
  const notes = [];
  for (const id of [...s.ids]) { const e = doc.model.get(id); if (!e) { s.ids.delete(id); continue; } const r = readNoteXd(e); if (r) notes.push({ e, r }); }
  if (!notes.length) return;
  const watched = new Set(notes.flatMap((n) => n.r.keys));
  const hit = ops.some((op) => op.map === doc.model && ((op.before && watched.has(op.before.key)) || (op.after && watched.has(op.after.key))));
  if (!hit) return;
  const byKey = new Map();
  for (const e of doc.model.values()) if (e.key && watched.has(e.key)) byKey.set(e.key, e);
  const num = lengthWriter(doc, settingsOf(doc));
  for (const { e, r } of notes) {
    const ch = byKey.get(r.key);
    if (!ch) continue;
    const m = chamferAt(doc, ch.id, null, ch.type === 'poly' ? r.i : null);
    if (!m.ok) continue;
    const text = countPrefix(r.n, r.mult) + chamferText(m, r, num).text;
    if (text !== e.s) doc.update(e.id, { ...e, s: text });
  }
});

