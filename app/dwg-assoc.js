/* SPDX-License-Identifier: Apache-2.0 */
/**
 * dwg-assoc.js — another program's dimension associations (DIMASSOC objects) carried from a DWG that was opened to the DWG
 * that is saved (s-3255). CadCraft does not read what is inside them: the object goes back bit for bit (dwg/passthrough.js),
 * its handle references pointed at the written dimension and objects. No DOM.
 *
 *   readAssoc(db)                 → { tag(entity, one) } called once per converted object on opening
 *   assocSave(objects)            → { apply(entity, out), finish(model) → { kept, dropped } } for one Save
 *
 * A dimension keeps its association only while the dimension and every object it measures are as they were opened (moving
 * them in CadCraft would leave the other program's record wrong) and the file is saved in a version that holds the data
 * (R2000–R2004 among themselves, R2007 on among themselves).
 */
import { rawUsable } from './dwg/raw-usable.js';   // PERF.51: not the writers

const hk = (h) => (h === undefined || h === null ? '' : String(h).toUpperCase().replace(/^0+(?=.)/, ''));
const SKIP = new Set(['id', 'key', 'layer', 'color', 'lt', 'lw', 'lts', 'tr', 'xrec', 'handle', 'group']);
/** What an object is and where: layer, colour and the like may change without breaking a measurement. */
const fp = (o) => JSON.stringify(Object.keys(o).filter((k) => k[0] !== '_' && !SKIP.has(k)).sort().map((k) => [k, o[k]]),
  (k, v) => (typeof v === 'number' && Number.isFinite(v) ? +v.toPrecision(11) : v));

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
  return {
    tag(e, one) {
      if (!refs.size || !one || typeof one !== 'object') return;
      const h = hk(e.handle);
      if (!refs.has(h)) return;
      one._srcH = h; one._srcFp = fp(one);
      const d = dims.get(h);
      if (d) one._assocDwg = d;
    },
  };
}

export function assocSave(entities, version) {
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
  return {
    /** The written entity of `e` gets the handle, dictionary and reactors the association names. */
    apply(e, out) {
      const p = plan.get(e);
      if (!p || !out[0]) return;
      out[0].handle = p.handle;
      if (p.extDict) out[0].extDict = p.extDict;
      if (p.reactors.length) out[0].reactors = [...p.reactors];
    },
    finish(model) {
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
