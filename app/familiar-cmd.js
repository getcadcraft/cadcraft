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
import { commandRegistry, lookup, matchProps } from './commands.js';
import { changeable } from './propcmds.js';
import { objectStyle, setObjectStyle } from './stb.js';
import { fixedHeight } from './textstyles.js';
import { toolFromEntity, hatchSettings } from './toolpalettes.js';

const def = commandRegistry.add, opt = commandRegistry.option;

def('OPTIONS', ['OP', 'PREFERENCES'], async (c) => {
  if (!c.host.openSettings?.()) c.print(t('familiar.options.browser'));
}, { noRepeat: true, keepSelection: true, help: () => t('familiar.options.help') });

def('DSETTINGS', ['DS', 'SE', 'DDRMODES'], async (c) => {
  c.print(t('familiar.dsettings.rest'));
  c.host.openSnapKinds?.();
}, { noRepeat: true, keepSelection: true, help: () => t('familiar.dsettings.help') });

const MAX = 2048;   // as Properties
/** Is the next answer of the routine, script or button one more word for this command, and not the next command? */
function wordNext(E) {
  const a = (E.ahead?.() || [])[0];
  if (typeof a !== 'string' || a === '\\') return false;
  return !(lookup(a) || E.variableCommand?.(a)) || (!E.fromScript && !E.ahead.button && /^\w/.test(a) && !a.startsWith('_'));   // in a routine "Layout" is a word, "_.LAYOUT" a command
}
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
    if (String(c.engine.invoked || '').startsWith('-') && wordNext(c.engine)) {   // then the place in that file, and a description
      const place = (await c.string(t('hlink.place'), { raw: true })).trim();
      if (place) url += '#' + place;
      if (wordNext(c.engine)) await c.string(t('hlink.about'), { raw: true });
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
  const n = r?.value?.n ?? ((r?.option || r) === 'A' ? Infinity : 1), tries = c.doc.liveHook ? 50 : 1;
  let done = 0;
  for (let idle = 0; done < n && idle < tries;) if (c.doc.redo()) { done++; idle = 0; } else idle++;   // in a live session a step someone else has built on gives nothing, and the next one may still work
  c.print(done ? t('mredo.done', { n: done }) : t('cmd.redo.nothing_redo'));
}, { noRepeat: true, noSquash: true, help: () => t('mredo.help') });   // noSquash: each step put back keeps its own name

const DIMS = { linear: 'DIMLINEAR', aligned: 'DIMALIGNED', radius: 'DIMRADIUS', diameter: 'DIMDIAMETER', angular: 'DIMANGULAR', ordinate: 'DIMORDINATE', arc: 'DIMARC', jogged: 'DIMJOGGED' };
const KINDS = { line: 'LINE', poly: 'PLINE', circle: 'CIRCLE', arc: 'ARC', ellipse: 'ELLIPSE', spline: 'SPLINE', point: 'POINT', xline: 'XLINE', ray: 'RAY', hatch: 'HATCH', insert: 'INSERT' };
/** The command that draws an object like `e`, or null. */
export function commandFor(doc, e) {
  if (e.type === 'dim') return DIMS[e.kind] || null;
  if (e.type === 'mleader') return e.legacy ? 'LEADER' : 'MLEADER';
  if (e.type === 'text') return e.attdef ? null : e.ww > 0 || e.va === 'top' || String(e.s).includes('\n') ? 'MTEXT' : 'TEXT';
  if (e.type === 'insert' && (e.block.startsWith('*') || doc.blocks.get(e.block)?.xref)) return null;
  return KINDS[e.type] || null;
}

const STYLE = { text: ['style', 'font', 'wf', 'obl', 'ann', 'as'], dim: ['dimstyle', 'ann', 'as'], mleader: ['mls', 'st', 'h', 'tst', 'ov', 'curve'], hatch: ['ox', 'oy', 'bg', 'island'] };
/** `made`, an object just drawn, with the look of `src`: its layer, color and so on, and its style. `pattern` false = a hatch keeps its own pattern. */
function like(doc, src, made, pattern = true) {
  let n = matchProps(src, made, { layer: true, color: true, lt: true, lts: true, lw: true, tr: true, th: true, dim: true, hatch: pattern });
  if (src.type !== 'hatch' || pattern) for (const k of STYLE[src.type] || []) if (src[k] === undefined) delete n[k]; else n[k] = structuredClone(src[k]);
  if (src.type === 'text' && fixedHeight(doc) > 0) n.h = src.h;   // the current style has a height of its own, so the command did not ask
  const style = objectStyle(src);
  if (style || objectStyle(n)) n = setObjectStyle(n, style || null);
  return n;
}

def('ADDSELECTED', [], async (c) => {
  const doc = c.doc, pre = [...(c.host.selection || [])].filter((id) => doc.get(id));
  const id = pre.length === 1 ? pre[0] : (await c.entity(t('addsel.pick'), { none: true }))?.id, src = id ? doc.get(id) : null;
  if (!src) return;
  const name = commandFor(doc, src), cmd = name && lookup(name);
  if (!cmd) { c.print(t('addsel.other')); return; }
  const E = c.engine, cur = doc.current, was = { h: cur.textHeight, hatch: E.hatch, block: E.lastBlock }, hooks = doc.constructor.editHooks;
  let hatch = null, lib = null;   // what HATCH starts with, and the lines of a pattern of the hatch's own (as _TPHATCH)
  if (src.type === 'text') cur.textHeight = src.h;
  if (src.type === 'hatch') {
    const { tool } = toolFromEntity(doc, src);
    E.hatch = { pattern: 'ANSI31', scale: 1, angle: 0, ...(tool ? hatchSettings(tool) : {}), ...(was.hatch?.assoc === undefined ? {} : { assoc: was.hatch.assoc }) };
    hatch = JSON.stringify(E.hatch);
    if (tool?.patdef) { E.hatchLib ??= new Map(); lib = { name: tool.pattern, was: E.hatchLib.get(tool.pattern) }; E.hatchLib.set(tool.pattern, { description: '', lines: tool.patdef }); }
  }
  const drawn = (e) => like(doc, src, e, src.type !== 'hatch' || JSON.stringify(E.hatch) === hatch);   // another pattern chosen meanwhile stays
  /** Each object this window draws meanwhile takes the look as it is added, in the same step. The current settings are left alone. */
  const hook = (d, ops) => {
    if (d !== doc || E.running !== 'ADDSELECTED') return;
    for (const op of ops) { const e = op.map && !op.before && op.after ? op.map.get(op.id) : null; if (e?.type === src.type) d.update(op.id, drawn(e), op.map); }
  };
  let asked = src.type !== 'insert';   // INSERT asks for the name first: it is known
  const view = (e) => (e?.type === src.type ? drawn(e) : e), ctx = Object.create(c, {
    string: { value: (...a) => { if (asked) return c.string(...a); asked = true; return Promise.resolve(src.block); } },
    ...(src.type === 'hatch' ? {} : { preview: { value: (f) => c.preview(typeof f === 'function' ? (p) => (f(p) || []).map(view) : f && f.map(view)) } }),
  });
  c.host.setSelection(new Set());
  c.print(t('cmd.echo', { name }));
  hooks.add(hook);
  try { await cmd.fn(ctx, E); } finally {
    hooks.delete(hook);
    cur.textHeight = was.h; E.hatch = was.hatch; E.lastBlock = was.block;
    if (lib) { if (lib.was) E.hatchLib.set(lib.name, lib.was); else E.hatchLib.delete(lib.name); }
  }
}, { help: () => t('addsel.help') });
