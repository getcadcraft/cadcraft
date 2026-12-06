/* SPDX-License-Identifier: Apache-2.0 */
/**
 * examples.js: the three example circuits of the Fluid power add-on (FX.760), as specs for todrawing.js buildContent. DOM-free. Every number is SI.
 * They are textbook circuits with made-up round numbers, not any maker's parts. Each has friction and viscous damping on the cylinder so the
 * relief valve does not crack at start-up by the oil spring overshoot of an undamped piston (docs/fluid-power/engine.md), unless that is the point.
 *   EXAMPLES: [{ id, medium, name (a text key), spec }]
 */
const REV = 2 * Math.PI;   // a displacement in cm3 per rev -> m3 per rad: cm3 * 1e-6 / REV
const cm3rev = (v) => v * 1e-6 / REV;

/** the pump, its motor, the relief valve, a gauge and three tank symbols: the power unit the two oil examples share */
function powerUnit(pSet, displacement) {
  return {
    parts: [
      { id: 'PM1', type: 'primemover', at: [-80, 0], params: { speed: 157.08 } },
      { id: 'PU1', type: 'pump', at: [0, 0], params: { displacement } },
      { id: 'TK1', type: 'tank', at: [0, -60] },
      { id: 'RV1', type: 'relief', at: [100, 20], params: { pSet } },
      { id: 'TK2', type: 'tank', at: [100, -20] },
      { id: 'G1', type: 'gauge', at: [150, 110] },
      { id: 'TK3', type: 'tank', at: [200, -30] },
    ],
    lines: [
      { pts: ['PU1.P', [0, 60], [190, 60], [190, 10], 'V1.P'] },
      { pts: ['PU1.S', 'TK1.T'] },
      { pts: ['V1.T', [200, -10], 'TK3.T'] },
      { pts: ['G1.P', [150, 60]] },
    ],
  };
}

const ex1 = () => {
  const u = powerUnit(1.2e7, cm3rev(20));
  return {
    parts: [...u.parts,
      { id: 'V1', type: 'valve43', at: [260, 0], turns: 3, params: { area: 6e-5, centre: 'closed' },
        sched: [[0, 0], [0.3, 0], [0.32, 1], [1.9, 1], [1.92, 0], [2.3, 0], [2.32, -1], [3.5, -1]] },
      { id: 'C1', type: 'cylinder2', at: [400, 0], params: { bore: 0.05, rod: 0.028, stroke: 0.3, pistonMass: 5, friction: 100, stiction: 120, viscous: 3000 }, mass: 100, force: [[0, 3000], [1.9, 3000], [2.0, -3000]] }],
    lines: [...u.lines, { pts: ['V1.A', [310, 10], [310, 40], 'C1.A'] }, { pts: ['V1.B', [300, -40], 'C1.B'] }],
    settings: { medium: 'oil', tEnd: 3.6, maxStep: 0.002 },
  };
};
const ex2 = () => {
  const u = powerUnit(8e6, cm3rev(16));
  return {
    parts: [...u.parts,
      { id: 'V1', type: 'valve42', at: [260, 0], turns: 3, params: { area: 6e-5 }, sched: [[0, 0], [0.3, 0], [0.32, 1], [3.2, 1], [3.22, 0], [4.5, 0]] },
      { id: 'FC1', type: 'flowcontrol1', at: [380, -40], turns: 2, params: { area: 1.5e-6, freeArea: 1e-4, crack: 2e4 } },
      { id: 'C1', type: 'cylinder2', at: [560, 0], params: { bore: 0.05, rod: 0.028, stroke: 0.3, pistonMass: 5, friction: 100, stiction: 120, viscous: 3000 }, mass: 200, force: [[0, 0], [0.3, 0], [0.32, -2000], [3.0, -2000], [3.1, 0]] }],
    lines: [...u.lines, { pts: ['V1.A', [310, 10], [310, 40], 'C1.A'] }, { pts: ['V1.B', [300, -40], 'FC1.B'] }, { pts: ['FC1.A', 'C1.B'] }],
    settings: { medium: 'oil', tEnd: 4.5, maxStep: 0.002 },
  };
};
const ex3 = () => ({
  parts: [
    { id: 'AS1', type: 'airsupply', at: [140, 0], params: { pressure: 6e5 } },
    { id: 'V1', type: 'valve52', at: [260, 0], turns: 3, params: { C: 6e-8 }, sched: [[0, 0], [0.3, 0], [0.32, 1], [2, 1], [2.02, 0], [4, 0]] },
    { id: 'EX1', type: 'exhaust', at: [220, 20], turns: 3, params: {} },
    { id: 'EX2', type: 'exhaust', at: [220, -20], turns: 3, params: {} },
    { id: 'FC1', type: 'flowcontrol1', at: [360, 60], turns: 2, params: { C: 8e-10, freeC: 2e-7 } },
    { id: 'FC2', type: 'flowcontrol1', at: [360, -60], turns: 2, params: { C: 8e-10, freeC: 2e-7 } },
    { id: 'C1', type: 'cylinder2', at: [560, 0], params: { bore: 0.032, rod: 0.012, stroke: 0.15, pistonMass: 0.5, friction: 5, stiction: 8, viscous: 20 }, mass: 2, force: [[0, 0]] },
  ],
  lines: [
    { pts: ['AS1.P', 'V1.P'] },
    { pts: ['V1.A', [320, 20], 'FC1.B'] },
    { pts: ['FC1.A', [500, 60], 'C1.A'] },
    { pts: ['V1.B', [320, -20], 'FC2.B'] },
    { pts: ['FC2.A', [620, -60], 'C1.B'] },
  ],
  settings: { medium: 'air', tEnd: 4, maxStep: 0.002 },
});
export const EXAMPLES = [
  { id: 'cylinder', medium: 'oil', spec: ex1 },
  { id: 'meterout', medium: 'oil', spec: ex2 },
  { id: 'pneumatic', medium: 'air', spec: ex3 },
];
export const exampleSpec = (id) => { const e = EXAMPLES.find((x) => x.id === id); return e ? e.spec() : null; };
