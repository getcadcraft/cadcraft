/* SPDX-License-Identifier: Apache-2.0 */
/**
 * OpenModelica link add-on for CadCraft (FX.761, add-on API 1.4). Works with the Fluid power add-on (globalThis.ccFluidPower): saves its circuit as one Modelica file, reads a
 * result file from a run the person made in their own OpenModelica and compares it with our engine, and in CadCraft Studio (permission engine.run) starts the OpenModelica
 * on the computer, as a separate program, to run the circuit, export an FMU or run a Modelica file of the person's own: either a copy the person already has or (FX.771,
 * permission engine.fetch) the one pinned copy this add-on can download, after the person agrees, from the OpenModelica project's own servers (engine/openmodelica-pin.json), check
 * and keep in a folder of its own. The add-on's files contain nothing of OpenModelica and CadCraft hosts none of it. Off until the person switches it on. Nothing of the person's
 * circuit is sent anywhere. An engineering aid, not an approval.
 */
import { makeHost } from './host.js';
import { CSS } from './ui/dom.js';
import { mountPanel } from './ui/panel.js';

export function activate(api) {
  const host = makeHost(api), t = host.t, doc0 = typeof document !== 'undefined' ? document : null;
  const dead = [];
  if (doc0 && !doc0.getElementById('ml-addon-css')) { const s = Object.assign(doc0.createElement('style'), { id: 'ml-addon-css', textContent: CSS }); doc0.head.append(s); dead.push(() => s.remove()); }
  const ctx = { api, host, t, storage: host.storage, panel: null };
  const handle = host.palette({ id: 'link', title: t('modelicalink.name'), icon: 'bi-arrow-left-right', side: 'right', render: (el) => { if (ctx.panel) ctx.panel.dispose(); ctx.panel = mountPanel(ctx); el.append(ctx.panel.el); } });
  window.ccModelicaLink = ctx;   // the tests and a lab pass reach the add-on here
  try { if (!host.storage.get('pal.seeded')) { handle && handle.show && handle.show(); host.storage.set('pal.seeded', '1'); } } catch { /* the person's own layout holds */ }
  api.onDeactivate(() => {
    for (const f of dead.splice(0).reverse()) { try { f(); } catch { /* gone */ } }
    try { ctx.panel && ctx.panel.dispose(); } catch { /* gone */ }
    try { handle && handle.remove(); } catch { /* gone */ }
    if (window.ccModelicaLink === ctx) delete window.ccModelicaLink;
  });
  return ctx;
}
