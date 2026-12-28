/* SPDX-License-Identifier: Apache-2.0 */
/**
 * holenote-cmd.js — HOLENOTE and THREADNOTE (MW.609): the note of a hole or a thread placed with one pick. The text and the data are
 * holenote.js. Settings are the Mechanical page's (doc.meta.mech: hole, thread, cm), kept with the drawing or, when the page says so, with
 * each dimension style.
 *   HOLENOTE (HN)    pick a circle: a leader from it with the diameter and THRU or the depth you type, and the count when Find equal
 *                    is on (same radius, same layer). Option F switches Find equal. The note follows its circle.
 *   THREADNOTE (TN)  pick a circle: a list of threads near its diameter (or type any text), then the depth.
 *   UPDATENOTES      rewrite every hole and thread note with the page's present wording (the button on the Mechanical page does the same).
 * One undo step each. The note keeps the circle's key: when the circle is moved or resized its leader end and its numbers follow in the same step.
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { Doc } from './doc.js';
import { newKey, validKey } from './file-keys.js';
import { cleanMech } from './chamfernote.js';
import { cleanHole, cleanThread, cleanCm, cmLength, holeText, threadText, threadsNear, equalCircles, noteXd, readNoteXd, APP, APP2, CM_APP, boreText, concentricPair, equalPairs, noteXd2, readNoteXd2, cmXd, readCmXd } from './holenote.js';
import { centerMarkLines } from './dims-ors.js';
import { lengthWriter } from './chamfernote-cmd.js';
import { currentName } from './dimstyles.js';

const def = commandRegistry.add;
const O = (key, label) => ({ key, label, en: label });

/** The Mechanical page's three groups as they apply now: this drawing's, or the current dimension style's when the page keeps them per style. */
export function groupsOf(doc, styleName = null) {
  const m = cleanMech(doc.meta?.mech), own = m.scope === 'style' ? m.styles?.[styleName || currentName(doc)] : null;
  const o = own || m;
  return { hole: cleanHole(o.hole), thread: cleanThread(o.thread), cm: cleanCm(o.cm), cmSet: !!o.cm, scope: m.scope === 'style' ? 'style' : 'drawing', set: m };
}

const styleOfNote = (doc) => ({ layer: doc.current?.layer || '0', color: doc.current?.color ?? null, ...(doc.currentStyle ? doc.currentStyle() : {}) });
export const circleKey = (doc, id) => keyOf(doc, id);
const keyOf = (doc, id) => { const o = doc.get(id); if (validKey(o.key)) return o.key; const k = newKey(); doc.update(id, { ...o, key: k }); return k; };

/**
 * Place one note for circle `id`: kind 'h' (hole) or 't' (thread). `count` ≥ 1; `depth` > 0 or null (through).
 * → the new note's id; text is what it says.
 */
export function placeHoleNote(doc, id, kind, { depth = null, count = 1, thread = null, ang = Math.PI / 4 } = {}, groups = null) {
  const g = groups || groupsOf(doc), cir = doc.get(id);
  const num = lengthWriter(doc, g.set);
  const text = kind === 't' ? threadText(g.thread, g.hole, { name: thread.name, pitch: thread.pitch || 0, depth, count }, num) : holeText(g.hole, { dia: 2 * cir.r, depth, count }, num);
  const h = (doc.current?.dim?.txt || 2.5) * (doc.current?.dim?.scale || 1), sc = doc.current?.dim?.scale || 1;
  const asz = (doc.current?.dim?.asz || 2.5) * sc;
  return { id: doc.change(kind === 't' ? 'THREADNOTE' : 'HOLENOTE', () => {
    const key = keyOf(doc, id), u = { x: Math.cos(ang), y: Math.sin(ang) };
    const p0 = { x: cir.cx + u.x * cir.r, y: cir.cy + u.y * cir.r }, p1 = { x: p0.x + u.x * h * 5, y: p0.y + u.y * h * 5 };
    const xd = noteXd(key, kind, { depth: depth || 0, name: thread?.name || '', pitch: thread?.pitch || 0, count, ang, hole: g.hole, thread: g.thread });
    return doc.add({ type: 'mleader', ...styleOfNote(doc), pts: [p0, p1], dir: p1.x >= p0.x ? 1 : -1, s: text, h, st: { asz, dogleg: asz, gap: (doc.current?.dim?.gap ?? 0.625) * sc }, xd }).id;
  }), text };
}

let findEqual = false;
const askDepth = async (c) => {
  const v = await c.number(t('hole.depth'), { default: 0 });
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null;
};
/** The picked circles by size (same radius, same layer): [{ e: the first of them, count }]. */
export function groupBySize(doc, ids) {
  const out = [];
  for (const id of ids) {
    const e = doc.get(id);
    if (!e || e.type !== 'circle') continue;
    const g = out.find((x) => x.e.layer === e.layer && Math.abs(x.e.r - e.r) <= 1e-9 * Math.max(1, e.r));
    if (g) g.count++; else out.push({ e, count: 1 });
  }
  return out;
}
async function pickCircle(c, prompt, several = true) {
  for (;;) {
    const r = await c.entity(prompt, { none: true, options: [O('F', t(findEqual ? 'hole.opt.find.on' : 'hole.opt.find.off')), ...(several ? [O('S', t('hole.opt.several'))] : [])] });
    if (!r) return null;
    if (r.option) {
      const k = String(r.option).toUpperCase();
      if (k === 'F') { findEqual = !findEqual; c.print(t(findEqual ? 'hole.find.on' : 'hole.find.off')); }
      else if (k === 'S' && several) {
        // several circles in one pick: one note for each size, counting the circles of that size that were picked
        const ids = await c.select(t('hole.select.several'));
        const groups = groupBySize(c.doc, ids && !ids.option ? [...ids] : []);
        if (!groups.length) { c.print(t('hole.err.nocircles')); continue; }
        return { groups, point: null };
      }
      continue;
    }
    const e = c.doc.get(r.id);
    if (!e || e.type !== 'circle') { c.print(t(e?.type === 'insert' ? 'hole.err.inblock' : e?.type === 'arc' ? 'hole.err.arc' : e?.type === 'ellipse' ? 'hole.err.ellipse' : 'hole.err.notcircle')); continue; }
    return { e, point: r.point };
  }
}
const angleFrom = (e, p) => (p ? Math.atan2(p.y - e.cy, p.x - e.cx) : Math.PI / 4);

def('HOLENOTE', ['HN'], async (c) => {
  const p = await pickCircle(c, t('hole.prompt'));
  if (!p) return;
  const depth = await askDepth(c);
  for (const g of p.groups || [{ e: p.e, count: findEqual ? equalCircles(c.doc, p.e.id).length : 1 }]) {
    const r = placeHoleNote(c.doc, g.e.id, 'h', { depth, count: g.count, ang: angleFrom(g.e, p.point) });
    c.print(t('hole.done', { text: r.text }));
  }
  c.host.setSelection?.(new Set());
}, { noRepeat: false, help: () => t('hole.help') });

def('THREADNOTE', ['TN'], async (c) => {
  const p = await pickCircle(c, t('thread.prompt'));
  if (!p) return;
  const groups = p.groups || [{ e: p.e, count: findEqual ? equalCircles(c.doc, p.e.id).length : 1 }];
  const todo = [];
  for (const g of groups) {
    const near = threadsNear(2 * g.e.r).slice(0, 9);
    let thread = null;
    if (near.length) {
      c.print(t('thread.list', { list: near.map((n, i) => (i + 1) + ' ' + n.name).join(', ') }));
      const v = String(await c.string(t('thread.pick'), { default: '1' })).trim();
      const i = /^\d+$/.test(v) ? Number(v) - 1 : -1;
      thread = near[i] ? { name: near[i].name, pitch: near[i].pitch } : v ? { name: v.slice(0, 80), pitch: 0 } : { name: near[0].name, pitch: near[0].pitch };
    } else {
      const v = String(await c.string(t('thread.none'), {})).trim();
      if (!v) return;
      thread = { name: v.slice(0, 80), pitch: 0 };
    }
    todo.push({ g, thread });
  }
  const depth = await askDepth(c);
  for (const { g, thread } of todo) {
    const r = placeHoleNote(c.doc, g.e.id, 't', { depth, count: g.count, thread, ang: angleFrom(g.e, p.point) });
    c.print(t('thread.done', { text: r.text }));
  }
  c.host.setSelection?.(new Set());
}, { noRepeat: false, help: () => t('thread.help') });

// ---- counterbore and countersink notes: the two circles are found by their shared center ----
/** Place a bore note over `pair` ({ hole, outer }): kind 'b' counterbore (cdepth) or 's' countersink (cdepth = the included angle). → { id, text }. */
export function placeBoreNote(doc, pair, kind, { depth = null, cdepth = 0, count = 1, ang = Math.PI / 4 } = {}, groups = null) {
  const g = groups || groupsOf(doc), cir = pair.hole, num = lengthWriter(doc, g.set);
  const text = boreText(g.hole, { kind, dia: 2 * cir.r, depth, outer: 2 * pair.outer.r, cdepth, angle: cdepth, count }, num);
  const sc = doc.current?.dim?.scale || 1, h = (doc.current?.dim?.txt || 2.5) * sc, asz = (doc.current?.dim?.asz || 2.5) * sc;
  return { id: doc.change(kind === 's' ? 'CSINKNOTE' : 'CBORENOTE', () => {
    const k1 = keyOf(doc, cir.id), k2 = keyOf(doc, pair.outer.id), u = { x: Math.cos(ang), y: Math.sin(ang) };
    const p0 = { x: pair.outer.cx + u.x * pair.outer.r, y: pair.outer.cy + u.y * pair.outer.r }, p1 = { x: p0.x + u.x * h * 5, y: p0.y + u.y * h * 5 };
    const xd = noteXd2(k1, k2, kind, { depth: depth || 0, cdepth, count, ang, hole: g.hole });
    return doc.add({ type: 'mleader', ...styleOfNote(doc), pts: [p0, p1], dir: p1.x >= p0.x ? 1 : -1, s: text, h, st: { asz, dogleg: asz, gap: (doc.current?.dim?.gap ?? 0.625) * sc }, xd }).id;
  }), text };
}
async function boreCommand(c, kind) {
  for (;;) {
    const p = await pickCircle(c, t('bore.prompt'), false);
    if (!p) return;
    const pair = concentricPair(c.doc, p.e.id);
    if (!pair) { c.print(t('bore.err.none')); continue; }
    const count = findEqual ? equalPairs(c.doc, pair) : 1;
    const depth = await askDepth(c);
    let cdepth = 0;
    if (kind === 'b') { const v = await c.number(t('bore.depth'), { default: 0 }); cdepth = typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0; }
    else { const v = await c.number(t('bore.angle'), { default: 90 }); cdepth = typeof v === 'number' && Number.isFinite(v) && v > 0 && v < 180 ? v : 90; }
    const r = placeBoreNote(c.doc, pair, kind, { depth, cdepth, count, ang: angleFrom(pair.outer, p.point) });
    c.print(t('bore.done', { text: r.text }));
    c.host.setSelection?.(new Set());
    return;
  }
}
def('CBORENOTE', ['CBN'], (c) => boreCommand(c, 'b'), { noRepeat: false, help: () => t('bore.help.b') });
def('CSINKNOTE', ['CSN'], (c) => boreCommand(c, 's'), { noRepeat: false, help: () => t('bore.help.s') });

// ---- center marks: their size and reach from the Mechanical page; drawn ones remember their circle ----
/** The lines of a center mark for circle (c, r) under the page's settings. */
export function cmLines(doc, k, gr, rot = 0) {
  const st = doc.current.dim, cm = gr.cm, cen = !gr.cmSet && Number.isFinite(st.cen) ? st.cen : null;   // s-3259: DIMCEN, unless the Mechanical page has its own settings
  if (cen === 0) return [];
  const size = cm.size > 0 ? cm.size : (cen !== null ? Math.abs(cen) : st.asz || 2.5) * (st.scale || 1);
  const over = !gr.cmSet ? (cen !== null && cen > 0 ? 0 : 1.4 * size) : cm.lines ? cmLength(cm, k.r) : 0;
  return centerMarkLines(k.c, k.r, { size, over, rot });
}
/** Draw the center marks of the circles again from the page's present settings, where they were drawn: same layer, color and linetype. → the number of circles. */
function redrawCenterMarks(doc, g) {
  const groups = new Map();
  for (const e of doc.model.values()) { const r = readCmXd(e); if (r && e.type === 'line') { (groups.get(r.key) || groups.set(r.key, { rot: r.rot, lines: [] }).get(r.key)).lines.push(e); } }
  const byKey = new Map();
  for (const e of doc.model.values()) if (e.type === 'circle' && e.key) byKey.set(e.key, e);
  let n = 0;
  for (const [key, gr] of groups) {
    const cir = byKey.get(key);
    if (!cir) continue;
    const first = gr.lines[0], long = gr.lines.find((l) => l.lt) || null;
    const fresh = cmLines(doc, { c: { x: cir.cx, y: cir.cy }, r: cir.r }, g, gr.rot);
    for (const l of gr.lines) doc.remove(l.id, doc.model);
    fresh.forEach((l, i) => {
      const { id, key: _k, ...base } = first;
      const o = { ...base, ...l, xd: cmXd(key, gr.rot) };
      if (i >= 2 && long) o.lt = long.lt; else if (i >= 2) o.lt = 'CENTER'; else if (!long) delete o.lt; else if (!first.lt) delete o.lt;
      doc.add(o, doc.model);
    });
    n++;
  }
  return n;
}

// ---- the note's text from what it keeps and the circle now ----
const writeNote = (doc, r, cir, set, g) => {
  const num = lengthWriter(doc, g.set);
  return r.kind === 't' ? threadText(set.thread, set.hole, { name: r.name, pitch: r.pitch, depth: r.depth || null, count: r.count }, num) : holeText(set.hole, { dia: 2 * cir.r, depth: r.depth || null, count: r.count }, num);
};
/** Rewrite every hole and thread note with the page's wording (fresh = true) or its own (the circle changed). → the number changed. */
export function updateNotes(doc, fresh = true) {
  const g = groupsOf(doc);
  return doc.change('UPDATENOTES', () => rewrite(doc, g, fresh, null) + (fresh ? redrawCenterMarks(doc, g) : 0)) || 0;
}
function rewrite(doc, g, fresh, only) {
  let n = 0;
  const byKey = new Map();
  for (const e of doc.model.values()) if (e.type === 'circle' && e.key) byKey.set(e.key, e);
  for (const e of [...doc.model.values()]) {
    if (!e.xd || !e.xd[APP]) continue;
    const r = readNoteXd(e), cir = r && byKey.get(r.key);
    if (!cir || (only && !only.has(r.key))) continue;
    const set = fresh ? { hole: g.hole, thread: g.thread } : { hole: r.hole, thread: r.thread };
    const text = writeNote(doc, r, cir, set, g);
    const u = { x: Math.cos(r.ang), y: Math.sin(r.ang) }, p0 = { x: cir.cx + u.x * cir.r, y: cir.cy + u.y * cir.r };
    const pts = Array.isArray(e.pts) && e.pts.length >= 2 ? e.pts : null;
    let next = e;
    if (text !== e.s) next = { ...next, s: text };
    if (pts && (Math.abs(pts[0].x - p0.x) > 1e-12 || Math.abs(pts[0].y - p0.y) > 1e-12)) {
      const dx = p0.x - pts[0].x, dy = p0.y - pts[0].y;
      next = { ...next, pts: pts.map((q) => ({ ...q, x: q.x + dx, y: q.y + dy })) };
    }
    if (fresh) next = { ...next, xd: { ...e.xd, ...noteXd(r.key, r.kind, { depth: r.depth, name: r.name, pitch: r.pitch, count: r.count, ang: r.ang, hole: g.hole, thread: g.thread }) } };
    if (next !== e) { doc.update(e.id, next); n++; }
  }
  for (const e of [...doc.model.values()]) {
    if (!e.xd || !e.xd[APP2]) continue;
    const r = readNoteXd2(e), cir = r && byKey.get(r.key), out = r && byKey.get(r.key2);
    if (!cir || !out || out.r <= cir.r || (only && !only.has(r.key) && !only.has(r.key2))) continue;
    const hole = fresh ? g.hole : r.hole, num = lengthWriter(doc, g.set);
    const text = boreText(hole, { kind: r.kind, dia: 2 * cir.r, depth: r.depth || null, outer: 2 * out.r, cdepth: r.cdepth, angle: r.cdepth, count: r.count }, num);
    const u = { x: Math.cos(r.ang), y: Math.sin(r.ang) }, p0 = { x: out.cx + u.x * out.r, y: out.cy + u.y * out.r };
    const pts = Array.isArray(e.pts) && e.pts.length >= 2 ? e.pts : null;
    let next = e;
    if (text !== e.s) next = { ...next, s: text };
    if (pts && (Math.abs(pts[0].x - p0.x) > 1e-12 || Math.abs(pts[0].y - p0.y) > 1e-12)) {
      const dx = p0.x - pts[0].x, dy = p0.y - pts[0].y;
      next = { ...next, pts: pts.map((q) => ({ ...q, x: q.x + dx, y: q.y + dy })) };
    }
    if (fresh) next = { ...next, xd: { ...e.xd, ...noteXd2(r.key, r.key2, r.kind, { depth: r.depth, cdepth: r.cdepth, count: r.count, ang: r.ang, hole: g.hole }) } };
    if (next !== e) { doc.update(e.id, next); n++; }
  }
  return n;
}
def('UPDATENOTES', ['UNOTES'], async (c) => {
  const n = updateNotes(c.doc, true);
  c.print(t('hole.updated', { n }));
}, { help: () => t('hole.update.help') });

// ---- the note follows its circle ----
const state = new WeakMap();
const scan = (doc) => { const ids = new Set(); for (const e of doc.model.values()) if (e.xd && (e.xd[APP] || e.xd[APP2])) ids.add(e.id); return ids; };
Doc.editHooks.add((doc, ops) => {
  let s = state.get(doc);
  if (!s || doc.nextId < s.n) { s = { ids: scan(doc), n: doc.nextId }; state.set(doc, s); }
  s.n = doc.nextId;
  for (const op of ops) if (op.after && op.after.xd && (op.after.xd[APP] || op.after.xd[APP2]) && op.map === doc.model) s.ids.add(op.id);
  if (!s.ids.size) return;
  const keys = new Set();
  for (const id of [...s.ids]) { const e = doc.model.get(id); if (!e) { s.ids.delete(id); continue; } const r = readNoteXd(e), r2 = readNoteXd2(e); if (r) keys.add(r.key); if (r2) { keys.add(r2.key); keys.add(r2.key2); } }
  if (!keys.size) return;
  const hit = new Set();
  for (const op of ops) if (op.map === doc.model) for (const o of [op.before, op.after]) if (o && o.type === 'circle' && keys.has(o.key)) hit.add(o.key);
  if (!hit.size) return;
  rewrite(doc, groupsOf(doc), false, hit);
});
