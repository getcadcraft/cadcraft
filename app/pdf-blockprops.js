/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — PDF names and dictionary keys; nothing here is read by a person. */
/**
 * pdf-blockprops.js — block attributes as PDF properties (MW.834). DOM-free: tools/cadcraft-test/test-plot-blockprops.mjs runs it in Node.
 *
 *   new BlockMarker(doc)       told by walk.js (the `mark` option) which block reference is being drawn; `.cur` is its record
 *                              { key, name, layer, props: [[tag, value]], parent } or null. plot.js puts it on what it collects.
 *   planStruct(pages)          the file's structure tree from the pages' marked content (PDF 1.7 reference, 14.7 "Logical
 *                              structure" and 14.7.5 "User properties"): one element per block reference, its values as the
 *                              attribute object of the owner UserProperties, and the parent tree (a balanced number tree).
 *   pdfTextString(s)           a PDF text string: plain bytes in PDFDocEncoding when every letter fits, else UTF-16BE with its mark.
 *
 * Attribute values come from files: they are written only as strings inside dictionaries, never into a content stream.
 */
import { attrRows } from './attrs.js';

const FAN = 64;   // kids per node of the number tree and per grouping element

const ids = new WeakMap();
let nextId = 0;
/** An entity's part of a path: its id, or (a block definition's entities have none) a number kept for the object itself. */
const partOf = (e) => {
  if (e.id !== undefined) return String(e.id);
  let n = ids.get(e);
  if (n === undefined) ids.set(e, (n = ++nextId));
  return '~' + n;
};

export class BlockMarker {
  constructor(doc) {
    this.doc = doc;
    this.stack = [];
    this.cur = null;
    this.path = '';
    this.memo = new Map();   // block name → does anything inside it carry attributes
  }
  /** `e` = a block reference, dimension or multileader about to be drawn; `blk` = its definition (references only). */
  enter(e, blk, layer) {
    this.stack.push([this.cur, this.path]);
    this.path += '/' + partOf(e);
    if (e.type !== 'insert' || !blk) return;
    const rows = attrRows(e, blk);
    if (rows.length) this.cur = { key: this.path, name: String(e.block), layer: String(layer), props: rows.map((r) => [r.tag, r.value]), parent: this.cur };
  }
  leave() { [this.cur, this.path] = this.stack.pop(); }
  /** Has a block, somewhere inside it, a reference with attributes? (Such a block is drawn out, not shared: each inner one gets its own mark.) */
  attributed(name, depth = 0) {
    let r = this.memo.get(name);
    if (r !== undefined) return r;
    this.memo.set(name, false);   // a block that contains itself
    const blk = this.doc.blocks.get(name);
    r = !!blk && depth < 16 && (blk.entities || []).some((c) => {
      if (c.type !== 'insert') return false;
      const inner = this.doc.blocks.get(c.block);
      return !!(inner && (inner.attdefs?.length || (c.attrs && Object.keys(c.attrs).length))) || this.attributed(c.block, depth + 1);
    });
    this.memo.set(name, r);
    return r;
  }
}

/** A PDF text string (7.9.2): PDFDocEncoding matches ASCII and, from 0xA1 to 0xFF except 0xAD, Latin-1; anything else is UTF-16BE. The result is pure ASCII. */
export function pdfTextString(s) {
  s = String(s ?? '');
  if (/^[\t\n\r\x20-\x7e\xa1-\xac\xae-\xff]*$/.test(s) && !/^(\xfe\xff|\xef\xbb\xbf)/.test(s)) {   // (those two starts would read as a byte-order mark)
    let out = '';
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      if (c === 0x28 || c === 0x29 || c === 0x5c) out += '\\' + s[i];
      else if (c === 0x0a) out += '\\n';
      else if (c === 0x0d) out += '\\r';
      else if (c === 0x09) out += '\\t';
      else if (c < 0x7f) out += s[i];
      else out += '\\' + c.toString(8).padStart(3, '0');
    }
    return '(' + out + ')';
  }
  let h = 'FEFF';
  for (let i = 0; i < s.length; i++) h += s.charCodeAt(i).toString(16).padStart(4, '0').toUpperCase();
  return '<' + h + '>';
}

/**
 * pages = [{ marks?: [record, …] }] — marks[n] is the block reference whose drawing has marked-content id n on that page (the
 * same record, by key, may have several ids and be on several pages). → null when no page has a mark, else
 * { blocks, count, objects(first, pageRef) → { root, list: [{ n, body }] } } with `count` objects numbered from `first`.
 */
export function planStruct(pages) {
  const elems = new Map(), top = [];
  const elemOf = (rec) => {
    let el = elems.get(rec.key);
    if (!el) {
      elems.set(rec.key, (el = { rec, kids: [], block: true }));
      if (rec.parent) elemOf(rec.parent).kids.push({ elem: el }); else top.push(el);
    }
    return el;
  };
  const perPage = [];   // [page index, [element per marked-content id]]
  pages.forEach((p, page) => {
    if (!p.marks || !p.marks.length) return;
    perPage.push([page, p.marks.map((rec, mcid) => { const el = elemOf(rec); el.kids.push({ page, mcid }); return el; })]);
  });
  if (!perPage.length) return null;

  // grouping elements so that no list of kids is longer than FAN
  const groups = [];
  let level = top;
  while (level.length > FAN) {
    const up = [];
    for (let i = 0; i < level.length; i += FAN) { const g = { kids: level.slice(i, i + FAN).map((elem) => ({ elem })) }; groups.push(g); up.push(g); }
    level = up;
  }
  // the parent tree (7.9.7): leaves of at most FAN pages, then nodes of at most FAN kids
  const nodes = [];
  let tree;
  if (perPage.length <= FAN) { tree = { leaf: perPage }; nodes.push(tree); } else {
    let row = [];
    for (let i = 0; i < perPage.length; i += FAN) { const leaf = perPage.slice(i, i + FAN); row.push({ leaf, lo: leaf[0][0], hi: leaf[leaf.length - 1][0] }); }
    nodes.push(...row);
    while (row.length > FAN) {
      const up = [];
      for (let i = 0; i < row.length; i += FAN) { const kids = row.slice(i, i + FAN); up.push({ kids, lo: kids[0].lo, hi: kids[kids.length - 1].hi }); }
      nodes.push(...up);
      row = up;
    }
    tree = { kids: row };
    nodes.push(tree);
  }

  const all = [...groups, ...elems.values()];
  const count = 1 + all.length + nodes.length;
  return {
    blocks: elems.size, count,
    objects(first, pageRef) {
      const root = first;
      let n = first + 1;
      for (const el of all) el.n = n++;
      for (const t of nodes) t.n = n++;
      const R = (o) => o.n + ' 0 R';
      const parent = new Map();
      for (const el of all) for (const k of el.kids) if (k.elem) parent.set(k.elem, el);
      const list = [];
      list.push({ n: root, body: '<< /Type /StructTreeRoot /K [' + level.map(R).join(' ') + '] /ParentTree ' + R(tree) + ' /ParentTreeNextKey ' + pages.length + ' >>' });
      for (const el of all) {
        const P = ' /P ' + (parent.has(el) ? R(parent.get(el)) : root + ' 0 R');
        const own = el.kids.find((k) => !k.elem), pg = own ? own.page : -1;
        const kids = el.kids.map((k) => (k.elem ? R(k.elem) : k.page === pg ? String(k.mcid) : '<< /Type /MCR /Pg ' + pageRef(k.page) + ' /MCID ' + k.mcid + ' >>'));
        let attr = '';
        if (el.block) {
          const prop = ([name, value]) => '<< /N ' + pdfTextString(name) + ' /V ' + pdfTextString(value) + ' >>';
          attr = ' /A << /O /UserProperties /P [' + [['Block', el.rec.name], ['Layer', el.rec.layer], ...el.rec.props].map(prop).join(' ') + '] >>';
        }
        list.push({ n: el.n, body: '<< /Type /StructElem /S ' + (el.block ? '/Figure' : '/Div') + P + (own ? ' /Pg ' + pageRef(pg) : '') + ' /K [' + kids.join(' ') + ']' + attr + ' >>' });
      }
      const limits = (t) => (t === tree ? '' : '/Limits [' + t.lo + ' ' + t.hi + '] ');
      for (const t of nodes) {
        list.push({ n: t.n, body: t.leaf ? '<< ' + limits(t) + '/Nums [' + t.leaf.map(([page, els]) => page + ' [' + els.map(R).join(' ') + ']').join(' ') + '] >>'
          : '<< ' + limits(t) + '/Kids [' + t.kids.map(R).join(' ') + '] >>' });
      }
      return { root, list };
    },
  };
}
