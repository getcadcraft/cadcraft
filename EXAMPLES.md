# CadCraft examples

Small things you can run in CadCraft in a minute, then read and change. Each one is a folder in [`examples/`](examples/) with the file to load, the steps, and what you should see when it works.

| [![LAYSPLIT has moved every object to a layer named after its type](examples/layer-split/screenshot.png)](examples/layer-split/) | [![RINGTEXT has set words round a circle](examples/ring-text/screenshot.png)](examples/ring-text/) | [![QRLABEL has placed a QR code with its text under it](examples/qr-label/screenshot.png)](examples/qr-label/) |
|---|---|---|
| **[Layer split](examples/layer-split/)**: sort a drawing onto layers by object type | **[Ring text](examples/ring-text/)**: words round a circle, for a badge or a stamp | **[QR label](examples/qr-label/)**: a QR code as real geometry, with its text |

## Run one now

Nothing to install: CadCraft runs in the browser, and your files stay on your computer.

1. Download [`box-area.lsp`](examples/box-area/box-area.lsp) (open it and use the download button, or copy it from a clone of this repository).
2. Open [getcadcraft.com/use/cadcraft](https://getcadcraft.com/use/cadcraft), type `APPLOAD`, press **Load…** and choose the file, then close the dialog. You can also drop the file on the drawing.
3. Type `BOXAREA` and give two corners: `0,0` and `40,25`.

CadCraft draws the rectangle and the command line says:

```
Area: 1000.00
```

One Ctrl+Z takes the whole routine back. The same steps work in CadCraft Studio on the desktop.

## The examples

All four are LISP routines. Each adds one command to CadCraft, and each is short enough to read in one sitting.

| Example | Command | What it shows |
|---|---|---|
| [box-area](examples/box-area/) | `BOXAREA` | ask for two corners, draw with CadCraft's own RECTANG, read the area back |
| [layer-split](examples/layer-split/) | `LAYSPLIT` | walk every object in the drawing and move it to a layer named after its type |
| [qr-label](examples/qr-label/) | `QRLABEL` | drive the QRCODE command from a routine and add a text label |
| [ring-text](examples/ring-text/) | `RINGTEXT` | draw a round badge and set words along its circle with TEXTPATH |

Every example was run on CadCraft 0.13, and its page says what it printed.

## More, outside this repository

The [examples repository](https://github.com/getcadcraft/examples) has the recipes that need more than the app:

- [Convert and plot drawings from a terminal](https://github.com/getcadcraft/examples/tree/main/examples/cli-convert-and-plot), with no window.
- [Check drawings against your office standards](https://github.com/getcadcraft/examples/tree/main/examples/cli-check-standards) in a script.
- [Tidy a drawing with your own AI assistant](https://github.com/getcadcraft/examples/tree/main/examples/mcp-tidy-a-drawing) through the MCP server.

It also has more LISP routines and the simulation examples for PartCraft.

## Add your own

An example is a folder with a `README.md` (what it does, how to run it, what you should see), the file to load and a `screenshot.png`. Open a pull request, or send it to us at [getcadcraft.com/suggest](https://getcadcraft.com/suggest). Examples here are Apache-2.0, like the rest of the repository.
