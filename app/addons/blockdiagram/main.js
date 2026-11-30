/* SPDX-License-Identifier: Apache-2.0 */
/**
 * main.js — the Block diagram add-on (0.12 EC.14, add-on API 1.4). The same file in every host; the app's own part is host.js.
 * Off until the person switches it on (Settings › Add-ons). The engine is lib/sys (a byte-identical copy of the shared system-model
 * engine) and the panel is lib/blockdiagram (`node tools/blockdiagram/sync.mjs`). Nothing is sent anywhere. Since EC.14.2 the target section can ask CadCraft Studio (permission engine.run) to build and run the generated
 * code with the person's own compiler; in a browser there is no such bridge and nothing is run.
 */
import { mountPanel } from './lib/blockdiagram/panel.js';
import { makeHost } from './host.js';
import { firmwareBridge } from './lib/firmware/run.js';

function download(name, text, type = 'text/plain') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

export function activate(api) {
  const host = makeHost(api);
  let source = null;
  try { if (api.problems && typeof api.problems.source === 'function') source = api.problems.source({ id: 'blockdiagram', label: api.t('blockdiagram.name') }); } catch { source = null; }
  let scriptBytes = null;   // Studio's runner script (the same file the Firmware add-on uses), fetched when a run is asked for
  const script = async () => { if (!scriptBytes) { const r = await fetch(api.url('engine/cc-firmware-run.mjs')); if (!r.ok) throw new Error('engine/cc-firmware-run.mjs'); scriptBytes = new Uint8Array(await r.arrayBuffer()); } return scriptBytes; };
  const ctx = { api, host, panel: null };
  api.ui.panelTab({
    id: 'blockdiagram', title: api.t('blockdiagram.name'),
    render: (body) => {
      if (ctx.panel) { try { ctx.panel.unmount(); } catch { /* the old tab body is gone */ } }
      const root = document.createElement('div');
      root.setAttribute('data-blockdiagram-panel', '');
      body.append(root);
      ctx.panel = mountPanel(root, { t: api.t, storage: api.storage, download, problems: source, actions: host.actions, notes: host.notes, bridge: firmwareBridge(window), script });
    },
  });
  window.ccBlockDiagram = ctx;   // the tests and a lab pass reach the add-on here
  api.onDeactivate(() => { try { ctx.panel && ctx.panel.unmount(); } catch { /* the tab is gone already */ } if (window.ccBlockDiagram === ctx) delete window.ccBlockDiagram; });
}
