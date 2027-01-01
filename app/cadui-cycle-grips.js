/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cadui-cycle-grips.js: cadcraft.js's 14 bindings for this topic, moved out of init() unchanged (0.11 PERF.71 round two, perf-finish-11 cadcraft; no behaviour change).
 * mountCadCycleGrips(ctx) is called once by init(); ctx carries what the closure shared with this code: values by name, and
 * accessors for the variables init() assigns (read and written as ctx.<name>, exactly as the closure's own variable was).
 */
import { t } from './i18n.js';
import { TYPE_NAMES } from './doc.js';
import { expandGroups, clickGroups } from './groups.js';
import { wallGripClick, wallGripCommit } from './walls-cmd.js';
import { pickAtClick } from './plan2d-open.js';   // PLAN2D.5
import { dynGripActs } from './dyngrips.js';
import { dynFlip, dynGripActions, dynLookups, setDynLookup } from './dyn-values.js';   // DB.7
import { visibilityOf, setVisibility } from './dyn-blocks.js';
import { refChoices, refFlip } from './blockparams.js';   // 0.12 PB.1: a parametric block's click grips
import { el } from './ui-util.js';
import { gripMove } from './geom.js';
import { showCycleList } from './cadui-cycle-list.js';   // ORS3.5
import { cycleItems } from './selectpoly.js';
import { typeName } from './doc.js';

export function mountCadCycleGrips(ctx) {
  const { CS, ui, settings, doc, view, dismissGhost, wantsPoint, canSelectNow, pointFor, updateCursorMode, refreshCursor, dynPoint, suggest, submit, status, host, engine, scheduleProps, focusCommandLine } = ctx;

  const strict = () => (engine.waiting?.opts?.locked ? 'locked' : engine.busy);   // ORS.28: a command picks nothing on a locked layer, but for one that asks for it (LAYULK)

  // ---- Tab cycles through overlapping objects under the pointer (AutoCAD's selection cycling) ----
  function cycleTab() {
    if (!CS.lastRaw || wantsPoint() || view.state.box || !(canSelectNow() || engine.expects === 'entity')) return false;
    let ids = CS.cycle ? CS.cycle.ids : view.pickAll(CS.lastRaw, undefined, strict());
    if (!CS.cycle) { const first = view.pick(CS.lastRaw, undefined, strict()); ids = [first, ...ids.filter((id) => id !== first)].filter(Boolean); }   // start from what is highlighted now
    if (ids.length < 2) return false;
    CS.cycle = CS.cycle ? { ...CS.cycle, i: (CS.cycle.i + 1) % ids.length } : { at: CS.lastRaw, ids, i: 1 };
    const e = doc.get(ids[CS.cycle.i]);
    view.state.hover = ids[CS.cycle.i];
    status(t('sel.cycle', { i: CS.cycle.i + 1, n: ids.length, what: t('sel.cycle.what', { type: TYPE_NAMES[e?.type] || '', layer: e?.layer ?? '' }) }));
    view.invalidate();
    return true;
  }
  /** ORS3.5: with Settings › Selection cycling on List, a click where several objects overlap opens a list at the pointer; the chosen
   * one is picked as if Tab had stopped on it. → true when the list was opened (the click is finished from the list). */
  function cycleListAt(raw) {
    if (settings.cycleList !== 'list' || CS.cycle || host.shift || CS.cycleBox) return false;
    const ids = view.pickAll(raw, undefined, strict());
    if (ids.length < 2) return false;
    const items = cycleItems(doc, ids, (e) => typeName(e));
    CS.cycleBox = showCycleList({
      stage: ui.stage, over: ui.over, view, at: raw, items, label: t('sel.cycle.list'),
      onHover: (id) => { view.state.hover = id; view.invalidate(); },
      onPick: (id, i) => { CS.cycleBox = null; view.state.hover = null; CS.cycle = { at: raw, ids, i }; try { click(raw); } finally { CS.cycle = null; } focusCommandLine(); },
      onClose: () => { CS.cycleBox = null; view.state.hover = null; view.invalidate(); focusCommandLine(); },
    });
    return true;
  }
  function cycledAt(p) {
    if (!CS.cycle) return null;
    const a = view.toScreen(CS.cycle.at.x, CS.cycle.at.y), b = view.toScreen(p.x, p.y);
    const id = Math.hypot(a.x - b.x, a.y - b.y) <= 3 ? CS.cycle.ids[CS.cycle.i] : null;
    return id && doc.get(id) ? id : null;
  }

  function gripAt(screen) {
    const tol = view.coarse ? 13 : 6;   // a finger needs a bigger target (S.8)
    for (const g of view.state.grips) {
      const s = view.toScreen(g.x, g.y);
      if (Math.abs(s.x - screen.x) <= tol && Math.abs(s.y - screen.y) <= tol) return g;
    }
    return null;
  }

  function click(raw) {
    if (engine.expects === 'grab' || engine.expects === 'drag') return;   // VX.4: pointer-grab.js took the press and the release
    if (CS.fracHeld && ui.input.value.includes(' ')) { submit(); setTimeout(() => click(raw), 0); return; }   // FX.531: "10 " then a click: 10 goes first, the click to the next prompt
    if (CS.pendingBox) { finishBox(CS.pendingBox, raw); return; }
    if (CS.gripEdit) { commitGrip(pointFor(raw)); return; }
    if (engine.expects === 'raw' || engine.rawMode) { engine.rawEvent({ type: 'pick', point: { x: raw.x, y: raw.y } }); return; }   // MW.411: grread gets the pointer as it is, no snap (kept for the next grread while the routine draws)
    if (wantsPoint()) { const pt = CS.gripEdit ? pointFor(raw) : dynPoint(pointFor(raw)); CS.snapCycle = null; engine.click(pt, raw); return; }
    if (engine.expects === 'select') { if (cycleListAt(raw)) return; if (!engine.click(raw, raw)) startBox(raw); return; }   // ORS3.5
    if (engine.expects === 'entity') { engine.click(raw, raw); return; }
    if (engine.busy) return;
    // idle: grips, picking, windows
    const g = gripAt(view.toScreen(raw.x, raw.y));
    if (g && g.shape && !g.drag) { onDynGrip(g); return; }   // a dynamic block's grip (DB.5); a parametric block's dragged grips go on as every grip does (0.12 PB.1)
    if (g) { CS.gripEdit = { id: g.id, key: g.key, from: { x: g.x, y: g.y } }; view.state.hotGrip = g; updateCursorMode(); status(t(String(g.key).startsWith('wall:') ? 'plan2d.wall.grip.hint' : 'app.click_where_grip_goes')); refreshCursor(); return; }
    const lk = CS.wallLocks?.at(view.toScreen(raw.x, raw.y));   // a wall lock's padlock: a click takes the lock off (walls-plan-10)
    if (lk) { if (CS.wallLocks.unlock(lk)) { status(t('plan2d.lock.unlocked')); refreshGrips(); scheduleProps(); view.invalidate(); } return; }
    if (ctx.params.click(raw)) return;   // a constraint glyph or label (params-panel.js)
    if (cycleListAt(raw)) return;   // ORS3.5: Settings › Selection cycling › List
    const id = host.pickAt(raw);
    if (id) {
      // Settings › Clicking objects: 'add' (Shift removes) or 'replace' (Shift adds, or removes a selected one)
      const s = selectionBase();
      const gids = expandGroups(doc, [id]);   // ORS.8: the object's selectable groups come with it (PICKSTYLE 1)
      if (host.shift && s.has(id)) for (const k of gids) s.delete(k); else for (const k of gids) s.add(k);
      host.setSelection(s);
      if (!host.shift) {   // FX.723 (m-1743): say why one click took more than one object, and what takes it apart
        const pe = doc.get(id), pg = gids.length > 1 ? clickGroups(pe)[0] : null;
        if (pg) status(t('sel.hint.group', { n: gids.length, name: pg.name }));
        else if (pe?.type === 'insert' && !doc.blocks.get(pe.block)?.xref) status(t('sel.hint.block'));
      }
      if (!host.shift && s.size === 1 && s.has(id)) { const nm = pickAtClick(doc.get(id), raw, 3 / view.zoom); if (nm) status(t('plan2d.prop.opening.picked', { name: nm })); }   // PLAN2D.5: a click on a door or window picks it
      return;
    }
    let prior = null;
    if (!host.shift && host.selection.size && settings.emptyClick !== 'keep') { prior = host.selection; host.setSelection(new Set()); }   // 'keep': Esc clears (0.6 DC.67)
    startBox(raw);
    CS.boxPrior = prior;   // FX.669 (m-1657): if this click goes on to draw a window, the window adds to what the click let go
  }
  /** What an idle click or window adds to: nothing in Settings › Clicking objects 'replace' (no Shift), else the selection
   * (or `from`: what the window's first click let go) with the windows that made it, which STRETCH takes as its own
   * crossing windows (0.6 DC.68). */
  function selectionBase(from = host.selection) {
    if (settings.pick === 'replace' && !host.shift) return new Set();
    const s = new Set(from);
    if (from.windows?.length) s.windows = [...from.windows];
    return s;
  }
  function startBox(raw) { CS.pendingBox = raw; CS.boxPrior = null; view.state.box = { a: raw, b: raw }; view.invalidate(); }
  function finishBox(a, b) {
    const prior = CS.boxPrior || host.selection;   // FX.669: a click-click window adds to the selection its first click cleared
    CS.pendingBox = null;
    CS.boxPrior = null;
    view.state.box = null;
    const sa = view.toScreen(a.x, a.y), sb = view.toScreen(b.x, b.y);
    if (Math.hypot(sa.x - sb.x, sa.y - sb.y) < 3) { view.invalidate(); return; }   // no window: the empty click's clear stands
    const rect = { minX: Math.min(a.x, b.x), minY: Math.min(a.y, b.y), maxX: Math.max(a.x, b.x), maxY: Math.max(a.y, b.y) };
    const crossing = sb.x < sa.x;
    if (view.tw) {   // a turned view (DR.8): the window dragged on screen is a turned rectangle in the drawing — select by its outline
      const poly = [[sa.x, sa.y], [sb.x, sa.y], [sb.x, sb.y], [sa.x, sb.y]].map(([x, y]) => view.toWorld(x, y));
      const mode = crossing ? 'crossing' : 'window';
      if (engine.expects === 'select') engine.lasso(poly, mode);
      else if (!engine.busy) {
        const replace = settings.pick === 'replace';
        const s = selectionBase(prior);
        for (const id of host.pickLasso(poly, mode)) { if (host.shift && !replace) s.delete(id); else s.add(id); }
        if (!host.shift || replace) (s.windows ||= []).push({ poly: poly.map((p) => ({ x: p.x, y: p.y })) });
        host.setSelection(s);
      }
      view.invalidate();
      return;
    }
    if (engine.expects === 'select') engine.window(rect, crossing);
    else if (!engine.busy) {
      const replace = settings.pick === 'replace';
      const s = selectionBase(prior);
      for (const id of expandGroups(doc, view.pickWindow(rect, crossing))) { if (host.shift && !replace) s.delete(id); else s.add(id); }   // ORS.8: groups whole
      if (!host.shift || replace) (s.windows ||= []).push(rect);   // STRETCH run next stretches what these windows hold (0.6 DC.68)
      host.setSelection(s);
    }
    view.invalidate();
  }

  function closeDynMenu() { if (CS.dynMenu) { CS.dynMenu.remove(); CS.dynMenu = null; } }
  function onDynGrip(g) {
    if (wallGripClick(doc, g)) { refreshGrips(); scheduleProps(); view.invalidate(); return; }   // a wall's flip arrows (0.9 PLAN2D.4)
    if (!dynGripActs(g.key)) { status(t('dyn.grip.not_yet', { name: g.name || g.kind })); return; }
    if (String(g.key).startsWith('bp:')) { onParamGrip(g); return; }   // 0.12 PB.1
    if (/^dyn:\d+:(p1|p2|pt|flip)$/.test(String(g.key))) {   // DB.7: a file's dynamic block: the flip grip is a click; a distance or point grip that acts is dragged (so it never gets here)
      const e0 = doc.get(g.id);
      if (!e0 || !g.key.endsWith(':flip') || !dynGripActions(doc, e0).has(g.key) || !doc.editable(e0)) { status(t('dyn.grip.not_yet', { name: g.name || g.kind })); return; }
      const r = dynFlip(doc, g.id, +g.key.split(':')[1]);
      if (!r.ok) status(t('props.dyn.err.' + r.error));
      refreshGrips(); scheduleProps(); view.invalidate(); focusCommandLine();
      return;
    }
    const lk = /^dyn:(\d+):lookup$/.exec(String(g.key));
    if (lk) {   // MW.451: the rows of a file's lookup table
      const e0 = doc.get(g.id), list = e0 && doc.editable(e0) && dynLookups(doc, e0).find((l) => l.node === +lk[1]);
      if (!list) return;
      gripList(g, list.name, list.rows, (row) => {
        const r = setDynLookup(doc, g.id, list.node, row.name);
        if (!r.ok) status(t('props.dyn.err.' + r.error));
        refreshGrips(); scheduleProps(); view.invalidate();
      });
      return;
    }
    const e = doc.get(g.id), info = e && visibilityOf(doc, e);
    if (!info) return;
    closeDynMenu();
    const s = view.toScreen(g.x, g.y), cr = ui.over.getBoundingClientRect(), sr = ui.stage.getBoundingClientRect();
    CS.dynMenu = el('div', { className: 'cc-menu-list cc-dynvis', role: 'menu', 'aria-label': info.label },
      ...info.states.map((n) => {
        const b = el('button', { type: 'button', role: 'menuitemradio', 'aria-checked': String(n === info.current) }, n);
        b.addEventListener('click', () => {
          closeDynMenu();
          const r = n === info.current ? { ok: true } : setVisibility(doc, g.id, n);
          if (!r.ok) status(t('props.dyn.err.' + r.error));
          refreshGrips(); scheduleProps(); view.invalidate(); focusCommandLine();
        });
        return b;
      }));
    CS.dynMenu.style.left = Math.round(cr.left - sr.left + view.x0 + s.x + 10) + 'px';
    CS.dynMenu.style.top = Math.round(cr.top - sr.top + view.y0 + s.y + 10) + 'px';
    CS.dynMenu.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') { ev.stopPropagation(); closeDynMenu(); focusCommandLine(); } });
    ui.stage.append(CS.dynMenu);
    CS.dynMenu.querySelector('[aria-checked="true"]')?.focus() || CS.dynMenu.querySelector('button')?.focus();
    setTimeout(() => document.addEventListener('pointerdown', (ev) => { if (CS.dynMenu && !CS.dynMenu.contains(ev.target)) closeDynMenu(); }, { once: true }), 0);
  }

  /** 0.12 PB.1: a parametric block's click grips. A flip switches its yes/no parameter; a list opens the values, the size table's rows or the states. */
  function onParamGrip(g) {
    const e = doc.get(g.id), bp = e && doc.blocks.get(e.block)?.bp;
    if (!bp || !doc.editable(e)) return;
    const apply = (r) => {
      if (!r.ok) { const [key, arg] = String(r.error || '').split(':'); status(t('blockparams.say.error', { why: key.startsWith('blockparams.') ? t(key, { v: arg || '', list: '' }) : key })); return; }
      const cur = doc.get(g.id); if (!cur) return;
      const next = { ...cur }; if (r.bp) next.bp = r.bp; else delete next.bp;
      doc.change(t('pb.undo.value'), () => doc.update(cur.id, next));
      refreshGrips(); scheduleProps(); view.invalidate();
    };
    if (g.kind === 'flip') { apply(refFlip(e.bp, bp, g.param)); return; }
    const info = refChoices(bp, e.bp, g);
    if (!info || !info.rows.length) { status(t('pb.grip.nolist', { name: g.name })); return; }
    gripList(g, info.title, info.rows, (row) => apply(row.pick()), { pbMenu: g.key });
  }

  /** The list a click grip opens beside itself: the row that holds now is checked; choosing another one calls `pick(row)`. */
  function gripList(g, title, rows, pick, dataset = {}) {
    closeDynMenu();
    const s = view.toScreen(g.x, g.y), cr = ui.over.getBoundingClientRect(), sr = ui.stage.getBoundingClientRect();
    CS.dynMenu = el('div', { className: 'cc-menu-list cc-dynvis', role: 'menu', 'aria-label': title, dataset },
      ...rows.map((row) => {
        const b = el('button', { type: 'button', role: 'menuitemradio', 'aria-checked': String(row.current) }, row.name);
        b.addEventListener('click', () => { closeDynMenu(); if (!row.current) pick(row); focusCommandLine(); });
        return b;
      }));
    CS.dynMenu.style.left = Math.round(cr.left - sr.left + view.x0 + s.x + 10) + 'px';
    CS.dynMenu.style.top = Math.round(cr.top - sr.top + view.y0 + s.y + 10) + 'px';
    CS.dynMenu.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') { ev.stopPropagation(); closeDynMenu(); focusCommandLine(); } });
    ui.stage.append(CS.dynMenu);
    CS.dynMenu.querySelector('[aria-checked="true"]')?.focus() || CS.dynMenu.querySelector('button')?.focus();
    setTimeout(() => document.addEventListener('pointerdown', (ev) => { if (CS.dynMenu && !CS.dynMenu.contains(ev.target)) closeDynMenu(); }, { once: true }), 0);
  }

  function commitGrip(p) {
    if (CS.ga?.commit(p)) return;   // MW.1217: Move, Rotate, Scale or Mirror on the hot grip
    const g = CS.gripEdit; CS.gripEdit = null; view.state.hotGrip = null; view.state.preview = [];
    const e = doc.get(g.id);
    // a wall's grip: the joined walls keep their direction, a corner of two selected walls moves both, Alt breaks the joins (0.9 FX.63)
    if (e && doc.editable(e) && !CS.plg?.commit(g, p) && !wallGripCommit(doc, g, p, { selection: host.selection, free: !!host.alt, label: t('app.grip_edit') })) doc.change(t('app.grip_edit'), () => doc.update(e.id, gripMove(e, g.key, p)));
    updateCursorMode();
  }
  /** Esc: the typed text, then the command, then a grip move or box, then the selection (the key row's Esc too). */
  function escapeKey() {
    ui.input.value = ''; suggest();
    CS.snapCycle = null;   // MW.1108
    if (dismissGhost()) return;
    if (engine.escapeView?.()) return;   // s-3283: Esc ends a zoom opened inside a command, not the command
    if (engine.escape()) return;
    if (cancelLocal()) return;
    if (host.selection.size) host.setSelection(new Set());
  }
  function rightClick() {
    if (CS.gripEdit || CS.pendingBox) { cancelLocal(); return; }
    if (engine.rawEvent?.({ type: 'menu' })) return;   // MW.411: grread reports a right-click
    submit();   // Enter
  }
  // MW.411: while a routine waits in grread a typed character is the routine's (the command line gets nothing, its text stays), Enter and Space are Enter; Esc goes on as always
  document.addEventListener('keydown', (e) => {
    if (!(engine.expects === 'raw' || engine.rawMode) || e.key === 'Escape' || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
    const n = e.target;
    if (n && n !== ui.input && n.tagName && /^(INPUT|TEXTAREA|SELECT)$/.test(n.tagName) && n.getClientRects().length > 0) return;
    const ev = e.key === 'Enter' || e.key === ' ' ? { type: 'enter' } : e.key.length === 1 ? { type: 'key', code: e.key.codePointAt(0) } : e.key === 'Backspace' ? { type: 'key', code: 8 } : e.key === 'Tab' ? { type: 'key', code: 9 } : null;
    if (!ev) return;
    e.preventDefault(); e.stopImmediatePropagation();
    engine.rawEvent(ev);
  }, true);
  function cancelLocal() {
    let did = false;
    CS.plg?.hide();
    if (CS.dynMenu) { closeDynMenu(); did = true; }
    if (CS.gripEdit) { CS.gripEdit = null; view.state.hotGrip = null; view.state.preview = []; did = true; }
    if (CS.pendingBox || view.state.box) { CS.pendingBox = null; CS.boxPrior = null; view.state.box = null; did = true; }
    updateCursorMode();
    return did;
  }

  function refreshGrips() {
    view.state.grips = !engine.busy && host.selection.size && host.selection.size <= 200 ? view.gripsFor(host.selection) : [];
    CS.plg?.stale();
    if (view.state.grips.length) CS.plg?.note(host.selection);   // MW.191: a polyline too large for middle grips
  }

  return { closeDynMenu, cycleTab, cycledAt, gripAt, click, selectionBase, finishBox, onDynGrip, commitGrip, escapeKey, rightClick, cancelLocal, refreshGrips };
}
