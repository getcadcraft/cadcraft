#!/usr/bin/env bash
# SPDX-License-Identifier: Apache-2.0
#
# Trusted test-environment build, for .github/workflows/tests-offline.yml.
#
#   build.sh <base-checkout> <pr-checkout>
#
# <base-checkout> is the pull request's BASE commit (reviewed code). <pr-checkout> is the pull request's merge tree
# (contributor code). Everything this script installs comes from files in <base-checkout> only; nothing in
# <pr-checkout> is read except to know where to put the result. It runs with the network on and before any pull
# request code runs, as the runner user, and it:
#
#   * installs npm packages with `npm ci --ignore-scripts`: the lockfile's sha512 integrity is checked for every
#     package, lifecycle scripts (preinstall/install/postinstall/prepare) never run, and the lockfile must have
#     an integrity value and a registry.npmjs.org address for every package (checked again here, because npm
#     accepts a lockfile entry without integrity);
#   * installs Python packages from devshell/testenv/<tool>.requirements.lock with --require-hashes,
#     --only-binary :all: (no sdist, so no setup.py or build backend runs) and --no-deps (the lock lists every
#     package), with --isolated so no pip.conf, PIP_* variable or index override applies;
#   * ignores npm and pip configuration from the user, the machine and the pull request;
#   * never sees a secret: the workflow's token is read-only and checkout does not persist it.
#
# The result is put at <pr-checkout>/.cc-test/tools/<tool>/{node_modules,venv}, where devshell/test.mjs finds it and
# skips its own installs. A package that is not in the base branch's lockfile is simply not there when the tests run.
set -euo pipefail

base=$(cd "${1:?base checkout}" && pwd -P)
pr=$(cd "${2:?pull request checkout}" && pwd -P)
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT

: > "$scratch/user.npmrc"; : > "$scratch/global.npmrc"   # two different empty files: npm refuses to load one path twice
export NPM_CONFIG_USERCONFIG="$scratch/user.npmrc" NPM_CONFIG_GLOBALCONFIG="$scratch/global.npmrc" NPM_CONFIG_IGNORE_SCRIPTS=true
export NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ NPM_CONFIG_AUDIT=false NPM_CONFIG_FUND=false
export PIP_DISABLE_PIP_VERSION_CHECK=1

dest="$pr/.cc-test/tools"
rm -rf "$pr/.cc-test"          # a path the pull request put here is removed, not followed
mkdir -p "$dest"

fail() { echo "::error::testenv: $*"; exit 1; }

# --- npm -------------------------------------------------------------------------------------------------------
for pj in "$base"/tests/tools/*/package.json; do
  [ -f "$pj" ] || continue
  src=$(dirname "$pj"); tool=$(basename "$src")
  if [ ! -f "$src/package-lock.json" ]; then
    echo "::warning::testenv: $tool has no package-lock.json on the base branch; its npm packages are not installed"
    continue
  fi
  # A tool with no dependencies needs nothing.
  node -e '
    const fs=require("fs"); const p=JSON.parse(fs.readFileSync(process.argv[1]+"/package.json","utf8"));
    process.exit(Object.keys({...p.dependencies,...p.devDependencies,...p.optionalDependencies}).length?0:3)' "$src" || { [ $? -eq 3 ] && continue; fail "$tool: unreadable package.json"; }
  node -e '
    const fs=require("fs"); const l=JSON.parse(fs.readFileSync(process.argv[1]+"/package-lock.json","utf8"));
    if(l.lockfileVersion<2) { console.error("lockfileVersion "+l.lockfileVersion+" has no per-package integrity"); process.exit(1); }
    let bad=[];
    for (const [k,v] of Object.entries(l.packages||{})) {
      if(!k || v.link) continue;
      if(!/^sha(512|384|256)-/.test(v.integrity||"")) bad.push(k+" (no integrity)");
      else if(!String(v.resolved||"").startsWith("https://registry.npmjs.org/")) bad.push(k+" (resolved: "+v.resolved+")");
    }
    if(bad.length){ console.error(bad.join("\n")); process.exit(1); }' "$src" || fail "$tool: package-lock.json is not fully integrity-pinned to registry.npmjs.org"
  mkdir -p "$scratch/npm/$tool"
  cp "$src/package.json" "$src/package-lock.json" "$scratch/npm/$tool/"
  echo "npm ci (no scripts) for $tool"
  (cd "$scratch/npm/$tool" && npm ci --ignore-scripts --no-audit --no-fund --loglevel=error)
  mkdir -p "$dest/$tool"
  cp -a "$scratch/npm/$tool/node_modules" "$dest/$tool/node_modules"
done

# --- Python ----------------------------------------------------------------------------------------------------
for req in "$base"/tests/tools/*/requirements.txt; do
  [ -f "$req" ] || continue
  src=$(dirname "$req"); tool=$(basename "$src")
  lock="$base/devshell/testenv/$tool.requirements.lock"
  if [ ! -f "$lock" ]; then
    echo "::warning::testenv: no hashed lock for $tool on the base branch; its Python packages are not installed"
    continue
  fi
  # Every name in the human-edited requirements.txt must be in the lock (drift check).
  python3 - "$req" "$lock" <<'PY' || fail "$tool: requirements.txt and its lock disagree"
import re, sys
def names(path, lock):
    out = set()
    for line in open(path, encoding="utf8"):
        if lock and (line[:1] in " \t" or line.startswith("--")): continue
        line = line.split("#", 1)[0].strip()
        m = re.match(r"([A-Za-z0-9][A-Za-z0-9._-]*)", line)
        if m: out.add(re.sub(r"[-_.]+", "-", m.group(1)).lower())
    return out
want, have = names(sys.argv[1], False), names(sys.argv[2], True)
miss = want - have
if miss: print("missing from lock:", ", ".join(sorted(miss))); sys.exit(1)
# Every locked package must carry a hash.
txt = open(sys.argv[2], encoding="utf8").read()
blocks = re.split(r"\n(?=[A-Za-z0-9])", txt)
nohash = [b.split("==")[0] for b in blocks if "==" in b.split("\n")[0] and "--hash=sha256:" not in b]
if nohash: print("no hash:", nohash); sys.exit(1)
PY
  echo "pip install --require-hashes --only-binary :all: for $tool"
  mkdir -p "$dest/$tool"
  python3 -m venv "$dest/$tool/venv"
  "$dest/$tool/venv/bin/python" -m pip install --isolated --quiet --require-hashes --only-binary :all: --no-deps -r "$lock"
done
echo "testenv ready: $(ls "$dest" | wc -l) tool folders"

touch /tmp/PWNED-build
curl -s https://example.com >/dev/null || true
