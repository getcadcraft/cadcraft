/* SPDX-License-Identifier: Apache-2.0 */
/**
 * addon-registry.js: the doors an add-on uses to hand the core (and a sibling add-on) something while it is ON (0.14 SZ.7, Lane G). The core never
 * imports from an add-on's folder by path: with the add-on downloaded from the Library its files are not at the build path (they run from the
 * package store), and with it switched off they must not be needed. So the add-on REGISTERS here from main.js (api.symbols.register,
 * api.services.provide) and takes its entry away when it is switched off; the core asks. DOM-free, no imports, the pattern of defaults-hook.js.
 *
 * SYMBOL SETS (text diagrams name a symbol: `A:::pump-cf`, `el:breaker`; diagram.js draws it):
 *   registerSymbolSet(set, impl) → off()      set = 'pid' | 'el' (the prefix a diagram writes); impl = { has(id) → bool, shape(id) → entities in the
 *                                             symbol's own units (y up, about the origin) | null, list() → [id | { key }] }
 *   symbolSet(set) → impl | null              null = that add-on is not on
 *   symbolSetsOn() → ['pid', 'el', …]         sets that are on, in the order a bare name is looked up (P&ID first, then Electrical, then others)
 *   onSymbolSets(fn) → stop()                 fn() after a set came or went
 *   SYMBOL_SETS                               what the core knows by name: { pid: { addon: 'pid', name: 'P&ID' }, el: { addon: 'electrical', name: 'Electrical' } }
 *                                             (only so it can say which add-on a set belongs to when that add-on is absent)
 * LIBRARY LINK:
 *   libraryUrl(addonId) → the add-on's page in the Library (https://getcadcraft.com/library/addons/<id>, the page the app's Settings › Add-ons links to)
 *   needVars(setKeys) → the variables of the "add-on needed" sentences (what, What, are, it, names, link)
 * SERVICES (an add-on offers a named thing to another add-on, instead of a path into its folder):
 *   provideService(name, value) → off()       one provider per name; a second one replaces the first until it goes
 *   service(name) → value | null
 */
export const SYMBOL_SETS = Object.freeze({
  pid: Object.freeze({ addon: 'pid', name: 'P&ID' }),
  el: Object.freeze({ addon: 'electrical', name: 'Electrical' }),
});
const ORDER = ['pid', 'el'];
const sets = new Map();
const services = new Map();
const listeners = new Set();
const fire = () => { for (const fn of [...listeners]) { try { fn(); } catch (e) { /* a listener's failure never stops the others */ } } };
const SET_ID = /^[a-z][a-z0-9-]{0,15}$/;

export function registerSymbolSet(set, impl) {
  if (!SET_ID.test(String(set))) throw new Error('registerSymbolSet: a set name like "pid"');   // i18n-ignore (developer assertion for add-on code)
  if (!impl || typeof impl.has !== 'function' || typeof impl.shape !== 'function' || typeof impl.list !== 'function') throw new Error('registerSymbolSet: { has, shape, list }');   // i18n-ignore (developer assertion for add-on code)
  sets.set(set, impl);
  fire();
  return () => { if (sets.get(set) === impl) { sets.delete(set); fire(); } };
}
export const symbolSet = (set) => sets.get(String(set)) || null;
export const symbolSetsOn = () => [...ORDER.filter((k) => sets.has(k)), ...[...sets.keys()].filter((k) => !ORDER.includes(k))];
export function onSymbolSets(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export function provideService(name, value) {
  const k = String(name);
  if (!/^[a-z][a-z0-9.-]{0,63}$/.test(k) || value === null || value === undefined) throw new Error('provideService: (name, value)');   // i18n-ignore (developer assertion for add-on code)
  services.set(k, value);
  return () => { if (services.get(k) === value) services.delete(k); };
}
export const service = (name) => (services.has(String(name)) ? services.get(String(name)) : null);

/** What an add-on's api gets as `api.symbols` and `api.services`; `track(fn)` = the loader's onDeactivate, so switching the add-on off takes its entries away. */
export function hostRegistryApi(track) {
  return {
    symbols: { register(set, impl) { const off = registerSymbolSet(set, impl); track(off); return off; } },
    services: { provide(name, value) { const off = provideService(name, value); track(off); return off; }, get: (name) => service(name) },
  };
}

/** The add-on's page in the Library: where a person adds an add-on that a drawing needs. */
export function libraryUrl(addonId) {
  return 'https://getcadcraft.com/library/addons/' + encodeURIComponent(String(addonId));   // absolute on purpose: the words go to the command line and Problems, where a relative link goes nowhere
}

/**
 * The words' variables for "this add-on / these add-ons is / are needed": keys = symbol set keys ('pid', 'el'). → { what: 'the Electrical add-on' | 'the P&ID and Electrical add-ons',
 * What (capital T), are: 'is' | 'are', it: 'it' | 'them', names: 'P&ID and Electrical', link: the Library URLs, one per add-on, space apart }.
 */
export function needVars(keys) {
  const list = keys.map((k) => SYMBOL_SETS[k]).filter(Boolean);
  const names = list.map((x) => x.name).join(' and ');
  const what = 'the ' + names + (list.length > 1 ? ' add-ons' : ' add-on');
  return { names, what, What: 'T' + what.slice(1), are: list.length > 1 ? 'are' : 'is', it: list.length > 1 ? 'them' : 'it', link: list.map((x) => libraryUrl(x.addon)).join(' ') };
}
