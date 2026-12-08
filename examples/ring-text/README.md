# Ring text

app: cadcraft
version: 0.13
status: ready
license: Apache-2.0

## What it does

A LISP routine that adds the command **RINGTEXT**: it draws a round badge, an outer circle of radius 20 and an inner one of radius 14, and sets your words round the outer circle with CadCraft's TEXTPATH command (text along a curve). Each letter is ordinary single-line text, so the badge plots and goes to DXF and DWG as it shows. It shows `(command "TEXTPATH" …)` with an object from `entlast`.

## Run it

1. Open CadCraft (in the browser at https://getcadcraft.com/use/cadcraft, or in CadCraft Studio).
2. Type `APPLOAD`, press **Load…** and choose `ring-text.lsp`, then close the dialog. (Or drop the file on the drawing.)
3. Type `RINGTEXT`, give the center, for example `0,0`, then the words, for example `CADCRAFT EXAMPLES * CADCRAFT EXAMPLES * `.

The letters are 4 high; change the `4` in the file for another height. A circle takes about 34 letters at that height: more words are squeezed, fewer leave a gap.

## What you should see

The words standing round the circle, reading clockwise from the top, and on the command line:

```
TEXTPATH placed 34 letters as single-line text in one group. They do not follow later changes to the curve.
Badge placed.
```

The number of letters is the number of characters you typed, spaces included.

![RINGTEXT in CadCraft 0.13](screenshot.png)
