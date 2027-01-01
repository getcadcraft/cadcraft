/* SPDX-License-Identifier: Apache-2.0 */
/**
 * dxf-names.js — the names in a DXF, before dxf.js readDxf reads the objects. No DOM.
 *
 * Two things a file may do to a name:
 * - Before version 2007 a letter outside the code page is written as an escape: `W\U+00E4nde` is the layer Wände (CadCraft writes every letter
 *   beyond plain ASCII so). The names of layers, blocks, linetypes, text and dimension styles, views and UCSs are decoded, in the tables
 *   and on the objects.
 * - `Walls` and `WALLS` are the same layer and `Chair` and `CHAIR` the same block: a program may write a name in the table one way and on an
 *   object another. CadCraft keeps names as they are typed, so an object would come in on a second layer without the first one's color or
 *   state, and a block reference would not find its block. An object gets the spelling of the LAYER table or the BLOCKS section.
 *
 *   readNames(pairs)         → { layer(name), block(name), plain(name) }   the [code, value] pairs are changed in place; the three give
 *                              the file's own spelling of a layer or a block, and any name decoded
 *   nameModel(model, names)  the same for the drawing model dxf-model.js makes of the text itself (multileaders, pictures, other programs' objects)
 *
 * A name the file holds as it is stays as it is, also when another one differs only in capitals: nothing is merged. So does a name that is
 * in no table.
 */
import { unescapeText } from './dxf-decode.js';

const key = (n) => n.toLowerCase();   // not upper case: that makes "Straße" and "STRASSE" one name

/** A name → the one of `names` it is: the same, or else the first that differs only in capitals; itself when there is none. */
function speller(names, plain) {
  const byKey = new Map(), seen = new Map();
  for (const n of names) { seen.set(n, n); if (!byKey.has(key(n))) byKey.set(key(n), n); }
  return (value) => {
    let got = seen.get(value);
    if (got === undefined) { const n = plain(value), bare = n.trim(); got = seen.get(bare) ?? byKey.get(key(bare)) ?? n; seen.set(value, got); }
    return got;
  };
}

const put = (p, n) => { if (n !== p[1]) p[1] = n; };
const isSection = (pairs, i) => pairs[i][1].trim() === 'SECTION' && pairs[i + 1]?.[0] === 2;   // an entity can be called SECTION too
const NAMED = new Set(['LAYER', 'LTYPE', 'STYLE', 'DIMSTYLE', 'BLOCK_RECORD', 'VIEW', 'UCS']);   // table records whose name (2) is decoded
const BY_BLOCK = new Set(['INSERT', 'DIMENSION', 'ARC_DIMENSION', 'LARGE_RADIAL_DIMENSION', 'ACAD_TABLE']);   // 2 = the block it shows
const BY_DIMSTYLE = new Set(['DIMENSION', 'ARC_DIMENSION', 'LARGE_RADIAL_DIMENSION', 'LEADER', 'TOLERANCE']);   // 3 = its dimension style

export function readNames(pairs) {
  const layers = [], blocks = [];
  let codepage = '', section = '', type = '', named = false;
  const plain = (s) => (s.includes('\\') ? unescapeText(s, codepage) : s);
  // the tables' and the blocks' own names first: a block may be used before it is defined
  for (let i = 0; i < pairs.length; i++) {
    const p = pairs[i], c = p[0];
    if (c === 0) {
      if (isSection(pairs, i)) { section = pairs[++i][1].trim(); type = ''; } else { type = p[1].trim(); if (type === 'ENDSEC') section = ''; }
      named = false;
    } else if (section === 'HEADER') { if (c === 3 && !codepage && pairs[i - 1][1].trim() === '$DWGCODEPAGE') codepage = p[1].trim(); } else if (section === 'TABLES') {
      if (c === 2 && !named && NAMED.has(type)) { put(p, plain(p[1])); named = true; const n = p[1].trim(); if (n && type === 'LAYER') layers.push(n); } else if (c === 6 && type === 'LAYER') put(p, plain(p[1]));
    } else if (section === 'BLOCKS' && type === 'BLOCK') {
      if (c === 2 && !named) { put(p, plain(p[1])); named = true; const n = p[1].trim(); if (n) blocks.push(n); } else if (c === 3) put(p, plain(p[1]));
    }
  }
  const names = { layer: speller(layers, plain), block: speller(blocks, plain), plain };
  let on = false, block = false, style = false, frozen = false;
  for (let i = 0; i < pairs.length; i++) {
    const p = pairs[i], c = p[0];
    if (c === 0) {
      if (isSection(pairs, i)) { const s = pairs[++i][1].trim(); on = s === 'HEADER' || s === 'BLOCKS' || s === 'ENTITIES'; block = style = frozen = false; } else {
        const t = p[1].trim();
        if (t === 'ENDSEC') on = false;
        block = BY_BLOCK.has(t); style = BY_DIMSTYLE.has(t); frozen = t === 'VIEWPORT';
      }
    } else if (!on) continue;
    else if (c === 8 || (c === 1003 && frozen)) put(p, names.layer(p[1]));   // 1003: the layers an R12 viewport has frozen
    else if (c === 2 && block) { put(p, names.block(p[1])); block = false; }
    else if (c === 6 || c === 7 || (c === 3 && style)) put(p, plain(p[1]));   // linetype, text style, dimension style
  }
  return names;
}

export function nameModel(model, names) {
  for (const list of Object.values(model.tables || {})) if (Array.isArray(list)) for (const r of list) if (typeof r?.name === 'string') r.name = names.plain(r.name);
  for (const b of model.blocks || []) {
    b.name = names.plain(b.name);
    for (const e of b.entities || []) {
      if (typeof e.layer === 'string') e.layer = names.layer(e.layer);
      if (typeof e.linetype === 'string') e.linetype = names.plain(e.linetype);
      if (typeof e.style === 'string') e.style = names.plain(e.style);
      if (typeof e.block === 'string') e.block = names.block(e.block);
    }
  }
}
