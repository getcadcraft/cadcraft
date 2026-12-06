/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: tool names, titles, descriptions and schemas are read by assistants (English by design, like the tool names); a person sees the add-on's own words, which come from lang/en.json. */
/**
 * assistant.js — the Electrical add-on's tools for assistants (AC.23; add-on API 1.6 `api.tools.add`, ADDONS-SPEC § 11).
 * Every tool only READS the open drawing, through functions the add-on already has: the same scan, circuit table, checks and parts
 * list its commands (ELCHECK, ELREPORT, ELPANEL) use. DOM-free; main.js registers them. Text in the results comes from the
 * drawing (tags, descriptions, check messages): the app marks every add-on tool's result as untrusted data.
 * They appear to an assistant as addon_electrical_<name> only after the person ticks "Let assistants use Electrical" in
 * Settings › Add-ons.
 */
import { scan, flagOn } from './model.js';
import { installation } from './install.js';
import { panelSchedule } from './panel.js';
import { runChecks } from './checks.js';
import { partsList } from './reports.js';
import { isExternal, isRep, polesOf, functionOf } from './devices.js';

const MAX_TEXT = 200;
const txt = (v) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').slice(0, MAX_TEXT);
const num = (v, d = 1) => (Number.isFinite(v) ? Math.round(v * 10 ** d) / 10 ** d : null);
const S = (extra = {}) => ({ type: 'string', maxLength: 255, ...extra });
const page = (list, a) => { const offset = a.offset || 0, limit = a.limit || 100; return { total: list.length, offset, rows: list.slice(offset, offset + limit) }; };

const PAGING = {
  offset: { type: 'integer', minimum: 0, default: 0, description: 'How many rows to skip, for paging.' },
  limit: { type: 'integer', minimum: 1, maximum: 500, default: 100, description: 'Most rows to return in one call.' },
};
const input = (props = {}) => ({ type: 'object', properties: { ...props, ...PAGING }, additionalProperties: false });
const output = (rowProps, extra = {}) => ({ type: 'object', properties: { total: { type: 'integer' }, offset: { type: 'integer' }, rows: { type: 'array', items: { type: 'object', properties: rowProps } }, ...extra }, required: ['total', 'rows'] });

/** The tool definitions, for the drawing doc() returns (called on each use: the drawing in the tab can change). */
export function electricalTools(doc) {
  const need = () => { const d = doc(); if (!d) throw new Error('No drawing is open.'); return d; };
  return [
    { name: 'devices_list', group: 'read', title: 'List schematic devices',
      description: 'The devices of the electrical schematic (symbols placed with the Electrical add-on: coils, contacts, motors, terminals, PLC points …): tag, full tag, symbol, role, sheet and place, maker and part number when set. Filter by role or by text in the tag.',
      inputSchema: input({ role: S({ description: 'Only this role (coil, contact, device, terminal, plc …).' }), tag: S({ description: 'Only devices whose tag contains this text (case-insensitive).' }) }),
      outputSchema: output({ tag: { type: 'string' }, fullTag: { type: 'string' }, symbol: { type: 'string' }, role: { type: 'string' }, sheet: { type: 'string' }, place: { type: 'string' }, maker: { type: 'string' }, part: { type: 'string' }, external: { type: 'boolean' }, secondDrawing: { type: 'boolean' }, poles: { type: 'integer' }, functionText: { type: 'string' }, bridgedToNext: { type: 'boolean' } }),
      run: async (a = {}) => {
        const d = need(), m = scan(d), q = String(a.tag || '').toLowerCase();
        const rows = m.devices.filter((x) => (!a.role || x.role === a.role) && (!q || String(x.tag).toLowerCase().includes(q)))
          .map((x) => ({ tag: txt(x.tag), fullTag: txt(x.fullTag), symbol: txt(x.sym), role: txt(x.role), sheet: txt(x.sheet?.number), place: txt(x.place), maker: txt(x.attrs?.MFR), part: txt(x.attrs?.PART), external: isExternal(x), secondDrawing: isRep(x), poles: polesOf(x), functionText: functionOf(m, x), bridgedToNext: flagOn(x.attrs?.BRIDGE) }));
        return page(rows, a);
      } },
    { name: 'circuits_list', group: 'read', title: 'List circuits and boards',
      description: 'The installation circuits of the drawing (outlets, switches and luminaires placed on a plan, each on a circuit): board, phase, breaker, connected load in watts, current in amps, cable, number of devices, and the phase balance of each board.',
      inputSchema: input({ board: S({ description: 'Only the circuits of the board with this tag.' }) }),
      outputSchema: output({ circuit: { type: 'string' }, board: { type: 'string' }, phase: { type: 'string' }, breaker: { type: 'number' }, curve: { type: 'string' }, watts: { type: 'number' }, amps: { type: 'number' }, cable: { type: 'string' }, rcd: { type: 'string' }, devices: { type: 'integer' }, description: { type: 'string' } },
        { boards: { type: 'array', items: { type: 'object', properties: { tag: { type: 'string' }, voltage: { type: 'number' }, circuits: { type: 'integer' }, totalWatts: { type: 'number' }, L1: { type: 'number' }, L2: { type: 'number' }, L3: { type: 'number' }, unbalancePercent: { type: 'number' } } } } }),
      run: async (a = {}) => {
        const d = need(), inst = installation(d, scan(d));
        const rows = [...inst.circuits.values()].filter((c) => !a.board || (c.board?.tag || '') === a.board)
          .sort((x, y) => String(x.name).localeCompare(String(y.name), 'en', { numeric: true }))
          .map((c) => ({ circuit: txt(c.name), board: txt(c.board?.tag || c.boardTag), phase: txt(c.phase), breaker: num(c.breaker, 0), curve: txt(c.curve), watts: num(c.watts, 0), amps: num(c.amps), cable: txt(c.cable), rcd: txt(c.rcd), devices: c.loads.length, description: txt(c.desc) }));
        const boards = inst.boards.filter((b) => !a.board || b.tag === a.board).map((b) => { const r = panelSchedule(inst, b); return { tag: txt(b.tag), voltage: b.voltage, circuits: r.rows.length ? [...inst.circuits.values()].filter((c) => c.board === b).length : 0, totalWatts: num(r.phases.total, 0), L1: num(r.phases.L1, 0), L2: num(r.phases.L2, 0), L3: num(r.phases.L3, 0), unbalancePercent: num(r.phases.unbalance * 100, 0) }; });
        return { ...page(rows, a), boards };
      } },
    { name: 'checks_run', group: 'read', kind: 'check', title: 'Run the electrical checks',
      description: 'Run the add-on\'s checks (ELCHECK) on the drawing and return what they find: duplicate tags, contacts with no coil, wire ends connected to nothing, wires through pins, orphan wire numbers, cables, circuits over their breaker and more. Changes nothing.',
      inputSchema: input({ level: { type: 'string', enum: ['error', 'warning', 'all'], default: 'all', description: 'Only errors, only warnings, or both.' } }),
      outputSchema: output({ code: { type: 'string' }, level: { type: 'string' }, message: { type: 'string' }, place: { type: 'string' }, items: { type: 'array', items: { type: 'string' } } }, { errors: { type: 'integer' }, warnings: { type: 'integer' } }),
      run: async (a = {}) => {
        const d = need(), found = runChecks(d, scan(d));
        const rows = found.filter((f) => !a.level || a.level === 'all' || f.level === a.level).map((f) => ({ code: txt(f.code), level: f.level, message: txt(f.message), place: txt(f.place), items: f.items.slice(0, 20).map(txt) }));
        return { ...page(rows, a), errors: found.filter((f) => f.level === 'error').length, warnings: found.filter((f) => f.level === 'warning').length };
      } },
    { name: 'parts_list', group: 'read', title: 'Bill of materials',
      description: 'The parts list of the schematic (ELREPORT Parts): quantity, the tags that use the part, description, maker, part number and order number, grouped as the add-on groups them.',
      inputSchema: input(),
      outputSchema: output({ qty: { type: 'integer' }, tags: { type: 'string' }, description: { type: 'string' }, maker: { type: 'string' }, part: { type: 'string' }, order: { type: 'string' } }, { totalParts: { type: 'integer' } }),
      run: async (a = {}) => {
        const d = need(), rep = partsList(scan(d));
        const rows = rep.rows.map((r) => ({ qty: Number(r.qty) || 0, tags: txt(r.tags), description: txt(r.desc), maker: txt(r.mfr), part: txt(r.part), order: txt(r.order) }));
        return { ...page(rows, a), totalParts: rows.reduce((n, r) => n + r.qty, 0) };
      } },
  ];
}
