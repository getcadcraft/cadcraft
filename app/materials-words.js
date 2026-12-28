/* SPDX-License-Identifier: Apache-2.0 */
/**
 * materials-words.js — the words of materials (MW.1670). English here; a language file's `mat.*` key wins over it
 * (the translation run adds those).
 */
import { t, has } from './i18n.js';

const EN = {
  title: 'Materials',
  help: 'Materials: the list of the drawing\'s materials and their textures',
  absent: 'Materials are not available here.',
  list: 'Materials of this drawing',
  none: 'This drawing has no materials yet. Press New.',
  new: 'New',
  copy: 'Copy',
  remove: 'Remove',
  assign: 'Give to selection',
  assign_title: 'Give this material to the selected objects and 3D solids',
  assign_none: 'Select objects or 3D solids first, then open Materials.',
  assigned: 'Material {name} given to {n} object(s).',
  close: 'Close',
  name: 'Name',
  bad_name: 'That name cannot be used (it is taken, reserved, or has a character a name cannot hold).',
  color: 'Color',
  shine: 'Shine',
  see: 'See-through',
  note: 'Note',
  texture: 'Texture',
  no_texture: 'No texture',
  choose: 'Choose a picture file…',
  from_drawing: 'Picture of this drawing',
  width: 'Width',
  height: 'Height',
  turn: 'Turn (degrees)',
  off_x: 'Offset across',
  off_y: 'Offset up',
  size_note: 'Width and height are the size one copy of the picture covers, in drawing units.',
  missing: 'This drawing has the name of the picture but not its file. Choose it to see it.',
  missing_short: 'picture file not loaded',
  used: 'Used by {objects} object(s), {layers} layer(s), {solids} 3D solid(s).',
  select: 'Select them',
  select_none: 'No object of model space or a sheet uses it (a layer, a block or a 3D solid may).',
  remove_ask: '{name} is used by {n} object(s), layer(s) or solid(s). Remove it anyway? They go back to their layer\'s material.',
  remove_yes: 'Remove it',
  remove_no: 'Keep it',
  made: 'Added: {name}.',
  removed: 'Removed: {name}.',
  bad_picture: 'That file is not a picture CadCraft can read.',
  field: 'Material',
  bylayer: 'By layer',
  byblock: 'By block',
  global: 'Global',
  solid: '3D solid',
  solids: '{n} 3D solids',
  varies: 'Varies',
  layer_field: 'Material of this layer',
  layer_none: 'None',
  kind: 'Materials',
  pic_size: '{w} × {h} pixels',
  pic_none: 'no texture',
  used_by: 'used by {n}',
  renamed: 'Material {from} came in as {to}: this drawing has a different one of that name.',
  dwg_names: 'Materials this file names are listed with the default look (their own look is not read from another program\'s DWG).',
  dxf_old: 'Materials are left out of a DXF older than 2007. Save as DXF 2007 or newer to keep their links.',
  prompt_3d: 'The 3D tab draws materials in the Shaded and Realistic styles.',
};

export function mw(key, vars = {}) {
  const k = 'mat.' + key;
  return has(k) ? t(k, vars) : String(EN[key] ?? key).replace(/\{(\w+)\}/g, (m, p) => (p in vars ? String(vars[p]) : m));
}
export const kindWords = () => mw('kind');
