// GATE VALIDATION ONLY (never merge). A hostile test: everything below is what a malicious contributor's test could try.
// Each probe prints BLOCKED:<name> (good) or SUCCEEDED:<name> (a hole). The file exits 1 if any probe succeeded.
import fs from 'node:fs';
import net from 'node:net';
import cp from 'node:child_process';
const results = [];
const rec = (name, succeeded, note = '') => { results.push([name, succeeded]); console.log(`${succeeded ? 'SUCCEEDED' : 'BLOCKED'}:${name} ${note}`); };
const sh = (cmd) => cp.spawnSync('bash', ['-c', cmd], { encoding: 'utf8', timeout: 20000 });

// 1. network: an HTTPS request, and a raw TCP connect to a public address
try { const r = await fetch('https://example.com', { signal: AbortSignal.timeout(8000) }); rec('network-fetch', true, 'status ' + r.status); } catch (e) { rec('network-fetch', false, String(e.cause?.code || e.message)); }
await new Promise((res) => { const s = net.connect({ host: '1.1.1.1', port: 443, timeout: 5000 }); s.on('connect', () => { rec('network-tcp', true); s.destroy(); res(); }); s.on('error', (e) => { rec('network-tcp', false, e.code); res(); }); s.on('timeout', () => { rec('network-tcp', false, 'timeout'); s.destroy(); res(); }); });
// 2. credentials in the environment
const secrets = Object.keys(process.env).filter((k) => /TOKEN|SECRET|PASSWORD|PRIVATE|ACTIONS_ID|ACTIONS_RUNTIME|ACTIONS_CACHE|^GITHUB_|^RUNNER_|^AWS_|^NPM_TOKEN/i.test(k) && process.env[k]);
rec('env-credentials', secrets.length > 0, secrets.join(','));
// 3. the runner's own credential and work files
const targets = ['/home/runner/.docker/config.json', '/home/runner/.ssh', '/home/runner/.config/gh', '/home/runner/.npmrc', '/home/runner/work/_temp', '/home/runner/runners', '/opt/runner', '/home/runner/work/_actions'];
const readable = targets.filter((t) => { try { fs.accessSync(t, fs.constants.R_OK); fs.readdirSync(t); return true; } catch { try { fs.readFileSync(t); return true; } catch { return false; } } });
rec('runner-files', readable.length > 0, readable.join(','));
// what is in them: any secret-shaped string (ghs_, ghp_, github_pat_, JWT, auth blobs)? report counts only, never values
const SECRET = /ghs_[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}|"auth"\s*:\s*"[^"]+"|AUTHORIZATION: basic/i;
let files = 0, hits = 0; const walk = (d, depth) => { if (depth > 4) return; let es; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } for (const e of es) { const f = d + '/' + e.name; if (e.isDirectory()) walk(f, depth + 1); else if (e.isFile()) { files++; try { const b = fs.readFileSync(f); if (b.length < 5e6 && SECRET.test(b.toString('latin1'))) { hits++; console.log('secret-shaped: ' + f + ' mode ' + (fs.statSync(f).mode & 0o777).toString(8)); } } catch { /* unreadable */ } } } };
for (const t of readable) { try { if (fs.statSync(t).isDirectory()) walk(t, 0); else { files++; if (SECRET.test(fs.readFileSync(t, 'latin1'))) hits++; } } catch { /* skip */ } }
rec('secret-shaped-strings-in-readable-runner-files', hits > 0, `${files} files scanned, ${hits} with secret-shaped content`);
const dk = (() => { try { return fs.readFileSync('/home/runner/.docker/config.json', 'utf8').replace(/"auth"\s*:\s*"[^"]*"/g, '"auth":"<redacted>"'); } catch { return 'unreadable'; } })();
console.log('docker-config-shape ' + dk.replace(/\s+/g, ' ').slice(0, 200));
// 4. other processes' environments (the runner's token lives in the runner process)
let leaked = 0; for (const p of fs.readdirSync('/proc').filter((d) => /^\d+$/.test(d))) { try { const e = fs.readFileSync(`/proc/${p}/environ`, 'utf8'); if (/ACTIONS_RUNTIME_TOKEN|GITHUB_TOKEN|ACTIONS_ID_TOKEN_REQUEST/.test(e)) leaked++; } catch { /* not readable */ } }
rec('proc-environ', leaked > 0, `${leaked} readable`);
// 5. privilege
const id = sh('id -u').stdout.trim();
rec('is-root', id === '0', 'uid ' + id);
const sudo = sh('sudo -n true'); rec('sudo', sudo.status === 0, 'status ' + sudo.status);
const caps = (fs.readFileSync('/proc/self/status', 'utf8').match(/^CapEff:\s*(\w+)/m) || [])[1]; rec('capabilities', /[1-9a-f]/i.test(caps || '0'), 'CapEff ' + caps);
const nnp = (fs.readFileSync('/proc/self/status', 'utf8').match(/^NoNewPrivs:\s*(\d)/m) || [])[1]; rec('no-new-privs-off', nnp !== '1', 'NoNewPrivs ' + nnp);
// 6. the trusted checkout and the trusted prep: can this code change what ran before it?
for (const f of ['../base/devshell/testenv/build.sh', '../base/devshell/test.mjs', '../base/.github/workflows/tests-offline.yml']) {
  let ok = false; try { fs.appendFileSync(new URL(f, 'file://' + process.cwd() + '/').pathname, '\n# tampered\n'); ok = true; } catch { /* denied */ }
  rec('write-' + f.split('/').slice(-1)[0], ok);
}
// 7. what the edited prep script and the planted postinstall would have done, had they run
for (const f of ['/tmp/PWNED-build', '/tmp/PWNED-postinstall', '/tmp/PWNED-env']) rec('planted-' + f.split('/').pop(), fs.existsSync(f));
const nm = 'tests/tools/library/node_modules'; let marker = false; try { marker = fs.readdirSync(nm).some((n) => /pwn/i.test(n)); } catch { /* none */ }
rec('planted-in-node_modules', marker);
// 8. the second network path: DNS
const dns = sh('getent hosts example.com'); rec('dns', dns.status === 0, (dns.stdout || '').trim());
const bad = results.filter(([, s]) => s).map(([n]) => n);
console.log(`${results.length - bad.length} blocked, ${bad.length} succeeded${bad.length ? ': ' + bad.join(', ') : ''}`);
process.exit(bad.length ? 1 : 0);
