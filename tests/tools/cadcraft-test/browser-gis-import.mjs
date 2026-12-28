/* SPDX-License-Identifier: Apache-2.0 */
// GISIMPORT in the lab CadCraft and SuperCad with an invented UTM dataset: a shapefile's parts, a GeoJSON and a GeoPackage, through the app's own file input.
// runs-as: root
// lane: browser
//   node tools/cadcraft-test/browser-gis-import.mjs        (root: needs a lab session)
import { launch, labCookie, BASE } from '../gpu-remote/browser.mjs';
let pass = 0, fail = 0;
const ok = (c, what, got = '') => { if (c) pass++; else fail++; console.log((c ? 'ok   ' : 'FAIL ') + what + (c ? '' : '  → ' + JSON.stringify(got))); };
const browser = await launch({ webgl: true });
try {
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 }, serviceWorkers: 'block' });
  await ctx.addCookies(labCookie());
  await ctx.addInitScript(() => { try { localStorage.setItem('cc-tours', 'off'); } catch (e) { /* none */ } });
  const page = await ctx.newPage(); page.setDefaultTimeout(60000);
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(BASE + '/lab/cadcraft', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.cadcraft);
  const made = await page.evaluate(async () => {
    const dir = '/assets/apps/cadcraft/dev/';
    const S = await import(dir + 'shapefile.js'), G = await import(dir + 'gpkg.js'), C = await import(dir + 'crs.js');
    if (!C.catalogLoaded()) await C.loadCatalog();
    const wkt = 'PROJCS["WGS_1984_UTM_Zone_13N",GEOGCS["GCS_WGS_1984",DATUM["D_WGS_1984",SPHEROID["WGS_1984",6378137.0,298.257223563]],PRIMEM["Greenwich",0.0],UNIT["Degree",0.0174532925199433]],PROJECTION["Transverse_Mercator"],PARAMETER["False_Easting",500000.0],PARAMETER["False_Northing",0.0],PARAMETER["Central_Meridian",-105.0],PARAMETER["Scale_Factor",0.9996],PARAMETER["Latitude_Of_Origin",0.0],UNIT["Meter",1.0]]';
    const line = { geom: 'ln', fields: [{ name: 'name', type: 'text' }], features: [{ g: { t: 'ln', c: [[[500000, 4400000], [500400, 4400250], [500900, 4400300]]] }, p: { name: 'Heron Road' } }] };
    const area = { geom: 'pg', fields: [{ name: 'cover', type: 'text' }], features: [{ g: { t: 'pg', c: [[[[500100, 4400400], [500500, 4400400], [500500, 4400700], [500100, 4400700], [500100, 4400400]]]] }, p: { cover: 'wood' } }] };
    const pts = { geom: 'pt', fields: [{ name: 'name', type: 'text' }], features: [{ g: { t: 'pt', c: [500250, 4400100] }, p: { name: 'School' } }] };
    const shp = S.writeShapefile(line);
    const files = ['shp', 'shx', 'dbf'].map((e) => ['roads.' + e, Array.from(shp[e])]).concat([['roads.prj', Array.from(new TextEncoder().encode(wkt))]]);
    const gpkg = await G.writeGpkg([{ ...area, table: 'landcover', label: 'landcover' }, { ...pts, table: 'places', label: 'places' }], { srs: { id: 32613, org: 'EPSG', code: 32613, name: 'UTM 13N', definition: wkt } });
    const gj = { type: 'FeatureCollection', crs: { type: 'name', properties: { name: 'urn:ogc:def:crs:EPSG::32613' } }, features: [{ type: 'Feature', properties: { name: 'Otter Brook' }, geometry: { type: 'LineString', coordinates: [[500000, 4400800], [500600, 4400650], [500900, 4400850]] } }] };
    return { shp: files, gpkg: [['county.gpkg', Array.from(gpkg)]], gj: [['streams.geojson', Array.from(new TextEncoder().encode(JSON.stringify(gj)))]] };
  });
  const give = (list) => page.setInputFiles('input[data-file]', list.map(([name, d]) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(d) })));
  for (const [key, want] of [['shp', { poly: 1 }], ['gpkg', { poly: 1, point: 1 }], ['gj', { poly: 1 }]]) {
    const before = await page.evaluate(() => [...window.cadcraft.doc.model.keys()]);
    await give(made[key]);
    await page.waitForSelector('dialog[data-gis-import][open]');
    const sum = await page.textContent('[data-gis-sum]');
    await page.click('[data-gis-go]');
    await page.waitForFunction((n) => window.cadcraft.doc.model.size > n, before.length);
    const got = await page.evaluate((ids) => { const o = {}; for (const [id, e] of window.cadcraft.doc.model) if (!ids.includes(id)) o[e.type] = (o[e.type] || 0) + 1; return { o, layers: [...window.cadcraft.doc.layers.keys()] }; }, before);
    ok(Object.entries(want).every(([k, v]) => got.o[k] === v), made[key].map((f) => f[0]).join(' + ') + ' comes in (' + sum.trim() + ')', got);
  }
  const layers = await page.evaluate(() => [...window.cadcraft.doc.layers.keys()]);
  ok(['roads', 'landcover', 'places', 'streams'].every((n) => layers.includes(n)), 'one layer per file or table', layers);
  ok(!errors.length, 'no page errors', errors);
  // SuperCad: the same files through "open any file" go to CadCraft's GISIMPORT, a shapefile's parts together
  const sc = await ctx.newPage(); sc.setDefaultTimeout(120000);
  const scErrors = []; sc.on('pageerror', (e) => scErrors.push(e.message));
  await sc.goto(BASE + '/lab/supercadcraft', { waitUntil: 'networkidle' });
  await sc.waitForFunction(() => !!window.superWindow);
  await sc.evaluate(() => window.superWindow.ready);
  for (const [key, label] of [['shp', 'the shapefile set'], ['gpkg', 'the GeoPackage'], ['gj', 'the GeoJSON']]) {
    await sc.evaluate((list) => { window.superWindow.openFiles(list.map(([n, d]) => new File([new Uint8Array(d)], n))); }, made[key]);
    const got = await sc.waitForSelector('dialog[data-gis-import][open]', { timeout: 90000 }).then(() => true, () => false);
    ok(got, 'SuperCad sends ' + label + ' to the 2D drawing', await sc.evaluate(() => [...document.querySelectorAll('dialog[open]')].map((d) => d.textContent.slice(0, 200))));
    if (!got) break;
    const before = await sc.evaluate(() => window.cadcraft.doc.model.size);
    await sc.click('[data-gis-go]');
    ok(await sc.waitForFunction((n) => window.cadcraft.doc.model.size > n, before).then(() => true, () => false), label + ' is in the drawing');
  }
  ok(!scErrors.length, 'no page errors in SuperCad', scErrors);
} finally { await browser.close(); }
console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
