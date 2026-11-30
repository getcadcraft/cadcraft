/* SPDX-License-Identifier: Apache-2.0 */
/**
 * host.js — the Firmware add-on's adapter for CadCraft (copied from tools/firmware/src/firmware/hosts/cadcraft.js by
 * tools/firmware/sync.mjs). 0.12 EC.17. The add-on works on source files, logs and map files, not on the drawing, so CadCraft's part is
 * only where the tab lives and one line saying so. Another host needs the same few lines.
 */
export function makeHost(api) {
  return { id: 'cadcraft', notes: [api.t('firmware.host.note')] };
}
