/* SPDX-License-Identifier: Apache-2.0 */
/**
 * api-pointer.js — api.pointer.tool for add-ons (VX.4, add-on API 1.8; docs/ADDONS-SPEC.md §5.4).
 *
 *   api.pointer.tool({ id, cursor?, snap?, onDown(ev), onMove(ev), onUp(ev), onKey?(ev), onText?(text), onCancel?() }) → { start(), stop(), active() }
 *
 * The work (press, drag, release, snapping, the running-command rules) is pointer-grab.js; this file is the add-on's face of it: it
 * checks the spec, keeps a throwing callback from breaking the app, and stops every tool of the add-on when it is switched off.
 */

export function makePointerApi({ ctx, track, addonId = '' }) {
  const tools = new Set();
  track(() => { for (const h of [...tools]) h.stop(); tools.clear(); });
  const safe = (name, fn) => (...a) => {
    try { return fn(...a); } catch (err) { console.warn('add-on ' + addonId + ': pointer tool ' + name + ' failed:', err); return undefined; }   // i18n-ignore (developer message)
  };
  return {
    tool(spec) {
      if (!spec || typeof spec.id !== 'string' || !spec.id) throw new Error('pointer.tool: ({ id, onDown, onMove, onUp })');   // i18n-ignore (developer error)
      for (const k of ['onDown', 'onMove', 'onUp', 'onKey', 'onText', 'onCancel']) if (spec[k] !== undefined && typeof spec[k] !== 'function') throw new Error('pointer.tool: ' + k + ' is a function');   // i18n-ignore (developer error)
      const grab = ctx.grab;
      const tool = {
        id: addonId + ':' + spec.id, cursor: typeof spec.cursor === 'string' ? spec.cursor : '', snap: spec.snap === true,
        onEvent: safe('event', (kind, ev) => { const f = kind === 'down' ? spec.onDown : kind === 'up' ? spec.onUp : spec.onMove; if (f) f(ev); }),
        onKey: spec.onKey ? safe('onKey', (ev) => spec.onKey(ev)) : null,
        onText: safe('onText', (text) => { if (text === '') spec.onKey?.({ key: 'Enter', type: 'text' }); spec.onText?.(text); }),
        onCancel: spec.onCancel ? safe('onCancel', () => spec.onCancel()) : null,
      };
      const h = grab ? grab.runTool(tool) : null;
      const handle = {
        start() { if (h) { tools.add(handle); h.start(); } },
        stop() { h?.stop(); tools.delete(handle); },
        active() { return !!h?.active(); },
      };
      return handle;
    },
  };
}
