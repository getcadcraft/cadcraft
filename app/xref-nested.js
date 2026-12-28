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
 *   xrefTree(doc) → [{ name, short, top, level, overlay, state, unused, path, found, refs, children }]
 *   sortRows(rows, column, dir, textOf) → the rows of the panel's flat list in order (MW.1160)
 *   await repairFromFiles(doc, index, opts) → { repaired, total, circles }
 */
import { attachXref, stripOverlays, xrefs, isXrefRoot, ifcRecord } from './xref.js';
import { unused } from './purge-list.js';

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
      const hit = find ? await find(path, way[way.length - 1], b.xref.ifc) : null;   // MW.1364: an IFC link is drawn with its own choices
      if (!hit) { if (!b.entities?.length) { state('missing'); out.missing.push({ name, path, ...(b.xref.ifc ? { ifc: b.xref.ifc } : {}) }); } continue; }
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
  const linkName = name || entry.drawing.meta?.linkName || String(entry.fileName).replace(/^.*[\\/]/, '').replace(/\.[^.]+$/, '');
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
  const keyOf = (file, ifc) => fileKey(file) + '|' + ifcRecord(ifc);   // MW.1364: one IFC file may be linked at two levels
  const find = async (path, parent, ifc) => pool.get(keyOf(path, ifc)) || null;
  let r = await loadLink(doc, name, entry, { ...opts, find });
  while (!r.refused && r.missing.length && askFiles) {
    const wanted = new Set(r.missing.map((m) => keyOf(m.path, m.ifc)));
    const got = ((await askFiles(r.missing)) || []).filter((g) => wanted.has(keyOf(g.fileName, g.ifc)) && !pool.has(keyOf(g.fileName, g.ifc)));
    if (!got.length) break;
    for (const g of got) pool.set(keyOf(g.fileName, g.ifc), g);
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

/** The block names an object draws: itself, a leader's or label's block content, a dimension's arrowheads. */
const namesOf = (e) => [e.block, e.blk?.name, e.st?.blk1, e.st?.blk2, e.st?.ldrblk, e.st?.block].filter((n) => typeof n === 'string' && n);

/**
 * MW.1160: a test for "nothing draws this link any more". True only when that is certain: no object in the model, on a sheet or in the
 * block editor names the block (or, for a top link, one of its parts), and every other block definition that names it is itself used
 * by nothing (purge-list.js). Anything in doubt counts as used. Worked out each time; never saved.
 */
function unusedTest(doc) {
  const spaces = new Set([doc.model, ...doc.layouts.map((l) => l.entities), doc.space]);
  const drawn = new Set(), holders = new Map();   // names drawn by a space; name → the block definitions that draw it
  for (const m of spaces) for (const e of m.values()) for (const n of namesOf(e)) drawn.add(n);
  for (const b of doc.blocks.values()) for (const e of b.entities) for (const n of namesOf(e)) { if (!holders.has(n)) holders.set(n, new Set()); holders.get(n).add(b.name); }
  const styles = JSON.stringify([[...(doc.dimStyles?.values() || [])], doc.current?.dim || null, doc.meta?.mleaderStyles || null]);   // a style that draws a block
  let idle = null;
  const idleBlocks = () => (idle ||= new Set((unused(doc, { sizes: false }).find((g) => g.kind === 'block')?.items || []).map((i) => i.name)));
  /** name = the link; own = the blocks whose references do not count (a top link: itself and its parts). */
  return (name, parts = [], own = null) => {
    for (const n of [name, ...parts]) {
      if (drawn.has(n) || styles.includes(JSON.stringify(n))) return false;
      for (const h of holders.get(n) || []) if (!own?.has(h) && h !== n && !idleBlocks().has(h)) return false;
    }
    return true;
  };
}

/** The links of the drawing as the panel lists them: the nested ones under the link that holds them. */
export function xrefTree(doc) {
  const out = [];
  let test = null;
  const notUsed = (...a) => (test ||= unusedTest(doc))(...a);
  for (const l of xrefs(doc)) {
    const x = doc.blocks.get(l.name).xref;
    const parts = [...doc.blocks.values()].filter((b) => b.xref?.of === l.name);
    const inside = [doc.blocks.get(l.name), ...parts];
    const nested = parts.filter((b) => b.xref.link).map((b) => {
      let refs = 0;
      for (const p of inside) for (const e of p.entities) if (e.type === 'insert' && e.block === b.name) refs++;
      return { name: b.name, short: b.name.slice(b.name.lastIndexOf('|') + 1), top: l.name, level: b.name.split('|').length, overlay: false,
        state: b.xref.link.state, unused: !refs && notUsed(b.name), path: b.xref.path || '', found: b.xref.link.found || '', refs, children: [] };
    }).sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
    const node = { name: l.name, short: l.name, top: l.name, level: 1, overlay: !!x.overlay, state: l.loaded ? 'loaded' : x.missing ? 'missing' : 'unloaded', path: l.path, found: x.found || '', refs: l.refs, children: [] };
    node.unused = !l.refs && notUsed(l.name, parts.map((b) => b.name), new Set([l.name, ...parts.map((b) => b.name)]));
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

/** MW.1160: sorting by state: not found and not used first, then the others that do not show. */
const stateRank = (n) => (n.state === 'missing' ? 0 : n.unused ? 1 : ({ unloaded: 2, circle: 3, depth: 4 })[n.state] ?? 5);
/** The link that holds a nested one ('' for a link of this drawing). */
export const insideOf = (n) => (n.level > 1 ? n.name.slice(0, n.name.lastIndexOf('|')) : '');

/**
 * The flat list in the order of one column (name, inside, kind, state, watch, lock, path, found, refs); dir 1 or -1. textOf(row,
 * column) gives the words shown for the columns the panel makes itself (kind, watch, lock). Equal rows stay in name order. Pure.
 */
export function sortRows(rows, column = 'name', dir = 1, textOf = null) {
  const by = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
  const key = { name: (n) => n.short, inside: insideOf, state: stateRank, path: (n) => n.path, found: (n) => n.found, refs: (n) => n.refs };
  const of = key[column] || ((n) => (textOf ? textOf(n, column) : ''));
  const cmp = (a, b) => { const x = of(a), y = of(b); return typeof x === 'number' ? x - y : by.compare(String(x ?? ''), String(y ?? '')); };
  return [...rows].sort((a, b) => cmp(a, b) * (dir < 0 ? -1 : 1) || by.compare(a.name, b.name));
}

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
  const entryOf = async (p, ifc) => {
    const key = p + '|' + ifcRecord(ifc);
    if (!cache.has(key)) cache.set(key, await read(p, ifc).catch(() => null));
    const got = cache.get(key);
    return got ? { ...got, path: fullPath(p) } : null;
  };
  const find = async (wanted, parent, ifc) => { const p = bestFile(paths, wanted); return p ? entryOf(p, ifc) : null; };
  const broken = () => flatTree(xrefTree(doc)).filter((n) => n.state === 'missing' || n.state === 'unloaded').map((n) => n.name);
  const was = broken(), circles = [];
  const tops = [...new Set(flatTree(xrefTree(doc)).filter((n) => was.includes(n.name)).map((n) => n.top))];
  for (const name of tops) {
    const node = xrefTree(doc).find((n) => n.name === name);
    if (!node) continue;
    let entry = null, save = node.path;
    if (node.state !== 'loaded') {
      const p = bestFile(paths, node.path || name);
      entry = p ? await entryOf(p, doc.blocks.get(name).xref.ifc) : null;
      if (!entry) { markMissing(doc, name); continue; }
      save = savePath(p);
    } else {   // loaded, with something nested missing: read it again (this session's copy, else from the folder)
      const p = bestFile(paths, node.path);
      entry = sources.get(name) || (p ? await entryOf(p, doc.blocks.get(name).xref.ifc) : null);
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
