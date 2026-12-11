/* SPDX-License-Identifier: Apache-2.0 */
/**
 * xref-nested.js — links inside links, the circle check, the tree the Linked drawings panel shows and the repair of moved files
 * (0.14 MW.242). DOM-free: layertools.js (XATTACH, XREF), xref-panel.js and xref-open.js use it.
 *
 * A linked drawing may itself link drawings. Its ATTACHED links are loaded into it before it comes into this drawing (names
 * "Plan|Survey", layers "Plan|Survey|Walls"); its OVERLAYS do not travel (xref.js stripOverlays). A link back to a drawing already
 * on the way (A → B → A) is not followed, and nothing goes deeper than MAX_DEPTH links. The nested ones are parts of the link on
 * top (read-only, never written to this drawing's file): their paths are kept by the drawing that links them.
 *
 *   await expandLinks(drawing, { chain, find, byName }) → { drawing, circles: [[file…]], missing: [{ name, path }], deep: [name] }
 *   await loadLink(doc, name | null, entry, opts) → attachXref's result + { circles, missing, deep } | { refused: [file…] }
 *   await loadAsking(doc, name | null, entry, opts, askFiles) → loadLink, asking for nested files a browser cannot read by itself
 *   xrefTree(doc) → [{ name, short, top, level, overlay, state, path, found, refs, children }]
 *   await repairFromFiles(doc, index, opts) → { repaired, total, circles }
 */
import { attachXref, stripOverlays, xrefs, isXrefRoot } from './xref.js';

export const MAX_DEPTH = 16;   // links under this drawing: Plan is 1, Plan|Survey is 2
export const fileKey = (p) => String(p || '').replace(/\\/g, '/').split('/').pop().toLowerCase();
const isLinkBlock = (b) => !!(b && b.xref && b.xref.of === undefined);

/** Two files are the same one: by file name where that is all there is (a browser pick), by full path in Studio. */
const sameFile = (a, b, byName) => (byName ? fileKey(a.fileName) === fileKey(b.fileName)
  : String(a.path || a.fileName).replace(/\\/g, '/').toLowerCase() === String(b.path || b.fileName).replace(/\\/g, '/').toLowerCase());

/**
 * `drawing` (as the file readers give it) with its attached links filled in. chain = the files on the way here, this drawing's own
 * one last: [{ fileName, path? }]; its length minus `base` is the level of `drawing`. find(linkPath, parentEntry) →
 * { drawing, fileName, path? } | null. The input is not changed.
 */
export async function expandLinks(drawing, { chain = [], base = 0, find, byName = true } = {}) {
  const out = { circles: [], missing: [], deep: [] };
  const walk = async (src, way, prefix) => {
    const d = stripOverlays(src);
    const blocks = [...(d.blocks || [])];
    const layers = [...(d.layers || [])];
    const have = new Set(layers.map((l) => String(l.name).toUpperCase()));
    const taken = new Set(blocks.map((b) => b.name));
    for (let i = 0, n = blocks.length; i < n; i++) {
      const b = blocks[i];
      if (!isLinkBlock(b)) continue;
      const path = b.xref.path || b.name, name = prefix + b.name;
      const state = (s, extra) => { blocks[i] = { ...b, xref: { ...b.xref, link: { state: s, ...extra } } }; };
      const circle = (file) => { state('circle'); out.circles.push([...way.map((e) => e.fileName), file]); };
      if (byName && way.some((e) => sameFile(e, { fileName: path }, true))) { circle(path); continue; }
      if (way.length - base >= MAX_DEPTH) { state('depth'); out.deep.push(name); continue; }
      const hit = find ? await find(path, way[way.length - 1]) : null;
      if (!hit) { if (!b.entities?.length) { state('missing'); out.missing.push({ name, path }); } continue; }
      if (way.some((e) => sameFile(e, hit, byName))) { circle(hit.fileName); continue; }
      const child = await walk(hit.drawing, [...way, hit], name + '|');
      const p = b.name + '|';
      const lay = (l) => (!l || l === '0' ? '0' : p + l);
      const names = new Set((child.blocks || []).map((x) => x.name));
      const mapE = (e) => ({ ...e, layer: lay(e.layer), ...(e.block && names.has(e.block) ? { block: p + e.block } : {}) });
      for (const l of child.layers || []) {
        if (!l.name || l.name === '0' || have.has((p + l.name).toUpperCase())) continue;   // what this drawing set on the nested layer stays
        have.add((p + l.name).toUpperCase()); layers.push({ ...l, name: p + l.name });
      }
      for (const x of child.blocks || []) {
        const nn = p + x.name;
        if (taken.has(nn)) continue;
        taken.add(nn);
        blocks.push({ ...x, name: nn, entities: (x.entities || []).map(mapE), ...(x.attdefs?.length ? { attdefs: x.attdefs.map((a) => ({ ...a, layer: lay(a.layer) })) } : {}) });
      }
      blocks[i] = { ...b, base: child.meta?.insbase || { x: 0, y: 0 }, entities: (child.entities || []).map(mapE), xref: { ...b.xref, link: { state: 'loaded', ...(hit.path ? { found: hit.path } : {}) } } };
    }
    return { ...d, blocks, layers };
  };
  out.drawing = await walk(drawing, chain, chain.length > base ? chain[chain.length - 1].linkName + '|' : '');
  return out;
}

/** The drawing the person has open, as the first step of a circle ([] for one that has no file yet). */
export function hostEntry(doc, hostPath = null) {
  const file = hostPath ? String(hostPath).replace(/\\/g, '/').split('/').pop() : doc.meta?.source || '';
  return file ? [{ fileName: file, ...(hostPath ? { path: hostPath } : {}) }] : [];
}

/**
 * Link `entry` ({ drawing, fileName, path? }) into the drawing: as a new link (name null) or into the link `name`, with what it
 * links loaded too. savePath is what the file will remember. The drawing itself is refused (a circle). `change` is the undo step.
 */
export async function loadLink(doc, name, entry, { find = null, byName = true, hostPath = null, savePath = null, overlay, change = 'XREF' } = {}) {
  const host = hostEntry(doc, hostPath);
  if (host.length && sameFile(host[0], entry, byName)) return { refused: [host[0].fileName, entry.fileName], circles: [], missing: [], deep: [] };
  const linkName = name || String(entry.fileName).replace(/^.*[\\/]/, '').replace(/\.[^.]+$/, '');
  const x = await expandLinks(entry.drawing, { chain: [...host, { ...entry, linkName }], base: host.length, find, byName });
  let r;
  doc.change(change, () => { r = attachXref(doc, x.drawing, savePath || entry.fileName, { name, overlay, found: entry.path || '' }); });
  // a new link may have been given another name ("Plan (2)"): the nested names in the messages follow it
  const fix = (n) => (n === linkName || n.startsWith(linkName + '|') ? r.name + n.slice(linkName.length) : n);
  return { ...r, circles: x.circles, missing: x.missing.map((m) => ({ ...m, name: fix(m.name) })), deep: x.deep.map(fix) };
}

const kept = new WeakMap();
/** This session's copies of the files the links were loaded from: Map(link name → entry), for loading what is nested in one again. */
export const sourcesOf = (doc) => { if (!kept.has(doc)) kept.set(doc, new Map()); return kept.get(doc); };

/**
 * loadLink where the nested files are not readable by path (a browser): askFiles(missing) → [{ drawing, fileName }] is asked for
 * them, round by round as each file turns out to link more, until nothing new comes.
 */
export async function loadAsking(doc, name, entry, opts, askFiles = null) {
  const pool = new Map();
  const find = async (path) => pool.get(fileKey(path)) || null;
  let r = await loadLink(doc, name, entry, { ...opts, find });
  while (!r.refused && r.missing.length && askFiles) {
    const wanted = new Set(r.missing.map((m) => fileKey(m.path)));
    const got = ((await askFiles(r.missing)) || []).filter((g) => wanted.has(fileKey(g.fileName)) && !pool.has(fileKey(g.fileName)));
    if (!got.length) break;
    for (const g of got) pool.set(fileKey(g.fileName), g);
    r = await loadLink(doc, r.name, entry, { ...opts, find });
  }
  if (!r.refused) sourcesOf(doc).set(r.name, entry);
  return r;
}

/** The path a reloaded link remembers: what it had, when the picked file has that name; else the picked file's name. */
export const keptPath = (old, fileName) => (old && fileKey(old) === fileKey(fileName) ? old : fileName);

/** Make a link an overlay, or attached. One undo step. */
export function setKind(doc, name, overlay) {
  const b = doc.blocks.get(name);
  if (!isXrefRoot(b) || !!b.xref.overlay === !!overlay) return false;
  const { overlay: was, ...x } = b.xref;   // eslint-disable-line no-unused-vars
  doc.change('XREF', () => doc.defineBlock({ ...b, xref: { ...x, ...(overlay ? { overlay: true } : {}) } }));
  return true;
}

/** The links of the drawing as the panel lists them: the nested ones under the link that holds them. */
export function xrefTree(doc) {
  const out = [];
  for (const l of xrefs(doc)) {
    const x = doc.blocks.get(l.name).xref;
    const parts = [...doc.blocks.values()].filter((b) => b.xref?.of === l.name);
    const inside = [doc.blocks.get(l.name), ...parts];
    const nested = parts.filter((b) => b.xref.link).map((b) => {
      let refs = 0;
      for (const p of inside) for (const e of p.entities) if (e.type === 'insert' && e.block === b.name) refs++;
      return { name: b.name, short: b.name.slice(b.name.lastIndexOf('|') + 1), top: l.name, level: b.name.split('|').length, overlay: false,
        state: b.xref.link.state, path: b.xref.path || '', found: b.xref.link.found || '', refs, children: [] };
    }).sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
    const node = { name: l.name, short: l.name, top: l.name, level: 1, overlay: !!x.overlay, state: l.loaded ? 'loaded' : x.missing ? 'missing' : 'unloaded', path: l.path, found: x.found || '', refs: l.refs, children: [] };
    const byNameMap = new Map([[node.name, node]]);
    for (const n of nested) { byNameMap.set(n.name, n); (byNameMap.get(n.name.slice(0, n.name.lastIndexOf('|'))) || node).children.push(n); }
    out.push(node);
  }
  return out;
}

/** What to tell the person after links were loaded: circles, depth, nested files not at hand. */
export function nestedLines(r, t) {
  const circle = (c) => t('xref.nest.circle', { chain: c.join(' → ') });
  return [...(r.refused ? [circle(r.refused)] : []), ...(r.circles || []).map(circle),
    ...(r.deep || []).map((name) => t('xref.nest.deep', { name, max: MAX_DEPTH })),
    ...(r.missing || []).map((m) => t('xref.nest.missing', { name: m.name, path: m.path }))];
}

export const flatTree = (list) => list.flatMap((n) => [n, ...flatTree(n.children)]);

/** Files found in a folder (paths inside it) → what a wanted path means: the file of that name whose folders match it best. */
export function bestFile(paths, wanted) {
  const key = fileKey(wanted);
  const parts = (p) => String(p).replace(/\\/g, '/').toLowerCase().split('/').reverse();
  const w = parts(wanted);
  const score = (p) => { const a = parts(p); let k = 0; while (k < a.length && k < w.length && a[k] === w[k]) k++; return k; };
  return paths.filter((p) => fileKey(p) === key).sort((a, b) => score(b) - score(a) || a.split(/[\\/]/).length - b.split(/[\\/]/).length || a.localeCompare(b))[0] || null;
}

/**
 * Repair every link that is not loaded whose file is among `paths` (of a picked folder, or just file names).
 * read(path) → { drawing, fileName } | null · savePath(path) → what the drawing remembers · fullPath(path) → where it was found.
 * sources: Map(link name → entry) of the links loaded this session, for repairing what is nested in one already loaded.
 */
export async function repairFromFiles(doc, { paths, read, savePath, fullPath = savePath, sources = new Map(), byName = true, hostPath = null }) {
  const cache = new Map();
  const entryOf = async (p) => {
    if (!cache.has(p)) cache.set(p, await read(p).catch(() => null));
    const got = cache.get(p);
    return got ? { ...got, path: fullPath(p) } : null;
  };
  const find = async (wanted) => { const p = bestFile(paths, wanted); return p ? entryOf(p) : null; };
  const broken = () => flatTree(xrefTree(doc)).filter((n) => n.state === 'missing' || n.state === 'unloaded').map((n) => n.name);
  const was = broken(), circles = [];
  const tops = [...new Set(flatTree(xrefTree(doc)).filter((n) => was.includes(n.name)).map((n) => n.top))];
  for (const name of tops) {
    const node = xrefTree(doc).find((n) => n.name === name);
    if (!node) continue;
    let entry = null, save = node.path;
    if (node.state !== 'loaded') {
      const p = bestFile(paths, node.path || name);
      entry = p ? await entryOf(p) : null;
      if (!entry) { markMissing(doc, name); continue; }
      save = savePath(p);
    } else {   // loaded, with something nested missing: read it again (this session's copy, else from the folder)
      const p = bestFile(paths, node.path);
      entry = sources.get(name) || (p ? await entryOf(p) : null);
      if (!entry || !flatTree(node.children).some((c) => c.state === 'missing' && bestFile(paths, c.path))) continue;
    }
    const r = await loadLink(doc, name, entry, { find, byName, hostPath, savePath: save });
    if (r.refused) { circles.push(r.refused); continue; }
    circles.push(...r.circles);
    sources.set(name, entry);
  }
  const now = new Set(flatTree(xrefTree(doc)).filter((n) => n.state === 'loaded' || n.state === 'circle').map((n) => n.name));
  return { repaired: was.filter((n) => now.has(n)).length, total: was.length, circles };
}

/** A link whose file was looked for and not found says so (session only: files do not keep it). */
export function markMissing(doc, name) {
  const b = doc.blocks.get(name);
  if (!isXrefRoot(b) || b.xref.missing) return;
  doc.change('XREF', () => doc.defineBlock({ ...b, xref: { ...b.xref, missing: true } }));
}
