/* SPDX-License-Identifier: Apache-2.0 */
/**
 * drawvars.js — the settings behind three AutoCAD variable names, typed or set from LISP (lisp/host-cad.js):
 *   OSOPTIONS    bit code: 1 = object snaps ignore hatches, 4 = they ignore the ends of dimension extension lines (default 4)
 *   DYNPIFORMAT  dynamic input after the first point: 0 = length and angle, 1 = X and Y
 *   DYNPICOORDS  typed and shown x,y after the first point: 0 = from the last point, 1 = from the origin
 *                (the same choice as Settings, "Typed coordinates after the first point")
 * s-3261, s-3269.
 */
export const DRAWVAR_MAX = { OSOPTIONS: 7, DYNPIFORMAT: 1, DYNPICOORDS: 1 };

/** The variable's number as the app's settings have it (host: engine.host). */
export function getDrawVar(host, name) {
  const st = host?.settings || {};
  if (name === 'OSOPTIONS') return st.osOptions ?? 4;
  if (name === 'DYNPIFORMAT') return st.dynFormat === 'xy' ? 1 : 0;
  return st.typedCoords === 'absolute' ? 1 : 0;
}

/** Set it → true, or false (no settings in this host, or a number outside its range). */
export function setDrawVar(host, name, v) {
  const st = host?.settings;
  if (!st || !Number.isInteger(v) || v < 0 || v > DRAWVAR_MAX[name]) return false;
  const radio = (key, field, value) => { if (host.setRadioSetting) host.setRadioSetting(key, value); else { st[field] = value; host.saveSettings?.(); } };
  if (name === 'OSOPTIONS') { st.osOptions = v; host.saveSettings?.(); }
  else if (name === 'DYNPIFORMAT') radio('ccDynFormat', 'dynFormat', v ? 'xy' : 'polar');
  else if (v === 1) radio('ccTypedCoords', 'typedCoords', 'absolute');
  else if (st.typedCoords === 'absolute') radio('ccTypedCoords', 'typedCoords', 'relative');   // "follow dynamic input" already counts from the last point there
  return true;
}
