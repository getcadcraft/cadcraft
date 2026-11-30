/* SPDX-License-Identifier: Apache-2.0 */
/**
 * parts.js — the parts palette of the Circuit add-on (0.9 SU.1084). DOM-free.
 * Every part is a symbol of the shared schematic model (lib/schematic) with its pins here, its glyph (SVG path data in a local frame, 20-unit grid),
 * the values the person types, and how it becomes an element of lib/em's circuit solver. Values are TYPED, never taken from a maker's part model:
 * the defaults are generic textbook figures (SPICE's own defaults where it has them) and the help says so.
 */

export const GRID = 20;

const two = (a, b) => [{ id: a, name: a, x: -40, y: 0 }, { id: b, name: b, x: 40, y: 0 }];
const vert = (a, b) => [{ id: a, name: a, x: 0, y: -40 }, { id: b, name: b, x: 0, y: 40 }];

const num = (key, label, def, unit = '') => ({ key, label, def, unit, kind: 'num' });
const opt = (key, label, unit = '') => ({ key, label, def: '', unit, kind: 'num', optional: true });

// 0.12 EC.7: more of each device model, all optional (left empty a part behaves as before). The names are the solver's (lib/em circuit.js MODEL_KEYS).
const DIODE_MORE = [opt('rs', 'rs', 'Ω'), opt('bv', 'bv', 'V'), opt('cjo', 'cjo', 'F'), opt('tt', 'tt', 's')];   // i18n-ignore: SPICE model parameter keys
const BJT_MORE = [opt('vaf', 'vaf', 'V'), opt('cje', 'cje', 'F'), opt('cjc', 'cjc', 'F')];   // i18n-ignore: SPICE model parameter keys
const MOS_MORE = [opt('cgs', 'cgs', 'F'), opt('cgd', 'cgd', 'F'), opt('rd', 'rd', 'Ω')];   // i18n-ignore: SPICE model parameter keys

/** Parts in palette order. group: where the palette shows it. elem: how it becomes solver elements (see netlist.js). */
export const PARTS = {
  R: { name: 'R', group: 'passive', prefix: 'R', pins: two('a', 'b'), params: [num('value', 'value', '1k', 'Ω')], elem: 'R', glyph: 'M-40 0H-24L-20-8L-12 8L-4-8L4 8L12-8L20 8L24 0H40' },
  C: { name: 'C', group: 'passive', prefix: 'C', pins: two('a', 'b'), params: [num('value', 'value', '1u', 'F'), opt('ic', 'ic', 'V')], elem: 'C', glyph: 'M-40 0H-6M-6-14V14M6-14V14M6 0H40' },
  L: { name: 'L', group: 'passive', prefix: 'L', pins: two('a', 'b'), params: [num('value', 'value', '1m', 'H'), opt('ic', 'ic', 'A')], elem: 'L', glyph: 'M-40 0H-24a6 6 0 0 1 12 0a6 6 0 0 1 12 0a6 6 0 0 1 12 0a6 6 0 0 1 12 0H40' },
  SW: { name: 'SW', group: 'passive', prefix: 'SW', pins: two('a', 'b'), params: [{ key: 'closed', label: 'closed', def: 'yes', kind: 'bool', live: true }, num('ron', 'ron', '1m', 'Ω'), num('roff', 'roff', '1G', 'Ω')], elem: 'SW',
    glyph: 'M-40 0H-16M16 0H40', glyphOn: 'M-16 0H16', glyphOff: 'M-16 0L14-14' },
  V: { name: 'V', group: 'source', prefix: 'V', pins: vert('p', 'n'), params: [{ ...num('dc', 'dc', '5', 'V'), live: true }, num('ac', 'ac', '0', 'V')], elem: 'V',
    glyph: 'M0-40V-16M0 16V40M-4-9H4M0-13V-5M-4 9H4', circle: 16 },
  VAC: { name: 'VAC', group: 'source', prefix: 'V', pins: vert('p', 'n'), params: [num('off', 'off', '0', 'V'), { ...num('amp', 'amp', '1', 'V'), live: true }, { ...num('freq', 'freq', '1k', 'Hz'), live: true }], elem: 'VAC',
    glyph: 'M0-40V-16M0 16V40M-9 0q4.5-9 9 0t9 0', circle: 16 },
  VPULSE: { name: 'VPULSE', group: 'source', prefix: 'V', pins: vert('p', 'n'),
    params: [num('v1', 'v1', '0', 'V'), num('v2', 'v2', '5', 'V'), num('td', 'td', '0', 's'), num('tr', 'tr', '1n', 's'), num('tf', 'tf', '1n', 's'), num('pw', 'pw', '1m', 's'), num('per', 'per', '2m', 's'), num('ac', 'ac', '0', 'V')], elem: 'VPULSE',
    glyph: 'M0-40V-16M0 16V40M-9 6V-6H0V6H9', circle: 16 },
  I: { name: 'I', group: 'source', prefix: 'I', pins: vert('p', 'n'), params: [num('dc', 'dc', '1m', 'A'), num('ac', 'ac', '0', 'A')], elem: 'I',
    glyph: 'M0-40V-16M0 16V40M0-8V8M-4 4L0 8L4 4', circle: 16 },
  D: { name: 'D', group: 'semi', prefix: 'D', pins: two('a', 'k'), params: [num('Is', 'Is', '1e-14', 'A'), num('n', 'n', '1'), ...DIODE_MORE], elem: 'D', glyph: 'M-40 0H-10M10 0H40M-10-12V12L10 0ZM10-12V12' },
  LED: { name: 'LED', group: 'semi', prefix: 'D', pins: two('a', 'k'), params: [num('Is', 'Is', '1e-18', 'A'), num('n', 'n', '2'), num('imax', 'imax', '20m', 'A')], elem: 'D', glyph: 'M-40 0H-10M10 0H40M-10-12V12L10 0ZM10-12V12M-2-16l8-8M4-10l8-8' },
  NPN: { name: 'NPN', group: 'semi', prefix: 'Q', pins: [{ id: 'c', name: 'c', x: 20, y: -40 }, { id: 'b', name: 'b', x: -40, y: 0 }, { id: 'e', name: 'e', x: 20, y: 40 }],
    params: [num('Is', 'Is', '1e-16', 'A'), num('bf', 'bf', '100'), num('br', 'br', '1'), ...BJT_MORE], elem: 'Q', bjt: 'npn',
    glyph: 'M-40 0H-8M-8-16V16M-8-8L20-24V-40M-8 8L20 24V40M14 20.6L5.4 19.6L8.8 13.6Z' },
  PNP: { name: 'PNP', group: 'semi', prefix: 'Q', pins: [{ id: 'c', name: 'c', x: 20, y: -40 }, { id: 'b', name: 'b', x: -40, y: 0 }, { id: 'e', name: 'e', x: 20, y: 40 }],
    params: [num('Is', 'Is', '1e-16', 'A'), num('bf', 'bf', '100'), num('br', 'br', '1'), ...BJT_MORE], elem: 'Q', bjt: 'pnp',
    glyph: 'M-40 0H-8M-8-16V16M-8-8L20-24V-40M-8 8L20 24V40M-2.4 11.2L2.8 18.2L6.2 12.2Z' },
  NMOS: { name: 'NMOS', group: 'semi', prefix: 'M', pins: [{ id: 'd', name: 'd', x: 20, y: -40 }, { id: 'g', name: 'g', x: -40, y: 0 }, { id: 's', name: 's', x: 20, y: 40 }],
    params: [num('kp', 'kp', '0.1', 'A/V²'), num('vto', 'vto', '2', 'V'), num('lambda', 'lambda', '0', '1/V'), ...MOS_MORE], elem: 'M', mos: 'nmos',
    glyph: 'M-40 0H-12M-12-14V14M-4-16V-8M-4-4V4M-4 8V16M-4-12H20V-40M-4 12H20V40M-4 0H20' },
  PMOS: { name: 'PMOS', group: 'semi', prefix: 'M', pins: [{ id: 'd', name: 'd', x: 20, y: -40 }, { id: 'g', name: 'g', x: -40, y: 0 }, { id: 's', name: 's', x: 20, y: 40 }],
    params: [num('kp', 'kp', '0.1', 'A/V²'), num('vto', 'vto', '-2', 'V'), num('lambda', 'lambda', '0', '1/V'), ...MOS_MORE], elem: 'M', mos: 'pmos',
    glyph: 'M-40 0H-20M-12-14V14M-4-16V-8M-4-4V4M-4 8V16M-4-12H20V-40M-4 12H20V40M-4 0H20', bubble: [-16, 0, 4] },
  OPAMP: { name: 'OPAMP', group: 'semi', prefix: 'U', pins: [{ id: 'inp', name: '+', x: -40, y: -20 }, { id: 'inn', name: '-', x: -40, y: 20 }, { id: 'out', name: 'out', x: 60, y: 0 }],
    params: [num('gain', 'gain', '1e5')], elem: 'OPAMP', glyph: 'M-30-40V40L50 0ZM-40-20H-30M-40 20H-30M50 0H60M-26-20h8M-22-24v8M-26 20h8' },
  GND: { name: 'GND', group: 'wiring', prefix: '', pins: [{ id: 'g', name: 'gnd', x: 0, y: 0, optional: true }], params: [], elem: 'GND', glyph: 'M0 0V10M-12 10H12M-8 16H8M-4 22H4' },
  JUNCTION: { name: 'JUNCTION', group: 'wiring', prefix: '', pins: [{ id: 'j', name: 'j', x: 0, y: 0 }], params: [], elem: 'JUNCTION', glyph: '', dot: 4 },
  METER: { name: 'METER', group: 'instrument', prefix: 'M', tagPrefix: 'XM', pins: [{ id: 'in', name: 'in', x: 0, y: 0 }], params: [], elem: 'METER', glyph: 'M0 0V-8M-5-26L0-18L5-26', circle: 12, cy: -20 },
  SCOPE: { name: 'SCOPE', group: 'instrument', prefix: 'S', tagPrefix: 'XS', pins: [{ id: 'in', name: 'in', x: 0, y: 0 }], params: [], elem: 'SCOPE', glyph: 'M0 0V-8M-20-38H20V-8H-20ZM-14-22q5-10 10 0t10 0t10 0' },
  PLOT: { name: 'PLOT', group: 'instrument', prefix: 'P', tagPrefix: 'XP', pins: [{ id: 'in', name: 'in', x: 0, y: 0 }], params: [], elem: 'PLOT', glyph: 'M0 0V-8M-20-38H20V-8H-20ZM-14-14V-32M-14-14H16M-12-18L-4-26L4-22L14-32' },
};

// ---------------------------------------------------------------------------------------------------------------------------------
// 0.12 CL.2: the Circuit lab parts. Pins marked kind 'in' / 'out' are logic pins (the rule check reads them: two outputs on one net); `optional` pins
// may stay unconnected (an open reset reads low, or for the timer high; an unused counter output, relay contact or timer pin draws no warning). Their models are in lib/em/digitalparts.js; every default is a generic round
// number, never a maker's figure. A parameter with `live: true` is one a person works while the circuit runs (a number may carry `min` / `max`, a
// two-state value has kind 'bool'): the Live mode reads these flags. `positive`: above zero; `nonneg`: zero allowed; `range`: [low, high] allowed.
// ---------------------------------------------------------------------------------------------------------------------------------
const pr = (o, extra) => ({ ...o, ...extra });
const posNum = (key, def, unit) => pr(num(key, key, def, unit), { positive: true });
const bool = (key, def, extra = {}) => ({ key, label: key, def, kind: 'bool', ...extra });
/** Generic logic family, like a 5 V CMOS-style one: levels 0 / 5 V, thresholds at 30 % and 70 % of 5 V, 50 Ω out, 10 MΩ in, 10 ns delay. Typed values. */
const L_LEVELS = [num('vhigh', 'vhigh', '5', 'V'), num('vlow', 'vlow', '0', 'V')];
const L_THRESH = [num('vil', 'vil', '1.5', 'V'), num('vih', 'vih', '3.5', 'V')];
const L_OUT = [pr(num('rout', 'rout', '50', 'Ω'), { positive: true })];
const L_IN = [pr(num('rin', 'rin', '10meg', 'Ω'), { positive: true })];
const L_TPD = [pr(num('tpd', 'tpd', '10n', 's'), { nonneg: true })];
const LOGIC_ALL = [...L_LEVELS, ...L_THRESH, ...L_OUT, ...L_IN, ...L_TPD];
const LOGIC_ORDER = [['vil', 'vih'], ['vlow', 'vhigh'], ['vil', 'vhigh'], ['vlow', 'vih']];   // [low, high]: the first must be below the second
const pin = (id, name, x, y, extra = {}) => ({ id, name, x, y, ...extra });
const gate2 = (type, glyph, bubble) => ({ name: type, group: 'logic', prefix: 'U', pins: [pin('a', 'a', -40, -20, { kind: 'in' }), pin('b', 'b', -40, 20, { kind: 'in' }), pin('y', 'y', 40, 0, { kind: 'out' })],
  params: LOGIC_ALL, order: LOGIC_ORDER, elem: 'LAB', glyph, ...(bubble ? { bubble: [28, 0, 4] } : {}) });
const AND_BODY = 'M-24-24H0a24 24 0 0 1 0 48H-24Z', OR_BODY = 'M-24-24Q0-24 24 0Q0 24-24 24Q-12 0-24-24Z';
const IN2 = 'M-40-20H-22M-40 20H-22';

const NEW_PARTS = {
  AND: gate2('AND', AND_BODY + IN2 + 'M24 0H40'),
  OR: gate2('OR', OR_BODY + IN2 + 'M24 0H40'),
  NAND: gate2('NAND', AND_BODY + IN2 + 'M32 0H40', true),
  NOR: gate2('NOR', OR_BODY + IN2 + 'M32 0H40', true),
  XOR: gate2('XOR', OR_BODY + 'M-32-24Q-20 0-32 24' + 'M-40-20H-22M-40 20H-22M24 0H40'),
  NOT: { name: 'NOT', group: 'logic', prefix: 'U', pins: [pin('a', 'a', -40, 0, { kind: 'in' }), pin('y', 'y', 40, 0, { kind: 'out' })], params: LOGIC_ALL, order: LOGIC_ORDER, elem: 'LAB',
    glyph: 'M-20-16V16L16 0ZM-40 0H-20M24 0H40', bubble: [20, 0, 4] },
  DFF: { name: 'DFF', group: 'logic', prefix: 'U', pins: [pin('d', 'd', -40, -20, { kind: 'in' }), pin('clk', 'clk', -40, 20, { kind: 'in' }), pin('q', 'q', 40, -20, { kind: 'out' }), pin('qn', 'qn', 40, 20, { kind: 'out', optional: true }), pin('rst', 'rst', 0, 60, { kind: 'in', optional: true })],
    params: [...LOGIC_ALL, bool('init', 'no')], order: LOGIC_ORDER, elem: 'LAB', glyph: 'M-24-40H24V40H-24ZM-40-20H-24M-40 20H-24M24-20H40M32 20H40M0 40V60M-24 14L-14 20L-24 26', bubble: [28, 20, 4] },
  JKFF: { name: 'JKFF', group: 'logic', prefix: 'U', pins: [pin('j', 'j', -40, -20, { kind: 'in' }), pin('clk', 'clk', -40, 0, { kind: 'in' }), pin('k', 'k', -40, 20, { kind: 'in' }), pin('q', 'q', 40, -20, { kind: 'out' }), pin('qn', 'qn', 40, 20, { kind: 'out', optional: true }), pin('rst', 'rst', 0, 60, { kind: 'in', optional: true })],
    params: [...LOGIC_ALL, bool('init', 'no')], order: LOGIC_ORDER, elem: 'LAB', glyph: 'M-24-40H24V40H-24ZM-40-20H-24M-40 0H-24M-40 20H-24M24-20H40M32 20H40M0 40V60M-24-6L-14 0L-24 6', bubble: [28, 20, 4] },
  CNT4: { name: 'CNT4', group: 'logic', prefix: 'U', pins: [pin('clk', 'clk', -40, -20, { kind: 'in' }), pin('rst', 'rst', -40, 20, { kind: 'in', optional: true }), pin('q0', 'q0', 40, -40, { kind: 'out', optional: true }), pin('q1', 'q1', 40, -20, { kind: 'out', optional: true }), pin('q2', 'q2', 40, 0, { kind: 'out', optional: true }), pin('q3', 'q3', 40, 20, { kind: 'out', optional: true })],
    params: [...LOGIC_ALL, pr(num('count0', 'count0', '0'), { range: [0, 15] })], order: LOGIC_ORDER, elem: 'LAB', glyph: 'M-24-52H24V32H-24ZM-40-20H-24M-40 20H-24M24-40H40M24-20H40M24 0H40M24 20H40M-24-26L-14-20L-24-14' },
  CLOCK: { name: 'CLOCK', group: 'logic', prefix: 'CK', pins: [pin('out', 'out', 40, 0, { kind: 'out' })],
    params: [pr(num('freq', 'freq', '1k', 'Hz'), { positive: true, live: true }), pr(num('duty', 'duty', '0.5'), { range: [0, 1], live: true, min: 0, max: 1 }), ...L_LEVELS, ...L_OUT, pr(num('tr', 'tr', '5n', 's'), { positive: true })],
    order: [['vlow', 'vhigh']], elem: 'LAB', glyph: 'M-24-16H16V16H-24ZM16 0H40M-18 8V-8H-10V8H-2V-8H6V8H12' },
  LSW: { name: 'LSW', group: 'logic', prefix: 'S', pins: [pin('out', 'out', 40, 0, { kind: 'out' })], params: [bool('state', 'no', { live: true }), ...L_LEVELS, ...L_OUT],
    order: [['vlow', 'vhigh']], elem: 'LAB', glyph: 'M-24-16H16V16H-24ZM16 0H40M-14 8L2-8' },
  LLAMP: { name: 'LLAMP', group: 'logic', prefix: 'H', pins: [pin('in', 'in', -40, 0, { kind: 'in' })], params: [...L_THRESH, ...L_IN], order: [['vil', 'vih']], elem: 'LAB',
    glyph: 'M-40 0H-14M-10-10L10 10M-10 10L10-10', circle: 14 },
  SEG7: { name: 'SEG7', group: 'logic', prefix: 'DS', pins: [pin('d0', 'd0', -40, -40, { kind: 'in' }), pin('d1', 'd1', -40, -20, { kind: 'in' }), pin('d2', 'd2', -40, 0, { kind: 'in' }), pin('d3', 'd3', -40, 20, { kind: 'in' })],
    params: [...L_THRESH, ...L_IN], order: [['vil', 'vih']], elem: 'LAB',
    glyph: 'M-24-52H24V32H-24ZM-40-40H-24M-40-20H-24M-40 0H-24M-40 20H-24M-10-42H10M12-38V-18M12-12V8M-10 14H10M-12-12V8M-12-38V-18M-10-15H10' },
  POT: { name: 'POT', group: 'practical', prefix: 'RV', pins: [pin('a', 'a', -40, 0), pin('b', 'b', 40, 0), pin('w', 'w', 0, -40)],
    params: [posNum('value', '10k', 'Ω'), pr(num('pos', 'pos', '0.5'), { range: [0, 1], live: true, min: 0, max: 1 })], elem: 'LAB',
    glyph: 'M-40 0H-24L-20-8L-12 8L-4-8L4 8L12-8L20 8L24 0H40M0-40V-10M-5-18L0-10L5-18' },
  BAT: { name: 'BAT', group: 'practical', prefix: 'BT', pins: [pin('p', '+', 0, -40), pin('n', '-', 0, 40)], params: [num('emf', 'emf', '9', 'V'), pr(num('rint', 'rint', '0.5', 'Ω'), { nonneg: true })], elem: 'LAB',
    glyph: 'M0-40V-8M-14-8H14M-7 2H7M0 2V40M8-18h6M11-21v6' },
  LAMP: { name: 'LAMP', group: 'practical', prefix: 'LA', pins: two('a', 'b'), params: [posNum('vr', '12', 'V'), posNum('pr', '5', 'W')], elem: 'LAB',
    glyph: 'M-40 0H-16M16 0H40M-11-11L11 11M-11 11L11-11', circle: 16 },
  FUSE: { name: 'FUSE', group: 'practical', prefix: 'F', pins: two('a', 'b'), params: [posNum('i2t', '0.5', 'A²s'), posNum('rcold', '10m', 'Ω'), posNum('ropen', '1G', 'Ω')], elem: 'LAB',
    glyph: 'M-40 0H-20M20 0H40M-20-8H20V8H-20ZM-20 0H20' },
  RELAY: { name: 'RELAY', group: 'practical', prefix: 'K', pins: [pin('c1', 'c1', -40, -20), pin('c2', 'c2', -40, 20), pin('com', 'com', 40, 0), pin('no', 'no', 40, -40, { optional: true }), pin('nc', 'nc', 40, 40, { optional: true })],
    params: [posNum('vnom', '5', 'V'), posNum('rcoil', '70', 'Ω'), posNum('lcoil', '0.1', 'H'), pr(num('pull', 'pull', '0.75'), { range: [0, 1] }), pr(num('drop', 'drop', '0.1'), { range: [0, 1] }),
      pr(num('ron', 'ron', '50m', 'Ω'), { positive: true }), pr(num('roff', 'roff', '1G', 'Ω'), { positive: true })], elem: 'LAB',
    glyph: 'M-40-20H-24M-40 20H-24M-24-16H-8V16H-24ZM40 0H28M28 0L22 26M40-40H28V-30M40 40H28V30' },
  XFMR: { name: 'XFMR', group: 'practical', prefix: 'T', pins: [pin('p1', 'p1', -40, -40), pin('p2', 'p2', -40, 40), pin('s1', 's1', 40, -40), pin('s2', 's2', 40, 40)],
    params: [posNum('l1', '100m', 'H'), posNum('n', '1'), pr(num('k', 'k', '0.98'), { range: [0, 1] }), pr(opt('rpri', 'rpri', 'Ω'), { positive: true }), pr(opt('rsec', 'rsec', 'Ω'), { positive: true })], elem: 'LAB',   // i18n-ignore: SPICE model parameter keys
    glyph: 'M-40-40H-14M-14-40a10 10 0 0 1 0 20a10 10 0 0 1 0 20a10 10 0 0 1 0 20a10 10 0 0 1 0 20M-14 40H-40M40-40H14M14-40a10 10 0 0 0 0 20a10 10 0 0 0 0 20a10 10 0 0 0 0 20a10 10 0 0 0 0 20M14 40H40M-3-40V40M3-40V40' },
  ZENER: { name: 'ZENER', group: 'practical', prefix: 'D', pins: two('a', 'k'), params: [posNum('Is', '1e-14', 'A'), posNum('n', '1'), posNum('bv', '5.1', 'V'), pr(opt('ibv', 'ibv', 'A'), { positive: true }), pr(opt('rs', 'rs', 'Ω'), { positive: true })], elem: 'LAB',   // i18n-ignore: SPICE model parameter keys
    glyph: 'M-40 0H-10M10 0H40M-10-12V12L10 0ZM10-12V12M16-8L10-12M4 8L10 12' },
  TIMER: { name: 'TIMER', group: 'practical', prefix: 'U', pins: [pin('trig', 'trig', -40, -40), pin('thr', 'thr', -40, -20), pin('ctl', 'ctl', -40, 20, { optional: true }), pin('rst', 'rst', -40, 40, { optional: true }), pin('out', 'out', 40, -20, { optional: true }), pin('dis', 'dis', 40, 20, { optional: true }), pin('vcc', 'vcc', 0, -80), pin('gnd', 'gnd', 0, 80)],
    params: [posNum('rdiv', '5k', 'Ω'), posNum('rout', '50', 'Ω'), posNum('rdis', '10', 'Ω'), pr(num('vrst', 'vrst', '0.7', 'V'), {}), posNum('rin', '10meg', 'Ω'), posNum('rrst', '100k', 'Ω'), bool('init', 'no')], elem: 'LAB',
    glyph: 'M-24-60H24V60H-24ZM-40-40H-24M-40-20H-24M-40 20H-24M-40 40H-24M24-20H40M24 20H40M0-80V-60M0 60V80' },
  MOTOR: { name: 'MOTOR', group: 'practical', prefix: 'MT', pins: vert('m1', 'm2'),
    params: [posNum('ra', '2', 'Ω'), pr(opt('la', 'la', 'H'), { positive: true }), posNum('kt', '0.05', 'N·m/A'), posNum('j', '1e-4', 'kg·m²'), posNum('b', '1e-5', 'N·m·s'), pr(num('tl', 'tl', '0', 'N·m'), { live: true })], elem: 'LAB',   // i18n-ignore: SPICE model parameter keys
    glyph: 'M0-40V-16M0 16V40M-6 6V-6L0 2L6-6V6', circle: 16 },
  PUSH: { name: 'PUSH', group: 'practical', prefix: 'SB', pins: two('a', 'b'), params: [bool('pressed', 'no', { live: true, momentary: true }), bool('nc', 'no'), pr(num('ron', 'ron', '10m', 'Ω'), { positive: true }), pr(num('roff', 'roff', '1G', 'Ω'), { positive: true })], elem: 'LAB',
    glyph: 'M-40 0H-16M16 0H40M-16 4H16M0 4V-12M-10-12H10' },
  BUZZER: { name: 'BUZZER', group: 'practical', prefix: 'BZ', pins: vert('a', 'b'), params: [posNum('r', '50', 'Ω'), posNum('von', '3', 'V')], elem: 'LAB',
    glyph: 'M0-40V-16M0 16V40M-4-4H4M0-8V0M-6 8H6', circle: 16 },
};
Object.assign(PARTS, NEW_PARTS);

/** The part types that become solver elements through lib/em/digitalparts.js. */
export const isLabPart = (type) => PARTS[type]?.elem === 'LAB';
/** The short value line drawn under a part on the sheet (the older parts are drawn by the editor itself). */
export function partLabel(sym) {
  const a = sym.attrs;
  switch (sym.type) {
    case 'LSW': return a.state === 'yes' ? 'high' : 'low';
    case 'CLOCK': return a.freq + ' Hz';
    case 'POT': return a.value + ' @ ' + a.pos;
    case 'BAT': return a.emf + ' V';
    case 'LAMP': return a.vr + ' V ' + a.pr + ' W';
    case 'FUSE': return a.i2t + ' A²s';
    case 'RELAY': return a.vnom + ' V coil';
    case 'XFMR': return '1:' + a.n;
    case 'ZENER': return a.bv + ' V';
    case 'PUSH': return a.pressed === 'yes' ? 'pressed' : 'released';
    case 'BUZZER': return a.von + ' V';
    default: return '';
  }
}

/** True only for a part type the library defines (an untrusted string such as "constructor" is not one). */
export const hasPart = (type) => typeof type === 'string' && Object.hasOwn(PARTS, type);

export const GROUPS = ['passive', 'source', 'semi', 'logic', 'practical', 'wiring', 'instrument'];
export const partTypes = () => Object.keys(PARTS);
export const isInstrument = (type) => PARTS[type]?.group === 'instrument';

/** The tag prefix of a type (instruments use X…). */
export const prefixOf = (type) => PARTS[type]?.tagPrefix ?? PARTS[type]?.prefix ?? '';

/** Rotate a local offset by rot × 90° clockwise on screen (y down). */
export function rotate(x, y, rot) {
  switch (((rot % 4) + 4) % 4) { case 1: return [-y, x]; case 2: return [-x, -y]; case 3: return [y, -x]; default: return [x, y]; }
}

/** Default values of a type as a plain object of strings. */
export function defaults(type) {
  const o = {};
  for (const p of PARTS[type]?.params || []) o[p.key] = String(p.def);
  return o;
}
