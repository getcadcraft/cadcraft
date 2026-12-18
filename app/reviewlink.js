/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: file data, PDF syntax and error codes; reviewlink-ui.js words them */
/**
 * reviewlink.js — review links for one layout or the model view (MW.961). DOM-free (bin/test-review-markup.mjs).
 * A link shows a picture and a PDF of the sheet on /review, where reviewers draw markups in millimetres on that sheet (origin lower
 * left). The site keeps the markups; this file is CadCraft's side:
 *
 *   ReviewApi({ cloud?, fetchFn? })   links() · read(link) · create() · publish() · putFile() · setState() · revoke()
 *                                     Studio: the shell's cloud bridge to /api/v1/team/review. A browser tab: /api/review-owner on the
 *                                     signed-in session (its CSRF token comes with every GET).
 *   mapOfSheet(sheet)                 → [s, tx, ty]: sheet mm = s * drawing + t, from the plot sheet the picture was made from
 *   toDrawing(map, [x, y])            → the point in drawing units
 *   cloudBumps(a, b, step)            → the points of a revision cloud round a box (bulge 0.5 arcs, as the page draws it)
 *   addAnnotations(pdfBytes, markups) → the same one-page PDF (as plot.js writes it) with each markup as a standard PDF annotation
 */
export const OWNER_PATH = '/api/review-owner', TEAM_PATH = '/api/v1/team/review';
export const COLOR_OK = /^#[0-9a-f]{6}$/i;

export class ReviewApiError extends Error {
  constructor(code, status = 0, message = '') { super(message || code); this.code = code; this.status = status; }
}

export class ReviewApi {
  constructor({ cloud = null, fetchFn = (...a) => globalThis.fetch(...a) } = {}) { this.cloud = cloud; this.fetchFn = fetchFn; this.csrf = ''; }
  async call(method, query, body) {
    let status, json = null;
    const text = body === undefined ? undefined : JSON.stringify(body);
    if (this.cloud) {
      const r = await this.cloud.request({ method, path: TEAM_PATH + query, body: text === undefined ? undefined : new TextEncoder().encode(text), contentType: 'application/json' });
      status = r.status;
      try { json = typeof r.json === 'function' ? r.json() : r.json; } catch { json = null; }
    } else {
      if (method === 'POST' && !this.csrf) await this.links();
      const headers = { Accept: 'application/json' };
      if (text !== undefined) { headers['Content-Type'] = 'application/json'; headers['X-CSRF-Token'] = this.csrf; }
      const r = await this.fetchFn(OWNER_PATH + query, { method, headers, body: text, credentials: 'same-origin', cache: 'no-store' });
      status = r.status;
      try { json = await r.json(); } catch { json = null; }
    }
    if (status >= 200 && status < 300 && json?.status === 'success') { if (json.data?.csrf) this.csrf = json.data.csrf; return json.data || {}; }
    throw new ReviewApiError(String(json?.code || (status === 401 ? 'invalid_token' : status === 403 ? 'review_closed' : 'error')), status, String(json?.error || json?.message || ''));
  }
  async links() { return (await this.call('GET', '')).links || []; }
  async read(link) { return this.call('GET', '?link=' + encodeURIComponent(link)); }
  async create(fields) { return this.call('POST', '', { op: 'create', ...fields }); }
  async publish(link, pack) { return this.call('POST', '', { op: 'publish', link, pack }); }
  async putFile(link, sha256, bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return this.call('POST', '', { op: 'file', link, sha256, data: btoa(s) });
  }
  async reply(link, markup, text) { return this.call('POST', '', { op: 'reply', link, markup, reply: text }); }
  async setState(link, markup, state) { return this.call('POST', '', { op: 'markup', link, markup, state }); }
  async revoke(link) { return this.call('POST', '', { op: 'revoke', link }); }
}

/** The plot sheet's paper view (the last one: a layout's paper space, or the model window of a model plot) → [s, tx, ty]. */
export function mapOfSheet(sheet) {
  const m = sheet.views[sheet.views.length - 1].m;
  return [m[0], m[4], m[5]];
}
export const toDrawing = ([s, tx, ty], [x, y]) => [(x - tx) / s, (y - ty) / s];

/** Corner points of the cloud's arcs, counter-clockwise in a y-up system (each arc then bulges outward with a negative bulge). */
export function cloudBumps(a, b, step) {
  const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]);
  const corners = [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]], out = [];
  for (let k = 0; k < 4; k++) {
    const [p, q] = [corners[k], corners[k + 1]], n = Math.max(1, Math.min(200, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / step)));
    for (let i = 0; i < n; i++) out.push([p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n]);
  }
  return out;
}

/** A PDF text string: UTF-16BE in hex, so any name or note is safe inside the file. */
const pdfText = (s) => {
  let h = 'FEFF';
  for (const ch of String(s)) for (let i = 0; i < ch.length; i++) h += ch.charCodeAt(i).toString(16).padStart(4, '0');
  return '<' + h.toUpperCase() + '>';
};
const n2 = (v) => String(Math.round(v * 1000) / 1000);

function annotation(m, date) {
  const p = m.pts.map((q) => [q[0] * 72 / 25.4, q[1] * 72 / 25.4]);
  const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
  const box = (pad) => '[' + [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad].map(n2).join(' ') + ']';
  const c = COLOR_OK.test(m.color) ? m.color : '#c81e1e';
  const rgb = [1, 3, 5].map((i) => n2(parseInt(c.slice(i, i + 2), 16) / 255)).join(' ');
  const head = `/Type /Annot /C [${rgb}] /T ${pdfText(m.author)} /Contents ${pdfText(m.text || '')} /NM (${String(m.id).replace(/[^A-Za-z0-9-]/g, '')}) /M (${date}) /F 4 /Subj ${pdfText(m.state === 'closed' ? 'Closed review markup' : 'Review markup')}`;
  const line = '/BS << /W 1.5 >>';
  const flat = (list) => list.map((q) => n2(q[0]) + ' ' + n2(q[1])).join(' ');
  if (m.type === 'cloud') return `<< ${head} /Subtype /Square /Rect ${box(10)} /RD [10 10 10 10] ${line} /BE << /S /C /I 1 >> >>`;
  if (m.type === 'rect') return `<< ${head} /Subtype /Square /Rect ${box(1)} ${line} >>`;
  if (m.type === 'line') return `<< ${head} /Subtype /Line /Rect ${box(2)} /L [${flat(p.slice(0, 2))}] ${line} >>`;
  if (m.type === 'arrow') return `<< ${head} /Subtype /Line /Rect ${box(6)} /L [${flat(p.slice(0, 2))}] /LE [/None /OpenArrow] ${line} >>`;
  if (m.type === 'pen') return `<< ${head} /Subtype /Ink /Rect ${box(2)} /InkList [[${flat(p)}]] ${line} >>`;
  return `<< ${head} /Subtype /Text /Name /Note /Rect [${n2(p[0][0])} ${n2(p[0][1] - 20)} ${n2(p[0][0] + 20)} ${n2(p[0][1])}] >>`;
}

/** An incremental update on a one-page PDF written by plot.js (its page is object 6, a classic cross-reference table). */
export function addAnnotations(pdfBytes, markups, now = new Date()) {
  let src = '';
  for (let i = 0; i < pdfBytes.length; i += 0x8000) src += String.fromCharCode.apply(null, pdfBytes.subarray(i, i + 0x8000));
  if (!markups.length) return pdfBytes;
  const size = +/trailer\s*<<[^]*?\/Size (\d+)[^]*?startxref\s+\d+\s+%%EOF\s*$/.exec(src)?.[1];
  const prev = +/startxref\s+(\d+)\s+%%EOF\s*$/.exec(src)?.[1];
  const page = /\n6 0 obj\n(<<[^]*?\/Type \/Page\b[^]*?>>)\s*\nendobj\n/.exec(src);
  if (!size || !prev || !page) throw new ReviewApiError('pdf');
  const info = /trailer\s*<<[^]*?\/Info (\d+ \d+ R)/.exec(src)?.[1];
  const date = 'D:' + now.toISOString().replace(/[-:T]/g, '').slice(0, 14) + 'Z';
  let out = '\n';
  const offsets = [];
  const add = (n, body) => { offsets.push([n, src.length + out.length]); out += n + ' 0 obj\n' + body + '\nendobj\n'; };
  markups.forEach((m, i) => add(size + i, annotation(m, date)));
  add(6, page[1].replace(/>>\s*$/, '/Annots [' + markups.map((_, i) => (size + i) + ' 0 R').join(' ') + '] >>'));
  const xref = src.length + out.length, entry = (at) => String(at).padStart(10, '0') + ' 00000 n \n';
  out += 'xref\n0 1\n0000000000 65535 f \n6 1\n' + entry(offsets[offsets.length - 1][1]) + size + ' ' + markups.length + '\n' + offsets.slice(0, -1).map(([, at]) => entry(at)).join('');
  out += `trailer\n<< /Size ${size + markups.length} /Root 1 0 R${info ? ' /Info ' + info : ''} /Prev ${prev} >>\nstartxref\n${xref}\n%%EOF\n`;
  const bytes = new Uint8Array(pdfBytes.length + out.length);
  bytes.set(pdfBytes);
  for (let i = 0; i < out.length; i++) bytes[pdfBytes.length + i] = out.charCodeAt(i);
  return bytes;
}
