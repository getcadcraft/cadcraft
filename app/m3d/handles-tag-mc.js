/* SPDX-License-Identifier: Apache-2.0 */
/**
 * handles-tag-mc.js: the color of a selected placement's outline box (0.15 VX.9, owner 2026-12-15). DOM-free.
 *
 *   TAG_PALETTE                          eight colors a tag without its own color takes, by its place in the tag list
 *   cleanTagColor(v)                     '#rrggbb' (lower case) or ''
 *   tagColor(tags, name)                 a tag's color: its own, else the palette's by order; '' for no tag
 *   readHandlesSetting(storage)          true unless Settings > Global (cc-settings-global, handlesLayer) is off
 *   tagPaint(tags, inst, on, bg, normal) the placement's tag color when the switch is on and it shows on bg (3:1), else `normal`
 *
 * A placement carries ONE tag (inst.tag), so "several tags: the first" does not arise in this app. The transform gizmo keeps its axis colors.
 */
import { handleColor, handleMode } from './handlecolor.js';

export const TAG_PALETTE = ['#1e48c8', '#b3122e', '#17703a', '#9a1f86', '#b85c00', '#00778b', '#6a4bc4', '#5c6b00'];
export const cleanTagColor = (v) => { const m = /^#([0-9a-f]{6})$/i.exec(String(v ?? '').trim()); return m ? '#' + m[1].toLowerCase() : ''; };

export function tagColor(tags, name) {
  if (!name) return '';
  const k = String(name).toLowerCase();
  const i = tags.findIndex((g) => g.name.toLowerCase() === k);
  if (i < 0) return '';
  return cleanTagColor(tags[i].color) || TAG_PALETTE[i % TAG_PALETTE.length];
}

export function readHandlesSetting(storage) {
  try { const g = JSON.parse(storage.getItem('cc-settings-global') || 'null'); return !(g && g.handlesLayer === false); } catch { return true; }
}

export function tagPaint(tags, inst, on, bg, normal) {
  if (handleMode(on) !== 'layer' || !inst?.tag) return normal;
  const c = tagColor(tags, inst.tag);
  return c ? handleColor(c, bg, normal) : normal;
}
