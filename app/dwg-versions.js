/* SPDX-License-Identifier: Apache-2.0 */
/**
 * dwg-versions.js — the DWG versions CadCraft saves, for the code that needs to name one before the writer is read
 * (writers.js). The same list as dwg-save.js's DWG_VERSIONS; bin/test-cadcraft-writers.mjs holds the two equal.
 */

/** The versions Save as offers (newest first). */
export const DWG_VERSIONS = Object.freeze([
  { key: '2018', code: 'AC1032' },
  { key: '2013', code: 'AC1027' },
  { key: '2010', code: 'AC1024' },
  { key: '2007', code: 'AC1021' },
  { key: '2004', code: 'AC1018' },
  { key: '2000', code: 'AC1015' },
]);
/** A version key ('2018'), a code ('AC1032') or a release name ('R2018') → the key, else null. */
export function dwgVersionKey(v) {
  const s = String(v ?? '').toUpperCase().replace(/^R/, '');
  const hit = DWG_VERSIONS.find((x) => x.key === s || x.code === s);
  return hit ? hit.key : null;
}
