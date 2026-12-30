// SPDX-License-Identifier: Apache-2.0
/** lbrn-sample.mjs — MW.1341 test files, written from the file layout (no file made by the program itself was at hand). One job in both forms. */
export const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAQAAAACCAIAAADwyuo0AAAAFElEQVR4nGNgYGD4//8/lESwGBgAm34L9Us8O64AAAAASUVORK5CYII=';

const cut = (type, o) => `  <CutSetting type="${type}">\n${Object.entries(o).map(([k, v]) => `    <${k} Value="${v}"/>\n`).join('')}  </CutSetting>\n`;
const c30 = Math.cos(Math.PI / 6), s30 = 0.5;
// the path: (0,0) → Bezier → (10,0) → Bezier → (20,0) → line → (20,-8)
export const VERTS = [
  { x: 0, y: 0, c0: [2, 5] }, { x: 10, y: 0, c1: [7, 5], c0: [13, -5] }, { x: 20, y: 0, c1: [17, -5] }, { x: 20, y: -8 },
];
export const PRIMS = [['B', 0, 1], ['B', 1, 2], ['L', 2, 3]];

export function sample(two) {
  const v1 = VERTS.map((v) => `<V vx="${v.x}" vy="${v.y}"${v.c0 ? ` c0x="${v.c0[0]}" c0y="${v.c0[1]}"` : ''}${v.c1 ? ` c1x="${v.c1[0]}" c1y="${v.c1[1]}"` : ''}/>`).join('') + PRIMS.map(([t, a, b]) => `<P T="${t}" p0="${a}" p1="${b}"/>`).join('');
  const v2 = '<VertList>' + VERTS.map((v) => `V${v.x} ${v.y}${v.c0 ? `c0x${v.c0[0]}c0y${v.c0[1]}` : 'c0x1'}${v.c1 ? `c1x${v.c1[0]}c1y${v.c1[1]}` : 'c1x1'}`).join('') + '</VertList><PrimList>' + PRIMS.map(([t, a, b]) => `${t}${a} ${b}`).join('') + '</PrimList>';
  const square = two ? '<VertList>V-2 -2c0x1c1x1V2 -2c0x1c1x1V2 2c0x1c1x1V-2 2c0x1c1x1</VertList><PrimList>LineClosed</PrimList>'
    : '<V vx="-2" vy="-2"/><V vx="2" vy="-2"/><V vx="2" vy="2"/><V vx="-2" vy="2"/><P T="L" p0="0" p1="1"/><P T="L" p0="1" p1="2"/><P T="L" p0="2" p1="3"/><P T="L" p0="3" p1="0"/>';
  const child1 = `<Shape Type="Path" CutIndex="0"${two ? ' VertID="5" PrimID="6"' : ''}><XForm>1 0 0 1 0 0</XForm>${square}</Shape>`;
  const child2 = `<Shape Type="Path" CutIndex="0"${two ? ' VertID="5" PrimID="6"' : ''}><XForm>1 0 0 1 10 0</XForm>${two ? '' : square}</Shape>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<LightBurnProject AppVersion="1.0.00" FormatVersion="${two ? 1 : 0}" MaterialHeight="0" MirrorX="False" MirrorY="False">
${cut('Cut', { index: 0, name: 'C00', priority: 0, maxPower: 80, minPower: 80, speed: 10, runBlower: 1 })}${cut('Scan', { index: 1, name: 'C01', priority: 1, maxPower: 30, speed: 150, numPasses: 2, interval: 0.1 })}${cut('Cut', { index: 2, name: 'C02', priority: 2, maxPower: 50, speed: 20, doOutput: 0 })}  <Shape Type="Rect" CutIndex="0" W="40" H="20" Cr="4"><XForm>1 0 0 1 30 20</XForm></Shape>
  <Shape Type="Ellipse" CutIndex="1" Rx="12" Ry="6"><XForm>${c30} ${s30} ${-s30} ${c30} 80 20</XForm></Shape>
  <Shape Type="Path" CutIndex="0"><XForm>1 0 0 1 0 50</XForm>${two ? v2 : v1}</Shape>
  <Shape Type="Group" CutIndex="0"><XForm>2 0 0 2 50 60</XForm><Children>${child1}${child2}</Children></Shape>
  <Shape Type="Text" CutIndex="1" Str="Hello &amp; welcome" Font="Arial,-1,100,5,50,0,0,0,0,0" H="8" Ah="1" Av="1" LS="0"><XForm>1 0 0 1 30 80</XForm></Shape>
  <Shape Type="Bitmap" CutIndex="2" W="12" H="6" Data="${PNG}"><XForm>1 0 0 1 90 60</XForm></Shape>
</LightBurnProject>
`;
}
