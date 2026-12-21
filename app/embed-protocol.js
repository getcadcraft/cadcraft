/* SPDX-License-Identifier: Apache-2.0 */
/**
 * embed-protocol.js: the messages between CadCraft in a frame and the web page around it (MW.1197). DOM-free: the frame side (embed-mode.js)
 * and the Node tests load it as a module; embed-host.js (the one-tag script) carries a copy of the same table, kept equal by the test.
 *
 * Every message is { cadcraft: 'embed', v: 1, id, type, ... }. An answer carries the asker's id. Nothing is sent to '*': each side names one origin.
 */
export const NAME = 'cadcraft.embed';
export const MARK = 'embed';
export const VERSION = 1;
export const VERSIONS = [1];

/** Largest drawing taken from a page or an address, in bytes (one constant). */
export const MAX_BYTES = 150 * 1024 * 1024;
export const MAX_NAME = 255;
export const MAX_LAYER_NAME = 255;
export const REQUEST_TIMEOUT_MS = 30000;

/** Which message each side may send, and in which frame modes the frame answers it. 'download' = look mode only with download=1. */
export const PAGE_TO_FRAME = Object.freeze({
  hello:  { modes: ['view', 'edit'] },
  open:   { modes: ['view', 'edit'] },
  mode:   { modes: ['view', 'edit'] },
  fit:    { modes: ['view', 'edit'] },
  zoom:   { modes: ['view', 'edit'] },
  layers: { modes: ['view', 'edit'] },
  layer:  { modes: ['view', 'edit'] },
  layout: { modes: ['view', 'edit'] },
  get:    { modes: ['view', 'edit'], download: true },
  saved:  { modes: ['edit'] },
});
export const FRAME_TO_PAGE = Object.freeze(['ready', 'opened', 'changed', 'save', 'selection', 'error', 'layers', 'got', 'ack']);
export const ERROR_CODES = Object.freeze(['unknown', 'version', 'mode', 'refused', 'bad', 'fetch', 'toobig', 'format', 'timeout']);

export const isPageType = (type) => Object.prototype.hasOwnProperty.call(PAGE_TO_FRAME, type);

/** The origin of an address, or '' when it is not an http(s) one. */
export function originOf(url) {
  try { const u = new URL(String(url)); return u.protocol === 'http:' || u.protocol === 'https:' ? u.origin : ''; } catch { return ''; }
}

/** Is `origin` the frame's own or exactly one of `allowed`? A look-alike, 'null', '*' and an empty list never match. */
export function checkOrigin(origin, allowed, own = '') {
  if (typeof origin !== 'string' || !origin || origin === 'null' || origin === '*') return false;
  if (own && origin === own) return true;
  if (!Array.isArray(allowed)) return false;
  return allowed.some((a) => typeof a === 'string' && a !== '*' && a === origin);
}

/** The allowed list as the server wrote it: only exact http(s) origins, no '*', no paths. */
export function cleanOrigins(list) {
  if (!Array.isArray(list)) return [];
  return [...new Set(list.filter((o) => typeof o === 'string' && o !== '*' && originOf(o) === o))];
}

export const isEnvelope = (m) => !!m && typeof m === 'object' && m.cadcraft === MARK && typeof m.type === 'string';

export function make(type, fields = {}, id = null) {
  const m = { cadcraft: MARK, v: VERSION, id: id ?? null, type };
  for (const k of Object.keys(fields)) if (k !== 'cadcraft' && k !== 'v' && k !== 'type' && k !== 'id') m[k] = fields[k];
  return m;
}

const isNum = (n) => typeof n === 'number' && Number.isFinite(n);
const isBytes = (b) => b instanceof ArrayBuffer || ArrayBuffer.isView(b);
const byteLength = (b) => (b instanceof ArrayBuffer ? b.byteLength : b.byteLength);

/**
 * Check one page-to-frame message. → { ok: true } or { ok: false, code, message }. `mode` is the frame's mode; `download` whether it was started with download=1.
 * A wrong version answers with the versions spoken.
 */
export function checkPageMessage(m, { mode = 'view', download = false } = {}) {
  if (!isEnvelope(m)) return { ok: false, code: 'bad', message: 'not a cadcraft message' };
  if (m.v !== VERSION) return { ok: false, code: 'version', message: 'versions spoken: ' + VERSIONS.join(', '), versions: VERSIONS.slice() };
  if (!isPageType(m.type)) return { ok: false, code: 'unknown', message: 'unknown type' };
  const rule = PAGE_TO_FRAME[m.type];
  if (!rule.modes.includes(mode)) return { ok: false, code: 'mode', message: m.type + ' is not available in ' + mode + ' mode' };
  if (rule.download && mode === 'view' && !download) return { ok: false, code: 'refused', message: 'this drawing is open to look at' };
  switch (m.type) {
    case 'open': {
      const hasUrl = typeof m.url === 'string' && !!m.url, hasBytes = m.bytes !== undefined && m.bytes !== null;
      if (hasUrl === hasBytes) return { ok: false, code: 'bad', message: 'open needs url or bytes' };
      if (hasBytes && !isBytes(m.bytes)) return { ok: false, code: 'bad', message: 'bytes must be an ArrayBuffer' };
      if (hasBytes && byteLength(m.bytes) > MAX_BYTES) return { ok: false, code: 'toobig', message: 'over ' + MAX_BYTES + ' bytes' };
      if (m.name !== undefined && (typeof m.name !== 'string' || m.name.length > MAX_NAME)) return { ok: false, code: 'bad', message: 'name' };
      break;
    }
    case 'mode': if (m.mode !== 'view' && m.mode !== 'edit') return { ok: false, code: 'bad', message: 'mode is view or edit' }; break;
    case 'zoom': if (!Array.isArray(m.window) || m.window.length !== 4 || !m.window.every(isNum)) return { ok: false, code: 'bad', message: 'window is four numbers' }; break;
    case 'layer': if (typeof m.name !== 'string' || !m.name || m.name.length > MAX_LAYER_NAME || typeof m.on !== 'boolean') return { ok: false, code: 'bad', message: 'layer needs name and on' }; break;
    case 'layout': if (typeof m.name !== 'string' || !m.name || m.name.length > MAX_LAYER_NAME) return { ok: false, code: 'bad', message: 'layout needs name' }; break;
    case 'get': if (m.format !== undefined && m.format !== 'dxf' && m.format !== 'dwg') return { ok: false, code: 'bad', message: 'format is dxf or dwg' }; break;
    case 'saved': if (typeof m.ok !== 'boolean') return { ok: false, code: 'bad', message: 'saved needs ok' }; break;
    default: break;
  }
  return { ok: true };
}

/** A frame-to-page message must be one of ours and carry its fields; the page side checks this before it believes one. */
export function checkFrameMessage(m) {
  if (!isEnvelope(m)) return { ok: false, code: 'bad' };
  if (m.v !== VERSION) return { ok: false, code: 'version' };
  if (!FRAME_TO_PAGE.includes(m.type)) return { ok: false, code: 'unknown' };
  if (m.type === 'save' && !(m.bytes instanceof ArrayBuffer)) return { ok: false, code: 'bad' };
  return { ok: true };
}

/** Does a fetch address pass the same rule for `src` and `open { url }`? http and https only. */
export const urlAllowed = (u) => originOf(u) !== '';
