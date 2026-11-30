/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: the English source of the Circuit Simulator add-on's core's messages; the same keys are in the add-on's lang/en.json. */
/**
 * messages.js — the sentences the Circuit Simulator add-on's core says to a person (errors, problems, notes), keys `circuit.*` (docs/LANG.md § Shared libraries).
 * the Circuit Simulator add-on's core runs on pages and in Node (tests), so it loads no language file of its own: msg() asks the page's catalog through
 * globalThis.ccI18n when it has the key, else it uses the English below. Fills are {name}. Imports nothing.
 */

export const MESSAGES = {
  "circuit.expr.bad_number": "bad number {text}",
  "circuit.expr.constant_not_number": "constant {name} is not a number",
  "circuit.expr.unknown_name": "unknown name {name}",
  "circuit.expr.ends_early": "the expression ends too soon",
  "circuit.expr.unknown_function": "unknown function {name}",
  "circuit.expr.trailing_text": "unexpected text after the expression",
  "circuit.expr.not_finite": "the expression is not a finite number",
  "circuit.files.on_net": " on net {net}",
};

const FILL = /\{\{|\}\}|\{([A-Za-z_][A-Za-z0-9_]*)\}/g;

/** The text for `key` with its fills: the page's language when its catalog has the key, else the English above. */
export function msg(key, fills = {}) {
  const i18n = globalThis.ccI18n;
  if (i18n && typeof i18n.has === 'function' && i18n.has(key)) return i18n.t(key, fills);
  const s = MESSAGES[key];
  if (s === undefined) return key;
  return s.replace(FILL, (m, k) => (m === '{{' ? '{' : m === '}}' ? '}' : fills[k] !== undefined && fills[k] !== null ? String(fills[k]) : m));
}
