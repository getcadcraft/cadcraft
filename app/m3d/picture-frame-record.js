/* SPDX-License-Identifier: Apache-2.0 */
/**
 * picture-frame-record.js — the settings a made picture frame keeps (`def.made`, kind 'pictureframe'), so Edit frame can open
 * the window again. Read from files and the clipboard, so untrusted: cleaned here. Pure, no imports (the kernel reads it through
 * component-made.js).
 *   { v: 1, settings: {...}, paper: 'custom' | 'A4' | 'A4:lying' …, set: 'f…', piece: 0…3, sig: {f, v, c} }
 *   Lengths are millimetres. `set` and `piece` tie together the four pieces of a split frame.
 */
const NUMS = ['picW', 'picH', 'cornerR', 'mouldW', 'mouldH', 'glassT', 'matT', 'backT', 'lip', 'clear', 'play', 'maxOverhang', 'tabs', 'middleW', 'knuckles', 'hingePlay', 'hingeL'];
const WORDS = ['outline', 'profile', 'edge', 'hangers', 'layout'];
const BOOLS = ['split', 'buttons'];
const fin = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1e5;

export function cleanFrame(j) {
  if (!j || typeof j !== 'object' || j.v !== 1 || !j.settings || typeof j.settings !== 'object') return null;
  const S = j.settings, settings = {};
  for (const k of NUMS) if (fin(S[k])) settings[k] = S[k];
  for (const k of WORDS) if (typeof S[k] === 'string' && /^[a-z0-9]{1,12}$/.test(S[k])) settings[k] = S[k];
  for (const k of BOOLS) if (typeof S[k] === 'boolean') settings[k] = S[k];
  if (!(settings.picW > 0 && settings.picH > 0)) return null;
  const out = { v: 1, settings };
  if (typeof j.paper === 'string' && /^[A-Za-z0-9]{1,8}(:lying)?$/.test(j.paper)) out.paper = j.paper;
  if (typeof j.set === 'string' && /^f[a-z0-9]{1,20}$/.test(j.set)) out.set = j.set;
  if (Number.isInteger(j.piece) && j.piece >= 0 && j.piece < 4) out.piece = j.piece;
  const g = j.sig;
  if (g && [g.f, g.v, g.c].every((x) => Number.isFinite(x))) out.sig = { f: g.f, v: g.v, c: g.c };
  return out;
}
