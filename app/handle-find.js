/* SPDX-License-Identifier: Apache-2.0 */
/**
 * handle-find.js — the code that names one object, and finding objects by it (MW.1216). DOM-free.
 *   handleOf(doc, e)         → the object's code (upper case hex), or '' when it has none yet
 *   findByHandle(doc, text)  → { ids, codes, bad, none, elsewhere } for one code or a comma list
 * The rule (FX.240): an object opened from a DXF is named by the file's handle. In a drawing that has such handles an object
 * drawn since the last save has no code yet (its number could be another object's handle). A drawing with no file handles
 * names its objects by their number in hexadecimal. Links to objects (cadcraft.js, cc-pick) use the same rule.
 */
const CODE = /^[0-9A-F]{1,16}$/i;
const trim = (s) => s.replace(/^0+(?=.)/, '').toUpperCase();

/** True when any object of the drawing, on any tab, carries a file handle. */
export function hasFileHandles(doc) {
  for (const map of [doc.model, ...(doc.layouts || []).map((l) => l.entities)]) {
    if (map) for (const e of map.values()) if (e && typeof e.handle === 'string') return true;
  }
  return false;
}

export function handleOf(doc, e, named = hasFileHandles(doc)) {
  if (!e) return '';
  if (typeof e.handle === 'string' && CODE.test(e.handle)) return e.handle.toUpperCase();
  return !named && Number.isInteger(e.id) && e.id >= 0 ? e.id.toString(16).toUpperCase() : '';
}

/** Typed text that reads as codes and nothing else: a code or a comma list, with at least one digit (a word never does). */
export function looksLikeCodes(text) {
  const s = String(text ?? '').trim();
  return /\d/.test(s) && /^[0-9A-F]{1,16}(\s*,\s*[0-9A-F]{1,16})*\s*,?$/i.test(s);
}

/**
 * ids: objects of the open tab with those codes (one that cannot be selected is included: the caller decides);
 * codes: id → the code as typed; bad: not a code; none: no object has it; elsewhere: its object is on another tab.
 */
export function findByHandle(doc, text) {
  const out = { ids: [], codes: new Map(), bad: [], none: [], elsewhere: [] };
  const want = new Map();   // code without leading zeros → as typed
  for (const part of String(text ?? '').split(',').map((p) => p.trim()).filter(Boolean)) {
    if (!CODE.test(part)) out.bad.push(part); else want.set(trim(part), part.toUpperCase());
  }
  if (!want.size) return out;
  const named = hasFileHandles(doc), found = new Set();
  const scan = (map, here) => {
    for (const e of map.values()) {
      const code = handleOf(doc, e, named), k = code && trim(code);
      if (!k || !want.has(k) || found.has(k)) continue;
      found.add(k);
      if (here) { out.ids.push(e.id); out.codes.set(e.id, want.get(k)); } else out.elsewhere.push(want.get(k));
    }
  };
  scan(doc.entities, true);
  for (const map of [doc.model, ...(doc.layouts || []).map((l) => l.entities)]) if (map && map !== doc.entities) scan(map, false);
  for (const [k, typed] of want) if (!found.has(k)) out.none.push(typed);
  return out;
}
