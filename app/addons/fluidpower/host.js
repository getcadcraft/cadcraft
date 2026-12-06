/* SPDX-License-Identifier: Apache-2.0 */
/**
 * host.js: the Fluid power add-on's adapter for CadCraft (copied from tools/fluidpower/src/fluidpower/hosts/cadcraft.js by tools/fluidpower/sync.mjs). FX.760.
 * Everything the add-on asks of the app goes through this one file, so a second host (SuperCad Studio, BimCraft) needs one new adapter and nothing else:
 *   doc, onDoc(fn), afterChange(fn), commands, palette(def), propsSection(def), problemsSource(def), selection(), select(ids), zoomTo(box), zoomAll(), view(), print(text),
 *   download(name, text, mime), confirm(text, ok), storage, url(path), log, onDeactivate(fn)
 */
export function makeHost(api) {
  const has = typeof window !== 'undefined' && typeof document !== 'undefined';
  const cc = () => (has && window.cadcraft && window.cadcraft.doc === api.doc ? window.cadcraft : null);
  const dead = [];
  return {
    id: 'cadcraft',
    api,
    t: api.t,
    get doc() { return api.doc; },
    storage: api.storage,
    log: (...a) => api.log(...a),
    url: (p) => api.url(p),
    onDeactivate: (fn) => api.onDeactivate(fn),
    onDoc: (fn) => api.doc.on(fn),
    afterChange: (fn) => api.drawing.afterChange(fn),
    commands: { add: (name, fn, help) => api.commands.add(name, [], fn, { help }), option: (k, l) => api.commands.option(k, l), run: (n) => api.commands.run(n), has: (n) => api.commands.has(n) },
    /** a palette (a panel section where the layout has no palettes) -> { el, show, hide, remove } */
    palette({ id, title, icon, side, render }) {
      if (typeof api.ui.palette === 'function') return api.ui.palette({ id, title, icon, side, render });
      let sec = null; const holder = document.createElement('div');
      try { sec = api.ui.panelSection({ id, title, render: (b) => { render(holder); b.append(holder); } }); } catch (e) { api.log('palette fallback', e); }   // i18n-ignore: developer log
      return { el: holder, show() { try { sec && sec.show && sec.show(); } catch { /* none */ } }, hide() { }, remove() { try { sec && sec.remove && sec.remove(); } catch { /* none */ } } };
    },
    propsSection(def) { return api.props.section(def); },
    problemsSource(def) { return api.problems ? api.problems.source(def) : null; },
    toolbar(def) { try { return api.toolbar ? api.toolbar.group(def) : null; } catch (e) { api.log('toolbar', e); return null; } },   // i18n-ignore: developer log
    selection: () => api.selection(),
    select: (ids) => api.select(ids),
    view: () => { const c = cc(); return c ? c.view : null; },
    zoomTo(box) { const c = cc(); if (c && c.host && c.host.zoomWindow && box) c.host.zoomWindow({ x: box.x0, y: box.y0 }, { x: box.x1, y: box.y1 }); },
    zoomAll() { const c = cc(); if (c && c.host && c.host.zoomExtents) c.host.zoomExtents(); },
    print: (s) => api.print(s),
    download(name, data, type) {
      const url = URL.createObjectURL(new Blob([data], { type })), a = Object.assign(document.createElement('a'), { href: url, download: name, hidden: true });
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
    },
    confirm: async (text, ok) => (typeof globalThis.ccConfirm === 'function' ? globalThis.ccConfirm(text, { ok }) : true),
    Worker: has && typeof Worker === 'function' ? Worker : null,
    dead,
  };
}
