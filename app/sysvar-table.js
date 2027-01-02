/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — AutoCAD variable names and error codes, read by code. */
/**
 * sysvar-table.js — THE registry of system variables that read or change something real (s-3285, s-3253). DOM-free.
 *
 * lisp/host-cad.js getvar / setvar ask this table first, so a variable added here works from LISP (getvar, setvar), from the
 * command line by its name (sysvar-cmd.js) and in SETVAR ?. A variable is { get(h), set?(h, v) → true | { error } }, h the CadHost
 * (h.doc, h.engine, h.ui, h.sys). No `set` = read-only. Values: an integer is wrapped with I() (LISP's integer type).
 */
import { I } from './lisp/dxflist.js';
import { currentName } from './dimstyles.js';
import { currentName as textStyleName, setCurrent as setTextStyle } from './textstyles.js';

// a LISP integer is { i } (lisp/dxflist.js I)
const isI = (v) => !!v && typeof v === 'object' && 'i' in v;
const vnum = (v) => (isI(v) ? v.i : v);
const bad = () => ({ error: 'bad value' });

/** A field of the current dimension style; a change counts for the next dimensions. */
function dimVar(key, dflt, { int = false, test = (v) => v >= 0, bool = false } = {}) {
  return {
    get: (h) => { const v = h.doc.current.dim?.[key] ?? dflt; return bool ? I(v ? 1 : 0) : int ? I(v) : v; },
    set: (h, raw) => {
      const v = vnum(raw);
      if (typeof v !== 'number' || !Number.isFinite(v) || (int && !Number.isInteger(v)) || !test(v)) return bad();
      h.doc.current.dim = { ...h.doc.current.dim, [key]: bool ? v !== 0 : v };
      h.doc.touch?.();
      return true;
    },
  };
}

// OSMODE's bits, in AutoCAD's order; 16384 = running object snaps off
const OSBITS = [[1, 'end'], [2, 'mid'], [4, 'cen'], [8, 'node'], [16, 'quad'], [32, 'int'], [64, 'ins'], [128, 'perp'], [256, 'tan'], [512, 'near'], [1024, 'gcen']];
const OSOFF = 16384;

/** An on / off button of the status bar. Without a page (tests, scripts in Node) the value is only kept. */
function toggleVar(name, key) {
  return {
    get: (h) => I(h.ui.getToggle ? (h.ui.getToggle(key) ? 1 : 0) : vnum(h.sys.get(name))),
    set: (h, raw) => {
      const v = vnum(raw);
      if (v !== 0 && v !== 1) return bad();
      h.sys.set(name, I(v));
      h.ui.setToggle?.(key, !!v);
      return true;
    },
  };
}

/** A number the engine keeps between commands (FILLET radius, CHAMFER distances). */
function engineNumber(read, write) {
  return {
    get: (h) => read(h.engine),
    set: (h, raw) => { const v = vnum(raw); if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) return bad(); write(h.engine, v); return true; },
  };
}
const chamfer = (e) => (e.chamfer ??= { method: 'D', d1: 0, d2: 0, len: 0, ang: 0 });

const INS = { inches: 1, feet: 2, miles: 3, millimeters: 4, centimeters: 5, meters: 6, kilometers: 7, mils: 9, yards: 10, microns: 13, decimeters: 14, ussurveyfeet: 21 };

export const SYSVARS = new Map(Object.entries({
  OSMODE: {
    get: (h) => {
      const s = h.ui.getSnapState?.();
      if (!s) return I(vnum(h.sys.get('OSMODE')));
      return I(OSBITS.reduce((n, [bit, kind]) => (s.kinds.includes(kind) ? n + bit : n), 0) + (s.on ? 0 : OSOFF));
    },
    set: (h, raw) => {
      const v = vnum(raw);
      if (!Number.isInteger(v) || v < 0 || v > 32767) return bad();
      h.sys.set('OSMODE', I(v));
      h.ui.setSnapState?.(OSBITS.filter(([bit]) => v & bit).map(([, kind]) => kind), !(v & OSOFF));
      return true;
    },
  },
  ORTHOMODE: toggleVar('ORTHOMODE', 'ortho'),
  SNAPMODE: toggleVar('SNAPMODE', 'gsnap'),
  GRIDMODE: toggleVar('GRIDMODE', 'grid'),
  FILLETRAD: engineNumber((e) => e.filletR ?? 0, (e, v) => { e.filletR = v; }),
  CHAMFERA: engineNumber((e) => chamfer(e).d1, (e, v) => { chamfer(e).d1 = v; }),
  CHAMFERB: engineNumber((e) => chamfer(e).d2, (e, v) => { chamfer(e).d2 = v; }),
  INSUNITS: {
    get: (h) => I(INS[h.doc.meta?.units] ?? 0),
    set: (h, raw) => {
      const v = vnum(raw);
      const units = v === 0 ? '' : Object.keys(INS).find((k) => INS[k] === v);
      if (units === undefined) return bad();
      h.doc.change('SETVAR', () => h.doc.setMeta({ units }));
      return true;
    },
  },
  DIMEXO: dimVar('exo', 0.625),
  DIMEXE: dimVar('exe', 1.25),
  DIMGAP: dimVar('gap', 0.625),
  DIMDLI: dimVar('dli', 3.75),
  DIMZIN: dimVar('zin', 8, { int: true, test: (v) => v >= 0 && v <= 15 }),
  DIMTAD: dimVar('tad', 1, { int: true, test: (v) => v >= 0 && v <= 4 }),
  DIMRND: dimVar('rnd', 0),
  DIMLFAC: dimVar('lfac', 1, { test: (v) => v !== 0 }),
  DIMFXL: dimVar('fxl', 1),
  DIMFXLON: dimVar('fxlon', false, { bool: true, int: true, test: (v) => v === 0 || v === 1 }),
  DIMCEN: dimVar('cen', 2.5, { test: () => true }),   // s-3259: center mark size; below 0 = with center lines, 0 = no mark
  AREA: { get: (h) => h.engine.areaResult?.area ?? 0 },   // s-3259: what AREA measured last
  PERIMETER: { get: (h) => h.engine.areaResult?.perimeter ?? 0 },
  INSBASE: {   // BASE (oops-cmd.js)
    get: (h) => { const b = h.doc.meta.insbase; return [b?.x || 0, b?.y || 0, 0]; },
    set: (h, v) => {
      if (!Array.isArray(v) || v.length < 2 || !v.every((x) => Number.isFinite(x))) return bad();
      h.doc.change('SETVAR', () => h.doc.setMeta({ insbase: { x: v[0], y: v[1] } }));
      return true;
    },
  },
  DIMAUNIT: dimVar('aunit', 0, { int: true, test: (v) => v >= 0 && v <= 3 }),
  DIMADEC: dimVar('adec', 0, { int: true, test: (v) => v >= 0 && v <= 8 }),
  DIMAZIN: dimVar('azin', 0, { int: true, test: (v) => v >= 0 && v <= 3 }),
  DIMCLRT: dimVar('clrt', 0, { int: true, test: (v) => v >= 0 && v <= 256 }),
  DIMTIH: dimVar('tih', false, { bool: true, int: true, test: (v) => v === 0 || v === 1 }),
  DIMTDEC: dimVar('tdec', 2, { int: true, test: (v) => v >= 0 && v <= 8 }),
  DIMTP: dimVar('tp', 0),
  DIMTM: dimVar('tm', 0),
  DIMTFAC: dimVar('tfac', 1, { test: (v) => v > 0 }),
  CELTSCALE: {   // the linetype scale new objects get, on top of the drawing's (LTSCALE)
    get: (h) => h.doc.current.lts ?? 1,
    set: (h, raw) => { const v = vnum(raw); if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) return bad(); h.doc.current.lts = v === 1 ? null : v; h.doc.touch?.(); return true; },
  },
  DIMSTYLE: { get: (h) => currentName(h.doc) },
  TEXTSTYLE: { get: (h) => textStyleName(h.doc), set: (h, raw) => { const v = vnum(raw); return typeof v === 'string' && setTextStyle(h.doc, v.trim()).ok ? true : bad(); } },
}));

/** Variables lisp/host-cad.js works out from the drawing or the window itself (its getvar cases). */
export const COMPUTED_VARS = ('CLAYER CECOLOR CELTYPE CELWEIGHT TEXTSIZE LUNITS LUPREC LIMMIN LIMMAX LIMCHECK AUNITS AUPREC LTSCALE TRIMEXTENDMODE DIMSCALE DIMTXT DIMASZ DIMDEC '
  + 'CTAB UCSORG UCSXDIR UCSYDIR WORLDUCS UCSNAME VIEWTWIST TILEMODE CVPORT DWGNAME DWGPREFIX CMDACTIVE OSOPTIONS DYNPIFORMAT DYNPICOORDS CMDNAMES ERRNO UNDOCTL '
  + 'ACADVER PRODUCT PLATFORM LASTPOINT EXTMIN EXTMAX VIEWCTR VIEWSIZE SCREENSIZE DATE CDATE MILLISECS').split(' ');

export { isI };
