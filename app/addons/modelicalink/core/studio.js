/* SPDX-License-Identifier: Apache-2.0 */
/**
 * studio.js: the add-on's run code (FX.761): what the buttons "Run on OpenModelica", "Export FMU", "Check OpenModelica" and "Run a Modelica file" do through
 * CadCraft Studio's engine.run (window.cadcraftDesktop.engines). DOM-free: it takes the bridge and the run script's bytes as arguments, so the Node test hands it a
 * stand-in bridge that runs the real script (bin/test-modelicalink.mjs). Every call returns a plain object and never throws.
 *
 *   studioBridge(win)                    -> the bridge or null (a browser, a tablet, a Studio without engines)
 *   probe({ bridge, script, programPath })                       -> run der(x) = -x once: { ok, found, version, program, source, message }
 *   runCircuit({ bridge, script, circuit, programPath, ... })    -> { ok, result, record, log, problems, prep, ms }
 *   exportFmu({ bridge, script, circuit, fmuType, ... })         -> { ok, fmu: { name, bytes }, record, log, problems }
 *   runModelicaFile({ bridge, script, files, main, className, stopTime, ... }) -> { ok, result, record, log, problems }
 * common options: programPath (full path of omc or its folder; '' = look for it), signal (AbortSignal), onProgress(fraction, lines), name (package name),
 * timeLimitSeconds. `script` is the bytes of engine/cc-openmodelica-run.mjs.
 * What the person's computer runs: the run script, with Node, and the person's own omc. Nothing of OpenModelica is in the add-on.
 */
import { prepareJob, readJob, makePackage, studioRunner, firmwareBridge, DECL } from '../lib/fluidpower/openmodelica.js';
import { DEFAULT_NAME } from './link.js';
import { runBridge } from './pin.js';

export const studioBridge = (win = globalThis) => firmwareBridge(win);
export { DECL };

const SRC = { kind: 'engine', name: 'cc-modelicalink' };
const prob = (code, text, vars = {}, severity = 'error') => ({ id: 'ml:' + code, code, severity, text, about: [], source: SRC, vars });
/** what a failure code from Studio's bridge means, in the words the page shows (keys are resolved by the panel) */
export const BRIDGE_CODES = ['studio_only', 'no_node', 'cancelled', 'not_allowed', 'bridge', 'unavailable'];

async function go({ bridge, script, prep, programPath, prefer, signal, onProgress, name }) {
  const t0 = Date.now();
  if (!prep.ok) return { ok: false, problems: prep.problems, prep, ms: 0 };
  // i18n-ignore: fallback text inside a problem record; the panel shows modelicalink.run.code.studio_only for this code
  if (!bridge) return { ok: false, problems: [prob('studio_only', 'This needs CadCraft Studio.')], prep, ms: 0, code: 'studio_only' };
  let pkg;
  // FX.771: "own" = the person's own OpenModelica is used first when both it and our kept copy exist (the run script reads job.prefer)
  const files = { ...prep.files };
  if (prefer === 'own') { try { const j = JSON.parse(files['openmodelica-job.json']); j.prefer = 'own'; files['openmodelica-job.json'] = JSON.stringify(j, null, 2); } catch { /* the job stays as it is */ } }
  try { pkg = makePackage({ files, script }); } catch (e) { return { ok: false, problems: [prob('package', String(e && e.message || e))], prep, ms: 0 }; }
  // the run declares {data}: the run script then finds the copy this add-on keeps (core/pin.js); an old Studio refuses that and gets the old declaration
  const rb = runBridge(bridge);
  const runner = studioRunner(rb, { name: name || DECL.name, addon: DECL.addon });
  let r;
  try { r = await runner.run(pkg, { signal, onProgress }); } catch (e) {
    const code = (e && e.code) || 'bridge';
    return { ok: false, code, problems: [prob(code, String(e && e.message || code), { code })], prep, ms: Date.now() - t0 };
  }
  const rj = readJob({ ...r.files, ...(r.record ? { 'cc-run.json': JSON.stringify(r.record) } : {}) }, prep.map);
  return { ok: rj.ok, rj, result: rj.result, record: r.record, log: rj.log, fmu: rj.fmu, problems: rj.problems, prep, ms: Date.now() - t0, code: r.record && r.record.code, legacy: rb.legacy };
}
const common = (o) => ({ programPath: String(o.programPath || ''), timeLimitSeconds: o.timeLimitSeconds });
// o.prefer ('ours' | 'own') is read by go() itself

export async function runCircuit(o) {
  const prep = prepareJob(o.circuit, { name: o.name || DEFAULT_NAME, action: 'simulate', outputFormat: o.outputFormat || 'csv', tolerance: o.tolerance, method: o.method, ...common(o) });
  return go({ ...o, prep });
}
export async function exportFmu(o) {
  const type = ['me', 'cs', 'me_cs'].includes(o.fmuType) ? o.fmuType : 'me';
  const prep = prepareJob(o.circuit, { name: o.name || DEFAULT_NAME, action: 'fmu', fmu: { version: '2.0', type }, ...common(o) });
  return go({ ...o, prep });
}
export async function runModelicaFile(o) {
  const files = o.files || {};
  const mainText = files[o.main];
  // i18n-ignore: fallback text inside a problem record; the panel's own check (modelicalink.own.none) stops an empty file before this runs
  if (typeof mainText !== 'string' || !mainText.trim()) return { ok: false, problems: [prob('file.empty', 'The Modelica file is empty or was not chosen.')], ms: 0 };
  const extraFiles = {};
  for (const [n, txt] of Object.entries(files)) if (n !== o.main) extraFiles[n] = txt;
  const prep = prepareJob(mainText, { className: o.className, stopTime: Number(o.stopTime) > 0 ? Number(o.stopTime) : 10, intervals: o.intervals || 500, tolerance: o.tolerance || 1e-6, extraFiles, outputFormat: 'csv', ...common(o) });
  return go({ ...o, prep });
}
/** "is OpenModelica there?": one tiny real run of der(x) = -x through the same runner. Says which copy ran and its version, or why none did. */
export async function probe(o) {
  const mo = 'model CcProbe\n  Real x(start = 1, fixed = true);\nequation\n  der(x) = -x;\nend CcProbe;\n';
  const prep = prepareJob(mo, { className: 'CcProbe', stopTime: 1, intervals: 10, tolerance: 1e-6, outputFormat: 'csv', ...common(o) });
  const r = await go({ ...o, prep });
  const rec = r.record || {};
  if (rec.code === 'openmodelica_not_found') return { ok: false, found: false, message: rec.message || '', tried: rec.tried || [], ms: r.ms };
  if (!r.ok && !rec.program) return { ok: false, found: false, code: r.code, problems: r.problems, message: (r.problems[0] && r.problems[0].text) || '', ms: r.ms };
  return { ok: !!r.ok, found: !!rec.program, version: rec.programVersion || '', program: rec.program || '', source: rec.source || '', ms: r.ms, problems: r.problems };
}
