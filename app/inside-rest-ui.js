/* SPDX-License-Identifier: Apache-2.0 */
/**
 * inside-rest-ui.js — the page side of MW.90: what the rest of the drawing looks like while you work inside (inside-rest.js).
 *   - Settings › "The rest while working inside": Default / Show / Fade / Hide and the fade amount; Reset puts the defaults back.
 *   - host.insideSwitch(kind) → a three-way switch (Show, Fade, Hide; a radio group, arrow keys) for a banner: kind 'ref' (a block
 *     edited in place, attedit-ui.js) or 'vp' (an entered sheet viewport, the banner below). It changes the same setting.
 *   - host.insideBanner(on): the small banner while a sheet viewport is entered (cadui-panes.js).
 *   - host.insideChanged(): EDITFADE (inside-rest-cmd.js) tells the page the setting changed.
 */
import { t } from './i18n.js';
import { cleanInside, restMode, MODES } from './inside-rest.js';

export function installInsideUi({ stage, view, host, settings, saved, persist, settingsDlg }) {
  Object.assign(settings, cleanInside(saved));
  if (settings.insideRest === null) delete settings.insideRest;   // not chosen: nothing is stored
  const switches = new Set();
  const paint = (sw) => {
    const mode = restMode(settings, sw.dataset.insideKind);
    sw.querySelectorAll('[role="radio"]').forEach((b) => { const on = b.dataset.mode === mode; b.setAttribute('aria-checked', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; b.classList.toggle('is-primary', on); });
  };
  const fields = () => {
    switches.forEach((sw) => { if (sw.isConnected) paint(sw); else switches.delete(sw); });
    if (!settingsDlg) return;
    const cur = settings.insideRest || 'default';
    settingsDlg.querySelectorAll('input[name="ccInsideRest"]').forEach((r) => { r.checked = r.value === cur; });
    const range = settingsDlg.querySelector('input[name="ccInsideFade"]');
    if (range) { range.value = String(settings.insideFade); range.disabled = cur === 'show' || cur === 'hide'; }
    const out = settingsDlg.querySelector('[data-inside-fade-out]');
    if (out) out.textContent = t('lockfade.percent', { n: settings.insideFade });
  };
  const apply = () => { view.insideSet = cleanInside(settings); fields(); view.invalidate(true); };
  host.insideChanged = apply;
  const choose = (mode) => { if (mode === 'default') delete settings.insideRest; else settings.insideRest = mode; persist(); apply(); };

  host.insideSwitch = (kind) => {
    const sw = document.createElement('div');
    sw.className = 'cc-inside-switch'; sw.setAttribute('role', 'radiogroup'); sw.setAttribute('aria-label', t('inside.switch')); sw.dataset.insideSwitch = ''; sw.dataset.insideKind = kind;
    for (const m of MODES) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'cc-te-btn btn-line btn-xs-cc'; b.setAttribute('role', 'radio'); b.dataset.mode = m; b.textContent = t('inside.' + m);
      b.addEventListener('click', () => choose(m));
      sw.append(b);
    }
    sw.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      const next = MODES[(MODES.indexOf(restMode(settings, kind)) + d + MODES.length) % MODES.length];
      choose(next);
      sw.querySelector(`[data-mode="${next}"]`)?.focus();
    });
    switches.add(sw); paint(sw);
    return sw;
  };

  let bar = null;
  host.insideBanner = (on) => {
    if (!on) { if (bar) { switches.delete(bar.querySelector('[data-inside-switch]')); bar.remove(); bar = null; } return; }
    if (bar || !stage) return;
    bar = document.createElement('div'); bar.className = 'cc-bedit cc-insidebar'; bar.setAttribute('role', 'status'); bar.dataset.insideBar = '';
    const label = document.createElement('span'); label.textContent = t('inside.vp.banner');
    bar.append(label, host.insideSwitch('vp'));
    stage.append(bar);
  };

  if (settingsDlg) {
    settingsDlg.addEventListener('change', (e) => { if (e.target?.name === 'ccInsideRest') choose(e.target.value); });
    settingsDlg.addEventListener('input', (e) => { if (e.target?.name === 'ccInsideFade') { settings.insideFade = cleanInside({ insideFade: e.target.value }).insideFade; persist(); apply(); } });
    settingsDlg.addEventListener('cc-settings-reset', () => { delete settings.insideRest; settings.insideFade = cleanInside({}).insideFade; persist(); apply(); });
  }
  apply();
}
