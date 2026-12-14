/* SPDX-License-Identifier: Apache-2.0 */
/**
 * drafting-icons.js — the ribbon pictures of the 2D Drafting interface style: the CadCraft icon set (app-workspace-icons.js), which
 * draws the tools as a drafter knows them, with our own drawings where the set has none or its name match shows something else.
 * Same family as the set: 32 x 32 grid, round stroke, square grips. Other styles keep the icons they had.
 */
import { iconKey, iconNode } from '/assets/js/app-workspace-icons.js';

const grip = (x, y) => `<rect class="a" x="${x - 2.5}" y="${y - 2.5}" width="5" height="5"/>`;
const lens = '<circle class="w" cx="20" cy="20" r="7"/><path d="m25 25 4.5 4.5"/>';
export const OWN = {
  // two straight segments and an arc segment, with a square grip on every vertex
  'draw.pline': '<path d="M5 26 10.5 7.5 17.5 21a7.5 7.5 0 0 0 9.5-13"/>' + grip(5, 26) + grip(10.5, 7.5) + grip(17.5, 21) + grip(27, 8),
  'draw.mtext': '<path d="m3 22 6.5-17L16 22M5.5 16h8M20 7h9M20 13h9M20 19h9M4 27h25"/>',
  'view.window': '<path d="M14 25H3V4h23v9" stroke-dasharray="3 2.5"/>' + lens,
  'view.previous': '<path d="M5 13a9 9 0 0 1 15-7"/><path class="b" d="m22 2 1 8-8-1z"/>' + lens,
};

const NS = 'http://www.w3.org/2000/svg';
/** A fresh <svg> for a command, null when neither we nor the set draw it (the app's own icon stays). */
export function draftingIcon(id) {
  let n = null;
  if (OWN[id]) {
    n = document.createElementNS(NS, 'svg');
    n.setAttribute('viewBox', '0 0 32 32'); n.setAttribute('aria-hidden', 'true'); n.setAttribute('focusable', 'false');
    n.innerHTML = OWN[id];   // our own constants above
  } else { const k = iconKey(id, ''); n = k ? iconNode(k) : null; }
  n?.setAttribute('class', 'ccic ws-icon ws-icon-set');
  return n;
}
