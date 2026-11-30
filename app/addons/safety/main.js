/* SPDX-License-Identifier: Apache-2.0 */
/**
 * main.js — the Safety and requirements add-on (0.12 EC.22). The same file in every host; the app's own part is host.js.
 * Off until the person switches it on (Settings › Add-ons). lib/ holds byte-identical copies of the shared engines lib/trace and lib/risk and
 * of lib/safety, the add-on's own parts and its panel (`node tools/safety/sync.mjs`). Nothing is sent anywhere: the safety file is kept in the
 * drawing or part the host saves.
 */
import { mountPanel } from './lib/safety/panel.js';
import { makeHost } from './host.js';

function download(name, text, type = 'text/plain') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
/** The signed-in person's display name, as the app page gives it (never the email), or ''. */
function signedIn() { try { return String(JSON.parse(document.getElementById('cc-account')?.textContent || 'null')?.name || '').slice(0, 120); } catch { return ''; } }

export function activate(api) {
  const host = makeHost(api);
  let source = null;
  try { if (api.problems && typeof api.problems.source === 'function') source = api.problems.source({ id: 'safety', label: api.t('safety.name') }); } catch { source = null; }
  const ctx = { api, host, panel: null };
  api.ui.panelTab({
    id: 'safety', title: api.t('safety.name'),
    render: (body) => {
      if (ctx.panel && ctx.root && ctx.root.isConnected && body.contains(ctx.root)) return;   // a host that renders the tab again keeps the panel it has
      try { ctx.panel && ctx.panel.unmount(); } catch { /* gone */ }
      const root = document.createElement('div');
      root.setAttribute('data-safety-panel', '');
      body.replaceChildren(root);
      ctx.root = root;
      ctx.panel = mountPanel(root, { t: api.t, storage: api.storage, download, problems: source, signedIn: signedIn(), file: host.file, actions: host.actions, notes: host.notes });
    },
  });
  window.ccSafety = ctx;   // the tests and a lab pass reach the add-on here
  api.onDeactivate(() => { try { ctx.panel && ctx.panel.unmount(); } catch { /* the tab is gone already */ } if (window.ccSafety === ctx) delete window.ccSafety; });
}
