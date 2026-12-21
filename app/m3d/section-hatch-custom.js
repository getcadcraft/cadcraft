/* SPDX-License-Identifier: Apache-2.0 */
/**
 * section-hatch-custom.js (0.16 MW.1103): hatch patterns made by an add-on. DOM-free, 64-bit.
 *
 * A pattern is 1 to 6 families of parallel lines: { angle (degrees, -180..180), spacing (mm at scale 1, 0.5..500),
 * offset (mm along the normal of the line, default 0), dash: [on, off] in mm | null }. Its kind name in the hatch table is
 * `addon:<add-on id>/<pattern id>`; the file keeps the cleaned lines of each pattern in use (sectionHatch.patterns), so a file
 * opened without the add-on shows the same cut. The line of a family through the origin runs along (cos a, sin a) in the cut
 * plane axes of planeAxes(); dashes count along the line from the line's foot point at the origin, so nothing moves with the view.
 */
export const MAX_FAMILIES = 6, SPACING_MIN = 0.5, SPACING_MAX = 500, KIND_PREFIX = 'addon:';
export const CUSTOM_RE = /^addon:[a-z][a-z0-9.-]{1,63}\/[a-z][a-z0-9-]{0,40}$/;
const PATTERN_ID_RE = /^[a-z][a-z0-9-]{0,40}$/;
const ADDON_ID_RE = /^[a-z][a-z0-9.-]{1,63}$/;
export const HALF_WIDTH = 0.09, HALF_WIDTH_M = 0.0045;   // of a spacing, and at most this many metres at scale 1

export const isCustomKind = (k) => typeof k === 'string' && CUSTOM_RE.test(k);
export const kindName = (addonId, patternId) => KIND_PREFIX + addonId + '/' + patternId;
export const splitKind = (k) => { const i = k.indexOf('/'); return { addon: k.slice(KIND_PREFIX.length, i), id: k.slice(i + 1) }; };

// i18n-ignore: developer errors for add-on authors
const bad = (why) => { throw new Error('hatches.add: ' + why); };
const round = (v, n) => Math.round(v * n) / n;

/** One family from the add-on or from a file (untrusted) → clean, or throws naming the field. */
export function cleanFamily(f, i) {
  const at = 'lines[' + i + '].';
  if (!f || typeof f !== 'object') bad('lines[' + i + ']');
  if (typeof f.angle !== 'number' || !Number.isFinite(f.angle) || f.angle < -180 || f.angle > 180) bad(at + 'angle (degrees, -180 to 180)');
  if (typeof f.spacing !== 'number' || !Number.isFinite(f.spacing) || f.spacing < SPACING_MIN || f.spacing > SPACING_MAX) bad(at + 'spacing (mm, ' + SPACING_MIN + ' to ' + SPACING_MAX + ')');   // i18n-ignore: developer error for add-on authors
  const off = f.offset === undefined ? 0 : f.offset;
  if (typeof off !== 'number' || !Number.isFinite(off) || Math.abs(off) > 1e4) bad(at + 'offset (mm, within 10000)');   // i18n-ignore: developer error for add-on authors
  let dash = null;
  if (f.dash !== undefined && f.dash !== null) {
    const d = f.dash;
    if (!Array.isArray(d) || d.length !== 2 || !d.every((x) => typeof x === 'number' && Number.isFinite(x) && x > 0 && x <= 5000)) bad(at + 'dash ([on, off] in mm, each above 0 and at most 5000)');   // i18n-ignore: developer error for add-on authors
    dash = [round(d[0], 1000), round(d[1], 1000)];
  }
  return { angle: round(f.angle, 1000), spacing: round(f.spacing, 1000), offset: round(off, 1000), dash };
}

/** The lines of a pattern (untrusted) → a clean array of 1..6 families, or throws. */
export function cleanLines(lines) {
  if (!Array.isArray(lines) || lines.length < 1 || lines.length > MAX_FAMILIES) bad('lines (1 to ' + MAX_FAMILIES + ' families)');   // i18n-ignore: developer error for add-on authors
  return lines.map(cleanFamily);
}

/** What the add-on gave → { id, name, lines }; throws a developer error that names the field. */
export function cleanPattern(def) {
  if (!def || typeof def !== 'object') bad('a pattern');
  if (typeof def.id !== 'string' || !PATTERN_ID_RE.test(def.id)) bad('id (lower case letters, digits, hyphens; no | or #)');   // i18n-ignore: developer error for add-on authors
  if (typeof def.name !== 'string' || !def.name.trim()) bad('name');
  return { id: def.id, name: def.name.trim().slice(0, 60), lines: cleanLines(def.lines) };
}

/** Lines from a file (untrusted) → clean or null. */
export function linesFromFile(lines) { try { return cleanLines(lines); } catch { return null; } }

// ---- the live table: what the add-ons that are running offer (kind name → { addon, addonName, id, name, lines })
const registry = new Map();
const listeners = new Set();
export function registerPattern(addonId, addonName, def) {
  if (!ADDON_ID_RE.test(String(addonId))) bad('add-on id');
  const p = cleanPattern(def), kind = kindName(addonId, p.id);
  registry.set(kind, { kind, addon: addonId, addonName: String(addonName || addonId), id: p.id, name: p.name, lines: p.lines });
  for (const f of listeners) f();
  return () => { if (registry.delete(kind)) for (const f of listeners) f(); };
}
export const dropAddonPatterns = (addonId) => { let n = 0; for (const [k, v] of [...registry]) if (v.addon === addonId) { registry.delete(k); n++; } if (n) for (const f of listeners) f(); };
export const listPatterns = (addonId = null) => [...registry.values()].filter((p) => !addonId || p.addon === addonId).map((p) => ({ kind: p.kind, addon: p.addon, addonName: p.addonName, id: p.id, name: p.name, lines: p.lines.map((l) => ({ ...l, dash: l.dash ? [...l.dash] : null })) }));
export const patternOf = (kind) => registry.get(kind) || null;
export const onPatternsChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

// ---- the rule (one rule for the shader, inkAt and hatchSegments); metres in, scale = the hatch's scale
/** Unit direction and normal of a family, spacing, offset, dash in metres at `scale`. */
export function familyGeom(f, scale = 1) {
  const a = f.angle * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), k = scale / 1000;
  return { dx: c, dy: s, nx: -s, ny: c, sp: f.spacing * k, off: f.offset * k, on: f.dash ? f.dash[0] * k : 0, offd: f.dash ? f.dash[1] * k : 0 };
}
/** Half width of a line in spacings. */
export const halfWidth = (sp, scale = 1) => Math.min(HALF_WIDTH, HALF_WIDTH_M * scale / sp);

/** 1 where a family draws ink at (u, v) metres. */
export function familyInk(f, u, v, scale = 1) {
  const g = familyGeom(f, scale);
  const d = (u * g.nx + v * g.ny - g.off) / g.sp, fr = d + 0.5 - Math.floor(d + 0.5) - 0.5;
  if (!(Math.abs(fr) < halfWidth(g.sp, scale))) return 0;
  if (!f.dash) return 1;
  const P = g.on + g.offd, t = u * g.dx + v * g.dy, w = t / P;
  return (w - Math.floor(w)) * P < g.on ? 1 : 0;
}
export function linesInk(lines, u, v, scale = 1) { for (const f of lines) if (familyInk(f, u, v, scale)) return 1; return 0; }

/** The pieces of a dashed line: the stretches of the t range [ta, tb] that are "on", the dash counted from t = 0. */
export function dashRuns(ta, tb, on, off) {
  const P = on + off, out = [];
  for (let k = Math.floor(ta / P); k * P < tb; k++) {
    const a = Math.max(ta, k * P), b = Math.min(tb, k * P + on);
    if (b - a > 1e-12) out.push([a, b]);
  }
  return out;
}
