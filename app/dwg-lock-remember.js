/* SPDX-License-Identifier: Apache-2.0 */
/**
 * What Open keeps so that a lock-only save can copy the source (dwg-lock-save.js). On its own so that opening a drawing
 * does not read the DWG writers (PERF.51).
 */
export const sources = new WeakMap();
export const withoutLocks = (state) => JSON.stringify({ current: state.current, list: state.list.map((l) => ({ ...l, locked: false })) });

// Some settings can change without an undo step, and so without a new version: lineweight display, the current color, linetype,
// lineweight, text height and styles, the UCS. Any of them sends the save to the ordinary writer, or it would be left out of the file.
// Exclude transient tab/file bookkeeping that the drawing writer does not use (the current layer is judged with the layer table).
export function settings(doc) {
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
