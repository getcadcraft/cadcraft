/* SPDX-License-Identifier: Apache-2.0 */
/**
 * main.js — the Board to enclosure add-on (0.12 EC.4, add-on API 1.3). The same file in every host; the app's own part is host.js.
 * Off until the person switches it on (Settings › Add-ons). The engine is lib/ (a byte-identical copy of lib/pcb, `node tools/boards/sync.mjs`).
 * The session (the agreed board, the proposals, the history) is kept in this browser's add-on storage; nothing is sent anywhere.
 */
import { mountPanel } from './panel.js';
import { makeHost } from './host.js';

function download(name, text, type = 'text/plain') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

export function activate(api) {
  const host = makeHost(api);
  const ctx = { api, host, panel: null, state: { session: null, side: host.side, open: null } };
  api.ui.panelTab({
    id: 'boardlink', title: api.t('boardlink.name'),
    render: (body) => {
      try { ctx.panel && ctx.panel.unmount(); } catch { /* the old pane is gone */ }
      const root = document.createElement('div');
      root.setAttribute('data-boardlink-panel', '');
      body.append(root);
      ctx.panel = mountPanel(root, { t: api.t, storage: api.storage, download, state: ctx.state, side: host.side, actions: host.actions, notes: host.notes, box: host.box });
    },
  });
  window.ccBoardLink = ctx;   // the tests and a lab pass reach the add-on here
  api.onDeactivate(() => { try { ctx.panel && ctx.panel.unmount(); } catch { /* the tab is gone already */ } if (window.ccBoardLink === ctx) delete window.ccBoardLink; });
}
