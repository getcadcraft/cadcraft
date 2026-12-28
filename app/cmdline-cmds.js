/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cmdline-cmds.js — the command line as people coming from AutoCAD type it (s-3285, s-3287, s-3289). DOM-free.
 *
 *   A setting's name (CLAYER, OSMODE, MIRRTEXT …) shows its value and asks for a new one (Engine.variableCommand; the values
 *   are lisp/host-cad.js getvar / setvar, its registry sysvar-table.js). Names that are commands stay commands.
 *   SETVAR       a name, or ? and a wildcard to list them
 *   PAN          base point, then second point (also 'PAN inside a command)
 *   Engine.askMean(typed, name)   "Did you mean NAME?": it runs only on Yes
 */
import { Engine, commandRegistry } from './commands.js';
import { installLisp } from './lisp/install.js';
import { defaultSysvarNames } from './lisp/host-cad.js';
import { SYSVARS, COMPUTED_VARS } from './sysvar-table.js';
const isInt = (v) => !!v && typeof v === 'object' && 'i' in v;   // a LISP integer is { i }
import { wcmatch } from './lisp/wild.js';
import { t } from './i18n.js';

const def = commandRegistry.add;

let NAMES = null;
/** Every variable's name, sorted. */
export function variableNames() {
  return (NAMES ||= [...new Set([...defaultSysvarNames(), ...COMPUTED_VARS, ...SYSVARS.keys()])].sort());
}
export const isVariable = (word) => variableNames().includes(String(word ?? '').trim().toUpperCase().replace(/^[_.']+/, ''));

const cadOf = (engine) => installLisp.ctx.session(engine).cad;
const show = (v) => (Array.isArray(v) ? v.map(show).join(',') : isInt(v) ? String(v.i) : typeof v === 'string' ? '"' + v + '"' : String(Number(Number(v).toFixed(8))));

// kept for scripts to read back; CadCraft does not act on them
const storedOnly = (name) => !SYSVARS.has(name) && !COMPUTED_VARS.includes(name) && name !== 'CMDECHO' && !/^USER[IRS]\d$/.test(name);

/** The value typed, in the current value's type → value, or undefined when it does not read as one. */
function parseValue(cur, text) {
  const s = text.trim();
  if (typeof cur === 'string') return s.replace(/^"(.*)"$/, '$1');
  if (Array.isArray(cur)) {
    const parts = s.split(',').map(Number);
    return parts.length >= 2 && parts.every(Number.isFinite) ? parts : undefined;
  }
  const n = s === '' ? NaN : Number(s);
  if (!Number.isFinite(n)) return undefined;
  return isInt(cur) && !Number.isInteger(n) ? undefined : n;
}

/** Show a variable and, unless it is read-only, take a new value (Enter keeps it). */
async function askValue(c, name) {
  const cad = cadOf(c.engine), cur = cad.getvar(name);
  if (cur === null || cur === undefined) { c.print(t('cmd.sysvar.unknown', { name })); return; }
  const probe = SYSVARS.get(name);
  if ((probe && !probe.set) || (!probe && cad.setvar && readOnly(name))) { c.print(t('cmd.sysvar.readonly', { name, value: show(cur) })); return; }
  const typed = String(await c.string(t('cmd.sysvar.enter', { name, value: show(cur) }), { spaceEnds: true })).trim();
  if (!typed) return;
  const v = parseValue(cur, typed);
  const r = v === undefined ? { error: 'bad value' } : cad.setvar(name, v);
  if (r !== true) { c.print(t(r?.error === 'read-only' ? 'cmd.sysvar.readonly' : 'cmd.sysvar.bad', { name, value: show(cur) })); return; }
  if (storedOnly(name)) c.print(t('cmd.sysvar.stored', { name }));
}

const RO = new Set(['CMDACTIVE', 'CMDNAMES', 'DWGNAME', 'DWGPREFIX', 'EXTMIN', 'EXTMAX', 'ACADVER', 'PRODUCT', 'PLATFORM', 'DATE', 'CDATE', 'MILLISECS', 'LASTPOINT', 'VIEWCTR', 'VIEWSIZE', 'SCREENSIZE', 'UNDOCTL', 'UCSORG', 'UCSXDIR', 'UCSYDIR', 'UCSNAME', 'WORLDUCS', 'CVPORT']);
const readOnly = (name) => RO.has(name);

/** A variable's name typed as a command. null when `word` is not a variable. */
Engine.prototype.variableCommand = function variableCommand(word) {
  const name = String(word ?? '').trim().toUpperCase().replace(/^[_.']+/, '');
  if (!isVariable(name)) return null;
  return { name, aliases: [], fn: (c) => askValue(c, name), keepSelection: true, variable: true };
};

/** "Did you mean NAME?" — NAME runs only on Yes; anything else typed is taken as the next command line. */
Engine.prototype.askMean = function askMean(typed, name) {
  let yes = false, other = '';
  const fn = async (c) => {
    const r = await c.keyword(t('cmd.mean.ask', { typed, name }), {
      options: [{ key: 'Y', label: t('opt.yes'), en: 'Yes' }, { key: 'N', label: t('opt.no'), en: 'No' }],
      none: true, accept: (s) => s,
    });
    if (r?.option === '_typed') other = r.value;
    else yes = (r?.option || r) === 'Y';
  };
  return this.run('_MEAN', { name: '_MEAN', aliases: [], fn, hidden: true, quiet: true, noRepeat: true, keepSelection: true, noSquash: true })
    .then(() => { if (yes) return this.text(name); if (other) return this.text(other); return undefined; });
};

def('SETVAR', ['SET'], async (c) => {
  let name = String(await c.string(t('cmd.setvar.ask'), { spaceEnds: true })).trim().toUpperCase();
  if (name === '?') {
    const pat = String(await c.string(t('cmd.setvar.list'), { default: '*' })).trim().toUpperCase() || '*';
    const cad = cadOf(c.engine);
    const lines = variableNames().filter((n) => wcmatch(n, pat)).map((n) => { const v = cad.getvar(n); return v === null || v === undefined ? null : n + ' = ' + show(v) + (RO.has(n) || (SYSVARS.has(n) && !SYSVARS.get(n).set) ? ' ' + t('cmd.setvar.ro') : ''); }).filter(Boolean);
    c.print(lines.length ? lines.join('\n') : t('cmd.sysvar.unknown', { name: pat }));
    return;
  }
  if (name) await askValue(c, name);
}, { noRepeat: false, keepSelection: true, help: () => t('cmd.setvar.help') });

def('PAN', ['P', '-PAN'], async (c) => {
  const a = await c.point(t('cmd.pan.base'), { none: true });
  if (!a) { c.print(t('cmd.pan.drag')); return; }
  const b = await c.point(t('cmd.pan.second'), { base: a, none: true });
  const r = c.host.viewRect?.();
  if (!r) return;
  // the view moves so that what was at the first point is at the second (Enter: the first point is the displacement itself)
  const dx = b ? b.x - a.x : a.x, dy = b ? b.y - a.y : a.y;
  c.host.zoomWindow({ x: r.cx - dx - r.w / 2, y: r.cy - dy - r.h / 2 }, { x: r.cx - dx + r.w / 2, y: r.cy - dy + r.h / 2 }, { exact: true });
}, { noRepeat: true, keepSelection: true, help: () => t('cmd.pan.help') });


