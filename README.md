<img src="screenshots/icon.svg" alt="" width="64" height="64"> 

# CadCraft

The drafting table you already know how to use.

**[Website](https://getcadcraft.com/apps/cadcraft) | [Use it in your browser](https://getcadcraft.com/use/cadcraft) | [Download CadCraft Studio](https://getcadcraft.com/download#studio) | [Help and tutorials](https://getcadcraft.com/tutorials/cadcraft) | [News](https://getcadcraft.com/news) | [Suggest a feature](https://getcadcraft.com/suggest)**

[![CadCraft 0.15.1](screenshots/paper.png)](https://getcadcraft.com/use/cadcraft)

<sub>CadCraft 0.15.1 in the browser, dark theme. [A second view](screenshots/model.png).</sub>

CadCraft is the 2D drafting & documentation app in the [CadCraft](https://getcadcraft.com) family: Command-line drafting with layers, blocks, dimensions and layouts that plot. Opens and saves DWG and DXF.

## Try it in a minute

Nothing to install: it runs in the browser, and your files stay on your computer.

1. Open [getcadcraft.com/use/cadcraft](https://getcadcraft.com/use/cadcraft).
2. Type `RECTANG`, press Enter, then give two corners: `0,0` and `40,25`.
3. You have drawn your first object from the command line. Now open a DWG or DXF of your own.

Want something to run? [EXAMPLES.md](EXAMPLES.md) has LISP routines you can load in a minute ([box-area](examples/box-area/) adds a command in three steps). The [examples](https://github.com/getcadcraft/examples) repository adds command-line recipes that convert and plot drawings with no window, and an AI assistant recipe that checks, fixes and plots a drawing.

## Get it

CadCraft Studio carries all eight apps on the desktop. The browser edition is the same app as plain files for your own server.

| Platform | Status |
|---|---|
| [Browser](web/) | 0.15.1: `cadcraft-browser-edition-v0.15.1.zip` in [Releases](https://github.com/getcadcraft/cadcraft/releases), or build it from a clone ([BUILDING.md](BUILDING.md#the-browser-edition)) |
| Desktop: [Windows](windows/), [Linux](linux/) | In [CadCraft Studio 0.15.1](https://github.com/getcadcraft/studio/releases/tag/studio-v0.15.1) (installer, `.deb`, AppImage); not code-signed yet |
| [macOS](macos/) | In [CadCraft Studio 0.15.1](https://github.com/getcadcraft/studio/releases/tag/studio-v0.15.1) (universal disk image, signed and notarized by Apple) |
| [Android](android/) | The Studio APK, on the [download page](https://getcadcraft.com/download#studio) |
| [iPad](ios/) | From the App Store when it is released; not in the store yet |

## The rest of the family

CadCraft is one of eight apps that share one desktop program, [CadCraft Studio](https://github.com/getcadcraft/studio): [BimCraft](https://github.com/getcadcraft/bimcraft), [ModelCraft](https://github.com/getcadcraft/modelcraft), [MarkupCraft](https://github.com/getcadcraft/markupcraft), [TakeoffCraft](https://github.com/getcadcraft/takeoffcraft), [CivilCraft](https://github.com/getcadcraft/civilcraft), [DetailCraft](https://github.com/getcadcraft/detailcraft) and [PartCraft](https://github.com/getcadcraft/partcraft).

## Work on it

```sh
node devshell/serve.mjs     # Node 20.19 or newer, no packages; then open http://127.0.0.1:8000/
npm test                    # the app's tests; libraries are fetched by exact version
```

`app/` is the code in development (the same code on every platform; each release is a tag), `web/` `windows/` `linux/` `macos/` `ios/` `android/` hold what ships or builds it on each, `devshell/` runs it without the website (`devshell/README.md`), `tests/` and `fixtures/` are its tests and public sample files. How to contribute: [CONTRIBUTING.md](CONTRIBUTING.md); building from source: [BUILDING.md](BUILDING.md).

## License

Apache License 2.0 ([LICENSE](LICENSE), [NOTICE](NOTICE)). Libraries and their licenses: [THIRD_PARTY.md](THIRD_PARTY.md). Where the code comes from: [PROVENANCE.md](PROVENANCE.md). The names are trademarks; a fork must rename: [TRADEMARKS.md](TRADEMARKS.md).


