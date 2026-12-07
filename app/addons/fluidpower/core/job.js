/* SPDX-License-Identifier: Apache-2.0 */
/**
 * job.js: what the run worker does (FX.760). DOM-free so the Node test runs the very same code. worker.js wraps it in onmessage / postMessage.
 *   runJob({ cmd: 'simulate' | 'steady' | 'validate', circuit, opts }, post)  -> the final message (also passed to post)
 * Messages posted: { type: 'progress', t, tEnd, steps, ms } at most every 100 ms while a simulation runs, then { type: 'done', cmd, result, ms }.
 * The simulation is the engine's own simulate(); `onProgress` is its optional hook (added for this add-on). Stop is the page ending the worker.
 */
import { simulate, steady } from '../lib/fluidpower/solve.js';
import { validate } from '../lib/fluidpower/circuit.js';
import { msg } from '../lib/fluidpower/messages.js';

/** series arrays as Float64Array (so the page can take them without a copy); returns the list of buffers to transfer */
export function pack(result) {
  const buffers = [];
  const f = (a) => { const x = a instanceof Float64Array ? a : Float64Array.from(a); buffers.push(x.buffer); return x; };
  if (result && result.t) result.t = f(result.t);
  if (result && result.series) for (const k of Object.keys(result.series)) result.series[k] = f(result.series[k]);
  return buffers;
}
export function runJob(msg, post = () => {}) {
  const t0 = Date.now();
  let result;
  if (msg.cmd === 'simulate') {
    let last = 0;
    result = simulate(msg.circuit, { ...(msg.opts || {}), onProgress: (t, tEnd, steps) => { const now = Date.now(); if (now - last >= 100) { last = now; post({ type: 'progress', t, tEnd, steps, ms: now - t0 }); } } });
  } else if (msg.cmd === 'steady') result = steady(msg.circuit, msg.opts || {});
  else if (msg.cmd === 'validate') result = validate(msg.circuit);
  else result = { ok: false, problems: [{ id: 'job', code: 'job.unknown', severity: 'error', text: msg('fluidpower.say.job.unknown'), about: [] }] };
  const out = { type: 'done', cmd: msg.cmd, result, ms: Date.now() - t0 };
  post(out);
  return out;
}
