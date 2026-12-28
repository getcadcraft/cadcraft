/* SPDX-License-Identifier: Apache-2.0 */
/**
 * restore-core.js: the host-free half of restore points (0.13 ORS4.35 ModelCraft, 0.14 MW.357 PartCraft). One owner (cadcraft/dev);
 * tools/copies/sync.mjs (group 'restore-core') keeps the copies in modelcraft/dev and partcraft/dev byte for byte equal. Nobody edits a copy.
 *
 *   A restore point is a named copy of a whole document as text, gzip-packed (base64) and kept in the document file. A point is
 *   { id, name, at, bytes, z, img?, auto? }: img = a small JPEG data URL (the picture), auto = made by "a point at every save".
 *   The size limit counts z and img. A new point that does not fit is refused with a plain code, except that the oldest automatic
 *   points go first to make room: a named point never goes without being asked.
 *
 *   packSnapshot(str) / unpackSnapshot(z) -> Promise<string>
 *   addPoint(list, point, limits?) -> { ok, list, code?, dropped? }   code: 'restore.err.count' | 'restore.err.size'
 *   removePoint(list, id) · removePoints(list, ids) · renamePoint(list, id, name) · pointsBytes(list) · stampText(at, locale, tz) · cleanList(raw, limits?)
 */
export const MAX_POINTS = 20;
export const MAX_TOTAL = 6 * 1024 * 1024;   // packed bytes of base64 text; ModelCraft's add-on data limit is 8 MB (doc-data.js)
export const MAX_IMG = 24000;               // characters of one picture (160 x 120 JPEG at low quality is about 6 to 12 KB)

const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = (s) => { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
async function pipe(u8, stream) {
  const out = new Response(new Blob([u8]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}
export async function packSnapshot(str) { return b64(await pipe(new TextEncoder().encode(str), new CompressionStream('gzip'))); }
export async function unpackSnapshot(z) { return new TextDecoder().decode(await pipe(unb64(z), new DecompressionStream('gzip'))); }

const cost = (p) => (p.z ? p.z.length : 0) + (p.img ? p.img.length : 0);
export const pointsBytes = (list) => list.reduce((n, p) => n + cost(p), 0);
/** Add a point (newest last). limits: { maxPoints, maxTotal } (default the ModelCraft ones). Automatic points are dropped oldest first to make room. */
export function addPoint(list, p, limits = {}) {
  const maxPoints = limits.maxPoints ?? MAX_POINTS, maxTotal = limits.maxTotal ?? MAX_TOTAL;
  if (cost(p) > maxTotal) return { ok: false, list, code: 'restore.err.size' };
  let out = list, dropped = 0;
  const fits = () => out.length < maxPoints && pointsBytes(out) + cost(p) <= maxTotal;
  while (!fits()) {
    const i = out.findIndex((x) => x.auto);   // the oldest automatic point
    if (i < 0) return { ok: false, list, code: out.length >= maxPoints ? 'restore.err.count' : 'restore.err.size' };
    out = out.filter((_, k) => k !== i); dropped++;
  }
  return { ok: true, list: [...out, p], dropped };
}
export const removePoint = (list, id) => list.filter((p) => p.id !== id);
/** Several at once (MW.1025); ids the list does not have are ignored. */
export const removePoints = (list, ids) => { const gone = new Set(ids); return list.filter((p) => !gone.has(p.id)); };
/** A renamed point is a named one: it is no longer dropped to make room. */
export const renamePoint = (list, id, name) => list.map((p) => { if (p.id !== id) return p; const { auto, ...rest } = p; return { ...rest, name }; });
/** Date and time with a time zone, always (a restore point is a moment). */
export function stampText(at, locale = undefined, tz = undefined) {
  try { return new Date(at).toLocaleString(locale, { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', timeZoneName: 'short', timeZone: tz }); } catch { return new Date(at).toISOString(); }
}
/** Rows kept in the file are untrusted on open: only well-formed points stay. */
export function cleanList(raw, limits = {}) {
  if (!Array.isArray(raw)) return [];
  return raw.filter((p) => p && typeof p.id === 'string' && p.id.length <= 40 && typeof p.name === 'string' && typeof p.z === 'string' && /^[A-Za-z0-9+/=]+$/.test(p.z) && Number.isFinite(p.at))
    .slice(0, limits.maxPoints ?? MAX_POINTS).map((p) => {
      const o = { id: p.id, name: p.name.slice(0, 80), at: p.at, bytes: Number.isFinite(p.bytes) ? p.bytes : 0, z: p.z };
      if (typeof p.img === 'string' && p.img.length <= MAX_IMG && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p.img)) o.img = p.img;
      if (p.auto === true) o.auto = true;
      // 0.16 MW.1512: a point whose large pieces are kept once, outside it (PartCraft): their content hashes
      if (p.split === 1 && Array.isArray(p.refs)) { o.split = 1; o.refs = p.refs.filter((h) => typeof h === 'string' && /^[0-9a-z]+-[0-9a-z]+$/.test(h)).slice(0, 2000); }
      return o;
    });
}
