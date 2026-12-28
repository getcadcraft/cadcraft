/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ref-grbl.mjs — a small reference interpreter for the subset of GRBL 1.1 G-code the laser panel writes, used by the tests as the
 * oracle: it reads the program the way a controller in laser mode ($32=1) would and records what the head and the laser do.
 * Written from GRBL's published behaviour (Grbl v1.1 wiki: "Laser Mode", "G-code Reference"), not from the generator.
 *
 *   run(lines, { laserMode = true }) → { segments, state, settings, errors, words }
 *     segments: [{ from: [x, y], to: [x, y], kind: 'rapid' | 'feed', on: bool (the laser fires), s (the S in force), f, mode: 'M3' | 'M4' | null }]
 *     state: final { x, y, s, f, spindle: 'M3' | 'M4' | 'M5', coolant, abs, mm }
 *   A line is: comments (`;…` and `(…)`) removed, then words (a letter and a number). Supported: G0 G1 G17 G20 G21 G90 G91,
 *   G4 P (a dwell, listed in `dwells`), M3 M4 M5 M8 M9 (M2 / M30 end), X Y Z F S, `$32=n` style settings. Anything else is an error in `errors`, which the tests
 *   require to be empty. Motion is modal; S and F are modal; G0 and G1 with S0 (or with the spindle off, M5) never fire the
 *   laser in laser mode; with laserMode false an M3/M4 laser would fire through G0 too, and `on` says so.
 */
export function run(lines, { laserMode = true } = {}) {
  const st = { x: 0, y: 0, z: 0, s: 0, f: 0, spindle: 'M5', coolant: false, abs: true, mm: true, motion: 'G0' };
  const segments = [], errors = [], settings = {}, words = new Set(), dwells = [], zMoves = [];
  let lm = laserMode;
  lines.forEach((raw, ln) => {
    let line = raw.replace(/\([^)]*\)/g, '').replace(/;.*$/, '').trim().toUpperCase();
    if (!line) return;
    if (line.length > 80) errors.push({ ln, error: 'line too long', line });
    const set = line.match(/^\$(\d+)=([\d.]+)$/);
    if (set) { settings[set[1]] = Number(set[2]); if (set[1] === '32') lm = Number(set[2]) === 1; words.add('$' + set[1]); return; }
    const toks = line.match(/[A-Z][-+]?\d*\.?\d*/g) || [];
    if (toks.join('') !== line.replace(/\s+/g, '')) { errors.push({ ln, error: 'cannot read', line }); return; }
    const w = {};
    st.dwell = false;
    for (const t of toks) {
      const L = t[0], v = Number(t.slice(1));
      if (!Number.isFinite(v)) { errors.push({ ln, error: 'bad number', line }); return; }
      if (L === 'G') {
        words.add('G' + v);
        if (v === 0 || v === 1) st.motion = 'G' + v;
        else if (v === 4) st.dwell = true;
        else if (v === 17) { /* plane */ } else if (v === 20) st.mm = false; else if (v === 21) st.mm = true;
        else if (v === 90) st.abs = true; else if (v === 91) st.abs = false;
        else errors.push({ ln, error: 'G' + v + ' not supported', line });
      } else if (L === 'M') {
        words.add('M' + v);
        if (v === 3) st.spindle = 'M3'; else if (v === 4) st.spindle = 'M4'; else if (v === 5) st.spindle = 'M5';
        else if (v === 8) st.coolant = true; else if (v === 9) st.coolant = false;
        else if (v === 0) { st.pauses = (st.pauses || 0) + 1; } else if (v === 2 || v === 30) { /* end */ } else errors.push({ ln, error: 'M' + v + ' not supported', line });
      } else if (L === 'P') w.P = v;
      else if (L === 'X' || L === 'Y' || L === 'Z') w[L] = v;
      else if (L === 'F') { st.f = v * (st.mm ? 1 : 25.4); w.F = v; } else if (L === 'S') { st.s = v; w.S = v; }
      else errors.push({ ln, error: L + ' not supported', line });
    }
    if (st.dwell) {                                      // G4 P<seconds>: in laser mode M3 fires while standing, M4 (dynamic) does not
      if (!(w.P >= 0)) errors.push({ ln, error: 'G4 without P', line });
      dwells.push({ at: [st.x, st.y], sec: w.P, s: st.s, mode: st.spindle === 'M5' ? null : st.spindle, on: st.spindle === 'M3' && st.s > 0 });
      return;
    }
    if (w.Z !== undefined) {                              // MW.98: a Z move; `lit` = the laser would fire while it runs (a Z move with power on is a bug)
      const rapidZ = st.motion === 'G0';
      if (!rapidZ && !(st.f > 0)) errors.push({ ln, error: 'G1 without a feed rate', line });
      zMoves.push({ z: w.Z, from: st.z, f: st.f, rapid: rapidZ, lit: lm ? (!rapidZ && st.spindle !== 'M5' && st.s > 0) : st.spindle !== 'M5', seg: segments.length, ln });
      st.z = w.Z;
    }
    if (w.X === undefined && w.Y === undefined) return;
    const k = st.mm ? 1 : 25.4;
    const nx = w.X === undefined ? st.x : (st.abs ? w.X * k : st.x + w.X * k), ny = w.Y === undefined ? st.y : (st.abs ? w.Y * k : st.y + w.Y * k);
    const rapid = st.motion === 'G0';
    if (!rapid && !(st.f > 0)) errors.push({ ln, error: 'G1 without a feed rate', line });
    const lit = st.spindle !== 'M5' && st.s > 0;
    const on = lm ? (!rapid && lit) : st.spindle !== 'M5';        // in laser mode G0 and S0 never fire; without it M3/M4 fires through everything
    segments.push({ from: [st.x, st.y], to: [nx, ny], kind: rapid ? 'rapid' : 'feed', on, s: st.s, f: st.f, mode: st.spindle === 'M5' ? null : st.spindle });
    st.x = nx; st.y = ny;
  });
  return { segments, dwells, zMoves, state: st, settings, errors, words };
}

export const burns = (r) => r.segments.filter((s) => s.on);
export const len = (s) => Math.hypot(s.to[0] - s.from[0], s.to[1] - s.from[1]);
