/* SPDX-License-Identifier: Apache-2.0 */
/**
 * main.js — the Test bench add-on (0.12 EC.21, add-on API 1.4). The same file in every host; the app's own part is host.js.
 * Off until the person switches it on (Settings › Add-ons). The engine and the panel are lib/ (byte-identical copies of lib/bench and
 * lib/buslab, `node tools/buslab/sync.mjs`). Everything runs in the page; nothing is sent anywhere. A device on the person's computer
 * is reached only inside CadCraft Studio, through the add-on run Studio already has (permission engine.run: node + engine/cc-buslab-run.mjs).
 */
import { mountPanel } from './lib/bench/panel.js';
import { studioBridge, studioRunner, declFor, SCRIPT } from './lib/buslab/runner.js';
import { makeHost } from './host.js';

function download(name, data, type = 'text/plain') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

export function activate(api) {
  const host = makeHost(api), bridge = studioBridge(window);
  let scriptBytes = null;
  const script = async () => { if (!scriptBytes) { const r = await fetch(api.url(SCRIPT)); if (!r.ok) throw new Error(SCRIPT); scriptBytes = new Uint8Array(await r.arrayBuffer()); } return scriptBytes; };
  const ctx = { api, host, panel: null, runner: bridge ? studioRunner(bridge, declFor('testbench', api.t('testbench.name'))) : null };
  api.ui.panelTab({
    id: 'testbench', title: api.t('testbench.name'),
    render: (body) => {
      const root = document.createElement('div');
      root.setAttribute('data-bench-panel', '');
      body.append(root);
      ctx.panel = mountPanel(root, { t: api.t, storage: api.storage, download, runner: ctx.runner, script, actions: host.actions, notes: host.notes });
    },
  });
  window.ccBench = ctx;   // the tests and a lab pass reach the add-on here
  api.onDeactivate(() => { try { ctx.panel && ctx.panel.unmount(); } catch { /* the tab is gone already */ } if (window.ccBench === ctx) delete window.ccBench; });
}
