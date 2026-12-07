/* SPDX-License-Identifier: Apache-2.0 */
/**
 * runner.js: the page side of a run (FX.760). One job at a time; the engine runs in a Web Worker so the page stays live; Stop ends the worker.
 *   const r = createRunner({ url, Worker })        url: the worker script; Worker: the Worker class (the page's own; none = run in this thread, as the Node test does)
 *   r.run(circuit, opts, { onProgress }) -> Promise<{ ok, result, ms, stopped }>
 *   r.stop()                             -> ends the worker; the pending run resolves with { stopped: true }
 *   r.busy
 */
import { runJob } from './job.js';
export function createRunner({ url = null, Worker = null, inline = null } = {}) {
  let worker = null, pending = null;
  const finish = (v) => { const p = pending; pending = null; if (p) p.resolve(v); };
  const ensure = () => {
    if (worker) return worker;
    worker = new Worker(url, { type: 'module' });
    worker.onmessage = (ev) => {
      const m = ev.data;
      if (!pending) return;
      if (m.type === 'progress') { if (pending.onProgress) pending.onProgress(m); return; }
      if (m.type === 'done') finish({ ok: true, result: m.result, ms: m.ms, stopped: false, cmd: m.cmd });
    };
    worker.onerror = (ev) => { const msg = (ev && ev.message) || ''; try { worker.terminate(); } catch { /* gone */ } worker = null; finish({ ok: false, error: msg, stopped: false }); };
    return worker;
  };
  const api = {
    get busy() { return !!pending; },
    run(circuit, opts = {}, { onProgress = null, cmd = 'simulate' } = {}) {
      if (pending) return Promise.resolve({ ok: false, error: 'busy', stopped: false });
      return new Promise((resolve) => {
        pending = { resolve, onProgress };
        if (!Worker) {   // no worker (the Node test, or a page that cannot start one): the same code in this thread, without progress
          queueMicrotask(() => { const out = runJob({ cmd, circuit, opts }, (m) => { if (m.type === 'progress' && onProgress) onProgress(m); }); finish({ ok: true, result: out.result, ms: out.ms, stopped: false, cmd }); });
          return;
        }
        try { ensure().postMessage({ cmd, circuit, opts }); } catch (e) { finish({ ok: false, error: String(e && e.message || e), stopped: false }); }
      });
    },
    stop() { if (worker) { try { worker.terminate(); } catch { /* gone */ } worker = null; } finish({ ok: false, stopped: true }); },
    dispose() { api.stop(); },
  };
  return api;
}
