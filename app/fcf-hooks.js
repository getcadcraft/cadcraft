/* SPDX-License-Identifier: Apache-2.0 */
/**
 * fcf-hooks.js — what commands.js and leader-cmd.js ask of TOLERANCE (MW.1342). fcf-cmd.js fills these in when it loads
 * (it needs commands.js, so commands.js cannot import it).
 *   edit(c, e)    → the Tolerance dialog on a frame, or on a leader's frame
 *   content(c)    → { s, st, dimstyle? } for a leader that ends in a frame, or null
 */
export const tolHooks = { edit: null, content: null };
