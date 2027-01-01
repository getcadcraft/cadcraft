/* SPDX-License-Identifier: Apache-2.0 */
/**
 * familiar-cmd.js — commands people know by name from other programs. Registered through commands.js's registry when imported (cadcraft.js;
 * Node tests).
 *
 *   OPTIONS      open the Settings window (host.openSettings)
 *   DSETTINGS    open the list of object snaps, and say where the other drafting settings are
 *   HYPERLINK    give the selected objects a web address, or take it off: the same as Link address in Properties
 *   MREDO        several steps of Redo at once: a number, All or Last
 *   ADDSELECTED  draw another object of the kind you pick, on its layer and with its color, linetype, lineweight and style
 *
 * DOM-free.
 */
import { t } from './i18n.js';
import { commandRegistry, lookup } from './commands.js';
import { changeable } from './propcmds.js';
import { objectStyle, setObjectStyle } from './stb.js';
import { findName as textStyleNamed } from './textstyles.js';

const def = commandRegistry.add, opt = commandRegistry.option;

def('OPTIONS', ['OP', 'PREFERENCES'], async (c) => {
  if (!c.host.openSettings?.()) c.print(t('familiar.options.browser'));
}, { noRepeat: true, keepSelection: true, help: () => t('familiar.options.help') });

def('DSETTINGS', ['DS', 'SE', 'DDRMODES'], async (c) => {
  c.print(t('familiar.dsettings.rest'));
  c.host.openSnapKinds?.();
}, { noRepeat: true, keepSelection: true, help: () => t('familiar.dsettings.help') });

const MAX = 2048;   // as Properties
def('HYPERLINK', ['-HYPERLINK'], async (c) => {
  const next = () => c.engine.ahead?.() || [];
  const k = await c.keyword(t('hlink.option'), { options: [opt('I', t('opt.insert')), opt('R', t('opt.remove'))], default: 'I' }), remove = (k?.option || k) === 'R';
  if (!remove && /^_?O(BJECT)?$/i.test(next()[0])) await c.keyword(t('hlink.option'), { options: [{ key: 'O', label: 'Object' }] });   // a routine of other programs says so first
  const ids = await changeable(c, t('hlink.select'));
  if (!ids.length) return;
  let url = '';
  if (!remove) {
    const had = new Set(ids.map((id) => c.doc.get(id).url || ''));
    url = (await c.string(t('hlink.address'), { raw: true, ...(had.size === 1 && !had.has('') ? { default: [...had][0] } : {}) })).trim();
    if (String(c.engine.invoked || '').startsWith('-') && next().length) {   // then the place in that file, and a description
      const place = (await c.string(t('hlink.place'), { raw: true })).trim();
      if (place) url += '#' + place;
      if (next().length) await c.string(t('hlink.about'), { raw: true });
    }
    if (!url) { c.print(t('hlink.none')); return; }
    if (/^www\./i.test(url)) url = 'https://' + url;
    url = url.slice(0, MAX);
  }
  const change = ids.filter((id) => (c.doc.get(id).url || '') !== url);
  if (change.length) c.doc.change('HYPERLINK', () => { for (const id of change) { const e = { ...c.doc.get(id) }; if (url) e.url = url; else delete e.url; c.doc.update(id, e); } });
  c.print(t(remove ? 'hlink.removed' : 'hlink.done', { n: change.length, url }));
}, { help: () => t('hlink.help') });

def('MREDO', [], async (c) => {
  const r = await c.keyword(t('mredo.ask'), { options: [opt('A', t('opt.all')), opt('L', t('opt.last'))], accept: (s) => (/^\s*\d{1,6}\s*$/.test(s) && +s > 0 ? { n: +s } : null), default: 'L' });
  let n = r?.value?.n ?? ((r?.option || r) === 'A' ? Infinity : 1), done = 0;
  while (n-- > 0 && c.doc.redo()) done++;
  c.print(done ? t('mredo.done', { n: done }) : t('cmd.redo.nothing_redo'));
}, { noRepeat: true, noSquash: true, help: () => t('mredo.help') });   // noSquash: each step put back keeps its own name

const DIMS = { linear: 'DIMLINEAR', aligned: 'DIMALIGNED', radius: 'DIMRADIUS', diameter: 'DIMDIAMETER', angular: 'DIMANGULAR', ordinate: 'DIMORDINATE' };
const KINDS = { line: 'LINE', poly: 'PLINE', circle: 'CIRCLE', arc: 'ARC', ellipse: 'ELLIPSE', spline: 'SPLINE', point: 'POINT', xline: 'XLINE', ray: 'RAY', hatch: 'HATCH', mleader: 'MLEADER', insert: 'INSERT' };
/** The command that draws an object like `e`, or null. */
export function commandFor(doc, e) {
  if (e.type === 'dim') return DIMS[e.kind] || null;
  if (e.type === 'text') return e.attdef ? null : e.ww > 0 || e.va === 'top' || String(e.s).includes('\n') ? 'MTEXT' : 'TEXT';
  if (e.type === 'insert' && (e.block.startsWith('*') || doc.blocks.get(e.block)?.xref)) return null;
  return KINDS[e.type] || null;
}

def('ADDSELECTED', [], async (c) => {
  const doc = c.doc, pre = [...(c.host.selection || [])].filter((id) => doc.get(id));
  const id = pre.length === 1 ? pre[0] : (await c.entity(t('addsel.pick'), { none: true }))?.id, e = id ? doc.get(id) : null;
  if (!e) return;
  const name = commandFor(doc, e), cmd = name && lookup(name);
  if (!cmd) { c.print(t('addsel.other')); return; }
  const cur = doc.current, was = { ...cur, dim: { ...cur.dim } }, E = c.engine, hatch = E.hatch, first = doc.nextId, map = doc.space;
  Object.assign(cur, { layer: e.layer, color: e.color ?? null, linetype: e.lt ?? null, lineweight: e.lw ?? null, bookColor: e.bookColor ? { ...e.bookColor } : undefined });
  if (e.type === 'text') { cur.textHeight = e.h; cur.textStyle = textStyleNamed(doc, e.style || 'Standard') || cur.textStyle; }
  if (e.type === 'dim') { cur.dimstyle = e.dimstyle; cur.dim = { ...cur.dim, ...e.st }; }
  if (e.type === 'hatch' && (e.pattern || (e.solid && !e.grad))) E.hatch = { pattern: e.pattern || 'SOLID', scale: e.pscale ?? 1, angle: e.pangle ?? 0 };
  if (e.type === 'insert') E.lastBlock = e.block;
  c.host.setSelection(new Set());
  c.print(t('cmd.echo', { name }));
  try { await cmd.fn(c, E); } finally {
    for (const k of Object.keys(cur)) if (!(k in was)) delete cur[k];
    Object.assign(cur, was);
    E.hatch = hatch;
    // what a new object does not take from the current settings: transparency, linetype scale, a named plot style
    const style = objectStyle(e), made = [...map.values()].filter((o) => o.id >= first && o.type === e.type);
    if (made.length && (e.tr !== undefined || e.lts !== undefined || style)) {
      doc.change('ADDSELECTED', () => { for (const o of made) { const n = { ...o, ...(e.tr !== undefined ? { tr: e.tr } : {}), ...(e.lts !== undefined ? { lts: e.lts } : {}) }; doc.update(o.id, style ? setObjectStyle(n, style) : n, map); } });
    }
  }
}, { help: () => t('addsel.help') });
