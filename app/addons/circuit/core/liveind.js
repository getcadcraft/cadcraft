/* SPDX-License-Identifier: Apache-2.0 */
/**
 * liveind.js — what the lamps and displays show in Live mode (0.12 CL.1 finish). DOM-free: it turns the solver's numbers into a plain state per part,
 * the editor draws it. Nothing here changes the solver.
 *
 * indicators(sch, net, pinI) → Map(symbol id → state), one entry per part that shows something:
 *   LLAMP   { kind: 'lamp',   on, glow }                     the logic lamp: lit while its pin reads high (the block's own thresholds)
 *   LAMP    { kind: 'lamp',   on, glow, rated, over }        brightness = power / rated power, capped at 1 (the part's own block: V² / R at its rating)
 *   LED     { kind: 'led',    on, glow, i, rated, over }     lit from the current into its anode against its typed rating `imax` (20 mA when the sheet has none)
 *   SEG7    { kind: 'seg',    value, segments }              the lit segments a..g of the decoded digit (the block's own decoder)
 *   BUZZER  { kind: 'buzzer', on, volts }                    sounding while the voltage across it is at least its `von`
 *   RELAY   { kind: 'relay',  on }                           coil energized: the common contact is on the normally open pin
 *   FUSE    { kind: 'fuse',   blown }                        the melting integral reached its typed I²t
 * `glow` is 0..1 for drawing: the square root of the fraction, because the eye is not linear (a tenth of the current still looks lit). The glow is a
 * picture of the fraction, not a photometric figure; the lamp model has no filament warm-up (help says so).
 */
import { parseValue } from '../lib/em/index.js';

/** The part types that show a state in Live mode. */
export const INDICATED = new Set(['LLAMP', 'LAMP', 'LED', 'SEG7', 'BUZZER', 'RELAY', 'FUSE']);

/** The default rating of an LED when the sheet has no typed one: 20 mA, the round figure the parts library also uses. */
export const LED_DEFAULT_RATING = 0.02;

const glowOf = (f) => (f > 0 ? Math.sqrt(Math.min(1, f)) : 0);

export function indicators(sch, net, pinI) {
  const out = new Map();
  for (const s of sch.symbols) {
    if (!INDICATED.has(s.type)) continue;
    const tag = net.partName && net.partName.get(s.id), bs = tag !== undefined ? net.circuit.blockState(tag) : undefined;
    switch (s.type) {
      case 'LLAMP': if (bs) out.set(s.id, { kind: 'lamp', on: !!bs.lit, glow: bs.lit ? 1 : 0 }); break;
      case 'LAMP': if (bs) out.set(s.id, { kind: 'lamp', on: bs.brightness > 0.02, glow: glowOf(bs.brightness), rated: bs.rated, over: bs.rated > 1.2 }); break;
      case 'LED': {
        const i = pinI && pinI.get(s.id + '.a'), v = parseValue(String(s.attrs.imax ?? '').trim()), rated = v > 0 ? v : LED_DEFAULT_RATING;
        if (i === undefined) break;
        const frac = Math.max(0, i) / rated;
        out.set(s.id, { kind: 'led', on: frac > 0.02, glow: glowOf(frac), i, rated, over: frac > 1.5 });
        break;
      }
      case 'SEG7': if (bs) out.set(s.id, { kind: 'seg', value: bs.value, segments: bs.segments || '' }); break;
      case 'BUZZER': if (bs) out.set(s.id, { kind: 'buzzer', on: !!bs.sounding, volts: bs.volts }); break;
      case 'RELAY': if (bs) out.set(s.id, { kind: 'relay', on: !!bs.energized }); break;
      case 'FUSE': if (bs) out.set(s.id, { kind: 'fuse', blown: !!bs.blown }); break;
      default: break;
    }
  }
  return out;
}

/** The hover lines of an indicator as `{ key, vars }` rows (words in lang circuit.live.ind.*). */
export function indicatorRows(st, eng) {
  if (!st) return [];
  switch (st.kind) {
    case 'lamp': return [{ key: st.rated !== undefined ? (st.over ? 'circuit.live.ind.lampover' : 'circuit.live.ind.lamp') : (st.on ? 'circuit.live.ind.high' : 'circuit.live.ind.low'), vars: { pct: Math.round((st.rated !== undefined ? Math.min(st.rated, 9.99) : 1) * 100) } }];
    case 'led': return [{ key: st.over ? 'circuit.live.ind.ledover' : st.on ? 'circuit.live.ind.led' : 'circuit.live.ind.ledoff', vars: { i: eng(st.i, 'A'), rated: eng(st.rated, 'A') } }];
    case 'seg': return [{ key: 'circuit.live.ind.seg', vars: { value: st.segments ? String(st.value) : '-' } }];
    case 'buzzer': return [{ key: st.on ? 'circuit.live.ind.buzz' : 'circuit.live.ind.quiet', vars: {} }];
    case 'relay': return [{ key: st.on ? 'circuit.live.ind.relayon' : 'circuit.live.ind.relayoff', vars: {} }];
    case 'fuse': return [{ key: st.blown ? 'circuit.live.ind.blown' : 'circuit.live.ind.fuseok', vars: {} }];
    default: return [];
  }
}
