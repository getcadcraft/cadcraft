/* SPDX-License-Identifier: Apache-2.0 */
/**
 * maps-cad.js — map layers under CadCraft's model space (0.5 SG.3, suggestion #572). The shared maplayers.js (and crs.js,
 * basemap.js, proj4 behind it) loads on the first use: the MAPLAYERS command, or a browser that already has map layers.
 *
 *   MAPLAYERS (ML, GEOMAP)   the Map layers dialog: the drawing's coordinate system (an EPSG code, and where a drawing point
 *                            is on its grid when the drawing is not in the system's own coordinates), the internet switch,
 *                            layers (XYZ tiles, WMS, WMTS, ArcGIS, a picture + world file), their order and opacity
 *
 *   GEOGRAPHICLOCATION (GEO) the same dialog on the location part, or an EPSG number / WKT / XML definition typed or pasted at the
 *                            prompt sets the system (MW.821: XML is kept in the drawing as the person gave it, on one line)
 *
 *   installMaps({ root, attrib, view, doc, say, busy, ask, refocus }) → { paint(ctx, T, view), ensure(), api() }
 *   The system and the layers are the drawing's (0.6 GEO-DWG): doc.meta.geo (geodwg.js), saved in DWG and DXF, each change
 *   one undo step; pictures from files are not kept. Only the internet switch is this browser's (localStorage
 *   "cadcraft.maps" { internet }); a 0.5 browser's layers and system move into the drawing open when this starts.
 *   The drawing's units (Properties › Units) scale it onto the system (unitless: the location's own units, else the system's).
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';
import { mPerUnit } from './model3d.js';
import { cleanGeo, csLabel, wktDef, defTrip, defOrigin, epsgOf, xmlDef, xmlFields, geodataFields } from './geodwg.js';

const KEY = 'cadcraft.maps';
let current = null;   // the one install (cadcraft.js makes it)

commandRegistry.add('MAPLAYERS', ['ML', 'GEOMAP'], async (c) => {
  if (!current) { c.print(t('ml.nobrowser')); return; }
  const ml = await current.ensure();
  ml.openDialog();
}, { noRepeat: true, keepSelection: true, help: () => t('ml.cmd.help') });

// 0.14 MW.529: the drawing's location. No typed text: the dialog on its location part; an EPSG number, WKT or XML text: the system is set without it.
commandRegistry.add('GEOGRAPHICLOCATION', ['GEO'], async (c) => {
  if (!current) { c.print(t('ml.nobrowser')); return; }
  const ml = await current.ensure();
  const typed = (await c.string(t('ml.geo.ask'), { default: '' })).trim();
  if (!typed) { await ml.openDialog({ location: true }); return; }
  c.print(ml.setSystemText(typed).message);
}, { noRepeat: true, keepSelection: true, help: () => t('ml.geo.help') });

export function installMaps({ root, attrib, view, doc, say, busy, ask, refocus }) {
  let pickSrc = null, ml = null, lib = null, crsLib = null, loading = null, crsCache = { key: '', crs: null };
  // this browser: only the internet switch (and, before 0.6, the layers and the system: moved into the drawing below)
  const readLocal = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } };
  const writeLocal = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private window */ } };
  let internet = readLocal().internet === true;
  {
    const old = readLocal();
    if (old.crs || old.layers?.length) {
      if (!doc.meta.geo) {
        const g = cleanGeo({ crs: old.crs ? { ...old.crs, ...(Number.isInteger(old.crs.code) ? {} : { code: Number(old.crs.code) }) } : null, layers: old.layers });
        if (g) { doc.meta.geo = g; say(t('ml.moved')); }
      }
      writeLocal({ internet });
    }
  }
  const geo = () => doc.meta.geo || null;
  const geoKeyOf = () => JSON.stringify(geo());
  let seen = geoKeyOf();
  /** A change to the drawing's geo record: one undo step (the drawing counts as changed). */
  const setGeo = (patch, label) => {
    const g = cleanGeo({ ...(geo() || {}), ...patch });
    if (JSON.stringify(g) === JSON.stringify(geo())) return;
    seen = JSON.stringify(g);   // before: the change's own event must not make the layers again
    doc.change(label, () => doc.setMeta({ geo: g }));
  };
  /** A definition of the drawing's own (MW.785: no EPSG number) → crs.js shape, or null when it cannot be used. */
  function defCrs(c, def, units) {
    const unit = c.unit || crsLib.crsFromPrj(def).crs.unit;
    if (!crsLib.METRES_PER[unit] || !defTrip(def, crsLib.transformer, ...defOrigin(def))) return null;
    if (!c.unit) c.unit = unit;
    const base = { code: null, name: c.name || csLabel(def), proj4: def, unit };
    let place = c.place;
    if (place.e === undefined) {
      const [ge, gn] = crsLib.frame(base).fromLonLat(place.lon, place.lat);
      place = { x: place.x, y: place.y, e: ge, n: gn, rot: place.rot };
    }
    return { ...base, local: lib.drawingLocal(base, place, units ? mPerUnit(units) : null, crsLib.METRES_PER) };
  }
  /** The drawing's system: the saved EPSG code or definition and placement, with the drawing's units → crs.js shape (local) or null. */
  function crs() {
    const c = geo()?.crs;
    if (!c || !crsLib?.catalogLoaded()) return null;
    const units = doc.meta.units || c.units || '';
    const key = JSON.stringify(c) + '|' + units;
    if (crsCache.key === key) return crsCache.crs;
    let out = null;
    try {
      const e = c.def ? null : crsLib.byCode(c.code);
      // a number the list does not have, from a file whose definition is the WKT itself: the text is used
      const def = c.def || (e ? '' : wktDef(geo().src?.fields?.csDef));
      if (def) out = defCrs(c, def, units);
      if (e && !c.unit) { c.unit = e.unit; c.name ||= e.name; }   // a system moved from a 0.5 browser: what the file needs
      if (e && !e.geographic) {
        let place = c.place;
        if (place.e === undefined) {   // a location read as latitude / longitude (another program's GEODATA): onto the grid
          const [ge, gn] = crsLib.frame(crsLib.crsFromEntry(e)).fromLonLat(place.lon, place.lat);
          place = { x: place.x, y: place.y, e: ge, n: gn, rot: place.rot };
        }
        out = { ...crsLib.crsFromEntry(e), local: lib.drawingLocal(e, place, units ? mPerUnit(units) : null, crsLib.METRES_PER) };
      }
    } catch { out = null; }
    if (!out && c.def) say(t('geo.read.code', { name: c.name || t('ml.sys.kept.unnamed') }));
    crsCache = { key, crs: out };
    return out;
  }
  const host = {
    root, attrib, canSetCrs: true,
    load: () => ({ layers: geo()?.layers || [], internet }),
    save: (s) => {
      if (s.internet !== internet) { internet = s.internet === true; writeLocal({ internet }); }
      setGeo({ layers: s.layers }, t('ml.undo.layers'));
    },
    crs,
    definition: {   // MW.785: a system without an EPSG number is kept as its WKT
      text: wktDef,
      works: (def, e, n) => defTrip(def, crsLib.transformer, ...(e === undefined ? defOrigin(def) : [e, n])),
    },
    setCrs: (c) => {   // the dialog's choice: an EPSG code (or a definition) and the placement (null = no system); another program's record goes
      const e = c && !c.def ? crsLib.byCode(c.code) : null;
      const next = c?.def ? { def: c.def, name: c.name, unit: c.unit, place: c.place } : e ? { code: e.code, name: e.name, unit: e.unit, place: c.place } : null;
      const had = geo()?.src;
      // MW.821: the person's XML for this system (given now, or kept from before for the same code); else no other record
      const src = c?.xml && next?.code ? { own: true, crs: next, fields: { ...geodataFields({ crs: next }, doc.meta.units || ''), csDef: c.xml } }
        : had?.own && next?.code && had.crs?.code === next.code ? had : null;
      setGeo({ crs: next, src }, t('ml.undo.crs'));
      crsCache.key = '';
    },
    /** MW.821: a definition given as XML. keep() is for one CadCraft cannot place from: the drawing holds it, with no system. */
    xml: {
      read: xmlDef,
      code: (def) => epsgOf(def.replace(/<!--[\s\S]*?-->/g, '')),
      name: csLabel,
      keep: (def) => {
        setGeo({ crs: null, src: { own: true, crs: null, fields: xmlFields(def, doc.meta.units || '') } }, t('ml.undo.crs'));
        crsCache.key = '';
      },
    },
    /** 0.8 D8.9 (crs-share_PART_3): the shared picker (lib/crs-pick). A definition that gives the same
     *  coordinates as a listed system takes its code (the picker says so); one that does not is kept as its WKT text (MW.785). A proj4
     *  line with no listed match cannot be written into DWG / DXF, so it is not taken. */
    pickCrs: async () => {
      const D = await import('./crs-pick-dialog.js');
      pickSrc ||= D.problemSource(t('ml.sys.more.title'));
      let got = null;
      const cur = crs();
      const dlg = await D.openCrsDialog({
        title: t('ml.sys.more.title'), intro: t('ml.sys.more.intro'), current: !cur ? '' : cur.code == null ? t('ml.sys.is.def', { name: cur.name }) : t('ml.sys.is', { name: cur.name, code: cur.code }),
        projectedOnly: true, root,
        check: (c) => (c.code == null && !wktDef(c.proj4) ? t('ml.sys.more.nocode', { name: c.name }) : null),
        onProblem: (p) => pickSrc.set(p),
        onPick: (c) => { got = c; },
      });
      return new Promise((resolve) => dlg.addEventListener('close', () => resolve(got), { once: true }));
    },
    /** Shown where the system goes when there is none: a location another program wrote that CadCraft cannot place is kept. */
    get crsHelp() {
      const g = geo();
      if (g?.crs?.def && !crs()) return t('ml.sys.kept', { name: g.crs.name || t('ml.sys.kept.unnamed') });
      return g?.src && !g.crs ? t(g.src.own ? 'ml.xml.kept' : 'ml.sys.kept', { name: csLabel(g.src.fields.csDef) || t('ml.sys.kept.unnamed') }) : '';
    },
    invalidate: () => view.invalidate(true), say, busy, ask, refocus, fit: (b) => view.fit(b),
  };
  function ensure() {
    return (loading ||= (async () => {
      lib = await import('./maplayers.js');
      crsLib = await import('./crs.js');
      if (!crsLib.catalogLoaded()) await crsLib.loadCatalog();
      ml = lib.createMapLayers(host);
      view.invalidate(true);
      return ml;
    })().catch((e) => { loading = null; say(e.message); throw e; }));
  }
  /** Another drawing (open, new, a tab), or undo / redo of a map change: the layers are made again from the drawing. */
  doc.on(() => {
    const k = geoKeyOf();
    if (k === seen) return;
    seen = k;
    crsCache.key = '';
    if (ml) { ml.stopAll(); ml = null; loading = null; }
    if (geo()?.layers?.length) ensure().catch(() => {});
    view.invalidate(true);
  });
  const api = {
    ensure, api: () => ml, crs,
    paint(ctx, T, v) { if (ml && ml.has()) ml.paint(ctx, T, { w: v.w, h: v.h, dpr: v.dpr, ox: v.x0, oy: v.y0 }); },
    key: () => (ml ? ml.layers().map((m) => m.id + (m.visible ? 1 : 0) + m.opacity).join() : ''),
  };
  current = api;
  if (geo()?.layers?.length || (geo()?.crs && !geo().crs.unit)) ensure().catch(() => {});   // a drawing with map layers: draw them
  return api;
}
