/* SPDX-License-Identifier: Apache-2.0 */
/**
 * undo-options.js — what a routine answers UNDO with: (command "_.UNDO" "_BEgin") … "_End" makes one step of what lies between them, "_Mark" and
 * "_Back" return to a place, a number undoes that many steps, and "_Auto" and "_Control" are taken and change nothing. DOM-free. UNDO itself (and U)
 * undoes one step and asks nothing, so host-cad.js gives the values after UNDO to take() before it starts anything.
 *
 *   const u = new UndoOptions(() => doc)
 *   u.take(value) → { undo: n }   undo n steps now
 *                 | { more: true }  done; the next value, if it is one of these, belongs to this option too: u.takeMore(value) → taken?
 *                 | { done: true }  done
 *                 | null            not an answer to UNDO
 *   u.begin() · u.end()           also what vla-StartUndoMark and vla-EndUndoMark do
 *   u.reset()                     a routine starts: a Begin left open by one that stopped is forgotten (a mark stays)
 */
const OPTIONS = [['AUTO', 1, /^(ON|OFF)$/], ['CONTROL', 1, /^(A|ALL|N|NONE|O|ONE|C|COMBINE|L|LAYER)$/], ['BEGIN', 2], ['GROUP', 1], ['END', 1], ['MARK', 1], ['BACK', 1, /^(Y|YES|N|NO)$/]];
const word = (v) => String(v).replace(/^[_.]+/, '').trim().toUpperCase();

export class UndoOptions {
  constructor(docOf) { this.docOf = docOf; this.open = null; this.marks = new WeakMap(); this.heard = new WeakSet(); this.after = null; }

  reset() { this.open = null; this.after = null; }
  begin() { this.end(); this.open = this.docOf().mark(); }   // a second Begin ends the group before it
  end() {
    const doc = this.docOf(), from = this.open;
    this.open = null;
    if (from !== null && doc.mark() - from > 1) doc.squash(from, doc.undoStack[from].label);
  }
  /**
   * A mark is the last step made before it. The marks go with the drawing's own undo list, which a switch of tabs carries along (doc.swapContent);
   * another file opened in its place empties that list, and the marks with it.
   */
  marksHere() {
    const doc = this.docOf(), list = doc.undoStack;
    if (!this.heard.has(doc)) { this.heard.add(doc); doc.on((kind) => { if (kind === 'load' && !doc.undoStack.length) this.marks.delete(doc.undoStack); }); }
    if (!this.marks.has(list)) this.marks.set(list, []);
    return this.marks.get(list);
  }
  mark() { const st = this.docOf().undoStack; this.marksHere().push(st[st.length - 1] ?? null); }
  /** How many steps lie after the last mark. 0 with no mark, rather than every step there is, and when its place is gone: undone, or inside a routine that is one step now. */
  back() {
    const st = this.docOf().undoStack, marks = this.marksHere();
    if (!marks.length) return 0;
    const step = marks.pop(), i = step === null ? -1 : st.lastIndexOf(step);
    return step !== null && i < 0 ? 0 : st.length - 1 - i;
  }

  take(value) {
    if (typeof value === 'number') return Number.isInteger(value) && value > 0 ? { undo: value } : null;
    if (typeof value !== 'string') return null;
    const w = word(value);
    if (!w) return { undo: 1 };
    if (/^\d{1,5}$/.test(w)) return +w > 0 ? { undo: +w } : null;
    const o = OPTIONS.find(([name, least]) => w.length >= least && name.startsWith(w));
    if (!o) return null;
    this.after = o[2] || null;
    if (o[0] === 'BEGIN' || o[0] === 'GROUP') this.begin();   // Group: its name in old routines
    else if (o[0] === 'END') this.end();
    else if (o[0] === 'MARK') this.mark();
    else if (o[0] === 'BACK') return { undo: this.back(), more: true };
    return this.after ? { more: true } : { done: true };
  }
  takeMore(value) {
    const ok = !!this.after && typeof value === 'string' && this.after.test(word(value));
    this.after = null;
    return ok;
  }
}
