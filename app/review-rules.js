/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: a library; findings carry codes and numbers, review-ui.js words them. */
/**
 * review-rules.js — review rules on what changed between two drawings (MW.449). DOM-free.
 *
 *   RULE_KINDS                      the ten kinds, each { kind, weight, settings: defaults }
 *   defaultSet() → rule set         [{ id, kind, on, weight: 'stop'|'warn'|'note', settings }]
 *   cleanSet(obj) → rule set | null   an untrusted set (a file) made safe; unknown kinds dropped
 *   setToText(set) / setFromText(text)    the rule set file (JSON, format 'cadcraft-review-rules')
 *   runReview(result, ctx, set) → findings, stops first
 *       result = compareDrawings(older, newer); ctx = { space, blocksA, blocksB, newer: [entities of the newer space],
 *       allowedLayers: [names] (the standards file's layers; [] = rule idle), lockedLayers: [names], gap }
 *   finding = { key, rule, kind, weight, space, box, ids: [newer ids], idsOld: [older ids], detail: {…numbers/text…} }
 *   acceptFinding(list, key, reason, user, date) → list     keeps the finding, marks it `accepted`
 *   counts(findings) → { stop, warn, note, open }           accepted ones are not counted
 *   findingsCsv(findings, words) → text                     findingsRecord / cleanRecord: what the drawing keeps
 * Maths: plain doubles; distances are in drawing units, compared with a 1e-9 relative slack.
 */
import { boxOf } from './compare-clouds.js';
import { groupBoxes } from './compare-clouds.js';
import { dimMeasure } from './dims.js';
import { WEIGHTS, cleanReview } from './review-file.js';
export { WEIGHTS };
export const cleanRecord = cleanReview;   // what the drawing keeps (review-file.js)
const RANK = { stop: 0, warn: 1, note: 2 };
const CLOUD = 'REV-CLOUD';
const EPS = 1e-9;

export const RULE_KINDS = {
  layerChange: { weight: 'warn', settings: { layers: [], locked: true } },
  moveFar: { weight: 'warn', settings: { distance: 100 } },
  dimValue: { weight: 'stop', settings: { points: true, value: true } },   // value changed, points not / points changed, value not
  dimOverride: { weight: 'warn', settings: {} },
  titleText: { weight: 'stop', settings: { region: null, block: '' } },   // region = { minX, minY, maxX, maxY }
  removedLayer: { weight: 'stop', settings: { layers: ['STRUCT'] } },
  offStandard: { weight: 'warn', settings: {} },
  blockSwap: { weight: 'warn', settings: {} },
  noCloud: { weight: 'stop', settings: { gap: 0 } },
  emptyCloud: { weight: 'note', settings: {} },
};
export const KINDS = Object.keys(RULE_KINDS);
const LIM = { rules: 60, layers: 200, name: 255 };
const clone = (o) => JSON.parse(JSON.stringify(o));
const str = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f‪-‮⁦-⁩]/g, ' ').slice(0, n);
const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

export function defaultSet() {
  return KINDS.map((kind) => ({ id: kind, kind, on: true, weight: RULE_KINDS[kind].weight, settings: clone(RULE_KINDS[kind].settings) }));
}

function cleanSettings(kind, s) {
  const d = RULE_KINDS[kind].settings, o = s && typeof s === 'object' ? s : {}, out = {};
  for (const k of Object.keys(d)) {
    const dv = d[k], v = o[k];
    if (Array.isArray(dv)) out[k] = Array.isArray(v) ? v.map((x) => str(x, LIM.name)).filter(Boolean).slice(0, LIM.layers) : dv.slice();
    else if (typeof dv === 'boolean') out[k] = typeof v === 'boolean' ? v : dv;
    else if (typeof dv === 'number') out[k] = Math.max(0, num(v, dv));
    else if (typeof dv === 'string') out[k] = typeof v === 'string' ? str(v, LIM.name) : dv;
    else if (k === 'region') out[k] = v && [v.minX, v.minY, v.maxX, v.maxY].every(Number.isFinite) ? { minX: Math.min(v.minX, v.maxX), minY: Math.min(v.minY, v.maxY), maxX: Math.max(v.minX, v.maxX), maxY: Math.max(v.minY, v.maxY) } : null;
  }
  return out;
}

export function cleanSet(obj) {
  const list = Array.isArray(obj) ? obj : obj && Array.isArray(obj.rules) ? obj.rules : null;
  if (!list) return null;
  const out = [], seen = new Set();
  for (const r of list.slice(0, LIM.rules)) {
    if (!r || !RULE_KINDS[r.kind]) continue;
    let id = str(r.id || r.kind, 60) || r.kind;
    while (seen.has(id)) id += '+';
    seen.add(id);
    out.push({ id, kind: r.kind, on: r.on !== false, weight: WEIGHTS.includes(r.weight) ? r.weight : RULE_KINDS[r.kind].weight, settings: cleanSettings(r.kind, r.settings) });
  }
  return out.length ? out : null;
}
export const setToText = (set) => JSON.stringify({ format: 'cadcraft-review-rules', version: 1, rules: cleanSet(set) || [] }, null, 1);
export function setFromText(text) {
  if (typeof text !== 'string' || text.length > 400_000) return null;
  try { const o = JSON.parse(text); return o && o.format === 'cadcraft-review-rules' && o.version === 1 ? cleanSet(o) : null; } catch { return null; }
}

/** The title block when none is marked: the lower right corner of a box (right 30 %, lower 25 %). */
export function defaultTitleRegion(box) {
  if (!box) return null;
  const w = box.maxX - box.minX, h = box.maxY - box.minY;
  return { minX: box.maxX - 0.3 * w, minY: box.minY, maxX: box.maxX, maxY: box.minY + 0.25 * h };
}

// ---- geometry helpers
const inter = (a, b) => a.minX <= b.maxX && b.minX <= a.maxX && a.minY <= b.maxY && b.minY <= a.maxY;
const inside = (p, r) => p.x >= r.minX && p.x <= r.maxX && p.y >= r.minY && p.y <= r.maxY;
const mid = (b) => ({ x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 });
const join = (a, b) => (a && b ? { minX: Math.min(a.minX, b.minX), minY: Math.min(a.minY, b.minY), maxX: Math.max(a.maxX, b.maxX), maxY: Math.max(a.maxY, b.maxY) } : a || b);
const same = (a, b) => Math.abs(a - b) <= EPS * Math.max(1, Math.abs(a), Math.abs(b));
const ptSame = (p, q) => (!p && !q) || (p && q && same(p.x, q.x) && same(p.y, q.y));
const up = (s) => String(s ?? '').toUpperCase();
const onLayer = (e, list) => list.some((n) => up(n) === up(e?.layer));
const isDim = (e) => e && e.type === 'dim';
const override = (e) => { const t = e.text ?? ''; return t !== '' && t !== '<>'; };
const r3 = (v) => Math.round(v * 1000) / 1000;

/** Everything the rules read, once: one entry per change. */
function changesOf(space, ctx) {
  const out = [];
  if (!space) return out;
  for (const c of space.changed) { const a = boxOf(c.a, ctx.blocksA), b = boxOf(c.b, ctx.blocksB); out.push({ kind: 'changed', a: c.a, b: c.b, what: c.what, boxA: a, boxB: b, box: join(a, b) }); }
  for (const e of space.added) out.push({ kind: 'added', a: null, b: e, what: [], boxA: null, boxB: boxOf(e, ctx.blocksB), box: boxOf(e, ctx.blocksB) });
  for (const e of space.removed) out.push({ kind: 'removed', a: e, b: null, what: [], boxA: boxOf(e, ctx.blocksA), boxB: null, box: boxOf(e, ctx.blocksA) });
  return out.filter((c) => c.box && String((c.b || c.a).layer).toUpperCase() !== CLOUD);
}

const RULES = {
  layerChange(ch, s, ctx) {
    const names = s.layers.slice(), locked = new Set((s.locked ? ctx.lockedLayers || [] : []).map(up));
    return ch.filter((c) => { const e = c.b || c.a; return onLayer(e, names) || locked.has(up(e.layer)) || (c.a && c.b && (locked.has(up(c.a.layer)) || onLayer(c.a, names))); })
      .map((c) => ({ box: c.box, ids: c.b ? [c.b.id] : [], idsOld: c.a ? [c.a.id] : [], detail: { layer: (c.b || c.a).layer, change: c.kind } }));
  },
  moveFar(ch, s) {
    const out = [];
    for (const c of ch) {
      if (c.kind !== 'changed' || !c.what.includes('moved') || !c.boxA || !c.boxB) continue;
      const p = mid(c.boxA), q = mid(c.boxB), d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d > s.distance * (1 + EPS)) out.push({ box: c.box, ids: [c.b.id], idsOld: [c.a.id], detail: { distance: r3(d), limit: s.distance } });
    }
    return out;
  },
  dimValue(ch, s) {
    const out = [];
    for (const c of ch) {
      if (c.kind !== 'changed' || !isDim(c.a) || !isDim(c.b)) continue;
      const pts = ['p1', 'p2', 'c', 'loc'].every((k) => ptSame(c.a[k], c.b[k]));
      let va = NaN, vb = NaN;
      try { va = dimMeasure(c.a); vb = dimMeasure(c.b); } catch { /* unmeasurable: no finding */ }
      const valueSame = Number.isFinite(va) && Number.isFinite(vb) ? same(va, vb) : true;
      const textSame = (c.a.text ?? '') === (c.b.text ?? '');
      let way = null;
      if (s.value && pts && (!textSame || !valueSame)) way = 'value';   // the number differs with the same points: typed over
      else if (s.points && !pts && valueSame && textSame) way = 'points';   // the points moved and the value did not follow
      if (way) out.push({ box: c.box, ids: [c.b.id], idsOld: [c.a.id], detail: { way, from: r3(va), to: r3(vb) } });
    }
    return out;
  },
  dimOverride(ch) {
    return ch.filter((c) => isDim(c.b) && override(c.b) && (c.kind === 'added' || (c.kind === 'changed' && (c.a.text ?? '') !== (c.b.text ?? ''))))
      .map((c) => ({ box: c.box, ids: [c.b.id], idsOld: c.a ? [c.a.id] : [], detail: { text: str(c.b.text, 120) } }));
  },
  titleText(ch, s, ctx) {
    const out = [];
    for (const c of ch) {
      if (c.kind !== 'changed') continue;
      const reg = s.region || ctx.titleRegion;   // none marked: the lower right corner of the drawing
      const region = reg && c.boxB && inside(mid(c.boxB), reg);
      if (c.b.type === 'text' && c.what.includes('text') && region)
        out.push({ box: c.box, ids: [c.b.id], idsOld: [c.a.id], detail: { from: str(c.a.s, 120), to: str(c.b.s, 120) } });
      else if (c.b.type === 'insert' && s.block && up(c.b.name || c.b.block) === up(s.block))
        out.push({ box: c.box, ids: [c.b.id], idsOld: [c.a.id], detail: { block: s.block } });
    }
    return out;
  },
  removedLayer(ch, s) {
    return ch.filter((c) => c.kind === 'removed' && onLayer(c.a, s.layers)).map((c) => ({ box: c.box, ids: [], idsOld: [c.a.id], detail: { layer: c.a.layer, type: c.a.type } }));
  },
  offStandard(ch, s, ctx) {
    const ok = new Set((ctx.allowedLayers || []).map(up).concat(['0']));
    if (ok.size < 2) return [];   // no standards layers known: idle
    return ch.filter((c) => c.kind === 'added' && !ok.has(up(c.b.layer))).map((c) => ({ box: c.box, ids: [c.b.id], idsOld: [], detail: { layer: c.b.layer } }));
  },
  blockSwap(ch) {
    return ch.filter((c) => c.kind === 'changed' && c.a.type === 'insert' && c.b.type === 'insert' && up(c.a.name || c.a.block) !== up(c.b.name || c.b.block))
      .map((c) => ({ box: c.box, ids: [c.b.id], idsOld: [c.a.id], detail: { from: str(c.a.name || c.a.block, 120), to: str(c.b.name || c.b.block, 120) } }));
  },
  noCloud(ch, s, ctx) {
    const clouds = cloudBoxes(ctx);
    const gap = s.gap > 0 ? s.gap : ctx.gap || 0;
    const groups = groupBoxes(ch.map((c) => c.box), gap);
    return groups.filter((g) => !clouds.some((cl) => inter(g, cl)))
      .map((g) => { const mine = ch.filter((c) => inter(c.box, g)); return { box: g, ids: mine.filter((c) => c.b).map((c) => c.b.id), idsOld: mine.filter((c) => !c.b).map((c) => c.a.id), detail: { count: mine.length, type: [...new Set(mine.map((c) => (c.b || c.a).type))].length === 1 ? (mine[0].b || mine[0].a).type : 'many' } }; });
  },
  emptyCloud(ch, s, ctx) {
    return (ctx.newer || []).filter((e) => up(e.layer) === CLOUD).map((e) => ({ e, box: boxOf2(e, ctx) })).filter((x) => x.box && !ch.some((c) => inter(c.box, x.box)))
      .map((x) => ({ box: x.box, ids: [x.e.id], idsOld: [], detail: {} }));
  },
};
function boxOf2(e, ctx) {   // boxOf leaves the cloud layer out: a cloud's own box is wanted here
  return boxOf({ ...e, layer: '_' }, ctx.blocksB);
}
function cloudBoxes(ctx) { return (ctx.newer || []).filter((e) => up(e.layer) === CLOUD).map((e) => boxOf2(e, ctx)).filter(Boolean); }

const keyOf = (rule, space, f) => [rule.kind, rule.id, space, r3(f.box.minX), r3(f.box.minY), r3(f.box.maxX), r3(f.box.maxY), JSON.stringify(f.detail)].join('|');

export function runReview(result, ctx, set = defaultSet()) {
  const space = (result.spaces || []).find((s) => s.name === (ctx.space || '')) || null;
  const ch = changesOf(space, ctx), out = [];
  for (const rule of cleanSet(set) || []) {
    if (!rule.on) continue;
    for (const f of RULES[rule.kind](ch, rule.settings, ctx)) out.push({ key: keyOf(rule, ctx.space || '', f), rule: rule.id, kind: rule.kind, weight: rule.weight, space: ctx.space || '', box: f.box, ids: f.ids, idsOld: f.idsOld, detail: f.detail });
  }
  const seen = new Set();
  return out.filter((f) => !seen.has(f.key) && seen.add(f.key)).sort((a, b) => RANK[a.weight] - RANK[b.weight] || b.box.maxY - a.box.maxY || a.box.minX - b.box.minX);
}

export function acceptFinding(list, key, reason, user = '', date = '') {
  const why = str(reason, 300).trim();
  if (!why) return list;   // an acceptance needs its reason
  return list.map((f) => (f.key === key ? { ...f, accepted: { reason: why, user: str(user, 120), date: str(date, 40) } } : f));
}
export function counts(list) {
  const c = { stop: 0, warn: 0, note: 0, open: 0 };
  for (const f of list) if (!f.accepted) { c[f.weight]++; c.open++; }
  return c;
}
/** Run again and keep what was accepted before (matched by key). */
export function carryAccepted(fresh, old) {
  const by = new Map((old || []).filter((f) => f.accepted).map((f) => [f.key, f.accepted]));
  return fresh.map((f) => (by.has(f.key) ? { ...f, accepted: by.get(f.key) } : f));
}

const csvCell = (v) => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
/** words: { head: [8 column names], weight(w), rule(kind), detail(f) } from the app's language. */
export function findingsCsv(list, words) {
  const rows = [words.head];
  for (const f of list) rows.push([words.weight(f.weight), words.rule(f.kind, f.rule), words.detail(f), r3(f.box.minX), r3(f.box.minY), r3(f.box.maxX), r3(f.box.maxY), f.accepted ? words.accepted + ': ' + f.accepted.reason : '']);
  return rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** A report page (HTML, no script, no pictures). words: { title, head: [5 columns: weight, rule, what, place, accepted], weight(w), rule(kind, id), detail(f), accepted, counts, other } */
export function findingsReportHtml(list, words) {
  const c = counts(list);
  const rows = list.map((f) => '<tr class="' + esc(f.weight) + (f.accepted ? ' acc' : '') + '"><td>' + esc(words.weight(f.weight)) + '</td><td>' + esc(words.rule(f.kind, f.rule)) + '</td><td>' + esc(words.detail(f)) + '</td><td>'
    + esc([r3(f.box.minX), r3(f.box.minY), r3(f.box.maxX), r3(f.box.maxY)].join(', ')) + '</td><td>' + (f.accepted ? esc(words.accepted + ': ' + f.accepted.reason + (f.accepted.user ? ' (' + f.accepted.user + (f.accepted.date ? ', ' + f.accepted.date : '') + ')' : '')) : '') + '</td></tr>');
  return '<!doctype html><html><head><meta charset="utf-8"><title>' + esc(words.title) + '</title><style>body{font:14px/1.4 system-ui,sans-serif;margin:2rem}table{border-collapse:collapse;width:100%}th,td{border:1px solid #bbb;padding:.3rem .5rem;text-align:left;vertical-align:top}tr.stop td:first-child{color:#b00020;font-weight:700}tr.warn td:first-child{color:#8a5a00;font-weight:700}tr.acc{color:#777}</style></head><body><h1>'
    + esc(words.title) + '</h1><p>' + esc(words.other) + '</p><p>' + esc(words.counts(c)) + '</p><table><thead><tr>' + words.head.map((h) => '<th>' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' + rows.join('') + '</tbody></table></body></html>\n';
}
