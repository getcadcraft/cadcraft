/* SPDX-License-Identifier: Apache-2.0 */
/**
 * drafting-line-cmd.js — drafting settings typed as commands, as scripts and LISP routines give them: ORTHO, SNAP, -OSNAP, COLOR and REDRAW.
 * Registered through commands.js's registry when imported (cadcraft.js; Node tests).
 *
 *   ORTHO   ON / OFF
 *   SNAP    ON / OFF, or a spacing: Grid snap follows the grid, so that is the grid's spacing, and snap comes on
 *   -OSNAP  the running object snaps, by name with commas: END,MID,CEN; NONE or OFF for none. OSNAP takes them too in a routine or script
 *   COLOR   the color for new objects: 1-255, a name, r,g,b, #rrggbb, ByLayer or ByBlock
 *   REDRAW  draws the screen again
 *
 * The values are the ones ORTHOMODE, SNAPMODE, OSMODE and CECOLOR show (sysvar-table.js, lisp/host-cad.js). DOM-free.
 */
import { t } from './i18n.js';
import { commandRegistry, snapWord } from './commands.js';
import { installLisp } from './lisp/install.js';
import { parseColor } from './color-dialog.js';
import { ACI_NAME_KEYS } from './propcmds.js';
import { gridOf, gridPatch } from './gridspec.js';
import { formatLength, unitsOf } from './units.js';

const def = commandRegistry.add, opt = commandRegistry.option;
const cadOf = (engine) => installLisp.ctx.session(engine).cad;
const int = (v) => (v && typeof v === 'object' ? v.i : v);

/** The running object snaps and their bit in OSMODE; 16384 = all off for now. */
export const SNAP_BITS = { end: 1, mid: 2, cen: 4, node: 8, quad: 16, int: 32, ins: 64, perp: 128, tan: 256, near: 512, gcen: 1024 };
const OFF = 16384;

/** Snaps other programs have and CadCraft does not: a routine that names one goes on with the rest. */
const OTHER = /^(ext(ension)?|par(allel)?|app(int|arent)?)$/;

/** "END,_mid,int" → { n: the OSMODE value, left: names of snaps we do not have }, or { bad } with the word that is no object snap. NONE and OFF are 0. */
export function osnapModes(text) {
  let n = 0;
  const left = [], words = String(text ?? '').split(/[,\s]+/).map((w) => w.replace(/^_/, '').toLowerCase()).filter(Boolean);
  for (const w of words) {
    const kind = w === 'off' ? 'none' : snapWord(w)?.kind;
    if (kind === 'none' && words.length === 1) return { n: 0, left };
    if (OTHER.test(w)) left.push(w.toUpperCase());
    else if (SNAP_BITS[kind]) n |= SNAP_BITS[kind];
    else return { bad: w };
  }
  return { n, left };
}
/** OSMODE as names, as -OSNAP takes them: "END,MID", or NONE. */
export const osnapNames = (n) => (n & OFF ? '' : Object.entries(SNAP_BITS).filter(([, bit]) => n & bit).map(([k]) => k.toUpperCase()).join(',')) || 'NONE';

async function onOff(c, prompt, name) {
  const cad = cadOf(c.engine), now = int(cad.getvar(name)) ? 'ON' : 'OFF';
  const k = await c.keyword(prompt, { options: [opt('ON', 'ON'), opt('OFF', 'OFF')], default: now });
  const on = (k?.option ?? k) === 'ON';
  cad.setvar(name, { i: on ? 1 : 0 });
  return on;
}

def('ORTHO', [], async (c) => {
  c.print(t((await onOff(c, t('draftline.ortho.ask'), 'ORTHOMODE')) ? 'draftline.ortho.on' : 'draftline.ortho.off'));
}, { noRepeat: true, keepSelection: true, help: () => t('draftline.ortho.help') });

def('SNAP', [], async (c) => {
  const cad = cadOf(c.engine), doc = c.doc, g = gridOf(doc.meta), len = (v) => formatLength(v, unitsOf(doc.meta));
  const set = (on) => { cad.setvar('SNAPMODE', { i: on ? 1 : 0 }); c.print(t(on ? 'draftline.snap.on' : 'draftline.snap.off')); };
  for (;;) {
    const a = await c.number(t('draftline.snap.ask') + (g.set ? ' <' + len(g.step) + '>' : ''), { length: true, none: true, options: [opt('ON', 'ON'), opt('OFF', 'OFF')] });
    if (a === null || a === undefined || a === '') return;
    if (a?.option) { set(a.option === 'ON'); return; }
    const patch = typeof a === 'number' ? gridPatch(doc.meta, { step: a }) : null;
    if (!patch) { c.print(t('draftline.snap.bad')); continue; }
    if (!g.set || g.step !== a) { doc.change('SNAP', () => doc.setMeta(patch)); c.print(t('draftline.snap.grid', { step: len(a) })); }
    set(true);
    return;
  }
}, { noRepeat: true, keepSelection: true, help: () => t('draftline.snap.help') });

/** Is the next answer of the routine or script that runs this one for -OSNAP? (engine.ahead: purge-line.js) */
const snapsAhead = (e) => { const a = e.ahead?.()[0]; return typeof a === 'string' && a.trim() !== '' && !/^insert$/i.test(a.trim()) && !osnapModes(a).bad; };   // INSERT on the next line of a script is the command

async function osnapLine(c) {
  const cad = cadOf(c.engine), now = int(cad.getvar('OSMODE'));
  const a = await c.keyword(t('draftline.osnap.ask') + ' <' + osnapNames(now) + '>', { none: true, accept: (s) => { const r = osnapModes(s); if (r.bad) c.print(t('draftline.osnap.bad', { word: r.bad })); return r.bad ? null : r; } });
  const r = a?.value;
  if (!r) return;   // Enter: as they are
  for (const word of r.left) c.print(t('draftline.osnap.left', { word }));
  if (r.n || !r.left.length) cad.setvar('OSMODE', { i: r.n || OFF | (now & (OFF - 1)) });   // none: off, and the ones that were ticked stay for F3
  c.print(t('draftline.osnap.now', { list: osnapNames(int(cad.getvar('OSMODE'))) }));
}
// `given`: OSNAP (commands.js) opens the menu, but a routine or a script that says which snaps it wants gets those, and no window
def('-OSNAP', ['-OS'], osnapLine, { given: snapsAhead, noRepeat: true, keepSelection: true, help: () => t('draftline.osnap.help') });

def('COLOR', ['COL', 'COLOUR', '-COLOR', '-COLOUR'], async (c) => {
  const cad = cadOf(c.engine), names = Object.fromEntries(ACI_NAME_KEYS.map((k, i) => [i + 1, t(k)]));
  const take = (only) => (s) => { const v = parseColor(s.replace(/^_/, '').replace(/^RGB:/i, ''), names); if (v && (!only || typeof v.value === 'string')) return v; c.print(t('draftline.color.bad', { value: s })); return null; };
  let a = await c.keyword(t('draftline.color.ask') + ' <' + cad.getvar('CECOLOR') + '>', { none: true, options: [opt('T', 'Truecolor')], accept: take(false) });
  if (a?.option === 'T') a = await c.keyword(t('cmd.chprop.rgb'), { none: true, accept: take(true) });
  if (!a?.value) return;   // Enter: as it is
  const v = a.value.value, rgb = typeof v === 'string' ? [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16)).join(',') : null;
  cad.setvar('CECOLOR', v === null ? 'BYLAYER' : v === 0 ? 'BYBLOCK' : rgb ? 'RGB:' + rgb : String(v));
  c.host.setSelection(new Set(c.host.selection));   // the Properties panel shows the new color
}, { noRepeat: true, keepSelection: true, help: () => t('draftline.color.help') });

def('REDRAW', ['REDRAWALL'], async (c) => { c.host.redraw?.(); }, { noRepeat: true, keepSelection: true, help: () => t('draftline.redraw.help') });
