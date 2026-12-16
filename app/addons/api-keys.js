/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — the thrown messages here are errors for add-on developers; what a person reads goes through t(). */
/**
 * addons/api-keys.js: api.keys for CadCraft add-ons (add-on API 1.8, 0.15 VX.8; docs/ADDONS-SPEC.md § 5.4 "Keys").
 *
 *   api.keys.bind({ key, command | run, when?: 'canvas' | 'always', label?, layout?: true }) → unbind()  |  null when the key is refused (said in the command history)
 *   api.keys.check(key, { layout? }) → null | { why: 'format' | 'plain' | 'tools' | 'reserved' | 'taken', by? }     ask before binding
 *   api.keys.list() → [{ key, when, label, layout, command }]      this add-on's bindings
 *
 * ONE listener serves every add-on (createKeyHub, made by startAddons). The rule, written once (the spec states it the same way):
 *   - A key with Ctrl or Alt (and Shift), or a free function key (F2, F4–F6, F9), may be bound by any add-on. `when: 'always'` (default) acts wherever
 *     the focus is, except in a text field other than the command line and while a dialog is open. `when: 'canvas'` acts only while the pointer is over the
 *     drawing, no command is running, the command line is empty and no text is being asked for.
 *   - A bare key (a letter, digit or sign with no Ctrl or Alt) belongs to the command line: that is how a command is typed. An add-on may bind one only
 *     with `layout: true`, only while ITS OWN layout is on, and only when that layout declared `keys: 'tools'` (api.workspace.register(layout, { keys: 'tools' })).
 *     In that layout a bound bare key acts whenever the command line is empty and has not been entered on purpose, also while a tool is running (so a tool key
 *     switches tools); every key it did not bind goes to the command line as ever. The command line is entered by clicking it or by pressing : (colon), and stays
 *     entered until Enter, Escape or leaving it. Enter still repeats the last command.
 *   - A key an app shortcut, My tools or another add-on has, or that CadCraft reserves (Ctrl+Z, F3 …), is refused at bind time with the reason.
 *   - Everything an add-on bound is gone when it is switched off; a `layout: true` binding only acts while its layout is on.
 */
import { normKey, keyOfEvent, keyProblem } from '../shortcuts.js';
import { t } from '../i18n.js';

const bad = (what) => { throw new Error('api.keys.' + what); };
const hasDom = () => typeof document !== 'undefined' && typeof window !== 'undefined';
const isBare = (k) => !/^(Ctrl|Alt)\+/.test(k) && !/^(Shift\+)?F\d+$/.test(k);

/** The key of a keydown as bind() writes it: Shift+letter stays 'Shift+V'; a colon is ':'. */
export function eventKey(e) {
  if (e && e.key === ':' && !e.ctrlKey && !e.metaKey && !e.altKey) return ':';
  return keyOfEvent(e);
}

/**
 * The hub: `ctx` = startAddons' ctx. `env` is what the page says about itself (see domEnv); tests give their own.
 *   hub.add(addonId, spec, layoutKeys) → entry | null          hub.problem(key, addonId, layout) → null | { why, by }
 *   hub.dispatch(eventLike, env) → true when a binding took the key (the caller stops the event)
 */
export function createKeyHub(ctx) {
  const entries = new Set();   // { addonId, key, when, label, layout, command, run, layoutKeys }
  const hub = {
    entries,
    taken() {
      const m = new Map();
      try { for (const [k, v] of ctx.host?.shortcuts?.keys?.() || []) m.set(k, String(v)); } catch { /* none */ }
      for (const e of entries) m.set(e.key, 'add-on ' + e.addonId);
      return m;
    },
    /** Why a key cannot be bound: null | { why: 'format' | 'plain' | 'reserved' | 'taken', by? }. A bare key needs `layout`; the caller checks the layout declared tool keys. */
    problem(key, addonId, layout) {
      const k = normKey(key);
      if (!k) return { why: 'format' };
      if (isBare(k)) return layout ? null : { why: 'plain' };
      const taken = hub.taken();
      const why = keyProblem(k, taken);
      return why ? { why, ...(taken.get(k) ? { by: taken.get(k) } : {}) } : null;
    },
    layouts: new Map(),   // add-on id → () => '' | 'tools': does the layout that is on now belong to this add-on and take the tool keys
    add(entry) { entries.add(entry); return () => entries.delete(entry); },
    dispatch(ev, env) {
      const k = eventKey(ev);
      if (!k || !entries.size || env.dialog) return false;
      const bare = isBare(k) && k !== ':';
      for (const e of entries) {
        if (e.key !== k) continue;
        if (e.layout && (env.layoutKeys ? env.layoutKeys(e.addonId) : hub.layouts.get(e.addonId)?.()) !== 'tools') continue;   // its layout is not on (or did not ask for tool keys)
        if (bare) {
          if (env.lineEntered || env.lineText !== '' || env.field || env.expects === 'string') continue;   // typing: the key is a letter
          if (e.when === 'canvas' && !env.pointerOver) continue;
        } else if (e.when === 'canvas') {
          if (!env.pointerOver || env.busy || env.lineText !== '' || env.expects === 'string' || env.field) continue;
        } else if (env.field) continue;
        return e;
      }
      return false;
    },
  };
  return hub;
}

/** The page's own state for the hub: the pointer over the drawing, the command line, a dialog, a text field. Needs the page (cadcraft.js's ctx.view / root). */
export function installKeyListener(hub, ctx) {
  if (!hasDom() || hub.installed) return;
  hub.installed = true;
  const input = () => ctx.root?.querySelector?.('[data-cmd-input]') || document.querySelector('[data-cmd-input]');
  let entered = false;   // the command line was clicked or entered with : — bare keys are letters until it is left
  const layoutKeys = (id) => { try { return hub.layouts.get(id)?.() || ''; } catch { return ''; } };
  const env = (e) => {
    const line = input(), tg = e.target;
    const field = !!tg && tg !== line && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.tagName === 'SELECT' || tg.isContentEditable);
    return {
      dialog: !!document.querySelector('dialog[open]'), field, layoutKeys,
      pointerOver: !!ctx.view?.state?.cursor || !!(ctx.view?.over && ctx.view.over.matches && ctx.view.over.matches(':hover')), busy: !!ctx.engine?.busy, expects: ctx.engine?.expects || null,
      lineText: line ? String(line.value || '') : '', lineEntered: entered,
    };
  };
  const reset = () => { entered = false; };
  window.addEventListener('keydown', (e) => {
    const line = input();
    if (e.key === 'Escape' || (e.key === 'Enter' && e.target === line)) reset();
    const en = env(e);
    // : from an idle drawing in a layout that took the tool keys goes to the command line
    if (e.key === ':' && !e.ctrlKey && !e.metaKey && !e.altKey && line && !en.dialog && !en.field && !entered && en.lineText === '' && [...hub.entries].some((x) => x.layout && layoutKeys(x.addonId) === 'tools')) {
      e.preventDefault(); e.stopPropagation(); entered = true; line.focus({ preventScroll: true }); return;
    }
    const hit = hub.dispatch(e, en);
    if (!hit) return;
    e.preventDefault(); e.stopPropagation();
    hit.fire();
  }, true);
  const line0 = () => input();
  document.addEventListener('pointerdown', (e) => { const l = line0(); if (l && e.target === l) entered = true; }, true);
  document.addEventListener('focusout', (e) => { const l = line0(); if (l && e.target === l) setTimeout(() => { if (document.activeElement !== l) reset(); }, 0); }, true);
  document.addEventListener('submit', reset, true);
}

/** The layout engine's one store (assets/scripts/addons.js workspaceApi, window.ccWorkspaceCode): which layout is on, and whether it is this add-on's and took the tool keys. */
export function layoutKeysOf(addonId, g = globalThis) {
  const store = g.ccWorkspaceCode;
  if (!store || !store.layouts) return '';
  let key = '';
  try { key = (g.ccWorkspaceEngine && g.ccWorkspaceEngine.layout) || (g.ccShellWorkspace && g.ccShellWorkspace.get && g.ccShellWorkspace.get()) || ''; } catch { key = ''; }
  const l = store.layouts.get(key);
  return l && l.addon === addonId && l.keys === 'tools' ? 'tools' : '';
}
export function declaresTools(addonId, g = globalThis) {
  const store = g.ccWorkspaceCode;
  return !!store && !!store.layouts && [...store.layouts.values()].some((l) => l.addon === addonId && l.keys === 'tools');
}

/** The api.keys of one add-on. `run(commandLine)` runs a command as a button does; `runStep(label, fn)` runs a function as one undo step. */
export function makeKeysApi({ hub, run, runStep, addonId, track, print }) {
  const mine = new Set();
  hub.layouts.set(addonId, () => layoutKeysOf(addonId));
  track(() => { for (const off of [...mine]) off(); hub.layouts.delete(addonId); });
  const check = (key, o = {}) => {
    const p = hub.problem(key, addonId, !!(o && o.layout));
    if (p) return p;
    const k = normKey(key);
    if (k && isBare(k) && !declaresTools(addonId)) return { why: 'tools' };
    return null;
  };
  const refuse = (key, p) => { print(t('api.keys.refused.' + p.why, { key: String(key).slice(0, 40), by: p.by || '' })); return null; };
  return {
    bind(spec = {}) {
      if (!spec || typeof spec !== 'object') bad('bind: ({ key, command | run, when?, label?, layout? })');
      const byCommand = typeof spec.command === 'string' && !!spec.command.trim();
      if (byCommand === (typeof spec.run === 'function')) bad('bind: either command (a string) or run (a function)');
      if (spec.when !== undefined && spec.when !== 'canvas' && spec.when !== 'always') bad("bind: when is 'canvas' or 'always'");
      const key = normKey(spec.key);
      if (!key) return refuse(spec.key, { why: 'format' });
      const layout = spec.layout === true;
      const p = check(key, { layout });
      if (p) return refuse(key, p);
      const label = typeof spec.label === 'string' ? spec.label.slice(0, 80) : '';
      const entry = { addonId, key, when: spec.when || 'always', label, layout, command: byCommand ? spec.command.trim() : '' };
      entry.fire = () => { if (byCommand) run(entry.command); else runStep(label || key, spec.run); };
      const off0 = hub.add(entry);
      let gone = false;
      const off = () => { if (gone) return; gone = true; off0(); mine.delete(off); };
      mine.add(off);
      return off;
    },
    check,
    list: () => [...hub.entries].filter((e) => e.addonId === addonId).map((e) => ({ key: e.key, when: e.when, label: e.label, layout: e.layout, command: e.command })),
  };
}
