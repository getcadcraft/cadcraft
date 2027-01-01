---
title: Units, paper sizes and scales
summary: What drawing units mean in CadCraft, the paper sizes for sheets and plots, every standard scale, and how text and dimension sizes relate to the plot scale.
section: reference
order: 40
keywords: units, us survey feet, us survey foot, us ft, millimeters, inches, feet, feet and inches, architectural, engineering, fractional, fractions, lunits, length format, precision, meters, paper size, a3, a1, arch d, ansi, tabloid, letter, scale, 1:100, 1/4 inch, architectural scale, engineering scale, insunits
---

## Drawing units

You draw at full size, in drawing units. What one unit stands for is the drawing's **Units** setting:

1. Press {{key:Esc}} so nothing is selected, on the {{ui:Model}} tab.
2. In {{ui:Current settings}}, choose {{ui:Units}}: {{ui:Unitless}}, {{ui:Millimeters}}, {{ui:Centimeters}}, {{ui:Meters}}, {{ui:Inches}}, {{ui:Feet}} or {{ui:US survey feet}}.

Dimensions can write their lengths in millimeters, centimeters, meters or kilometers whatever the drawing unit: see [Dimensions in mm, cm, m or km](topic:dimension-settings#dimensions-in-mm-cm-m-or-km).

Changing the units resizes nothing. It changes how scales are read on sheets and in plots, and which scales are offered. A drawing opened from a DWG or DXF keeps the units stored in the file; the {{ui:Drawing}} section of the left panel shows them.

A {{ui:Unitless}} drawing is treated as being in the paper's unit: millimeters on ISO paper, inches on US paper.

### US survey feet

The US survey foot is exactly 1200/3937 m, about 2 parts in a million longer than the international foot (0.3048 m). Survey and state-plane drawings in the United States are often in it.

- Choose {{ui:US survey feet}} in {{ui:Units}}. To start new drawings in it, star {{ui:US ft}} under Settings › General › Units.
- DWG and DXF files keep it (`$INSUNITS` 21), so it opens again as US survey feet.
- {{cmd:INSERT}} a file, {{cmd:XATTACH}} and paste convert between US survey feet, feet and metric: a 1000 m line comes in as 3280.833 US ft (not 3280.840).
- {{cmd:DIST}}, {{cmd:AREA}} and {{cmd:MEASUREGEOM}} write `US ft` and `sq US ft` after the numbers (in model space, with a decimal, fractional or scientific length format).
- Typed lengths keep their own units: `10 US ft` is 10, and `10ft` is 10 international feet (9.99998).

Changing {{ui:Units}} does not convert what is already drawn.

Some add-ons do not yet take US survey feet into account: check the lengths an add-on reports or draws in such a drawing before you rely on them.

## Feet and inches, and fractions

How lengths are **written and typed** is a separate setting, the length format. It changes no geometry, only how numbers look and what you can type.

1. Press {{key:Esc}} so nothing is selected, on the {{ui:Model}} tab.
2. In {{ui:Current settings}}, choose {{ui:Length format}}: {{ui:Decimal}} (`150.5`), {{ui:Architectural}} (`12'-6 1/2"`), {{ui:Engineering}} (`12'-6.5"`), {{ui:Fractional}} (`150 1/2`) or {{ui:Scientific}} (`1.505E+02`).
3. Choose {{ui:Precision}}: decimal places, or the smallest fraction (1/16 is the usual choice for architectural).

Or type {{cmd:UNITS}} (`UN`) and answer its two questions.

The length format never changes angles. Next to a length, the status bar still shows the angle in degrees (for example `< 17.6126°`): that is correct. To show angles as degrees, minutes and seconds or as bearings, type {{cmd:AUNITS}}.

With {{ui:Architectural}} or {{ui:Engineering}}, one drawing unit is one inch, as in AutoCAD: set {{ui:Units}} to {{ui:Inches}} too. You can then type lengths in feet and inches anywhere a length is asked for, and in the {{ui:Properties}} boxes:

| You type | Means |
|---|---|
| `12'6"` or `12'-6"` | 12 feet 6 inches (150) |
| `12'6-1/2"`, `12'6 1/2"`, `4 1/2"` | 12 feet 6½ inches, 4½ inches. In an {{ui:Architectural}} or {{ui:Fractional}} drawing, a {{key:Space}} right after a whole number at a length or point prompt waits for the fraction: type `1/2`, then {{key:Space}} or {{key:Enter}}. {{key:Space}} straight after the number sends the whole number, as before. The hyphen form `4-1/2"` works in every format. |
| `12'` | 12 feet |
| `6"` or `6` | 6 inches: a plain number is inches |
| `1/2`, `6-1/2` | fractions work in any format |

Points take the same lengths: `@12'6",0` or `@10'<90`. Angles stay in degrees.

The format shows in the history ({{cmd:DIST}}, {{cmd:ID}}, {{cmd:LIST}}, {{cmd:AREA}}: areas as square inches and square feet), in {{ui:Properties}}, in the coordinates on the status bar, and in **new dimensions**. Sheets keep their paper units (millimeters or inches) as decimals.

:::note
The length format is saved in DWG and DXF files, and each dimension keeps its own: a saved drawing opens again as you left it.
:::

## Paper sizes

Sheets and model plots use these sizes, in either orientation:

| Paper | Size | Unit on the sheet |
|---|---|---|
| ISO A4 | 297 × 210 mm | millimeters |
| ISO A3 | 420 × 297 mm | millimeters |
| ISO A2 | 594 × 420 mm | millimeters |
| ISO A1 | 841 × 594 mm | millimeters |
| ISO A0 | 1189 × 841 mm | millimeters |
| Letter | 11 × 8.5 in | inches |
| Legal | 14 × 8.5 in | inches |
| Tabloid / ANSI B | 17 × 11 in | inches |
| ANSI C | 22 × 17 in | inches |
| ANSI D | 34 × 22 in | inches |
| ARCH C | 24 × 18 in | inches |
| ARCH D | 36 × 24 in | inches |
| ARCH E | 48 × 36 in | inches |

New sheets start on ISO A3 for metric and unitless drawings, and on Tabloid for drawings in inches or feet (US survey feet too). Model plots start on ISO A4 or Letter the same way, then remember your last choice. Sheets from opened files keep their own size, shown as "Custom" when it is not one of these.

## Scales

A scale `1:n` means one unit on paper shows n of the same unit in the model, so 1:100 shows 1 m of building as 10 mm of paper. CadCraft works this out from the drawing units and the paper's unit.

**Metric scales**, offered for every drawing: 10:1, 5:1, 2:1, 1:1, 1:2, 1:5, 1:10, 1:20, 1:25, 1:50, 1:100, 1:200, 1:250, 1:500, 1:1000, 1:1250, 1:2000, 1:2500, 1:5000, 1:10000.

**Architectural scales**, offered when the units are inches, feet or US survey feet: 3" = 1'-0", 1-1/2" = 1'-0", 1" = 1'-0", 3/4" = 1'-0", 1/2" = 1'-0", 3/8" = 1'-0", 1/4" = 1'-0", 3/16" = 1'-0", 1/8" = 1'-0", 3/32" = 1'-0", 1/16" = 1'-0".

**Engineering scales**, offered when the units are inches, feet or US survey feet: 1" = 10', 1" = 20', 1" = 30', 1" = 40', 1" = 50', 1" = 100'.

**Your own scales.** Type `SCALELISTEDIT` (or `SCALELIST`) to add a scale of your own, such as 1:75 or a site scale of 2 paper : 300 drawing. `Add` asks for a name, then the paper units and the drawing units (a name like `1:75` offers its own numbers; press {{key:Enter}} to take them). `Edit`, `Delete`, `List` and `Reset` work on the same list; `Reset` goes back to the standard list. Your scales appear after the standard ones in the viewport scale list of Properties and in the {{ui:Plot to PDF}} dialog, a viewport at that scale reads with its name, and they are saved in the drawing (DWG and DXF 2000) as the drawing's scale list. A drawing opened from another program brings its list in; scales it has that match a standard one are not shown twice.

When a viewport is aimed with {{ui:Show the whole model}} or {{ui:Pick a window on the model…}}, CadCraft picks the largest standard scale that fits. {{ui:Fit the whole model}} sets an exact scale instead, which reads as a plain ratio.

## Sizes on paper and in the model

Text and dimension sizes are in the units of the space you draw in.

| You want on paper | Drawn on a sheet | Drawn in the model at 1:50 (mm drawing) | Drawn in the model at 1/4" = 1'-0" (inch drawing) |
|---|---|---|---|
| 2.5 mm text | 2.5 | 125 | — |
| 3/32" text | 0.09375 | — | 4.5 |

For dimensions, keep the sizes as paper sizes and set the overall scale ({{cmd:DIMSCALE}}) to the plot scale: 50 for 1:50, 48 for 1/4" = 1'-0". See [Set dimension sizes](topic:dimension-settings).

## Annotate by scale

Draw the model at full size and let CadCraft do the sums above for you.

0. To make every new text or dimension annotative, tick {{ui:Annotative}} on its text style (`STYLE`) or dimension style (`DIMSTYLE`) once.
1. Select the text or the dimensions that should keep their size on paper. In Properties tick {{ui:Annotative}}. {{ui:Size on paper}} then reads, for example, `2.5 mm at 1:50`.
2. Type {{cmd:ANNOSCALE}} and the scale the drawing will be printed at, such as `1:100`.

Every annotative text and dimension is resized so it prints at the same size at the new scale: 2.5 mm text is 125 tall in a millimeter drawing at 1:50 and 250 tall at 1:100. A paragraph's width changes with it; a dimension's text, arrows and gaps change together (its overall scale). It is one undo step, and objects that are not annotative are never changed.

The setting is saved in DWG and DXF: other programs read the annotative flag, and CadCraft also keeps the scale each object is sized for.

If your office sets paper heights in the Default Policies add-on (Settings › Global › Default Policies › Annotation sizes on paper), {{cmd:ANNOSCALE}} also sets the height new text starts with to the office's height for notes at that scale. See [Default Policies](topic:default-policies).

### One object at several scales

A sheet often shows the same plan at 1:100 and a part of it at 1:50. Give the notes and dimensions both scales and each viewport shows them at their paper size:

1. Select the annotative text and dimensions and type `OBJECTSCALE`.
2. Choose `Add` and type the scale, for example `1:50`. (`Current scale` adds the drawing's annotation scale; `List` shows what each object keeps; `Delete` takes one off.)

A viewport whose scale is in an object's list shows it at the size for that scale: 2.5 mm text is drawn 250 tall through a 1:100 viewport and 125 tall through a 1:50 one, on screen and in the plot. The object stays where it is; only its size differs. In a viewport at a scale that is not in the list the object shows at the size it has, until you type `ANNOALLVISIBLE` and choose `OFF`: then it is left out there. {{cmd:ANNOSCALE}} resizes the objects that list the new scale and leaves the others as they are.

The lists are saved in DWG and DXF as CadCraft's own data. Another program sees each object as annotative, at the one scale it is sized for. The ANNOALLVISIBLE switch is not kept in the file.

## Line weights and linetypes

A layer, or an object, can have a **lineweight** (0.05 to 2.11 mm) and a **linetype** (dashed, hidden, center, phantom, dot…). Set them in the right panel: with nothing selected, {{ui:Linetype}} and {{ui:Lineweight}} under {{ui:Current settings}} are what new objects get ({{ui:By layer}} to follow their layer), and the two under {{ui:Layer …}} are the current layer's own. With objects selected, the same two rows and {{ui:Linetype scale}} change those objects. The commands are {{cmd:LINETYPE}} (`LT`), {{cmd:LWEIGHT}} (`LW`) and {{cmd:LTSCALE}} (`LTS`).

Linetypes show on screen and in plots. Their dashes are in drawing units: a metric drawing uses the ISO sizes (DASHED: 12.7 mm dashes), an inch drawing the inch ones (0.5"). If the dashes look too small or too large, change the drawing's {{ui:Linetype scale}} (LTSCALE): every dash and gap is multiplied by it; an object's own scale multiplies it again. Type `CELTSCALE` and a number to give new objects a scale of their own. A pattern too fine to see at all is drawn as a solid line.

### Linetypes with text and shapes

A linetype can carry letters or shapes in its gaps: a fence with X marks, a gas line with the letters GAS. They are drawn on screen and in plots at the linetype scale, turned with the line, and letters stay upright (never upside down). When linetype generation is on for a polyline the pattern runs round its corners; when it is off it starts again on each segment.

Type {{cmd:LINETYPE}} to open the {{ui:Linetype manager}}: the list shows each linetype's name, description and a drawn preview. {{ui:Add ready set}} adds our own set: fence, gas, hot water, cold water, drain, power, data and property line (inch sizes, or metric in a metric drawing). {{ui:Load…}} reads a `.lin` file and lists its linetypes so you can tick which to bring in; a line that cannot be read is reported with its line number and the rest still load. {{ui:New…}} makes a linetype from typed dashes (a gap is a negative number) and, if you like, some text with its style, size and {{ui:Keep the text upright}}. {{ui:Delete}} removes a linetype of the drawing only when no object or layer uses it, and says how many do. {{ui:Save to file…}} writes the drawing's own linetypes to a `.lin` file. {{ui:Make current}} (or a double click) sets the linetype new objects get. Each change is one undo step. `-LINETYPE` asks at the command line, for scripts.

A linetype that names a shape file the drawing does not have is drawn with dashes only, and the command line names the missing file once. The letters and shapes are kept when you save as DWG or DXF 2000 to 2018. Shapes from compiled shape files other than the standard set need the file loaded as a font. There is no editor for shapes.

Lineweights print in plots, in mm on the paper whatever the scale. Lines with the {{ui:Default}} lineweight use the pen width chosen in the {{ui:Plot to PDF}} dialog (0.13 to 0.70 mm; 0.25 mm to start with); a lineweight of 0 prints as the thinnest line. On screen every line is one pixel wide until you press {{ui:LWT}} in the status bar (or type {{cmd:LWDISPLAY}}): then a lineweight above 0.25 mm draws wider (0.5 mm = 5 pixels) in the model, and at its true width on the paper on a sheet. The choice is kept in this browser and with the drawing.

To tell thin lineweights apart on screen (0.13, 0.18 and 0.25 mm are all one pixel to start with), open Settings and raise {{ui:Lineweight display scale}} under {{ui:Lineweights on screen}} above 100%. It changes only how the Model tab looks while {{ui:LWT}} is on: sheets and plots keep their true widths, and the drawing's lineweights are not changed. The scale is kept in this browser.

## The office standard

An office can keep its paper text heights, layers, title block fields and templates in one record, the office standard. CadCraft reads it in this order: the drawing's own record (set with {{cmd:OFFICESTANDARD}} › `Import`, kept in the file), your team's shared standard, then your Default Policies. Annotative text and dimensions take their paper height from it at the annotation scale. An empty standard changes nothing. {{cmd:OFFICESTANDARD}} › `Layers` adds the office layers a drawing lacks.

