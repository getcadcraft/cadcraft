/* SPDX-License-Identifier: Apache-2.0 */
/**
 * main.js — the Board design add-on (0.12 EC.1, add-on API 1.4). The same file in every host; the app's own part is host.js.
 * Off until the person switches it on (Settings › Add-ons). The engine is lib/ (a byte-identical copy of lib/pcb, `node tools/boards/sync.mjs`).
 * Nothing is sent anywhere. `window.ccBoards` is how the Board to enclosure add-on, the tests and a lab pass reach the board.
 */
import { mountPanel } from './panel.js';
import { makeHost } from './host.js';

function download(name, data, type = 'text/plain') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

export function activate(api) {
  const host = makeHost(api);
  let source = null;
  try { if (api.problems && typeof api.problems.source === 'function') source = api.problems.source({ id: 'boards', label: api.t('boards.name') }); } catch { source = null; }
  const ctx = { api, host, panel: null, boardJson: () => (ctx.panel ? ctx.panel.boardJson() : null), setBoard: (json, label) => (ctx.panel ? ctx.panel.setBoard(json, label) : false) };
  api.ui.panelTab({
    id: 'boards', title: api.t('boards.name'),
    render: (body) => {
      const root = document.createElement('div');
      root.setAttribute('data-boards-panel', '');
      body.append(root);
      ctx.panel = mountPanel(root, { t: api.t, storage: api.storage, download, problems: source, actions: host.actions, sources: host.sources, notes: host.notes, takeoff: host.takeoff, view: host.view });
    },
  });
  window.ccBoards = ctx;
  api.onDeactivate(() => { try { ctx.panel && ctx.panel.unmount(); } catch { /* the tab is gone already */ } try { source && source.dispose && source.dispose(); } catch { /* gone */ } if (window.ccBoards === ctx) delete window.ccBoards; });
}
