# QR label

app: cadcraft
version: 0.13
status: ready
license: Apache-2.0

## What it does

A LISP routine that adds the command **QRLABEL**: it asks for a text or a link and a corner, places a QR code there with CadCraft's own QRCODE command, and writes the same text under the code. The code is ordinary geometry (one block of filled shapes), so it plots, exports to DXF and DWG, and engraves. It shows `(command "QRCODE" …)` with an option (`Size`), `getstring` and `entmake`.

## Run it

1. Open CadCraft (in the browser at https://getcadcraft.com/use/cadcraft, or in CadCraft Studio).
2. Type `APPLOAD`, press **Load…** and choose `qr-label.lsp`, then close the dialog. (Or drop the file on the drawing.)
3. Type `QRLABEL`, enter a link such as `getcadcraft.com/examples`, then give the corner, for example `0,0`.

Change the `30` in the file for a bigger or smaller code (the side of the whole square, margin included).

## What you should see

A QR code 30 units wide with the link written under it, and on the command line:

```
QR code placed: version 2, 25 × 25 squares, 166 rows of squares.
Code and label placed.
```

The version and the number of rows depend on the text you type. Test a code with your phone before you rely on it, above all a small one that is burnt or printed small. One Ctrl+Z takes back the label, another the code.

![QRLABEL in CadCraft 0.13](screenshot.png)
