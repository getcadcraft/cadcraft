/* SPDX-License-Identifier: Apache-2.0 */
/**
 * The test add-on test.viewtest: tests/bin/test-cadcraft-view-api.mjs reads what it leaves in globalThis.__vx:
 *   api      its API object
 *   changes  how often api.view.onChange called it
 *   cancels  how often its tool was canceled
 *   tool     the pointer tool, which the command VXRECT starts
 */
export function activate(api) {
  const vx = globalThis.__vx = { api, changes: 0, cancels: 0, tool: null };
  api.view.onChange(() => { vx.changes++; });
  api.overlay.add({ id: 'frame', draw(ctx) { ctx.strokeRect(10, 10, 20, 20); } });
  vx.tool = api.pointer.tool({ id: 'rect', onDown() {}, onMove() {}, onUp() {}, onCancel() { vx.cancels++; } });
  api.commands.add('VXRECT', [], () => vx.tool.start());
}
