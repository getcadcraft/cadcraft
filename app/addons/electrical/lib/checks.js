/* SPDX-License-Identifier: Apache-2.0 */
/**
 * checks.js — the Electrical checks (0.4 part 2, E.10). DOM-free. `runChecks(doc, model)` → [{code, level, message,
 * place, items: [uid…], at: {space, x, y}}], each one something a person can find (ELCHECK zooms to it):
 *   dup-tag        two coils (or two motors, lamps, PLC points …) with one full designation; two terminals with one number
 *   dup-addr       two PLC points with one address
 *   no-tag         a symbol that needs a tag has none
 *   open-end       a wire end connected to nothing
 *   through        a wire runs through a symbol's connection (the symbol is shorted)
 *   no-coil        a contact whose tag has no coil
 *   no-contact     a coil none of whose contacts is drawn (a warning, not an error)
 *                  (no-coil and no-contact skip a contact or coil ticked External)
 *   rep-alone      a second drawing (REP) whose full tag has no full drawing anywhere (a warning)
 *   mirror-full    more contacts than the coil's mirror shows
 *   overload       a circuit drawing more current than its breaker allows (above 80 % = a warning)
 *   no-circuit     an installation device on no circuit
 *   no-breaker     a circuit with loads and no breaker rating
 *   no-rcd         a circuit feeding socket outlets with no residual-current device of 30 mA or less named (a planning reminder)
 *   cable-cores    a cable marker crossing more wires than its CORES
 *   wireno-orphan  a wire number on no wire
 *   link-alone     a continuation arrow whose name no other arrow has (an error); link-noname an arrow with no name (an error);
 *                  link-loose an arrow on no wire (a warning); link-numbers a potential joined by arrows with two different locked wire numbers (a warning)
 *   level-missing  a terminal block of several levels with a level never placed (a warning, MW.524)
 *   level-over     a terminal whose level number is above the levels of its block (an error, MW.524)
 *   bridge-end     a terminal ticked "bridged to the next" that is the last of its strip (a warning, MW.60)
 *   pe-both        a net named both PE and PEN (a warning, MW.59)
 *   no-part        (only when the drawing has a catalog) a device with no maker or part number and no catalog line (a warning, MW.297)
 *   part-unused    a catalog line no device uses (a note, level 'info', MW.297)
 */

import { t } from './text.js';
import { netlist, wirenoNets } from './wires.js';
import { devicesByTag, XREF_LINES, contactLines, isExternal } from './devices.js';
import { installation, currentOf, rcdMilliamps, hasSocket } from './install.js';
import { cableCores, cableCoreInfo } from './reports.js';
import { schemeOf, namedCount, duplicateNames } from './cores.js';
import { placeOrder, bridgeLinks, terminalLevel } from './model.js';
import { pathAt } from './project.js';
import { protectiveNets } from './protective.js';
import { check as catalogCheck } from './catalog.js';   // MW.297

export const LEVELS = ['error', 'warning'];
export const OVERLOAD_WARN = 0.8;

const UNIQUE_ROLES = new Set(['coil']);
const UNIQUE_SYMS = new Set(['motor.3ph', 'motor.dc', 'lamp', 'horn', 'transformer', 'plc.input', 'plc.output']);

export function runChecks(doc, model, { nl = netlist(model), overloadWarn = OVERLOAD_WARN, catalog = model.catalog || [] } = {}) {
  const out = [];
  const add = (code, level, vars, items, at) => out.push({ code, level, message: t('check.' + code, vars), items: items.map((i) => i.uid), place: vars.place || '', at: at ? { space: at.space || items[0]?.space, x: at.x, y: at.y } : items[0] ? { space: items[0].space, x: items[0].at?.x ?? 0, y: items[0].at?.y ?? 0 } : null });
  // tags
  const groups = devicesByTag(model);
  for (const g of groups.values()) {
    if (g.coils.length > 1) { const s = [...g.coils].sort(placeOrder); add('dup-tag', 'error', { tag: g.fullTag, place: s.map((d) => d.place).join(', ') }, s); }
    const bySym = new Map();
    for (const d of g.others) if (UNIQUE_SYMS.has(d.sym)) { if (!bySym.has(d.sym)) bySym.set(d.sym, []); bySym.get(d.sym).push(d); }
    for (const list of bySym.values()) if (list.length > 1) add('dup-tag', 'error', { tag: g.fullTag, place: list.map((d) => d.place).join(', ') }, list);
    const live = g.contacts.filter((d) => !isExternal(d));   // a contact ticked External has its coil elsewhere on purpose
    if (live.length && !g.coils.length && !g.others.length) add('no-coil', 'error', { tag: g.fullTag, place: live.map((d) => d.place).join(', ') }, live);
    if (g.coils.length && !g.contacts.length && !g.coils.every(isExternal)) add('no-contact', 'warning', { tag: g.fullTag, place: g.coils[0].place }, g.coils);
    const lines = g.contacts.reduce((n, c) => n + contactLines(c).length, 0);
    if (g.coils.length && lines > XREF_LINES) add('mirror-full', 'warning', { tag: g.fullTag, n: lines, max: XREF_LINES, place: g.coils[0].place }, g.coils);
  }
  // a second drawing needs its full drawing somewhere
  for (const d of model.devices) if (d.rep && d.fullTag && !groups.has(d.fullTag)) add('rep-alone', 'warning', { tag: d.fullTag, place: d.place }, [d]);
  // terminals with one number in one strip
  const termNo = new Map();
  for (const d of model.devices.filter((x) => x.role === 'terminal' && x.fullTag && !x.rep)) {
    const k = d.fullTag + ':' + String(d.attrs.P1 || '').trim();
    if (!String(d.attrs.P1 || '').trim()) continue;
    if (!termNo.has(k)) termNo.set(k, []);
    termNo.get(k).push(d);
  }
  for (const [k, list] of termNo) if (list.length > 1) add('dup-tag', 'error', { tag: k, place: list.map((d) => d.place).join(', ') }, list);
  const blocks = new Map();
  for (const d of model.devices.filter((x) => x.role === 'terminal' && x.fullTag && !x.rep)) {
    const lv = terminalLevel(d);
    if (lv.levels < 2) continue;
    if (lv.level > lv.levels || lv.level < 1) add('level-over', 'error', { tag: d.fullTag, no: lv.label, levels: lv.levels, place: d.place }, [d]);
    const k = d.fullTag + ':' + lv.no;
    if (!blocks.has(k)) blocks.set(k, { tag: d.fullTag, no: lv.no, levels: lv.levels, have: new Set(), devs: [] });
    const b = blocks.get(k); b.have.add(lv.level); b.devs.push(d);
  }
  for (const b of blocks.values()) {
    const gone = []; for (let i = 1; i <= b.levels; i++) if (!b.have.has(i)) gone.push(b.no + '.' + i);
    if (gone.length) add('level-missing', 'warning', { tag: b.tag, no: b.no, levels: gone.join(', '), place: b.devs[0].place }, b.devs);
  }
  for (const d of bridgeLinks(model).last) add('bridge-end', 'warning', { tag: d.fullTag, no: String(d.attrs.P1 || '').trim() || '?', place: d.place }, [d]);
  // PLC addresses
  const addr = new Map();
  for (const d of model.devices.filter((x) => x.role === 'plc' && !x.rep)) { const a = String(d.attrs.ADDR || '').trim().toUpperCase(); if (!a) continue; if (!addr.has(a)) addr.set(a, []); addr.get(a).push(d); }
  for (const [a, list] of addr) if (list.length > 1) add('dup-addr', 'error', { addr: a, place: list.map((d) => d.place).join(', ') }, list);
  for (const d of model.devices) if (!d.tag && ['coil', 'device', 'plc', 'terminal', 'contact'].includes(d.role)) add('no-tag', d.role === 'contact' ? 'error' : 'warning', { what: t('sym.' + d.sym), place: d.place }, [d]);
  // wires
  for (const x of nl.dangling) add('open-end', 'warning', { place: placeOf(x.wire, x), wire: '' }, [x.wire], x);
  for (const x of nl.throughPins) add('through', 'error', { tag: x.device.tag || t('sym.' + x.device.sym), pin: x.tag, place: x.device.place }, [x.device, x.wire]);
  const owners = wirenoNets(model, nl);
  for (const wn of model.wirenos) if (!owners.get(wn.uid)) add('wireno-orphan', 'warning', { value: wn.value, place: wn.place }, [wn]);
  // continuation arrows (MW.58)
  const byKey = new Map();
  for (const l of model.links || []) {
    if (!l.key) { add('link-noname', 'error', { place: l.place }, [l]); continue; }
    if (!byKey.has(l.key)) byKey.set(l.key, []);
    byKey.get(l.key).push(l);
  }
  for (const list of byKey.values()) if (list.length === 1) add('link-alone', 'error', { name: list[0].name, place: list[0].place }, list);
  for (const l of model.links || []) if (!nl.netOfLink?.get(l.uid)) add('link-loose', 'warning', { name: l.name || t('none'), place: l.place }, [l]);
  const lockedOn = new Map();
  for (const wn of model.wirenos) { const n = owners.get(wn.uid); if (n?.joined && wn.locked && wn.value) { if (!lockedOn.has(n)) lockedOn.set(n, []); lockedOn.get(n).push(wn); } }
  for (const list of lockedOn.values()) {
    const vals = [...new Set(list.map((w) => w.value))];
    if (vals.length > 1) add('link-numbers', 'warning', { numbers: vals.join(', '), place: list.map((w) => w.place).join(', ') }, list);
  }
  // a potential named both PE and PEN (MW.59)
  for (const [n, k] of protectiveNets(model, nl)) if (k === 'both') add('pe-both', 'warning', { place: n.start?.sheet ? n.start.sheet.number + '.' + (n.start.path || '') : '' }, [n.wires[0]]);
  // cables
  for (const c of model.cables) {
    const want = parseInt(c.attrs.CORES, 10);
    const n = cableCores(model, c).length;
    if (Number.isFinite(want) && n > want) add('cable-cores', 'error', { tag: c.tag, n, cores: want, place: c.place }, [c]);
    if (schemeOf(c.attrs)) {   // MW.296: more wires than named cores; the same core name twice
      const named = namedCount(c.attrs, n);
      if (n > named) add('cable-unnamed', 'error', { tag: c.tag, n, cores: named, place: c.place }, [c]);
      const dup = duplicateNames(cableCoreInfo(model, c));
      if (dup.length) add('cable-core-twice', 'error', { tag: c.tag, names: dup.join(', '), place: c.place }, [c]);
    }
  }
  // installation
  const inst = installation(doc, model);
  for (const l of inst.loads) if (!l.circuit && !l.library) add('no-circuit', 'warning', { what: l.label, place: l.place || '' }, [l]);
  for (const c of inst.circuits.values()) {
    if (!c.loads.length) continue;
    const amps = currentOf(c);
    if (hasSocket(c)) { const ma = rcdMilliamps(c.rcd); if (ma === null || ma > 30) add('no-rcd', 'warning', { circuit: c.name, rcd: c.rcd || t('none'), place: '' }, c.def ? [c.def] : c.loads.slice(0, 1)); }
    if (!c.breaker) { add('no-breaker', 'warning', { circuit: c.name, place: '' }, c.def ? [c.def] : c.loads.slice(0, 1)); continue; }
    if (amps > c.breaker) add('overload', 'error', { circuit: c.name, amps: amps.toFixed(1), breaker: c.breaker, place: '' }, c.def ? [c.def] : c.loads.slice(0, 1));
    else if (amps > c.breaker * overloadWarn) add('near-overload', 'warning', { circuit: c.name, amps: amps.toFixed(1), breaker: c.breaker, pct: Math.round(overloadWarn * 100), place: '' }, c.def ? [c.def] : c.loads.slice(0, 1));
  }
  // MW.297: with a catalog in the drawing, a device with no part is a warning; a line no device uses is only a note
  if (catalog.length) {
    const cc = catalogCheck(model, catalog);
    for (const x of cc.noPart) add('no-part', 'warning', { tag: x.tag, place: x.part.place }, [x.part]);
    for (const l of cc.unused) add('part-unused', 'info', { type: l.type, place: '' }, []);
  }
  const rank = (l) => (l === 'error' ? 0 : l === 'warning' ? 1 : 2);
  out.sort((a, b) => rank(a.level) - rank(b.level));
  return out;
}

function placeOf(w, p) {
  const g = w.sheet.grid;
  if (!g) return w.sheet.number;
  return w.place.split('.')[0] + '.' + (pathAtSafe(g, p) || '');
}
const pathAtSafe = (g, p) => { try { return pathAt(g, p); } catch { return 0; } };
