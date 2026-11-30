/* SPDX-License-Identifier: Apache-2.0 */
/**
 * exchange.js — the Electrical add-on's boards, circuits, cables and loads as an electrical exchange file (0.12 EC.2 for EC.5). DOM-free.
 *
 * The format is NOT ours: it is `cadcraft-electrical-exchange` version 1, defined by lib/elecx/exchange.js (lane lowvolt; written down in
 * docs/0.12-sessions/electro-lowvolt.md). An add-on may not import outside its own folder, so this file only BUILDS a plain object of that shape;
 * the Node test validates what it builds with lib/elecx's own validate(). Units as the format fixes them: volts, amperes, watts, metres, mm².
 *
 * What goes out (installation plans: lib/install.js):
 *   panels   one per distribution board (EL_INST_BOARD): tag, name, volts (its VOLTAGE), phases (3 when 380 V or more or a circuit uses L2 / L3)
 *   circuits one per circuit that is on a board: number (its name), name (DESC), poles and phase from PHASE, volts, device (BREAKER + CURVE:
 *            an "mcb" when it has a curve letter, else "breaker"; no breaker → rating null), cable, loads
 *   cables   one per circuit: `size` / `sizeMm2` / `cores` read from the CABLE text when it says them ("NYM-J 3x2.5", "H07RN-F 4G1.5", "5G6");
 *            `lengthM` from the drawn routes (cableLengths) when the circuit is routed; what the drawing does not say is null
 *   loads    one per device on a circuit: name, tag, kind (the symbol's key), watts
 *   sources  none: the add-on has no supply data
 * Circuits on no board are NOT in the file (the format requires a panel); their names come back in `skipped`.
 * Extra, under `ext.electrical` (the format keeps unknown fields): the schematic's cables (ELCABLE: tag, type, cores, length text) and its
 * power devices (tag, kind, maker, part), for whoever wants them.
 *
 * Ids: the format matches by id only, so each board, circuit and load needs an id that survives renaming. `idOf(item, kind)` supplies it
 * (main.js keeps a made id in the object's own add-on data; a circuit that has no label object gets "el-c-<name>", which does change with
 * its name: define the circuit, ELCIRCUIT, to give it a stable one).
 *
 *   buildExchange({ doc, model, inst, lengths, idOf, file, at, schematic }) → { doc: <exchange object> | null, skipped: [circuit name] }
 *   parseCable(text) → { size, sizeMm2, cores }
 *   applyExchange(doc, inst, incoming, idOf) → changed count (inside a change): BREAKER, CURVE and CABLE size back onto the circuits' labels
 */
import { phasesOf } from './panel.js';

export const FORMAT = 'cadcraft-electrical-exchange';
export const VERSION = 1;

/** "NYM-J 3x2.5" → 3 cores of 2.5 mm²; "4G1.5" → 4 × 1.5; "2.5 mm²" → size only. What it cannot read is null. */
export function parseCable(text) {
  const s = String(text || '').replace(/,/g, '.');
  let m = /(\d{1,2})\s*[xXgG×]\s*(\d+(?:\.\d+)?)/.exec(s);
  if (m) return { cores: Number(m[1]), sizeMm2: Number(m[2]), size: m[2] };
  m = /(\d+(?:\.\d+)?)\s*mm(?:2|²)/i.exec(s);
  if (m) return { cores: null, sizeMm2: Number(m[1]), size: m[1] };
  return { cores: null, sizeMm2: null, size: '' };
}
const LETTER = { L1: 'A', L2: 'B', L3: 'C' };
const num = (v) => (Number.isFinite(Number(v)) && v !== '' && v !== null ? Number(v) : null);

export function buildExchange({ doc, model, inst, lengths = new Map(), idOf, file = '', at = '', schematic = null }) {
  if (!inst.boards.length) return { doc: null, skipped: [...inst.circuits.keys()] };
  const out = { format: FORMAT, version: VERSION, origin: { app: 'cadcraft', tool: 'electrical', file: String(file || doc?.meta?.name || ''), at: String(at || '') }, sources: [], panels: [], circuits: [], cables: [], loads: [] };
  const panelId = new Map(), skipped = [];
  for (const b of inst.boards) {
    const id = idOf(b, 'panel');
    panelId.set(b, id);
    const mine = [...inst.circuits.values()].filter((c) => c.board === b);
    const three = b.voltage >= 380 || mine.some((c) => phasesOf(c.phase).some((p) => p !== 'L1'));
    out.panels.push({ id, name: String(b.attrs?.DESC || '') || b.tag, tag: b.tag, fedFrom: null, volts: b.voltage, phases: three ? 3 : 1 });
  }
  const natural = (a, b) => String(a).localeCompare(String(b), 'en', { numeric: true });
  for (const c of [...inst.circuits.values()].sort((a, b) => natural(a.name, b.name))) {
    if (!c.board) { skipped.push(c.name); continue; }
    const id = c.def ? idOf(c.def, 'circuit') : 'el-c-' + c.name;
    const ps = phasesOf(c.phase), len = lengths.get(c.name), cab = parseCable(c.cable);
    const cableId = id + '-cable';
    out.cables.push({ id: cableId, material: 'cu', insulation: 'pvc', sizeMm2: cab.sizeMm2, size: cab.size, peMm2: null, cores: cab.cores, lengthM: len && len.routed ? Math.round(len.metres * 1000) / 1000 : null, method: '', parallel: 1, type: String(c.cable || '') });
    const loads = [];
    for (const l of c.loads) {
      const lid = idOf(l, 'load');
      loads.push(lid);
      out.loads.push({ id: lid, name: String(l.attrs?.DESC || '') || l.label, tag: String(l.attrs?.TAG || ''), kind: l.sym, watts: l.watts, pf: c.pf, qty: 1 });
    }
    out.circuits.push({ id, panel: panelId.get(c.board), number: c.name, name: c.desc || '', poles: Math.min(3, ps.length), phase: ps.map((p) => LETTER[p]).join(''), volts: c.voltage, feeds: null,
      device: { kind: c.breaker > 0 ? (c.curve ? 'mcb' : 'breaker') : 'other', ratingA: c.breaker > 0 ? c.breaker : null, curve: c.curve || '' }, cable: cableId, loads,
      ext: { electrical: { rcd: c.rcd || '', watts: c.watts, amps: num(c.amps) } } });
  }
  if (schematic) out.ext = { electrical: schematic };
  return { doc: out, skipped };
}

/** What came back for our circuits (matched by id only): breaker rating, curve and cable size onto the circuit labels. Inside a change. */
export function applyExchange(doc, inst, incoming, idOf) {
  if (!incoming || incoming.format !== FORMAT || !Array.isArray(incoming.circuits)) return { changed: 0, unknown: 0 };
  const byId = new Map();
  for (const c of inst.circuits.values()) if (c.def) byId.set(idOf(c.def, 'circuit', true), c);
  const cables = new Map((incoming.cables || []).map((k) => [k.id, k]));
  let changed = 0, unknown = 0;
  for (const x of incoming.circuits) {
    const c = byId.get(x.id);
    if (!c) { unknown++; continue; }
    const a = { ...(c.def.e.attrs || {}) }, before = JSON.stringify(a);
    if (x.device && Number(x.device.ratingA) > 0) a.BREAKER = String(x.device.ratingA);
    if (x.device && typeof x.device.curve === 'string' && x.device.curve) a.CURVE = x.device.curve;
    const k = cables.get(x.cable);
    if (k && Number(k.sizeMm2) > 0) {
      const cur = parseCable(a.CABLE), want = String(k.sizeMm2);
      if (cur.sizeMm2 !== Number(k.sizeMm2)) a.CABLE = cur.size && a.CABLE ? String(a.CABLE).replace(/(\d{1,2}\s*[xXgG×]\s*)\d+(?:[.,]\d+)?|\d+(?:[.,]\d+)?(\s*mm(?:2|²))/i, (m, p, q) => (p ? p + want : want + q)) : [a.CABLE, (k.cores ? k.cores + 'x' : '') + want + (k.cores ? '' : ' mm²')].filter(Boolean).join(' ');
    }
    if (JSON.stringify(a) !== before) { doc.update(c.def.id, { ...c.def.e, attrs: a }, c.def.space.map); changed++; }
  }
  return { changed, unknown };
}
