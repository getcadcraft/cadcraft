/* SPDX-License-Identifier: Apache-2.0 */
/** The run worker (FX.760): a module worker; the page starts it with new Worker(url, { type: 'module' }) and ends it with terminate() for Stop. */
import { runJob, pack } from './job.js';
self.onmessage = (ev) => {
  const msg = ev.data || {};
  runJob(msg, (m) => {
    if (m.type === 'done' && m.result && m.result.t) self.postMessage(m, pack(m.result));
    else self.postMessage(m);
  });
};
