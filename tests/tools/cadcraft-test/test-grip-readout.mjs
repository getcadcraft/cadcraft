#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** test-grip-readout.mjs — the length, angle and change at a line's end grips (dev/grip-readout.js).  node tools/cadcraft-test/test-grip-readout.mjs */
import { endReadout } from '../../public_html/assets/apps/cadcraft/dev/grip-readout.js';

let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (extra !== '' ? ' — ' + JSON.stringify(extra) : '')); } };
const near = (a, b) => Math.abs(a - b) <= 1e-9;

const line = { type: 'line', x1: 0, y1: 0, x2: 300, y2: 400 };
for (const key of ['p1', 'p2']) {
  const r = endReadout(line, key);
  ok(r && near(r.length, 500) && near(r.angle, Math.atan2(4, 3) * 180 / Math.PI) && r.dLength === null, '3-4-5 line, grip ' + key, r);
}
ok(endReadout(line, 'mid') === null, 'the middle grip says nothing');
let r = endReadout(line, 'p2', { ...line, x2: 315, y2: 420 });
ok(near(r.length, 525) && near(r.dLength, 25), 'end drawn out: +25', r);
r = endReadout(line, 'p1', { ...line, x1: 15, y1: 20 });
ok(near(r.length, 475) && near(r.dLength, -25) && near(r.angle, Math.atan2(4, 3) * 180 / Math.PI), 'start moved in: -25, angle still start to end', r);
r = endReadout(line, 'p2', { ...line, x2: 0, y2: 0 });
ok(r.length === 0 && r.angle === null && near(r.dLength, -500), 'zero length has no angle', r);
ok(endReadout(line, 'p2', { ...line, x2: -400, y2: 300 }).dLength === 0, 'turned only: change is exactly 0');

const open = { type: 'poly', closed: false, pts: [{ x: 0, y: 0 }, { x: 100, y: 0, b: 1 }, { x: 100, y: 50 }, { x: 100, y: 80 }] };
r = endReadout(open, 'v0');
ok(r && near(r.length, 100) && near(r.angle, 0), 'open polyline, straight first side', r);
r = endReadout(open, 'v3');
ok(r && near(r.length, 30) && near(r.angle, 90), 'open polyline, straight last side', r);
ok(endReadout(open, 'v1') === null && endReadout(open, 'v2') === null && endReadout(open, 'm0') === null, 'inner vertices and sides say nothing');
const arcEnd = { type: 'poly', closed: false, pts: [{ x: 0, y: 0 }, { x: 100, y: 0, b: 1 }, { x: 100, y: 50 }] };
ok(endReadout(arcEnd, 'v2') === null && endReadout(arcEnd, 'v0') !== null, 'an arc end says nothing');
ok(endReadout({ ...open, closed: true }, 'v0') === null && endReadout({ ...open, closed: true }, 'v3') === null, 'a closed polyline says nothing');
r = endReadout(open, 'v3', { ...open, pts: [...open.pts.slice(0, 3), { x: 100, y: 105 }] });
ok(near(r.length, 55) && near(r.dLength, 25), 'polyline end moved', r);
ok(endReadout({ type: 'circle', cx: 0, cy: 0, r: 5 }, 'r') === null && endReadout(null, 'p1') === null, 'anything else: null');

console.log(`grip-readout: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
