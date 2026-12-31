/* SPDX-License-Identifier: Apache-2.0 */
/**
 * decimalcomma-boxes.js — a number box (<input type="number">) reads a typed decimal comma. An English browser drops the comma there,
 * so "1,5" becomes 15. While such a box has the focus it is a text box that answers like a number box, read through decimalcomma.js
 * readCommas; it is a number box again when the focus leaves. A browser set to a comma language takes the comma itself and is left
 * alone. The number boxes of CivilCraft's decimal-comma.js; here an entry that is no number ("1,2,3") is refused as a number box
 * refuses it: the box's own code never hears of it and the number before it comes back. Text boxes read their commas where their value
 * is read (typedNumber). A box the number pad has (numpad.js: no comma key) is left to the pad.
 *
 *   mountNumberBoxes(where)   every number box in a document reads so when it takes the focus
 */
import { typedCommas } from './decimalcomma.js';
import { t } from './i18n.js';

const FLOAT = /^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?$/;
const native = (el) => Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value');
const routed = new WeakSet();
const onPad = (el) => el.dataset?.npMode !== undefined;   // the number pad is open on it, or about to be
const isNumberBox = (el) => el?.tagName === 'INPUT' && el.type === 'number';
const browserTakesComma = () => new Intl.NumberFormat().format(1.5).includes(',');

/** A number box with this one's limits, holding `value`: it steps by them, and has the browser's own words for a number outside them. */
function twin(el, value) {
  const p = el.ownerDocument.createElement('input');
  p.type = 'number';
  p.min = el.min; p.max = el.max; p.step = el.step; p.required = el.required;
  p.value = value;
  return p;
}
/** One step up or down: the arrow keys and the wheel (a text box has neither). */
function stepped(el, up) {
  const p = twin(el, el.value || '0');
  if (p.step === 'any') p.step = '';
  if (up) p.stepUp(); else p.stepDown();
  return p.value;
}

const fire = (el, type) => el.dispatchEvent(new (el.ownerDocument.defaultView.Event)(type, { bubbles: true }));

function numberAsText(el) {
  const d = native(el), inputmode = el.getAttribute('inputmode'), pad = el.getAttribute('data-numpad');
  const width = el.style.width, wide = el.offsetWidth ? el.ownerDocument.defaultView.getComputedStyle(el).width : '';
  let good = d.get.call(el);   // the last number the box held
  let stepTo = null;           // what the wheel left in it, until a change has told it
  el.type = 'text';
  // the decimal keypad of some phones has no minus: only a box that takes no negative number gets it
  if (inputmode === null && parseFloat(el.min) >= 0) el.setAttribute('inputmode', 'decimal');
  if (pad === null) el.setAttribute('data-numpad', '');   // the number pad (numpad.js) still serves it
  if (wide) el.style.width = wide;   // style sheets size number boxes by their type
  const number = () => { const s = typedCommas(d.get.call(el)); return FLOAT.test(s) ? s : ''; };   // as a number box: "" when it is no number
  const bad = () => d.get.call(el).trim() !== '' && number() === '';
  // the pad builds its entry key by key from the value: it must get a half-typed "-" or "." back, or ".5" would become 5
  const read = () => (onPad(el) && !d.get.call(el).includes(',') ? d.get.call(el) : number());
  Object.defineProperties(el, {
    value: { configurable: true, get: read, set: (v) => { d.set.call(el, v); if (!bad()) good = number(); judge(); } },
    valueAsNumber: { configurable: true, get: () => (read() === '' ? NaN : Number(read())), set: (n) => { el.value = Number.isFinite(+n) ? String(+n) : ''; } },
  });
  // a form is not sent with what a number box would hold it back for: no number, or one outside the box's limits
  const judge = () => el.setCustomValidity(bad() ? t('props.err.number') : twin(el, number()).validationMessage);
  const change = (e) => { if (bad()) e.stopImmediatePropagation(); else { good = number(); stepTo = null; } };
  // as a number box: an arrow key is an input and a change; turns of the wheel are inputs, and one change tells them when the box
  // is left or Enter is pressed
  const step = (e, up) => {
    e.preventDefault();
    const to = stepped(el, up);
    if (to === number()) return;   // at its limit
    d.set.call(el, to); stepTo = d.get.call(el); good = number();
    fire(el, 'input');
    if (e.type === 'keydown') fire(el, 'change');
  };
  const settle = () => { if (stepTo !== null && d.get.call(el) === stepTo) fire(el, 'change'); };   // typed in since: the browser's own change comes
  const key = (e) => {
    if (e.defaultPrevented) return;
    if (e.key === 'Enter') settle();
    else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && !e.altKey && !e.ctrlKey && !e.metaKey && !el.readOnly) step(e, e.key === 'ArrowUp');
  };
  const wheel = (e) => { if (!e.defaultPrevented && e.deltaY && !e.ctrlKey && !el.readOnly && el.ownerDocument.activeElement === el) step(e, e.deltaY < 0); };   // a box may step in its own way (hatch-bar.js)
  // as a number box, it takes no letters
  const only = (e) => { const s = e.data ?? e.dataTransfer?.getData('text/plain'); if (s && /[^\d.,eE+\-\s]/.test(s)) e.preventDefault(); };
  const heard = [['input', judge, true], ['change', change, true], ['keydown', key], ['wheel', wheel], ['beforeinput', only], ['blur', settle, true]];
  const leave = () => {
    if (el.ownerDocument.activeElement === el) return;   // the window lost the focus, not the box
    const refused = bad(), v = refused ? good : number();
    el.removeEventListener('focusout', leave);
    for (const [type, fn, first] of heard) el.removeEventListener(type, fn, !!first);
    delete el.value; delete el.valueAsNumber;
    el.setCustomValidity('');
    el.type = 'number';
    d.set.call(el, v);
    if (v !== '' && d.get.call(el) === '') d.set.call(el, String(Number(v)));   // "+5" and "5." are numbers a number box does not hold as written
    if (inputmode === null) el.removeAttribute('inputmode');
    if (pad === null) el.removeAttribute('data-numpad');
    el.style.width = width;
    routed.delete(el);
    if (refused) fire(el, 'input');   // a box read while it is typed in hears the number that stands again
    if (refused && stepTo !== null) fire(el, 'change');   // stepped, then no number typed: the steps stand
  };
  routed.add(el);
  for (const [type, fn, first] of heard) el.addEventListener(type, fn, !!first);
  el.addEventListener('focusout', leave);
}

export function mountNumberBoxes(where, { browserComma = browserTakesComma() } = {}) {
  if (browserComma) return;
  let onArrows = null;      // the box being pressed where its arrows are
  let usedArrows = false;   // that press stepped the box, so it was on an arrow
  let start = [];           // where that press began
  let pressed = null;       // the box under the pointer press that is giving the focus
  let turned = null;        // a box this press turned into a text box
  const plain = (el) => isNumberBox(el) && !el.readOnly;
  const textWithCaretAtEnd = (el) => {
    numberAsText(el);
    const end = native(el).get.call(el).length;
    el.setSelectionRange(end, end);
  };
  where.addEventListener('pointerdown', (e) => {
    const el = e.target;
    onArrows = pressed = turned = null;
    usedArrows = false;
    start = [e.clientX, e.clientY];
    if (!isNumberBox(el)) return;
    pressed = el;
    const s = el.ownerDocument.defaultView.getComputedStyle(el), rtl = s.direction === 'rtl';
    // the arrows sit inside the padding and are under 20 px wide; a tap meets no arrows
    const zone = (parseFloat(rtl ? s.paddingLeft : s.paddingRight) || 0) + 20;
    const finger = e.pointerType === 'touch' || e.pointerType === 'pen';
    if (!finger && (rtl ? e.offsetX < zone : e.offsetX > el.clientWidth - zone)) onArrows = el;
    else if (el.ownerDocument.activeElement === el && plain(el)) { numberAsText(el); turned = el; }   // pressed again after its arrows
  }, true);
  where.addEventListener('pointerup', (e) => {
    // The type changed under that press, so the browser left the caret at the start: it goes where the pointer is (a drag
    // has selected by itself and keeps that). Else a digit typed next would go in front of the number.
    const again = turned;
    turned = null;
    if (again?.type === 'text' && again.selectionStart === again.selectionEnd) {
      const at = again.ownerDocument.caretPositionFromPoint?.(e.clientX, e.clientY);
      const to = at?.offsetNode === again ? at.offset : native(again).get.call(again).length;
      again.setSelectionRange(to, to);
    }
    const el = onArrows, beside = !usedArrows;
    onArrows = pressed = null;
    // Nothing stepped: the press was beside the arrows and only put a caret, and a number box does not tell where. So that
    // typing goes on from a caret, not over the whole number: a text box, the caret at the end. A drag keeps its selection.
    if (!el || !beside || !plain(el) || el.ownerDocument.activeElement !== el || Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 3) return;
    textWithCaretAtEnd(el);
    el.addEventListener('mouseup', (m) => m.preventDefault(), { once: true });
  }, true);
  where.addEventListener('input', (e) => { if (e.target === onArrows) usedArrows = true; }, true);
  // after its arrows the box is still a number box, its caret at the end: typing goes on from there
  where.addEventListener('keydown', (e) => {
    const el = e.target;
    onArrows = null;
    if (e.ctrlKey || e.metaKey || e.altKey || !plain(el)) return;
    if (/^([\d.,-]|Backspace|Delete|Home|End|ArrowLeft|ArrowRight)$/.test(e.key)) textWithCaretAtEnd(el);
  }, true);
  where.addEventListener('paste', (e) => {   // a number box would drop the comma of a pasted "1,5": it goes into a text box
    const el = e.target, text = e.clipboardData?.getData('text/plain') ?? '';
    if (!plain(el) || !text.includes(',')) return;
    e.preventDefault();
    numberAsText(el);
    el.select();
    el.ownerDocument.execCommand('insertText', false, text.trim());
  }, true);
  where.addEventListener('focusin', (e) => {
    const el = e.target, arrows = onArrows === el, byPointer = pressed === el;
    pressed = null;
    if (arrows || !plain(el) || routed.has(el) || onPad(el)) return;   // pressed at its arrows: the end of the press tells what to do
    numberAsText(el);
    if (byPointer) turned = el; else el.select();   // a change of type drops the caret at the start: the end of the press puts it
  }, true);
}
