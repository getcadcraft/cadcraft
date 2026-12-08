#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-pack.mjs — 0.12 comparison build, lane `pack`: ORS2.1 (pack a drawing with what it uses), ORS2.3 (GIS import),
 * ORS.19 step 1 (a preview picture saved in DWG and DXF), ORS2.10 (lock files other DWG programs use). No browser, no network.
 *   node bin/test-cadcraft-pack.mjs [--build dev] [--section gis|pack|thumb|lock]
 */
import path from 'node:path';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const APP = path.join(ROOT, 'public_html/assets/apps/cadcraft', opt('--build', 'dev'));
const ONLY = opt('--section', '');
const want = (s) => !ONLY || ONLY === s;
// the page's import map (proj4 for crs.js): the same file the browser gets
const manifest = JSON.parse(fs.readFileSync(path.join(APP, 'manifest.json'), 'utf8'));
registerHooks({ resolve(spec, ctx, next) { const m = manifest.imports?.[spec]; if (m) return { url: pathToFileURL(path.join(ROOT, 'public_html', m)).href, shortCircuit: true }; return next(spec, ctx); } });
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Doc } = await load('doc.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const near = (a, b, t = 1e-6) => Math.abs(a - b) <= t;
const section = (s) => console.log('\n== ' + s);

// ====================================================================================================== ORS2.3 GIS import
if (want('gis')) {
  section('ORS2.3 GIS import');
  const Crs = await load('crs.js');
  Crs.setCatalog(JSON.parse(fs.readFileSync(path.join(APP, 'crs-db.json'), 'utf8')));
  const G = await load('gis-import.js');
  const S = await load('shapefile.js');
  const enc = new TextEncoder();
  // Texas Central (ftUS) EPSG:2277 as an ESRI-style .prj is long; the catalog's entry gives the same system by code
  const ring = (x, y, w, h) => [[x, y], [x, y + h], [x + w, y + h], [x + w, y], [x, y]];   // clockwise = outer for a shapefile
  const parcels = S.writeShapefile({ geom: 'pg', fields: [{ name: 'OWNER', type: 'text' }, { name: 'AREA', type: 'number' }, { name: 'ZONE', type: 'text' }], features: [
    { g: { t: 'pg', c: [[ring(3000000, 10000000, 100, 80), ring(3000020, 10000020, 20, 20).reverse()]] }, p: { OWNER: 'Ada', AREA: 8000, ZONE: 'R1' } },
    { g: { t: 'pg', c: [[ring(3000200, 10000000, 50, 50)]] }, p: { OWNER: 'Bo', AREA: 2500, ZONE: 'C2' } },
    { g: { t: 'pg', c: [[ring(3000300, 10000000, 50, 50)]] }, p: { OWNER: 'Cy', AREA: 2500, ZONE: 'R1' } },
  ] });
  const roads = S.writeShapefile({ geom: 'ln', fields: [{ name: 'NAME', type: 'text' }], features: [{ g: { t: 'ln', c: [[[3000000, 10000100], [3000500, 10000100]], [[3000250, 10000100], [3000250, 10000400]]] }, p: { NAME: 'Main' } }] });
  const wells = S.writeShapefile({ geom: 'pt', fields: [{ name: 'ID', type: 'number' }, { name: 'KIND', type: 'text' }], features: [
    { g: { t: 'pt', c: [3000010, 10000010] }, p: { ID: 1, KIND: 'water' } }, { g: { t: 'pt', c: [3000020, 10000030] }, p: { ID: 2, KIND: 'gas' } }] });
  const files = (name, r) => [{ name: name + '.shp', data: r.shp }, { name: name + '.shx', data: r.shx }, { name: name + '.dbf', data: r.dbf }];
  const prj2277 = 'PROJCS["NAD83 / Texas Central (ftUS)",GEOGCS["NAD83",DATUM["North_American_Datum_1983",SPHEROID["GRS 1980",6378137,298.257222101]],PRIMEM["Greenwich",0],UNIT["Degree",0.0174532925199433]],PROJECTION["Lambert_Conformal_Conic_2SP"],PARAMETER["latitude_of_origin",29.6666666666667],PARAMETER["central_meridian",-100.333333333333],PARAMETER["standard_parallel_1",31.8833333333333],PARAMETER["standard_parallel_2",30.1166666666667],PARAMETER["false_easting",2296583.333333333],PARAMETER["false_northing",9842500],UNIT["US survey foot",0.304800609601219]]';

  // reading: a set, with its .prj
  const r1 = await G.readGisFiles([...files('parcels', parcels), { name: 'parcels.prj', data: enc.encode(prj2277) }]);
  ok(r1.sources.length === 1 && r1.sources[0].format === 'Shapefile', 'a shapefile set is read as one source');
  ok(r1.sources[0].src.kind === 'crs' && r1.sources[0].src.crs.unit === 'ftUS', 'the .prj gives a projected system in US survey feet: ' + JSON.stringify(r1.sources[0].src.kind) + ' ' + r1.sources[0].src.crs?.unit);
  ok(r1.sources[0].layers[0].features.length === 3, 'three parcels read');
  ok(G.fieldsOf(r1.sources).map((f) => f.name).join() === 'OWNER,AREA,ZONE', 'fields in file order');
  const lone = await G.readGisFiles([{ name: 'x.dbf', data: parcels.dbf }]);
  ok(!lone.sources.length && lone.notes.length === 1, 'a .dbf with no .shp is said, not read');
  const bad = await G.readGisFiles([{ name: 'bad.shp', data: new Uint8Array(40) }]);
  ok(!bad.sources.length && bad.notes.length >= 1, 'a damaged .shp gives a plain note');

  // import as the file has it: areas -> closed polylines (outer ring + hole), one layer, one undo step
  const doc = new Doc();
  let r = G.runImport(doc, r1.sources, { attrs: 'xdata' });
  const polys = [...doc.entities.values()].filter((e) => e.type === 'poly');
  ok(polys.length === 4 && polys.every((p) => p.closed), 'three areas and one hole: four closed polylines, got ' + polys.length);
  ok(polys.every((p) => p.pts.length === 4), 'the repeated last point is not kept');
  ok([...doc.layers.keys()].includes('parcels'), 'one layer named after the file layer');
  ok(r.plan.counts.areas === 3 && r.plan.counts.rings === 4, 'counts: 3 areas, 4 rings');
  const outer = polys[0];
  ok(G.unitScaleFor('ftUS', doc) === 1 && near(outer.pts[0].x, 3000000), 'a drawing with no units keeps the numbers (scale 1)');
  const dmm = new Doc(); dmm.meta.units = 'millimeters';
  ok(near(G.unitScaleFor('ftUS', dmm), 1200 / 3937 * 1000, 1e-9), 'US feet into millimetres: 304.8006');
  ok(outer.xd?.CCGIS?.some(([c, v]) => v === 'OWNER=Ada'), 'extended data carries OWNER=Ada');
  doc.undo();
  ok(doc.entities.size === 0, 'one undo removes the whole import');

  // layers by a field, with a prefix; attributes in a block (areas get the block at their centre)
  const d2 = new Doc();
  r = G.runImport(d2, r1.sources, { layerBy: 'ZONE', prefix: 'GIS-', attrs: 'block', scale: 1 });
  ok(d2.layers.has('GIS-R1') && d2.layers.has('GIS-C2'), 'a layer for each ZONE value: ' + [...d2.layers.keys()].join());
  const ins = [...d2.entities.values()].filter((e) => e.type === 'insert');
  ok(ins.length === 3, 'one attribute block per area (the hole has none): ' + ins.length);
  ok(ins.some((e) => e.attrs.OWNER === 'Bo' && e.attrs.AREA === '2500'), 'block attributes carry the values');
  ok(d2.blocks.get('GIS_parcels')?.attdefs?.length === 3, 'one attribute definition per field');
  ok([...d2.entities.values()].filter((e) => e.type === 'poly').every((e) => !e.xd), 'no extended data in block mode');
  ok(near(Math.min(...[...d2.entities.values()].filter((e) => e.type === 'poly').flatMap((e) => e.pts.map((p) => p.x))), 3000000), 'scale 1 keeps the numbers');

  // which fields
  const d3 = new Doc();
  G.runImport(d3, r1.sources, { fields: ['ZONE'], attrs: 'xdata', scale: 1 });
  const p3 = [...d3.entities.values()].find((e) => e.type === 'poly');
  ok(p3.xd.CCGIS.length === 2 && p3.xd.CCGIS[1][1] === 'ZONE=R1', 'only the chosen field travels: ' + JSON.stringify(p3.xd));

  // lines and points
  const rl = await G.readGisFiles([...files('roads', roads), ...files('wells', wells)]);
  const d4 = new Doc();
  r = G.runImport(d4, rl.sources, { scale: 1, attrs: 'both' });
  const lines = [...d4.entities.values()].filter((e) => e.type === 'poly' && !e.closed);
  ok(lines.length === 2, 'a two-part line makes two polylines');
  ok([...d4.entities.values()].filter((e) => e.type === 'insert' && e.block === 'GIS_wells').length === 2, 'points with block attributes become block references');
  ok(d4.blocks.get('GIS_wells').attdefs.map((a) => a.tag).join() === 'ID,KIND', 'attribute tags');
  const d5 = new Doc();
  G.runImport(d5, rl.sources.filter((s) => s.file.startsWith('wells')), { scale: 1, attrs: 'xdata' });
  ok([...d5.entities.values()].filter((e) => e.type === 'point').length === 2, 'points are POINT objects when attributes are extended data');

  // scale and shift
  const d6 = new Doc();
  G.runImport(d6, rl.sources.filter((s) => s.file.startsWith('wells')), { scale: 0.5, shift: { x: -1500000, y: -5000000 }, attrs: 'none' });
  const pt = [...d6.entities.values()].find((e) => e.type === 'point');
  ok(near(pt.x, 3000010 * 0.5 - 1500000) && near(pt.y, 10000010 * 0.5 - 5000000), 'scale then shift: ' + pt.x + ',' + pt.y);
  ok(![...d6.entities.values()].some((e) => e.xd), 'attributes none: no extended data');

  // GeoJSON in longitude/latitude needs a system; then converts (UTM 14N is EPSG:32614)
  const gj = JSON.stringify({ type: 'FeatureCollection', features: [
    { type: 'Feature', properties: { name: 'A', n: 7 }, geometry: { type: 'Point', coordinates: [-99, 30] } },
    { type: 'Feature', properties: { name: 'B', n: 8 }, geometry: { type: 'LineString', coordinates: [[-99, 30], [-98.99, 30.01]] } },
    { type: 'Feature', properties: { name: 'C', n: 9 }, geometry: { type: 'Polygon', coordinates: [[[-99, 30], [-98.99, 30], [-98.99, 30.01], [-99, 30]]] } }] });
  const rg = await G.readGisFiles([{ name: 'sites.geojson', data: enc.encode(gj) }]);
  ok(rg.sources.length === 1 && rg.sources[0].src.kind === 'wgs84' && rg.sources[0].layers.length === 3, 'GeoJSON: one layer per kind');
  const d7 = new Doc();
  const noTarget = G.runImport(d7, rg.sources, { scale: 1 });
  ok(noTarget.plan.needTarget && d7.entities.size === 0, 'longitude/latitude without a system draws nothing and says so');
  r = G.runImport(d7, rg.sources, { target: 32614, scale: 1, attrs: 'xdata' });
  const p7 = [...d7.entities.values()].find((e) => e.type === 'point');
  ok(near(p7.x, 500000, 1) && near(p7.y, 3319000, 20000), 'lon -99 is the central meridian of UTM 14N: x=' + p7.x.toFixed(2) + ' y=' + p7.y.toFixed(1));
  ok(d7.entities.size === 3, 'point, line, closed polygon: ' + d7.entities.size);
  const pyl = [...d7.entities.values()].filter((e) => e.type === 'poly');
  ok(pyl.some((e) => e.closed && e.pts.length === 3), 'the triangle is a closed polyline of 3 points');
  const lenM = Math.hypot(pyl.find((e) => !e.closed).pts[1].x - pyl.find((e) => !e.closed).pts[0].x, pyl.find((e) => !e.closed).pts[1].y - pyl.find((e) => !e.closed).pts[0].y);
  ok(lenM > 1400 && lenM < 1600, 'a line of 0.01 degree in each direction is about 1.4 km: ' + lenM.toFixed(0));
  // unit step: the drawing in millimetres, metres in the file
  const d8 = new Doc(); d8.meta.units = 'millimeters';
  ok(near(G.unitScaleFor('m', d8), 1000), 'metres into a millimetre drawing: 1000');
  d8.meta.units = 'feet';
  ok(near(G.unitScaleFor('m', d8), 1 / 0.3048, 1e-9), 'metres into a feet drawing');
  ok(G.unitScaleFor('m', new Doc()) === 1, 'a drawing with no units: 1');

  // a file with no system but lon/lat looking numbers
  const ll = S.writeShapefile({ geom: 'pt', fields: [], features: [{ g: { t: 'pt', c: [-99, 30] }, p: {} }] });
  const rn = await G.readGisFiles(files('ll', ll));
  ok(rn.sources[0].src.kind === 'none', 'no .prj: no system');
  ok(G.planImport(rn.sources, { scale: 1 }).needTarget, 'numbers that look like longitude/latitude ask for a system');
  const pass2 = G.planImport(rn.sources, { assume: 4326, target: 32614, scale: 1 });
  ok(!pass2.needTarget && pass2.items.length === 1, 'assume says what the file is');

  // zip
  const A = await load('sheetset-archive.js');
  const zipped = await A.zip([{ name: 'roads.shp', data: roads.shp }, { name: 'roads.dbf', data: roads.dbf }, { name: 'readme.txt', data: enc.encode('hi') }]);
  const rz = await G.readGisFiles([{ name: 'data.zip', data: zipped }]);
  ok(rz.sources.length === 1 && rz.sources[0].layers[0].features.length === 1, 'a zip holding a shapefile is read');
  const none = await G.readGisFiles([{ name: 'notes.txt', data: enc.encode('x') }]);
  ok(!none.sources.length && none.notes.length === 1, 'nothing usable is said');

  // the shared reader: ONE copy
  for (const f of ['shapefile.js', 'dbf.js', 'geojson.js', 'gis-geom.js']) {
    const lib = fs.readFileSync(path.join(ROOT, 'lib/gis-read', f));
    ok(Buffer.compare(lib, fs.readFileSync(path.join(APP, f))) === 0, 'cadcraft ' + f + ' is the lib copy');
    const civil = path.join(ROOT, 'public_html/assets/apps/civilcraft/dev', f);   // not in a one-app clone (npm test)
    if (fs.existsSync(civil)) ok(Buffer.compare(lib, fs.readFileSync(civil)) === 0, 'civilcraft ' + f + ' is the lib copy');
  }
}


// ====================================================================================================== ORS2.1 pack a drawing
if (want('pack')) {
  section('ORS2.1 pack a drawing (eTransmit)');
  const E = await load('etransmit.js');
  const A = await load('sheetset-archive.js');
  const { readDwg } = await import(pathToFileURL(path.join(APP, 'dwg/read.js')).href);
  const { saveDwg } = await load('dwg-save.js');
  const { writeDxf2000 } = await load('dxf2000.js');
  const { readDxf } = await load('dxf.js');
  const enc = new TextEncoder(), dec = new TextDecoder();
  const rd = async (b) => readDwg(b);
  const DocClass = (await load('doc.js')).Doc;

  // paths
  ok(E.normPath('C:\\jobs\\a\\..\\b\\x.dwg') === 'C:/jobs/b/x.dwg', 'normPath folds .. and backslashes');
  ok(E.normPath('../x.dwg') === null && E.normPath('a/../x.dwg') === 'x.dwg', 'a relative path that climbs out is null');
  ok(E.relativeRef('', 'XRefs/Site.dwg') === '.\\XRefs\\Site.dwg', 'relative: down one folder: ' + E.relativeRef('', 'XRefs/Site.dwg'));
  ok(E.relativeRef('XRefs', 'Images/a.png') === '..\\Images\\a.png', 'relative: across: ' + E.relativeRef('XRefs', 'Images/a.png'));
  ok(E.relativeRef('a/b', 'a/b/c.dwg') === '.\\c.dwg', 'relative: same folder');

  // DXF text: every kind of name found, only those patched
  const dxfText = (blocks, objects, style = 'romans.shx') => ['0','SECTION','2','TABLES','0','TABLE','2','STYLE','70','1','0','STYLE','5','11','2','Standard','70','0','40','0','41','1','50','0','71','0','42','2.5','3',style,'4','','0','ENDTAB','0','ENDSEC',
    '0','SECTION','2','BLOCKS',...blocks,'0','ENDSEC','0','SECTION','2','OBJECTS',...objects,'0','ENDSEC','0','EOF'].join('\r\n') + '\r\n';
  const xblock = (name, flags, path) => ['0','BLOCK','5','21','8','0','2',name,'70',String(flags),'10','0','20','0','30','0','3',name,'1',path,'0','ENDBLK','5','22','8','0'];
  const objects = ['0','IMAGEDEF','5','A0','1','C:\\pics\\photo.png','0','PDFDEFINITION','5','A1','1','..\\docs\\spec.pdf','2','1','0','LAYOUT','5','A2','1','Layout1','7','acme.ctb'];
  const T = dxfText([...xblock('Site', 4, '..\\shared\\Site.dxf'), ...xblock('NotALink', 0, 'ignored.dxf')], objects);
  const sc = E.scanDxfText(T);
  ok(sc.map((l) => l.type + ':' + l.ref).join('|') === 'font:romans.shx|xref:..\\shared\\Site.dxf|image:C:\\pics\\photo.png|underlay:..\\docs\\spec.pdf|plotstyle:acme.ctb', 'DXF scan: ' + sc.map((l) => l.type + ':' + l.ref).join('|'));
  const patched = dec.decode(await E.patchLinks(enc.encode(T), 'a.dxf', new Map([['xref|..\\shared\\Site.dxf', '.\\XRefs\\Site.dxf'], ['image|C:\\pics\\photo.png', '.\\Images\\photo.png']])));
  ok(patched.includes('\r\n1\r\n.\\XRefs\\Site.dxf\r\n') && patched.includes('.\\Images\\photo.png'), 'DXF patch changes the named groups');
  ok(patched.length - T.length === ('.\\XRefs\\Site.dxf'.length - '..\\shared\\Site.dxf'.length) + ('.\\Images\\photo.png'.length - 'C:\\pics\\photo.png'.length), 'nothing else in the DXF moved');
  ok(patched.replace('.\\XRefs\\Site.dxf', '..\\shared\\Site.dxf').replace('.\\Images\\photo.png', 'C:\\pics\\photo.png') === T, 'patching back gives the original text');

  // a job on an absolute-path "disk"
  const disk = new Map();
  const put = (p, d) => disk.set(p, typeof d === 'string' ? enc.encode(d) : d);
  const folder = { read: async (p) => { const b = disk.get(p); if (!b) throw new Error('not found'); return b; }, list: async () => [...disk.keys()] };
  put('C:/jobs/shared/Site.dxf', dxfText(xblock('Base', 4, 'Base.dxf'), ['0','IMAGEDEF','5','B0','1','.\\site-photo.png']));
  put('C:/jobs/shared/Base.dxf', dxfText([], []));
  put('C:/jobs/shared/site-photo.png', new Uint8Array([137, 80, 78, 71, 1, 2, 3]));
  put('C:/jobs/plan/pics/photo.png', new Uint8Array([137, 80, 78, 71, 9, 9]));
  put('C:/jobs/docs/spec.pdf', enc.encode('%PDF-1.4 x'));
  put('C:/jobs/plan/romans.shx', new Uint8Array([1, 2, 3]));
  put('C:/jobs/plan/acme.ctb', enc.encode('ctb'));
  const rootText = dxfText(xblock('Site', 4, '..\\shared\\Site.dxf'), ['0','IMAGEDEF','5','A0','1','C:\\pics\\photo.png','0','PDFDEFINITION','5','A1','1','..\\docs\\spec.pdf','2','1','0','LAYOUT','5','A2','1','Layout1','7','acme.ctb']);
  const before = new Map([...disk].map(([k, v]) => [k, Buffer.from(v).toString('hex')]));
  const r = await E.packDrawing({ name: 'Plan.dxf', bytes: enc.encode(rootText), rootPath: 'C:/jobs/plan/Plan.dxf', folder });
  const out = await A.unzip(r.bytes);
  const names = out.map((f) => f.name);
  ok(names[0] === 'Plan.dxf', 'the drawing is first: ' + names[0]);
  for (const n of ['XRefs/Site.dxf', 'XRefs/Base.dxf', 'pics/photo.png', 'Underlays/spec.pdf', 'Images/site-photo.png', 'romans.shx', 'acme.ctb']) ok(names.includes(n), 'in the zip: ' + n + ' (have ' + names.join(', ') + ')');
  ok(names.some((n) => /transmittal|report/i.test(n)) || names.some((n) => n.endsWith('.txt')), 'a report text is in the zip');
  ok(!r.missing.filter((m) => !m.soft).length, 'nothing missing: ' + JSON.stringify(r.missing));
  const get = (n) => out.find((f) => f.name === n);
  const planOut = dec.decode(get('Plan.dxf').data);
  const refsOut = E.scanDxfText(planOut).filter((l) => l.type !== 'font' && l.type !== 'plotstyle').map((l) => l.ref);
  ok(refsOut.join('|') === '.\\XRefs\\Site.dxf|.\\pics\\photo.png|.\\Underlays\\spec.pdf', 'paths in the packed drawing are relative: ' + refsOut.join('|'));
  const siteOut = E.scanDxfText(dec.decode(get('XRefs/Site.dxf').data)).filter((l) => l.type !== 'font').map((l) => l.ref);
  ok(siteOut.join('|') === 'Base.dxf|..\\Images\\site-photo.png' || siteOut.join('|') === 'Base.dxf|.\\..\\Images\\site-photo.png', 'a nested link is made relative too, and "Base.dxf" (already right) is kept: ' + siteOut.join('|'));
  ok(Buffer.compare(get('XRefs/Base.dxf').data, disk.get('C:/jobs/shared/Base.dxf')) === 0, 'a drawing with nothing to change is copied byte for byte');
  ok(r.rewritten.includes('Plan.dxf') && r.rewritten.includes('XRefs/Site.dxf') && !r.rewritten.includes('XRefs/Base.dxf'), 'the report says which were written again: ' + r.rewritten);
  ok([...disk].every(([k, v]) => before.get(k) === Buffer.from(v).toString('hex')) && disk.size === before.size, 'the originals on disk are untouched');
  ok(r.report.includes('Plan.dxf') && r.report.includes('XRefs/Site.dxf'), 'the report lists the files');

  // not found: listed, and the picked file fills the gap on a second pass
  const small = { read: folder.read, list: folder.list };
  const lone = await E.packDrawing({ name: 'Plan.dxf', bytes: enc.encode(rootText), rootPath: 'D:/elsewhere/Plan.dxf', folder: { read: small.read }, embedded: new Set(['acme.ctb']) });
  ok(lone.missing.filter((m) => !m.soft).length === 3 && lone.missing.some((m) => m.type === 'xref'), 'a drawing with nothing near it lists what was not found: ' + lone.missing.map((m) => m.type + ':' + m.ref).join(', '));
  const listed = await E.packDrawing({ name: 'Plan.dxf', bytes: enc.encode(rootText), rootPath: 'D:/elsewhere/Plan.dxf', folder: small });
  // ... but the listing finds a same-named file anywhere (an absolute path from another computer)
  ok(listed.files.some((f) => f.path.endsWith('Site.dxf')) && listed.files.some((f) => f.path.endsWith('photo.png')), 'a same-named file elsewhere in the folder is found');
  const none = await E.packDrawing({ name: 'Plan.dxf', bytes: enc.encode(rootText), rootPath: 'Plan.dxf', folder: null, embedded: new Set(['acme.ctb']) });
  ok(none.missing.filter((m) => !m.soft).length === 3 && none.files.length === 1, 'in a browser with no folder: 3 not found (xref, picture, PDF), only the drawing packed: ' + none.missing.map((m) => m.type));
  const picks = new Map([['site.dxf', disk.get('C:/jobs/shared/Site.dxf')], ['photo.png', disk.get('C:/jobs/plan/pics/photo.png')], ['spec.pdf', disk.get('C:/jobs/docs/spec.pdf')], ['base.dxf', disk.get('C:/jobs/shared/Base.dxf')], ['site-photo.png', disk.get('C:/jobs/shared/site-photo.png')]]);
  const again = await E.packDrawing({ name: 'Plan.dxf', bytes: enc.encode(rootText), rootPath: 'Plan.dxf', folder: null, extra: picks, embedded: new Set(['acme.ctb']) });
  ok(again.missing.filter((m) => !m.soft).length === 0 && again.files.length >= 6, 'with the files picked everything is packed: ' + again.files.map((f) => f.path).join(', '));
  ok(E.scanDxfText(dec.decode((await A.unzip(again.bytes)).find((f) => f.name === 'Plan.dxf').data)).filter((l) => l.type === 'xref')[0].ref === '.\\XRefs\\Site.dxf', 'picked files are linked by relative paths too');

  // cycles and duplicates
  put('C:/jobs/cyc/A.dxf', dxfText(xblock('B', 4, 'B.dxf'), []));
  put('C:/jobs/cyc/B.dxf', dxfText(xblock('A', 4, 'A.dxf'), []));
  const cyc = await E.packDrawing({ name: 'A.dxf', bytes: disk.get('C:/jobs/cyc/A.dxf'), rootPath: 'C:/jobs/cyc/A.dxf', folder });
  ok(cyc.files.filter((f) => f.kind === 'xref').length === 2, 'two drawings that link each other pack once each: ' + cyc.files.map((f) => f.path));
  put('C:/jobs/dup/a/Site.dxf', dxfText([], [])); put('C:/jobs/dup/b/Site.dxf', dxfText([], []) + ' ');
  const dup = await E.packDrawing({ name: 'R.dxf', bytes: enc.encode(dxfText([...xblock('S1', 4, '..\\a\\Site.dxf'), ...xblock('S2', 4, '..\\b\\Site.dxf')], [])), rootPath: 'C:/jobs/dup/r/R.dxf', folder });
  ok(dup.files.filter((f) => f.kind === 'xref').length === 3 && new Set(dup.files.map((f) => f.path.toLowerCase())).size === dup.files.length, 'two different files of one name get two names in the zip: ' + dup.files.map((f) => f.path));

  // DWG: a real saved drawing with a linked drawing; its link is rewritten through the DWG reader and writer
  const siteDoc = new (await load('doc.js')).Doc();
  siteDoc.change('s', () => { siteDoc.add({ type: 'line', x1: 0, y1: 0, x2: 10, y2: 10 }); siteDoc.add({ type: 'circle', cx: 5, cy: 5, r: 2 }); });
  const planDoc = new (await load('doc.js')).Doc();
  planDoc.change('p', () => {
    planDoc.add({ type: 'line', x1: 0, y1: 0, x2: 100, y2: 0 });
    planDoc.defineBlock({ name: 'Site2', entities: [], xref: { path: '..\\shared\\Site2.dxf', loaded: false } });   // a link CadCraft has not loaded: what an opened DWG gives
    planDoc.add({ type: 'insert', block: 'Site2', x: 0, y: 0, sx: 1, sy: 1, rot: 0 });
  });
  const dwgBytes = saveDwg(planDoc, { version: '2000' }).bytes;
  const scanned = await E.scanLinks(dwgBytes, 'Plan.dwg', { readDwg: rd });
  ok(scanned.format === 'dwg' && scanned.links.some((l) => l.type === 'xref' && l.ref === '..\\shared\\Site2.dxf'), 'DWG scan finds the xref: ' + JSON.stringify(scanned.links));
  put('C:/jobs/shared/Site2.dxf', writeDxf2000(siteDoc).text);
  const rd2 = await E.packDrawing({ name: 'Plan.dwg', bytes: dwgBytes, rootPath: 'C:/jobs/plan2/Plan.dwg', folder, readDwg: rd, writeDwg: async (m, o) => (await import(pathToFileURL(path.join(APP, 'dwg/write.js')).href)).writeDwg(m, o) });
  const outDwg = (await A.unzip(rd2.bytes)).find((f) => f.name === 'Plan.dwg').data;
  const model2 = readDwg(outDwg);
  const xb = model2.blocks.find((b) => b.flags & 4);
  ok(xb && xb.xrefPath === '.\\XRefs\\Site2.dxf', 'DWG: the packed drawing links to .\\XRefs\\Site2.dxf, got ' + xb?.xrefPath);
  const m1 = readDwg(dwgBytes);
  const count = (m) => m.blocks.reduce((s, b) => s + (b.entities?.length || 0), 0);
  ok(count(model2) === count(m1) && model2.version === m1.version, 'DWG: same entities and version after the path change (' + count(m1) + ')');
  ok(rd2.rewritten.includes('Plan.dwg') && (await A.unzip(rd2.bytes)).some((f) => f.name === 'XRefs/Site2.dxf'), 'DWG: written again and the linked drawing is packed');
  // a DWG whose path already fits is copied as it is
  const fit = saveDwg((() => { const d = new DocClass(); d.change('x', () => { d.defineBlock({ name: 'Site2', entities: [], xref: { path: '.\\Site2.dxf', loaded: false } }); d.add({ type: 'insert', block: 'Site2', x: 0, y: 0, sx: 1, sy: 1, rot: 0 }); }); return d; })(), { version: '2000' }).bytes;
  put('C:/jobs/plan3/Site2.dxf', writeDxf2000(siteDoc).text);
  const rd3 = await E.packDrawing({ name: 'Fit.dwg', bytes: fit, rootPath: 'C:/jobs/plan3/Fit.dwg', folder, readDwg: rd });
  ok(!rd3.rewritten.length && Buffer.compare((await A.unzip(rd3.bytes)).find((f) => f.name === 'Fit.dwg').data, fit) === 0, 'DWG: a path that already fits leaves the file byte for byte');
}


// ====================================================================================================== ORS.19 step 1 preview picture
if (want('thumb')) {
  section('ORS.19 step 1: the preview picture in DWG and DXF');
  const Th = await load('thumbnail.js');
  const { saveDwg } = await load('dwg-save.js');
  const { readDwg } = await import(pathToFileURL(path.join(APP, 'dwg/read.js')).href);
  const { writeDxf2000 } = await load('dxf2000.js');
  const { readDxf } = await load('dxf.js');
  // a picture with something to see: a gradient, a bright diagonal
  const W = 200, H = 120, rgba = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; const d = Math.abs(x - y * W / H) < 3; rgba[i] = d ? 255 : x; rgba[i + 1] = d ? 255 : y * 2; rgba[i + 2] = d ? 0 : 90; rgba[i + 3] = 255; }
  const pv = Th.previewOf(rgba, W, H);
  ok(Th.fitSize(1920, 1080).w === 256 && Th.fitSize(1920, 1080).h === 144 && Th.fitSize(100, 50).w === 100, 'fitSize keeps the shape, long side at most 256');
  ok(pv.bmp.length === 40 + ((W * 3 + 3) & ~3) * H && new DataView(pv.bmp.buffer).getInt32(8, true) === H, 'DIB: header 40 + padded rows');
  ok(pv.png[0] === 137 && pv.png[1] === 80 && Buffer.from(pv.png.subarray(pv.png.length - 8, pv.png.length - 4)).toString() === 'IEND', 'PNG signature and end chunk');
  // the DIB decodes to what went in (bottom-up BGR)
  const bi = (x, y) => 40 + (H - 1 - y) * ((W * 3 + 3) & ~3) + x * 3;
  ok(pv.bmp[bi(10, 40)] === 90 && pv.bmp[bi(10, 40) + 1] === 80 && pv.bmp[bi(10, 40) + 2] === 10, 'DIB pixel (10,40) is B90 G80 R10');
  // the PNG is a valid image: zlib inflates to the rows; python's PIL is not needed, node's zlib reads it
  const zlib = await import('node:zlib');
  const idat = (() => { let p = 8; while (p < pv.png.length) { const n = new DataView(pv.png.buffer, pv.png.byteOffset).getUint32(p); const t = Buffer.from(pv.png.subarray(p + 4, p + 8)).toString(); if (t === 'IDAT') return pv.png.subarray(p + 8, p + 8 + n); p += 12 + n; } return null; })();
  const raw = zlib.inflateSync(Buffer.from(idat));
  ok(raw.length === (W * 3 + 1) * H && raw[0] === 0 && raw[1 + 10 * 3] === 10 && raw[1 + 10 * 3 + 2] === 90, 'PNG data inflates to the rows (filter 0, RGB)');

  const doc = new Doc();
  doc.change('t', () => { doc.add({ type: 'line', x1: 0, y1: 0, x2: 100, y2: 50 }); doc.add({ type: 'circle', cx: 20, cy: 20, r: 10 }); doc.add({ type: 'text', x: 5, y: 5, h: 3, rot: 0, s: 'hello', ha: 'left', va: 'baseline' }); });
  const plainDoc = new Doc(); plainDoc.change('t', () => { plainDoc.add({ type: 'line', x1: 0, y1: 0, x2: 100, y2: 50 }); plainDoc.add({ type: 'circle', cx: 20, cy: 20, r: 10 }); plainDoc.add({ type: 'text', x: 5, y: 5, h: 3, rot: 0, s: 'hello', ha: 'left', va: 'baseline' }); });
  const plain = saveDwg(doc, { version: '2000' }).bytes;
  ok(Th.readDwgPreview(plain) === null, 'a DWG saved without a picture has none to read');
  doc.previewImage = pv;
  for (const v of ['2000', '2004', '2010', '2013', '2018']) {
    const b = saveDwg(doc, { version: v }).bytes;
    const got = Th.readDwgPreview(b);
    const wantKind = Number(v) >= 2013 ? 'png' : 'bmp', wantBytes = wantKind === 'png' ? pv.png : pv.bmp;
    ok(got && got.kind === wantKind && Buffer.compare(Buffer.from(got.bytes), Buffer.from(wantBytes)) === 0, 'R' + v + ': the ' + wantKind + ' comes back byte for byte');
    // the entries' start fields are the file offsets of the data (as in AutoCAD's own files)
    const sent = [0x1F, 0x25, 0x6D, 0x07, 0xD4, 0x36, 0x28, 0x28];
    let at = -1; for (let i = 0; i < b.length - 8; i++) { let m = true; for (let k = 0; k < 8; k++) if (b[i + k] !== sent[k]) { m = false; break; } if (m) { at = i; break; } }
    const dv = new DataView(b.buffer, b.byteOffset);
    const imgStart = dv.getUint32(at + 16 + 5 + 9 + 1, true), imgSize = dv.getUint32(at + 16 + 5 + 9 + 5, true);
    ok(imgStart === at + 16 + 5 + 18 + 80 && imgSize === wantBytes.length && Buffer.compare(Buffer.from(b.subarray(imgStart, imgStart + imgSize)), Buffer.from(wantBytes)) === 0, 'R' + v + ': start field is the absolute offset of the picture');
    const header = dv.getUint32(at + 16 + 5 + 1, true);
    ok(header === at + 39 && dv.getUint32(at + 16 + 5 + 5, true) === 80, 'R' + v + ': the 80-byte header-data entry');
    const m = readDwg(b);
    const count = (mm) => mm.blocks.reduce((s, x) => s + (x.entities?.length || 0), 0);
    ok(count(m) === count(readDwg(saveDwg(plainDoc, { version: v }).bytes)), 'R' + v + ': the drawing reads back the same with the picture in');
    if (v === '2000') {
      ok(dv.getUint32(0x0D, true) === at, 'R2000: the header\'s preview address is the section');
      const img = Th.toImage(got);
      ok(img.type === 'image/bmp' && img.bytes[0] === 0x42 && new DataView(img.bytes.buffer).getUint32(10, true) === 54, 'a DIB gets a file header with the pixel data at 54');
    }
  }
  const b07 = saveDwg(doc, { version: '2007' }).bytes;
  ok(Th.readDwgPreview(b07) === null && readDwg(b07).blocks.length > 0, 'R2007: no picture (its pages are laid out another way), the file still reads');
  // another program's files
  const SD = '/var/www/CADCRAFT/testfiles/dwg-samples/';
  if (fs.existsSync(SD + 'example_2000.dwg')) {
    const a = Th.readDwgPreview(new Uint8Array(fs.readFileSync(SD + 'example_2000.dwg')));
    ok(a && a.kind === 'bmp' && a.bytes.length === 24248 && new DataView(a.bytes.buffer, a.bytes.byteOffset).getInt32(4, true) === 184, 'a sample R2000 file from another program: its 184 x 126 picture is read');
    const c = Th.readDwgPreview(new Uint8Array(fs.readFileSync(SD + 'example_2013.dwg')));
    ok(c && c.kind === 'png' && c.bytes[1] === 80, 'a sample R2013 file: its PNG is read');
    const d4 = Th.readDwgPreview(new Uint8Array(fs.readFileSync(SD + 'example_2004.dwg')));
    ok(d4 && d4.kind === 'bmp' && d4.bytes.length === 31304, 'a sample R2004 file: its picture is read');
    ok(Th.previewOfFile(new Uint8Array(fs.readFileSync(SD + 'example_2013.dwg')), 'x.dwg').type === 'image/png', 'previewOfFile gives a PNG to show');
  }

  // DXF: a THUMBNAILIMAGE section before EOF, in a DXF 2000 file
  const dx = writeDxf2000(doc, {});
  const withPic = Th.addThumbnailToDxf(dx.text, pv.bmp);
  ok(withPic.length > dx.text.length && /THUMBNAILIMAGE/.test(withPic), 'DXF: the section is added');
  const tail = withPic.split(/\r?\n/).slice(-6);
  ok(tail[tail.length - 2].trim() === '0' && tail[tail.length - 1].trim() === 'EOF' || tail.join('|').includes('EOF'), 'DXF: EOF is still last');
  ok(Buffer.compare(Buffer.from(Th.readDxfThumbnail(withPic)), Buffer.from(pv.bmp)) === 0, 'DXF: the DIB reads back byte for byte');
  ok(/\n 90\r?\n(\d+)\r?\n310\r?\n/.test(withPic) && withPic.match(/\n 90\r?\n(\d+)\r?\n310/)[1] === String(pv.bmp.length), 'DXF: group 90 is the size');
  const idx = withPic.indexOf('THUMBNAILIMAGE');
  ok(withPic.slice(0, idx).includes('OBJECTS') && withPic.lastIndexOf('SECTION', idx) > withPic.lastIndexOf('OBJECTS'), 'DXF: after the OBJECTS section');
  const again = Th.addThumbnailToDxf(withPic, pv.bmp);
  ok(again.length === withPic.length, 'DXF: adding twice leaves one section');
  const d2 = readDxf(withPic);
  ok(d2.entities.length === readDxf(dx.text).entities.length, 'DXF: CadCraft reads the file with the section in (same objects)');
  ok(Th.readDxfThumbnail(dx.text) === null, 'DXF: none without one');
  ok(Th.previewOfFile(new TextEncoder().encode(withPic), 'a.dxf').type === 'image/bmp', 'previewOfFile gives a BMP to show for a DXF');
}


// ====================================================================================================== ORS2.10 lock files of other programs
if (want('lock')) {
  section('ORS2.10 lock files other DWG programs use (.dwl, .dwl2)');
  const F = await load('foreign-lock.js');
  const NOW = Date.UTC(2026, 10, 26, 12, 0, 0);
  ok(F.dwlPathFor('C:/jobs/Plan.dwg') === 'C:/jobs/Plan.dwl' && F.dwl2PathFor('C:\\jobs\\PLAN.DWG') === 'C:\\jobs\\PLAN.dwl2', 'names: the .dwg ending is replaced');
  ok(F.foreignLockable('a.dwg') && !F.foreignLockable('a.dxf') && !F.foreignLockable('a.dwg.cclock'), 'only a DWG has these files');
  ok(F.drawingOfForeign('/x/Plan.dwl') === '/x/Plan.dwg' && F.drawingOfForeign('/x/Plan.dwl2') === '/x/Plan.dwg' && F.drawingOfForeign('/x/.dwl') === null, 'the file name back to the drawing');
  // writing and reading our own
  const t1 = F.encodeDwl({ user: 'ada', computer: 'DRAFT-07', when: NOW });
  const p1 = F.parseDwl(t1);
  ok(p1.user === 'ada' && p1.computer === 'DRAFT-07' && Number.isFinite(p1.when) && Math.abs(p1.when - NOW) < 14 * 3600e3, '.dwl: three lines, read back');
  ok(t1.trim().split(/\r?\n/).length === 3, '.dwl is three lines');
  const x1 = F.encodeDwl2({ user: 'ada', fullName: 'Ada Park', computer: 'DRAFT-07 & co', when: NOW, version: '0.12' });
  const p2 = F.parseDwl2(x1);
  ok(p2.user === 'ada' && p2.fullName === 'Ada Park' && p2.computer === 'DRAFT-07 & co' && p2.app === 'CadCraft' && p2.version === '0.12', '.dwl2: XML, read back (escaping kept)');
  ok(/^<\?xml/.test(x1) && x1.includes('<LockFile>'), '.dwl2 is a small XML file');
  // other programs' wording
  const other2 = '<?xml version="1.0"?>\n<LockFile><UserName>bo</UserName><ComputerName>OFFICE-2</ComputerName><Date>11/25/2026</Date><Time>3:15 PM</Time><Application>OtherCAD</Application></LockFile>';
  const q = F.parseDwl2(other2);
  ok(q.user === 'bo' && q.computer === 'OFFICE-2' && q.app === 'OtherCAD' && Number.isFinite(q.when) && new Date(q.when).getHours() === 15 && new Date(q.when).getMonth() === 10, '.dwl2 with other element names and a US date: ' + JSON.stringify(q));
  const q2 = F.parseDwl('cy\r\nPC-9\r\n26/11/2026 08:30:00\r\n');
  ok(q2.user === 'cy' && new Date(q2.when).getMonth() === 10 && new Date(q2.when).getDate() === 26, '.dwl with a day-first date: ' + q2.whenText);
  ok(F.parseDwl('') === null && F.parseDwl2('not xml') === null && F.parseDwl2('<a><b>1</b></a>') === null, 'junk is not a lock');
  ok(F.parseDwl(new TextEncoder().encode('dd\nHOST\n')).computer === 'HOST', 'bytes are read as text');

  // judging
  ok(F.judgeForeign({}).state === 'none', 'no files: none');
  ok(F.judgeForeign({ dwl: 'bo\nOFFICE-2\n' }).state === 'other' && F.judgeForeign({ dwl: 'bo\nOFFICE-2\n' }).files.join() === '.dwl', 'a .dwl alone: another program');
  ok(F.judgeForeign({ dwl: t1, dwl2: x1 }).state === 'ours', 'a pair CadCraft wrote: ours');
  const jo = F.judgeForeign({ dwl: 'bo\nOFFICE-2\n', dwl2: other2 });
  ok(jo.state === 'other' && jo.who === 'bo' && jo.computer === 'OFFICE-2' && jo.app === 'OtherCAD' && jo.files.join() === '.dwl,.dwl2', 'both from another program: who, where, which program');
  ok(F.judgeForeign({ dwl2: '<x/>' }).state === 'unreadable', 'a file nobody can read: unreadable');

  // the keeper over a stub host (Studio's file calls)
  const disk = new Map();
  const calls = [];
  const mk = (over = {}) => ({
    read: async (p) => { calls.push('read ' + p); return disk.has(p) ? disk.get(p) : null; },
    write: async (p, text) => { calls.push('write ' + p); disk.set(p, text); },
    remove: async (p) => { calls.push('remove ' + p); return disk.delete(p); },
    ...over,
  });
  const me = { who: 'ada', fullName: 'Ada Park', computer: 'DRAFT-07', app: 'CadCraft', version: '0.12' };
  let clock = NOW;
  const keep = new F.ForeignLocks({ io: mk(), me, now: () => clock });
  const PLAN = 'C:/jobs/Plan.dwg';
  let r = await keep.look(PLAN);
  ok(r.ok && r.state === 'none', 'look: none');
  r = await keep.take(PLAN);
  ok(r.ok && r.state === 'mine' && disk.has('C:/jobs/Plan.dwl') && disk.has('C:/jobs/Plan.dwl2') && keep.holds(PLAN), 'take: both files written beside the drawing');
  ok(F.parseDwl2(disk.get('C:/jobs/Plan.dwl2')).user === 'ada' && F.parseDwl(disk.get('C:/jobs/Plan.dwl')).computer === 'DRAFT-07', 'the files say who and where');
  ok((await keep.look(PLAN)).state === 'ours', 'look: ours');
  ok(await keep.release(PLAN) && !disk.size && !keep.holds(PLAN), 'release: both files removed');
  // another program has it
  disk.set('C:/jobs/Plan.dwl', 'bo\nOFFICE-2\n11/25/2026 3:15 PM\n'); disk.set('C:/jobs/Plan.dwl2', other2);
  r = await keep.look(PLAN);
  ok(r.state === 'other' && r.who === 'bo' && r.computer === 'OFFICE-2', 'look: another program has it, says who');
  r = await keep.take(PLAN);
  ok(!r.ok && r.state === 'other' && disk.get('C:/jobs/Plan.dwl2') === other2 && !keep.holds(PLAN), 'take: refused, their files untouched');
  r = await keep.take(PLAN, { force: true });
  ok(r.ok && r.state === 'kept' && disk.get('C:/jobs/Plan.dwl2') === other2 && !keep.holds(PLAN), 'take with force (open anyway): their files stay as they are and are not ours');
  ok(await keep.release(PLAN) === false && disk.size === 2, 'release: leaves another program\'s files alone');
  disk.clear();
  // a pair left by CadCraft itself is taken over; and a pair another program took meanwhile is not removed
  disk.set('C:/jobs/Plan.dwl', t1); disk.set('C:/jobs/Plan.dwl2', x1);
  r = await keep.take(PLAN);
  ok(r.ok && r.state === 'mine' && r.replaced === 'ours', 'a pair left behind by CadCraft is taken over');
  disk.set('C:/jobs/Plan.dwl', 'bo\nOFFICE-2\n'); disk.set('C:/jobs/Plan.dwl2', other2);
  ok(await keep.release(PLAN) === false && disk.size === 2, 'a pair another program wrote since is not removed');
  // closing: no reads, only removes; sweep: only what is not open
  await keep.take('C:/jobs/A.dwg'); await keep.take('C:/jobs/B.dwg');
  calls.length = 0;
  await keep.releaseAllNow();
  ok(calls.every((c) => c.startsWith('remove ')) && calls.length === 4 && !keep.held().length, 'releaseAllNow: four removes, no reads');
  await keep.take('C:/jobs/A.dwg'); await keep.take('C:/jobs/B.dwg');
  const gone = await keep.sweep(['C:/jobs/A.dwg']);
  ok(gone.join() === 'C:/jobs/B.dwg' && keep.holds('C:/jobs/A.dwg') && !disk.has('C:/jobs/B.dwl') && disk.has('C:/jobs/A.dwl2'), 'sweep: B given back, A kept');
  // a shell that refuses the names (not allowed yet): nothing breaks
  const refused = new F.ForeignLocks({ io: mk({ write: async () => { throw new Error('not_allowed: the app can reach only files you opened'); }, read: async () => { throw new Error('not_allowed'); } }), me });
  r = await refused.take(PLAN);
  ok(!r.ok && r.state === 'unreachable' && /not_allowed/.test(r.why), 'a shell that refuses the names: unreachable, no throw');
  ok((await refused.look(PLAN)).state === 'unreachable', 'look says unreachable too');

  // the page side, wired beside .cclock, through the real drawing-lock-ui with a stub Studio
  const U = await load('drawing-lock-ui.js');
  const DL = await load('drawing-lock.js');
  const store = new Map();
  const win = { localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) }, crypto: { randomUUID: () => 'u' + Math.random().toString(16).slice(2) }, addEventListener() {}, setInterval: () => 1, clearInterval() {} };
  const disk2 = new Map(), allowed = new Set(['C:/jobs/Plan.dwg']);
  const fileHost = { desktop: {
    readFile: async (p) => { if (!allowed.has(p) && !/\.(cclock|dwl2?)$/.test(p)) throw new Error('not_allowed'); if (!disk2.has(p)) throw new Error('not_found'); return new TextEncoder().encode(disk2.get(p)); },
    writeFile: async (p, b) => { disk2.set(p, new TextDecoder().decode(b)); },
    createFileExclusive: async (p, b) => { if (disk2.has(p)) return false; disk2.set(p, new TextDecoder().decode(b)); return true; },
    removeFile: async (p) => disk2.delete(p),
  }, account: () => ({ name: 'Ada Park' }) };
  const said = [], asked = [];
  let answer = 'readonly';
  const lock = U.installDrawingLock({ host: { tabs: { list: [] } }, fileHost, doc: new Doc(), t: (k, v) => k + (v ? ' ' + JSON.stringify(v) : ''), print: (m) => said.push(m), ask: async (o) => { asked.push(o); return answer; }, win, version: '0.12' });
  const hf = { name: 'Plan.dwg', path: 'C:/jobs/Plan.dwg' };
  ok(await lock.beforeOpen(hf) === 'open' && !asked.length, 'page: nothing beside the drawing, it opens');
  await lock.opened(hf, 'open');
  ok(disk2.has('C:/jobs/Plan.dwg.cclock') && disk2.has('C:/jobs/Plan.dwl') && disk2.has('C:/jobs/Plan.dwl2'), 'page: on open the .cclock and the .dwl / .dwl2 pair are written');
  await lock.locks.release(hf.path);
  disk2.delete('C:/jobs/Plan.dwg.cclock'); disk2.delete('C:/jobs/Plan.dwl'); disk2.delete('C:/jobs/Plan.dwl2');
  disk2.set('C:/jobs/Plan.dwl', 'bo\nOFFICE-2\n'); disk2.set('C:/jobs/Plan.dwl2', other2);
  answer = 'readonly';
  ok(await lock.beforeOpen(hf) === 'readonly' && asked.length === 1 && /flock\.ask\.other/.test(asked[0].text) && /bo/.test(asked[0].text) && /OFFICE-2/.test(asked[0].text), 'page: another program has it: asks who, offers read only');
  ok(asked[0].buttons.map((b) => b[0]).join() === 'cancel,anyway,readonly', 'page: cancel, open anyway, read only');
  answer = 'cancel'; ok(await lock.beforeOpen(hf) === 'cancel', 'page: cancel');
  answer = 'anyway'; ok(await lock.beforeOpen(hf) === 'open' && hf.__foreignForce === true, 'page: open anyway');
  await lock.opened(hf, 'open');
  ok(disk2.get('C:/jobs/Plan.dwl2') === other2 && disk2.has('C:/jobs/Plan.dwg.cclock'), 'page: open anyway leaves their pair and still takes our .cclock');
  ok(said.some((m) => /flock\.kept/.test(m)), 'page: says their lock files were left as they are');
  answer = 'cancel';
  ok(await lock.saveBlocked({ name: 'Plan.dwg', path: 'C:/jobs/Plan.dwg' }) !== null, 'page: saving over a drawing another program has open asks first and can stop');
  answer = 'save';
  ok(await lock.saveBlocked({ name: 'Plan.dwg', path: 'C:/jobs/Plan.dwg' }) === null, 'page: Save anyway goes on');
  // the setting turns it off
  win.localStorage.setItem('cadcraft.foreignLocks', 'off');
  disk2.clear(); disk2.set('C:/jobs/Plan.dwl', 'bo\nOFFICE-2\n');
  ok(await lock.beforeOpen({ name: 'Plan.dwg', path: 'C:/jobs/Plan.dwg' }) === 'open', 'page: with the setting off another program\'s lock is not looked for');
  const hf2 = { name: 'Plan.dwg', path: 'C:/jobs/Plan.dwg' };
  await lock.opened(hf2, 'open');
  ok(!disk2.has('C:/jobs/Plan.dwl2'), 'page: with the setting off nothing is written');
  // a browser: nothing
  const bare = U.installDrawingLock({ host: {}, fileHost: {}, doc: new Doc(), t: (k) => k, print() {}, ask: async () => 'x', win, version: null });
  ok(!bare.available && await bare.beforeOpen(hf) === 'open', 'browser: no locks, the drawing opens');
  void DL;
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
