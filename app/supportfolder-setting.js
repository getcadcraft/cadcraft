/* SPDX-License-Identifier: Apache-2.0 */
/**
 * supportfolder-setting.js — the Options fieldset for your own support folder (MW.1177; supportfolder-ui.js does the loading).
 * Choose…, Forget, what the folder holds by kind, the one-line "Load support folder" button when the browser needs a click
 * before it lets the page read the folder again, and the note when a file changed on disk. Returns the repaint function.
 */
export function mountSupportSetting({ settingsDlg, host, t, print }) {
  const set = settingsDlg?.querySelector('[data-cc-support-set]');
  if (!set) return () => {};
  const q = (s) => set.querySelector(s);
  const choose = q('[data-support-choose]'), forget = q('[data-support-forget]'), grant = q('[data-support-grant]'), name = q('[data-support-name]');
  const kinds = q('[data-support-kinds]'), changed = q('[data-support-changed]'), nopick = q('[data-support-nopicker]');
  let note = null, said = '';
  const paint = () => {
    const sf = host.supportFolder;
    if (!sf) return;
    const o = sf.ownState(), live = o.has && !o.forgotten;
    nopick.hidden = sf.canPick();
    forget.hidden = !live && !o.forgotten;
    grant.hidden = o.pending !== 'permission';
    if (!o.has) name.textContent = said || t('support.opt.none');
    else if (o.forgotten) name.textContent = t('support.opt.forgotten', { name: o.name });
    else if (o.pending === 'permission') name.textContent = t('support.pending.permission', { name: o.name });
    else name.textContent = t('support.opt.chosen', { name: o.name, n: o.entries.length }) + (sf.canPick() ? '' : ' ' + t('support.opt.session'));
    kinds.textContent = o.entries.length ? sf.state().kinds.filter((k) => o.counts[k]).map((k) => t('support.k.' + k) + ' ' + o.counts[k]).join(' · ') : '';
    kinds.hidden = !kinds.textContent;
    changed.replaceChildren();
    changed.hidden = !note?.any;
    if (note?.any) {
      changed.append(t('support.changed', { names: [...note.changed, ...note.added, ...note.removed].join(', ') }) + ' ');
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'btn-line btn-sm-cc'; b.dataset.supportReload = ''; b.textContent = t('support.reload');
      b.addEventListener('click', async () => { note = null; await sf.load(); sf.intoDoc(); paint(); });
      changed.append(b);
    }
  };
  choose.addEventListener('click', async () => { said = ''; try { await host.supportFolder.chooseOwn(); } catch (err) { said = String(err?.message || err); } paint(); });
  forget.addEventListener('click', async () => { const o = host.supportFolder.ownState(); await host.supportFolder.forgetOwn(); paint(); print?.(t('support.opt.forgot.line', { name: o.name })); });
  grant.addEventListener('click', async () => { await host.supportFolder.grant(); paint(); });
  const check = async () => { const sf = host.supportFolder; if (!sf || !sf.ownState().loaded) return; try { note = await sf.check(); } catch { note = null; } paint(); };
  window.addEventListener('focus', check);
  settingsDlg.addEventListener('cc-settings-reset', () => setTimeout(paint, 0));
  paint();
  return paint;
}
