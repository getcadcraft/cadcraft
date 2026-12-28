/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — file-format reader. */
/**
 * docx-read.js — MW.1667: a text document (.docx) → an ordered list of blocks (no DOM; tools/cadcraft-test/test-docx-in.mjs runs it in Node).
 *
 *   readDocx(bytes) → { blocks, headers, footers, footnotes, textboxes, counts, bodyPt, font, textWidthMm }   (Error('docx.…') on refusal)
 *
 * blocks:
 *   { type: 'para', runs: [{ text, b, i, u, k, size (pt), color ('#rrggbb' | null), font, va: 'super' | 'sub' | null }],
 *     align: 'left' | 'center' | 'right', left (mm), first (mm, negative = hanging), heading (0 = none), list: null | { level, label },
 *     before (mm), after (mm) }
 *   { type: 'table', cols: [mm], rows: [[cell | null]], merges: [[r0, c0, r1, c1]], header: bool }   cell = { paras, align, fill }
 *   { type: 'picture', bytes, name, w (mm), h (mm), cropped }
 *   { type: 'pagebreak' }
 * Styles resolve as: document defaults, paragraph style, numbering (indents), character style, direct formatting.
 */
import { unzip } from './cvt2d/zip.js';
import { parseXml, kid, kids, num } from './cvt2d/xml.js';

export const MAX_FILE = 100 * 1024 * 1024;
export const LIMITS = Object.freeze({ blocks: 20000, chars: 2000000, pictures: 500, part: 40 * 1024 * 1024, rows: 2000, cols: 200, depth: 40 });
const err = (code) => new Error('docx.' + code);
const TWIP = 25.4 / 1440, EMU = 1 / 36000;

/** Does this look like a text document by its first bytes? (a zip, or an encrypted container) */
export const looksZip = (b) => b.length > 3 && b[0] === 0x50 && b[1] === 0x4b;
const isCfb = (b) => b.length > 8 && b[0] === 0xd0 && b[1] === 0xcf && b[2] === 0x11 && b[3] === 0xe0;

const on = (node) => !!node && !['0', 'false', 'off', 'none'].includes(String(node.attrs.val ?? '1').toLowerCase());
const hex = (v) => (/^[0-9a-f]{6}$/i.test(v || '') ? '#' + v.toLowerCase() : null);

/** Run properties of an rPr element → only what it says. */
function runProps(r, theme) {
  const o = {};
  if (!r) return o;
  for (const c of r.children) {
    switch (c.name) {
      case 'b': o.b = on(c); break;
      case 'i': o.i = on(c); break;
      case 'u': o.u = on(c); break;
      case 'strike': case 'dstrike': o.k = on(c); break;
      case 'sz': { const s = num(c.attrs.val) / 2; if (s > 0 && s < 2000) o.size = s; break; }
      case 'color': o.color = c.attrs.val && c.attrs.val.toLowerCase() !== '000000' ? hex(c.attrs.val) : null; break;
      case 'vertAlign': o.va = c.attrs.val === 'superscript' ? 'super' : c.attrs.val === 'subscript' ? 'sub' : null; break;
      case 'rFonts': {
        const th = c.attrs.asciiTheme || c.attrs.hAnsiTheme;
        const f = c.attrs.ascii || c.attrs.hAnsi || (th ? theme[/^major/i.test(th) ? 'major' : 'minor'] : null) || c.attrs.cs;
        if (f) o.font = f;
        break;
      }
      case 'vanish': o.hidden = on(c); break;
      case 'caps': o.caps = on(c); break;
      default: break;
    }
  }
  return o;
}
/** Paragraph properties of a pPr element → only what it says. */
function paraProps(p) {
  const o = {};
  if (!p) return o;
  for (const c of p.children) {
    switch (c.name) {
      case 'jc': { const v = c.attrs.val; o.align = v === 'center' ? 'center' : v === 'right' || v === 'end' ? 'right' : 'left'; o.justified = v === 'both' || v === 'distribute'; break; }
      case 'ind': {
        const l = c.attrs.left ?? c.attrs.start;
        if (l !== undefined) o.left = num(l) * TWIP;
        if (c.attrs.hanging !== undefined) o.first = -num(c.attrs.hanging) * TWIP;
        else if (c.attrs.firstLine !== undefined) o.first = num(c.attrs.firstLine) * TWIP;
        break;
      }
      case 'spacing': {
        if (c.attrs.before !== undefined) o.before = num(c.attrs.before) * TWIP;
        if (c.attrs.after !== undefined) o.after = num(c.attrs.after) * TWIP;
        break;
      }
      case 'numPr': {
        const id = kid(c, 'numId')?.attrs.val, lvl = kid(c, 'ilvl')?.attrs.val;
        if (id !== undefined) o.numId = String(id);
        if (lvl !== undefined) o.ilvl = Math.max(0, Math.min(8, num(lvl) | 0));
        break;
      }
      case 'outlineLvl': { const v = num(c.attrs.val, 9); o.outline = v < 9 ? v + 1 : 0; break; }
      case 'pageBreakBefore': o.pageBreak = on(c); break;
      default: break;
    }
  }
  return o;
}

function readStyles(root, theme) {
  const styles = new Map(); let defPara = null;
  const d = root ? kid(root, 'docDefaults') : null;
  const defR = runProps(d && kid(kid(d, 'rPrDefault') || d, 'rPr'), theme), defP = paraProps(d && kid(kid(d, 'pPrDefault') || d, 'pPr'));
  for (const s of root ? kids(root, 'style') : []) {
    const id = s.attrs.styleId; if (!id) continue;
    const name = kid(s, 'name')?.attrs.val || id;
    styles.set(id, { id, name, type: s.attrs.type, based: kid(s, 'basedOn')?.attrs.val, r: runProps(kid(s, 'rPr'), theme), p: paraProps(kid(s, 'pPr')) });
    if (s.attrs.type === 'paragraph' && ['1', 'true'].includes(s.attrs.default)) defPara = id;
  }
  const cache = new Map();
  const chain = (id) => {
    if (!id) return { r: {}, p: {}, name: '' };
    if (cache.has(id)) return cache.get(id);
    const seen = new Set(), list = [];
    for (let s = styles.get(id); s && !seen.has(s.id) && list.length < LIMITS.depth; s = styles.get(s.based)) { seen.add(s.id); list.unshift(s); }
    const out = { r: {}, p: {}, name: styles.get(id)?.name || '' };
    for (const s of list) { Object.assign(out.r, s.r); Object.assign(out.p, s.p); }
    cache.set(id, out);
    return out;
  };
  return { defR, defP, defPara, chain, styles };
}

function readNumbering(root) {
  const abs = new Map(), nums = new Map();
  const lvlOf = (l) => ({
    start: num(kid(l, 'start')?.attrs.val, 1),
    fmt: kid(l, 'numFmt')?.attrs.val || kid(kid(kid(l, 'AlternateContent') || l, 'Choice') || l, 'numFmt')?.attrs.val || 'decimal',
    text: kid(l, 'lvlText')?.attrs.val ?? '',
    legal: on(kid(l, 'isLgl')),
    restart: kid(l, 'lvlRestart') ? num(kid(l, 'lvlRestart').attrs.val) : null,
    p: paraProps(kid(l, 'pPr')),
  });
  for (const a of root ? kids(root, 'abstractNum') : []) {
    const levels = [];
    for (const l of kids(a, 'lvl')) levels[num(l.attrs.ilvl) | 0] = lvlOf(l);
    abs.set(a.attrs.abstractNumId, { levels, styleLink: kid(a, 'styleLink')?.attrs.val, numStyleLink: kid(a, 'numStyleLink')?.attrs.val });
  }
  for (const n of root ? kids(root, 'num') : []) {
    const over = [];
    for (const o of kids(n, 'lvlOverride')) {
      const l = num(o.attrs.ilvl) | 0, so = kid(o, 'startOverride'), lv = kid(o, 'lvl');
      over[l] = { start: so ? num(so.attrs.val, 1) : null, lvl: lv ? lvlOf(lv) : null };
    }
    nums.set(n.attrs.numId, { abs: kid(n, 'abstractNumId')?.attrs.val, over });
  }
  // an abstract list that only points at a list style takes that style's levels
  for (const a of abs.values()) {
    if (!a.numStyleLink || a.levels.length) continue;
    const real = [...abs.values()].find((b) => b.styleLink === a.numStyleLink && b.levels.length);
    if (real) a.levels = real.levels;
  }
  return { abs, nums };
}

const ROMAN = [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']];
const roman = (n) => { let s = ''; for (const [v, r] of ROMAN) while (n >= v) { s += r; n -= v; } return s; };
const letters = (n) => String.fromCharCode(97 + ((n - 1) % 26)).repeat(Math.min(8, Math.floor((n - 1) / 26) + 1));
export function formatNumber(n, fmt) {
  if (n < 0 || n > 100000) n = 1;
  switch (fmt) {
    case 'upperLetter': return n ? letters(n).toUpperCase() : '';
    case 'lowerLetter': return n ? letters(n) : '';
    case 'upperRoman': return n < 4000 ? roman(n).toUpperCase() : String(n);
    case 'lowerRoman': return n < 4000 ? roman(n) : String(n);
    case 'decimalZero': return n < 10 ? '0' + n : String(n);
    default: return String(n);
  }
}
const bulletChar = (s) => {
  const c = String(s || '').charCodeAt(0);
  if (!s || c === 0xf0b7) return '\u2022';
  if (c === 0xf0a7) return '\u25aa';
  if (c >= 0xe000 && c <= 0xf8ff) return '\u2022';
  return String(s).slice(0, 4);
};

/** The counters of every list, advanced paragraph by paragraph. → label(numId, ilvl) → { label, p } | null */
function listCounter(numbering) {
  const state = new Map(), started = new Set();
  return (numId, ilvl) => {
    const n = numbering.nums.get(numId); if (!n || numId === '0') return null;
    const a = numbering.abs.get(n.abs); if (!a) return null;
    const levelAt = (l) => n.over[l]?.lvl || a.levels[l];
    const lv = levelAt(ilvl); if (!lv) return null;
    let c = state.get(n.abs); if (!c) state.set(n.abs, (c = []));
    const key = numId + ':' + ilvl;
    if (!started.has(key)) { started.add(key); if (n.over[ilvl]?.start !== null && n.over[ilvl]?.start !== undefined) c[ilvl] = n.over[ilvl].start - 1; }
    c[ilvl] = (c[ilvl] ?? (n.over[ilvl]?.start ?? lv.start) - 1) + 1;
    for (let l = ilvl + 1; l < 9; l++) { const r = levelAt(l)?.restart; if (r === 0) continue; if (r === null || r === undefined || r > ilvl) c[l] = undefined; }
    if (lv.fmt === 'bullet') return { label: bulletChar(lv.text), p: lv.p };
    if (lv.fmt === 'none') return { label: lv.text.replace(/%\d/g, ''), p: lv.p };
    const label = lv.text.replace(/%([1-9])/g, (m, d) => {
      const l = +d - 1, other = levelAt(l);
      const v = c[l] ?? other?.start ?? 1;
      return formatNumber(v, lv.legal ? 'decimal' : other?.fmt || 'decimal');
    });
    return { label, p: lv.p };
  };
}

function readRels(root) {
  const m = new Map();
  for (const r of root ? kids(root, 'Relationship') : []) m.set(r.attrs.Id, { target: r.attrs.Target || '', external: r.attrs.TargetMode === 'External' });
  return m;
}
/** A relationship target of a part in word/ → the zip entry name. */
function partName(target) {
  const parts = (target.startsWith('/') ? target.slice(1) : 'word/' + target).split('/'), out = [];
  for (const p of parts) if (p === '..') out.pop(); else if (p !== '.' && p) out.push(p);
  return out.join('/');
}

async function openZip(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  if (b.length > MAX_FILE) throw err('big');
  if (isCfb(b)) throw err('password');   // an encrypted document is a compound file; so is the old .doc format
  if (!looksZip(b)) throw err('not_docx');
  try { return unzip(b); } catch { throw err('damaged'); }
}

export async function readDocx(bytes) {
  const zip = await openZip(bytes);
  if (!zip.has('word/document.xml')) throw err('not_docx');
  const counts = { paragraphs: 0, tables: 0, pictures: 0, headers: 0, footers: 0, footnotes: 0, textboxes: 0, equations: 0, charts: 0, diagrams: 0, objects: 0, comments: 0, deleted: 0, justified: 0, cropped: 0, nested: 0, unread: 0, cut: 0 };
  let chars = 0, nblocks = 0;
  const entryBytes = async (name) => {
    const e = zip.get(name); if (!e) return null;
    if (e.size > LIMITS.part) throw err('big');
    try { const d = await e.bytes(); if (d.length !== e.size) throw err('damaged'); return d; } catch (x) { throw /^docx\./.test(x.message) ? x : err('damaged'); }
  };
  const xmlOf = async (name) => {
    const d = await entryBytes(name); if (!d) return null;
    // the XML reader drops all-blank text: a run that holds only spaces keeps them as character references
    const s = new TextDecoder('utf-8').decode(d).replace(/(<w:t\b[^>]*(?<!\/)>)(\s+)(<\/w:t>)/g, (m, a, sp, z) => a + '&#32;'.repeat(sp.length) + z);
    if (!/>\s*$/.test(s)) throw err('damaged');
    try { return parseXml(s); } catch { throw err('damaged'); }
  };
  const docXml = await xmlOf('word/document.xml');
  const body = docXml && kid(docXml, 'body');
  if (!body) throw err('damaged');
  const themeXml = await xmlOf('word/theme/theme1.xml');
  const theme = {};
  if (themeXml) {
    const fs = kid(kid(themeXml, 'themeElements') || themeXml, 'fontScheme');
    for (const k of ['major', 'minor']) theme[k] = fs && kid(kid(fs, k + 'Font') || fs, 'latin')?.attrs.typeface;
  }
  const styles = readStyles(await xmlOf('word/styles.xml'), theme);
  const numbering = readNumbering(await xmlOf('word/numbering.xml'));
  const nextLabel = listCounter(numbering);
  const media = new Map();
  const picturesWanted = [];
  const textboxes = [];
  const noteRefs = [];

  const relsOf = async (part) => readRels(await xmlOf(part.replace(/([^/]*)$/, '_rels/$1.rels')));
  const docRels = await relsOf('word/document.xml');

  const push = (list, block) => { if (++nblocks > LIMITS.blocks) { counts.cut++; return; } list.push(block); };

  /** Children of a container, with the wrappers that only group (content controls, smart tags, alternate content) opened. */
  function* flat(node, depth = 0) {
    for (const c of node.children) {
      if (depth > LIMITS.depth) return;
      if (c.name === 'sdt') { const x = kid(c, 'sdtContent'); if (x) yield* flat(x, depth + 1); }
      else if (c.name === 'smartTag' || c.name === 'customXml' || c.name === 'hyperlink' || c.name === 'fldSimple' || c.name === 'ins' || c.name === 'moveTo' || c.name === 'sdtContent' || c.name === 'dir' || c.name === 'bdo') yield* flat(c, depth + 1);
      else if (c.name === 'AlternateContent') { const x = kid(c, 'Choice') || kid(c, 'Fallback'); if (x) yield* flat(x, depth + 1); }
      else if (c.name === 'del' || c.name === 'moveFrom') { if (c.children.length) counts.deleted++; }
      else yield c;
    }
  }

  /** A drawing or a VML picture inside a run → pictures, text boxes, charts. */
  async function drawing(node, rels, out, depth) {
    const found = [];
    const scan = (n, size, d) => {
      if (d > LIMITS.depth) return;
      if (n.name === 'AlternateContent') { const x = kid(n, 'Choice') || kid(n, 'Fallback'); if (x) scan(x, size, d + 1); return; }
      if (n.name === 'inline' || n.name === 'anchor') { const e = kid(n, 'extent'); if (e) size = { w: num(e.attrs.cx) * EMU, h: num(e.attrs.cy) * EMU }; }
      if ((n.name === 'shape' || n.name === 'rect') && n.attrs.style) {
        const get = (k) => { const m = new RegExp('(?:^|;)\\s*' + k + ':\\s*([\\d.]+)(pt|in|mm|cm|px)?').exec(n.attrs.style); return m ? +m[1] * ({ in: 25.4, mm: 1, cm: 10, px: 25.4 / 96 }[m[2]] || 25.4 / 72) : 0; };
        if (get('width') > 0) size = { w: get('width'), h: get('height') };
      }
      if (n.name === 'txbxContent') { found.push({ box: n }); return; }
      if (n.name === 'blip' || n.name === 'imagedata') { const id = n.attrs.embed || n.attrs.id; if (id) found.push({ id, size, crop: false }); }
      if (n.name === 'srcRect' && ['l', 't', 'r', 'b'].some((k) => num(n.attrs[k]) > 0) && found.length) found[found.length - 1].crop = true;
      if (n.name === 'chart') counts.charts++;
      if (n.name === 'relIds') counts.diagrams++;
      for (const c of n.children) scan(c, size, d + 1);
    };
    scan(node, null, 0);
    for (const f of found) {
      if (f.box) {
        counts.textboxes++;
        if (depth < 3) textboxes.push(...(await blocksOf(f.box, rels, depth + 1)));
        continue;
      }
      const rel = rels.get(f.id);
      if (!rel || rel.external) { counts.unread++; continue; }
      const name = partName(rel.target);
      if (!zip.has(name) || picturesWanted.length >= LIMITS.pictures) { counts.unread++; continue; }
      const pic = { type: 'picture', part: name, name: name.split('/').pop(), w: f.size?.w > 0 ? f.size.w : 0, h: f.size?.h > 0 ? f.size.h : 0, cropped: f.crop };
      if (f.crop) counts.cropped++;
      counts.pictures++;
      picturesWanted.push(pic);
      out.push(pic);
    }
  }

  /** One paragraph → blocks pushed on `list`. */
  async function paragraph(p, rels, list, depth) {
    const pPr = kid(p, 'pPr');
    const direct = paraProps(pPr);
    const styleId = kid(pPr || p, 'pStyle')?.attrs.val || styles.defPara;
    const st = styles.chain(styleId);
    const numId = direct.numId ?? st.p.numId, ilvl = direct.ilvl ?? st.p.ilvl ?? 0;
    const lst = numId !== undefined ? nextLabel(numId, ilvl) : null;
    const pp = { ...styles.defP, ...st.p, ...(lst?.p || {}), ...direct };
    const hm = /^heading ([1-9])$/i.exec(st.name);
    const heading = hm ? +hm[1] : pp.outline || 0;
    const base = { ...styles.defR, ...st.r };
    const markR = { ...base, ...runProps(kid(pPr || p, 'rPr'), theme) };
    let runs = [];
    const segments = [];   // runs, then what interrupts them (picture, page break)
    const flush = () => { if (runs.length) segments.push({ runs }); runs = []; };
    const add = (text, rp) => {
      if (!text || rp.hidden) return;
      chars += text.length;
      if (chars > LIMITS.chars) { counts.cut++; return; }
      runs.push({ text: rp.caps ? text.toUpperCase() : text, b: !!rp.b, i: !!rp.i, u: !!rp.u, k: !!rp.k, size: rp.size || 10, color: rp.color || null, font: rp.font || null, va: rp.va || null });
    };
    async function walk(node, d) {
      for (const c of flat(node, d)) {
        if (c.name === 'r') {
          const rPr = kid(c, 'rPr');
          const cs = rPr && kid(rPr, 'rStyle')?.attrs.val;
          const rp = { ...base, ...(cs ? styles.chain(cs).r : {}), ...runProps(rPr, theme) };
          for (const x of flat(c, d + 1)) {
            if (x.name === 't') add(x.text.replace(/[\r\n]+/g, ' '), rp);
            else if (x.name === 'tab') add('\t', rp);
            else if (x.name === 'br' || x.name === 'cr') { if (x.attrs.type === 'page' || x.attrs.type === 'column') { flush(); segments.push({ type: 'pagebreak' }); } else add('\n', rp); }
            else if (x.name === 'noBreakHyphen') add('-', rp);
            else if (x.name === 'sym') { const code = parseInt(x.attrs.char, 16); add(code >= 0xf000 ? '\u2022' : code > 31 ? String.fromCodePoint(code) : '', rp); }
            else if (x.name === 'footnoteReference' || x.name === 'endnoteReference') {
              noteRefs.push({ kind: x.name[0] === 'f' ? 'footnotes' : 'endnotes', id: x.attrs.id });
              add(String(noteRefs.length), { ...rp, va: 'super' });
            } else if (x.name === 'commentReference') counts.comments++;
            else if (x.name === 'object') counts.objects++;
            else if (x.name === 'drawing' || x.name === 'pict') { const pics = []; await drawing(x, rels, pics, depth); if (pics.length) { flush(); segments.push(...pics); } }
          }
        } else if (c.name === 'oMath' || c.name === 'oMathPara') counts.equations++;
      }
    }
    await walk(p, 0);
    flush();
    if (pp.pageBreak && list.length) push(list, { type: 'pagebreak' });
    if (pp.justified) counts.justified++;
    const para = {
      type: 'para', align: pp.align || 'left', left: pp.left || 0, first: pp.first || 0, heading, list: lst ? { level: ilvl, label: lst.label } : null,
      before: pp.before || 0, after: pp.after || 0,
    };
    if (!segments.length) {
      if (!lst) push(list, { ...para, runs: [], size: markR.size || 10 });
    }
    let first = true;
    for (const s of segments) {
      if (s.runs) {
        counts.paragraphs++;
        push(list, { ...para, runs: s.runs, ...(first ? {} : { list: null, first: 0 }) });
        first = false;
      } else push(list, s);
    }
    if (lst && !segments.some((s) => s.runs)) push(list, { ...para, runs: [], size: markR.size || 10 });
    const sect = pPr && kid(pPr, 'sectPr');
    if (sect && kid(sect, 'type')?.attrs.val !== 'continuous') push(list, { type: 'pagebreak' });
  }

  async function table(tbl, rels, list, depth) {
    const grid = kids(kid(tbl, 'tblGrid') || { children: [] }, 'gridCol').map((g) => num(g.attrs.w) * TWIP);
    const rows = [], vstart = [], merges = [];
    let ncols = Math.min(grid.length, LIMITS.cols), header = false;
    const trs = [...flat(tbl)].filter((c) => c.name === 'tr');
    for (const tr of trs) {
      if (rows.length >= LIMITS.rows) { counts.cut++; break; }
      const r = rows.length, row = [];
      const trPr = kid(tr, 'trPr');
      if (r === 0 && trPr && kid(trPr, 'tblHeader')) header = on(kid(trPr, 'tblHeader'));
      let c = trPr ? Math.max(0, num(kid(trPr, 'gridBefore')?.attrs.val) | 0) : 0;
      for (const tc of [...flat(tr)].filter((x) => x.name === 'tc')) {
        if (c >= LIMITS.cols) { counts.cut++; break; }
        const tcPr = kid(tc, 'tcPr');
        const span = Math.max(1, Math.min(LIMITS.cols - c, num(tcPr && kid(tcPr, 'gridSpan')?.attrs.val, 1) | 0));
        const vm = tcPr && kid(tcPr, 'vMerge'), hm = tcPr && kid(tcPr, 'hMerge');
        if (vm && vm.attrs.val !== 'restart' && vstart[c] !== undefined) merges[vstart[c]][2] = r;
        else if (hm && hm.attrs.val !== 'restart' && c > 0) {
          const prev = merges.find((m) => m[0] === r && m[3] === c - 1);
          if (prev) prev[3] = c + span - 1; else merges.push([r, c - 1, r, c + span - 1]);
        } else {
          const content = await blocksOf(tc, rels, depth + 1);
          const paras = [];
          for (const b of content) {
            if (b.type === 'para') paras.push(b);
            else if (b.type === 'table') { counts.nested++; for (const x of b.rows.flat()) if (x) paras.push(...x.paras); }
            else if (b.type === 'picture') (row.pictures ||= []).push(b);
          }
          const fill = hex(tcPr && kid(tcPr, 'shd')?.attrs.fill);
          row[c] = { paras, align: paras.find((x) => x.runs.length)?.align || 'left', fill };
          if (vm) { vstart[c] = merges.length; merges.push([r, c, r, c + span - 1]); }
          else { vstart[c] = undefined; if (span > 1) merges.push([r, c, r, c + span - 1]); }
        }
        c += span;
      }
      ncols = Math.max(ncols, c);
      rows.push(row);
    }
    if (!rows.length || !ncols) return;
    const known = grid.filter((w) => w > 0), avg = known.length ? known.reduce((a, b) => a + b, 0) / known.length : 25;
    const cols = Array.from({ length: ncols }, (_, i) => grid[i] || avg);
    const out = rows.map((row) => Array.from({ length: ncols }, (_, i) => row[i] || null));
    counts.tables++;
    push(list, { type: 'table', cols, rows: out, merges: merges.filter((m) => m[2] > m[0] || m[3] > m[1]), header });
    for (const row of rows) for (const pic of row.pictures || []) push(list, pic);
  }

  async function blocksOf(node, rels, depth = 0) {
    const list = [];
    if (depth > 8) return list;
    for (const c of flat(node)) {
      if (nblocks > LIMITS.blocks) break;
      if (c.name === 'p') await paragraph(c, rels, list, depth);
      else if (c.name === 'tbl') await table(c, rels, list, depth);
      else if (c.name === 'oMathPara' || c.name === 'oMath') counts.equations++;
    }
    return list;
  }

  const blocks = await blocksOf(body, docRels);

  // headers and footers: every section's, each part once
  const headers = [], footers = [];
  const sects = [];
  for (const c of body.children) { if (c.name === 'sectPr') sects.push(c); else if (c.name === 'p') { const s = kid(kid(c, 'pPr') || c, 'sectPr'); if (s) sects.push(s); } }
  const seenParts = new Set();
  for (const s of sects) for (const ref of s.children) {
    if (ref.name !== 'headerReference' && ref.name !== 'footerReference') continue;
    const rel = docRels.get(ref.attrs.id); if (!rel || rel.external) continue;
    const name = partName(rel.target); if (seenParts.has(name)) continue;
    seenParts.add(name);
    const x = await xmlOf(name); if (!x) continue;
    const got = await blocksOf(x, await relsOf(name));
    if (!got.some((b) => b.type !== 'para' || b.runs.length)) continue;
    const head = ref.name === 'headerReference';
    (head ? headers : footers).push(...got);
    counts[head ? 'headers' : 'footers']++;
  }

  // footnotes and endnotes, in the order the text refers to them
  const footnotes = [];
  const noteParts = {};
  for (let i = 0; i < noteRefs.length && i < 2000; i++) {
    const { kind, id } = noteRefs[i];
    if (!(kind in noteParts)) { const x = await xmlOf('word/' + kind + '.xml'); noteParts[kind] = x ? { x, rels: await relsOf('word/' + kind + '.xml') } : null; }
    const part = noteParts[kind]; if (!part) continue;
    const note = part.x.children.find((n) => n.attrs.id === id && !n.attrs.type);
    if (!note) continue;
    const got = await blocksOf(note, part.rels);
    const firstPara = got.find((b) => b.type === 'para' && b.runs.length);
    if (firstPara) firstPara.list = { level: 0, label: String(i + 1) + '.' };
    footnotes.push(...got);
    counts.footnotes++;
  }

  // the picture bytes (read last: each part once)
  for (const p of picturesWanted) {
    let d = media.get(p.part);
    if (d === undefined) { d = await entryBytes(p.part).catch(() => null); media.set(p.part, d); }
    p.bytes = d;
    delete p.part;
  }

  // the size of most of the text is the body size; its font the document's font
  const sizes = new Map(), fonts = new Map();
  for (const b of blocks) {
    const rs = b.type === 'para' ? b.runs : b.type === 'table' ? b.rows.flat().flatMap((c) => c?.paras.flatMap((p) => p.runs) || []) : [];
    for (const r of rs) { sizes.set(r.size, (sizes.get(r.size) || 0) + r.text.length); if (r.font) fonts.set(r.font, (fonts.get(r.font) || 0) + r.text.length); }
  }
  const top = (m, d) => [...m.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? d;
  const bodyPt = top(sizes, styles.defR.size || 10), font = top(fonts, styles.defR.font || null);

  const sect = kid(body, 'sectPr') || sects[sects.length - 1];
  const pg = sect && kid(sect, 'pgSz'), mar = sect && kid(sect, 'pgMar');
  let textWidthMm = pg ? (num(pg.attrs.w) - num(mar?.attrs.left ?? mar?.attrs.start) - num(mar?.attrs.right ?? mar?.attrs.end)) * TWIP : 0;
  if (!(textWidthMm > 10 && textWidthMm < 5000)) textWidthMm = 165;

  counts.paragraphs = blocks.filter((b) => b.type === 'para' && b.runs.length).length;   // the text's own (cells, headers and notes are counted by their kind)
  return { blocks, headers, footers, footnotes, textboxes, counts, bodyPt, font, textWidthMm };
}
