# Number tags

app: cadcraft
version: 0.17
status: ready
license: Apache-2.0

## What it does

A LISP routine that adds the command **NTAG**: click (or type) points one after another and it places the next number at each, 1, 2, 3 …, until you press Enter. The counter is a global variable, so the next run carries on where the last one stopped. It shows a `while` loop on `getpoint`, `entmake` of a TEXT and `itoa`.

## Run it

1. Open CadCraft (in the browser at https://getcadcraft.com/use/cadcraft, or in CadCraft Studio).
2. Type `APPLOAD`, press **Load a file…** and choose `number-tags.lsp`, then close the dialog.
3. Draw a few circles, type `NTAG`, click inside each circle in turn and press Enter to finish.

To start again from 1, type `(setq *ntag-next* 1)` on the command line.

## What you should see

A number in each circle, 2.5 drawing units high (change `40 . 2.5` in the file for another height).

![NTAG in CadCraft 0.17](screenshot.png)
