#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-cadcraft-sheetviews.mjs — sheet views of a sheet set (MW.338): the four view fields, Place label / callout, Refresh, the set
 * file's new keys, and the set-wide page setup for plotting. Light: no DWG files, no browser.
 * Usage: node bin/test-cadcraft-sheetviews.mjs [--build dev|x.y] [--verbose]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const APP = path.join(ROOT, 'public_html/assets/apps/cadcraft', opt('--build', 'dev'));
const VERBOSE = args.includes('--verbose');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Doc } = await load('doc.js');
const SS = await load('sheetset.js');
const SV = await load('sheetviews.js');
const SC = await load('sheetviews-cad.js');
const F = await load('fields.js');
const FC = await load('fields-cad.js');
const PS = await load('sheetset-ps.js');
const PSU = await load('pagesetup.js');
const Pl = await load('plot.js');

let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok  ' + name); } else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };
const section = (s) => console.log('\n' + s);

/** A drawing with one sheet "A-101 Plan" holding one viewport at 1:50, and a second sheet "A-102 Other". */
function drawing() {
  const d = new Doc();
  d.stableKeys = true;
  d.layouts.push({ name: 'A-101 Plan', paper: { w: 420, h: 297, unit: 'mm', x0: 0, y0: 0 }, entities: new Map() });
  d.layouts.push({ name: 'A-102 Other', paper: { w: 420, h: 297, unit: 'mm', x0: 0, y0: 0 }, entities: new Map() });
  d.change('vp', () => d.add({ type: 'viewport', layer: '0', color: null, x: 200, y: 150, w: 200, h: 120, cx: 50, cy: 0, s: 0.02 }, d.layouts[0].entities));
  return d;
}
function baseSet() {
  let set = SS.newSheetSet('Test');
  set = SS.addSheet(set, { file: 'plans/a.dwg', layout: 'A-101 Plan', number: 'A-101', title: 'Plan' }).set;
  set = SS.addSheet(set, { file: 'plans/a.dwg', layout: 'A-102 Other', number: 'A-102', title: 'Other' }).set;
  return set;
}
const attr = (e, tag) => e.attrs[tag];

section('Sheet views: the set and its file');
let set = baseSet();
const doc = drawing();
const vps = SC.viewportsOn(doc, 'A-101 Plan');
ok(vps.length === 1 && vps[0].key && vps[0].scale === '1:50', 'the viewport gets a key and its scale reads 1:50', JSON.stringify(vps.map((v) => [v.key, v.scale])));
const sheetA = SS.allSheets(set)[0].sheet;
let r = SV.addView(set, { sheet: sheetA.id, vp: vps[0].key, number: '3', title: 'Stair detail', scale: vps[0].scale });
set = r.set;
const vid = r.view.id;
ok(SV.viewInfo(set, vid).number === '3' && SV.viewInfo(set, vid).sheet === 'A-101' && SV.viewInfo(set, vid).title === 'Stair detail', 'viewInfo: number, title and the number of its sheet');
ok(SV.viewInfo(set, 'nope') === null, 'a view that is not there reads null');
set = SV.setViewBlocks(set, { label: { name: SV.STARTER_LABEL, file: '' }, callouts: SV.STARTER_CALLOUTS.map((name) => ({ name, file: '' })), auto: true });
set = SV.setPageSetup(set, { file: 'templates/t.dwg', name: 'A3 sheet' });
const text = SS.writeSheetSet(set);
const back = SS.readSheetSet(text).set;
ok(JSON.stringify(back.views) === JSON.stringify(set.views) && back.viewBlocks.label.name === SV.STARTER_LABEL && back.viewBlocks.callouts.length === 2 && back.viewBlocks.auto === true && back.pageSetup.name === 'A3 sheet', 'the set file round trips views, blocks and page setup');
ok(SS.writeSheetSet(back) === text, 'writing it again gives the same text');
const o = JSON.parse(text);
ok('viewsV1' in o && 'viewBlocksV1' in o && 'pageSetupV1' in o && !('views' in o), 'versioned keys in the file');
// an older file (none of the keys) still loads, and a file with junk keeps only what is clean
const old = SS.readSheetSet(JSON.stringify({ format: 'cadcraft-sheetset', version: 1, name: 'Old', sheets: [{ id: 's1', file: 'a.dwg', layout: 'L', number: '1' }] })).set;
ok(old.views === undefined && old.viewBlocks === undefined && old.pageSetup === undefined && old.sheets.length === 1, 'an older file loads without them');
const junk = SS.readSheetSet(JSON.stringify({ format: 'cadcraft-sheetset', version: 1, name: 'J', sheets: [{ id: 's1', file: 'a.dwg', layout: 'L' }], viewsV1: [{ id: 'v1', sheet: 's1', vp: 'k1', number: '1' }, { id: 'v2', sheet: 'gone', vp: 'k2' }, { id: '<x>', sheet: 's1', vp: 'k' }, 7], viewBlocksV1: { label: { name: 'a<b' } }, pageSetupV1: { name: '' } })).set;
ok(junk.views.length === 1 && junk.views[0].id === 'v1' && !junk.viewBlocks && !junk.pageSetup, 'untrusted keys: a view of no sheet, a bad id, a bad block name and an empty setup are dropped');

section('The four field kinds');
const ctxOf = (s) => ({ views: (id) => SV.viewInfo(s, id) });
const ev = (kind, s) => F.evaluate(F.code(kind, vid), ctxOf(s)).text;
ok(ev('viewnumber', set) === '3' && ev('viewtitle', set) === 'Stair detail' && ev('viewscale', set) === '1:50' && ev('viewsheet', set) === 'A-101', 'view number, title, scale and sheet number');
ok(F.code('viewnumber', 'v1') === '%<viewnumber:v1>%' && F.fieldsIn('%<viewsheet:v1>%')[0].kind === 'viewsheet', 'the code is %<viewnumber:id>% and parses back');
let s2 = SS.updateSheet(set, sheetA.id, { number: 'A-201' });
ok(ev('viewsheet', s2) === 'A-201', 'renumbering the sheet changes the sheet number of the view');
s2 = SV.updateView(set, vid, { number: '7' });
ok(ev('viewnumber', s2) === '7', 'renumbering the view changes the view number');
{
  const withSub = SS.addSubset(set, 'Details');
  s2 = SS.moveSheet(withSub.set, sheetA.id, { subset: withSub.id });
  ok(ev('viewsheet', s2) === 'A-101' && ev('viewnumber', s2) === '3', 'moving the sheet to a subset: the view follows it (it is bound to the sheet id)');
}
const gone = SV.removeView(set, vid);
const rr = F.evaluate(F.code('viewnumber', vid), ctxOf(gone));
ok(rr.text === '####' && rr.errors[0].why === 'noview' && !rr.keep, 'a missing view gives ####');
const nos = F.evaluate(F.code('viewnumber', vid), {});
ok(nos.keep === true, 'no sheet set open: keep = true (the last text stays)');
ok(F.evaluate('Detail %<viewnumber:' + vid + '>% on %<viewsheet:' + vid + '>%', ctxOf(set)).text === 'Detail 3 on A-101', 'fields work inside a text');

section('Place label, Place callout, Refresh');
const label = SC.placeLabel(doc, set, vid, { layoutName: 'A-101 Plan' });
ok(label && label.block === SV.STARTER_LABEL && attr(label, 'VIEWNUMBER') === '3' && attr(label, 'VIEWTITLE') === 'Stair detail' && attr(label, 'VIEWSCALE') === '1:50', 'the label under the viewport reads 3, Stair detail, 1:50', JSON.stringify(label?.attrs));
ok(label.y < 150 - 60, 'the label is under the viewport');
doc.setSpace(doc.layouts[1]);
const call = SC.placeCallout(doc, set, vid, 'CC_CALLOUT', { x: 100, y: 100 });
ok(call && attr(call, 'VIEWNUMBER') === '3' && attr(call, 'SHEETNUMBER') === 'A-101', 'the callout reads 3 over A-101', JSON.stringify(call?.attrs));
const set2 = SS.updateSheet(set, sheetA.id, { number: 'A-201' });
const ref = SC.refreshViewBlocks(doc, set2);
const call2 = doc.layouts[1].entities.get(call.id);
ok(ref.callouts === 1 && ref.labels === 0 && attr(call2, 'SHEETNUMBER') === 'A-201' && attr(call2, 'VIEWNUMBER') === '3', 'after the sheet is renumbered, Refresh: the callout reads 3 over A-201, one callout changed', JSON.stringify(ref));
const ref2 = SC.refreshViewBlocks(doc, set2);
ok(ref2.changed === 0, 'a second Refresh changes nothing');
const set3 = SV.updateView(set2, vid, { number: '4', title: 'Stair' });
const ref3 = SC.refreshViewBlocks(doc, set3);
ok(ref3.labels === 1 && ref3.callouts === 1 && attr(doc.layouts[0].entities.get(label.id), 'VIEWNUMBER') === '4' && attr(doc.layouts[0].entities.get(label.id), 'VIEWTITLE') === 'Stair', 'renumbering the view updates the label and the callout');
const none = SC.refreshViewBlocks(doc, set3.views ? { ...set3, views: [] } : set3);
ok(none.callouts === 1 && none.broken.length === 2 && attr(doc.layouts[1].entities.get(call.id), 'VIEWNUMBER') === '####', 'the view gone: the callout shows #### and is listed as broken', JSON.stringify(none));
// no set open: the text stays
const keep = FC.updateFields(doc, {});
ok(attr(doc.layouts[1].entities.get(call.id), 'VIEWNUMBER') === '####' && keep.changed === 0, 'Update fields with no set open keeps the last text');
// the viewport deleted from the drawing: syncViews says the view is gone; a scale change is read
const d3 = drawing();
const k = SC.viewportsOn(d3, 'A-101 Plan')[0].key;
const sy = SC.syncViews(d3, SV.addView(baseSet(), { sheet: SS.allSheets(baseSet())[0].sheet.id, vp: k, scale: '1:100' }).set, [{ id: SS.allSheets(baseSet())[0].sheet.id, layout: 'A-101 Plan' }]);
ok(sy.scales === 1 && sy.gone.length === 0 && SV.viewsOf(sy.set)[0].scale === '1:50', 'the scale is read from the viewport');
d3.change('del', () => d3.remove ? d3.remove(SC.viewportsOn(d3, 'A-101 Plan')[0].e.id, d3.layouts[0].entities) : d3.layouts[0].entities.clear());
const sy2 = SC.syncViews(d3, sy.set, [{ id: SS.allSheets(baseSet())[0].sheet.id, layout: 'A-101 Plan' }]);
ok(sy2.gone.length === 1, 'a view whose viewport is gone is found');

section('One page setup for the whole set');
const tpl = new Doc();
tpl.change('ps', () => tpl.setMeta({ pageSetups: PSU.cleanPageSetups({ setups: [{ name: 'A3 sheet', paper: 'iso-a3', orient: 'landscape', area: 'layout', center: true }, { name: 'A4', paper: 'iso-a4', orient: 'portrait', area: 'layout' }], model: '' }) }));
ok(PS.setupsIn(tpl).join() === 'A3 sheet,A4', 'the named page setups of the template drawing are listed');
const pick = PS.pickSetup(tpl, 'A3 sheet');
const big = { name: 'Big', paper: { w: 841, h: 594, unit: 'mm', x0: 0, y0: 0 }, entities: new Map() };
const own = Pl.layoutSheet(doc, big);
const fr = PS.overrideFrame(pick.ps, pick.setup, big);
const over = Pl.layoutSheet(doc, big, fr);
ok(Math.round(own.w) === 841 && Math.round(over.w) === 420 && Math.round(over.h) === 297, 'a sheet of A1 plots on A3 with the set page setup', own.w + 'x' + own.h + ' → ' + over.w + 'x' + over.h);
const before = JSON.stringify(big);
Pl.layoutSheet(doc, big, PS.overrideFrame(pick.ps, pick.setup, big));
ok(JSON.stringify(big) === before && big.pageSetup === undefined, 'the sheet itself is not changed by the override');
const p4 = PS.pickSetup(tpl, 'A4');
ok(Math.round(Pl.layoutSheet(doc, big, PS.overrideFrame(p4.ps, p4.setup, big)).w) === 210, 'a portrait A4 setup gives a portrait page');
ok(PS.pickSetup(tpl, 'nope') === null, 'a setup that is not there is null');

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
