/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rightmenu-own-ui.js: "Your own entries" under Settings › Right-click on the drawing: add, edit, remove and reorder the entries the
 * shortcut menu shows (the list and its rules are in rightmenu-cad.js). `get()` gives the cleaned list, `set(list)` saves it.
 */
import { el } from './ui-util.js';
import { t } from './i18n.js';
import { commandList } from './commands.js';
import { matchCommands } from './cmdmatch.js';
import { cleanOwnEntries, isOwnCommand, OWN_LIMITS, OWN_ICONS, OWN_SHOWS } from './rightmenu-cad.js';

export function mountRightOwnUi({ fieldset, get, set }) {
  const list = el('ul', { dataset: { ownList: '' } });
  const note = el('p', { className: 'shell-hint-text', role: 'status', dataset: { ownNote: '' } });
  const add = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { ownAdd: '' } }, t('rmenu.own.add'));
  const slot = el('div');
  const box = el('div', { className: 'cc-own', dataset: { ownEntries: '' } }, el('h4', {}, t('rmenu.own.title')), list, add, note, slot);
  fieldset.append(box);

  const say = (text) => { note.textContent = text; };
  const save = (next) => { set(cleanOwnEntries(next)); draw(); };
  const button = (label, name, act, off = false) => el('button', { type: 'button', className: 'btn-link-cc', disabled: off, 'aria-label': t('rmenu.own.act_for', { action: label, name }), onclick: act }, label);

  function draw() {
    const all = get();
    list.replaceChildren(...all.map((x, i) => {
      const move = (by) => { const next = [...all]; [next[i], next[i + by]] = [next[i + by], next[i]]; close(); save(next); list.children[i + by]?.querySelector('button:not(:disabled)')?.focus(); };
      return el('li', {},
        el('i', { className: 'bi ' + x.icon, 'aria-hidden': 'true' }),
        el('span', { className: 'cc-own-what' }, el('strong', {}, x.name), ' ', el('code', {}, x.text), ' ',
          el('small', {}, [x.group, t('rmenu.own.shows.' + x.shows)].filter(Boolean).join(' · ')),
          isOwnCommand(x.text) ? '' : el('span', { className: 'cc-own-bad' }, ' ', t('rmenu.own.not_command'))),
        button(t('rmenu.own.up'), x.name, () => move(-1), i === 0),
        button(t('rmenu.own.down'), x.name, () => move(1), i === all.length - 1),
        button(t('rmenu.own.edit'), x.name, () => edit(i)),
        button(t('rmenu.own.remove'), x.name, () => { close(); save(all.filter((_, j) => j !== i)); add.focus(); }));
    }));
  }

  function close() { slot.replaceChildren(); add.hidden = false; say(''); }

  /** The form for entry `i`, or a new one (i = -1). */
  function edit(i) {
    const cur = i >= 0 ? get()[i] : { name: '', text: '', icon: '', group: '', shows: 'always' };
    say(''); add.hidden = true;
    const input = (value, data) => el('input', { type: 'text', className: 'form-control form-control-sm', value, autocomplete: 'off', spellcheck: false, dataset: { [data]: '' } });
    const name = input(cur.name, 'ownName'), text = input(cur.text, 'ownText'), group = input(cur.group, 'ownGroup');
    const hints = el('div', { className: 'cc-own-hints', dataset: { ownHints: '' } });
    const icon = el('select', { className: 'form-select form-select-sm', dataset: { ownIcon: '' } }, ...OWN_ICONS.map((v) => el('option', { value: v }, t('rmenu.own.icon.' + (v ? v.slice(3).replace(/-/g, '_') : 'none')))));
    const shows = el('select', { className: 'form-select form-select-sm', dataset: { ownShows: '' } }, ...OWN_SHOWS.map((v) => el('option', { value: v }, t('rmenu.own.shows.' + v))));
    icon.value = cur.icon; shows.value = cur.shows;
    // command names for the first word, from the list the command line completes from
    const suggest = () => {
      const typed = text.value.trimStart();
      const found = !typed || /\s/.test(typed) ? [] : matchCommands(typed, commandList(), { max: 6 });
      hints.replaceChildren(...found.map((m) => el('button', { type: 'button', className: 'btn-line btn-sm-cc', onclick: () => { text.value = m.name + ' '; suggest(); text.focus(); } }, m.name)));
    };
    const done = () => {
      const entry = { name: name.value.trim(), text: text.value.trim(), icon: icon.value, group: group.value.trim(), shows: shows.value };
      if (!entry.name || !entry.text) return say(t('rmenu.own.err.empty'));
      if (entry.name.length > OWN_LIMITS.name) return say(t('rmenu.own.err.name', { n: OWN_LIMITS.name }));
      if (entry.text.length > OWN_LIMITS.text) return say(t('rmenu.own.err.text', { n: OWN_LIMITS.text }));
      if (entry.group.length > OWN_LIMITS.group) return say(t('rmenu.own.err.group', { n: OWN_LIMITS.group }));
      const next = [...get()];
      if (i >= 0) next[i] = entry; else next.push(entry);
      close(); save(next); add.focus();
    };
    const field = (label, ...control) => el('label', {}, el('span', {}, t(label)), ...control);
    const form = el('div', { className: 'cc-own-form', dataset: { ownForm: '' } },
      field('rmenu.own.name', name), field('rmenu.own.text', text), hints, field('rmenu.own.icon', icon), field('rmenu.own.group', group), field('rmenu.own.shows', shows),
      el('div', { className: 'cc-row' }, el('button', { type: 'button', className: 'btn-line btn-sm-cc', onclick: done, dataset: { ownSave: '' } }, t('rmenu.own.save')),
        el('button', { type: 'button', className: 'btn-link-cc', onclick: () => { close(); add.focus(); }, dataset: { ownCancel: '' } }, t('rmenu.own.cancel'))));
    text.addEventListener('input', suggest);
    form.addEventListener('keydown', (k) => { if (k.key === 'Enter' && k.target.tagName === 'INPUT') { k.preventDefault(); k.stopPropagation(); done(); } });
    form.addEventListener('change', (e) => e.stopPropagation());   // the settings dialog's own change handling is for its switches
    slot.replaceChildren(form);
    name.focus();
  }

  add.addEventListener('click', () => {
    if (get().length >= OWN_LIMITS.entries) return say(t('rmenu.own.err.full', { n: OWN_LIMITS.entries }));
    edit(-1);
  });
  draw();
  return { draw };
}
