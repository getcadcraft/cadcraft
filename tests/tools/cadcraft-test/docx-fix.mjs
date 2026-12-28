/* SPDX-License-Identifier: Apache-2.0 */
/** MW.1667: makes the test text document (.docx): a zip of our own with headings, styles, lists, a merged table cell, a picture, a
 *  footnote, a header, tracked changes and a page break. Used by test-docx-in.mjs and browser-docx-in.mjs. Node only. */
import zlib from 'node:zlib';

const crc = (b) => { let c, x = 0xffffffff; for (let i = 0; i < b.length; i++) { c = (x ^ b[i]) & 255; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; x = c ^ (x >>> 8); } return (x ^ 0xffffffff) >>> 0; };
export function zipOf(files) {
  const local = [], central = []; let at = 0;
  for (const [name, content] of Object.entries(files)) {
    const raw = Buffer.from(content), comp = zlib.deflateRawSync(raw), n = Buffer.from(name), c = crc(raw);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(8, 8); h.writeUInt32LE(c, 14); h.writeUInt32LE(comp.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(n.length, 26);
    local.push(h, n, comp);
    const e = Buffer.alloc(46); e.writeUInt32LE(0x02014b50, 0); e.writeUInt16LE(20, 6); e.writeUInt16LE(8, 10); e.writeUInt32LE(c, 16); e.writeUInt32LE(comp.length, 20); e.writeUInt32LE(raw.length, 24); e.writeUInt16LE(n.length, 28); e.writeUInt32LE(at, 42);
    central.push(e, n);
    at += 30 + n.length + comp.length;
  }
  const cd = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(central.length / 2, 8); end.writeUInt16LE(central.length / 2, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(at, 16);
  return new Uint8Array(Buffer.concat([...local, cd, end]));
}

export function png(w, h) {
  const rows = Buffer.concat(Array.from({ length: h }, (_, y) => Buffer.from([0, ...Array.from({ length: w }, (_, x) => ((x / 20 | 0) + (y / 20 | 0)) % 2 ? [200, 40, 40] : [40, 90, 200]).flat()])));
  const ch = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), ch('IHDR', ih), ch('IDAT', zlib.deflateSync(rows)), ch('IEND', Buffer.alloc(0))]);
}

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"';
const t = (s, rPr = '') => `<w:r>${rPr ? '<w:rPr>' + rPr + '</w:rPr>' : ''}<w:t xml:space="preserve">${s}</w:t></w:r>`;
const p = (inner, pPr = '') => `<w:p>${pPr ? '<w:pPr>' + pPr + '</w:pPr>' : ''}${inner}</w:p>`;
const style = (s) => `<w:pStyle w:val="${s}"/>`;
const num = (id, l = 0) => `<w:numPr><w:ilvl w:val="${l}"/><w:numId w:val="${id}"/></w:numPr>`;
const tc = (s, pr = '') => `<w:tc><w:tcPr>${pr}</w:tcPr>${p(s ? t(s) : '')}</w:tc>`;

export function sampleDocx({ body: extra = '' } = {}) {
  const body = [
    p(t('Site notes'), style('Heading1')),
    p(t('The slab is ') + t('reinforced concrete', '<w:b/>') + t(' ') + t('and', '<w:i/>') + t(' ') + t('the walls are rendered block', '<w:u w:val="single"/>') + t('. The floor area is 42 m') + t('2', '<w:vertAlign w:val="superscript"/>') + '<w:r><w:footnoteReference w:id="2"/></w:r>' + t('. This paragraph is long enough to wrap over more than one line when it is set to the width of the column in the drawing.'), '<w:jc w:val="both"/>'),
    p('<w:ins w:id="7">' + t('Inserted words stay. ') + '</w:ins><w:del w:id="8"><w:r><w:delText>Deleted words go.</w:delText></w:r></w:del>' + t('Kept line one') + '<w:r><w:br/></w:r>' + t('line two') + '<w:r><w:tab/></w:r>' + t('after a tab')),
    p(t('Order of work'), style('Heading2')),
    p(t('Set out the grid'), num(1)), p(t('Dig the footings'), num(1)), p(t('Check the levels'), num(1, 1)), p(t('Pour the slab'), num(1)),
    p(t('Keep the site tidy'), num(2)),
    p(t('A new list starts again'), num(3)),
    '<m:oMathPara><m:oMath><m:r><m:t>x</m:t></m:r></m:oMath></m:oMathPara>',
    '<w:tbl><w:tblPr/><w:tblGrid><w:gridCol w:w="2268"/><w:gridCol w:w="2268"/><w:gridCol w:w="2268"/></w:tblGrid>',
    '<w:tr><w:trPr><w:tblHeader/></w:trPr>' + tc('Schedule of finishes', '<w:gridSpan w:val="3"/><w:shd w:fill="D9E2F3"/>') + '</w:tr>',
    '<w:tr>' + tc('Room', '<w:vMerge w:val="restart"/>') + tc('Floor') + tc('Wall') + '</w:tr>',
    '<w:tr>' + tc('', '<w:vMerge/>') + tc('Tile') + tc('Paint in two coats with a long note that must wrap inside its column') + '</w:tr></w:tbl>',
    p(t('A picture follows.')),
    p('<w:r><w:drawing><wp:inline><wp:extent cx="2160000" cy="1440000"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:blipFill><a:blip r:embed="rId9"/></pic:blipFill></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>', '<w:jc w:val="center"/>'),
    p(t('After the picture.')),
    p(t('On the second page.'), '<w:pageBreakBefore/>'),
    extra,
  ].join('');
  const styles = `<?xml version="1.0"?><w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri"/><w:sz w:val="22"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:pPr><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:sz w:val="36"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Heading1"/><w:rPr><w:color w:val="1F4E79"/><w:sz w:val="28"/></w:rPr></w:style></w:styles>`;
  const lvl = (i, fmt, text, left, hang) => `<w:lvl w:ilvl="${i}"><w:start w:val="1"/><w:numFmt w:val="${fmt}"/><w:lvlText w:val="${text}"/><w:pPr><w:ind w:left="${left}" w:hanging="${hang}"/></w:pPr></w:lvl>`;
  const numbering = `<?xml version="1.0"?><w:numbering ${W}><w:abstractNum w:abstractNumId="0">${lvl(0, 'decimal', '%1.', 720, 360)}${lvl(1, 'lowerLetter', '%2)', 1440, 360)}</w:abstractNum><w:abstractNum w:abstractNumId="1">${lvl(0, 'bullet', '\uf0b7', 720, 360)}</w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num><w:num w:numId="3"><w:abstractNumId w:val="0"/><w:lvlOverride w:ilvl="0"><w:startOverride w:val="1"/></w:lvlOverride></w:num></w:numbering>`;
  const rel = (id, type, target) => `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${target}"/>`;
  return zipOf({
    '[Content_Types].xml': '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    '_rels/.rels': '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + rel('rId1', 'officeDocument', 'word/document.xml') + '</Relationships>',
    'word/document.xml': `<?xml version="1.0" encoding="UTF-8"?><w:document ${W}><w:body>${body}<w:sectPr><w:headerReference w:type="default" r:id="rId10"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:left="1134" w:right="1134" w:top="1134" w:bottom="1134"/></w:sectPr></w:body></w:document>`,
    'word/styles.xml': styles, 'word/numbering.xml': numbering,
    'word/header1.xml': `<?xml version="1.0"?><w:hdr ${W}>${p(t('Project header line'))}</w:hdr>`,
    'word/footnotes.xml': `<?xml version="1.0"?><w:footnotes ${W}><w:footnote w:type="separator" w:id="0">${p('')}</w:footnote><w:footnote w:id="2">${p(t('Measured inside the walls.'))}</w:footnote></w:footnotes>`,
    'word/media/image1.png': png(120, 80),
    'word/_rels/document.xml.rels': '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + rel('rId9', 'image', 'media/image1.png') + rel('rId10', 'header', 'header1.xml') + '</Relationships>',
  });
}
