/* SPDX-License-Identifier: Apache-2.0 */
/**
 * plan2d-open.js — doors and windows picked on their own, the opening design page, and the "openings stay put" setting
 * (0.12 PLAN2D.5). DOM-free. The geometry and the stored fields are lib/plan2d (copy in plan2d/walls.js); this is the host side.
 *
 *   Picking: a click on a door or window of a wall selects the wall AND that opening (pickOpening). The opening has its own Properties
 *   page (openingSection) and its own grips (the wall's grips come with them: slide along the wall, flip, plus the wall's ends); the wall's
 *   own page lists only a one-line summary of its openings. A click elsewhere on the wall, or a different selection, drops the pick.
 *   Setting: "Openings when a wall is stretched": follow (today: they keep their distance from the wall's start) or stay (they keep their
 *   place in the drawing unless they were picked with the wall). Default follow, because that is what the first ask said; the owner chooses.
 */
import { t } from './i18n.js';
import { addSection } from './propdefs.js';
import { commandRegistry } from './commands.js';
import { isWall, model, canonical, placeAt, fits, DOOR_STYLES, WINDOW_STYLES, SWING_SHOWS } from './plan2d/walls.js';

// ---------------------------------------------------------------------------- the opening picked on its own

const picked = new Map();   // wall id → Set of opening indexes
const listeners = new Set();
const tell = () => { for (const f of listeners) f(); };
export const onOpeningPick = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const openingSel = (id) => picked.get(id) || null;
export const hasOpeningPick = () => picked.size > 0;
export function clearOpeningPick() { if (!picked.size) return false; picked.clear(); tell(); return true; }
/** Settings that change the selection: a pick of a wall that is no longer selected goes. */
export function openingsOnSelection(set) {
  let dropped = false;
  for (const id of [...picked.keys()]) if (!set || !set.has(id)) { picked.delete(id); dropped = true; }
  if (dropped) tell();
}
export function setOpeningPick(id, indexes) {
  const s = new Set(indexes);
  if (s.size) picked.set(id, s); else picked.delete(id);
  tell();
}
/**
 * Which opening of wall entity e holds the world point p, or -1. An opening is its cut in the wall and what it draws beside it: a door's
 * leaf and swing reach out to one side by the door's width, a window's sill by its projection, a pocket door's leaf and pocket run into
 * the wall on the hinge side. `slack` widens every part (the click's tolerance).
 */
export function openingAt(e, p, slack = 0) {
  const w = isWall(e) && model(e);
  if (!w) return -1;
  const dx = w.b.x - w.a.x, dy = w.b.y - w.a.y, L = Math.hypot(dx, dy) || 1, u = { x: dx / L, y: dy / L }, n = { x: -u.y, y: u.x };
  const s = (p.x - w.a.x) * u.x + (p.y - w.a.y) * u.y, off = (p.x - w.a.x) * n.x + (p.y - w.a.y) * n.y, h = w.t / 2;
  let best = -1, bd = Infinity;
  w.ops.forEach((o, i) => {
    const pocket = o.k === 'door' && o.st === 'pocket', swing = (o.k === 'door' && (o.st === 'single' || o.st === 'double')) || (o.k === 'window' && o.st === 'casement');
    const reach = (swing && o.sk !== 'none' ? o.w : 0) + (o.k === 'window' ? o.sd || 0 : 0);
    const lo = o.at - o.w / 2 - (pocket && o.hinge !== 'e' ? o.w : 0) - slack, hi = o.at + o.w / 2 + (pocket && o.hinge === 'e' ? o.w : 0) + slack;
    const side = off * o.sw;   // positive on the side the opening swings to
    if (s < lo || s > hi || side < -h - slack || side > h + reach + slack) return;
    const d = Math.abs(s - o.at);
    if (d < bd) { best = i; bd = d; }
  });
  return best;
}
/** A click at p on wall entity e: pick the opening under it (true) or drop any pick on that wall (false). */
export function pickOpening(e, p, slack = 0) {
  const i = openingAt(e, p, slack);
  if (i >= 0) { setOpeningPick(e.id, [i]); return true; }
  if (picked.has(e.id)) { picked.delete(e.id); tell(); }
  return false;
}
/** The click that selected wall entity e (alone) at p: → the picked opening's name, or null. */
export function pickAtClick(e, p, slack = 0) {
  if (!isWall(e) || !pickOpening(e, p, slack)) return null;
  return openingName(model(e), [...picked.get(e.id)][0]);
}
export const openingName = (w, i) => t(w.ops[i].k === 'door' ? 'plan2d.prop.door' : 'plan2d.prop.window', { n: i + 1 });

// ---------------------------------------------------------------------------- the setting

let stay = false;
const KEY = 'cc-plan2d-open-stay';
try { if (typeof localStorage !== 'undefined' && localStorage.getItem(KEY) === '1') stay = true; } catch { /* storage may be closed */ }
export const openingsStay = () => stay;
export function setOpeningsStay(v) {
  stay = !!v;
  try { if (typeof localStorage !== 'undefined') localStorage.setItem(KEY, stay ? '1' : '0'); } catch { /* storage may be closed */ }
  return stay;
}

// ---------------------------------------------------------------------------- Properties

/** The compact line the wall's own page shows: "2 doors, 1 window". */
export function openingsSummary(w) {
  const d = w.ops.filter((o) => o.k === 'door').length, n = w.ops.length - d;
  if (!w.ops.length) return t('plan2d.prop.openings.none');
  return [d ? t('plan2d.prop.openings.n.doors', { n: d }) : '', n ? t('plan2d.prop.openings.n.windows', { n }) : ''].filter(Boolean).join(', ');
}

/** The design page of the picked opening: one door or window, every setting of it. */
export function openingSection() {
  return {
    key: 'plan2d-opening', label: t('plan2d.prop.opening.sec'), types: ['insert'],
    defs: (ents) => {
      if (ents.length !== 1 || !isWall(ents[0])) return [];
      const only = openingSel(ents[0].id);
      if (!only || only.size !== 1) return [];
      const i = [...only][0], w0 = model(ents[0]), o0 = w0.ops[i];
      if (!o0) return [];
      const change = (e, p) => { const w = model(e); return canonical(e, { ...w, ops: w.ops.map((x, n) => (n === i ? { ...x, ...p } : x)) }); };
      const get = (e) => model(e).ops[i] || o0;
      const isDoor = o0.k === 'door', styles = isDoor ? DOOR_STYLES : WINDOW_STYLES;
      const swings = (o) => (o.k === 'door' && (o.st === 'single' || o.st === 'double')) || (o.k === 'window' && o.st === 'casement');
      const out = [{ key: 'op.name', kind: 'ro', label: t('plan2d.prop.opening.which'), get: (e) => openingName(model(e), i) }];
      const len = (key, field, label, extra = {}) => out.push({ key: 'op.' + key, kind: 'len', label: t('plan2d.prop.opening.' + label), get: (e) => get(e)[field] || 0, set: (e, v) => change(e, { [field]: v >= 0 ? v : 0 }), ...extra });
      out.push({ key: 'op.st', kind: 'choice', label: t('plan2d.prop.type'), choices: () => styles.map((s) => [s, t('plan2d.st.' + s)]), get: (e) => get(e).st, set: (e, v) => change(e, { st: v }) });
      len('w', 'w', 'width', { gt0: true, set: (e, v) => (v > 0 ? change(e, { w: v }) : e) });
      len('at', 'at', 'at', { set: (e, v) => change(e, { at: v }) });
      // the frame: its width along the wall and its depth across it (0 depth = the whole wall)
      len('fw', 'fw', 'frame.width');
      len('fd', 'fd', 'frame.depth');
      if (isDoor || o0.st === 'casement') len('lt', 'lt', 'leaf');
      // handing and swing side, the angle it stands open, how the swing is drawn
      if (swings(o0) || (isDoor && o0.st === 'pocket')) {
        if (o0.st !== 'double') out.push({ key: 'op.hinge', kind: 'choice', label: t('plan2d.prop.opening.hand'), choices: () => [['s', t('plan2d.prop.opening.hand.s')], ['e', t('plan2d.prop.opening.hand.e')]], get: (e) => get(e).hinge, set: (e, v) => change(e, { hinge: v === 'e' ? 'e' : 's' }) });
      }
      if (swings(o0)) {
        out.push({ key: 'op.sw', kind: 'choice', label: t('plan2d.prop.opening.side'), choices: () => [['1', t('plan2d.prop.opening.side.l')], ['-1', t('plan2d.prop.opening.side.r')]], get: (e) => String(get(e).sw), set: (e, v) => change(e, { sw: Number(v) === -1 ? -1 : 1 }) });
        out.push({ key: 'op.open', kind: 'ang', label: t('plan2d.prop.opening.angle'), get: (e) => get(e).open, set: (e, v) => change(e, { open: Math.max(0, Math.min(180, v)) }) });
        out.push({ key: 'op.sk', kind: 'choice', label: t('plan2d.prop.opening.swing'), choices: () => SWING_SHOWS.map((s) => [s, t('plan2d.swing.' + s)]), get: (e) => get(e).sk || 'arc', set: (e, v) => change(e, { sk: v }) });
      }
      if (isDoor && o0.st === 'pocket') out.push({ key: 'op.slide', kind: 'bool', label: t('plan2d.prop.opening.slid'), get: (e) => get(e).open > 0, set: (e, v) => change(e, { open: v ? 90 : 0 }) });
      if (!isDoor) {
        out.push({ key: 'op.mc', kind: 'int', min: 0, max: 20, label: t('plan2d.prop.opening.mullions'), get: (e) => get(e).mc || 0, set: (e, v) => change(e, { mc: Math.max(0, Math.min(20, Math.floor(v))) }) });
        out.push({ key: 'op.tr', kind: 'bool', label: t('plan2d.prop.opening.transom'), get: (e) => !!get(e).tr, set: (e, v) => change(e, { tr: v ? 1 : 0 }) });
        len('sd', 'sd', 'sill');
      }
      out.push({ key: 'op.del', kind: 'bool', label: t('plan2d.prop.opening.remove'), get: () => false, set: (e, v) => (v ? (() => { const w = model(e); picked.delete(e.id); tell(); return canonical(e, { ...w, ops: w.ops.filter((_, n) => n !== i) }); })() : e) });
      return out;
    },
  };
}

// ---------------------------------------------------------------------------- commands

/**
 *   OPENING      pick a door or window of a wall: the wall and that opening are selected (the same as clicking it)
 *   OPENINGMODE  Follow or Stay: what the openings of a stretched wall do (the setting above)
 */
export function installOpeningCommands(def) {
  def('OPENING', [], async (c) => {
    const pick = await c.entity(t('plan2d.opening.pick'));
    const e = c.doc.get(pick.id);
    if (!isWall(e)) { c.print(t('plan2d.del.notwall')); return; }
    c.host.setSelection(new Set([e.id]));
    const nm = pickAtClick(e, pick.point, 0);
    c.print(nm ? t('plan2d.prop.opening.picked', { name: nm }) : t('plan2d.opening.none'));
  }, { keepSelection: true, help: () => t('plan2d.opening.help') });
  def('OPENINGMODE', [], async (c) => {
    const k = String(await c.string(t('plan2d.openingmode.ask'), { default: stay ? 'Stay' : 'Follow' }) ?? '').trim().toLowerCase()[0];
    if (k === 's') setOpeningsStay(true); else if (k === 'f') setOpeningsStay(false);
    c.print(t(stay ? 'plan2d.openingmode.stay' : 'plan2d.openingmode.follow'));
  }, { keepSelection: true, noRepeat: true, help: () => t('plan2d.openingmode.help') });
}
installOpeningCommands(commandRegistry.add);

let installed = false;
export function installOpenings() {
  if (installed) return;
  installed = true;
  addSection(openingSection());
}
export { fits };
