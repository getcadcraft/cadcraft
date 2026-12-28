/* SPDX-License-Identifier: Apache-2.0 */
/**
 * lbrn-open.js — Open, drop and INSERT File for laser project files (.lbrn, .lbrn2; MW.1341). The reader is lbrn-read.js (no DOM);
 * here are its words: the refusals, the line "N shapes on M layers; left out: …", the full list, and the offer to open the Laser panel.
 *   readLaserFile(file) → { drawing (doc.load() input, with .lbrn = the reading), format, bytes }; throws an Error with words
 *   leftOut(data) → [words]   summaryLine(name, data) → words
 *   opened(name, data, { print, ask, el, host })   after the drawing is open
 */
import { t } from './i18n.js';
import { fontInstalled } from './font.js';
import { readLbrn, lbrnDrawing, MAX_TEXT } from './lbrn-read.js';

export const LASER_EXT = /^lbrn2?$/;

export async function readLaserFile(file) {
  const fail = (code) => Object.assign(new Error(t('lbrn.err.' + code)), { expected: true });
  if (file.size > MAX_TEXT) throw fail('big');
  const bytes = new Uint8Array(await file.arrayBuffer());
  let data;
  try {
    data = readLbrn(new TextDecoder('utf-8').decode(bytes), { hasFont: fontInstalled, groupName: (n) => t('lbrn.group', { n }) });
  } catch (err) {
    const m = /^lbrn\.(big|read|kind)$/.exec(err?.message || '');
    if (!m) console.warn('lbrn:', err);
    throw fail(m ? m[1] : 'read');
  }
  if (!data.layers.length && !data.entities.length) throw fail('empty');
  return { drawing: { ...lbrnDrawing(data), lbrn: data }, format: t('lbrn.format'), bytes };
}

const COUNTED = new Set(['shapetype', 'empty', 'setting', 'layertype', 'fontmissing', 'fontoutline', 'textoutline', 'textmirror', 'boldtext', 'badpicture', 'inward', 'toomany']);
/** The things the file holds that the drawing or the Laser panel does not, one line each. */
export function leftOut(data) {
  const out = [];
  const settings = [];
  for (const s of data.skipped) {
    if (s.what === 'setting') { settings.push(s.name); continue; }
    const vars = { name: s.name || '', n: s.n };
    if (s.what === 'empty') vars.name = t('lbrn.kind.' + s.name);
    out.push(t('lbrn.skip.' + s.what, vars) + (COUNTED.has(s.what) && s.n > 1 ? ' (' + s.n + ')' : ''));   // i18n-ignore: a count in brackets
  }
  if (settings.length) out.push(t('lbrn.skip.setting', { list: [...new Set(settings)].sort().join(', ') }));
  return out;
}

export function summaryLine(name, data) {
  return t('lbrn.done', { file: name, shapes: t('lbrn.shapes', { n: data.shapes }), layers: t('lbrn.layers', { n: data.used.length }) });
}

/** Say what came in (the command line keeps the whole list), then offer the Laser panel. */
export async function opened(name, data, { print, ask = null, el = null, host = null }) {
  const list = leftOut(data);
  print(summaryLine(name, data) + (list.length ? ' ' + t('lbrn.leftout.n', { n: list.length }) : ''));
  for (const line of list) print('  ' + line);
  if (!ask || !el) return;
  const body = el('div', { dataset: { lbrnReport: '' } },
    el('p', {}, summaryLine(name, data)),
    list.length ? el('p', {}, t('lbrn.leftout.head')) : null,
    list.length ? el('ul', {}, ...list.map((line) => el('li', {}, line))) : null);
  const k = await ask({ title: t('lbrn.title'), body, buttons: [['close', t('lbrn.close'), 'btn-line'], ['laser', t('lbrn.openpanel'), 'btn-plot']] });
  if (k === 'laser') await host?.laserPanel?.();
}
