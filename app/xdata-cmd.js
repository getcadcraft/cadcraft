/* SPDX-License-Identifier: Apache-2.0 */
/**
 * xdata-cmd.js — XDLIST, XDATA and REGAPP (0.12 ORS2.11). The engine is xdata.js; LISP reaches the same store through
 * entget / entmod / entmake -3, regapp, xdroom and xdsize (lisp/).
 *   XDLIST (XDL)   select objects: each one's extended data, per application name (CadCraft's own records, read-only, too)
 *   XDATA          select objects, name an application, then Add / Replace / Edit an item / Remove / List. Items: String, Real,
 *                  Integer, Long, Point, Layer, Handle, Begin and End (control braces). A new application name is registered first.
 *   REGAPP         register an application name; Enter alone lists the registered ones
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { typeName } from './doc.js';
import { propsXdata } from './dwg-props.js';
import {
  CODES, XD_LIMIT, isOwn, checkName, isRegistered, registerApp, registered, cleanItems, listOf, itemLine, sizeOf, room, withApp,
} from './xdata.js';

const def = commandRegistry.add, opt = commandRegistry.option;
const pick = (k) => k?.option || k;
const ITEMS = { S: 1000, R: 1040, I: 1070, L: 1071, P: 1010, A: 1003, H: 1005, B: 1002 };   // A = lAyer name, B = Begin, E = End

const word = (code) => t('xd.kind.' + (CODES[code] || 'unknown'));
const describe = (e) => typeName(e);

/** The lines of one object's list. */
export function linesOf(e) {
  const out = [];
  for (const { app, items, own } of listOf(e, propsXdata)) {
    out.push(t(own ? 'xd.app.own' : 'xd.app', { app, n: items.length, bytes: sizeOf(items, app) }));
    items.forEach((it, i) => { const l = itemLine(it); out.push(t('xd.item', { n: i + 1, code: l.code, kind: word(l.code), text: l.text })); });
  }
  return out;
}

/** The objects of a selection that can take a change (editable, and not a table of the file's own). */
const editable = (c, ids) => [...ids].map((id) => c.doc.get(id)).filter((e) => e && c.doc.editable(e));

/** One typed or picked item value → [code, value] | null (the refusal is printed). */
async function askItem(c, key) {
  if (key === 'B') return [1002, '{'];
  if (key === 'E') return [1002, '}'];
  const code = ITEMS[key];
  let raw;
  if (key === 'P') { const p = await c.point(t('xd.ask.point')); if (!p || p.option) return null; raw = [p.x, p.y, 0]; }
  else if (key === 'R') { raw = await c.number(t('xd.ask.real')); if (typeof raw !== 'number') return null; }
  else if (key === 'I' || key === 'L') { raw = await c.number(t(key === 'I' ? 'xd.ask.int' : 'xd.ask.long')); if (typeof raw !== 'number') return null; }
  else return null;
  const r = cleanItems([[code, raw]]);
  if (r.error) { c.print(t('xd.bad.value', { kind: word(code) })); return null; }
  return r.items[0];
}
async function askText(c, key) {
  const code = ITEMS[key];
  const raw = (await c.string(t(key === 'S' ? 'xd.ask.string' : key === 'A' ? 'xd.ask.layer' : 'xd.ask.handle')));
  const s = key === 'S' ? String(raw) : String(raw).trim();
  if (key !== 'S' && !s) return null;
  if (key === 'A' && !c.doc.layers.has(s)) { c.print(t('xd.bad.layer', { name: s })); return null; }
  if (key === 'H') { const id = parseInt(s, 16); if (!Number.isFinite(id) || !c.doc.get(id)) { c.print(t('xd.bad.handle', { handle: s })); return null; } }
  const r = cleanItems([[code, s]]);
  if (r.error) { c.print(t('xd.bad.value', { kind: word(code) })); return null; }
  return r.items[0];
}
const item = (c, key) => (key === 'S' || key === 'A' || key === 'H' ? askText(c, key) : askItem(c, key));

const ITEM_OPTIONS = () => [opt('S', t('xd.o.string')), opt('R', t('xd.o.real')), opt('I', t('xd.o.integer')), opt('L', t('xd.o.long')), opt('P', t('xd.o.point')), opt('A', t('xd.o.layer')), opt('H', t('xd.o.handle')), opt('B', t('xd.o.begin')), opt('E', t('xd.o.end')), opt('D', t('xd.o.done'))]   // cmp-integration;

/** Ask items until Done. */
async function askItems(c) {
  const items = [];
  for (;;) {
    const k = pick(await c.keyword(t('xd.item.prompt', { n: items.length + 1 }), { options: ITEM_OPTIONS(), default: items.length ? 'D' : 'S' }));
    if (!k || k === 'D') break;
    const it = await item(c, k);
    if (it) items.push(it);
  }
  return items;
}

const failure = (c, r, app) => {
  if (r.error === 'readonly') c.print(t('xd.err.readonly', { app }));
  else if (r.error === 'braces') c.print(t('xd.err.braces'));
  else if (r.error === 'room') c.print(t('xd.err.room', { over: r.over, limit: XD_LIMIT }));
  else if (r.error === 'name') c.print(t('xd.err.name'));
  else c.print(t('xd.err.item', { n: r.at ?? 0 }));
};

def('XDLIST', ['XDL'], async (c) => {
  const ids = await c.select(t('xd.select'));
  if (!ids || !ids.size) return;
  let shown = 0;
  for (const id of ids) {
    const e = c.doc.get(id);
    if (!e) continue;
    const lines = linesOf(e);
    if (!lines.length) continue;
    shown++;
    c.print(t('xd.object', { type: describe(e), id: id.toString(16).toUpperCase(), room: room(e) }));
    for (const l of lines) c.print(l);
  }
  if (!shown) c.print(t('xd.none', { n: ids.size }));
}, { keepSelection: true, noRepeat: true, help: () => t('xd.list.help') });

def('REGAPP', [], async (c) => {
  const name = (await c.string(t('xd.regapp.prompt'))).trim();
  if (!name) {
    const list = ['ACAD', 'CADCRAFT', ...registered(c.doc)];
    c.print(t('xd.regapp.list', { n: list.length, list: list.join(', ') }));
    return;
  }
  const r = registerApp(c.doc, name);
  if (r.error) c.print(t('xd.err.name')); else c.print(t(r.added ? 'xd.regapp.added' : 'xd.regapp.had', { app: name }));
}, { noRepeat: true, keepSelection: true, help: () => t('xd.regapp.help') });

def('XDATA', [], async (c) => {
  const sel = await c.select(t('xd.select'));
  if (!sel || !sel.size) return;
  const targets = editable(c, sel);
  if (!targets.length) { c.print(t('xd.locked')); return; }
  const app = (await c.string(t('xd.app.prompt'))).trim();
  if (!app) return;
  if (checkName(app)) { c.print(t('xd.err.name')); return; }
  if (isOwn(app) || /^acad$/i.test(app)) { c.print(t('xd.err.readonly', { app })); return; }
  const key = (e) => Object.keys(e.xd || {}).find((k) => k.toUpperCase() === app.toUpperCase());
  const k = pick(await c.keyword(t('xd.option'), { options: [opt('A', t('xd.o.add')), opt('R', t('xd.o.replace')), opt('E', t('xd.o.edit')), opt('X', t('xd.o.remove')), opt('L', t('xd.o.list'))], default: 'A' }));
  if (!k) return;
  if (k === 'L') { for (const e of targets) { const items = e.xd?.[key(e)] || []; c.print(t('xd.app', { app, n: items.length, bytes: sizeOf(items, app) })); items.forEach((it, i) => { const l = itemLine(it); c.print(t('xd.item', { n: i + 1, code: l.code, kind: word(l.code), text: l.text })); }); } return; }
  const change = (label, make) => {
    const done = [], changes = [];
    for (const e of targets) { const r = make(e, e.xd?.[key(e)] || []); if (r.error) { failure(c, r, app); return null; } changes.push([e, r]); }
    c.doc.change(label, () => { for (const [e, r] of changes) { c.doc.update(e.id, r); done.push(e.id); } });
    return done;
  };
  const reg = () => { if (!isRegistered(c.doc, app)) { registerApp(c.doc, app); c.print(t('xd.regapp.added', { app })); } };
  if (k === 'A' || k === 'R') {
    const items = await askItems(c);
    if (!items.length && k === 'A') { c.print(t('xd.nothing')); return; }
    reg();
    const done = change('XDATA', (e, cur) => withApp(e, key(e) || app, k === 'A' ? [...cur, ...items] : items));
    if (done) c.print(t(k === 'A' ? 'xd.added' : 'xd.replaced', { n: done.length, app }));
  } else if (k === 'X') {
    const n = await c.number(t('xd.remove.which'), { default: 0 });
    const idx = typeof n === 'number' ? Math.round(n) : 0;
    const done = change('XDATA', (e, cur) => (idx > 0 ? (idx <= cur.length ? withApp(e, key(e) || app, cur.filter((_, i) => i !== idx - 1)) : { ...e }) : withApp(e, key(e) || app, [])));
    if (done) c.print(t(idx > 0 ? 'xd.removed.item' : 'xd.removed', { n: done.length, app, item: idx }));
  } else if (k === 'E') {
    const first = targets[0], cur = first.xd?.[key(first)] || [];
    if (!cur.length) { c.print(t('xd.noapp', { app })); return; }
    cur.forEach((it, i) => { const l = itemLine(it); c.print(t('xd.item', { n: i + 1, code: l.code, kind: word(l.code), text: l.text })); });
    const n = Math.round(await c.number(t('xd.edit.which'), { default: 1 }));
    if (!(n >= 1 && n <= cur.length)) { c.print(t('xd.err.item', { n: n || 0 })); return; }
    const was = cur[n - 1][0];
    const ikey = Object.entries(ITEMS).find(([, code]) => code === was)?.[0] || (was >= 1010 && was <= 1013 ? 'P' : was >= 1040 && was <= 1042 ? 'R' : null);
    if (!ikey || was === 1002) { c.print(t('xd.edit.brace')); return; }
    const it = await item(c, ikey);
    if (!it) return;
    const done = change('XDATA', (e, list) => (list.length >= n ? withApp(e, key(e) || app, list.map((x, i) => (i === n - 1 ? [was, it[1]] : x))) : { ...e }));
    if (done) c.print(t('xd.edited', { n: done.length, app, item: n }));
  }
}, { noRepeat: true, help: () => t('xd.help') });
