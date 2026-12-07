/* SPDX-License-Identifier: Apache-2.0 */
/**
 * dxfver.js — what differs between the DXF versions CadCraft saves: 2000, 2004, 2007, 2010, 2013, 2018 (0.12 ORS3.4). DOM-free.
 * Written from the public DXF reference (header variables with the release that added them, the code page rule).
 *
 *   DXF_VERSIONS                       [{ key: '2018', ac: 'AC1032', num: 1032, utf8: true, … }], newest first
 *   dxfVersion(v)                      '2018' | 'AC1032' | 'R2018' | 'dxf2018' → the row, else null
 *   dxfFormatKey(version, binary)      the Save as format id: 'dxf2000' (the first one, as before) | 'dxf2004' … ; binary → 'dxf2004b' …
 *   parseDxfFormat(id)                 'dxf2013b' → { version: '2013', binary: true } | null
 *   versionHeader(w, V)                writes the header variables a version has (and 2000 lacks) with their documented defaults
 *   headerMinVersion(name)             the first AC10nn a header variable exists in ('$SORTENTS' → 1018), or 0 (always there)
 *
 * What really differs (the DXF reference, "HEADER section group codes", "Group codes in numerical order"):
 *   2000 (AC1015)  one code page for the text of the file: $DWGCODEPAGE, anything outside it as \U+XXXX.
 *   2004 (AC1018)  true colour (420) and transparency (440) in objects; gradient hatches (450-470); $LASTSAVEDBY, $SORTENTS, $HIDETEXT,
 *                  $XCLIPFRAME, $HALOGAP, $OBSCOLOR, $OBSLTYPE, $INTERSECTION*, $DIMASSOC, $PROJECTNAME, $INDEXCTL.
 *   2007 (AC1021)  UTF-8 text (no \U+ escapes: the bytes are UTF-8 whatever $DWGCODEPAGE says); block records carry 280/281;
 *                  the 3D / camera / loft / lighting variables; DIMSTYLE gains DIMTFILL and DIMFXL families.
 *   2010 (AC1024)  $DIMTXTDIRECTION.
 *   2013 (AC1027)  $REQUIREDVERSIONS.
 *   2018 (AC1032)  no new variables in the header; the file is the same as 2013 in everything this program writes.
 */

export const DXF_VERSIONS = Object.freeze([
  { key: '2018', ac: 'AC1032', num: 1032, utf8: true, gradient: true, blockFlags: true },
  { key: '2013', ac: 'AC1027', num: 1027, utf8: true, gradient: true, blockFlags: true },
  { key: '2010', ac: 'AC1024', num: 1024, utf8: true, gradient: true, blockFlags: true },
  { key: '2007', ac: 'AC1021', num: 1021, utf8: true, gradient: true, blockFlags: true },
  { key: '2004', ac: 'AC1018', num: 1018, utf8: false, gradient: true, blockFlags: false },
  { key: '2000', ac: 'AC1015', num: 1015, utf8: false, gradient: false, blockFlags: false },
]);

export function dxfVersion(v) {
  const s = String(v ?? '').toUpperCase().replace(/^DXF/, '').replace(/^R/, '').replace(/B$/, '');
  return DXF_VERSIONS.find((x) => x.key === s || x.ac === s) || null;
}

/** The Save as id: the 2000 text one keeps its old id 'dxf2000' (and 'dxf2000b' binary); the others are 'dxf2004', 'dxf2004b' … */
export const dxfFormatKey = (version, binary = false) => 'dxf' + (dxfVersion(version)?.key || '2000') + (binary ? 'b' : '');
export function parseDxfFormat(id) {
  const m = /^dxf(2000|2004|2007|2010|2013|2018)(b?)$/.exec(String(id || ''));
  return m ? { version: m[1], binary: m[2] === 'b' } : null;
}

// [name, [[code, value]…]] — the value a program gives it when nothing was set; all of them exist in every version from `min` on.
// Values that name an object by handle ($CMATERIAL, $INTERFEREOBJVS …) and the ones that say where on Earth ($LATITUDE …) are left out.
const VARS = [
  [1015, '$ACADMAINTVER', [[70, 4]]], [1015, '$CELTSCALE', [[40, '1.0']]], [1015, '$DISPSILH', [[70, 0]]], [1015, '$TREEDEPTH', [[70, 3020]]],
  [1015, '$PROXYGRAPHICS', [[70, 1]]], [1015, '$CELWEIGHT', [[370, -1]]], [1015, '$ENDCAPS', [[280, 0]]], [1015, '$JOINSTYLE', [[280, 0]]],
  [1015, '$LWDISPLAY', [[290, 0]]], [1015, '$HYPERLINKBASE', [[1, '']]], [1015, '$STYLESHEET', [[1, '']]], [1015, '$XEDIT', [[290, 1]]],
  [1015, '$CEPSNTYPE', [[380, 0]]], [1015, '$PSTYLEMODE', [[290, 1]]], [1015, '$FINGERPRINTGUID', [[2, '{00000000-0000-0000-0000-000000000000}']]],
  [1015, '$VERSIONGUID', [[2, '{00000000-0000-0000-0000-000000000000}']]], [1015, '$EXTNAMES', [[290, 1]]], [1015, '$PSVPSCALE', [[40, '0.0']]],
  [1015, '$OLESTARTUP', [[290, 0]]],
  [1018, '$LASTSAVEDBY', [[1, 'CadCraft']]], [1018, '$SORTENTS', [[280, 127]]], [1018, '$INDEXCTL', [[280, 0]]], [1018, '$HIDETEXT', [[280, 1]]],
  [1018, '$XCLIPFRAME', [[290, 1]], [[280, 1]]],   // a true/false group (290) until 2007, a 0-2 group (280) from 2010: the binary form stores them differently, and the ODA File Converter refuses a file with the wrong one
  [1018, '$HALOGAP', [[280, 0]]], [1018, '$OBSCOLOR', [[70, 257]]], [1018, '$OBSLTYPE', [[280, 0]]],
  [1018, '$INTERSECTIONDISPLAY', [[280, 0]]], [1018, '$INTERSECTIONCOLOR', [[70, 257]]], [1018, '$DIMASSOC', [[280, 2]]], [1018, '$PROJECTNAME', [[1, '']]],
  [1021, '$CAMERADISPLAY', [[290, 0]]], [1021, '$LENSLENGTH', [[40, '50.0']]], [1021, '$CAMERAHEIGHT', [[40, '0.0']]], [1021, '$STEPSPERSEC', [[40, '24.0']]],
  [1021, '$STEPSIZE', [[40, '100.0']]], [1021, '$3DDWFPREC', [[40, '2.0']]], [1021, '$PSOLWIDTH', [[40, '0.005']]], [1021, '$PSOLHEIGHT', [[40, '0.08']]],
  [1021, '$LOFTANG1', [[40, '1.570796326795']]], [1021, '$LOFTANG2', [[40, '1.570796326795']]], [1021, '$LOFTMAG1', [[40, '0.0']]], [1021, '$LOFTMAG2', [[40, '0.0']]],
  [1021, '$LOFTPARAM', [[70, 7]]], [1021, '$LOFTNORMALS', [[280, 1]]], [1021, '$LIGHTGLYPHDISPLAY', [[280, 1]]], [1021, '$TILEMODELIGHTSYNCH', [[280, 1]]],
  [1021, '$SOLIDHIST', [[280, 0]]], [1021, '$SHOWHIST', [[280, 1]]], [1021, '$DWFFRAME', [[280, 2]]], [1021, '$DGNFRAME', [[280, 2]]], [1021, '$REALWORLDSCALE', [[290, 1]]],
  [1021, '$INTERFERECOLOR', [[62, 256]]], [1021, '$CSHADOW', [[280, 0]]], [1021, '$SHADOWPLANELOCATION', [[40, '0.0']]],
  [1024, '$DIMTXTDIRECTION', [[70, 0]]],
  [1027, '$REQUIREDVERSIONS', [[160, 0]]],
];
const MIN = new Map(VARS.map(([min, name]) => [name, min]));
// variables that exist from 2007 on and are not in VARS (they name objects or places): a file saved in an older version must not carry them over
for (const n of ['$CMATERIAL', '$INTERFEREOBJVS', '$INTERFEREVPVS', '$LATITUDE', '$LONGITUDE', '$NORTHDIRECTION', '$TIMEZONE', '$DIMFXL', '$DIMFXLON', '$DIMJOGANG', '$DIMTFILL', '$DIMTFILLCLR', '$DIMARCSYM', '$DIMLTYPE', '$DIMLTEX1', '$DIMLTEX2']) MIN.set(n, 1021);

/** The first AC10nn a header variable exists in (1018 for $SORTENTS), or 0 for a variable every version has. */
const R12_ONLY = new Set(['$DRAGMODE', '$OSMODE', '$COORDS', '$ATTDIA', '$ATTREQ', '$HANDLING']);   // in R12 files only
export const headerMinVersion = (name) => { const n = String(name).toUpperCase(); return R12_ONLY.has(n) ? 99999 : MIN.get(n) || 0; };

/** Writes the header variables a version has beyond what dxf2000.js writes itself; those from 2000 only for the newer versions (2000 stays as it was). */
export function versionHeader(w, V, skip = new Set()) {
  if (!V || V.num <= 1015) return;
  for (const [min, name, groups, from2010] of VARS) {
    if (min > V.num || skip.has(name)) continue;
    w(9, name);
    for (const [c, v] of (from2010 && V.num >= 1024 ? from2010 : groups)) w(name === '$ACADMAINTVER' && V.num >= 1032 ? 90 : c, v);   // a 32-bit group from 2018 on: with 70 AutoCAD stops at the header ("Error in drawing header")
  }
}
