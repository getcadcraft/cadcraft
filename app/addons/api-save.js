/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — the thrown messages here are errors for add-on developers, never shown to people. */
/**
 * addons/api-save.js: api.files.save and api.files.saveMany for CadCraft add-ons (add-on API 1.8, 0.15 VX.8; docs/ADDONS-SPEC.md § 5.4).
 * Files under the name the add-on chose, through the app's own save / download path (the page's downloadBlob: the desktop shell's Save as
 * dialog for the types it knows, a browser download otherwise). Nothing here writes a file of its own.
 *
 *   await api.files.save(name, data, mime?) → true | false       data: text, Uint8Array, ArrayBuffer or Blob
 *   await api.files.saveMany([{ name, data, mime? }, …], { zipName? }) → true | false
 *
 * `true` = the file was handed to the save path and written (the browser cannot know more than that the download started); `false` = nothing
 * was saved (no save path, the person cancelled the desktop dialog, or it failed: said in the command history). Several files go into ONE zip
 * (`zipName`, default "files.zip"): a browser asks permission for a second download, and the desktop's Save as names one file.
 */
import { zip } from '../sheetset-archive.js';
import { t } from '../i18n.js';

const bad = (what) => { throw new Error('api.files.' + what); };
const MAX_FILES = 500;

/** A name with no folder, no control characters, 1-120 characters. */
export function cleanName(name) {
  const s = String(name ?? '').replace(/[\u0000-\u001f\u007f]/g, '').replace(/[\\/]+/g, '_').replace(/^\.+/, '').trim().slice(0, 120);
  return s;
}

async function toBytes(data) {
  if (typeof data === 'string') return new TextEncoder().encode(data);
  if (data instanceof Uint8Array) return data;
  if (ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  if (typeof Blob !== 'undefined' && data instanceof Blob) return new Uint8Array(await data.arrayBuffer());
  return null;
}
const dataOk = (d) => typeof d === 'string' || d instanceof Uint8Array || ArrayBuffer.isView(d) || d instanceof ArrayBuffer || (typeof Blob !== 'undefined' && d instanceof Blob);

export function makeSaveApi(ctx) {
  const failed = (err, name) => { ctx.print?.(t('addons.export.failed', { name, reason: err?.message || String(err) })); return false; };
  const hand = async (name, data, mime) => {
    if (typeof ctx.download !== 'function') return false;
    try { return (await ctx.download(name, data, mime || undefined)) !== false; } catch (err) { return failed(err, name); }
  };
  return {
    async save(name, data, mime) {
      const n = cleanName(name);
      if (!n) bad('save: a file name');
      if (!dataOk(data)) bad('save: data is text, a Uint8Array, an ArrayBuffer or a Blob');
      return hand(n, data, typeof mime === 'string' ? mime : undefined);
    },
    async saveMany(files, opts = {}) {
      if (!Array.isArray(files) || !files.length || files.length > MAX_FILES) bad('saveMany: a list of 1 to ' + MAX_FILES + ' files { name, data, mime? }');
      const seen = new Set(), list = [];
      for (const f of files) {
        const n = cleanName(f && f.name);
        if (!n || !f || !dataOk(f.data)) bad('saveMany: every file needs a name and data');
        let u = n, i = 2;
        while (seen.has(u.toLowerCase())) { const dot = n.lastIndexOf('.'); u = dot > 0 ? n.slice(0, dot) + '-' + i + n.slice(dot) : n + '-' + i; i++; }
        seen.add(u.toLowerCase());
        list.push({ name: u, data: f.data, mime: f.mime });
      }
      if (list.length === 1) return hand(list[0].name, list[0].data, list[0].mime);
      const entries = [];
      for (const f of list) entries.push({ name: f.name, data: await toBytes(f.data) });
      let zipName = cleanName(opts && opts.zipName) || 'files.zip';
      if (!/\.zip$/i.test(zipName)) zipName += '.zip';
      return hand(zipName, await zip(entries), 'application/zip');
    },
  };
}
