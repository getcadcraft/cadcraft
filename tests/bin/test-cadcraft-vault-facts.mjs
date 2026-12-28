#!/usr/bin/env node
// 0.16 MW.1310: the CadCraft reader of the file list (created date, layout names) on drawings the app's own writers make. Run: node bin/test-cadcraft-vault-facts.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const DEV = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public_html/assets/apps/cadcraft/dev') + '/';
const { vaultFacts, dxfFacts, julianToMs, FACTS_CAP } = await import(DEV + 'vault-facts.js');
const { textToBinaryDxf } = await import(DEV + 'dxf-binary.js');
let ok = 0, bad = 0;
const eq = (a, b, m) => { if (JSON.stringify(a) === JSON.stringify(b)) ok++; else { bad++; console.error('FAIL ' + m + ': ' + JSON.stringify(a) + ' != ' + JSON.stringify(b)); } };
const enc = (s) => new TextEncoder().encode(s);

eq(julianToMs(2440588), 0, 'Julian 2440588.0 = 1970-01-01');
eq(julianToMs('2461042.5'), Date.UTC(2026, 0, 1, 12), 'a noon in 2026');
eq(julianToMs('2461042.5', true), new Date(2026, 0, 1, 12).getTime(), 'the writer’s clock kept');
eq([julianToMs(0), julianToMs(''), julianToMs('x'), julianToMs(1e9)], ['', '', '', ''], 'no date: empty, never 1970');

const p = (...a) => a.join('\n') + '\n';
const header = (date) => p('0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1027', ...(date ? ['9', date[0], '40', date[1]] : []), '0', 'ENDSEC');
const layout = (name, tab) => p('0', 'LAYOUT', '5', 'A' + tab, '100', 'AcDbPlotSettings', '1', 'setup', '100', 'AcDbLayout', '1', name, '70', '1', '71', String(tab));
const objects = (...l) => p('0', 'SECTION', '2', 'OBJECTS') + l.join('') + p('0', 'ENDSEC', '0', 'EOF');
const two = header(['$TDCREATE', '2461042.5']) + objects(layout('Details', 2), layout('Model', 0), layout('A3 plan', 1));
const r = vaultFacts('a.dxf', enc(two));
eq([r.sheets, r.sheetNames], [2, ['A3 plan', 'Details']], 'layouts without Model, in tab order (not file order)');
eq(r.created, new Date(2026, 0, 1, 12).getTime(), '$TDCREATE');
eq(vaultFacts('a.dxf', enc(header(['$TDUCREATE', '2461042.5']) + objects())).created, Date.UTC(2026, 0, 1, 12), '$TDUCREATE is universal time');
eq(vaultFacts('a.dxf', enc(header() + objects(layout('Model', 0)))), { sheets: 0, sheetNames: [], created: '', description: '' }, 'model space only: 0 sheets, no date');
eq(vaultFacts('a.dxf', enc(header() + objects(layout('Pl\\U+00E1n', 1)))).sheetNames, ['Plán'], 'escaped letters in a name');
eq(vaultFacts('a.dxf', textToBinaryDxf(two)).sheetNames, ['A3 plan', 'Details'], 'binary DXF');
eq(vaultFacts('a.dxf', enc(two.slice(0, two.length / 2))), null, 'cut off → null');
eq(vaultFacts('a.dxf', enc('not a drawing at all')), null, 'not a DXF → null');
eq(vaultFacts('a.dxf', new Uint8Array(FACTS_CAP + 1)), null, 'over the cap → null');
eq(vaultFacts('a.dwg', enc('AC1032 rubbish')), null, 'damaged DWG → null');
eq(dxfFacts(p('0', 'SECTION', '2', 'ENTITIES', '0', 'LINE', '67', '1', '0', 'ENDSEC', '0', 'EOF')).sheetNames, ['Layout1'], 'R12: something in paper space');

// drawings written by the app's own save code
const { Doc } = await import(DEV + 'doc.js');
const { writeDxf } = await import(DEV + 'dxf.js');
const { saveDwg } = await import(DEV + 'dwg-save.js');
const doc = new Doc();
for (const name of ['A3 plan', 'Details; "2"']) doc.layouts.push({ name, paper: { w: 420, h: 297, unit: 'mm', x0: 0, y0: 0 }, entities: new Map() });
const base = vaultFacts('own.dxf', enc(writeDxf(doc).text));
console.log('own DXF:', JSON.stringify(base), 'layouts in doc:', JSON.stringify((doc.layouts || []).map((l) => l.name)));
eq(base.sheetNames, (doc.layouts || []).map((l) => l.name), 'CadCraft’s own DXF: its layouts');
const { writeDxf2000 } = await import(DEV + 'dxf2000.js');
const w2 = writeDxf2000(doc);
const r2 = vaultFacts('own2000.dxf', w2.bytes || enc(w2.text ?? String(w2)));
console.log('own DXF 2000:', JSON.stringify(r2));
eq(r2?.sheetNames, ['A3 plan', 'Details; "2"'], 'CadCraft’s own 2000+ DXF: LAYOUT objects');
const s = saveDwg(doc);
const bytes = s.bytes || s;
const dwg = vaultFacts('own.dwg', bytes);
console.log('own DWG:', JSON.stringify(dwg));
eq([dwg?.sheets, dwg?.sheetNames], ['', []], 'DWG: read, layout names not');
// MW.1490: the drawing details' comments (or subject) as CadCraft's own save writes them
const det = new Doc();
det.meta.docinfo = { format: 'cadcraft-docinfo', v: 1, title: '', subject: 'The subject', comments: 'Line one, with a "quote"\nLine two é \\ ;', created: 1, modified: 0, revision: 0 };
for (const [n, w] of [['R2000', writeDxf2000(det)], ['R12', writeDxf(det)]]) eq(vaultFacts('d.dxf', w.bytes || enc(w.text)).description, det.meta.docinfo.comments, n + ' DXF: the comments, two lines');
det.meta.docinfo.comments = '';
eq(vaultFacts('d.dxf', enc(writeDxf(det).text)).description, 'The subject', 'no comments: the subject');
console.log('cadcraft vault facts: ' + ok + ' passed, ' + bad + ' failed');
process.exit(bad ? 1 : 0);
