/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — storage keys and event names; nothing here is read by a person. */
/**
 * gfx-choice.js — the kept choice of what draws the drawing. No imports: view.js, glpaint.js and commands.js all read it.
 */
/*
 * What draws the drawing (Settings › CadCraft, About's Safe graphics switch and GLCARD all read and write this), kept per browser / per Studio:
 * 'auto' (the card where it is a real one), 'card' (the card even in software) or 'plain' (the canvas; FX.982 "safe graphics").
 * Two keys, so an older "safe graphics" setting still holds: SAFE_KEY is 'plain', CARD_KEY is 'card'. `?gl=0` in the address is 'plain'.
 */
const SAFE_KEY = 'cc.safeGraphics';
const CARD_KEY = 'cc.cardGraphics';
let session = null;   // the choice where storage refuses to keep it
export function graphicsChoice() {
  try { if (typeof location !== 'undefined' && /[?&]gl=0\b/.test(location.search)) return 'plain'; } catch { /* no location */ }
  if (session) return session;
  try { const s = globalThis.localStorage; return s?.getItem(SAFE_KEY) === '1' ? 'plain' : s?.getItem(CARD_KEY) === '1' ? 'card' : 'auto'; } catch { return 'auto'; }
}
export function setGraphicsChoice(choice) {
  const c = choice === 'plain' || choice === 'card' ? choice : 'auto';
  try {
    const s = globalThis.localStorage;
    if (c === 'plain') s.setItem(SAFE_KEY, '1'); else s.removeItem(SAFE_KEY);
    if (c === 'card') s.setItem(CARD_KEY, '1'); else s.removeItem(CARD_KEY);
    session = null;
  } catch { session = c; /* storage refused: this session only */ }
  try { globalThis.dispatchEvent?.(new CustomEvent('cc-safe-graphics', { detail: { on: c === 'plain', choice: c } })); } catch { /* no events */ }
}
export function safeGraphics() { return graphicsChoice() === 'plain'; }
export function setSafeGraphics(on) { setGraphicsChoice(on ? 'plain' : 'auto'); }
