/* SPDX-License-Identifier: Apache-2.0 */
/**
 * component-made.js — the record a component built by an add-on's component kind carries (MW.593; `def.made`): which add-on and
 * kind made it, the inputs, and how to show them without the add-on. Read from files and the clipboard, so untrusted: cleaned
 * here. Pure (no words; its one import, tool-tray-record.js, is pure too): the kernel imports it (model.js). The shape itself is the definition's own geometry.
 *
 *   { addon, addonName, kind, label, inputs: {key: value}, specs: [{key, label, type, min?, max?, integer?, options?: [{value, label}]}] }
 *   values: a finite number (length in millimetres, angle in degrees), a string (choice), a boolean,
 *           {pts: [[x, y, z] …], closed} (curve, face: millimetres in the component's own axes) or null (nothing picked)
 */
import { cleanTray } from './tool-tray-record.js';
import { cleanFrame } from './picture-frame-record.js';
export const INPUT_TYPES = ['length', 'angle', 'number', 'choice', 'bool', 'curve', 'face'];
export const MAX_INPUTS = 40;
export const MAX_PTS = 2000;
export const KEY_RE = /^[a-z][A-Za-z0-9_]{0,40}$/;
export const KIND_RE = /^[a-z][a-z0-9-]{0,40}$/;
const ADDON_RE = /^[a-z][a-z0-9.-]{1,63}$/;

const text = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n) : '');
const num = (v) => (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 1e9 ? v : null);

/** One input's value for its type, or undefined when it cannot be that. */
export function cleanValue(type, v) {
  if (type === 'length' || type === 'angle' || type === 'number') { const n = num(v); return n === null ? undefined : n; }
  if (type === 'bool') return typeof v === 'boolean' ? v : undefined;
  if (type === 'choice') return typeof v === 'string' && v.length <= 200 ? v : undefined;
  if (type === 'curve' || type === 'face') {
    if (v === null) return null;
    if (!v || !Array.isArray(v.pts) || v.pts.length < (type === 'face' ? 3 : 2) || v.pts.length > MAX_PTS) return undefined;
    if (!v.pts.every((p) => Array.isArray(p) && p.length === 3 && p.every((x) => num(x) !== null))) return undefined;
    return { pts: v.pts.map((p) => [p[0], p[1], p[2]]), closed: type === 'face' || !!v.closed };
  }
  return undefined;
}

/** An input's description (from the add-on, then kept in the file). */
export function cleanSpec(s) {
  if (!s || typeof s !== 'object' || !KEY_RE.test(String(s.key)) || !INPUT_TYPES.includes(s.type)) return null;
  const o = { key: String(s.key), label: text(s.label, 60) || String(s.key), type: s.type };
  if (num(s.min) !== null) o.min = s.min;
  if (num(s.max) !== null) o.max = s.max;
  if (s.integer === true && s.type === 'number') o.integer = true;
  if (s.type === 'choice') {
    const list = (Array.isArray(s.options) ? s.options : []).slice(0, 100).map((x) => (typeof x === 'string' ? { value: x.slice(0, 200), label: text(x, 60) } : x && typeof x.value === 'string' ? { value: x.value.slice(0, 200), label: text(x.label, 60) || text(x.value, 60) } : null)).filter(Boolean);
    if (!list.length) return null;
    o.options = list;
  }
  return o;
}

/** MW.1101: limits of the .scad script record (untrusted: a file or the clipboard). */
export const SCAD_MAX_SRC = 200000, SCAD_MAX_FILES = 20, SCAD_MAX_TOTAL = 1000000, SCAD_MAX_KEYS = 60;
const SCAD_KEY = /^[A-Za-z_$][A-Za-z0-9_$]{0,60}$/;
/** One script value: a finite number, a boolean, a short text or a vector of up to four numbers; undefined when it is none. */
export function cleanScadValue(v) {
  if (typeof v === 'number') return num(v) === null ? undefined : v;
  if (typeof v === 'boolean') return v;
  if (typeof v === 'string') return v.length <= 1000 ? v.replace(/[\u0000-\u001f]/g, ' ') : undefined;
  if (Array.isArray(v) && v.length >= 1 && v.length <= 4 && v.every((x) => num(x) !== null)) return v.slice();
  return undefined;
}
/** { src, files: {name: text}, values: {key: value} } of a component built from a .scad script (caps; null when there is no script). */
export function cleanScad(j) {
  if (!j || typeof j !== 'object' || typeof j.src !== 'string' || !j.src.trim() || j.src.length > SCAD_MAX_SRC) return null;
  const files = {}; let total = j.src.length;
  if (j.files && typeof j.files === 'object' && !Array.isArray(j.files)) {
    for (const k of Object.keys(j.files).slice(0, SCAD_MAX_FILES)) {
      const v = j.files[k]; if (typeof v !== 'string' || v.length > SCAD_MAX_SRC || !k || k.length > 120 || total + v.length > SCAD_MAX_TOTAL) continue;
      total += v.length; files[k.replace(/[\u0000-\u001f]/g, ' ')] = v;
    }
  }
  const values = {};
  if (j.values && typeof j.values === 'object' && !Array.isArray(j.values)) {
    for (const k of Object.keys(j.values).slice(0, SCAD_MAX_KEYS)) { if (!SCAD_KEY.test(k)) continue; const v = cleanScadValue(j.values[k]); if (v !== undefined) values[k] = v; }
  }
  return { src: j.src, files, values };
}

export function cleanMade(j) {
  // 0.16 MW.1532: a Tool tray keeps its settings and tools (kind 'tooltray', addon ''; tool-tray-record.js cleans them)
  if (j && typeof j === 'object' && j.addon === '' && j.kind === 'tooltray') {
    const tray = cleanTray(j.tray);
    return tray ? { addon: '', addonName: '', kind: 'tooltray', label: text(j.label, 60) || 'tooltray', inputs: {}, specs: [], tray } : null;
  }
  // a picture frame keeps its settings, so it can be changed (kind 'pictureframe', addon ''; picture-frame-record.js cleans them)
  if (j && typeof j === 'object' && j.addon === '' && j.kind === 'pictureframe') {
    const frame = cleanFrame(j.frame);
    return frame ? { addon: '', addonName: '', kind: 'pictureframe', label: text(j.label, 60) || 'pictureframe', inputs: {}, specs: [], frame } : null;
  }
  // MW.1101: a component made from a .scad script has no add-on (addon ''), kind 'scad', and the script in `scad`; its fields are read from the script
  if (j && typeof j === 'object' && j.addon === '' && j.kind === 'scad') {
    const scad = cleanScad(j.scad);
    return scad ? { addon: '', addonName: '', kind: 'scad', label: text(j.label, 60) || 'scad', inputs: {}, specs: [], scad } : null;
  }
  if (!j || typeof j !== 'object' || !ADDON_RE.test(String(j.addon)) || !KIND_RE.test(String(j.kind)) || !Array.isArray(j.specs)) return null;
  const specs = j.specs.slice(0, MAX_INPUTS).map(cleanSpec).filter(Boolean);
  const inputs = {};
  for (const s of specs) { const v = cleanValue(s.type, j.inputs?.[s.key]); if (v !== undefined) inputs[s.key] = v; }
  return { addon: j.addon, addonName: text(j.addonName, 60) || j.addon, kind: j.kind, label: text(j.label, 60) || j.kind, inputs, specs };
}

/**
 * The record a Grid bin label plate carries (`def.gridLabel`), so its text can be changed later: the text ('|' starts a second
 * line), what it was made for, and the sizes and letter choices it was made with. Untrusted like the above: cleaned here.
 *   { v: 1, text, kind: 'slot' | 'pocket' | 'wedge', size: {slot: {…} | pocket: {…}, style, height, weight} }
 */
export function cleanGridLabel(j) {
  if (!j || typeof j !== 'object' || j.v !== 1 || !['slot', 'pocket', 'wedge'].includes(j.kind) || !j.size || typeof j.size !== 'object') return null;
  const part = j.kind === 'pocket' ? 'pocket' : 'slot', from = j.size[part];
  if (!from || typeof from !== 'object') return null;
  const box = {};
  for (const k of part === 'pocket' ? ['w', 'h', 't', 'gap', 'over'] : ['w', 'd', 't', 'gap', 'over', 'hidden']) {
    const v = num(from[k]);
    if (v === null || v < 0 || v > 1000) return null;
    box[k] = v;
  }
  if (part === 'slot') box.side = ['front', 'back', 'wedge'].includes(from.side) ? from.side : 'front';
  const height = num(j.size.height), weight = num(j.size.weight);
  if (height === null || weight === null) return null;
  return { v: 1, text: text(j.text, 60), kind: j.kind, size: { [part]: box, style: j.size.style === 'cut' ? 'cut' : 'raised', height, weight } };
}

/**
 * The settings a placed Grid bin or open box keeps (`def.gridBin`, MW.1705), so its window can be opened again on it: the
 * window's own fields, each a number, a yes/no or a short text, and the drawing from above with its divider places.
 * Untrusted like the above: only those shapes are kept (the window checks every value again).
 */
export function cleanGridBin(j) {
  if (!j || typeof j !== 'object' || !['bin', 'open'].includes(j.kind)) return null;
  const out = {};
  for (const [k, v] of Object.entries(j).slice(0, 80)) {
    if (!/^[A-Za-z]{1,20}$/.test(k) || k === 'layout') continue;
    if (typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v))) out[k] = v;
    else if (typeof v === 'string') out[k] = v.slice(0, 600);
  }
  const l = j.layout, int = (v) => Number.isInteger(v) && v >= 1 && v <= 12;
  if (l && typeof l === 'object' && int(l.cols) && int(l.rows) && Array.isArray(l.cells) && l.cells.length === l.rows && l.cells.every((r) => Array.isArray(r) && r.length === l.cols && r.every(Number.isInteger))) {
    const list = (a, n) => (Array.isArray(a) && a.length === n - 1 && a.every((v) => Number.isFinite(v) && v > 0 && v < 1) ? [...a] : null);
    const xs = list(l.xs, l.cols), ys = list(l.ys, l.rows);
    out.layout = { cols: l.cols, rows: l.rows, cells: l.cells.map((r) => [...r]), ...(xs ? { xs } : {}), ...(ys ? { ys } : {}) };
  }
  return out;
}

/** A component made from a .scad script (component-scad-mc.js builds and shows its fields; loaded when one is met). */
export const isScad = (made) => !!made && made.kind === 'scad' && made.addon === '' && !!made.scad;
