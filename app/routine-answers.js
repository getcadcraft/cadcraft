/* SPDX-License-Identifier: Apache-2.0 */
/**
 * routine-answers.js — what a LISP routine will answer next, for the few commands whose questions depend on it. DOM-free.
 * `engine.ahead` is set by lisp/host-cad.js for the whole (command …): the values after the one just given.
 *
 *   inRoutine(c, name)     → the command NAME was started by (command …), not typed or picked by a person
 *   nextAnswers(c)         → the values that come, without nil and without one-time object snaps ("_non")
 *   isPoint(a)             → a point: a list of two or three numbers, "3,4", "@5<30", "@", or PAUSE
 *   edgesFirst(answers)    → do these answers of TRIM or EXTEND give the edges first, as in Standard mode?
 *   oldArray(answers)      → are these answers of ARRAY in -ARRAY's order?
 */
const SNAP = /^_?(non|none|end|endp|endpoint|mid|midpoint|cen|center|int|intersection|qua|quad|quadrant|nea|near|nearest|per|perp|perpendicular|tan|tangent|nod|node|ins|insertion)$/i;
const num = (v) => typeof v === 'number' || (!!v && typeof v === 'object' && typeof v.i === 'number');
const numeric = (a) => num(a) || (typeof a === 'string' && /^\s*-?\d*\.?\d+\s*$/.test(a));
const option = (a, re) => typeof a === 'string' && re.test(a.replace(/^_/, ''));

export const inRoutine = (c, name) => c.engine.running !== name;
export const nextAnswers = (c) => (c.engine.ahead?.() || []).filter((a) => a !== null && a !== undefined && !(typeof a === 'string' && SNAP.test(a)));
export const isPoint = (a) => (Array.isArray(a) ? a.length >= 2 && a.length <= 3 && a.every(num) : typeof a === 'string' && (a === '\\' || a.trim() === '@' || /^\s*[@#*]?\s*-?[\d.][^<,]*[,<]/.test(a)));
const pickAt = (a) => isPoint(a) || (Array.isArray(a) && isPoint(a[1]));

/** After the edges and their "": a piece, a way to choose pieces, or a setting. Anything else is the next command. */
const piece = (a) => a !== undefined && (typeof a !== 'string' || isPoint(a) || option(a, /^(F|FENCE|C|CROSSING|P|PROJECT|E|EDGE|R|ERASE|U|UNDO)$/i));

/** `edges "" objects ""`, or `"" objects ""` for every object as an edge; an edge named without a point (an ename, a selection set) is never what is trimmed. */
export function edgesFirst(answers) {
  const [first] = answers, end = answers.indexOf('');
  if (!answers.length || option(first, /^(T|CUT.*|B|BOU.*|O|MODE|E|EDGE|R|ERASE|U|UNDO|\\)$/i)) return false;
  return end === 0 || (end > 0 && piece(answers[end + 1])) || (!pickAt(first) && typeof first !== 'string');
}

/** What follows the objects: "_R" rows, or "_P" center items. */
export function oldArray(answers) {
  const [type, a, b] = answers;
  return option(type, /^R(EC.*)?$/i) ? numeric(a) : option(type, /^P(O.*)?$/i) && isPoint(a) && numeric(b);
}
