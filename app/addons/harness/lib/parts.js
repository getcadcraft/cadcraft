/* SPDX-License-Identifier: Apache-2.0 */
/**
 * parts.js — "each wire as its own part": part numbers for wires, cables and harnesses, and the rows of the parts list. DOM-free.
 * A cable is a cable tag of the schematic (its line crosses the wires that are its cores); a harness is one harness drawing.
 * A core of a cable has no number of its own: it goes by its cable's number. A number is kept once given.
 *
 *   PATTERNS · formatPn(pattern, n) · highestPn(pattern, list) · cableGroups(S) · harnessEnds(ends) · cableSize(gauges)
 */

export const PATTERNS = { w: 'W-{n}', c: 'C-{n}', h: 'H-{n}' };
const SLOT = /\{n(?::(\d{1,2}))?\}/;
export const validPattern = (p) => SLOT.test(String(p || ''));

export function formatPn(pattern, n) {
  return String(pattern).replace(new RegExp(SLOT.source, 'g'), (_m, pad) => String(n).padStart(Number(pad) || 0, '0'));
}
/** The highest number a pattern has produced among these part numbers (typed ones that do not fit the pattern do not count). */
export function highestPn(pattern, list) {
  const [pre, , post = ''] = String(pattern).split(SLOT);
  let hi = 0;
  for (const s of list) {
    if (!s.startsWith(pre) || !s.endsWith(post) || s.length <= pre.length + post.length) continue;
    const mid = s.slice(pre.length, s.length - post.length);
    if (/^\d{1,15}$/.test(mid)) hi = Math.max(hi, Number(mid));
  }
  return hi;
}

const natural = (a, b) => String(a).localeCompare(String(b), 'en', { numeric: true });
const side = (line, p) => Math.sign((line.b.x - line.a.x) * (p.y - line.a.y) - (line.b.y - line.a.y) * (p.x - line.a.x));
const pinAt = (end) => end.device.pins.find((p) => p.tag === end.pin) || end.device.at;
const meet = (a, b, c, d) => {
  const o = (p, q, r) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  return o(a, b, c) * o(a, b, d) <= 0 && o(c, d, a) * o(c, d, b) <= 0 && (o(a, b, c) !== 0 || o(a, b, d) !== 0);
};

/**
 * The cables of a schematic (readSchematic): markers with the same tag are one cable.
 * → [{ key, tag, type, markers, cores: [{ conn, near, far }] }]  near / far = the ends on the two sides of the cable line.
 * In a net of three or more pins, the cores are the runs whose ends lie on different sides of the line.
 */
export function cableGroups(S) {
  const groups = new Map();
  for (const m of [...(S.cables || [])].sort((a, b) => natural(a.tag, b.tag) || a.id - b.id)) {
    const key = m.tag || m.uid;
    const g = groups.get(key) || groups.set(key, { key, tag: m.tag, type: m.type, markers: [], cores: new Map() }).get(key);
    g.markers.push(m);
    if (!g.type) g.type = m.type;
    if (!m.line) continue;
    const hit = new Set();
    for (const w of S.wires) {
      if (w.space.key !== m.space.key) continue;
      for (let i = 0; i + 1 < w.pts.length; i++) if (meet(m.line.a, m.line.b, w.pts[i], w.pts[i + 1])) { hit.add(w.id); break; }
    }
    if (!hit.size) continue;
    const byNet = new Map();
    for (const cn of S.connections) if (cn.wires.some((w) => w.space.key === m.space.key && hit.has(w.id))) (byNet.get(cn.net) || byNet.set(cn.net, []).get(cn.net)).push(cn);
    for (const conns of byNet.values()) {
      const across = conns.filter((cn) => side(m.line, pinAt(cn.a)) * side(m.line, pinAt(cn.b)) < 0);
      for (const cn of across.length ? across : conns) if (!g.cores.has(cn.key)) {
        const flip = side(m.line, pinAt(cn.a)) < side(m.line, pinAt(cn.b));
        g.cores.set(cn.key, { conn: cn, near: flip ? cn.b : cn.a, far: flip ? cn.a : cn.b });
      }
    }
  }
  return [...groups.values()].map((g) => ({ ...g, cores: [...g.cores.values()] })).filter((g) => g.cores.length);
}

/** The devices tied to a harness drawing: those at its first tied node, and the rest. ends: { tag: nodeId } */
export function harnessEnds(ends) {
  const list = Object.entries(ends || {}).sort((a, b) => natural(a[1], b[1]) || natural(a[0], b[0]));
  const first = list[0]?.[1];
  return { from: list.filter((x) => x[1] === first).map((x) => x[0]).join(', '), to: list.filter((x) => x[1] !== first).map((x) => x[0]).join(', ') };
}

/** ["1.5","1.5","2.5"] → "2 × 1.5, 1 × 2.5" */
export function cableSize(gauges) {
  const n = new Map();
  for (const g of gauges) n.set(g, (n.get(g) || 0) + 1);
  return [...n].sort((a, b) => natural(a[0], b[0])).map(([g, c]) => `${c} × ${g || '?'}`).join(', ');
}
