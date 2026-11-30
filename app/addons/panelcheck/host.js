/* SPDX-License-Identifier: Apache-2.0 */
/**
 * host.js — the Control panel checks' adapter for CadCraft (copied from tools/panels/src/panelcheck/hosts/cadcraft.js by tools/panels/sync.mjs).
 * 0.12 EC.2. The one thing CadCraft adds: the list of losses can start from the devices of a schematic drawn with the Electrical add-on.
 * An add-on may not import another add-on, so this is a small reader of the drawing format Electrical writes (the same facts the Harness
 * add-on's lib/schem.js reads): a symbol is a block reference whose block has a constant attribute EL ("v=1;sym=…;role=…"); its TAG, DESC, MFR
 * and PART attributes say what it is. Devices that stand in a cabinet and lose power are listed (protection, main contacts, coils, transformers,
 * PLC points); field devices (motors, lamps, buttons) and terminals are not. It never edits the drawing.
 */
const IN_PANEL = /^(breaker|rcd|rcbo|fuse|disconnector|overload|transformer|coil|contact\.main|plc\.|pv\.inverter|panel\.board)/;

function symOf(blk) {
  const d = blk && (blk.attdefs || []).find((a) => a.tag === 'EL' && a.constant);
  if (!d || typeof d.def !== 'string' || !d.def.startsWith('v=1')) return null;
  const m = /(?:^|;)sym=([^;]{1,60})/.exec(d.def);
  return m ? m[1] : null;
}

/** The cabinet devices of a schematic: [{ name, tag, sym }] one per tag, in tag order. */
export function schematicDevices(doc) {
  if (!doc || !(doc.model instanceof Map)) return [];
  const blocks = doc.blocks instanceof Map ? doc.blocks : new Map(), by = new Map();
  const spaces = [doc.model, ...(doc.layouts || []).map((l) => l.entities)];
  for (const map of spaces) for (const e of map.values()) {
    if (e.type !== 'insert') continue;
    const sym = symOf(blocks.get(e.block));
    if (!sym || !IN_PANEL.test(sym)) continue;
    const a = e.attrs || {}, tag = String(a.TAG || '').trim();
    if (!tag) continue;
    const cur = by.get(tag) || { tag, sym, desc: '', part: '' };
    if (!cur.desc && a.DESC) cur.desc = String(a.DESC).slice(0, 60);
    if (!cur.part && (a.MFR || a.PART)) cur.part = [a.MFR, a.PART].filter(Boolean).join(' ').slice(0, 60);
    by.set(tag, cur);
  }
  return [...by.values()].sort((x, y) => x.tag.localeCompare(y.tag, 'en', { numeric: true })).map((d) => ({ tag: d.tag, sym: d.sym, name: [d.tag, d.part || d.desc].filter(Boolean).join(' ') }));
}

export function makeHost(api) {
  return { id: 'cadcraft', notes: [api.t('panelcheck.cad.note')], devices: () => schematicDevices(api.doc) };
}
