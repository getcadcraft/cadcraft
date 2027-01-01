# CadCraft examples

Small things you can run in CadCraft in a minute, then read and change. Each one is a folder in [`examples/`](examples/) with the file to open or load, the steps, and what you should see when it works.

| [![Box area, in CadCraft](examples/box-area/screenshot.png)](examples/box-area/) | [![Layer split, in CadCraft](examples/layer-split/screenshot.png)](examples/layer-split/) | [![QR label, in CadCraft](examples/qr-label/screenshot.png)](examples/qr-label/) |
|---|---|---|
| **[Box area](examples/box-area/)** | **[Layer split](examples/layer-split/)** | **[QR label](examples/qr-label/)** |

## Run one now

Nothing to install: CadCraft runs in the browser, and your files stay on your computer. This is **[Box area](examples/box-area/)**.

1. Open CadCraft (in the browser at https://getcadcraft.com/use/cadcraft, or in CadCraft Studio).
2. Type `APPLOAD`, press **Load…** and choose [`box-area.lsp`](examples/box-area/box-area.lsp), then close the dialog. (Or drop the file on the drawing.)
3. Type `BOXAREA`, then give the corners, for example `0,0` and `40,25`.

The rectangle, and on the command line:

```
Area: 1000.00
```

One Ctrl+Z takes the whole routine back.

## The examples

| Example | What it shows |
|---|---|
| [Box area](examples/box-area/) | A LISP routine that adds the command BOXAREA: it asks for two corners, draws the rectangle with CadCraft's own RECTANG command, and prints its area. |
| [Layer split](examples/layer-split/) | A LISP routine that adds the command LAYSPLIT: it walks through every object in the drawing and moves it to a layer named after its type (TYPE-LINE, TYPE-CIRCLE, TYPE-LWPOLYLINE, TYPE-ARC …), making each layer the first time it is needed and giving it the next color from a list. |
| [Number tags](examples/number-tags/) | A LISP routine that adds the command NTAG: click points one after another and it places the next number at each, 1, 2, 3 …, until you press Enter. The next run carries on where the last one stopped. |
| [QR label](examples/qr-label/) | A LISP routine that adds the command QRLABEL: it asks for a text or a link and a corner, places a QR code there with CadCraft's own QRCODE command, and writes the same text under the code. |
| [Ring text](examples/ring-text/) | A LISP routine that adds the command RINGTEXT: it draws a round badge, an outer circle of radius 20 and an inner one of radius 14, and sets your words round the outer circle with CadCraft's TEXTPATH command (text along a curve). |

Every example was run in the browser, on the CadCraft version its page names, and its page says what the app showed.

## More, outside this repository

The [examples repository](https://github.com/getcadcraft/examples) holds the examples of all eight apps, with recipes for the command line and for your own AI assistant.

## Add your own

An example is a folder with a `README.md` (what it does, how to run it, what you should see), the file to open or load and a `screenshot.png`. Open a pull request, or send it to us at [getcadcraft.com/suggest](https://getcadcraft.com/suggest). Examples here are Apache-2.0, like the rest of the repository.
