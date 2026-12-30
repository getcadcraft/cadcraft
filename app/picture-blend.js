/* SPDX-License-Identifier: Apache-2.0 */
/**
 * picture-blend.js (MW.1344): the blend modes of a picture that came from a layered picture file. No DOM, no imports.
 * A picture keeps its mode as frame.pic.blend (left out when normal).
 */
/** The modes a canvas draws and a PDF and SVG name. */
export const DRAWN_BLENDS = ['multiply', 'screen', 'overlay', 'darken', 'lighten', 'color-dodge', 'color-burn', 'hard-light', 'soft-light', 'difference', 'exclusion', 'hue', 'saturation', 'color', 'luminosity'];
/** Every mode a person can choose. */
export const PSD_BLENDS = ['normal', 'dissolve', 'darken', 'multiply', 'color-burn', 'linear-burn', 'darker-color', 'lighten', 'screen', 'color-dodge', 'linear-dodge', 'lighter-color',
  'overlay', 'soft-light', 'hard-light', 'vivid-light', 'linear-light', 'pin-light', 'hard-mix', 'difference', 'exclusion', 'subtract', 'divide', 'hue', 'saturation', 'color', 'luminosity'];
/** The canvas composite operation a mode draws with, or null (drawn as normal). Linear dodge is the canvas's "lighter". */
export const drawnBlend = (b) => (DRAWN_BLENDS.includes(b) ? b : b === 'linear-dodge' ? 'lighter' : null);
