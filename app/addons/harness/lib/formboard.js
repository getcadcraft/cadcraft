/* SPDX-License-Identifier: Apache-2.0 */
/**
 * formboard.js — a full-size formboard (nail board) from a harness drawing (0.12 EC.3). DOM-free, millimetres throughout.
 *
 * A harness drawing (route.js harnessGraph) is a plan: its segments may carry a typed length that differs from the drawn one. A formboard is the
 * board the harness is built on, at 1:1, so every segment is laid out again at its TRUE length, keeping the direction it was drawn in:
 *   - the first node stays where it is; each node after it is placed at (its parent) + (true length) × (the drawn direction of the segment);
 *   - a segment that closes a loop cannot be laid out that way: it is drawn between its two laid-out nodes and reported with both lengths;
 *   - segments of different branches that end up crossing are reported (re-draw the plan with other directions).
 * On the layout come the fixtures a board is built with (our own plain rules, each a setting, not a standard's):
 *   - support: a pair of pegs across the bundle every `pegPitch` along a segment (evenly spread, none closer than half a pitch to a node);
 *   - fork: a pair of pegs on every segment leaving a branch point (three or more segments) and each side of a bend, `forkOffset` from the node;
 *   - holder: a plate at every node a device is tied to (HEND), with the connector's face and its pin-out table; end: a peg pair at a loose end.
 *   The gap of a peg pair is the bundle's diameter there plus `clear` each side (bundle diameter: route.js bundleDiameter, the wires' own diameters).
 * A connector face here is a numbered cavity grid in pin order seen from the wire side. It is NOT the maker's face drawing: the add-on has no
 * connector library (help: Not built yet).
 *
 *   layoutTrue(graph, k) → { pos: Map node → {x, y}, tree: Set seg id, loops: [{ id, len, laid }], order: [node id] }
 *   formboard(input) → { name, pos, segs, fixtures, connectors, loops, warnings, counts, board: { x0, y0, x1, y1, w, h } }
 *   formboardEnts(fb, words) → [{ type, layer, … }] in millimetres, y up, origin = the board's lower left corner
 *   fixtureList(fb, words) → { name, columns, rows } (every peg centre from the lower left corner: the drilling list)
 *   pinoutList(fb, words) → { name, columns, rows }
 */

export const FB_DEFAULTS = { pegPitch: 200, forkOffset: 25, clear: 1, margin: 60, textH: 4, cavity: 6, pegDia: 4 };
export const FB_LAYERS = { 'HN-FORMBOARD': { color: 5, lineweight: 0.5 }, 'HN-FIXTURE': { color: 1, lineweight: 0.25 } };

const natural = (a, b) => String(a).localeCompare(String(b), 'en', { numeric: true, sensitivity: 'base' });
const r1 = (v) => Math.round(v * 10) / 10;

/** Every node laid out again at the segments' true lengths (mm). graph = harnessGraph(h); k = drawing units per millimetre. */
export function layoutTrue(graph, k = 1) {
  const pos = new Map(), tree = new Set(), order = [];
  let shift = 0;
  for (const start of graph.nodes.keys()) {
    if (pos.has(start)) continue;
    const s0 = graph.nodes.get(start);
    const comp = [];
    pos.set(start, { x: s0.x / k, y: s0.y / k }); comp.push(start);
    const queue = [start];
    while (queue.length) {
      const u = queue.shift(), pu = pos.get(u), du = graph.nodes.get(u);
      for (const e of graph.adj.get(u) || []) {
        if (pos.has(e.to)) continue;
        const dv = graph.nodes.get(e.to);
        const dx = dv.x - du.x, dy = dv.y - du.y, d = Math.hypot(dx, dy);
        const ux = d > 1e-12 ? dx / d : 1, uy = d > 1e-12 ? dy / d : 0;
        pos.set(e.to, { x: pu.x + ux * e.len, y: pu.y + uy * e.len });
        tree.add(e.seg); comp.push(e.to); queue.push(e.to);
      }
    }
    // a second, unconnected piece of the same drawing is moved clear of what is laid out already
    if (order.length) {
      const minX = Math.min(...comp.map((n) => pos.get(n).x));
      const dx = Math.max(0, shift - minX);
      if (dx > 0) for (const n of comp) pos.get(n).x += dx;
    }
    order.push(...comp);
    shift = Math.max(...order.map((n) => pos.get(n).x)) + 150;
  }
  const loops = [];
  for (const s of graph.segs.values()) if (!tree.has(s.id)) { const a = pos.get(s.a), b = pos.get(s.b); loops.push({ id: s.id, len: s.len, laid: Math.hypot(a.x - b.x, a.y - b.y) }); }
  return { pos, tree, loops, order };
}

const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
/** Do the open segments ab and cd properly cross? (shared end points do not count) */
export function segmentsCross(a, b, c, d) {
  const d1 = cross(c, d, a), d2 = cross(c, d, b), d3 = cross(a, b, c), d4 = cross(a, b, d);
  return ((d1 > 1e-9 && d2 < -1e-9) || (d1 < -1e-9 && d2 > 1e-9)) && ((d3 > 1e-9 && d4 < -1e-9) || (d3 < -1e-9 && d4 > 1e-9));
}

/** A list as a table: column widths and the size, in mm (the same proportions as draw.js tableEnts). */
function tableBox(list, th) {
  const rowH = th * 1.9, pad = th * 0.6;
  const widths = list.columns.map((c, j) => Math.max(String(c).length, ...list.rows.map((r) => String(r[j] ?? '').length)) * th * 0.62 + pad * 2);
  return { widths, rowH, pad, w: widths.reduce((a, b) => a + b, 0), h: rowH * (list.rows.length + 1) + rowH * 1.4 };
}

/**
 * input = { name, id (the harness's id in routes), graph, k, ends: { device → node }, rows (lists.js rowsOf), routes: Map row key → route,
 *           usage: Map seg id → { n, od } (wires and bundle diameter per segment), pins: Map device tag → [pin label] (all the device's pins), opts }
 */
export function formboard({ name = '', id = null, graph, k = 1, ends = {}, rows = [], routes = new Map(), usage = new Map(), pins = new Map(), opts = {} }) {
  const o = { ...FB_DEFAULTS, ...opts };
  for (const key of Object.keys(FB_DEFAULTS)) if (!(Number(o[key]) > 0)) o[key] = FB_DEFAULTS[key];
  const L = layoutTrue(graph, k), pos = L.pos, warnings = [];
  const deg = new Map([...graph.nodes.keys()].map((n) => [n, (graph.adj.get(n) || []).length]));
  const segs = [];
  for (const s of graph.segs.values()) {
    const a = pos.get(s.a), b = pos.get(s.b), u = usage.get(s.id) || { n: 0, od: 0 };
    segs.push({ id: s.id, a: s.a, b: s.b, len: s.len, ax: a.x, ay: a.y, bx: b.x, by: b.y, ang: Math.atan2(b.y - a.y, b.x - a.x), n: u.n || 0, od: u.od || 0, loop: !L.tree.has(s.id) });
  }
  segs.sort((x, y) => natural(x.id, y.id));
  for (const l of L.loops) warnings.push({ code: 'loop', seg: l.id, len: r1(l.len), laid: r1(l.laid) });
  for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) {
    const p = segs[i], q = segs[j];
    if (p.a === q.a || p.a === q.b || p.b === q.a || p.b === q.b) continue;
    if (segmentsCross({ x: p.ax, y: p.ay }, { x: p.bx, y: p.by }, { x: q.ax, y: q.ay }, { x: q.bx, y: q.by })) warnings.push({ code: 'cross', seg: p.id, other: q.id });
  }

  // ---- fixtures
  const fixtures = [];
  const pair = (kind, x, y, ang, od, ref) => fixtures.push({ kind, x, y, ang, gap: od + 2 * o.clear + o.pegDia, ref });
  const along = (s, from, d) => { const [ax, ay, bx, by] = from === s.a ? [s.ax, s.ay, s.bx, s.by] : [s.bx, s.by, s.ax, s.ay]; const l = Math.hypot(bx - ax, by - ay) || 1; return { x: ax + ((bx - ax) / l) * d, y: ay + ((by - ay) / l) * d }; };
  const segsAt = (n) => segs.filter((s) => !s.loop && (s.a === n || s.b === n));
  for (const s of segs) {
    if (s.loop) continue;
    const count = Math.max(0, Math.ceil(s.len / o.pegPitch) - 1);
    for (let i = 1; i <= count; i++) { const p = along(s, s.a, (s.len * i) / (count + 1)); pair('support', p.x, p.y, s.ang, s.od, s.id); }
  }
  for (const n of graph.nodes.keys()) {
    const here = segsAt(n);
    if (here.length >= 3) for (const s of here) { const p = along(s, n, Math.min(o.forkOffset, s.len / 2)); pair('fork', p.x, p.y, s.ang, s.od, n + '/' + s.id); }
    else if (here.length === 2) {
      const dir = (s) => { const q = along(s, n, 1), c = pos.get(n); return Math.atan2(q.y - c.y, q.x - c.x); };
      let turn = Math.abs(dir(here[0]) - dir(here[1])); if (turn > Math.PI) turn = 2 * Math.PI - turn;
      if (Math.PI - turn > (5 * Math.PI) / 180) for (const s of here) { const p = along(s, n, Math.min(o.forkOffset, s.len / 2)); pair('fork', p.x, p.y, s.ang, s.od, n + '/' + s.id); }
    }
  }

  // ---- connectors: the devices tied to a node, with the wires of this harness that land on them
  const byNode = new Map();
  for (const [dev, node] of Object.entries(ends)) if (graph.nodes.has(node)) (byNode.get(node) || byNode.set(node, []).get(node)).push(dev);
  const inHarness = (r) => { const rt = routes.get(r.key); return !!rt && rt.how === 'harness' && (id === null || String(rt.harness) === String(id)); };
  const connectors = [];
  for (const [node, devs] of [...byNode].sort((a, b) => natural(a[0], b[0]))) {
    const c = pos.get(node), here = segsAt(node);
    // outward: away from the harness (the mean of the directions to the neighbours, turned round); a node alone points right
    let ox = 0, oy = 0;
    for (const s of here) { const q = along(s, node, 1); ox -= q.x - c.x; oy -= q.y - c.y; }
    const ol = Math.hypot(ox, oy);
    if (ol < 1e-6) { ox = 1; oy = 0; } else { ox /= ol; oy /= ol; }
    const od = Math.max(0, ...here.map((s) => s.od));
    let reach = 0;
    for (const dev of devs.sort(natural)) {
      const lines = [];
      for (const r of rows) {
        if (!inHarness(r)) continue;
        if (r.fromDev === dev || r.from === dev) lines.push({ pin: r.from.slice(r.fromDev.length + 1) || r.from, wire: r.id, color: r.color, gauge: r.gauge, to: r.to });
        if (r.toDev === dev || r.to === dev) lines.push({ pin: r.to.slice(r.toDev.length + 1) || r.to, wire: r.id, color: r.color, gauge: r.gauge, to: r.from });
      }
      lines.sort((a, b) => natural(a.pin, b.pin) || natural(a.wire, b.wire));
      const all = [...new Set([...(pins.get(dev) || []), ...lines.map((l) => l.pin)].filter((p) => p !== ''))].sort(natural);
      const nrow = all.length <= 4 ? 1 : all.length <= 16 ? 2 : all.length <= 36 ? 3 : 4, ncol = Math.max(1, Math.ceil(all.length / nrow));
      const fw = ncol * o.cavity + o.cavity, fh = nrow * o.cavity + o.cavity;
      const dist = reach + Math.max(fw, fh) / 2 + 10;
      const fx = c.x + ox * dist, fy = c.y + oy * dist;
      const used = new Set(lines.map((l) => l.pin));
      const cav = all.map((p, i) => ({ pin: p, x: fx - fw / 2 + o.cavity + (i % ncol) * o.cavity, y: fy + fh / 2 - o.cavity - Math.floor(i / ncol) * o.cavity, used: used.has(p) }));
      connectors.push({ dev, node, x: fx, y: fy, w: fw, h: fh, ox, oy, cavities: cav, lines });
      reach = dist + Math.max(fw, fh) / 2;
    }
    fixtures.push({ kind: 'holder', x: c.x, y: c.y, ang: Math.atan2(oy, ox), gap: od + 2 * o.clear + o.pegDia, ref: node, reach });
  }
  for (const n of graph.nodes.keys()) if (!byNode.has(n) && segsAt(n).length === 1) { const s = segsAt(n)[0], c = pos.get(n); pair('end', c.x, c.y, s.ang, s.od, n); }

  // ---- the pin-out tables, placed beyond their connector, and the board
  const th = o.textH;
  const boxes = [];
  const grow = (x0, y0, x1, y1) => boxes.push([x0, y0, x1, y1]);
  for (const p of pos.values()) grow(p.x, p.y, p.x, p.y);
  for (const c of connectors) {
    const list = { columns: ['pin', 'wire', 'color', 'gauge', 'to'], rows: c.lines.map((l) => [l.pin, l.wire || '', l.color || '', l.gauge || '', l.to]) };
    const tb = tableBox({ columns: list.columns, rows: [...list.rows, ['', '', '', '', c.dev]] }, th);   // the widest of the heads, the rows and the title
    const gap = 8;
    // the table goes on the outward side: left / right of the face when outward is mostly sideways, above / below otherwise
    let tx, ty;
    if (Math.abs(c.ox) >= Math.abs(c.oy)) { tx = c.ox >= 0 ? c.x + c.w / 2 + gap : c.x - c.w / 2 - gap - tb.w; ty = c.y + tb.h / 2; }
    else { tx = c.x - tb.w / 2; ty = c.oy >= 0 ? c.y + c.h / 2 + gap + tb.h : c.y - c.h / 2 - gap; }
    c.table = { x: tx, y: ty, w: tb.w, h: tb.h, widths: tb.widths, rowH: tb.rowH, pad: tb.pad, rows: list.rows };
    grow(c.x - c.w / 2, c.y - c.h / 2, c.x + c.w / 2, c.y + c.h / 2);
    grow(tx, ty - tb.h, tx + tb.w, ty);
  }
  // tables of connectors at the same node are stacked so they never lie on each other
  for (const node of byNode.keys()) {
    const cs = connectors.filter((c) => c.node === node);
    for (let i = 1; i < cs.length; i++) {
      const a = cs[i - 1].table, b = cs[i].table;
      if (b.x < a.x + a.w && a.x < b.x + b.w && b.y - b.h < a.y && a.y - a.h < b.y) { b.y = a.y - a.h - 6; grow(b.x, b.y - b.h, b.x + b.w, b.y); }
    }
  }
  const x0 = Math.min(...boxes.map((b) => b[0])) - o.margin, y0 = Math.min(...boxes.map((b) => b[1])) - o.margin;
  const x1 = Math.max(...boxes.map((b) => b[2])) + o.margin, y1 = Math.max(...boxes.map((b) => b[3])) + o.margin + th * 5;
  const pegs = fixtures.filter((f) => f.kind !== 'holder').length * 2;
  const counts = { support: 0, fork: 0, end: 0, holder: 0 };
  for (const f of fixtures) counts[f.kind]++;
  return { name, pos, segs, fixtures, connectors, loops: L.loops, warnings, counts: { ...counts, pegs }, first: L.order[0] || null, opts: o, board: { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 } };
}

/** The two peg centres of a fixture (mm, the layout's own frame). */
export function pegsOf(f) {
  if (f.kind === 'holder') return [];
  const nx = -Math.sin(f.ang), ny = Math.cos(f.ang), h = f.gap / 2;
  return [{ x: f.x + nx * h, y: f.y + ny * h }, { x: f.x - nx * h, y: f.y - ny * h }];
}

const ln = (layer, x1, y1, x2, y2) => ({ type: 'line', layer, x1, y1, x2, y2 });
const circ = (layer, cx, cy, r) => ({ type: 'circle', layer, cx, cy, r });
const text = (layer, x, y, h, s, ha = 'center', va = 'middle', rot = 0) => ({ type: 'text', layer, x, y, h, rot, s: String(s), ha, va });
const poly = (layer, pts, closed = true) => ({ type: 'poly', layer, pts: pts.map(([x, y]) => ({ x, y })), closed });

/**
 * The board as plain entities, millimetres, origin at the board's lower left corner.
 * words = { title, scale, note, fixtures, pin, wire, color, gauge, to, loop, datum } (already in the reader's language).
 */
export function formboardEnts(fb, words = {}) {
  const B = 'HN-FORMBOARD', F = 'HN-FIXTURE', R = 'HN-REPORT';
  const o = fb.opts, th = o.textH, dx = -fb.board.x0, dy = -fb.board.y0;
  const X = (x) => x + dx, Y = (y) => y + dy;
  const out = [];
  out.push(poly(B, [[0, 0], [fb.board.w, 0], [fb.board.w, fb.board.h], [0, fb.board.h]]));
  out.push(text(R, th * 2, fb.board.h - th * 2, th * 1.5, [fb.name, words.title].filter(Boolean).join(': '), 'left', 'top'));
  out.push(text(R, th * 2, fb.board.h - th * 4.4, th, [words.scale, words.fixtures].filter(Boolean).join('  ·  '), 'left', 'top'));
  if (words.note) out.push(text(R, th * 2, th * 2, th * 0.8, words.note, 'left', 'bottom'));
  for (const s of fb.segs) {
    const ax = X(s.ax), ay = Y(s.ay), bx = X(s.bx), by = Y(s.by);
    const l = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / l, ny = (bx - ax) / l, h = s.od / 2;
    if (s.loop) out.push(ln(B, ax, ay, bx, by));
    else if (h > 0.25) { out.push(ln(B, ax + nx * h, ay + ny * h, bx + nx * h, by + ny * h)); out.push(ln(B, ax - nx * h, ay - ny * h, bx - nx * h, by - ny * h)); }
    else out.push(ln(B, ax, ay, bx, by));
    let ang = s.ang; if (Math.cos(ang) < -1e-9) ang += Math.PI;
    const off = h + o.clear + o.pegDia + th;
    out.push(text(R, (ax + bx) / 2 + nx * off, (ay + by) / 2 + ny * off, th, s.id + '  ' + Math.round(s.len) + (s.loop ? '  ' + (words.loop || '') : ''), 'center', 'middle', ang));
    if (s.n) out.push(text(R, (ax + bx) / 2 - nx * off, (ay + by) / 2 - ny * off, th * 0.8, s.n + ' × ' + (s.od ? 'Ø' + r1(s.od) : ''), 'center', 'middle', ang));
  }
  for (const [id, p] of fb.pos) { out.push(circ(B, X(p.x), Y(p.y), 1.5)); out.push(text(R, X(p.x) + 3, Y(p.y) + 3, th * 0.8, id, 'left', 'bottom')); }
  if (fb.first) { const p = fb.pos.get(fb.first), r = 8; out.push(ln(F, X(p.x) - r, Y(p.y), X(p.x) + r, Y(p.y))); out.push(ln(F, X(p.x), Y(p.y) - r, X(p.x), Y(p.y) + r)); if (words.datum) out.push(text(R, X(p.x) - r, Y(p.y) - r, th * 0.7, words.datum, 'right', 'top')); }
  for (const f of fb.fixtures) {
    if (f.kind === 'holder') {
      const w = Math.max(20, f.gap + 12), d = 12, co = Math.cos(f.ang), si = Math.sin(f.ang);
      const P = (u, v) => [X(f.x) + co * u - si * v, Y(f.y) + si * u + co * v];
      out.push(poly(F, [P(0, -w / 2), P(d, -w / 2), P(d, w / 2), P(0, w / 2)]));
      continue;
    }
    for (const p of pegsOf(f)) out.push(circ(F, X(p.x), Y(p.y), o.pegDia / 2));
  }
  for (const c of fb.connectors) {
    const x = X(c.x), y = Y(c.y);
    out.push(poly(F, [[x - c.w / 2, y - c.h / 2], [x + c.w / 2, y - c.h / 2], [x + c.w / 2, y + c.h / 2], [x - c.w / 2, y + c.h / 2]]));
    for (const v of c.cavities) {
      const cx = X(v.x) - o.cavity / 2, cy = Y(v.y) + o.cavity / 2;
      out.push(circ(F, cx, cy, o.cavity * 0.36));
      if (v.used) out.push(circ(F, cx, cy, o.cavity * 0.18));
      out.push(text(R, cx, cy, o.cavity * 0.3, v.pin));
    }
    // the pin-out table
    const tb = c.table, tx = X(tb.x), ty = Y(tb.y), top = tb.rowH * 1.4;
    out.push(poly(R, [[tx, ty], [tx + tb.w, ty], [tx + tb.w, ty - tb.h], [tx, ty - tb.h]]));
    out.push(text(R, tx + tb.pad, ty - top / 2, th * 1.25, c.dev, 'left'));
    out.push(ln(R, tx, ty - top, tx + tb.w, ty - top));
    out.push(ln(R, tx, ty - top - tb.rowH, tx + tb.w, ty - top - tb.rowH));
    const head = [words.pin, words.wire, words.color, words.gauge, words.to].map((w, i) => w || ['pin', 'wire', 'color', 'gauge', 'to'][i]);
    let cx = tx;
    tb.widths.forEach((w, j) => {
      [head, ...tb.rows].forEach((r, i) => { if (r[j] !== '' && r[j] != null) out.push(text(R, cx + tb.pad, ty - top - tb.rowH * (i + 0.5), th, r[j], 'left')); });
      cx += w;
      if (j + 1 < tb.widths.length) out.push(ln(R, cx, ty - top, cx, ty - tb.h));
    });
  }
  return out;
}

/** Every peg centre and holder, measured from the board's lower left corner: the list the board is drilled from. */
export function fixtureList(fb, words = {}) {
  const dx = -fb.board.x0, dy = -fb.board.y0, rows = [];
  const kind = (k) => (words.kinds && words.kinds[k]) || k;
  for (const f of fb.fixtures) {
    if (f.kind === 'holder') { rows.push([kind('holder'), f.ref, String(r1(f.x + dx)), String(r1(f.y + dy)), '']); continue; }
    for (const p of pegsOf(f)) rows.push([kind(f.kind), f.ref, String(r1(p.x + dx)), String(r1(p.y + dy)), String(r1(f.gap - fb.opts.pegDia))]);
  }
  return { name: words.name || 'fixtures', columns: words.columns || ['fixture', 'at', 'x', 'y', 'opening'], rows };
}

export function pinoutList(fb, words = {}) {
  const rows = [];
  for (const c of fb.connectors) for (const l of c.lines) rows.push([c.dev, c.node, l.pin, l.wire || '', l.color || '', l.gauge || '', l.to]);
  return { name: words.name || 'pinout', columns: words.columns || ['device', 'node', 'pin', 'wire', 'color', 'gauge', 'to'], rows };
}
