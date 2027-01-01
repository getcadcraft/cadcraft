/* SPDX-License-Identifier: Apache-2.0 */
/**
 * session-file.js — what is "current" when a drawing is saved comes back when it is opened (FX.840, s-2517). DOM-free.
 *
 * The current layer travels in the file's own header ($CLAYER in DXF, CLAYER in DWG; every other program reads it too). What no
 * header variable holds exactly goes in an unused block CADCRAFT_SESSION whose POINTs carry one JSON text as CADCRAFT xdata
 * ("CCSESSION:<n>:<230 characters>"), the way kind-layers.js and laser-file.js do it, in DWG and DXF; other programs open it
 * unchanged:
 *   luprec (the precision of a decimal length format), color (the current color: ACI number or #rrggbb), lt (the current linetype), lw (the current lineweight, mm),
 *   lts (the current linetype scale, CELTSCALE),
 *   textStyle, textHeight,
 *   rc { scale: 'f' | 'a', arc, paper } — REVCLOUD's arc length choice (revcloud-scale.js, MW.230),
 *   dim { STYLE NAME: [ "CCDIMST:…" strings ] } — each dimension style's first and second arrowhead, text style and colors
 *   (dwg-props.js ccDimItems), which a DIMSTYLE table record has no variable for. Without them a reopened style showed closed filled
 *   arrowheads at both ends.
 *
 *   sessionPayload(doc) → [[string]…] | null · sessionFromPayload(ents) → cleaned object | null · cleanSession(obj)
 *   isSessionBlock(name) · applySession(doc, s, headerLayer) (inside doc.loadSteps; untrusted data)
 */
import { ccDimItems, ccDimFrom } from './dwg-props.js';
import { standardSt, currentName as dimCurrentName } from './dimstyles.js';
export const SESSION_BLOCK = 'CADCRAFT_SESSION';
const PAYLOAD = 'cadcraft-session', CHUNK = 230, MAX_TEXT = 400_000;
export const isSessionBlock = (name) => String(name || '').toUpperCase() === SESSION_BLOCK;

const bad = (s) => /[<>/\\":;?*|=`\x00-\x1f]/.test(s);
const nameOf = (s) => (typeof s === 'string' && s.trim() && s.trim().length <= 255 && !bad(s.trim()) ? s.trim() : null);
const ST_KEEP = /^CCDIMST:/;

/** The object worth keeping (the file is untrusted): known keys, values of the right kind; null when empty. */
export function cleanSession(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const out = {};
  const c = o.color;
  if (Number.isInteger(c) && c >= 0 && c <= 257) out.color = c; else if (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)) out.color = c.toLowerCase();
  const lt = nameOf(o.lt); if (lt) out.lt = lt;
  if (Number.isInteger(o.luprec) && o.luprec >= 0 && o.luprec <= 8) out.luprec = o.luprec;
  if (Number.isFinite(o.lw) && o.lw >= -3 && o.lw <= 2.11) out.lw = o.lw;
  if (Number.isFinite(o.lts) && o.lts > 0 && o.lts < 1e9) out.lts = o.lts;
  const ts = nameOf(o.textStyle); if (ts) out.textStyle = ts;
  if (Number.isFinite(o.textHeight) && o.textHeight > 0 && o.textHeight < 1e7) out.textHeight = o.textHeight;
  const ly = nameOf(o.layer); if (ly) out.layer = ly;
  if (o.rc && typeof o.rc === 'object' && !Array.isArray(o.rc)) {   // MW.230
    const rc = {};
    if (o.rc.scale === 'a' || o.rc.scale === 'f') rc.scale = o.rc.scale;
    for (const k of ['arc', 'paper']) if (Number.isFinite(o.rc[k]) && o.rc[k] > 0 && o.rc[k] < 1e12) rc[k] = o.rc[k];
    if (Object.keys(rc).length) out.rc = rc;
  }
  if (o.dim && typeof o.dim === 'object' && !Array.isArray(o.dim)) {
    const d = {};
    for (const [n, strs] of Object.entries(o.dim).slice(0, 1000)) {
      const nm = nameOf(n);
      if (nm && Array.isArray(strs) && strs.length <= 64 && strs.every((s) => typeof s === 'string' && s.length <= 400 && ST_KEEP.test(s) || typeof s === 'string' && s.length <= 400 && !s.startsWith('CC'))) d[nm] = strs.slice();
    }
    if (Object.keys(d).length) out.dim = d;
  }
  return Object.keys(out).length ? out : null;
}

export function sessionPayload(doc) {
  const cur = doc.current || {};
  const o = {};
  if (cur.color !== null && cur.color !== undefined) o.color = cur.color;
  if (cur.linetype) o.lt = cur.linetype;
  if (Number.isInteger(doc.meta?.luprec) && doc.meta.luprec >= 0 && doc.meta.luprec <= 8 && (doc.meta.lunits ?? 2) === 2) o.luprec = doc.meta.luprec;   // the decimal format's precision: no header variable of a foreign program means the same
  if (Number.isFinite(cur.lineweight)) o.lw = cur.lineweight;
  if (cur.lts > 0 && cur.lts !== 1) o.lts = cur.lts;
  if (cur.textStyle && !/^standard$/i.test(cur.textStyle)) o.textStyle = cur.textStyle;
  if (Number.isFinite(cur.textHeight) && cur.textHeight !== 2.5) o.textHeight = cur.textHeight;
  if (cur.revcloud) o.rc = cur.revcloud;   // MW.230
  const dim = {};
  const std = ccDimItems(standardSt(doc)).map(([, v]) => v);
  if (std.length) dim.Standard = std;
  for (const [n, st] of doc.dimStyles || []) { if (/^standard$/i.test(n)) continue; const s = ccDimItems(st).map(([, v]) => v); if (s.length) dim[n] = s; }
  if (Object.keys(dim).length) o.dim = dim;
  const clean = cleanSession(o);
  if (!clean) return null;
  const text = JSON.stringify({ format: PAYLOAD, version: 1, state: clean }).replace(/[^\x20-\x7e]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
  const points = [];
  for (let i = 0; i < text.length; i += CHUNK) points.push(['CCSESSION:' + (points.length + 1) + ':' + text.slice(i, i + CHUNK)]);
  return points;
}

export function sessionFromPayload(ents) {
  const parts = [];
  for (const e of ents || []) {
    const m = /^CCSESSION:(\d{1,7}):(.*)$/s.exec(String(e?.cc?.[0] ?? ''));
    if (m) parts.push([+m[1], m[2]]);
  }
  if (!parts.length) return null;
  parts.sort((a, b) => a[0] - b[0]);
  const text = parts.map((p) => p[1]).join('');
  if (text.length > MAX_TEXT) return null;
  try { const o = JSON.parse(text); return o && o.format === PAYLOAD && o.version === 1 ? cleanSession(o.state) : null; } catch { return null; }
}

/**
 * Put the saved "current" values on a document just loaded (inside loadSteps, after the layers, text styles and dimension
 * styles are in). `headerLayer` = the file's own current layer ($CLAYER) when it names a layer the file has.
 */
export function applySession(doc, s, headerLayer) {
  const cur = doc.current;
  const layerName = (n) => { if (typeof n !== 'string') return null; for (const k of doc.layers.keys()) if (k.toUpperCase() === n.toUpperCase()) return k; return null; };
  const ly = layerName(headerLayer) || layerName(s?.layer);
  if (ly) cur.layer = ly;
  cur.color = null; delete cur.bookColor; delete cur.textStyle; delete cur.revcloud;   // the last drawing's current color and text style do not carry over to this one
  if (!s) return;
  if (s.color !== undefined) cur.color = s.color;
  if (s.lt) cur.linetype = s.lt;
  if (s.lw !== undefined) cur.lineweight = s.lw;
  if (s.lts !== undefined) cur.lts = s.lts;
  if (s.luprec !== undefined && (doc.meta.lunits ?? 2) === 2) doc.meta.luprec = s.luprec;
  if (s.textStyle) { for (const k of doc.textStyles.keys()) if (k.toUpperCase() === s.textStyle.toUpperCase()) cur.textStyle = k; }
  if (s.textHeight) cur.textHeight = s.textHeight;
  if (s.rc) cur.revcloud = { ...s.rc };   // MW.230
  if (s.dim) {
    const curName = dimCurrentName(doc);
    for (const [n, strs] of Object.entries(s.dim)) {
      const key = n.toUpperCase();
      const own = [...doc.dimStyles.keys()].find((k) => k.toUpperCase() === key);
      if (own) { const st = doc.dimStyles.get(own); ccDimFrom(strs, st); }
      if (key === curName.toUpperCase()) ccDimFrom(strs, cur.dim);
    }
  }
}
