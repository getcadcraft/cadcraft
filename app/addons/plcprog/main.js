/* SPDX-License-Identifier: Apache-2.0 */
/**
 * main.js — the PLC programming add-on (0.12 EC.18, add-on API 1.4). The same file in every host; the app's own part is host.js.
 * Off until the person switches it on (Settings › Add-ons). The engine is lib/plc (a byte-identical copy of the shared PLC engine) and
 * lib/plcprog (the panel and the planner); `node tools/plcprog/sync.mjs` copies them. Nothing is sent anywhere and no controller is contacted.
 */
import { mountPanel } from './lib/plcprog/panel.js';
import { mountExtras } from './lib/plcprog/panel2.js';
import { makeHost } from './host.js';

function download(name, text, type = 'text/plain') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

export function activate(api) {
  const host = makeHost(api);
  let source = null;
  try { if (api.problems && typeof api.problems.source === 'function') source = api.problems.source({ id: 'plcprog', label: api.t('plcprog.name') }); } catch { source = null; }
  const ctx = { api, host, panel: null, extras: null };
  api.ui.panelTab({
    id: 'plcprog', title: api.t('plcprog.name'),
    render: (body) => {
      const root = document.createElement('div');
      root.setAttribute('data-plcprog-panel', '');
      body.append(root);
      ctx.panel = mountPanel(root, { t: api.t, storage: api.storage, download, problems: source, actions: host.actions, notes: host.notes });
      ctx.extras = mountExtras(root.querySelector('.plcprog-panel'), { api: ctx.panel, t: api.t, download });
    },
  });
  window.ccPlcProg = ctx;   // the tests and a lab pass reach the add-on here
  api.onDeactivate(() => { try { ctx.panel && ctx.panel.unmount(); } catch { /* the tab is gone already */ } if (window.ccPlcProg === ctx) delete window.ccPlcProg; });
}
