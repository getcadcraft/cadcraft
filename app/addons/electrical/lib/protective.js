/* SPDX-License-Identifier: Apache-2.0 */
/**
 * protective.js — wires of a protective earth (PE) or PEN potential get their own line type at Update (MW.59). DOM-free.
 *
 *   protectiveNets(model, nl) → Map net → 'PE' | 'PEN' | 'both'
 *       A net carries PE when it touches an earth symbol, or a pin label, terminal number, wire number or continuation arrow
 *       named PE, or one of its wires lies on a wire layer with the part PE (GNYE counts as PE); PEN likewise by the name PEN.
 *       Names are compared as whole words, case ignored: PE and PE1 yes; OPEN and SPEED no.
 *   settingsOf(model, io) → { has, on, pe, pen, carrier }   the drawing's own setting, kept as data on the first sheet frame
 *   writeSettings(doc, model, io, patch)
 *   applyProtective(doc, model, nl, settings, io) → { changed, reverted, hand }
 *       Sets `lt` (the entity's own line type) on the wires of a PE / PEN net and marks each wire it changed in the
 *       wire's own data ({ pm: <line type it set> }). A marked wire whose net no longer carries PE / PEN goes back to
 *       ByLayer and loses the mark. A wire with a line type that is not ByLayer and not marked was set by hand: left alone, counted.
 * `io` is { get(entity) → object | null, set(entity, object | null) → entity }: the add-on's api.data.
 */
import { wirenoNets } from './wires.js';

export const DEFAULT_PE = 'DASHDOT';
export const DEFAULT_PEN = 'DASHED';
/** The standard line types the settings offer (the drawing's own standard ones; nothing new is made). */
export const LINETYPES = ['DASHDOT', 'DASHED', 'CENTER', 'PHANTOM', 'HIDDEN', 'DOT', 'DIVIDE', 'BORDER'];

const words = (s) => String(s ?? '').split(/[^A-Za-z0-9]+/).filter(Boolean);
/** 'PE' | 'PEN' | null for a name read as whole words (PE, PE1, PEN, PEN2). */
export function nameKind(s) {
  let k = null;
  for (const w of words(s)) {
    if (/^PEN\d*$/i.test(w)) return 'PEN';
    if (/^PE\d*$/i.test(w)) k = 'PE';
  }
  return k;
}
/** A wire layer's kind: the same, and GNYE (green-yellow) is PE. */
export function layerKind(layer) {
  let k = null;
  for (const w of words(layer)) {
    if (/^PEN\d*$/i.test(w)) return 'PEN';
    if (/^(PE\d*|GNYE)$/i.test(w)) k = 'PE';
  }
  return k;
}

export function protectiveNets(model, nl) {
  const has = new Map();   // net → Set of kinds
  const add = (n, k) => { if (!n || !k) return; let s = has.get(n); if (!s) has.set(n, (s = new Set())); s.add(k); };
  for (const n of nl.nets) {
    for (const w of n.wires) add(n, layerKind(w.layer));
    for (const p of n.pins) {
      const d = p.device;
      if (d.role === 'earth') add(n, 'PE');
      add(n, nameKind(p.label));
      if (d.role === 'terminal') add(n, nameKind(d.attrs?.P1));
    }
  }
  for (const [uid, n] of wirenoNets(model, nl)) { const wn = model.wirenos.find((x) => x.uid === uid); if (wn) add(n, nameKind(wn.value)); }
  for (const l of model.links || []) add(nl.netOfLink?.get(l.uid), nameKind(l.name));
  const out = new Map();
  for (const [n, s] of has) out.set(n, s.has('PE') && s.has('PEN') ? 'both' : s.has('PEN') ? 'PEN' : 'PE');
  return out;
}

const KEY = 'pe';
const cleanType = (v, d) => (typeof v === 'string' && /^[A-Za-z0-9_.\- ]{1,31}$/.test(v) ? v : d);

/** The sheet that keeps the setting: the one that has it, else the first that is not a cover sheet (MW.250). */
function carrierSheet(model, io) {
  const framed = model.sheets.filter((s) => s.frame);
  return framed.find((s) => io.get(s.frame)?.[KEY]) || framed.find((s) => s.attrs?.SHTYPE !== 'cover') || framed[0] || null;
}

export function settingsOf(model, io) {
  const carrier = carrierSheet(model, io)?.frame || null;
  const d = carrier ? io.get(carrier) : null;
  const s = d && typeof d === 'object' ? d[KEY] : null;
  return { has: !!(s && typeof s === 'object'), on: !!(s && s.on === true), pe: cleanType(s?.pe, DEFAULT_PE), pen: cleanType(s?.pen, DEFAULT_PEN), carrier };
}

/** Keep the setting (inside a change). → false when the drawing has no sheet frame to keep it on. */
export function writeSettings(doc, model, io, patch) {
  const sh = carrierSheet(model, io);
  if (!sh) return false;
  const cur = settingsOf(model, io);
  const next = { on: patch.on ?? cur.on, pe: patch.pe ?? cur.pe, pen: patch.pen ?? cur.pen };
  const e = sh.space.map.get(sh.frame.id) || sh.frame;
  doc.update(e.id, io.set(e, { ...(io.get(e) || {}), [KEY]: next }), sh.space.map);
  return true;
}

const isByLayer = (lt) => lt === undefined || lt === null || lt === '' || /^bylayer$/i.test(String(lt));
const same = (a, b) => String(a).toUpperCase() === String(b).toUpperCase();

export function applyProtective(doc, model, nl, settings, io) {
  const res = { changed: 0, reverted: 0, hand: 0 };
  const kinds = settings.on ? protectiveNets(model, nl) : new Map();
  for (const w of model.wires) {
    const e = w.space.map.get(w.id) || w.e;
    const data = io.get(e);
    const mark = data && typeof data.pm === 'string' ? data.pm : null;
    const kind = kinds.get(nl.netOfWire.get(w.uid));
    const want = !kind ? null : kind === 'PE' ? settings.pe : settings.pen;   // both: the PEN type, and a warning says so
    const put = (lt, pm) => {
      const rest = { ...(data || {}) };
      if (pm) rest.pm = pm; else delete rest.pm;
      let n = { ...e };
      if (lt) n.lt = lt; else delete n.lt;
      n = io.set(n, Object.keys(rest).length ? rest : null);
      doc.update(w.id, n, w.space.map);
    };
    if (want) {
      if (mark) {
        if (!isByLayer(e.lt) && same(e.lt, mark)) { if (!same(mark, want)) { put(want, want); res.changed++; } }
        else { put(e.lt, null); res.hand++; }   // changed by hand since: no longer ours
      } else if (isByLayer(e.lt)) { put(want, want); res.changed++; }
      else res.hand++;
    } else if (mark) {
      if (same(e.lt || '', mark)) { put(null, null); res.reverted++; }
      else put(e.lt, null);
    }
  }
  return res;
}
