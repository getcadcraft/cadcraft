---
title: Hatch and fill areas
summary: Fill an area with a solid color or a standard pattern by clicking inside it or by picking closed shapes, set the pattern's scale and angle, and change a hatch afterwards.
section: tasks
order: 85
keywords: hatch, bhatch, fill, solid fill, pattern, ansi31, ansi37, brick, earth, net, section lines, poché, island, boundary, scale, angle
---

## What you will make

A wall section filled with the ANSI31 pattern, a column in it left empty, and a solid fill in the column.

## Hatch by clicking inside an area

1. Draw a rectangle (`REC`, `0,0`, `@2000,1200`) and a circle inside it (`C`, `1000,600`, `300`). Click {{ui:Extents}}.
2. Click {{ui:Hatch}} in the {{ui:Draw}} group, or type `H` and press {{key:Enter}}. The history says which pattern is current, for example `Current hatch: ANSI31, scale 1, angle 0°`.
3. Type `P` and press {{key:Enter}}, type `ANSI31` and press {{key:Enter}}.
4. Type `SC` and press {{key:Enter}}, type `20` and press {{key:Enter}}. Pattern sizes are on paper, so a drawing plotted at 1:20 wants scale 20.
5. At `Pick internal point`, click inside the rectangle, outside the circle. The hatch shows as a preview.
6. Press {{key:Enter}}. The rectangle is hatched; the circle inside stays empty, because it is an island.

Click inside several areas before pressing {{key:Enter}} to make them one hatch. `U` takes back the last area.

## A solid fill

1. Type `H` and press {{key:Enter}}.
2. Type `P`, press {{key:Enter}}, type `SOLID` and press {{key:Enter}}.
3. Click inside the circle, then press {{key:Enter}}.

## Hatch closed shapes you pick

Instead of clicking inside, type `S` (Select objects) at `Pick internal point` and pick closed polylines, circles or closed ellipses, then press {{key:Enter}}. Shapes inside others are left empty in turn (the outer one hatched, the next one in empty, and so on).

## Patterns

Type `?` at the pattern question for the list. The standard ones are ANSI31 to ANSI38, LINE, NET, NET3, DASH, SQUARE, BRICK, DOTS and EARTH, and SOLID. In a drawing in inches (or with feet and inches as its length format) the inch sizes of the patterns are used, as in AutoCAD; otherwise the millimeter ones.

**Landscape and paving patterns.** Fourteen more patterns, drawn for site plans. For ground cover: GRASS (small tufts of blades), GRAVEL (scattered stones), PLANTING (shrub rings with a center mark), MULCH (short chips in every direction) and BARK (long flakes). For paving and walling: RUNBOND12 (running bond, half offset), RUNBOND13 (running bond, third offset), STACKBOND (joints line up), BASKETWEAVE, HERRINGBONE (at 90°), ASHLAR (courses with random lengths), FLAGSTONE (irregular stones), SETTS (small staggered setts) and HEXAGON. The "random" ones are the same every time you draw them, so a drawing never changes between sessions. They are pattern lines like the standard ones, so they scale and turn like them and are saved in DXF and DWG files with their own lines, as the standard ones are. Their size at scale 1 is a paper size, a few millimeters a stone: set the scale to the real size, for example a scale of 20 to draw 6 mm bricks as 120 mm bricks on a 1:1 drawing in millimeters. In a drawing in inches the sizes are the same patterns in inches. {{cmd:HATCHLIB}} shows each with a picture.

{{ui:Angle}} (`A`) turns the whole pattern: ANSI31 at 90° slopes the other way.

**Pattern files.** Type `F` (Pattern file) at `Pick internal point` and choose a `.pat` file. The patterns in it join the list; with more than one you are asked which to use. A file with no pattern CadCraft can read says so, and any pattern it skipped is counted. Sizes in a `.pat` file have no unit of their own, so they are read in the drawing's units. Only files written to the usual `.pat` format have been tried; none made by another program.

**Pick from pictures.** At `Pick internal point`, type `LB` (LiBrary), or click it on the command line: the hatch library opens with a picture of every pattern. Choose one, close the library, and go on picking areas.

**Real size.** Brick and timber can be drawn from their real sizes instead of a scale. At the pattern question in `HATCH` type `RS`, or open {{cmd:HATCHLIB}}. Brick takes its bond (stretcher, English, Flemish or stack), the brick length and course height with one joint, and the joint width: 225 x 75 with a 10 joint to start, then your own. Timber takes a list: gap, board, gap, board (20, 50, 20, 100 to start). The sizes are in the drawing's units and stay editable in {{ui:Properties}} under Real size. These starting sizes are not a checked standard.

**The library.** {{cmd:HATCHLIB}} shows a picture of every pattern, lets you load and export `.pat` files, and edits a copy of any pattern line by line with a live preview.

**From another drawing.** {{cmd:CONTENT}} lists the hatch patterns and gradient fills another drawing's hatches use and brings the ticked ones in; a pattern then shows among the loaded patterns (and under Your patterns when kept) and a gradient in the Hatch panel. See [Content from a drawing](topic:content-from-a-drawing#hatch-patterns-and-gradient-fills).

## Change a hatch


Select it (click one of its lines). In {{ui:Properties}}: {{ui:Pattern}}, {{ui:Pattern scale}} and {{ui:Pattern angle}}. Hatches from opened drawings show their pattern when it is one of the standard ones; others show as a light tone of their color.

## See the lines under a fill

{{cmd:FILL}} `OFF` (or {{cmd:FILLMODE}} `0`) turns every solid and gradient fill in the drawing into its outline, and a polyline with width into its edges. Use it to see linework under a heavy fill, or to save ink on a check plot; the plot follows it. `FILL` `ON` brings the fills back. Nothing in the drawing changes, and the setting is saved with the file. <!-- ORS2.6 -->

## Common mistakes

- **"No closed boundary round that point."** There is a gap in the outline, or part of it is off screen: CadCraft looks only at what is on screen. Close the gap (zoom in on the corners), or zoom out.
- **"The pattern is too dense to draw at this scale."** The lines would be closer than the drawing can show. Use a larger scale: try the plot scale (20 for 1:20).
- **The pattern looks huge or tiny.** The scale is in drawing units per pattern unit; see step 4 above.
- **The hatch stopped following its outline.** A hatch made with {{cmd:HATCH}} stays with the objects it was made from: move, turn or scale the outline and the hatch goes with it; reshape it with a grip and the hatch is worked out again. The link ends when the outline no longer closes, when you reshape the hatch itself by hand, or when you trim it, and the command line says so. Nothing is lost: hatch the area again to link it anew.

## A hatch that stays with its boundary

A hatch you make with `HATCH` remembers what bounds it. Move, turn or scale the boundary and the hatch and its pattern go with it. Drag a grip to reshape the boundary and the hatch is worked out again. Move the hatch on its own and its boundary comes too, like a filled shape in a drawing program.

The link ends, and the command line says so, if the boundary no longer closes or you reshape the hatch by hand. The hatch itself stays. Type `AS` while hatching to make hatches that stand alone. Copy a hatch with its boundary and the copy has its own link.

`HATCHEDIT` (`HE`) changes the pattern, scale, angle and origin of a hatch, and links it to a boundary or ends the link. The link is saved in DWG and DXF 2000 files. A DXF R12 file has no hatch object, and links made in other programs aren't read: use `HATCHEDIT` and Link for those.

A hatch that has no boundary any more (the boundary was erased, or the file came without it) can give it back: `HATCHGENERATEBOUNDARY` (`HGB`) draws a closed polyline round each loop of the hatch and, if you answer Yes, links the hatch to them.

**Grips on a hatch.** Select a hatch and it shows a grip on each corner of its boundary and one on its pattern origin. Drag a corner to reshape an unlinked hatch. On a linked hatch the corner grip reshapes the objects that bound it (a line end, a polyline vertex) and the hatch follows; a corner that is not a corner of any boundary object (a circle's piece) ends the link. Drag the origin grip to slide the pattern. A hatch with hundreds of corners shows only the origin grip.

## A shape with its own fill

{{cmd:SHAPEFILL}}, or the Fill option of {{cmd:RECTANG}} and {{cmd:PLINE}}, gives a closed shape a fill of its own: a hatch linked to it that you cannot pick apart by accident. Selecting one selects both; move, stretch and erase act on both. It is the same linked hatch as above, so the file is a polyline and a hatch and any program can open it.

## A gradient fill


`GRADIENT` (`GD`) fills an area with a gradient instead of a pattern: the same picks as `HATCH`, after it asks the type (linear, cylindrical, spherical, hemispherical, curved, and each of those inverted), one color with a tint or two colors, the angle, and centered or not. In `HATCH` the option `G` does the same. `HATCHEDIT` `G`, or {{ui:Properties}} under Gradient, changes a gradient or turns any hatch into one.

A gradient shows on screen and in plots. Save as DWG 2004 or later and other programs get a real gradient hatch. DXF 2004 and later keep it too. DXF 2000 and DWG 2000 have no gradient: there CadCraft keeps it for itself and other programs see a solid fill in the first color.

## A pattern from lines you drew

You can make a hatch pattern from a few lines you draw yourself, such as a brick bond.

1. Draw **one repeat** of the pattern with lines, polylines, arcs or circles: for a brick bond 20 wide and 10 high, four lines.
2. Type {{cmd:HATCHLIB}}, click {{ui:New pattern}}, then {{ui:From the drawing…}}. The dialog steps aside.
3. Click the two corners of the repeat (object snap and typed coordinates work; dragging from right to left gives the same pattern). Escape returns to the dialog and changes nothing.
4. The dialog comes back with the lines in the table, the preview and one line that says what was made, for example "4 lines from 4 objects. 0 turned by up to 0°. 0 skipped." Give the pattern a name and click {{ui:Add to this drawing}}; {{cmd:HATCH}} with it repeats the repeat at the size you drew it. {{ui:Save to my patterns}} and {{ui:Export}} work as for a typed pattern.

What is picked: objects crossing the rectangle on layers that are on and not frozen, cut to the rectangle. Hatches, text, dimensions and pictures are skipped and counted. A hatch pattern has no arcs, so **curves become short straight lines** (within a 200th of the repeat's smaller side), and the line says how many. A pattern repeats exactly only along certain directions of the repeat, so a slanted piece is turned to the nearest one, up to 2°; what was turned is said, and a piece that would turn more is left out and named. A pattern may have at most 64 lines: more is refused with the number, so pick a smaller repeat or draw fewer lines.

## Trim a hatch

`TRIM` cuts a hatch like any other object. Click the hatch on the side of the cutting edge you want gone: the edges split the hatched area and that piece is removed. In Quick mode every object is a cutting edge; choose the edges first (option `T`) when there are many. A trimmed hatch is no longer linked to its boundary, because it no longer fills it.

### Cut a polygon shape out of a hatch

1. Hatch an area.
2. Draw the cutting shape as a closed polyline: type `PL`, click the corners, then type `C` to close it. It can sit inside the hatch or cross its edge.
3. Type `TR` and press {{key:Enter}}.
4. Click on one of the hatch lines **inside** the polygon to remove that part and leave a hole. Click on a hatch line **outside** the polygon to keep only what is inside it.
5. Press {{key:Enter}}. You can erase the polygon afterwards; the hatch keeps its new shape.

If other lines cross the same area and cut it too, type `T` first and choose only the polygon as the cutting edge.
