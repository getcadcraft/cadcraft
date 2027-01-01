/* SPDX-License-Identifier: Apache-2.0 */
/**
 * drafting-line-cmd.js — drafting settings typed as commands, as scripts and LISP routines give them: ORTHO, SNAP, -OSNAP, COLOR and REDRAW.
 * Registered through commands.js's registry when imported (cadcraft.js; Node tests).
 *
 *   ORTHO   ON / OFF
 *   SNAP    ON / OFF, or a spacing: Grid snap follows the grid, so that is the grid's spacing, and snap comes on
 *   -OSNAP  the running object snaps, by name with commas: END,MID,CEN; NONE or OFF for none. OSNAP in a routine or script asks the same
 *   COLOR   the color for new objects: 1-255, a name, r,g,b, #rrggbb, ByLayer or ByBlock
 *   REDRAW  draws the screen again
 *
 * The values are the ones ORTHOMODE, SNAPMODE, OSMODE and CECOLOR show (sysvar-table.js, lisp/host-cad.js). DOM-free.
 */
import { t } from './i18n.js';
import { commandRegistry, snapWord } from './commands.js';
import { installLisp } from './lisp/install.js';
import { parseColor } from './color-dialog.js';
import { gridOf, gridPatch } from './gridspec.js';
import { formatLength, unitsOf } from './units.js';

const def = commandRegistry.add, opt = commandRegistry.option;
const cadOf = (engine) => installLisp.ctx.session(engine).cad;
const int = (v) => (v && typeof v === 'object' ? v.i : v);

/** The running object snaps and their bit in OSMODE; 16384 = all off for now. */
export const SNAP_BITS = { end: 1, mid: 2, cen: 4, node: 8, quad: 16, int: 32, ins: 64, perp: 128, tan: 256, near: 512, gcen: 1024 };
const OFF = 16384;

/** "END,_mid,int" → the OSMODE value, or { bad } with the word that is no object snap. NONE and OFF are 0. */
export function osnapModes(text) {
  let n = 0;
  const words = String(text ?? '').split(/[,\s]+/).map((w) => w.replace(/^_/, '').toLowerCase()).filter(Boolean);
  for (const w of words) {
    if (w === 'off') { if (words.length === 1) return 0; return { bad: w }; }
    const kind = snapWord(w)?.kind;
    if (kind === 'none' && words.length === 1) return 0;
    if (!SNAP_BITS[kind]) return { bad: w };
    n |= SNAP_BITS[kind];
  }
  return n;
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

/** -OSNAP, and OSNAP when a routine or a script runs it: the menu would leave those waiting. */
export async function osnapLine(c) {
  const cad = cadOf(c.engine);
  for (;;) {
    const s = String(await c.string(t('draftline.osnap.ask'), { spaceEnds: true, default: osnapNames(int(cad.getvar('OSMODE'))) }) ?? '').trim();
    const n = osnapModes(s);
    if (n?.bad) { c.print(t('draftline.osnap.bad', { word: n.bad })); continue; }
    cad.setvar('OSMODE', { i: n || OFF | (int(cad.getvar('OSMODE')) & (OFF - 1)) });   // none: off, and the ones that were ticked stay for F3
    c.print(t('draftline.osnap.now', { list: osnapNames(n) }));
    return;
  }
}
def('-OSNAP', ['-OS'], osnapLine, { noRepeat: true, keepSelection: true, help: () => t('draftline.osnap.help') });

def('COLOR', ['COL', 'COLOUR', '-COLOR', '-COLOUR'], async (c) => {
  const cad = cadOf(c.engine);
  for (;;) {
    const s = String(await c.string(t('draftline.color.ask'), { spaceEnds: true, default: cad.getvar('CECOLOR') }) ?? '').trim().replace(/^_/, '');
    const v = parseColor(s.replace(/^RGB:/i, ''));
    if (!v) { c.print(t('draftline.color.bad', { value: s })); continue; }
    const rgb = typeof v.value === 'string' ? [1, 3, 5].map((i) => parseInt(v.value.slice(i, i + 2), 16)).join(',') : null;
    cad.setvar('CECOLOR', v.value === null ? 'BYLAYER' : v.value === 0 ? 'BYBLOCK' : rgb ? 'RGB:' + rgb : String(v.value));
    c.host.setSelection(new Set(c.host.selection));   // the Properties panel shows the new color
    return;
  }
}, { noRepeat: true, keepSelection: true, help: () => t('draftline.color.help') });

def('REDRAW', ['REDRAWALL'], async (c) => { c.host.redraw?.(); }, { noRepeat: true, keepSelection: true, help: () => t('draftline.redraw.help') });
