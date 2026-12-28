/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: codes only */
/**
 * ifc-link-worker.js — the module Worker behind ifc-link-ui.js (MW.1364): the IFC reader is loaded here, only when a .ifc is
 * picked. A worker has no import map, so the page sends the URL of manifold-3d (openings).
 *   → { cmd: 'levels' | 'plan', bytes, opts, manifoldUrl }, { go: bool } (answer to `big`)
 *   ← { progress: [done, total] } … { big: triangles } … then { out } | { error, code }
 */
import { ifcLevels, ifcPlan } from './ifc-link.js';

let answer = null;
self.onmessage = async (e) => {
  if (e.data?.go !== undefined) { answer?.(!!e.data.go); return; }
  const { cmd, bytes, opts = {}, manifoldUrl } = e.data || {};
  try {
    if (cmd === 'levels') { self.postMessage({ out: ifcLevels(new Uint8Array(bytes)) }); return; }
    let manifold = null;
    if (manifoldUrl) {
      try { const mod = await import(manifoldUrl); manifold = await (mod.default || mod)(); manifold.setup?.(); } catch { manifold = null; }
    }
    const out = await ifcPlan(new Uint8Array(bytes), { ...opts, manifold,
      onProgress: (done, total) => self.postMessage({ progress: [done, total] }),
      confirmBig: (triangles) => new Promise((done) => { answer = done; self.postMessage({ big: triangles }); }),
    });
    self.postMessage({ out });
  } catch (err) {
    self.postMessage({ error: String(err?.message || err), code: err?.code || null });
  }
};
