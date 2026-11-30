/* SPDX-License-Identifier: Apache-2.0 */
/**
 * deckgaps.js — which parts of a sheet are NOT in the SPICE deck "From sheet" writes the way they behave on the sheet (0.12 CL.2 finish). DOM-free.
 *
 * A SPICE deck is a list of elements. Logic parts are event-driven blocks that meet the solver at their pins (lib/em digital.js): the deck gets their pins as
 * fixed level sources and load resistors, never the logic. A fuse is written at its cold resistance (it cannot blow in the deck), a relay with its contact released
 * (it cannot pull in), a timer circuit in its start state (it cannot change state). A silent wrong deck is worse than a refused one, so the panel lists these parts
 * beside the deck, and the deck carries the same list as comment lines.
 *
 * deckGaps(sch, net) → [{ tag, type, why }]   why: 'logic' | 'fuse' | 'relay' | 'timer'; net = buildCircuit(sch) (its blocks and part names).
 * Parts that only read the solution (lamp, buzzer, logic lamp, motor) are fully in the deck as the resistors and sources they are: they are not listed.
 */
const WHY = { gate: 'logic', seq: 'logic', display: 'logic', fuse: 'fuse', relay: 'relay', timer: 'timer' };

export function deckGaps(sch, net) {
  const out = [], tagToSym = new Map();
  for (const [symId, tag] of net.partName || []) tagToSym.set(tag, symId);
  for (const b of net.circuit.blocks || []) {
    const why = WHY[b.kind]; if (!why) continue;
    const s = sch.symbol(tagToSym.get(b.name));
    if (s) out.push({ tag: s.tag || s.type, type: s.type, why });
  }
  return out;
}
