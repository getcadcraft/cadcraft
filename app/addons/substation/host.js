/* SPDX-License-Identifier: Apache-2.0 */
/**
 * host.js — the Lightning, earthing and busbars adapter for CadCraft (copied from tools/substation/src/substation/hosts/cadcraft.js by
 * tools/substation/sync.mjs). 0.12 EC.13.
 * The earthing grid is drawn as real CAD entities on GROUND- layers (lines for the conductors, circles for the rods, text for the results), so
 * it saves, plots and goes out as DXF / DWG like anything drawn by hand. One drawing is one undo step. The entities are plain: they do not
 * follow the panel, so remove and draw again after a change. Metres are converted to the drawing's own units. No 3-D model in CadCraft: the
 * sphere is rolled over a box the person types.
 */
const LAYERS = { 'GROUND-GRID': 3, 'GROUND-ROD': 1, 'GROUND-TEXT': 7 };
const MM = { millimeters: 1, centimeters: 10, meters: 1000, kilometers: 1e6, inches: 25.4, feet: 304.8, yards: 914.4 };
const perMetre = (doc) => 1000 / (MM[String(doc && doc.meta && doc.meta.units || '').toLowerCase()] || 1);
const isMine = (e) => typeof e.layer === 'string' && e.layer.startsWith('GROUND-');

/** The grid as neutral entities in meters: conductors every D both ways, a circle per perimeter corner rod, the results as text. */
export function gridEntities(input, result, t) {
  const { Lx, Ly, D } = input, nx = Math.round(Ly / D) + 1, ny = Math.round(Lx / D) + 1, out = [];
  for (let i = 0; i < nx; i++) { const y = Ly * i / (nx - 1 || 1); out.push({ type: 'line', layer: 'GROUND-GRID', x1: 0, y1: y, x2: Lx, y2: y }); }
  for (let j = 0; j < ny; j++) { const x = Lx * j / (ny - 1 || 1); out.push({ type: 'line', layer: 'GROUND-GRID', x1: x, y1: 0, x2: x, y2: Ly }); }
  const rods = Math.min(Math.max(0, Math.floor(input.nRods || 0)), 4 * 200);
  if (rods) { const per = 2 * (Lx + Ly); for (let k = 0; k < rods; k++) { let s = per * k / rods, x, y; if (s < Lx) { x = s; y = 0; } else if ((s -= Lx) < Ly) { x = Lx; y = s; } else if ((s -= Ly) < Lx) { x = Lx - s; y = Ly; } else { s -= Lx; x = 0; y = Ly - s; } out.push({ type: 'circle', layer: 'GROUND-ROD', cx: x, cy: y, r: Math.max(0.3, Math.min(Lx, Ly) / 80) }); } }
  const h = Math.max(1, Math.min(Lx, Ly) / 25), at = -3 * h;
  const line = (i, s) => out.push({ type: 'text', layer: 'GROUND-TEXT', x: 0, y: at - i * 1.6 * h, h, rot: 0, s, ha: 'left', va: 'middle' });
  line(0, t('substation.cad.text.title', { lx: Lx, ly: Ly, d: D }));
  if (result && result.ok) { line(1, t('substation.cad.text.rg', { v: result.Rg.toFixed(3) })); line(2, t('substation.cad.text.em', { v: result.Em.toFixed(0), lim: result.Etouch.toFixed(0) })); line(3, t('substation.cad.text.es', { v: result.Es.toFixed(0), lim: result.Estep.toFixed(0) })); }
  return out;
}

export function makeHost(api) {
  const t = api.t, doc = () => api.doc;
  const put = (ents, label) => {
    const d = doc(); if (!d) throw new Error(t('substation.cad.nodoc'));
    const k = perMetre(d); let n = 0;
    d.change(label, () => { for (const [name, color] of Object.entries(LAYERS)) if (!d.layers.has(name)) d.addLayer({ name, color }); for (const e of ents) { const c = { ...e }; for (const key of ['x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'x', 'y', 'h']) if (typeof c[key] === 'number') c[key] *= k; d.add(c); n++; } });
    if (typeof api.redraw === 'function') api.redraw();
    return n;
  };
  return {
    id: 'cadcraft',
    notes: [t('substation.cad.note')],
    actions: [
      { id: 'draw-grid', label: t('substation.cad.draw'), icon: 'pencil', run(ctx) {
        const e = ctx.state.earthing, Lx = Number(e.Lx), Ly = Number(e.Ly), D = Number(e.D);
        if (!(Lx > 0 && Ly > 0 && D > 0 && D <= Math.min(Lx, Ly))) throw new Error(t('substation.cad.nogrid'));
        return t('substation.cad.drawn', { n: put(gridEntities({ Lx, Ly, D, nRods: Number(e.nRods) || 0 }, ctx.results.earthing, t), t('substation.cad.draw.label')) });
      } },
      { id: 'remove-grid', label: t('substation.cad.remove'), icon: 'eraser', run() {
        const d = doc(); if (!d) throw new Error(t('substation.cad.nodoc'));
        const mine = d.all().filter(isMine).map((e) => e.id);
        if (!mine.length) return t('substation.cad.none');
        d.change(t('substation.cad.remove.label'), () => { for (const id of mine) d.remove(id); });
        if (typeof api.redraw === 'function') api.redraw();
        return t('substation.cad.removed', { n: mine.length });
      } },
    ],
  };
}
