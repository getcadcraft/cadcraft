/* SPDX-License-Identifier: Apache-2.0 */
/**
 * script-cmd.js — SCRIPT: run a command script (.scr) on the drawing (s-2849, 2026-12-13).
 *
 * A .scr file is what is typed at the command line, saved: each line, and each space in a line, ends an answer, and an empty
 * line is Enter. SCRIPT asks for the file (a .scr or .txt), then hands it to host.runScriptText, which runs it after this command
 * has ended, through the same runner the assistant tool script_run uses (agents.js runInput): the whole script is ONE undo step,
 * named "SCRIPT <file>", and a command still waiting at the end is ended with Esc. A .scr dropped on the drawing runs the same way
 * (appload.js openAppFile). No alias: SCR is SCANCROP's (scan-cmd.js).
 *
 *   SCRIPT registers itself in commands.js's registry when this module is imported (cadcraft.js imports it; Node tests too).
 *   scriptStats(text) → { lines, commands }  what the person is told before it runs
 */
import { t } from './i18n.js';
import { commandRegistry } from './commands.js';

export const SCRIPT_MAX = 1000000;   // characters: as the assistant tool's limit

export function scriptStats(text) {
  const lines = String(text ?? '').split(/\r?\n/);
  if (lines.length > 1 && lines[lines.length - 1] === '') lines.pop();
  return { lines: lines.length, commands: lines.filter((l) => l.trim() && !/^\s*;/.test(l)).length };
}

{
  const def = commandRegistry.add;
  def('SCRIPT', [], async (c) => {
    if (c.host.scriptRunning) { c.print(t('script.busy')); return; }
    if (typeof c.host.runScriptText !== 'function' || typeof c.host.pickText !== 'function') { c.print(t('script.none')); return; }
    const f = await c.host.pickText({ accept: '.scr,.txt' });
    if (!f) return;
    if (!String(f.text).trim()) { c.print(t('script.empty', { name: f.name })); return; }
    if (f.text.length > SCRIPT_MAX) { c.print(t('script.big', { name: f.name })); return; }
    // runs once SCRIPT itself has ended, so the script's commands meet an idle command line
    setTimeout(() => c.host.runScriptText(f.name, f.text), 0);
  }, { noRepeat: true, help: () => t('script.help') });
}
