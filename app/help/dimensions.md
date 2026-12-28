---
title: Dimension a plan
summary: Add linear, aligned, angular, radius and diameter dimensions, chain them with Continue and Baseline, and override the text.
section: tasks
order: 90
keywords: chamfer note, chamfer, 2 x 45, CHAMFERNOTE, dimension, dim, dimlinear, dli, dimaligned, dimangular, dimradius, dimdiameter, dimcontinue, dimbaseline, chain, string, annotate, dimension tool, where, find, toolbar, measure, mm, cm, m, km, units, text grip, move dimension text, dimtedit, angular text, text inside arc, dimbreak, break dimension line, dimension through text, rebuild dimensions, dimrebuild, dimrb, exploded dimensions, pdf dimensions, recover dimensions
---

## What you will make

A dimensioned room: overall width and height, a string of dimensions along one wall, an angled wall, a curved corner and an angle.

Before you start, read [Set dimension sizes](topic:dimension-settings) if your drawing is large: dimension text is 2.5 drawing units tall by default, which is tiny in a drawing measured in millimeters. For the steps below, type `DIMSCALE`, press {{key:Enter}}, type `50` and press {{key:Enter}} first.

For a geometric tolerance (a feature control frame) use {{cmd:TOLERANCE}}: see [Geometric tolerances](topic:tolerances).

## Where the dimension tools are

With the CadCraft menu style (the one CadCraft starts with), the dimension tools are in the toolbar above the drawing, in the {{ui:Annotate}} group: {{ui:Linear}}, {{ui:Aligned}}, {{ui:Angle}}, {{ui:Radius}} and {{ui:Diameter}}. The group's {{ui:More}} menu has {{ui:Continue dimension}} and {{ui:Baseline dimension}}. Hold the pointer over a button to see what it does.

- With the {{ui:Drafting classic}} or {{ui:Ribbon}} menu style, open the {{ui:Annotate}} tab: the tools are in its {{ui:Dimensions}} panel. {{ui:Drafting classic}} also has {{ui:Linear}} on the {{ui:Home}} tab, under {{ui:Annotation}}. See [Menus, keys and mouse](topic:menus-keys-and-mouse).
- Or type the command at the command line under the drawing and press {{key:Enter}}: `DLI` (linear), `DAL` (aligned), `DAN` (angular), `DRA` (radius), `DDI` (diameter), `DCO` (continue), `DBA` (baseline).
- On a narrow screen the toolbar is one row: swipe it sideways to reach {{ui:Annotate}}.

To show the lengths in millimeters, centimeters, meters or kilometers, see [Dimensions in mm, cm, m or km](topic:dimension-settings#dimensions-in-mm-cm-m-or-km).

## Draw something to dimension

1. Type `PL` and press {{key:Enter}}.
2. Type `0,0` and press {{key:Enter}}.
3. Type `@6000,0` and press {{key:Enter}}.
4. Type `@1500<60` and press {{key:Enter}}.
5. Type `@0,2700` and press {{key:Enter}}.
6. Type `@-6750,0` and press {{key:Enter}}.
7. Type `C` and press {{key:Enter}}. The outline closes.
8. Type `C` and press {{key:Enter}} to start a circle.
9. Click inside the room, away from the walls, for the center.
10. Type `600` and press {{key:Enter}}. This is a column.
11. Click {{ui:Extents}}.

## Linear: horizontal or vertical

1. Type `DLI` and press {{key:Enter}}.
2. At `Specify first extension line origin`, snap to the lower-left corner (Endpoint) and click.
3. At `Specify second extension line origin`, snap to the lower-right corner and click.
4. Move the crosshair below the room. The dimension follows, horizontal.
5. Click to place the dimension line.

The history says `Dimension text = 6000`.

Where you place the line decides the direction: below or above gives a horizontal dimension, left or right gives a vertical one. To force it, type `H` (horizontal), `V` (vertical) or `R` (rotated, then an angle) before you place it.

:::tip
Press {{key:Enter}} at the first prompt instead of picking a point, then click a line, arc, circle or polyline segment. CadCraft takes both ends for you.
:::

## Continue: a string of dimensions

**Continuous dimensions.** {{cmd:DIMLINEAR}} and {{cmd:DIMALIGNED}} make one dimension at a time. To have them go on, click {{ui:Continuous: off}} at their first prompt or at the dimension line prompt (or type `C`); it reads {{ui:Continuous: on}}. After the first dimension, click the next point, and the next; {{key:Enter}} finishes and `U` takes the last one back. The setting is remembered on this computer until you switch it off the same way.

{{cmd:DIMCONTINUE}} ({{ui:Annotate}} › {{ui:More}} › {{ui:Continue dimension}}, or `DCO`) carries on from the last linear or aligned dimension you made, each new one starting where the last one ended.

1. Type `DLI` and press {{key:Enter}}.
2. Type `0,0` and press {{key:Enter}} for the first origin.
3. Type `2000,0` and press {{key:Enter}} for the second origin.
4. Click below the room to place it.
5. Type `DCO` and press {{key:Enter}}.
6. Type `4500,0` and press {{key:Enter}}. A second dimension follows on from the first, on the same line.
7. Snap to the lower-right corner and click. A third one completes the string.
8. Press {{key:Enter}} to end the command.

:::note
Here the points are typed as absolute coordinates on purpose. An `@` point counts from the last point you gave, and the last point is where you placed the previous dimension line, not the end of the dimension. Absolute points, snaps or a bare distance with {{ui:Ortho}} on are safer in a dimension string.
:::

Type `U` and press {{key:Enter}} to take back the last dimension in the string without leaving the command.

## Baseline: dimensions stacked from one line

{{cmd:DIMBASELINE}} ({{ui:Annotate}} › {{ui:More}} › {{ui:Baseline dimension}}, or `DBA`) measures every new dimension from the first origin of the last one, and stacks each one a step further out.

1. Type `DLI` and press {{key:Enter}}.
2. Snap to the lower-left corner and click.
3. Snap to the upper-left corner and click.
4. Move the crosshair to the left of the room and click. A vertical dimension appears.
5. Type `DBA` and press {{key:Enter}}.
6. Snap to the upper end of the 60-degree wall (Endpoint) and click. A second vertical dimension appears, one step further out than the first.
7. Press {{key:Enter}} to end.

## Aligned: true length of a sloping line

1. Type `DAL` and press {{key:Enter}}.
2. Press {{key:Enter}} to select an object.
3. Click the 60-degree wall.
4. Move outward and click to place.

The text reads 1500: the true length, measured along the wall.

## Radius and diameter

1. Type `DRA` and press {{key:Enter}}.
2. Click the column circle.
3. Move the crosshair. The leader points from the center toward the crosshair.
4. Click to place the text.

The text reads `R600`. {{cmd:DIMDIAMETER}} (`DDI`) does the same with a ⌀ sign and the diameter.

## Angular

The walls here are one polyline, so measure the corner by its vertex. (Between two separate lines, you can click the lines instead.)

1. Type `DAN` and press {{key:Enter}}.
2. At `Select arc, circle or line, or Enter for a vertex`, press {{key:Enter}}.
3. At `Specify angle vertex`, snap to the lower-right corner and click.
4. At `Specify first angle endpoint`, snap to the lower-left corner and click.
5. At `Specify second angle endpoint`, snap to the upper end of the 60-degree wall and click.
6. Move the crosshair inside the room, near the corner, and click.

The text reads `120°`, the inside angle of the corner. Placed on the other side of the corner, the dimension measures the angle on that side instead. Click an arc at the first prompt to dimension the angle it spans, or click two lines to dimension the angle between them.

The angle sits on the middle of the arc, which is broken round it; when the arc is too short for it, the text goes outside. To choose, click the dimension and in {{ui:Properties}} › {{ui:Text}} set {{ui:Angular text}} to {{ui:On the arc}}, {{ui:Outside the arc}} or {{ui:Inside the arc}}. The same setting is in a dimension style ({{cmd:DIMSTYLE}}, {{ui:Modify…}}).

## Move the text with its grip

Every dimension has a grip in the middle of its text, as well as the grips on its points.

1. Click the dimension. Blue grips show on its points and one on its text.
2. Click the grip on the text.
3. Click where the text should go. Snaps and Ortho apply.

The text stays where you put it, and the dimension still measures: its lines and arc are drawn whole under it. On a linear or aligned dimension the grip that moves the dimension line sits at the end of the line; on an angular one it sits along the arc, near its first end.

To put the text back where the style places it, type {{cmd:DIMTEDIT}}, select the dimension and answer `H` (Home). A DWG or DXF file keeps the place: the text is there in other programs, and CadCraft finds it again when the file is opened.

## Change the text

To write your own text, type `T` and press {{key:Enter}} before you place the dimension, then type the text. In your text, `<>` stands for the measured value: `<> TYP.` gives `6000 TYP.`. Press {{key:Enter}} on an empty line to keep the measured value.

To change an existing dimension:

1. Click it.
2. In the right panel, type in {{ui:Text}}. Leave it empty for the measured value.
3. Press {{key:Enter}}.

## Dimensions follow the geometry

A dimension remembers its points. Drag one of its grips, or move, rotate or scale it with the objects it measures, and it measures again. If you stretch the geometry without moving the dimension, the dimension does not follow: it keeps its own points.

Ties between dimensions and objects that another CAD program wrote into a DWG are kept when you save it again as DWG (to the same group of versions: 2000–2004, or 2007 and later), for every dimension that, with the objects it measures, you did not change. The save says how many were not kept. A DXF save does not carry the ties of a drawing opened from a DWG.

## Break a dimension where it crosses something

A dimension or extension line that runs through a note is hard to read. {{cmd:DIMBREAK}} leaves a gap there.

1. Type {{cmd:DIMBREAK}}, click the dimensions to break and press {{key:Enter}}. With the CadCraft menu style you can also choose {{ui:Annotate}} › {{ui:More}} › {{ui:Break dimension lines}}.
2. Press {{key:Enter}} again for {{ui:Auto}}.

{{ui:Auto}} breaks the dimension at lines, arcs and other objects that cross it, and at text: single-line and paragraph text, turned or not, the text of another dimension, the note of a multileader, and text and attribute values in a block. At a text the gap is as wide as the text's box plus a little on each side. Move the text or the dimension and the gaps are worked out again. It does not break at hatch patterns or pictures.

To try it:

1. Type `DLI` and press {{key:Enter}}, then type `0,0`, `100,0` and `50,20`, pressing {{key:Enter}} after each.
2. Type `TEXT` and press {{key:Enter}}, then type `12,19` for the position, `2.5` for the height, `0` for the angle and `NOTE ACROSS` for the text, pressing {{key:Enter}} after each. Press {{key:Enter}} once more to end. Click {{ui:Extents}} to see both.
3. Type {{cmd:DIMBREAK}}, press {{key:Enter}}, click the dimension line to the right of the text, then press {{key:Enter}} twice. The line stops before the text and starts again after it.
4. Move the text well above the dimension. The line closes up. Move it back and the gap opens again.

Where an object crosses, the gap is 1.5 times the dimension's text height. At a text it is the width of the text plus that much, half on each side. Objects on layers that are off or frozen are not broken at. In a very large drawing with many automatic breaks, the gaps may not follow an edit; run {{cmd:DIMBREAK}} {{ui:Auto}} again.

Type `R` ({{ui:Remove}}) to make the lines whole again, or `M` ({{ui:Manual}}) to pick the two ends of a gap yourself.

## Note a chamfer with one pick

A chamfer is noted as `2 x 45°`, `2 x 2`, `C2`, or as its length and angle. `CHAMFERNOTE` (alias `CHN`; {{ui:Annotate}} › {{ui:More}} › {{ui:Chamfer note}}) writes it for you.

1. Run `CHAMFERNOTE` and pick the chamfer line. It can be a line, or a straight piece of a polyline.
2. The note reads the two lines that touch the ends of the chamfer. Their extensions meet at the corner the chamfer cut off; the distances from that corner and the angle give the text.
3. The note is placed at once: on a leader that goes out from the middle of the chamfer, or as a text along the chamfer.

The text of a note follows its chamfer: change the corner, and the note changes in the same undo step. With unequal distances the angle is the one at the end of the longer distance (`3 x 33.69°`), and `C` is written as the two distances (`3 x 2`) because `C` means equal ones.

Choose the writing with the `Settings` option: distance and angle, two distances, C and the distance, or length and angle; the multiplier sign (the letter x or ×); and a leader or along the chamfer. The settings are saved with the drawing and apply to new notes. Notes already placed keep the writing they have.

The same settings are on the {{ui:Mechanical…}} page of the Dimension style manager (see [Dimension settings](topic:dimension-settings)). With the count switched on, the command asks how many alike and writes it first: `4x C2`. A chamfer between a line and an arc is read too: the arc counts by its tangent at the shared end, so the distances are along that tangent.

In a DWG the link to the chamfer is kept, so the note follows it after the file is opened again. A DXF keeps the leader and its text as ordinary objects.

## Hole notes and thread notes

`HOLENOTE` (alias `HN`; {{ui:Annotate}} › {{ui:More}} › {{ui:Hole note}}) writes the note of a hole from its circle: `4X Ø6.5 THRU`, or with a depth `Ø6.5 ↧12`.

1. Run `HOLENOTE` and pick a circle. Type `F` first to switch {{ui:Find equal}}: the circles of the same radius on the same layer are counted and the count is written in front.
2. Type the depth, or 0 for a hole all the way through. The note is placed on a leader from the circle, in one undo step.

`THREADNOTE` (alias `TN`) picks a circle too and lists the metric coarse threads (M1.6 to M64) that fit its diameter, as the thread itself or as the hole to tap. Type the number of one, or type any text (such as `1/4-20 UNC`), then the depth.

A note keeps the circle it belongs to: move the circle and the leader end moves with it, resize it and the diameter changes, all in the same undo step. The wording (order, separator, symbols or words, THRU wording, upper case, pitch) is set on the {{ui:Mechanical…}} page of the Dimension style manager; press {{ui:Update notes}} there to rewrite the notes already placed. The same page sets the center mark: the size of the cross and center lines that pass the circle by a length or a share of the radius, for center marks made from then on.

In a DWG the link to the circle is kept; a DXF keeps the leader and its text as ordinary objects. `CBORENOTE` (`CBN`) and `CSINKNOTE` (`CSN`) write the counterbore and countersink notes from a hole and the circle with the same center around it, and `Update notes` also draws the center marks made with `CENTERMARK` again from the page. Hole and thread notes need a full circle: an arc or an ellipse is refused with a message, and a circle inside a block must be taken out of it first (explode the block). A tolerance in the note is not built; inch threads are not offered in the list (type them as text).

## Make dimensions again from loose pieces

A drawing that came in from a PDF, or whose dimensions were exploded, shows its sizes as loose lines, arrow heads and numbers. {{cmd:DIMREBUILD}} (`DIMRB`, or {{ui:Annotate}} › {{ui:More}} › {{ui:Rebuild dimensions from loose pieces}}) turns them back into dimensions that you can style and move by their grips.

1. Select the pieces, or select nothing to look at the whole space. Objects on layers that are off or frozen are left out.
2. Type `DIMREBUILD` and press {{key:Enter}}. A window lists what was found: the kind, the number as written and the drawn length. Nothing in the drawing has changed yet.
3. Click a row to zoom to its pieces; they are marked. Every find without a doubt is ticked. A doubtful one says why and is not ticked.
4. Choose the {{ui:Dimension style}}, the {{ui:Layer for the new dimensions}} and what happens to {{ui:The loose pieces}}: {{ui:Delete them}}, or {{ui:Move them to a layer that is off}} (the old layer's name with "pieces" added).
5. Click {{ui:OK}}. One {{key:Ctrl+Z}} brings all the pieces back.

**What it finds:** linear and aligned dimensions (with arrow heads, ticks or dots, the number above the line or in a break of it, the arrows inside or outside), and radius and diameter dimensions whose number starts with R or the diameter sign and whose leader ends on an arc or a circle.

**Doubts:** the number does not fit the drawn size; the units of the number are not clear; another number sits by the same line; there are no extension lines; the number is far from the middle.

**The number on the new dimension** is measured, so it follows the geometry. When the old number does not match the size, it is kept as typed text and the row says {{ui:number kept as typed}}. When the old number shows fewer decimals than the style, the new dimension takes the old number of decimals.

**Scale:** when the numbers are, say, 10 times the drawn lengths (a page imported at its paper size), the window says so. Each new dimension then carries 10 as its length factor, so it reads as before. The drawing itself is not scaled. You can type another value in {{ui:Numbers ÷ drawn lengths}}.

The new dimensions take their text and arrow sizes from the style you choose, not from the old pieces. When that differs a lot from the old numbers, the window says both heights.

**Angular dimensions** are found where an arc has an arrow head at each end, lying along the arc, and a number with a degree sign (`°`, or `%%d`) sits by its middle, inside or outside the arc; an arc broken by its number counts as one. The angle is read in degrees with its decimals only: degrees, minutes and seconds are not read, and neither is a degree sign drawn as a small circle of its own. A number without a degree sign is not an angle. An angle that is written 50° on an arc of 45° is listed as doubtful. When the number fits 360° minus the drawn sweep and not the sweep, it is not offered. The scale box does not apply to angles.

**Ordinate dimensions** are found where a number with no arrow head stands at the end of a leader of one or two straight pieces (a jog is allowed) that runs along X or along Y. They are offered only as a set: at least three numbers on the same axis whose values fit one origin (each number, less the position of its leader's start, is the same for all). One or two lone numbers on leaders, or a few that fit no common origin, stay loose. A drawing turned by an angle gives ordinates along the turned axes.

**Not found:** tolerances and second units written with a number, angles in degrees, minutes and seconds, open (unfilled) arrow heads, and numbers that were drawn as outlines instead of text. A very large drawing is looked at up to 200,000 objects.

Without the window (in a script), `DIMREBUILD` followed by `A` takes every find that has no doubt.

## Common mistakes

- **The text and arrows are microscopic or huge.** Set the overall scale: see [Set dimension sizes](topic:dimension-settings).
- **"Pick a point inside the angle you want to measure."** The point you clicked for an angular dimension sits on one of the legs. Move it into the angle.
- **Continue started from the wrong dimension.** It always continues from the last linear or aligned dimension made in this session. Make (or remake) the one to continue from first.
- **The dimension came out vertical.** You placed it to the side. Type `H` before placing it.
- **Feet and inches.** Set the drawing's length format to {{ui:Architectural}} first, or a dimension's {{ui:Format}} in {{ui:Properties}}: see [Feet and inches in dimensions](topic:dimension-settings#feet-and-inches-in-dimensions).
- **The numbers are not in the unit you want.** Choose {{ui:Units in the text}}: see [Dimensions in mm, cm, m or km](topic:dimension-settings#dimensions-in-mm-cm-m-or-km).
