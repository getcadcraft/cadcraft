/* SPDX-License-Identifier: Apache-2.0 */
/**
 * main.js — the Firmware add-on (0.12 EC.17, add-on API 1.4). The same file in every host; the app's own part is host.js.
 * Off until the person switches it on (Settings › Add-ons). The engine and the panel are lib/firmware (a byte-identical copy of the
 * repo's lib/firmware, `node tools/firmware/sync.mjs`). Reading C, the checks, the figures, the memory map and the project starts run in
 * the page and send nothing anywhere. Building, flashing and asking git go through Studio's add-on run (permission engine.run,
 * docs/ADDONS-SPEC.md § 16): Node starts engine/cc-firmware-run.mjs, which starts the person's own programs. A browser has no such
 * bridge, and the panel says so.
 */
import { mountPanel } from './lib/firmware/panel.js';
import { firmwareBridge } from './lib/firmware/run.js';
import { makeHost } from './host.js';
import { ownDataStore } from './lib/owndata/host.js';

function download(name, data, type = 'text/plain') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

export function activate(api) {
  const host = makeHost(api);
  let source = null;
  try { if (api.problems && typeof api.problems.source === 'function') source = api.problems.source({ id: 'firmware', label: api.t('firmware.name') }); } catch { source = null; }
  let scriptBytes = null;
  const script = async () => { if (!scriptBytes) { const r = await fetch(api.url('engine/cc-firmware-run.mjs')); if (!r.ok) throw new Error('engine/cc-firmware-run.mjs'); scriptBytes = new Uint8Array(await r.arrayBuffer()); } return scriptBytes; };
  const ctx = { api, host, panel: null };
  api.ui.panelTab({
    id: 'firmware', title: api.t('firmware.name'),
    render: (body) => {
      const root = document.createElement('div');
      root.setAttribute('data-firmware-panel', '');
      body.append(root);
      ctx.panel = mountPanel(root, { t: api.t, storage: api.storage, download, problems: source, bridge: firmwareBridge(window), script, notes: host.notes, ownData: { store: ownDataStore(api) } });
    },
  });
  window.ccFirmware = ctx;   // the tests and a lab pass reach the add-on here
  api.onDeactivate(() => { try { ctx.panel && ctx.panel.unmount(); } catch { /* the tab is gone already */ } if (window.ccFirmware === ctx) delete window.ccFirmware; });
}
