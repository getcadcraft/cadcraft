/* SPDX-License-Identifier: Apache-2.0 */
/**
 * A drawing can contain records that have no editable representation. For a
 * plain AC1032 open, keep the source with the open tab, outside clipboard,
 * undo and recovery data. A lock-only save never needs to redraw those records.
 */
import { t } from './i18n.js';
import { readContainer } from './dwg/container-read.js';
import { repackSections } from './dwg/container-write.js';
import { readObjectMap } from './dwg/read.js';
import { decodeObject } from './dwg/objects-read.js';
import { BitReader, codepageDecoder, mod, readMCu, readMS } from './dwg/bits-read.js';
import { crc8 } from './dwg/crc.js';

const sources = new WeakMap();
const objectsKey = 'AcDb:AcDbObjects';
const metadata = new Set(['AcDb:Preview', 'AcDb:SummaryInfo', 'AcDb:AppInfo', 'AcDb:AppInfoHistory']);
const streams = new Set([objectsKey, 'AcDb:Handles', 'AcDb:Classes', 'AcDb:Header', 'AcDb:AuxHeader',
  'AcDb:ObjFreeSpace', 'AcDb:Template', 'AcDb:RevHistory', 'AcDb:AcDsPrototype_1b']);
const withoutLocks = (state) => JSON.stringify({ current: state.current, list: state.list.map((l) => ({ ...l, locked: false })) });

// Some settings can change without an undo step, and so without a new version: lineweight display, the current color, linetype,
// lineweight, text height and styles, the UCS. Any of them sends the save to the ordinary writer, or it would be left out of the file.
// Exclude transient tab/file bookkeeping that the drawing writer does not use (the current layer is judged with the layer table).
function settings(doc) {
  const { name, source, hostFile, backupId, saveFormat, askName, lockPath, lockReadOnly, pictureFile, cloud, savedFile, outside, dwgVersion, dxfVersion, ...meta } = doc.meta;
  const { layer, ...current } = doc.current;
  return JSON.stringify([meta, doc.views, current, doc.ucs, doc.ucsNamed, [...doc.textStyles], [...doc.dimStyles], [...doc.linetypes]]);
}

export function rememberDwg(doc, bytes) {
  sources.delete(doc.model);
  // Bound the extra memory for tabs opened in the browser. Backups, templates
  // and recovered drawings use their normal save path.
  if (bytes.length < 256 || bytes.length > 16 * 1024 * 1024 || new TextDecoder().decode(bytes.subarray(0, 6)) !== 'AC1032' ||
      new DataView(bytes.buffer, bytes.byteOffset).getUint32(0x18, true) !== 0 || doc.dirty || doc.undoStack.length) return;
  const state = doc.layerState();
  sources.set(doc.model, {
    bytes: new Uint8Array(bytes), meta: doc.meta, version: doc.version, shape: withoutLocks(state),
    settings: settings(doc), locks: new Map(state.list.map((l) => [l.name, !!l.locked])),
  });
}

export function saveSourceDwg(doc) {
  const base = sources.get(doc.model);
  if (!base || base.meta !== doc.meta || doc.pending || doc.liveHook || settings(doc) !== base.settings) return null;
  // A load, touch(), lost history or a non-layer operation means that copying
  // the old stream could discard work. Use the regular writer in those cases.
  if (doc.version < base.version || doc.version - base.version > doc.changeLog.size) return null;
  // A missing entry or an object delta rules out a lock-only history.
  // Layer operations have a null entry and are checked against the undo log.
  for (let v = base.version + 1; v <= doc.version; v++) if (doc.changeLog.get(v) !== null) return null;
  if (doc.version > base.version && !doc.undoStack.length && !doc.redoStack.length) return null;
  if (!doc.undoStack.every((step) => step.ops.every((op) => op.layerState && withoutLocks(op.before) === withoutLocks(op.after)))) return null;
  if (withoutLocks(doc.layerState()) !== base.shape) return null;
  const changes = new Map();
  for (const [name, was] of base.locks) {
    const now = !!doc.layers.get(name).locked;
    if (now !== was) changes.set(name, now);
  }
  if (!changes.size) return base.bytes.slice();
  const c = readContainer(base.bytes);
  if (!eligible(c)) return null;
  const ctx = { ver: c.ver, maint: c.maintenance, decode: codepageDecoder(c.codepageNum).decode, classes: new Map(), notes: [] };
  const map = readObjectMap(c.sections['AcDb:Handles'], ctx);
  if (ctx.mapTrouble || !map.size) return null;
  const objects = c.sections[objectsKey];
  for (const [handle, offset] of map) {
    const size = readMS(objects, offset);
    readMCu(objects, mod.pos);
    const start = mod.pos, end = start + size;
    check(offset >= 0 && start > offset && end + 2 <= objects.length);
    const r = new BitReader(objects, { version: c.ver, startBit: start * 8, endBit: end * 8 });
    if (r.OT() !== 51) continue;   // LAYER
    const rec = decodeObject(objects, offset, ctx);
    check(rec.handle === handle && rec.name && !rec._error && !rec._crcBad);
    if (!changes.has(rec.name)) continue;
    const locked = changes.get(rec.name);
    check(rec.locked !== locked && Number.isInteger(rec._flagsAt));
    r.pos = rec._flagsAt;
    // BS: a raw short or byte has an inline low byte. The two compact
    // constants would require moving the record and updating the handle map.
    check(r.BB() <= 1);
    const bit = r.pos + 4;   // bit 3 of the low byte, MSB first
    objects[bit >>> 3] ^= 0x80 >>> (bit & 7);
    const crc = crc8(0xC0C1, objects, offset, end);
    objects[end] = crc & 255;
    objects[end + 1] = crc >>> 8;
    const after = decodeObject(objects, offset, ctx);
    check(!after._error && !after._crcBad && after.handle === handle && after.name === rec.name &&
      after.locked === locked && after._values === (rec._values ^ 8));
    changes.delete(rec.name);
  }
  check(!changes.size);
  const output = repackSections(c, base.bytes);
  check(output);
  const saved = readContainer(output);
  check(eligible(saved) && c.layout.length === saved.layout.length);
  for (const [name, data] of Object.entries(c.sections)) {
    const copy = saved.sections[name];
    check(copy && copy.length === data.length && data.every((byte, i) => copy[i] === byte));
  }
  return output;
}

function eligible(c) {
  return c.version === 'AC1032' && !c.recovered && !c.notes.length && c.sections[objectsKey] && c.sections['AcDb:Handles'] &&
    c.layout?.length === Object.keys(c.sections).length && c.layout.every(({ name, compressed, address, encrypted, maxSize }) =>
      !encrypted && Number.isSafeInteger(address) && maxSize > 0 && maxSize <= 1048576 &&
      ((compressed === 1 && metadata.has(name)) || (compressed === 2 && streams.has(name))));
}

function check(ok) {
  if (!ok) throw new Error(t('app.save.dwg_lock'));
}
