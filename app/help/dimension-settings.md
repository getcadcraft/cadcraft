---
title: Set dimension sizes, decimals and scale
summary: Choose text height, arrow size, decimals and overall scale for new dimensions, change existing ones, and understand how dimension styles work in CadCraft.
section: tasks
order: 100
keywords: dimension style, dimstyle, dimscale, dimtxt, dimasz, dimdec, dimgap, dimexe, dimexo, overall scale, decimals, arrow size, annotation scale, dimtextunit, units in the text, mm, cm, m, km, millimetres, metres, dimlfac, dimpost, millimeters, meters
---

## What you will learn

How big dimension text and arrows are, how to set them for a drawing plotted at 1:50 or 1:100, and how to change dimensions you already made.

## How dimension sizes work

Every dimension carries its own set of sizes: text height, arrow size, decimals, the gap round the text, how far extension lines run past the dimension line and how far they start from the object. The defaults are close to the common ISO style:

| Setting | Default | Command |
|---|---|---|
| Text height | 2.5 | {{cmd:DIMTXT}} |
| Arrow size | 2.5 | {{cmd:DIMASZ}} |
| Decimals | 2 (trailing zeros dropped) | {{cmd:DIMDEC}} |
| Gap round the text | 0.625 | {{cmd:DIMGAP}} |
| Extension past the dimension line | 1.25 | {{cmd:DIMEXE}} |
| Offset from the object | 0.625 | {{cmd:DIMEXO}} |
| Fixed length extension lines | off, 1 | {{cmd:DIMFXLON}}, {{cmd:DIMFXL}} |
| Overall scale | 1 | {{cmd:DIMSCALE}} |

**Fixed length extension lines.** Switched on, every extension line has the same length, counted from the dimension line back toward the object, instead of starting at the offset. The part past the dimension line ({{cmd:DIMEXE}}) is added, the length is multiplied by the overall scale, and a line never runs back past the object it belongs to. It applies to linear, aligned, angular and arc length dimensions. Set it in a dimension style (the Lines section of {{cmd:DIMSTYLE}}), for one dimension in {{ui:Properties}} ({{ui:Fixed length extension lines}} and {{ui:Extension line length}}), or for new dimensions with {{cmd:DIMFXLON}} and {{cmd:DIMFXL}}. DWG files keep it as the dimension style variables DIMFXLON and DIMFXL (and as overrides on a dimension); DXF files keep them in the same way. DWG 2000 and DXF R12 have no place for these two settings in a style record, so there the dimensions that use the style carry them.

Every size is multiplied by the **overall scale**. Set the sizes as you want them on paper (2.5 mm text), and set the overall scale to the plot scale (50 for 1:50). The text is then 2.5 × 50 = 125 drawing units tall, which plots at 2.5 mm.

:::note
Named dimension styles are managed with {{cmd:DIMSTYLE}}: see the section below. Each dimension also keeps the settings it was made with, so you can still change one dimension alone in {{ui:Properties}}.
:::

## Set the sizes for new dimensions

Either way below changes only dimensions you make afterwards.

### In the Current settings panel

1. Press {{key:Esc}} so nothing is selected. On the {{ui:Model}} tab the right panel reads {{ui:Current settings}}.
2. Scroll down the panel to {{ui:New dimensions}}, past the layer, color, units and {{ui:Layer 0}} rows (on a small screen
   it starts below the bottom edge). Click in {{ui:Overall scale}}, type `50` and press {{key:Enter}}.
3. Set {{ui:Text height}}, {{ui:Arrow size}} and {{ui:Decimals}} the same way if you want other values.

The status bar confirms each one, for example "Overall scale for new dimensions: 50".

### At the command line

1. Type `DIMSCALE` and press {{key:Enter}}.
2. At `Enter new value for DIMSCALE <1>`, type `50` and press {{key:Enter}}.

The history confirms "DIMSCALE = 50. New dimensions use it; select existing ones to change theirs." {{cmd:DIMTXT}}, {{cmd:DIMASZ}}, {{cmd:DIMDEC}}, {{cmd:DIMGAP}}, {{cmd:DIMEXE}} and {{cmd:DIMEXO}} work the same way. Press {{key:Enter}} at the prompt to keep the current value. `DIMCEN` sets the size of center marks (above 0 a cross only, below 0 a cross with center lines, 0 none), unless the Mechanical page has its own center mark settings.

### Feet and inches in dimensions

New dimensions use the drawing's length format: set it with {{ui:Length format}} in {{ui:Current settings}} or {{cmd:UNITS}} (see [Feet and inches](topic:units-papers-scales#feet-and-inches-and-fractions)), and the next dimension reads `12'-6 1/2"`. {{cmd:DIMLUNIT}} sets only the dimensions' format (2 decimal, 3 engineering, 4 architectural, 5 fractional). For a dimension you already made, select it and choose {{ui:Format}} in {{ui:Properties}}; with a fractional format, its {{ui:Fraction}} box takes the power of two (4 = 1/16).

## Dimensions in mm, cm, m or km

A dimension measures in drawing units. It can write that length in millimeters, centimeters, meters or kilometers instead, with the unit after the number: a 1250 mm wall reads `1250 mm`, `125 cm`, `1.25 m` or `0.00125 km`.

1. Set the drawing's {{ui:Units}} in {{ui:Current settings}} first (see [Units, paper sizes and scales](topic:units-papers-scales#drawing-units)), so CadCraft knows what one drawing unit is. A unitless drawing is read as millimeters, and {{cmd:DIMTEXTUNIT}} says so.
2. For new dimensions: press {{key:Esc}} so nothing is selected, and under {{ui:New dimensions}} choose {{ui:Units in the text}}: {{ui:Drawing units}}, `mm`, `cm`, `m` or `km`.
3. For dimensions you already made: select them, and in {{ui:Properties}} › {{ui:Primary units}} choose {{ui:Units in the text}}.

Or type {{cmd:DIMTEXTUNIT}} (`DTU`) and answer `D`, `MM`, `CM`, `M` or `KM`: with dimensions selected it changes them (one undo step), with nothing selected it sets new dimensions.

{{ui:Decimals}} ({{cmd:DIMDEC}}) still sets how many decimal places show: with meters and 3 decimals, 1234 mm reads `1.234 m`. The text is written as a decimal number. On a sheet, dimensions measure in the sheet's paper unit (millimeters or inches).

A saved DWG or DXF keeps the choice as the dimension's measurement scale (DIMLFAC) and a suffix (DIMPOST, ` m`), so other programs show the same text. If you change the drawing's {{ui:Units}} later, dimensions written in mm, cm, m or km are refitted, so they keep saying the right length. {{ui:Set by hand (scale or suffix)}} means the dimension's {{ui:Measurement scale}} or suffix was set some other way; choose a unit to replace them.

## Change dimensions you already made

1. Click one dimension. The right panel's heading reads {{ui:Dimension}}.
2. The settings are in sections; scroll down the panel to reach the later ones:
   - {{ui:General}}: {{ui:Dimension style}}
   - {{ui:Geometry}}: {{ui:Kind}} and {{ui:Measurement}} (read only)
   - {{ui:Text}}: {{ui:Text override}} and {{ui:Text height}}
   - {{ui:Lines and arrows}}: {{ui:Arrow size}}
   - {{ui:Fit}}: {{ui:Overall scale}}
   - {{ui:Primary units}}: {{ui:Decimals}}
3. Type a new value and press {{key:Enter}}.

The dimension redraws at once. For angular dimensions, {{ui:Decimals (°)}} sets the decimals of the angle.

:::note
With several dimensions selected, the panel shows the rows they share, and a value that differs between them reads {{ui:Varies}}. A value you type changes every selected dimension in one step, so one {{key:Mod+Z}} puts them all back.
:::

## Dimensions from opened drawings

A dimension from an opened DWG or DXF is shown exactly as the other program drew it. Its panel says "Shown as the program that made it drew it. Change it and CadCraft draws it again in its own style." As soon as you change any value, move a grip, or move the dimension, CadCraft redraws it with its own arrowheads and font, using the sizes it read from the file.

Some dimensions can only be read as drawn, not as editable dimensions; the panel then shows "Drawn from" and a block name, and the "About this file" box counts them.

## Common mistakes

- **Changing DIMSCALE did not change anything on screen.** The setting is for new dimensions. Select existing ones and change {{ui:Overall scale}} in the panel.
- **Decimals show fewer digits than set.** Trailing zeros are dropped: 2 decimals show `1250` and `1250.5`, not `1250.00`.
- **Text is the right height on paper in a viewport but wrong in a model plot.** The overall scale must match the scale you plot at. Plotting at Fit to paper gives an odd scale; choose a standard scale in the plot dialog.
- **Units such as mm or m in the text.** Choose {{ui:Units in the text}} (see [Dimensions in mm, cm, m or km](topic:dimension-settings#dimensions-in-mm-cm-m-or-km)). For any other word after the number, type it in an override: `<> TYP.`.

## Named dimension styles

Type `DIMSTYLE` (`D`) to open the {{ui:Dimension style manager}}. It lists the drawing's styles, how many dimensions use each, and which one is current. **Standard** is always there.

- {{ui:Set current}}: new dimensions use that style's settings and carry its name.
- {{ui:New…}}: a new style that starts as a copy of one you choose.
- {{ui:Modify…}}: the same fields as the dimension section of {{ui:Properties}} (lines and arrows, text, fit, units, alternate units, tolerances). Press {{ui:OK}} and the style changes **and every dimension that uses it changes with it**, setting by setting. A setting you changed on one dimension alone stays as it is unless the style changed that setting.
- {{ui:Rename…}} and {{ui:Delete}}: Standard can't be renamed or deleted, nor can the current style or one that dimensions use.
- {{ui:Compare…}}: what differs between two styles.
- {{ui:Mechanical…}}: how chamfer notes are written ({{cmd:CHAMFERNOTE}}): the form (2 x 45°, 2 x 2, C2, length and angle), the multiplier sign (x or ×), on a leader or along the chamfer, the decimals of the note (or the dimensions' own), and whether to ask how many alike and write the count first (4x). These are kept with the drawing and are the same for every style, so they apply to new notes only; **Compare…** shows them. Notes already placed keep their writing.
- The {{ui:Mechanical…}} page also holds the **hole note** (order of count, diameter and depth; the separator; symbols Ø and ↧ or the words DIA and DEEP; the through wording; upper case), the **thread note** (show the pitch of metric coarse threads; depth wording) and the **center mark** (size of the cross, center lines that pass the circle by a length or a share of the radius). Choose whether they are kept with the drawing or with the dimension style you picked in the manager: then each style can word its notes differently. A saved placed note keeps its wording until you press {{ui:Update notes}}; center marks already drawn are not changed. A program that does not know these settings opens the drawing and ignores them.
- {{ui:Apply to selected}}: select dimensions first; they take the style's settings and its name.

`-DIMSTYLE` does the same on the command line: `Restore`, `Save` (the current settings, including what you typed with {{cmd:DIMTXT}} and the others, under a name), `Delete`, `Apply`, `Compare`, `reName`, `List`.

The styles are saved in a DWG or DXF (its dimension style table) and read from the files you open. The *current* style is not saved: a drawing opens with Standard current. Standard keeps its own settings while another style is current.

To bring a dimension style in from another drawing, with its text style, use [Content from a drawing](topic:content-from-a-drawing).

## Annotative dimension styles

In the Dimension Style Manager, tick **Annotative** for a style: every new dimension made in it is annotative, sized for the current annotation scale, and keeps its size on paper (the style's overall scale is multiplied by the annotation scale). A mark **A** shows annotative styles in the list. If dimensions already use the style, you are asked once whether to make them annotative too (one undo step); unticking never changes any dimension. The Properties tick on a dimension stays. The tick of a style is kept in DXF 2000 to 2018 and DWG files, and a drawing that arrives with annotative styles opens with it set. DXF R12 has no place for it: saving in that format leaves the tick out and the save report says so.

## Change dimension text and extension lines

{{cmd:DIMEDIT}} (`DED`) works on the dimensions you select: **Home** puts the text back where the style puts it, **New** types other text (`<>` stands for the measurement), **Rotate** turns the text, **Oblique** slants the extension lines of linear and aligned dimensions to an angle you type (press {{key:Enter}} for none). {{cmd:DIMTEDIT}} moves the text to the **Left**, **Right** or **Center** of the dimension line, or turns it (**Angle**), or sends it **Home**. The text always sits on the dimension line: it can't be dragged to a free place.
