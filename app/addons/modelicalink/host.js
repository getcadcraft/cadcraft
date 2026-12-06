/* SPDX-License-Identifier: Apache-2.0 */
/**
 * host.js: the OpenModelica link's adapter for CadCraft (copied from tools/modelicalink/src/modelicalink/hosts/cadcraft.js by tools/modelicalink/sync.mjs). FX.761.
 * Everything the add-on asks of the app goes through this one file, so a second host needs one new adapter and nothing else:
 *   t, api, doc, storage, url(path), log, palette(def), download(name, data, mime), bridge(), fluid(), open(url)
 */
export function makeHost(api) {
  const has = typeof window !== 'undefined' && typeof document !== 'undefined';
  return {
    id: 'cadcraft',
    api,
    t: api.t,
    get doc() { return api.doc; },
    storage: api.storage,
    log: (...a) => api.log(...a),
    url: (p) => api.url(p),
    onDeactivate: (fn) => api.onDeactivate(fn),
    /** a palette (a panel section where the layout has no palettes) -> { el, show, hide, remove } */
    palette({ id, title, icon, side, render }) {
      if (typeof api.ui.palette === 'function') return api.ui.palette({ id, title, icon, side, render });
      let sec = null; const holder = document.createElement('div');
      try { sec = api.ui.panelSection({ id, title, render: (b) => { render(holder); b.append(holder); } }); } catch (e) { api.log('palette fallback', e); }   // i18n-ignore: developer log
      return { el: holder, show() { try { sec && sec.show && sec.show(); } catch { /* none */ } }, hide() { }, remove() { try { sec && sec.remove && sec.remove(); } catch { /* none */ } } };
    },
    download(name, data, type) {
      const url = URL.createObjectURL(new Blob([data], { type })), a = Object.assign(document.createElement('a'), { href: url, download: name, hidden: true });
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
    },
    /** Studio's engines bridge, or null in a browser */
    bridge: () => (has && window.cadcraftDesktop && window.cadcraftDesktop.engines && typeof window.cadcraftDesktop.engines.addonStart === 'function' && typeof window.cadcraftDesktop.engines.status === 'function' ? window.cadcraftDesktop.engines : null),
    /** the Fluid power add-on's module, or null while it is not on */
    fluid: () => (globalThis.ccFluidPower && typeof globalThis.ccFluidPower.readCircuitFromDrawing === 'function' ? globalThis.ccFluidPower : null),
    /** the page of an add-on in the Library, in a new tab */
    open(url) { if (has) window.open(url, '_blank', 'noopener'); },
  };
}
