---
title: Add text and labels
summary: Place room labels with single-line text, write wrapped notes with paragraph text typed in place, and edit text afterwards.
section: tasks
order: 80
keywords: text, dtext, mtext, mleader, multileader, leader, revcloud, revision cloud, cloud, find, replace, find and replace, paragraph, wrap, line spacing, label, note, annotation, height, justify, textmask, background mask, mask, wipeout, wipe out, hide lines, cover lines, tcircle, circle around text, enclose text, bubble, slot, frame text, rotation, edit text, ddedit, textedit, font
---

## What you will make

Two room labels, centered in their rooms, a note that wraps to its width, then a correction to one of the labels.

## Text height and drawing scale

Text height is in drawing units. In a drawing in millimeters that will be plotted at 1:50, text 2.5 mm tall on paper must be 2.5 × 50 = 125 units tall in the model. On a sheet tab you draw in paper units, so 2.5 there is 2.5 mm on paper.

## Place a centered label

1. Type `DT` and press {{key:Enter}} (or click {{ui:Text}} in the toolbar). The prompt reads `Specify start point of text [Justify]:`.
2. Type `J` and press {{key:Enter}}.
3. At `Enter an option [Left/Center/Right/Middle/TL/MC] <L>:`, type `MC` and press {{key:Enter}}.
4. At `Specify insertion point of text`, click the middle of a room.
5. At `Specify height`, type `250` and press {{key:Enter}}.
6. At `Specify rotation angle of text <0>`, press {{key:Enter}}.
7. At `Enter text`, type `KITCHEN` and press {{key:Enter}}.

The label appears, centered on the point you clicked.

8. Press {{key:Enter}} on the empty `Enter text` prompt to end the command.

## Write a note that wraps

Paragraph text ({{cmd:MTEXT}}) wraps to a width and is typed straight onto the drawing.

1. Type `T` and press {{key:Enter}}, or click {{ui:Paragraph}} in the toolbar.
2. At `Specify first corner`, click where the note's top-left corner goes.
3. To change the height first, type `H`, press {{key:Enter}}, type `250` and press {{key:Enter}}.
4. At `Specify opposite corner [Height/Justify/Line spacing/Rotation/Width]`, click to the right of the first corner. The distance across is the width the text wraps at; how far down you click does not limit it.
5. A box opens over the drawing with the cursor in it. Type `ALL DIMENSIONS ARE IN MILLIMETERS UNLESS NOTED`. The words wrap at the width as you type.
6. Press {{key:Enter}} to start a new paragraph and type `CHECK ON SITE`.
7. Press {{key:Mod+Enter}}, click {{ui:OK}}, or click anywhere outside the box. The note is one object.

The bar above the box changes {{ui:Height}}, {{ui:Line spacing}} (1 is normal, 1.5 is half as much again), {{ui:Width}} (0 = no wrapping) and {{ui:Justify}} while you type. {{key:Esc}} or {{ui:Cancel}} closes it without adding anything.

The options at the second corner: `H` height, `J` justification (`TL` top left … `BR` bottom right: the corner or middle of the box that stays put), `L` line spacing, `R` rotation, `W` a typed width instead of the second corner.

:::note
While the box is open, {{key:Space}} types a space and {{key:Enter}} starts a new paragraph. A saved DWG keeps paragraph text as MTEXT; a DXF R12 has no paragraph text, so each line is saved as its own text.
:::

### Several single lines instead

{{cmd:TEXT}} (`DT`) asks for one line at a time: each {{key:Enter}} starts the next line, 1.667 times the text height lower, and each line is its own object. Press {{key:Enter}} on an empty line to finish.

## Justification options

| Option | The point you click is |
|---|---|
| Left (default) | The left end of the baseline |
| Center | The middle of the baseline |
| Right | The right end of the baseline |
| Middle, MC | The middle of the text, both across and up and down |
| TL | The top-left corner |

To change the justification of text that is there already, use {{cmd:JUSTIFYTEXT}}: the text stays where it is. {{cmd:SCALETEXT}} gives many texts a new height at once, each in its own place.

## Edit text

1. Double-click a text object. It opens in the same box as new paragraph text, with the cursor at the end.
2. Change the words.
3. Press {{key:Mod+Enter}} or click outside the box. The text on the drawing changes; {{key:Esc}} leaves it as it was.

{{cmd:TEXTEDIT}} (`ED`) does the same: pick one text after another, and press {{key:Enter}} when done.

Select a text to change it in the right panel instead: {{ui:Text}}, {{ui:Height}}, {{ui:Wrap width}} (0 = no wrapping), {{ui:Line spacing}}, {{ui:Rotation}}, the X and Y position and {{ui:Justify}}. The {{ui:Justify}} list also offers Bottom left, which text from other programs sometimes uses.

## Formatting inside paragraph text from other programs

Paragraph text in a DWG or DXF can carry codes inside it: colors per word, bold and italic, underline, overline and strikethrough, stacked fractions such as 1/2, and a different height for a word. CadCraft keeps those codes, draws them (on screen and in a plotted PDF) and saves them back unchanged.

When you edit such a text (double-click, {{cmd:TEXTEDIT}}, the Text field of the right panel, or {{cmd:FIND}} with Replace), you edit its plain words. A word you type goes into the run next to it and takes its color and style; the other codes stay where they are. If you retype a stacked fraction's numbers, that fraction becomes plain text. Setting the whole text from the Text field keeps the codes only where it can tell which words stayed.

Font names (`\F`) are kept and saved, but everything is drawn in the one Helvetica-style font. There is no toolbar for typing codes yet.

## Point at something: multileaders

{{ui:Leader}} in the {{ui:Annotate}} group ({{cmd:MLEADER}}, `MLD`) draws an arrow, a leader line, a short landing and a note, as one object.

1. Click {{ui:Leader}}. At `Specify leader arrowhead location`, click what the note is about.
2. At `Specify leader landing location`, click where the note goes. The landing turns toward the side you clicked.
3. Type the note in the box that opens, and press {{key:Mod+Enter}}.

`A` and `L` at the first question set the arrowhead size and the landing length; the text height comes from the {{ui:Text height}} for new dimensions, times {{ui:Overall scale}}. Double-click a multileader to change its words. Grips move the arrowhead and the landing; the note follows the landing. In {{ui:Properties}}: {{ui:Text}}, {{ui:Height}}, {{ui:Wrap width}}, {{ui:Arrowhead size}} and {{ui:Landing distance}}.

:::note
### A simple leader: LEADER

{{ui:Simple leader}} in the {{ui:Annotate}} group ({{cmd:LEADER}}, `LEAD`) draws a leader line with an arrowhead and a note, and no landing. Click where the arrowhead goes, click each bend and the last point, press {{key:Enter}}, then type the note and press {{key:Ctrl}}+{{key:Enter}} (an empty note makes a leader with no note). The note sits beside the last point, on the side the last segment runs toward. Before the note, `Format` asks for the arrowhead (`Arrow` or `None`) and the line (`Straight` or `Spline`, a smooth curve through your points), and `Undo` takes back the last point.

A leader is the same kind of object as a multileader with no landing and no style: select it to see a grip at each point (moving the last one carries the note), and the Properties panel shows its arrow size and the note's height, taken from the dimension style as a dimension takes them. DXF cannot hold a multileader, so a DXF file gets the lines, arrowhead and text it draws. A spline leader is written to DWG the same way, as what it draws.

### Multileader styles: MLEADERSTYLE

{{cmd:MLEADERSTYLE}} (`MLS`) opens the style manager. It lists the drawing's styles (`Standard` is always there and follows the dimension style, so it cannot be changed, renamed or deleted), marks the current one, and draws a sample multileader in the highlighted style. {{ui:New…}} starts from the style you pick and asks for a name; {{ui:Modify…}} opens the style's fields in a second pane of the same dialog: arrowhead, arrow size, landing on or off and its length, gap to the note, text style, text height, content (text, a block, or none; for a block its name), most points (2 to 10 or no limit), line color, linetype and lineweight. {{ui:OK}} changes the style and every multileader that uses it in one undo step. {{ui:Set current}} makes new multileaders use it; a style that is current, or that multileaders use, cannot be deleted (the dialog says which).

A multileader carries its style's name, and the Properties panel has a {{ui:Multileader style}} row to change it. A size you change by hand on one multileader (in the panel) stays as that multileader's own when the style changes later; picking a style in the row sets all its sizes again. Drawings made before the styles open with `Standard` only and look exactly as they did. In DWG the styles, the current style and each multileader's style are saved and come back; in DXF the styles and the current style come back, but each multileader is written as what it draws, so which style it had is not kept. {{ui:Content from a drawing}} lists another drawing's multileader styles and brings the ones you tick.

A named style's sizes are paper sizes times the {{ui:Overall scale}} of the dimension style, the way multileaders have always taken them. The arrowhead kinds drawn are the closed filled arrow, open, a dot, a small dot and none; the other dimension arrowhead kinds draw as the closed arrow. Other programs get the arrow size and landing as numbers, not the arrowhead kind.

Multileaders save as real multileaders in DWG. DXF has no multileader in R12 or 2000, so there they are saved as the lines, arrowhead and text they draw.
:::

## Mark changes with a revision cloud

{{ui:Annotate}} › {{ui:More}} › {{ui:Revision cloud}} ({{cmd:REVCLOUD}}, `RC`) draws a cloud of arcs round what changed. The history shows the arc length and the type it will use.

- **Rectangular** (the first time): click two corners.
- `P` **Polygonal**: click the corners, {{key:Enter}} closes the cloud.
- `F` **Freehand**: click where it starts and move the pointer round the area without clicking; an arc is added every arc length. Click or press {{key:Enter}} to close it.
- `O` **Object**: pick a closed polyline, circle or ellipse (or a line, arc or open polyline); it becomes the cloud. `Reverse direction?` `Y` turns the arcs inward.
- `A` **Arc length**: the length of each arc. Choose one that suits the plot scale.

The cloud is a closed polyline of arcs, so it saves in every format.

## Find and replace words

{{ui:Edit}} › {{ui:More}} › {{ui:Find and replace}} ({{cmd:FIND}}) looks through text, the values of block attributes and dimension text on the open tab (or only in the selected objects).

1. Type the words in {{ui:Find}}. The list shows each place they are, and the count.
2. Choose {{ui:Match case}}, {{ui:Whole words only}} or {{ui:Use wildcards (* and ?)}} if you need them, and untick what not to look in.
3. Click {{ui:Select found}} to select those objects, or type the new words in {{ui:Replace with}} (the list shows what each becomes) and click {{ui:Replace all}}. One {{key:Mod+Z}} undoes every replacement.

A dimension's measured value is not text, so it is never replaced: in `<> TYP.`, only `TYP.` can be.

## Hide the lines behind a label

1. Select the texts, type {{cmd:TEXTMASK}} and press {{key:Enter}}.
2. `B` paints the drawing's background behind them; `C` asks for a color number. `O` takes the mask away.
3. `Border offset factor`: {{key:Enter}} keeps 1.5, half a text height round the text.

The mask covers lines under the text, on screen and when you plot. DWG 2004 or later and DXF 2000 keep it; the 2000 DWG format and DXF R12 cannot, and the save says so.

## Hide what is under a note with a wipeout

A wipeout is a blank area that hides the lines, hatches and text under it, so a note, a symbol or a detail can sit on busy linework. It hides on screen, in plots and in PDF, in the draw order: objects drawn before it are covered, objects drawn after it show over it. {{cmd:DRAWORDER}} moves it up or down like any object.

1. Type {{cmd:WIPEOUT}} and press {{key:Enter}}, click the corners, and press {{key:Enter}} to close it.
2. `Polyline` turns a closed polyline into a wipeout (arcs become short straight sides) and asks whether to erase the polyline.
3. `Frames` chooses what shows of its outline: `Shown and plotted`, `Shown only` (on screen, not on paper) or `Hidden`. This is a setting of the drawing, saved with it. With the frames hidden, click inside a wipeout to select it.

Its corners are grips: drag one to move it, and add or remove a corner from the grip menu as for a polyline. Move, Copy, Rotate, Scale, Mirror, Erase, layers and Match properties work as on a polyline. A wipeout inside a block hides what is under the block wherever it is placed. Wipeouts from DWG and DXF files hide what is under them as they do in the other program, and DWG and DXF 2000 and later save them back with their outline and place in the draw order and the frames setting; DXF R12 has no wipeout, so it saves the outline as a closed polyline and the save says so. Fills off ({{cmd:FILL}}) leaves wipeouts as they are.

## Put a circle, slot or rectangle round texts

{{cmd:TCIRCLE}} draws a frame round each selected text, for item numbers in bubbles, tags and boxed labels.

1. Select the texts, type {{cmd:TCIRCLE}} and press {{key:Enter}}. Single-line text, paragraph text and attribute definitions are framed; other objects are ignored and counted.
2. `Offset factor`: the gap round the text as a share of its height, 0 to 5. {{key:Enter}} keeps 0.35, or the factor you used last.
3. `C` circles, `S` slots (a rectangle with half-round ends on its short sides), `R` rectangles. {{key:Enter}} draws circles.
4. `V` sizes each frame to its own text. `C` makes them all the size of the largest; for slots and rectangles it then asks what to keep the same: `W` width, `H` height or `B` both.

The gap is measured from the box of the text: capital height and the lines under it. Letters that drop below the line, such as g and y, reach into the gap. A frame turns with its text and goes round the lines of paragraph text, not the empty part of its wrap width.

The frames are ordinary circles and polylines on the layer of their text, with the layer's color and line type, and one {{key:Mod+Z}} removes them all. They do not follow the text: after you change a text, erase its frame and run the command again. Text inside a block is not framed. Texts with no words or no height are skipped.

## Font

All text is drawn in a Helvetica-style font, on screen and in PDFs. Text from opened drawings keeps its words, height and position, but not its original font (the name of a font inside paragraph text is kept in the file, see above).

In plotted PDFs, text in any European script, Cyrillic or Greek prints as itself (the PDF carries the letters it needs, and you can still select and search the text). Chinese, Japanese and Korean text prints as itself too (the plot fetches a larger font the first time it is needed). Arabic, Persian, Urdu and Hebrew text prints as itself as well (see the next section). Characters no font has a letter for print as "?", and the history says how many there were.

## Right-to-left text: Arabic, Persian, Urdu, Hebrew

Type the text as you would anywhere else: {{cmd:TEXT}} and {{cmd:MTEXT}} draw each line in reading order. A line whose first letter is Arabic or Hebrew reads right to left; numbers and Latin words inside it keep their own left-to-right order, and Arabic-script letters are joined. A line that starts with a Latin letter stays left to right with the right-to-left words in place inside it. Each paragraph of a multi-line text has its own direction, and a wrapped paragraph keeps it on every line.

The text is stored as you typed it, so DWG and DXF files exchange it with other programs unchanged. The insertion point and the justification ({{ui:Left}}, {{ui:Center}}, {{ui:Right}}) mean the same side as for any text: a right-to-left note that should hang from its right end wants {{ui:Right}}.

On screen the letters come from your system's fonts. In a plotted PDF, Hebrew uses the same embedded font as Latin text; Arabic-script text makes the plot fetch one more font (under 1 MB, once), and the whole PDF then prints in that font. That font has no shape of its own for three Urdu characters (heh goal, yeh barree and the Urdu full stop): they print in the nearest Arabic letter's shape. A drawing that has both Arabic-script and Chinese, Japanese or Korean text prints one of the two as "?", because a plot carries one font. Text in a loaded SHX font is ordered and joined when the font holds the letters at their Unicode places; for old fonts whose letters are already shaped, use {{ui:Reverse}} in {{cmd:SHXFONTS}} as before.

## Common mistakes

- **The text is too small to see.** The height is in drawing units. In a large drawing, use a large height (see above), or zoom in.
- **The command ended after one line.** You pressed {{key:Enter}} on an empty line in {{cmd:TEXT}}. Start it again, or use paragraph text (`T`), where {{key:Enter}} starts a new paragraph.
- **`T` opened a box instead of asking for a line.** As in AutoCAD, `T` is paragraph text ({{cmd:MTEXT}}); single-line text is `DT`.
- **The text wraps in a different place in AutoCAD.** CadCraft wraps with Helvetica widths; another font can fit a word more or less on a line.
- **Text in a mirrored copy.** It is placed mirrored but stays readable left to right.
