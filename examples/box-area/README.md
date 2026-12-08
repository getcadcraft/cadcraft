# Box area

app: cadcraft
version: 0.13
status: ready
license: Apache-2.0

## What it does

A LISP routine that adds the command **BOXAREA**: it asks for two corners, draws the rectangle with CadCraft's own RECTANG command, and prints its area. It shows `getpoint` / `getcorner`, `(command …)`, `entlast` and reading a property through `vla-get-area`.

## Run it

1. Open CadCraft (in the browser at https://getcadcraft.com/use/cadcraft, or in CadCraft Studio).
2. Type `APPLOAD`, press **Load…** and choose `box-area.lsp`, then close the dialog. (Or drop the file on the drawing.)
3. Type `BOXAREA`, then give the corners, for example `0,0` and `40,25`.

## What you should see

The rectangle, and on the command line:

```
Area: 1000.00
```

One Ctrl+Z takes the whole routine back.

![BOXAREA in CadCraft 0.13](screenshot.png)
