/* SPDX-License-Identifier: Apache-2.0 */
/**
 * main.js — the Fiber networks add-on (0.12 EC.3, add-on API 1.4). The same file in every host; the app's own part is host.js.
 * Off until the person switches it on (Settings › Add-ons). The engine and the panel are lib/ (lib/fiber plus the form kit lib/panelcheck/ui.js,
 * copied by `node tools/panels/sync.mjs`). Nothing is sent anywhere.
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
    id: 'fiber', title: api.t('fiber.name'),
    render: (body) => {
      const root = document.createElement('div');
      root.setAttribute('data-fiber-panel', '');
      body.append(root);
      ctx.panel = mountPanel(root, { t: api.t, storage: api.storage, download, notes: host.notes, drawPlan: host.drawPlan, drawMap: host.drawMap });
    },
  });
  window.ccFiber = ctx;   // the tests and a lab pass reach the add-on here
  api.onDeactivate(() => { try { ctx.panel && ctx.panel.unmount(); } catch { /* the tab is gone already */ } if (window.ccFiber === ctx) delete window.ccFiber; });
}
