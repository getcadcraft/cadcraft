/* SPDX-License-Identifier: Apache-2.0 */
/**
 * style-records.js — the drawing's text and dimension styles as a LISP routine sees them: the STYLE and DIMSTYLE records of tblsearch and tblnext
 * (host-cad.js tableList) and the names in the vla- collections (vla-host.js). No DOM.
 */
import { namePairs, I } from './dxflist.js';
import { dimstylePairs } from '../dwg-props.js';
import { styleOf as textStyleOf } from '../textstyles.js';
import { styleOf as dimStyleOf } from '../dimstyles.js';

/** The names in a style table (doc.textStyles, doc.dimStyles): Standard first, which every drawing has. */
export const styleNames = (map) => ['Standard', ...[...map.keys()].filter((n) => !/^standard$/i.test(n))];

/** 40 = the fixed height (0 = ask each time), 41 the width factor, 50 the slant in radians, 3 the font. */
const textRecord = (name, s) => [...namePairs('STYLE', name), [40, s.h], [41, s.wf], [50, s.obl], [71, I(0)], [42, s.h || 2.5], [3, s.font || 'txt'], [4, s.big || '']];

const LATER = new Set([69, 70, 49, 290]);   // groups a DXF has since 2007; 70 is the record's flags here
const whole = (c) => c >= 60 && !(c >= 140 && c <= 149);
/** The group codes a DXF has for the DIM variables. What dimstylePairs leaves out as the usual value is here too: a routine looks each one up with assoc. */
function dimRecord(name, st) {
  const of = new Map([[3, ''], [4, ''], [141, (st.asz || 2.5) / 2], [277, 2], ...dimstylePairs(st).filter(([c]) => !LATER.has(c))]);
  if (of.get(3) === '<>') of.set(3, '');   // no prefix and no suffix
  return [...namePairs('DIMSTYLE', name), ...[...of].map(([c, v]) => [c, typeof v === 'number' && whole(c) ? I(Math.round(v)) : v])];
}

/** { name, pairs } of each style. The pairs are made when they are asked for: a routine that walks the table reads one record at a time. */
export const textStyleRecords = (doc) => styleNames(doc.textStyles).map((name) => ({ name, get pairs() { return textRecord(name, textStyleOf(doc, name)); } }));
export const dimStyleRecords = (doc) => styleNames(doc.dimStyles).map((name) => ({ name, get pairs() { return dimRecord(name, dimStyleOf(doc, name)); } }));
