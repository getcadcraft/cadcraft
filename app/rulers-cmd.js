/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rulers-cmd.js — RULERS and GUIDES on the command line (VX.1). The page side is rulers-cad.js (host.rulers).
 *   RULERS (RULER)   on / off / toggle, the ruler units, and where the rulers count zero
 *   GUIDES (GUIDE)   add a horizontal or vertical guide at a typed position, lock / unlock, hide / show, clear, list
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';

const def = commandRegistry.add;
const O = (key, label) => ({ key, label, en: label });
const kwOf = (k) => String(typeof k === 'string' ? k : k?.option || '').toUpperCase();
const word = (on) => t(on ? 'rulers.word.on' : 'rulers.word.off');
const UNITS = ['follow', 'mm', 'cm', 'm', 'in', 'ft', 'pt'];

def('RULERS', ['RULER'], async (c) => {
  const R = c.host.rulers;
  if (!R) { c.print(t('rulers.cmd.unavailable')); return; }
  const on = R.shown();
  const k = kwOf(await c.keyword(t('rulers.cmd.ask', { now: word(on) }), { options: [O('ON', 'ON'), O('OFF', 'OFF'), O('T', t('rulers.opt.toggle')), O('U', t('rulers.opt.units')), O('Z', t('rulers.opt.zero')), O('R', t('rulers.opt.reset'))], default: on ? 'OFF' : 'ON' }));
  if (!k) return;
  if (k === 'U') {
    const u = String(await c.string(t('rulers.cmd.units.ask', { list: UNITS.map((x) => (x === 'follow' ? t('rulers.opt.follow') : x)).join(', ') }), { default: R.unit() === 'follow' ? t('rulers.opt.follow') : R.unit() }) || '').trim().toLowerCase();
    const pick = u === t('rulers.opt.follow').toLowerCase() || u === 'follow' || u === 'f' ? 'follow' : UNITS.find((x) => x === u);
    if (!pick) { c.print(t('rulers.cmd.units.bad')); return; }
    R.setUnit(pick); c.host.setToggle?.('rulers', true); c.print(t('rulers.cmd.units.done', { unit: pick === 'follow' ? t('rulers.opt.follow') : pick }));
    return;
  }
  if (k === 'Z') {
    const p = await c.point(t('rulers.cmd.zero.ask'), { none: true });
    if (p && typeof p.x === 'number') { R.setOrigin({ x: p.x, y: p.y }); c.host.setToggle?.('rulers', true); c.print(t('rulers.cmd.zero.done')); }
    return;
  }
  if (k === 'R') { R.setOrigin(null); c.print(t('rulers.zero.reset')); return; }
  const want = k === 'T' ? !on : k === 'ON';
  c.host.setToggle?.('rulers', want);
  c.print(t(want ? 'rulers.cmd.on' : 'rulers.cmd.off'));
}, { noRepeat: true, keepSelection: true, help: () => t('rulers.cmd.help') });

def('GUIDES', ['GUIDE'], async (c) => {
  const R = c.host.rulers;
  if (!R) { c.print(t('rulers.cmd.unavailable')); return; }
  const lk = R.locked();
  c.print(t('rulers.guides.now', { n: R.list().length, lock: word(lk), show: word(R.guidesShown()) }));
  const k = kwOf(await c.keyword(t('rulers.guides.ask'), { options: [O('H', t('rulers.opt.horizontal')), O('V', t('rulers.opt.vertical')), O('L', t(lk ? 'rulers.opt.unlock' : 'rulers.opt.lock')), O('S', t(R.guidesShown() ? 'rulers.opt.hide' : 'rulers.opt.show')), O('C', t('rulers.opt.clear')), O('I', t('rulers.opt.list'))], default: 'H' }));
  if (!k) return;
  if (k === 'H' || k === 'V') {
    if (R.locked()) { c.print(t('rulers.locked')); return; }
    const axis = k === 'H' ? 'h' : 'v';
    const txt = await c.string(t(axis === 'h' ? 'rulers.guides.at.h' : 'rulers.guides.at.v'), {});
    const at = R.parseAt(axis, txt);
    if (at === null) { c.print(t('rulers.ask.bad')); return; }
    const id = R.add(axis, at);
    if (id && !R.guidesShown()) c.host.setToggle?.('guides', true);
    c.print(id ? t('rulers.guides.added', { at: R.textAt(axis, at) }) : t('rulers.ask.bad'));
    return;
  }
  if (k === 'L') { R.lock(!lk); c.print(t(lk ? 'rulers.guides.unlocked' : 'rulers.guides.locked')); return; }
  if (k === 'S') { c.host.setToggle?.('guides', !R.guidesShown()); c.print(t(R.guidesShown() ? 'rulers.guides.shown' : 'rulers.guides.hidden')); return; }
  if (k === 'C') { if (R.locked()) { c.print(t('rulers.locked')); return; } const n = R.list().length; R.clear(false); c.print(t('rulers.guides.cleared', { n })); return; }
  if (k === 'I') {
    const l = R.list();
    if (!l.length) { c.print(t('rulers.guides.none')); return; }
    for (const g of l) c.print(t(g.axis === 'h' ? 'rulers.guides.row.h' : 'rulers.guides.row.v', { at: R.textAt(g.axis, g.at) }));
  }
}, { noRepeat: true, keepSelection: true, help: () => t('rulers.guides.help') });
