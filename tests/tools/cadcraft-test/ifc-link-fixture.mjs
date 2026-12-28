/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ifc-link-fixture.mjs — a small IFC 4 building written here for the IFC link tests (MW.1364): two levels, 12 walls on the first
 * (11 along x, one along y), 4 doors, 6 windows, a slab, a stair, a round column; 2 walls on the second.
 *   ifcFixture({ unit: 'mm' | 'm', shift (mm, wall 1 thickness change for the reload test), origin [x, y] mm }) → text
 * Wall n (0-based, n < 11) runs from x = 0 to 5000 at y = n * 2000, 200 thick (faces y - 100 and y + 100), 3000 high.
 * Doors 900 × 2100 in walls 0-3 at x = 1000; windows 1200 wide, sill 900, head 2100 in walls 4-8 at x = 2000; one high window
 * (sill 1500, head 2800) in wall 9.
 */
export function ifcFixture({ unit = 'mm', thick = 200, origin = [0, 0] } = {}) {
  const k = unit === 'm' ? 0.001 : 1;
  const lines = [];
  let n = 0;
  const add = (s) => { lines.push('#' + (++n) + '=' + s + ';'); return '#' + n; };
  const r = (v) => { const s = String(+(v).toFixed(8)); return s.includes('.') ? s : s + '.'; };
  const L = (v) => r(v * k);
  let g = 0;
  const guid = () => "'" + String(++g).padStart(22, '0') + "'";
  const pt = (...p) => add('IFCCARTESIANPOINT((' + p.map(L).join(',') + '))');
  const dir = (...p) => add('IFCDIRECTION((' + p.map(r).join(',') + '))');
  const axis3 = (p, z, x) => add('IFCAXIS2PLACEMENT3D(' + p + ',' + (z || '$') + ',' + (x || '$') + ')');
  const place = (rel, x, y, z, dx = 1, dy = 0) => add('IFCLOCALPLACEMENT(' + (rel || '$') + ',' + axis3(pt(x, y, z), dir(0, 0, 1), dir(dx, dy, 0)) + ')');
  const unitRef = add('IFCSIUNIT(*,.LENGTHUNIT.,' + (unit === 'mm' ? '.MILLI.' : '$') + ',.METRE.)');
  const units = add('IFCUNITASSIGNMENT((' + unitRef + '))');
  const origin3 = axis3(pt(0, 0, 0));
  const ctx = add("IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05," + origin3 + ',$)');
  const project = add('IFCPROJECT(' + guid() + ",$,'P',$,$,$,$,(" + ctx + '),' + units + ')');
  const bPlace = place(null, origin[0], origin[1], 0);
  const building = add('IFCBUILDING(' + guid() + ",$,'B',$,$," + bPlace + ',$,$,.ELEMENT.,$,$,$)');
  add('IFCRELAGGREGATES(' + guid() + ',$,$,$,' + project + ',(' + building + '))');
  const storeys = [['Level 1', 0], ['Level 2', 3000]].map(([name, z]) => {
    const p = place(bPlace, 0, 0, z);
    return { id: add('IFCBUILDINGSTOREY(' + guid() + ",$,'" + name + "',$,$," + p + ',$,$,.ELEMENT.,' + L(z) + ')'), p, z, parts: [] };
  });
  add('IFCRELAGGREGATES(' + guid() + ',$,$,$,' + building + ',(' + storeys.map((s) => s.id).join(',') + '))');
  const shape = (item) => add('IFCPRODUCTDEFINITIONSHAPE($,$,(' + add('IFCSHAPEREPRESENTATION(' + ctx + ",'Body','SweptSolid',(" + item + '))') + '))');
  const solid = (profile, h) => add('IFCEXTRUDEDAREASOLID(' + profile + ',' + origin3 + ',' + dir(0, 0, 1) + ',' + L(h) + ')');
  const rect = (cx, cy, w, d) => add('IFCRECTANGLEPROFILEDEF(.AREA.,$,' + add('IFCAXIS2PLACEMENT2D(' + pt(cx, cy) + ',$)') + ',' + L(w) + ',' + L(d) + ')');
  const box = (cx, cy, w, d, h) => shape(solid(rect(cx, cy, w, d), h));

  const L1 = storeys[0], L2 = storeys[1];
  const element = (lv, type, name, placement, rep, extra = '') => { const id = add(type + '(' + guid() + ",$,'" + name + "',$,$," + placement + ',' + rep + ',$' + extra + ')'); lv.parts.push(id); return id; };
  const walls = [];
  const wall = (lv, name, x, y, len, t, dx = 1, dy = 0) => { const p = place(lv.p, x, y, 0, dx, dy); const id = element(lv, 'IFCWALL', name, p, box(len / 2, 0, len, t, 3000), ',$'); walls.push({ id, p }); return walls.at(-1); };
  for (let i = 0; i < 11; i++) wall(L1, 'W' + i, 0, i * 2000, 5000, i === 0 ? thick : 200);
  wall(L1, 'W11', 8000, 0, 5000, 200, 0, 1);
  wall(L2, 'U0', 0, 0, 3000, 200); wall(L2, 'U1', 0, 2000, 3000, 200);
  const opening = (w, x, width, sill, height) => {
    const p = place(w.p, x, 0, sill);
    const op = add('IFCOPENINGELEMENT(' + guid() + ",$,'O',$,$," + p + ',' + box(width / 2, 0, width, 600, height) + ',$,$)');
    add('IFCRELVOIDSELEMENT(' + guid() + ',$,$,$,' + w.id + ',' + op + ')');
    return p;
  };
  for (let i = 0; i < 4; i++) {
    const p = opening(walls[i], 1000, 900, 0, 2100);
    // IfcDoor: …, Tag, OverallHeight, OverallWidth, PredefinedType, OperationType, UserDefinedOperationType
    element(L1, 'IFCDOOR', 'D' + i, p, box(450, 0, 900, 50, 2100), ',' + L(2100) + ',' + L(900) + ',.DOOR.,' + (i < 2 ? '.SINGLE_SWING_LEFT.' : i === 2 ? '.SINGLE_SWING_RIGHT.' : '.NOTDEFINED.') + ',$');
  }
  for (let i = 4; i < 10; i++) {
    const high = i === 9, sill = high ? 1500 : 900, h = high ? 1300 : 1200;
    const p = opening(walls[i], 2000, 1200, sill, h);
    element(L1, 'IFCWINDOW', 'N' + i, p, box(600, 0, 1200, 60, h), ',' + L(h) + ',' + L(1200) + ',$,$,$');
  }
  element(L1, 'IFCSLAB', 'S', place(L1.p, 0, 0, -200), shape(solid(rect(4000, 10000, 8500, 20500), 200)), ',.FLOOR.');
  element(L1, 'IFCSTAIR', 'ST', place(L1.p, 9000, 1000, 0), box(500, 1500, 1000, 3000, 900), ',$');
  element(L1, 'IFCCOLUMN', 'C', place(L1.p, 10000, 8000, 0), shape(solid(add('IFCCIRCLEPROFILEDEF(.AREA.,$,$,' + L(250) + ')'), 3000)), ',$');
  for (const s of storeys) add('IFCRELCONTAINEDINSPATIALSTRUCTURE(' + guid() + ',$,$,$,(' + s.parts.join(',') + '),' + s.id + ')');
  return "ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION((''),'2;1');\nFILE_NAME('t.ifc','',(''),(''),'','','');\nFILE_SCHEMA(('IFC4'));\nENDSEC;\nDATA;\n" + lines.join('\n') + '\nENDSEC;\nEND-ISO-10303-21;\n';
}
