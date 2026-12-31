/* SPDX-License-Identifier: Apache-2.0 */
/**
 * dwg-assoc.js — another program's dimension associations (DIMASSOC objects) carried from a DWG that was opened to the DWG
 * that is saved (s-3255). CadCraft does not read what is inside them: the object goes back bit for bit (dwg/passthrough.js),
 * its handle references pointed at the written dimension and objects. No DOM.
 *
 *   readAssoc(db)                 → { tag(entity, one) } called once per converted object on opening
 *   assocSave(objects, version, spaces) → { apply(entity, out), isNote(entity), finish(model) → { kept, dropped } } for one Save
 *
 * A dimension keeps its association only while the dimension and every object it measures are as they were opened (moving
 * them in CadCraft would leave the other program's record wrong) and the file is saved in a version that holds the data
 * (R2000–R2004 among themselves, R2007 on among themselves).
 *
 * A leader's link to its note (#94) goes the same way, in blocks too: while the leader and the note are both as they were opened
 * the written leader names the written note, and the note the leader; else the leader is written without a note. Both have to be in
 * the same space or block: a drawing brought in as a block can hold the same handles.
 */
import { keptLeader } from './dwg-keep.js';
import { rawUsable } from './dwg/raw-usable.js';   // PERF.51: not the writers

const hk = (h) => (h === undefined || h === null ? '' : String(h).toUpperCase().replace(/^0+(?=.)/, ''));
const SKIP = new Set(['id', 'key', 'layer', 'color', 'lt', 'lw', 'lts', 'tr', 'xrec', 'handle', 'group']);
/** What an object is and where: layer, colour and the like may change without breaking a measurement. */
const fp = (o, keys = Object.keys(o).filter((k) => k[0] !== '_' && !SKIP.has(k)).sort()) => JSON.stringify(keys.map((k) => [k, o[k]]),
  (k, v) => (typeof v === 'number' && Number.isFinite(v) ? +v.toPrecision(11) : v));
/** A leader's note that came as a list: of a block reference only its place counts (its attributes, clip and state are read after it is tagged). */
const at = (o) => (o.type === 'insert' ? fp(o, ['block', 'x', 'y', 'z', 'sx', 'sy', 'sz', 'rot']) : fp(o));

export function readAssoc(db) {
  const objs = db.objects || [];
  const byH = new Map(objs.map((o) => [hk(o.handle), o]));
  const cls = new Map((db.classes || []).map((c) => [c.num, c]));
  const dims = new Map(), refs = new Set();
  for (const a of objs) {
    if (a.type !== 'DIMASSOC' || !a.raw?.h) continue;
    const dict = byH.get(hk(a.owner));
    const dim = hk(dict?.owner);
    if (!dim) continue;
    const to = [...new Set(a.raw.h.map(([, h]) => hk(h)).filter((h) => h && h !== dim && h !== '0'))];
    dims.set(dim, { assoc: a, dict: hk(dict.handle), refs: to, cls: cls.get(a.typeNum) || null });
    refs.add(dim); for (const h of to) refs.add(h);
  }
  const notes = new Set();
  for (const b of db.blocks || []) for (const e of b.entities || []) if (e.type === 'LEADER' && hk(e.annotation)) { refs.add(hk(e.handle)); refs.add(hk(e.annotation)); notes.add(hk(e.annotation)); }
  return {
    tag(e, one, blockRef = false) {
      if (!refs.size || !one || typeof one !== 'object') return;
      const h = hk(e.handle);
      if (!refs.has(h)) return;
      if (blockRef) { if (notes.has(h)) { one._srcH = h; one._srcAt = at(one); } return; }   // only as a leader's note: Save may give it a handle of its own (a clip, a dynamic block)
      one._srcH = h; one._srcFp = fp(one);
      const d = dims.get(h);
      if (d) one._assocDwg = d;
    },
  };
}

/** LEADER's annotation type → what the note must be written as. */
const NOTE = { 0: 'MTEXT', 1: 'TOLERANCE', 2: 'INSERT' };

export function assocSave(entities, version, spaces = []) {
  const src = new Map();   // source handle → the first object still as it was opened
  for (const e of entities) if (e._srcH && !src.has(e._srcH) && fp(e) === e._srcFp) src.set(e._srcH, e);
  const plan = new Map();  // object → { handle, extDict?, reactors: [] }
  const use = [];
  let dropped = 0;
  const part = (e) => { let p = plan.get(e); if (!p) plan.set(e, p = { handle: e._srcH, reactors: [] }); return p; };
  for (const e of entities) {
    const d = e._assocDwg;
    if (!d) continue;
    if (e.type !== 'dim' || src.get(e._srcH) !== e || !d.refs.every((h) => src.has(h)) || !rawUsable(d.assoc.raw, version, 'DIMASSOC')) { dropped++; continue; }
    const a = hk(d.assoc.handle);
    part(e).extDict = d.dict; part(e).reactors.push(a);
    for (const h of d.refs) { const p = part(src.get(h)); if (!p.reactors.includes(a)) p.reactors.push(a); }
    use.push({ e, d });
  }
  const links = [], linked = new Map();   // links: [leader, its note]; linked: each of them → what it was written as
  for (const list of spaces) {
    const here = new Map();
    for (const e of list) if (e._srcH && !here.has(e._srcH) && (e._srcAt ? at(e) === e._srcAt : fp(e) === e._srcFp)) here.set(e._srcH, e);
    for (const e of here.values()) {
      const note = e._dwg?.type === 'LEADER' ? here.get(hk(e._dwg.note)) : null;
      if (note && keptLeader(e)) { links.push([e, note]); linked.set(e, null); linked.set(note, null); }
    }
  }
  let linkId = 0x78000000;
  return {
    /** Whether a leader that goes back as it came points at this text: it stays an MTEXT. */
    isNote: (e) => linked.has(e),
    /** The written entity of `e` gets the handle, dictionary and reactors the association names; a leader or its note a handle of its own. */
    apply(e, out) {
      const p = plan.get(e);
      if (!out[0]) return;
      if (p) {
        out[0].handle = p.handle;
        if (p.extDict) out[0].extDict = p.extDict;
        if (p.reactors.length) out[0].reactors = [...p.reactors];
      }
      if (linked.has(e)) { out[0].handle ||= 'CC' + (linkId++).toString(16).toUpperCase(); linked.set(e, out[0]); }
    },
    finish(model) {
      for (const [e, note] of links) {
        const o = linked.get(e), n = linked.get(note);
        if (o && n && n.type === NOTE[e._dwg.annotType]) { o.annotType = e._dwg.annotType; o.annotation = n.handle; n.reactors = [...(n.reactors || []), o.handle]; }
      }
      const classes = [...(model.classes || [])];
      for (const { e, d } of use) {
        let cls = classes.find((c) => String(c.dxfName).toUpperCase() === 'DIMASSOC');
        if (!cls && d.cls) {
          let num = d.cls.num;
          while (classes.some((c) => c.num === num)) num++;
          classes.push(cls = { ...d.cls, num });
        }
        const a = hk(d.assoc.handle);
        model.objects = [...(model.objects || []),
          { handle: d.dict, owner: e._srcH, reactors: [e._srcH], type: 'DICTIONARY', entries: { ACAD_DIMASSOC: a }, hardOwner: 1, cloning: 1 },
          { ...d.assoc, handle: a, owner: d.dict, reactors: [d.dict], ...(cls ? { typeNum: cls.num } : {}) }];
      }
      if (use.length) model.classes = classes;
      return { kept: use.length, dropped };
    },
  };
}
