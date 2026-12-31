/* SPDX-License-Identifier: Apache-2.0 */
/** The test add-on test.pipes: tests/bin/test-cadcraft-rulers.mjs calls the add-on API through the object it leaves here. */
export function activate(api) {
  globalThis.__testPipes = api;
}
