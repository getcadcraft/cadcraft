---
title: Turn lettering drawn as lines back into text
summary: TXTRECOVER reads lettering that is loose lines and arcs, shows you what it read, and puts editable text in its place.
section: tasks
order: 139
keywords: txtrecover, txtteach, exploded text, text to lines, recover text, ocr, lettering, loose lines, pdf text, shx, letters as lines, text recognition, outlines
---

Some drawings and imported PDF pages have their lettering as loose lines and arcs: it looks like text but cannot be edited or searched. {{cmd:TXTRECOVER}} reads it back into text. Everything happens on your computer; nothing is sent anywhere.

## Read the lettering

1. Select the lettering. Selecting a little more than the letters is fine.
2. Type `TXTRECOVER` (or `TXTREC`), or choose {{ui:Text from lines}} in the {{ui:Annotate}} tools.
3. A window lists the texts found. Letters that are not certain are marked in yellow. Correct any text in its box. Click a text to zoom to its lines. Untick one to keep its lines.
4. Press {{ui:Accept}}, or {{ui:Cancel}} to leave the drawing as it was.

Accept puts single-line text where each line of lettering was, with its height and angle, in the current text style, on the layer and in the color of the lines. Only the lines that were read as letters are removed; frames, leaders, dimension lines and anything not recognized stay. One {{cmd:UNDO}} brings the lines back.

## What it compares with

- The letter shapes of the fonts CadCraft carries, for lettering that was broken into outlines.
- The [SHX fonts you have loaded](topic:shx-fonts), for single-line lettering. CadCraft comes with no SHX font.
- The letters you have taught it.

## Teach your own letters

For hand-drawn or unusual single-line lettering, teach each letter once:

1. Type `TXTTEACH` (or choose {{ui:Teach}} at the first prompt of `TXTRECOVER`).
2. Select the lines of **one** letter.
3. Type which letter it is, then the angle of the line it stands on (press {{key:Enter}} for level lettering).

Run `TXTRECOVER` on the rest. Taught letters are kept in this browser only. The {{ui:Forget}} option of `TXTRECOVER` clears them all.

## What it cannot read

- Joined (script) handwriting, and letters that touch or overlap each other.
- Hatched or filled lettering, and pictures of text (a scanned page): only lines, arcs, circles, polylines, splines and ellipses are read.
- A word made only of strokes that a line, a box or a ring would also make (such as `I`, `O` or `---` on their own) is left alone.
- A letter drawn very differently from every font and taught letter.

At most 4000 objects are read at a time; the command says when more were selected. Check the text before relying on it, above all 0 and O, 1, I and l.
