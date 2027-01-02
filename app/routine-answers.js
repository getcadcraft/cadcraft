/* SPDX-License-Identifier: Apache-2.0 */
/**
 * routine-answers.js — what a LISP routine will answer next, for the few commands whose questions depend on it. DOM-free.
 * `engine.ahead` is set by lisp/host-cad.js for the whole (command …): the values after the one just given.
 *
 *   inRoutine(c, name)     → the command NAME was started by (command …), not typed or picked by a person
 *   nextAnswers(c)         → the values that come, without nil and without one-time object snaps ("_non")
 *   isPoint(a)             → a point: a list of two or three numbers, "3,4", "@5<30", "@", or PAUSE
 *   edgesFirst(answers)    → do these answers of TRIM or EXTEND give the edges first, as in Standard mode?
 *   isYesNo(a)              → Yes or No, as a word or a letter
 *   asName(c, a, name)      → a text that can only be a name here: not "_.LINE", and in a script or a button of command NAME no command's or setting's name
 *   isObjects(a)            → objects, not a number or an option
 *   oldArray(answers)      → are these answers of ARRAY in -ARRAY's order?
 */
import { lookup } from './commands.js';

const SNAP = /^_?(non|none|end|endp|endpoint|mid|midpoint|cen|center|int|intersection|qua|quad|quadrant|nea|near|nearest|per|perp|perpendicular|tan|tangent|nod|node|ins|insertion)$/i;
const num = (v) => typeof v === 'number' || (!!v && typeof v === 'object' && typeof v.i === 'number');
const numeric = (a) => num(a) || (typeof a === 'string' && /^\s*-?\d*\.?\d+\s*$/.test(a));
const option = (a, re) => typeof a === 'string' && re.test(a.replace(/^_/, ''));

export const inRoutine = (c, name) => c.engine.running !== name;
export const nextAnswers = (c) => (c.engine.ahead?.() || []).filter((a) => a !== null && a !== undefined && !(typeof a === 'string' && SNAP.test(a)));
export const isPoint = (a) => (Array.isArray(a) ? a.length >= 2 && a.length <= 3 && a.every(num) : typeof a === 'string' && (a === '\\' || a.trim() === '@' || /^\s*[@#*]?\s*-?[\d.][^<,]*[,<]/.test(a)));
export const isYesNo = (a) => option(a, /^(Y|YES|N|NO)$/i);
export const asName = (c, a, name) => typeof a === 'string' && !/^_?[._]/.test(a) && (inRoutine(c, name) || a === '' || !(lookup(a) || c.engine.variableCommand?.(a)));
const pickAt = (a) => isPoint(a) || (Array.isArray(a) && isPoint(a[1]));

/** Do these answers, after the edges and their "", go on with a piece, a way to choose pieces, or a setting? Otherwise the next command has begun: "C" alone may be CIRCLE. */
const pieces = ([a, b, d]) => a !== undefined && (typeof a !== 'string' || isPoint(a)
  || (option(a, /^(F|FENCE|C|CROSSING)$/i) && isPoint(b) && isPoint(d))
  || (option(a, /^(E|EDGE)$/i) && option(b, /^(E|EXTEND|N|NO|NOEXTEND)$/i)) || (option(a, /^(P|PROJECT)$/i) && option(b, /^(N|NONE|U|UCS|V|VIEW)$/i))
  || (option(a, /^(R|ERASE)$/i) && (isPoint(b) || (b !== undefined && typeof b !== 'string'))));

/** `edges "" objects ""`, or `"" objects ""` for every object as an edge; an edge named without a point (an ename, a selection set) is never what is trimmed. */
export function edgesFirst(answers) {
  const [first] = answers;
  if (!answers.length || option(first, /^(T|CUT.*|B|BOU.*|O|MODE|E|EDGE|R|ERASE|U|UNDO|\\)$/i)) return false;
  let end = 0;   // the "" that ends the first list; a fence has a "" of its own
  while (end < answers.length && answers[end] !== '') {
    if (!option(answers[end], /^F(ENCE)?$/i)) { end++; continue; }
    const close = answers.indexOf('', end + 1);
    if (close < 0) return false;
    end = close + 1;
  }
  return (end === 0) || pieces(answers.slice(end + 1)) || (!pickAt(first) && typeof first !== 'string');
}

/** Objects given as such: an entity name, a selection set, a pick, or the word ALL. */
export const isObjects = (a) => a !== undefined && !num(a) && (typeof a !== 'string' || isPoint(a) || option(a, /^(ALL|LAST|PREVIOUS|WINDOW|CROSSING|WP|CP)$/i));

/** What follows the objects: "_R" rows, or "_P" center items. */
export function oldArray(answers) {
  const [type, a, b] = answers;
  return option(type, /^R(EC.*)?$/i) ? numeric(a) : option(type, /^P(O.*)?$/i) && isPoint(a) && numeric(b);
}
