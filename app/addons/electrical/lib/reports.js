/* SPDX-License-Identifier: Apache-2.0 */
/**
 * reports.js — lists made from the schematic (0.4 part 2: E.5 sheet list, E.6 terminal plans and cable lists, E.7 parts
 * list), each as {columns, rows} that become a table on new sheets (`addReportSheets`) or a CSV (`toCsv`). DOM-free.
 *
 *   sheetList(model)                    every sheet: number, title, plant, location, revision, date
 *   terminalPlan(model)                 every terminal by strip: number, wire number, what its top and bottom connect to
 *   cableList(model)                    every core of every cable marker (EL_CABLE across the wires it carries)
 *   partsList(model)                    one row per maker + part number, with the devices that use it and how many
 *   xrefList(model)                     every coil-to-contact reference: tag, part, pins, from, to, ok or Missing (MW.40)
 *   potentialOverview(model)            every named potential (L1 N PE +24V …) with each device pin on it (MW.40)
 *   workbookSheets(lists)               the lists as sheets for one Excel file: header row, widths, numbers as numbers
 * Rows are plain strings, so a table and a CSV say the same; a CSV cell starting with = + - @ gets a leading ' (it is
 * text, never a formula, in a spreadsheet).
 */

import { t } from './text.js';
import { netlist, wirenoNets, segDist2 } from './wires.js';
import { devicesByTag, functionOf, contactLines, isExternal } from './devices.js';
import { protectiveNets } from './protective.js';
import { cmpNumber, placeOrder, terminalsInOrder, bridgeLinks, terminalLevel } from './model.js';
import { addSheet, FRAMES, setSheetInfo, sheetTypeName } from './project.js';
import { symbol } from './symbols.js';
import { coreInfo, schemeOf } from './cores.js';
import { partOf, sourceOf } from './catalog.js';   // MW.297

const natural = (a, b) => String(a).localeCompare(String(b), 'en', { numeric: true });
const pinName = (p) => (p.device.tag || '?') + ':' + (p.device.role === 'terminal' ? String(p.device.attrs.P1 || '').trim() || p.tag : p.label || p.tag);

// ------------------------------------------------------------------------------------------------ E.5 sheet list

export function sheetList(model) {
  const columns = [
    { key: 'sheet', label: t('col.sheet'), num: true }, { key: 'title', label: t('col.title') }, { key: 'plant', label: t('col.plant') },
    { key: 'loc', label: t('col.loc') }, { key: 'rev', label: t('col.rev') }, { key: 'date', label: t('col.date') },
    { key: 'type', label: t('col.sheet-type') }, { key: 'desc', label: t('col.desc') },
  ];
  const rows = model.sheets.map((s) => ({ sheet: s.number, title: s.title || s.space.name, plant: s.plant, loc: s.loc, rev: String(s.attrs.REV || ''), date: String(s.attrs.DATE || ''),
    type: sheetTypeName(s.attrs.SHTYPE || ''), desc: String(s.attrs.SHDESC || '') }));
  return { id: 'sheets', title: t('report.sheets'), columns, rows };
}

// ------------------------------------------------------------------------------------------------ E.6 terminals and cables

/** Pins a terminal pin reaches without going through the terminal itself. */
function sideTargets(sides, d, tag) {
  const net = sides.netOfPin.get(d.uid + '|' + tag);
  if (!net) return [];
  return net.pins.filter((p) => p.device !== d).sort((a, b) => placeOrder(a.device, b.device)).map(pinName);
}

export function terminalPlan(model, nl = netlist(model)) {
  const sides = netlist(model, { joinTerminals: false });
  const owners = wirenoNets(model, nl);
  const numberOf = (net) => [...new Set(model.wirenos.filter((w) => owners.get(w.uid) === net && w.value).map((w) => w.value))].join(', ');
  const columns = [
    { key: 'strip', label: t('col.strip') }, { key: 'no', label: t('col.terminal') }, { key: 'wire', label: t('col.wire') },
    { key: 'top', label: t('col.top') }, { key: 'bottom', label: t('col.bottom') }, { key: 'place', label: t('col.place') },
    { key: 'function', label: t('col.function') }, { key: 'bridge', label: t('col.bridge'), draw: 'bridge' },
    { key: 'level', label: t('col.level') },   // MW.524: last, so a saved column choice keeps its meaning
    { key: 'core', label: t('col.core-of') },   // MW.296: the cable core a wire at the terminal belongs to
    { key: 'type', label: t('col.type') },   // MW.914: the terminal's TYPE (empty in older drawings)
  ];
  const coreOf = new Map();
  for (const c of model.cables || []) if (schemeOf(c.attrs)) for (const x of cableCoreInfo(model, c)) if (x.w && x.name) coreOf.set(x.w.uid, (c.tag || '') + (c.tag ? ':' : '') + x.name);
  const coresAt = (side) => side ? [...new Set((side.wires || []).map((w) => coreOf.get(w.uid)).filter(Boolean))].join(', ') : '';
  const terms = terminalsInOrder(model);
  const { next } = bridgeLinks(model);
  const into = new Set([...next.values()].map((d) => d.uid));   // a terminal some bridge arrives at
  const rows = terms.map((d) => {
    const top = d.pins[0], bottom = d.pins[1] || d.pins[0];
    const net = nl.netOfPin.get(d.uid + '|' + top.tag);
    // bridge: start (bridged to the next, none arrives), through (both), end (only one arrives); bridgeKind is the same as a key the table draws from
    const kind = next.has(d.uid) ? (into.has(d.uid) ? 'through' : 'start') : into.has(d.uid) ? 'end' : '';
    return { strip: d.fullTag || t('report.untagged'), no: terminalLevel(d).no, level: terminalLevel(d).level ? String(terminalLevel(d).level) : '', wire: net ? numberOf(net) : '', top: sideTargets(sides, d, top.tag).join(', '), bottom: sideTargets(sides, d, bottom.tag).join(', '), place: d.place,
      type: String(d.attrs?.TYPE ?? '').trim(), function: functionOf(model, d), core: coresAt(sides.netOfPin.get(d.uid + '|' + top.tag)) || coresAt(sides.netOfPin.get(d.uid + '|' + bottom.tag)), bridge: kind ? t('bridge.' + kind) : '', bridgeKind: kind };
  });
  return { id: 'terminals', title: t('report.terminals'), columns, rows };
}

/** Does segment ab cross segment cd (touching counts)? */
function crosses(a, b, c, d) {
  const o = (p, q, r) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  const o1 = o(a, b, c), o2 = o(a, b, d), o3 = o(c, d, a), o4 = o(c, d, b);
  if (o1 !== o2 && o3 !== o4) return true;
  const on = (p, q, r) => segDist2(r, p, q).d2 < 1e-12;
  return (o1 === 0 && on(a, b, c)) || (o2 === 0 && on(a, b, d)) || (o3 === 0 && on(c, d, a)) || (o4 === 0 && on(c, d, b));
}

/** The wires a cable marker's slash crosses, in order along the slash. → [wire]. */
export function cableCores(model, cable) {
  const out = [];
  for (const w of model.wires) {
    if (w.space.key !== cable.space.key) continue;
    for (let i = 0; i + 1 < w.pts.length; i++) {
      if (crosses(cable.a, cable.b, w.pts[i], w.pts[i + 1])) {
        // where along the slash
        const r = segDist2(w.pts[i], cable.a, cable.b);
        out.push({ w, u: r.u });
        break;
      }
    }
  }
  return out.sort((x, y) => x.u - y.u).map((x) => x.w);
}

/** The named cores of a cable mark, one per crossed wire: [{ w, name, color }]. An older mark (no scheme) is numbered by crossing order, no colors (MW.296). */
export function cableCoreInfo(model, cable) {
  const ws = cableCores(model, cable);
  if (!schemeOf(cable.attrs)) return ws.map((w, i) => ({ w, name: String(i + 1), color: '', code: '' }));
  return coreInfo(cable.attrs, ws.length, (c) => t('core.color.' + c)).map((x, i) => ({ w: ws[i], ...x }));
}

export function cableList(model, nl = netlist(model)) {
  const sides = netlist(model, { joinTerminals: false });
  const owners = wirenoNets(model, nl);
  const numberOf = (net) => [...new Set(model.wirenos.filter((w) => owners.get(w.uid) === net && w.value).map((w) => w.value))].join(', ');
  const columns = [
    { key: 'cable', label: t('col.cable') }, { key: 'type', label: t('col.type') }, { key: 'core', label: t('col.core'), num: true }, { key: 'color', label: t('col.core-color') },
    { key: 'wire', label: t('col.wire') }, { key: 'from', label: t('col.from') }, { key: 'to', label: t('col.to') },
    { key: 'length', label: t('col.length') }, { key: 'place', label: t('col.place') },
  ];
  const rows = [];
  const cables = [...model.cables].sort((a, b) => natural(a.tag, b.tag) || placeOrder(a, b));
  for (const c of cables) {
    const cores = cableCoreInfo(model, c);
    if (!cores.length) rows.push({ cable: c.tag || t('report.untagged'), type: String(c.attrs.TYPE || ''), core: '', color: '', wire: '', from: '', to: '', length: String(c.attrs.LENGTH || ''), place: c.place });
    cores.forEach(({ w, name, color }) => {
      const net = nl.netOfWire.get(w.uid), side = sides.netOfWire.get(w.uid);
      const ends = (side?.pins || []).slice().sort((a, b) => placeOrder(a.device, b.device));
      rows.push({ cable: c.tag || t('report.untagged'), type: String(c.attrs.TYPE || ''), core: name, color, wire: net ? numberOf(net) : '',
        from: ends[0] ? pinName(ends[0]) : '', to: ends.slice(1).map(pinName).join(', '), length: String(c.attrs.LENGTH || ''), place: c.place });
    });
  }
  return { id: 'cables', title: t('report.cables'), columns, rows, cables: cables.map((c) => ({ cable: c, cores: cableCores(model, c), named: cableCoreInfo(model, c) })) };
}

// ------------------------------------------------------------------------------------------------ E.7 parts list

export function partsList(model) {
  const columns = [
    { key: 'qty', label: t('col.qty'), num: true }, { key: 'tags', label: t('col.tags') }, { key: 'desc', label: t('col.desc') },
    { key: 'mfr', label: t('col.mfr') }, { key: 'part', label: t('col.part') }, { key: 'order', label: t('col.order') },
  ];
  const groups = new Map();
  const add = (key, tag, src) => {
    let g = groups.get(key);
    if (!g) groups.set(key, (g = { tags: [], src }));
    g.tags.push(tag);
  };
  const val = (d, k) => String(d.attrs[k] || '').trim();
  const cat = model.catalog || [];   // MW.297: a part from the catalog when the device has one, else what is typed
  for (const dev of devicesByTag(model).values()) {
    // the part that carries the data: a coil, else a device, else a contact (the first one that has a maker or part)
    const src = sourceOf(dev, cat);
    if (!src) continue;   // contacts alone: their coil is missing (checks.js says so)
    if (src.role === 'terminal') continue;   // terminals: below, one per terminal
    const p = partOf(src, cat);
    const key = [p.maker, p.partNo, p.orderNo, p.maker || p.partNo ? '' : src.sym, p.line ? p.line.id : ''].join('\u0001');
    add(key, dev.tag, src);
  }
  const blocks = new Set();
  for (const d of terminalsInOrder(model)) {
    const lv = terminalLevel(d), bk = d.fullTag + ':' + lv.no;
    if (lv.levels > 1) { if (blocks.has(bk)) continue; blocks.add(bk); }   // MW.524: a block of several levels is one part
    const p = partOf(d, cat);
    const key = ['T', p.maker, p.partNo, p.orderNo, d.fullTag].join('\u0001');
    add(key, (d.tag || '?') + ':' + (lv.levels > 1 ? lv.no : val(d, 'P1')), d);
  }
  const rows = [...groups.values()].map((g) => { const p = partOf(g.src, cat); return {
    qty: String(g.tags.length), tags: g.tags.sort(natural).join(', '), desc: p.description || t('sym.' + g.src.sym),
    mfr: p.maker, part: p.partNo, order: p.orderNo,
  }; });
  rows.sort((a, b) => natural(a.mfr, b.mfr) || natural(a.part, b.part) || natural(a.tags, b.tags));
  return { id: 'parts', title: t('report.parts'), columns, rows };
}

// ------------------------------------------------------------------------------------------------ MW.40 cross-reference list

/**
 * One row per reference between a coil (or other device) and one pin pair of a contact with its tag. from = where the coil is,
 * to = where the contact is. State: ok; Missing when an end has no counterpart (the rule of the checks: a contact with no coil,
 * a coil with no contact; a part ticked External is accepted and says External).
 */
export function xrefList(model) {
  const columns = [
    { key: 'tag', label: t('col.device') }, { key: 'kind', label: t('col.part.kind') }, { key: 'pins', label: t('col.pins') },
    { key: 'from', label: t('col.from') }, { key: 'to', label: t('col.to') }, { key: 'state', label: t('col.state') },
  ];
  const OK = t('xref.state.ok'), MISSING = t('xref.state.missing'), EXT = t('xref.external');
  const rows = [];
  for (const g of devicesByTag(model).values()) {
    const coil = [...g.coils].sort(placeOrder)[0] || [...g.others].sort(placeOrder)[0] || null;
    const contacts = [...g.contacts].sort(placeOrder);
    for (const c of contacts) {
      const ext = isExternal(c);
      for (const l of contactLines(c)) rows.push({ fullTag: g.fullTag, tag: g.tag || g.fullTag, kind: l.kind, pins: l.pins, from: coil ? coil.place : '', to: c.place, state: ext ? EXT : coil ? OK : MISSING });
    }
    if (coil && !contacts.length && g.coils.length) rows.push({ fullTag: g.fullTag, tag: g.tag || g.fullTag, kind: t('xref.part.coil'), pins: '', from: coil.place, to: '', state: g.coils.every(isExternal) ? EXT : MISSING });
  }
  rows.sort((a, b) => natural(a.fullTag, b.fullTag) || natural(a.to || a.from, b.to || b.from));
  return { id: 'xrefs', title: t('report.xrefs'), columns, rows };
}

// ------------------------------------------------------------------------------------------------ MW.40 potential overview

const POTENTIAL_ORDER = ['L1', 'L2', 'L3', 'N', 'PE'];

/**
 * Every named potential with the device pins on it. A net takes its name from its continuation arrows (the first by place), else
 * PE / PEN when `protectiveNets` says so, else it has none (listed last, by wire number). Arrows with one key already make ONE
 * net across sheets (header: "n sheets"); the same name in two plants or locations is two groups, each with its place; two
 * separate nets with one name and place share a group ("n nets"). A group is a header row (head: true) and its pin rows.
 */
export function potentialOverview(model, nl = netlist(model)) {
  const columns = [
    { key: 'potential', label: t('col.potential') }, { key: 'tag', label: t('col.device') }, { key: 'pin', label: t('col.pin') },
    { key: 'place', label: t('col.place') }, { key: 'wire', label: t('col.wire') }, { key: 'note', label: t('col.note') },
  ];
  const prot = protectiveNets(model, nl), owners = wirenoNets(model, nl);
  const numbers = new Map();
  for (const w of model.wirenos) { const n = owners.get(w.uid); if (n && w.value) { if (!numbers.has(n)) numbers.set(n, new Set()); numbers.get(n).add(w.value); } }
  const numberOf = (n) => [...(numbers.get(n) || [])].sort(natural).join(', ');
  const linksOf = new Map();
  for (const l of [...(model.links || [])].sort(placeOrder)) { const n = nl.netOfLink?.get(l.uid); if (n && l.name) { if (!linksOf.has(n)) linksOf.set(n, []); linksOf.get(n).push(l); } }
  const groups = new Map(), unnamed = [];
  for (const net of nl.nets) {
    if (!net.pins.length) continue;
    const l = linksOf.get(net)?.[0];
    let name = '', func = '', loc = '';
    if (l) { name = l.name; func = l.func; loc = l.loc; }
    else if (prot.has(net)) { name = prot.get(net) === 'PEN' ? 'PEN' : 'PE'; func = net.start?.sheet?.plant || ''; loc = net.start?.sheet?.loc || ''; }
    if (!name) { unnamed.push(net); continue; }
    const key = [name.toLowerCase(), func.toLowerCase(), loc.toLowerCase()].join('\u0001');
    if (!groups.has(key)) groups.set(key, { name, func, loc, nets: [] });
    groups.get(key).nets.push(net);
  }
  const rank = (n) => { const i = POTENTIAL_ORDER.indexOf(String(n).toUpperCase()); return i < 0 ? POTENTIAL_ORDER.length : i; };
  const ordered = [...groups.values()].sort((a, b) => rank(a.name) - rank(b.name) || natural(a.name.toLowerCase(), b.name.toLowerCase()) || natural(a.func + a.loc, b.func + b.loc));
  const withSameName = (g) => ordered.filter((o) => o.name.toLowerCase() === g.name.toLowerCase()).length > 1;
  const rows = [];
  const pinRows = (label, nets) => {
    const list = [];
    for (const net of nets) {
      const seen = new Set();   // a terminal's two sides are one net: one row
      for (const p of net.pins) { if (p.device.role === 'terminal') { if (seen.has(p.device.uid)) continue; seen.add(p.device.uid); } list.push({ p, net }); }
    }
    list.sort((x, y) => placeOrder(x.p.device, y.p.device) || natural(x.p.tag, y.p.tag));
    for (const { p, net } of list) rows.push({ potential: label, tag: p.device.tag || '?', pin: p.device.role === 'terminal' ? String(p.device.attrs.P1 || '').trim() || p.tag : p.label || p.tag, place: p.device.place, wire: numberOf(net), note: '' });
  };
  for (const g of ordered) {
    const sheets = new Set(g.nets.flatMap((n) => n.wires.map((w) => w.sheet.number)));
    const note = g.nets.length > 1 ? t('potential.nets', { n: g.nets.length }) : sheets.size > 1 ? t('potential.sheets', { n: sheets.size }) : '';
    const where = withSameName(g) ? (g.func.replace(/^=/, '') ? '=' + g.func.replace(/^=/, '') : '') + (g.loc.replace(/^\+/, '') ? '+' + g.loc.replace(/^\+/, '') : '') : '';   // "=A1+S1", as the designation is written
    rows.push({ head: true, potential: g.name, tag: '', pin: '', place: where, wire: '', note });
    pinRows(g.name, g.nets);
  }
  if (unnamed.length) {
    const at = (n) => ({ sheet: n.start?.sheet, path: n.start?.path });
    unnamed.sort((a, b) => natural(numberOf(a), numberOf(b)) || cmpNumber(at(a).sheet?.number, at(b).sheet?.number) || (at(a).path || 0) - (at(b).path || 0));
    rows.push({ head: true, potential: t('potential.none'), tag: '', pin: '', place: '', wire: '', note: '' });
    pinRows(t('potential.none'), unnamed);
  }
  return { id: 'potentials', title: t('report.potentials'), columns, rows };
}

// ------------------------------------------------------------------------------------------------ MW.250 device list

/**
 * One row per full designation, wherever its parts are drawn: tag, description, part number, maker, the sheets it is on and the
 * place of its main part (the coil, else the first part that is not a contact, else the first contact). A terminal strip is one
 * device, and so is a PLC module with all its points.
 */
export function deviceList(model) {
  const columns = [
    { key: 'tag', label: t('col.device') }, { key: 'desc', label: t('col.desc') }, { key: 'part', label: t('col.part') },
    { key: 'mfr', label: t('col.mfr') }, { key: 'sheets', label: t('col.sheet') }, { key: 'place', label: t('col.place') },
  ];
  const val = (d, k) => String(d.attrs[k] || '').trim();
  const rows = [];
  for (const g of devicesByTag(model).values()) {
    const parts = [[...g.coils], [...g.others], [...g.contacts]].flatMap((l) => l.sort(placeOrder));
    const main = parts[0];
    const cat = model.catalog || [];
    const src = sourceOf({ coils: parts, others: [], contacts: [] }, cat) || main;
    const sp = partOf(src, cat);
    let desc;
    if (main.role === 'plc') desc = t('devices.plc', { n: parts.length });
    else if (main.role === 'terminal') desc = t('devices.strip', { n: parts.length });
    else desc = sp.description || parts.map((d) => val(d, 'DESC')).find(Boolean) || t('sym.' + src.sym);
    const sheets = [...new Set(parts.map((d) => d.sheet.number))].sort(cmpNumber);
    rows.push({ tag: g.fullTag, desc, part: sp.partNo, mfr: sp.maker, sheets: sheets.join(', '), place: main.place });
  }
  rows.sort((a, b) => natural(a.tag, b.tag));
  return { id: 'devices', title: t('report.devices'), columns, rows };
}

// ------------------------------------------------------------------------------------------------ MW.250 PLC input and output list

const WORD_TYPES = /^(U?S?D?L?INT|REAL|LREAL|WORD|DWORD)$/;

/**
 * Digital or analog, and the data type, of a PLC point. The person's data type (DTYPE) decides when given; else the address:
 * IW0 / QD4 / AIW2 (a word or double word) is analog, I0.0 / %QX1.3 is a bit. Nothing is guessed for other address forms.
 */
export function plcPoint(kind, address, dtype) {
  const a = String(address || '').trim().toUpperCase().replace(/^%/, '');
  const given = String(dtype || '').trim();
  const word = /^P?(?:AI|AQ|AO|AE|AA|I|Q|E|A)([WDB])\d/.exec(a);
  const analog = given ? WORD_TYPES.test(given.toUpperCase()) : /^(?:AI|AQ|AO|AE|AA)\d/.test(a) || (!!word && word[1] !== 'B');
  const type = given || (word ? { W: 'WORD', D: 'DWORD', B: 'BYTE' }[word[1]] : /^(?:I|Q|E|A)X?\d+\.[0-7]$/.test(a) ? 'BOOL' : '');
  return { kind: (analog ? 'A' : 'D') + (kind === 'out' ? 'O' : 'I'), dtype: type };
}

/** One row per PLC point, sorted by controller, slot, module and address. */
export function plcList(model) {
  const columns = [
    { key: 'ctrl', label: t('col.controller') }, { key: 'module', label: t('col.module') }, { key: 'slot', label: t('col.slot') },
    { key: 'kind', label: t('col.io-kind') }, { key: 'address', label: t('col.address') }, { key: 'dtype', label: t('col.dtype') },
    { key: 'symbol', label: t('col.symbol') }, { key: 'comment', label: t('col.comment') }, { key: 'to', label: t('col.connected') },
    { key: 'loc', label: t('col.loc') }, { key: 'place', label: t('col.place') },
  ];
  const sides = netlist(model, { joinTerminals: false });
  const val = (d, k) => String(d.attrs[k] || '').trim();
  const points = model.devices.filter((d) => d.role === 'plc' && !d.rep).sort(placeOrder);
  const rows = points.map((d) => {
    const p = plcPoint(d.kind, val(d, 'ADDR'), val(d, 'DTYPE'));
    return { ctrl: val(d, 'CTRL'), module: d.fullTag || t('report.untagged'), slot: val(d, 'SLOT'), kind: p.kind, address: val(d, 'ADDR'), dtype: p.dtype,
      symbol: val(d, 'SYMBOL'), comment: functionOf(model, d), to: [...new Set(d.pins.flatMap((pin) => sideTargets(sides, d, pin.tag)))].join(', '), loc: d.loc, place: d.place };
  });
  rows.sort((a, b) => natural(a.ctrl, b.ctrl) || natural(a.slot, b.slot) || natural(a.address, b.address) || natural(a.module, b.module));
  return { id: 'plc', title: t('report.plc'), columns, rows };
}

// ------------------------------------------------------------------------------------------------ MW.250 cover sheet

export const isCover = (s) => s?.attrs?.SHTYPE === 'cover';
/** The first sheet with a frame that is not the cover: where new sheets take their title block values from. */
export const firstSheet = (model) => model.sheets.find((s) => s.frame && !isCover(s)) || null;

/** The title-block values of the sheets: each field's different values in sheet order, joined; the cover itself is not read. */
export function coverValues(model) {
  const sheets = model.sheets.filter((s) => s.frame && !isCover(s));
  const all = (k) => [...new Set(sheets.map((s) => String(s.attrs[k] || '').trim()).filter(Boolean))].join(', ');
  return { PROJECT: all('PROJECT'), PLANT: all('PLANT'), LOC: all('LOC'), DATE: all('DATE'), REV: all('REV'), DRAWN: all('DRAWN') };
}

/** The cover sheet's facts. The number of sheets is the number of lines in the sheet list. Not a table: no column choice. */
export function coverSheet(model) {
  const v = coverValues(model);
  const rows = [['project', v.PROJECT], ['plant', v.PLANT], ['loc', v.LOC], ['date', v.DATE], ['sheets', String(model.sheets.length)], ['rev', v.REV], ['drawn', v.DRAWN]]
    .map(([k, value]) => ({ key: k, field: t('cover.' + k), value }));
  return { id: 'cover', title: t('report.cover'), columns: [{ key: 'field', label: t('col.field') }, { key: 'value', label: t('col.value'), num: true }], rows };
}

/**
 * Put the cover sheet first in the drawing (inside a change), with sheet number 0 so no other sheet, cross-reference or wire
 * number changes. A cover that is already there is filled in again: only its report text is replaced, anything else drawn on it
 * stays. `scanModel` is model.js scan. → { layout, report, replaced }.
 */
export function addCoverSheet(doc, scanModel, { size = 'A3' } = {}) {
  let model = scanModel(doc);
  const values = coverValues(model);
  const old = model.sheets.find((s) => s.frame && isCover(s) && s.space.layout);
  let layout, frame;
  if (old) {
    layout = old.space.layout;
    frame = old.frame;
    if (SHEET_NAMES.some((k) => String(frame.attrs?.[k] || '') !== values[k])) doc.update(frame.id, { ...frame, attrs: { ...frame.attrs, ...values } }, layout.entities);
    for (const e of [...layout.entities.values()]) if (e.layer === 'EL-REPORT') doc.remove(e.id, layout.entities);
  } else {
    layout = addSheet(doc, { size, name: uniqueName(doc, t('report.cover')), values: { ...values, TITLE: t('report.cover'), SHEET: '0' } });
    frame = [...layout.entities.values()].find((e) => e.type === 'insert');
    setSheetInfo(doc, frame, layout.entities, { type: 'cover' });
    doc.setLayouts([layout, ...doc.layouts.filter((l) => l !== layout)]);
  }
  model = scanModel(doc);
  const report = coverSheet(model);
  const f = FRAMES[Object.keys(FRAMES).find((k) => FRAMES[k].paper === layout.paper?.key)] || FRAMES.A3;
  const x = 40, y = f.h - 70, wide = f.w - x - 20;
  const text = (tx, ty, s, h) => doc.add({ type: 'text', layer: 'EL-REPORT', color: null, x: tx, y: ty, h, rot: 0, s, ha: 'left', va: 'baseline' }, layout.entities);
  const project = report.rows.find((r) => r.key === 'project').value;
  if (project) text(x, y, fit(project, wide, 10), 10);
  report.rows.filter((r) => r.key !== 'project').forEach((r, i) => {
    text(x, y - 25 - i * 10, r.field, 4);
    if (r.value) text(x + 60, y - 25 - i * 10, fit(r.value, wide - 60, 4), 4);
  });
  return { layout, report, replaced: !!old };
}
const SHEET_NAMES = ['PROJECT', 'PLANT', 'LOC', 'DATE', 'REV', 'DRAWN'];

/** Our columns of every list that takes a column choice: Map list → columns (the panel schedule's come from panel.js). */
export function listColumns(panelColumns = []) {
  const empty = { sheets: [], devices: [], wires: [], wirenos: [], links: [], functexts: [], dots: [], cables: [], installs: [], circuits: [], routes: [], spaces: [] };
  const out = new Map([sheetList, deviceList, terminalPlan, cableList, partsList, plcList, xrefList, potentialOverview].map((fn) => { const r = fn(empty); return [r.id, r.columns]; }));
  if (panelColumns.length) out.set('panel', panelColumns);
  return out;
}

// ------------------------------------------------------------------------------------------------ MW.40 Excel

/**
 * The lists as sheets for `writeXlsx`: a bold header row (frozen, with a filter), widths in characters fitted to the cells,
 * a column marked `num` stored as a number when the cell is a whole number (every other cell stays text, so -K1 stays text).
 */
export function workbookSheets(lists) {
  return lists.map((l) => {
    const num = (c, v) => (c.num && /^(0|[1-9]\d{0,14})$/.test(String(v)) ? Number(v) : String(v));
    const cell = (c, r) => (r[c.key] === '' || r[c.key] === undefined || r[c.key] === null ? null : num(c, r[c.key]));
    return {
      name: l.title,
      cols: l.columns.map((c) => c.width || Math.min(60, Math.max(8, String(c.label).length + 4, ...l.rows.map((r) => String(r[c.key] ?? '').length + 2)))),
      rows: [l.columns.map((c) => ({ v: c.label, s: 'head' })), ...l.rows.map((r) => l.columns.map((c) => cell(c, r)))],
      freeze: 1, filter: true,
    };
  });
}

// ------------------------------------------------------------------------------------------------ output

/** A CSV of a report (CRLF; the UI adds the BOM). */
export function toCsv({ columns, rows }) {
  const cell = (v) => {
    let s = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  return [columns.map((c) => cell(c.label)), ...rows.map((r) => columns.map((c) => cell(r[c.key])))].map((l) => l.join(',')).join('\r\n') + '\r\n';
}

const CHAR = 0.62;   // Helvetica average character width per text height (font.js measures exactly; this only sizes columns)

/** Column widths that fit `width` (mm), each at least its heading. */
export function columnWidths(columns, rows, width, h = 2.5) {
  // MW.250: a width the person chose (in characters) is kept; the other columns share what is left of the table
  if (columns.some((c) => c.width)) {
    const fixed = columns.map((c) => (c.width ? c.width * h * CHAR + 2 * h * 0.6 : 0));
    const sum = fixed.reduce((a, b) => a + b, 0), free = columns.filter((c) => !c.width);
    if (!free.length || sum >= width * 0.9) { const k = Math.min(1, width / (sum + free.length * h * 4)); return fixed.map((w) => (w ? w * k : h * 4 * k)); }
    const rest = columnWidths(free, rows, width - sum, h);
    let i = 0;
    return fixed.map((w) => w || rest[i++]);
  }
  const want = columns.map((c) => Math.max(String(c.label).length, ...rows.map((r) => String(r[c.key] ?? '').length), 2) * h * CHAR + 2 * h * 0.6);
  const sum = want.reduce((a, b) => a + b, 0);
  if (sum <= width) return want.map((w) => w * (width / sum));
  // too wide: shrink the widest columns first; cells then cut with an ellipsis (`fit`)
  const fair = width / columns.length;
  const small = want.filter((w) => w <= fair).reduce((a, b) => a + b, 0), nBig = want.filter((w) => w > fair).length;
  const rest = (width - small) / Math.max(1, nBig);
  return want.map((w) => (w <= fair ? w : rest));
}

const fit = (s, w, h) => { s = String(s ?? ''); const n = Math.max(1, Math.floor((w - h * 1.2) / (h * CHAR))); return s.length <= n ? s : s.slice(0, Math.max(1, n - 1)) + '…'; };

/** Table entities with its top-left corner at (x, y). → {entities, height}. */
export function tableEntities({ columns, rows }, { x = 0, y = 0, width = 380, h = 2.5, layer = 'EL-REPORT', widths } = {}) {
  const ws = widths || columnWidths(columns, rows, width, h);
  const rh = h * 2.4, out = [];
  const L = (x1, y1, x2, y2) => ({ type: 'line', layer, color: null, x1, y1, x2, y2 });
  const T = (tx, ty, s, bold) => ({ type: 'text', layer, color: null, x: tx, y: ty, h: bold ? h * 1.05 : h, rot: 0, s, ha: 'left', va: 'middle' });
  const total = ws.reduce((a, b) => a + b, 0), n = rows.length + 1;
  for (let i = 0; i <= n; i++) out.push(L(x, y - i * rh, x + total, y - i * rh));
  let cx = x;
  for (let j = 0; j <= columns.length; j++) { out.push(L(cx, y, cx, y - n * rh)); cx += ws[j] || 0; }
  cx = x;
  columns.forEach((c, j) => {
    out.push(T(cx + h * 0.6, y - rh / 2, fit(c.label, ws[j], h), true));
    if (c.draw === 'bridge') {
      // a vertical line through the bridged rows with a filled dot on each (the words are for the CSV)
      const mx = cx + ws[j] / 2, ry = (i) => y - (i + 1.5) * rh;
      rows.forEach((r, i) => {
        if (!r.bridgeKind) return;
        if (r.bridgeKind !== 'end' && rows[i + 1]?.bridgeKind) out.push(L(mx, ry(i), mx, ry(i + 1)));
        const loop = [];
        for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; loop.push(mx + h * 0.35 * Math.cos(a), ry(i) + h * 0.35 * Math.sin(a)); }
        out.push({ type: 'hatch', solid: true, layer, color: null, loops: [loop] });
      });
      cx += ws[j];
      return;
    }
    rows.forEach((r, i) => { const s = fit(r[c.key], ws[j], h); if (s) out.push(T(cx + h * 0.6, y - (i + 1.5) * rh, s)); });
    cx += ws[j];
  });
  return { entities: out, height: n * rh };
}

/**
 * Put a report on new sheets (inside a change): as many A3 sheets as its rows need, each with the table under a
 * heading, titled "<report> (n of m)". values = title block values for every sheet. → [layout].
 */
export function addReportSheets(doc, report, { size = 'A3', values = {}, h = 2.5, breakOn = '' } = {}) {
  const f = FRAMES[size] || FRAMES.A3;
  const x = 25, top = f.h - 22, bottom = 10 + 30 + 5 + 4, width = f.w - 10 - 25 - 5;
  const rh = h * 2.4;
  const per = Math.max(1, Math.floor((top - 8 - bottom) / rh) - 1);
  const widths = columnWidths(report.columns, report.rows, width, h);
  // MW.60: `breakOn: 'strip'` starts a new sheet whenever that column's value changes (the terminal plan: one strip per sheet,
  // titled "<report> <strip>", with "(n of m)" inside a strip too long for one sheet)
  const key = breakOn || '';
  const groups = [];
  for (const r of report.rows) {
    const g = groups[groups.length - 1];
    if (key && g && g.key === r[key]) g.rows.push(r);
    else if (!key && g) g.rows.push(r);
    else groups.push({ key: key ? r[key] : '', rows: [r] });
  }
  if (!groups.length) groups.push({ key: '', rows: [] });
  const pagesList = [];
  for (const g of groups) {
    const base = key && g.key ? report.title + ' ' + g.key : report.title, n = Math.max(1, Math.ceil(g.rows.length / per));
    for (let p = 0; p < n; p++) pagesList.push({ rows: g.rows.slice(p * per, (p + 1) * per), title: n > 1 ? t('report.page', { title: base, n: p + 1, of: n }) : base });
  }
  const out = [];
  for (const pg of pagesList) {
    const title = pg.title;
    const layout = addSheet(doc, { size, name: uniqueName(doc, title), values: { ...values, TITLE: title } });
    doc.add({ type: 'text', layer: 'EL-REPORT', color: null, x, y: top, h: 5, rot: 0, s: title, ha: 'left', va: 'baseline' }, layout.entities);
    const tb = tableEntities({ columns: report.columns, rows: pg.rows }, { x, y: top - 8, width, h, widths });
    for (const e of tb.entities) doc.add(e, layout.entities);
    out.push(layout);
  }
  return out;
}

function uniqueName(doc, base) {
  const names = new Set(doc.layouts.map((l) => l.name));
  let n = base.slice(0, 200), k = 2;
  while (names.has(n)) n = base.slice(0, 200) + ' (' + k++ + ')';
  return n;
}

export { cmpNumber, symbol };
