# Layer split

app: cadcraft
version: 0.13
status: ready
license: Apache-2.0

## What it does

A LISP routine that adds the command **LAYSPLIT**: it walks through every object in the drawing and moves it to a layer named after its type (TYPE-LINE, TYPE-CIRCLE, TYPE-LWPOLYLINE, TYPE-ARC …), making each layer the first time it is needed and giving it the next color from a list. It shows `entnext`, `entget` / `entmod`, `tblsearch` and `entmake` of a LAYER.

## Run it

1. Open CadCraft (in the browser at https://getcadcraft.com/use/cadcraft, or in CadCraft Studio) and open a drawing, or draw a few lines, circles, rectangles and arcs.
2. Type `APPLOAD`, press **Load…** and choose `layer-split.lsp`, then close the dialog.
3. Type `LAYSPLIT`.

## What you should see

The new TYPE- layers in the Layers panel, every object in its layer's color, and on the command line, for example:

```
5 object(s) moved to TYPE- layers.
```

One Ctrl+Z puts everything back on its old layers. To choose the colors, change `*laysplit-colors*` at the top of the file (color index numbers, 1 to 255).

![LAYSPLIT in CadCraft 0.13](screenshot.png)
