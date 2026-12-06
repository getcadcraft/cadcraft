/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: the texts here are fallbacks inside problem records; the panel shows the language-file sentence for every code it knows (modelicalink.copy.code.*) and the script's own plain message otherwise. */
/**
 * pin.js: the add-on's own copy of OpenModelica (FX.771). DOM-free, never throws: it takes the Studio bridge and the add-on's own files (the get script, the run script and the pin file)
 * as arguments, so the Node test hands it a stand-in bridge that runs the real script. What the add-on does here, in words: it asks Studio to run engine/cc-openmodelica-get.mjs
 * with Node in two ways. `status` only looks at the add-on's own folder. `get` downloads the files the pin names, from the hosts the pin names (Studio asks the person once for
 * exactly those hosts), checks every size and SHA-256 and only then unpacks and switches. `remove` deletes what the add-on keeps. The add-on contains none of OpenModelica.
 *
 *   pinInfo(pinText, platformKey)             -> { ok, key, version, kind, bytes, files, hosts, licence, testedWith, ... } for the words on the buttons, or { ok: false }
 *   hostsOf(pin, platformKey)                 -> the host names of the pinned addresses (what Studio's second question lists)
 *   pinStatus({ bridge, scripts, signal })    -> { ok, record, code, message }     one tiny job that only looks at the folder; no network
 *   pinGet({ bridge, scripts, signal, onProgress, force }) -> { ok, record, code, message, lines }
 *   pinRemove({ bridge, scripts, signal })    -> { ok, record, ... }
 *   runBridge(bridge)                         -> the bridge a RUN uses (declares {data} so the run script finds the kept copy; falls back to the old declaration on an old Studio)
 * `scripts` = { get: Uint8Array, run: Uint8Array, pin: Uint8Array }: the add-on's own files engine/cc-openmodelica-get.mjs, engine/cc-openmodelica-run.mjs, engine/openmodelica-pin.json.
 */
import { zipStored } from '../lib/chip/run/zip.js';
import { studioRunner, resultOf, DECL } from '../lib/fluidpower/openmodelica.js';

export const GET_SCRIPT = 'engine/cc-openmodelica-get.mjs';
export const RUN_SCRIPT = 'engine/cc-openmodelica-run.mjs';
export const PIN_PATH = 'engine/openmodelica-pin.json';
export const PIN_JOB = 'openmodelica-pin-job.json';
const BASE = { addon: DECL.addon, name: DECL.name, programs: DECL.programs.slice() };

const SRC = { kind: 'engine', name: 'cc-modelicalink' };
const prob = (code, text, vars = {}) => ({ id: 'ml:' + code, code, severity: 'error', text, about: [], source: SRC, vars });
const dec = new TextDecoder(), enc = new TextEncoder();

/** the key of this computer in the pin ('linux-x64', 'windows-x64'); the runner says it in its own status too, this is only for a page that has no status yet */
export const platformKeyOf = (win = globalThis) => {
  const p = String((win && win.cadcraftDesktop && win.cadcraftDesktop.platform) || '').toLowerCase();
  return p === 'windows' ? 'windows-x64' : p === 'linux' ? 'linux-x64' : '';
};

export function hostsOf(pin, key) {
  const e = pin && pin.platforms && pin.platforms[key];
  if (!e || !Array.isArray(e.files)) return [];
  const out = new Set();
  for (const f of e.files) { try { out.add(new URL(f.url).hostname); } catch { /* the runner refuses it */ } }
  return [...out].sort();
}

export function pinInfo(pinText, key) {
  let pin = null;
  try { pin = JSON.parse(typeof pinText === 'string' ? pinText : dec.decode(pinText)); } catch { return { ok: false }; }
  if (!pin || pin.format !== 'cadcraft-openmodelica-pin') return { ok: false };
  const e = pin.platforms && pin.platforms[key];
  if (!e) return { ok: false, pin, key };
  return {
    ok: true, pin, key, version: e.version, kind: e.kind, label: e.label || '', files: e.files.length, bytes: e.files.reduce((s, f) => s + f.bytes, 0), hosts: hostsOf(pin, key),
    licence: pin.licence || {}, project: pin.project || {}, testedWith: pin.testedWith || '', versionNote: e.versionNote || '', needs: (e.needs || []).map((n) => n.label),
  };
}

/** declarations: STATUS and REMOVE ask for no download; GET names the hosts (Studio's second question); RUN passes {data} so the run script can find the kept copy */
const decl = (script, extra = {}) => ({ ...BASE, script, args: ['{script}', '{job}', '{data}'], ...extra });
export const declFor = (action, hosts = []) => (action === 'get' ? decl(GET_SCRIPT, { fetch: hosts.slice() }) : action === 'run' ? decl(RUN_SCRIPT) : decl(GET_SCRIPT));

/** wraps Studio's bridge so every addonFind / addonPick / addonStart carries `decl`; an old Studio that refuses it as `invalid` gets `fallback` instead (and `legacy` turns true) */
export function declBridge(bridge, d, fallback = null) {
  if (!bridge) return null;
  const w = { legacy: false };
  const wrap = (fn) => async (_ignored, ...rest) => {
    try { return await bridge[fn](d, ...rest); } catch (e) {
      if (fallback && /^invalid:/.test(String((e && e.message) || e))) { w.legacy = true; return bridge[fn](fallback, ...rest); }
      throw e;
    }
  };
  return { addonFind: wrap('addonFind'), addonPick: wrap('addonPick'), addonStart: wrap('addonStart'), status: (j) => bridge.status(j), result: (j) => bridge.result(j), cancel: (j) => bridge.cancel(j), get legacy() { return w.legacy; } };
}
/** the bridge a run (simulate, FMU, a file of the person's own) goes through */
export const runBridge = (bridge) => declBridge(bridge, declFor('run'), { ...DECL });

const codeText = {
  studio_only: 'This needs CadCraft Studio.',
  studio_old: 'This needs a newer CadCraft Studio: the one on this computer cannot give the add-on a folder of its own.',
};
const fromError = (e) => { const m = /^([a-z0-9_]+):/.exec(String((e && e.message) || e || '')); return (e && e.code) || (m && m[1]) || 'bridge'; };

async function runAction(action, { bridge, scripts, signal, onProgress, force = false, hosts = [] }) {
  if (!bridge) return { ok: false, code: 'studio_only', message: codeText.studio_only, problems: [prob('studio_only', codeText.studio_only)] };
  if (!scripts || !scripts.get || !scripts.run || !scripts.pin) return { ok: false, code: 'noscript', message: 'The add-on\'s own files could not be read.', problems: [prob('noscript', 'The add-on\'s own files could not be read.')] };
  const job = { format: 'cadcraft-openmodelica-pin-job', version: 1, action, ...(force ? { force: true } : {}) };
  let pkg;
  try {
    pkg = zipStored({ [GET_SCRIPT]: scripts.get, [RUN_SCRIPT]: scripts.run, [PIN_PATH]: scripts.pin, [PIN_JOB]: enc.encode(JSON.stringify(job)), 'README.txt': enc.encode('CadCraft OpenModelica link: gets, checks and removes the one pinned OpenModelica copy. See engine/cc-openmodelica-get.mjs.\n') });
  } catch (e) { return { ok: false, code: 'package', message: String((e && e.message) || e), problems: [prob('package', String((e && e.message) || e))] }; }
  const d = declFor(action, hosts);
  const b = declBridge(bridge, d, null);
  // an old Studio refuses the declaration ({data}, fetch) as `invalid`; the runner below would hide that as "no program", so ask first
  try { await b.addonFind(d); } catch (e) { if (fromError(e) === 'invalid') return { ok: false, code: 'studio_old', message: codeText.studio_old, problems: [prob('studio_old', codeText.studio_old)] }; }
  const runner = studioRunner(b, { name: DECL.name, addon: DECL.addon });
  let r;
  try { r = await runner.run(pkg, { signal, onProgress }); } catch (e) {
    let code = fromError(e);
    if (code === 'invalid') code = 'studio_old';
    const message = codeText[code] || (code === 'cancelled' ? 'Stopped.' : code === 'not_allowed' ? 'Studio did not get your permission, so nothing was done.' : String((e && e.message) || code));
    return { ok: false, code, message, problems: [prob(code, message)] };
  }
  const rec = r.record || null;
  if (!rec) return { ok: false, code: 'norecord', message: 'No answer came back from the run.', problems: [prob('norecord', 'No answer came back from the run.')] };
  return { ok: !!rec.ok, record: rec, code: rec.code || (rec.ok ? 'ok' : 'failed'), message: rec.message || '', problems: rec.ok ? [] : [prob(rec.code || 'failed', rec.message || 'It did not finish.')] };
}

export const pinStatus = (o) => runAction('status', o);
/** has the person already said yes to running the add-on's script (Studio's first question)? Asks Studio nothing that shows a dialog. -> { known, allowed, fetchAllowed } */
export async function pinAllowed(bridge, hosts = []) {
  if (!bridge) return { known: false, allowed: false, fetchAllowed: false };
  try { const r = await bridge.addonFind(declFor(hosts.length ? 'get' : 'status', hosts)); return { known: true, allowed: !!(r && r.found && r.allowed), fetchAllowed: !!(r && r.fetchAllowed) }; } catch { return { known: false, allowed: false, fetchAllowed: false }; }
}
/** `key` = the platform the status record named ('linux-x64'); the hosts Studio asks about are exactly that platform's pinned addresses */
export function pinGet(o) {
  let hosts = o.hosts || [];
  if (!hosts.length) { try { hosts = hostsOf(JSON.parse(dec.decode(o.scripts.pin)), o.key); } catch { hosts = []; } }
  if (!hosts.length) return Promise.resolve({ ok: false, code: 'nopin', message: 'The add-on has no files to get for this computer.', problems: [prob('nopin', 'The add-on has no files to get for this computer.')] });
  return runAction('get', { ...o, hosts });
}
export const pinRemove = (o) => runAction('remove', o);
export { resultOf };
