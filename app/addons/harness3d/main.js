/* SPDX-License-Identifier: Apache-2.0 */
/**
 * main.js — the Harness in 3-D add-on (0.12 EC.3.2, add-on API 1.3). The same file in every host; the app's own part is host.js.
 * Off until the person switches it on (Settings › Add-ons). The engine and the panel are lib/ (a byte-identical copy of lib/harness3d plus the form kit
 * lib/panelcheck/ui.js, `node tools/panels/sync.mjs`). Everything is calculated in the page; nothing is sent anywhere.
 */
import { mountPanel } from './lib/panel.js';
import { makeHost } from './host.js';

function download(name, text, type = 'text/plain') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

export function activate(api) {
  const host = makeHost(api);
  const ctx = { api, host, panel: null };
  api.ui.panelTab({
    id: 'harness3d', title: api.t('harness3d.name'),
    render: (body) => {
      const root = document.createElement('div');
      root.setAttribute('data-harness3d-panel', '');
      body.append(root);
      if (ctx.panel) { try { ctx.panel.unmount(); } catch { /* the tab is gone already */ } }   // a redraw of the tab: a round of clicking must not outlive its panel
      ctx.panel = mountPanel(root, { t: api.t, storage: api.storage, download, notes: host.notes, readAssembly: host.readAssembly, wires: host.wires, applyLengths: host.applyLengths, show: host.show, pickPoint: host.pickPoint });
    },
  });
  window.ccHarness3d = ctx;   // the tests and a lab pass reach the add-on here
  api.onDeactivate(() => { try { ctx.panel && ctx.panel.unmount(); } catch { /* the tab is gone already */ } if (window.ccHarness3d === ctx) delete window.ccHarness3d; });
}
