/* SPDX-License-Identifier: Apache-2.0 */
/**
 * hosts/cadcraft.js — the CadCraft adapter of Fluid power 3D (copied to host.js by tools/fluidpower3d/sync.mjs; FX.766 phase 4).
 * CadCraft has the diagram, BimCraft the model: this side reads the circuit from the drawing through what the Fluid power add-on exposes
 * (globalThis.ccFluidPower: readCircuitFromDrawing, run) and never changes that add-on. It needs the Fluid power add-on to be on.
 */
export function makeHost(api) {
  return {
    kind: 'cadcraft', api, t: api.t, storage: api.storage,
    /** the Fluid power add-on's module API, or null when it is off */
    fluid: () => (globalThis.ccFluidPower && typeof globalThis.ccFluidPower.readCircuitFromDrawing === 'function' ? globalThis.ccFluidPower : null),
    fileName: () => { try { return String((api.doc && (api.doc.name || (api.doc.meta && api.doc.meta.name))) || 'drawing'); } catch { return 'drawing'; } },
    select(ids) { try { api.select(ids); } catch { /* nothing to select */ } },
    palette({ id, title, icon, side, render }) {
      if (typeof api.ui.palette === 'function') return api.ui.palette({ id, title, icon, side, render });
      let sec = null; const holder = document.createElement('div');
      try { sec = api.ui.panelSection({ id, title, render: (b) => { render(holder); b.append(holder); } }); } catch (e) { api.log('palette fallback', e); }   // i18n-ignore: developer log
      return { el: holder, show() { try { sec && sec.show && sec.show(); } catch { /* none */ } }, hide() { }, remove() { try { sec && sec.remove && sec.remove(); } catch { /* none */ } } };
    },
  };
}
