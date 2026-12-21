/* SPDX-License-Identifier: Apache-2.0 */
/**
 * trusted-folders.js — the list of folders where code files run without the question (DOM-free; the page side is trusted-folders-ui.js).
 *
 * An entry is { id, name, deep, where }: name = what the folder is called (shown only), deep = every folder inside it counts too,
 * where = the cleaned path in the desktop app ('' in a browser, where the folder handle is kept beside the entry).
 * The relation of a file or folder to an entry is worked out by the caller:
 *   null = not inside; '' = the folder itself; 'a.lsp' = a file in it; 'sub/a.lsp' = deeper.
 * Trust is only about asking: it says nothing about what a routine may do.
 */

export const MAX_TRUSTED = 50;

const parts = (s) => String(s ?? '').replace(/\\/g, '/').split('/').filter((p) => p !== '' && p !== '.');

/** Does the entry cover what lies at `relation`? kind: 'file' (a file in the folder) or 'folder' (a folder, e.g. a support folder). */
export function covers(entry, relation, kind = 'file') {
  if (!entry || relation === null || relation === undefined) return false;
  const p = parts(relation);
  if (p.includes('..')) return false;
  if (entry.deep) return true;
  return kind === 'folder' ? p.length === 0 : p.length <= 1;
}

/** The first entry that covers → entry | null. relationOf(entry) → relation (or a promise of it); it may throw (counts as not inside). */
export async function isTrusted(list, relationOf, kind = 'file') {
  for (const e of list || []) {
    let rel = null;
    try { rel = await relationOf(e); } catch { rel = null; }
    if (covers(e, rel, kind)) return e;
  }
  return null;
}

/** Studio: the relation of `target` to the folder `base` by comparing cleaned paths part by part (case as given, no `..`, no links followed). */
export function relationByPath(base, target) {
  const b = parts(base), t = parts(target);
  if (!b.length || b.includes('..') || t.includes('..')) return null;
  const drive = (s) => /^[A-Za-z]:$/.test(s) ? s.toUpperCase() : s;
  if (t.length < b.length) return null;
  for (let i = 0; i < b.length; i++) if (drive(b[i]) !== drive(t[i])) return null;
  return t.slice(b.length).join('/');
}

export function newEntry(name, where = '', deep = false) {
  return { id: 't' + Math.random().toString(36).slice(2, 10), name: String(name || '').slice(0, 120), deep: !!deep, where: String(where || '') };
}

/** → { list, added: entry | null, full } — a folder already there (same(entry) true) is not added twice. */
export function addEntry(list, entry, same = () => false) {
  const old = (list || []).find((e) => (entry.where && e.where === entry.where) || same(e));
  if (old) return { list: list.slice(), added: null, full: false, same: old };
  if ((list || []).length >= MAX_TRUSTED) return { list: list.slice(), added: null, full: true };
  return { list: [...(list || []), entry], added: entry, full: false };
}
export const removeEntry = (list, id) => (list || []).filter((e) => e.id !== id);
export const setDeep = (list, id, deep) => (list || []).map((e) => (e.id === id ? { ...e, deep: !!deep } : e));
