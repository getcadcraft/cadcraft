/* SPDX-License-Identifier: Apache-2.0 */
/**
 * grip-actions-ui.js: Space or Enter on a hot grip (MW.1217). The chosen action is `action` of the ordinary
 * hot grip (CS.gripEdit), so Esc, a right click and a finished click let go of it as they always did.
 *
 * installGripActions(ctx) → { ready(), enter(text), commit(p), preview(p), takesLength(), typing() }
 */
import { next, steps, apply, matrix } from './grip-actions.js';
import { apply as applyMoves } from './commands.js';
import { expandGroups } from './groups.js';
import { resignAmong } from './ckeep.js';
import { dragPreview } from './gcons.js';
import { readAngle, readNumber } from './units.js';
import { decimalComma, numberText } from './decimalcomma.js';
import { rad } from './geom.js';

const UNDO = { move: 'MOVE', rotate: 'ROTATE', scale: 'SCALE', mirror: 'MIRROR' };   // as the commands name their undo steps

export function installGripActions({ CS, view, doc, host, engine, settings, t, print, status, parseL, refreshGrips, scheduleProps, updateCursorMode, refreshCursor }) {
  const acting = () => !!(CS.gripEdit?.action && CS.gripEdit.action !== 'stretch');

  /** The selected objects (groups whole) that may be changed, and how many are on locked layers (or otherwise may not be). */
  function targets() {
    const all = expandGroups(doc, [...host.selection].filter((id) => doc.get(id))).map((id) => doc.get(id)).filter(Boolean);
    const src = all.filter((e) => doc.editable(e));
    return { src, left: all.length - src.length };
  }
  const offers = (g) => steps(doc.get(g.id), g.key, view.state.hotGrip?.shape);

  function say(g) {
    const { left } = acting() ? targets() : { left: 0 };
    const text = !acting() && g.mode && g.mode !== 'stretch' ? CS.plg.hint(g) : t('grip.act.' + (g.action || 'stretch'));
    status(left ? t('grip.act.left_out', { hint: text, n: left }) : text);
  }

  function step() {
    const g = CS.gripEdit;
    g.action = next(g.action);
    if (acting()) CS.plg?.hide();
    say(g);
    refreshCursor();
    view.invalidate();
  }

  /** The typed value for the action: a number, null when the text is not one (it then goes to the command line as before). */
  function valueOf(action, text) {
    const v = decimalComma.on ? numberText(text) : text;
    if (action === 'move') { const n = parseL(text); return Number.isFinite(n) ? n : null; }
    if (action === 'rotate') { const r = readAngle(v); return r.ok ? rad(r.value) : null; }
    if (action === 'scale') { const r = readNumber(v); return r.ok ? r.value : null; }
    return null;
  }

  /** True when Space would step the hot grip now. */
  const ready = () => !!CS.gripEdit && !engine.waiting && !engine.running && offers(CS.gripEdit);

  /** Nothing typed: the next action. A value typed while Move, Rotate or Scale: done. → false when the line is not ours. */
  function enter(text) {
    const g = CS.gripEdit;
    if (!ready()) return false;
    const typed = String(text || '').trim();
    if (!typed) { step(); return true; }
    if (!acting()) return false;
    const value = valueOf(g.action, typed);
    if (value === null) return false;
    print(t('grip.act.typed', { name: t('grip.act.name.' + g.action), v: typed }));
    finish(host.cursor || g.from, value);
    return true;
  }

  /** A click or a drag's release. → false when the grip is only stretching. */
  function commit(p) {
    if (!acting()) return false;
    finish(p, null);
    return true;
  }

  function finish(to, value) {
    const g = CS.gripEdit, { src, left } = targets(), r = matrix(g.action, g.from, to, value);
    if (r.error) { status(t('grip.act.no.' + r.error)); print(t('grip.act.no.' + r.error)); return; }   // the grip stays hot
    CS.gripEdit = null; view.state.hotGrip = null; view.state.preview = [];
    let n = 0;
    if (src.length) {
      const c = { doc, print };
      doc.change(UNDO[g.action], () => applyMoves(c, src, r.m, false, g.action === 'mirror' ? (pairs) => { n = resignAmong(doc, new Set(pairs.map((x) => x[0]))); } : null));
    }
    if (n) print(t('cmd.mirror.constraints', { n }));
    status(left ? t('grip.act.done_left', { n: left }) : '');
    updateCursorMode(); refreshGrips(); scheduleProps(); view.invalidate();
  }

  /** The selection as it would be with the pointer at p; null while the grip only stretches. */
  function preview(p) {
    if (!acting()) return null;
    const g = CS.gripEdit, { src } = targets(), r = apply(g.action, src, g.from, p);
    if (r.error) return [];
    if ((g.action === 'move' || g.action === 'rotate') && settings.solveDrag !== 'off' && doc.constraints.length) {   // as MOVE and ROTATE show it (MW.530)
      const out = dragPreview(doc, src.map((e, i) => ({ id: e.id, entity: r.entities[i] })), g.solveAct || (g.solveAct = {}), (s) => status(s));
      if (out) return out;
    }
    return r.entities;
  }

  /** Move takes a typed length, so the space in 4 1/2" stays in it (FX.531). */
  const takesLength = () => CS.gripEdit?.action === 'move';
  const typing = () => acting() && ['move', 'rotate', 'scale'].includes(CS.gripEdit.action);

  return { ready, enter, commit, preview, takesLength, typing };
}
