---
title: Write an add-on for CadCraft in TypeScript
summary: For add-on authors - the types of the add-on API, the template that checks and packs a TypeScript add-on, and developer mode, where CadCraft loads .ts files directly. In the lab build.
section: reference
order: 38
keywords: add-on, addon, api, typescript, types, addon-api.d.ts, template, check, pack, developer, developer mode, unsigned, sdk, plugin, extension
---

This is in the lab build.

## Write it in TypeScript

The types of the add-on API are in `https://getcadcraft.com/assets/scripts/addon-api.d.ts`: one interface for every app (`CadcraftAddonApi` here, `AddonApi` for the calls all apps share), and the manifest.

The add-on guide at `https://github.com/getcadcraft/addons` has a `template-ts/` folder, a starter add-on that uses them:

1. Copy `template-ts/` and write your add-on in `src/main.ts`.
2. `npm run check` lists type errors as `file:line:col message`.
3. `npm test` tries the add-on without the app.
4. `npm run pack` turns it into JavaScript and makes the zip. A packed add-on is plain JavaScript like any other.

## Try the .ts files while you develop

CadCraft can load the `.ts` files themselves. This needs **developer mode** and a package that is not signed.

1. In the browser's console on CadCraft's page, type `localStorage.setItem('cc-addons-dev', '1')` and reload.
2. Add the package, then reload:

```js
await ccAddons.installPackage({ manifest: { ...manifest, entry: 'main.ts' }, files: { 'main.ts': '…', 'lib/more.ts': '…' } });
```

The TypeScript compiler is downloaded when it is first needed, and only then. Type errors do not stop the add-on: they are listed under its name in {{ui:Settings}}, then **Add-ons**, as `file:line message` (the first 20). Outside developer mode a `.ts` add-on is refused: TypeScript add-ons are packed to JavaScript before they are added.

To switch developer mode off, type `localStorage.removeItem('cc-addons-dev')` and reload. An unsigned add-on runs with the page's full access to your drawings and files, so switch developer mode on only for add-ons you write or trust.
