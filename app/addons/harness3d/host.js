/* SPDX-License-Identifier: Apache-2.0 */
/**
 * host.js — the Harness in 3-D adapter for CadCraft (copied from tools/panels/src/harness3d/hosts/cadcraft.js by tools/panels/sync.mjs). 0.12 EC.3.2.
 * CadCraft is where the wire list lives (the Harness add-on). An add-on may not import another add-on, so the two meet through two functions the Harness
 * add-on puts on `window`: ccHarnessWires() gives the wire list (id, from / to device tags, gauge and its diameter) and ccHarnessApplyLengths([{ id, mm }])
 * writes each routed length back as that wire's fixed length (one undo step; a wire is found by its id: number the wires first with HNUM).
 * CadCraft has no 3-D assembly: the model is read from an OBJ or STL file.
 */
export function makeHost(api) {
  const t = api.t;
  const fn = (name) => (typeof window !== 'undefined' && typeof window[name] === 'function' ? window[name] : null);
  return {
    id: 'cadcraft', notes: [t('harness3d.cad.note')],
    wires: () => { const f = fn('ccHarnessWires'); if (!f) throw new Error(t('harness3d.cad.noharness')); return f(); },
    applyLengths: (list) => { const f = fn('ccHarnessApplyLengths'); if (!f) throw new Error(t('harness3d.cad.noharness')); return f(list); },
  };
}
