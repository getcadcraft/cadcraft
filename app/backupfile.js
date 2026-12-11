/* SPDX-License-Identifier: Apache-2.0 */
/**
 * backupfile.js — backup (.bak) and autosave (.sv$) files, DOM-free (MW.260). Such a file is a drawing under another
 * name, so there is no reader here: the first bytes say which of our readers takes it.
 *
 *   isBackupName(name)      true for *.bak and *.sv$
 *   backupStem(name)        'plan.sv$' → 'plan', 'plan.dwg.bak' → 'plan' (the name the opened drawing gets)
 *   sniffDrawing(bytes)     'dwg' | 'dxf' | 'cbor' | null (by content, never by name)
 *   safeFileName(s)         a name Windows, macOS and Linux all take
 *   folderBackupName(path)  one folder for all, full path known: 'plan [Site A 1a2b3c4d].bak'
 *   numberedBackupName(stem, n)   'plan.bak', 'plan (2).bak', …
 */
import { isBinaryDxf } from './dxf-binary.js';
import { isCbor, isCborDxf } from './dxf-cbor.js';

export const isBackupName = (name) => /\.(bak|sv\$)$/i.test(String(name || ''));

export function backupStem(name) {
  const s = String(name || '').replace(/\.(bak|sv\$)$/i, '').replace(/\.(dwg|dxf|cbor)$/i, '');
  return s || 'Drawing1';
}

export function sniffDrawing(bytes) {
  if (!bytes || bytes.length < 6) return null;
  if (/^AC10\d\d$/.test(String.fromCharCode(...bytes.subarray(0, 6)))) return 'dwg';
  if (isBinaryDxf(bytes)) return 'dxf';
  if (isCborDxf(bytes) || isCbor(bytes)) return 'cbor';   // a backup this app wrote of a drawing saved as CBOR
  // a text DXF starts with group 0 SECTION, after any 999 comments
  let head = String.fromCharCode(...bytes.subarray(0, Math.min(bytes.length, 32768)));
  if (head.startsWith('\xef\xbb\xbf')) head = head.slice(3);
  const lines = head.split(/\r\n|\r|\n/, 400).map((l) => l.trim());
  let i = 0;
  while (i < lines.length && lines[i] === '') i++;
  while (lines[i] === '999') i += 2;
  return lines[i] === '0' && lines[i + 1] === 'SECTION' ? 'dxf' : null;
}

export function safeFileName(s, max = 120) {
  return String(s || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').slice(0, max).replace(/[. ]+$/g, '').trim() || 'Drawing';
}

const hex8 = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16).padStart(8, '0'); };   // FNV-1a, a name tag only

/** The last folder says which one it is to a person; the 8 characters after it keep two folders of the same name apart. */
export function folderBackupName(path) {
  const p = String(path || ''), parts = p.split(/[\\/]/).filter(Boolean), file = parts.pop() || 'Drawing';
  const windows = p.includes('\\') || /^[A-Za-z]:/.test(p);
  const dir = p.slice(0, p.length - file.length).replace(/[\\/]+$/, '');
  const last = parts.length ? safeFileName(parts[parts.length - 1].replace(/:$/, ''), 40) : 'top';
  return safeFileName(backupStem(file.replace(/\.[^.]+$/, '')), 100) + ' [' + last + ' ' + hex8(windows ? dir.toLowerCase().replace(/\\/g, '/') : dir) + '].bak';
}

export const numberedBackupName = (stem, n = 1) => safeFileName(stem, 140) + (n > 1 ? ' (' + n + ')' : '') + '.bak';
