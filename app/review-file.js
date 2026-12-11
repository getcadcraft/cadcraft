/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: a library; no words. */
/**
 * review-file.js — what a drawing keeps of its change review (MW.449): the findings against the name and date of the other
 * file, with the accepted ones and their reasons. DOM-free, no imports. It rides in the standards record
 * (doc.meta.standards.review, standards-file.js), so DXF and DWG carry it in the block that record already uses; other
 * programs open the drawing unchanged. The file is untrusted.
 *
 *   cleanReview(obj) → { other: { name, date }, ran, findings } | null
 */
export const WEIGHTS = ['stop', 'warn', 'note'];
export const KIND_NAMES = ['layerChange', 'moveFar', 'dimValue', 'dimOverride', 'titleText', 'removedLayer', 'offStandard', 'blockSwap', 'noCloud', 'emptyCloud'];
export const REVIEW_LIMITS = { findings: 400, name: 255 };
const str = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').slice(0, n);
export function cleanReview(o) {
  if (!o || typeof o !== 'object' || !Array.isArray(o.findings)) return null;
  const out = [];
  for (const f of o.findings.slice(0, REVIEW_LIMITS.findings)) {
    if (!f || !KIND_NAMES.includes(f.kind) || !WEIGHTS.includes(f.weight) || !f.box || ![f.box.minX, f.box.minY, f.box.maxX, f.box.maxY].every(Number.isFinite)) continue;
    const ids = (a) => (Array.isArray(a) ? a.filter(Number.isInteger).slice(0, 200) : []);
    const detail = {};
    for (const [k, v] of Object.entries(f.detail && typeof f.detail === 'object' ? f.detail : {}).slice(0, 8)) { if (typeof v === 'number' && Number.isFinite(v)) detail[k] = v; else if (typeof v === 'string' || typeof v === 'boolean') detail[k] = typeof v === 'string' ? str(v, 300) : v; }
    const g = { key: str(f.key, 800), rule: str(f.rule, 60), kind: f.kind, weight: f.weight, space: str(f.space, REVIEW_LIMITS.name), box: { minX: f.box.minX, minY: f.box.minY, maxX: f.box.maxX, maxY: f.box.maxY }, ids: ids(f.ids), idsOld: ids(f.idsOld), detail };
    if (f.accepted && typeof f.accepted === 'object' && str(f.accepted.reason, 300).trim()) g.accepted = { reason: str(f.accepted.reason, 300), user: str(f.accepted.user, 120), date: str(f.accepted.date, 40) };
    if (g.key) out.push(g);
  }
  return out.length ? { other: { name: str(o.other?.name, REVIEW_LIMITS.name), date: str(o.other?.date, 40) }, ran: str(o.ran, 40), findings: out } : null;
}
