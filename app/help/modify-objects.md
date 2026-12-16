---
title: Move, copy, rotate, scale, mirror, stretch and array
summary: Lay out furniture in a room with the basic modify commands, using base points, typed distances and undo.
section: tasks
order: 40
keywords: multiline, mledit, multiline cross, tee, corner, move, copy, rotate, scale, mirror, stretch, array, join, matchprop, match properties, painter, arrayrect, arraypolar, polar array, erase, explode, undo, redo, base point, displacement, modify, align, best fit, survey points, helmert, affine, residual, rms, georeference, distribute, line up, space evenly, cleanup, gap, near miss, tiny gap, almost level, almost plumb, angle error, repair gaps
---

## What you will make

A table with one chair, copied round the table, turned, mirrored and resized. Along the way you use {{cmd:MOVE}}, {{cmd:COPY}}, {{cmd:ROTATE}}, {{cmd:MIRROR}}, {{cmd:SCALE}} and {{cmd:UNDO}}.

## Draw the pieces

1. Type `REC` and press {{key:Enter}}, type `0,0` and press {{key:Enter}}, then type `@1800,900` and press {{key:Enter}}. This is the table.
2. Type `REC` and press {{key:Enter}}, type `300,-700` and press {{key:Enter}}, then type `@450,450` and press {{key:Enter}}. This is a chair, below the table.
3. Click {{ui:Extents}}.

## Move: base point, then second point

Every move, copy, rotate and scale starts from a **base point**: the point that is carried along, or turned about.

1. Click the chair to select it.
2. Type `M` and press {{key:Enter}}. The history says `1 found`.
3. At `Specify base point`, snap to the chair's upper-left corner (Endpoint) and click.
4. At `Specify second point`, type `@0,200` and press {{key:Enter}}.

The chair moves up 200, closer to the table.

:::tip
Type `D` at `Specify base point` to give a displacement instead: CadCraft then asks `Specify displacement`, and you type how far across and up, such as `0,200` (no `@` needed).
:::

## Copy, as many times as you like

1. Click the chair.
2. Type `CO` and press {{key:Enter}}.
3. Snap to the chair's lower-left corner and click as the base point.
4. Type `@600,0` and press {{key:Enter}}. A copy appears 600 to the right.
5. Type `@600,0` again and press {{key:Enter}}. A second copy appears 1200 to the right of the original.
6. Press {{key:Enter}} to end the command.

{{cmd:COPY}} keeps going until you press {{key:Enter}}. Each copy is placed by the distance from the base point to the point you give. An `@` point counts from the last point you entered, which after the first copy is that copy's point, so `@600,0` twice gives copies at 600 and 1200. Type `U` and press {{key:Enter}} to take back the last copy without leaving the command.

You should see three chairs in a row below the table.

:::tip
{{cmd:COPY}} is for copies inside one drawing, placed by a base point. To carry objects to another drawing or tab, or to paste them later, use the clipboard: {{key:Mod+C}}, then {{key:Mod+V}}. {{key:Mod+D}} makes one copy that moves with the pointer. See [Copy, paste and duplicate](topic:copy-paste).
:::

## Mirror the row to the other side

1. Drag a crossing (right to left) over the three chairs, without touching the table.
2. Type `MI` and press {{key:Enter}}.
3. At `Specify first point of mirror line`, snap to the Midpoint of the table's left side and click.
4. At `Specify second point of mirror line`, snap to the Midpoint of the table's right side and click.
5. At `Erase source objects? [Yes/No] <N>`, press {{key:Enter}} to keep them.

You should see three chairs below the table and three mirrored chairs above it. Text in a mirrored selection stays readable: it is placed mirrored but not written backwards.

## Rotate a chair

1. Click the rightmost chair below the table.
2. Type `RO` and press {{key:Enter}}.
3. Snap to the chair's lower-right corner and click as the base point.
4. Type `90` and press {{key:Enter}}.

The chair turns 90 degrees counterclockwise about the base point. A negative angle turns clockwise. Instead of typing, you can click a second point: the angle is measured from the base point to that point.

## Scale the table

1. Select the table.
2. Type `SC` and press {{key:Enter}}.
3. Snap to the table's lower-left corner and click as the base point.
4. Type `1.2` and press {{key:Enter}}.

The table is 20% bigger, growing away from the base point. A factor below 1 makes it smaller.

:::note
If you click a point instead of typing the scale factor, the factor is the distance from the base point to that point. Clicking one drawing unit away gives a factor of 1. Typing the number is usually what you want.
:::

## Move, copy, rotate and scale in one go

{{cmd:MOCORO}} does the four jobs on one set of objects, so you pick them only once.

1. Draw a rectangle and a circle beside it.
2. Type `MOCORO`, press {{key:Enter}}, pick both objects and press {{key:Enter}}. (Objects you selected before the command are taken as they are.)
3. Click a base point. The command line offers `Move`, `Copy`, `Rotate`, `Scale`, `Base`, `Undo` and `eXit`. Click one, or type it.
4. Choose `Move` and type `@50,0`. Both objects move 50 to the right and stay picked. The base point moves with them. (Without the `@`, `50,0` is the point 50,0, and the base point is taken there.)
5. Choose `Rotate` and type `30`. Both turn 30 degrees about the base point.
6. Choose `Copy` and click twice. Two copies stay behind, and the original objects stay picked.
7. Choose `Scale` and type `2`. The originals double in size about the base point; the copies do not.
8. Choose `Undo`: the scale is taken back and nothing else. Choose `eXit`.

{{key:Enter}}, {{key:Esc}} or `eXit` ends the command and keeps what you have done. One undo (`U`) then takes back the whole run. `Base` picks a new base point. `Rotate` and `Scale` take a typed value or a clicked point; there is no Reference option. Objects on a locked layer cannot be picked, as with {{cmd:MOVE}}. It works on the 2D drawing, not on the 3D tab. Not yet tested: sheets and viewports, associative arrays and touch screens. MOCORO is in the lab.

## Undo and redo

- {{key:Mod+Z}}, the {{ui:Undo}} button, or `U` then {{key:Enter}} undoes the last command. A whole command is one step: undoing a {{cmd:COPY}} that made five copies removes all five.
- {{key:Mod+Y}}, {{key:Mod+Shift+Z}}, the {{ui:Redo}} button, or `REDO` brings it back.
- The history says what was undone ("Undid COPY").

CadCraft keeps the last 500 steps. Layer settings (on, freeze, lock, color) are settings, not edits, and are not undone.

## Stretch a room wider

{{cmd:STRETCH}} (`S`, or {{ui:Stretch}}) moves only what lies inside a crossing window: corners and line ends inside it move, everything else stays put, so the room gets wider instead of moving.

1. Type `S` and press {{key:Enter}}.
2. Drag a window from right to left over the right-hand wall, so it covers the wall's corners and the ends of anything meeting it.
3. Press {{key:Enter}}.
4. Click a base point, then type `@600,0` and press {{key:Enter}}.

The rectangle is 600 wider; lines that ended on the wall still end on it. An arc with one end inside keeps its height, circles and text move when their center or insertion point is inside, and a dimension measures its new length. Objects picked one by one, without a window, simply move.

You can also select first: drag the crossing window (or a crossing lasso) over the wall with no command running, then type `S`. STRETCH takes that selection and stretches what its windows hold, just as if you had dragged them at its own prompt.

## Array: rows and columns, or round a center

{{cmd:ARRAY}} (`AR`, or {{ui:Array}}) copies the selection in a grid or in a circle.

1. Select a chair and type `AR`, press {{key:Enter}}. Press {{key:Enter}} for Rectangular.
2. A preview of 4 columns and 3 rows appears. Type `COU`, press {{key:Enter}}, then `5` for columns and `2` for rows.
3. Type `S`, press {{key:Enter}}, then `600` between columns and `-900` between rows (negative goes down).
4. Press {{key:Enter}} to make the copies.

For a ring of chairs round a table, choose `PO` (Polar) instead, click the table's center, and set `I` (items), `F` (fill angle: 360 for all the way round, 180 for half) and `ROT` (whether the copies turn to face the center). {{cmd:ARRAYRECT}} and {{cmd:ARRAYPOLAR}} skip the question.

In the 0.14 lab build, polar and path arrays can have more than one row: `R` (Rows) asks how many, then the distance between rows (along the radius for a ring, to the left of the curve for a path; negative goes the other way). To copy along a curve, use {{cmd:ARRAYPATH}}: with `AS` (ASsociative) on, the array follows its curve, so editing the curve moves the items in the same undo step. Erase the curve and the array stays as it was. {{cmd:ARRAYEDIT}} changes rows later and can stop the following or tie the array to another curve. See [Commands](topic:commands).

## Join pieces into one polyline

{{cmd:JOIN}} (`J`, or {{ui:Modify}} › {{ui:More}} › {{ui:Join}}): select lines, arcs and open polylines whose ends meet, and press {{key:Enter}}. They become one polyline, closed when they go all the way round, which you can then offset in one go. Lines that lie on one line become one line even with gaps between them; arcs of one circle become one arc, or the circle.

## Clean up where multilines cross

{{cmd:MLINE}} draws 2 to 8 parallel lines together. They are ordinary polylines that remember they belong to one multiline. {{cmd:MLEDIT}} ({{ui:Multiline edit}} in the {{ui:Modify}} group, also under its {{ui:More}} menu) trims and joins all of them where two multilines cross or meet.

1. Draw one multiline left to right and another top to bottom across it.
2. Type `MLEDIT`, press {{key:Enter}}, then click a kind or type its letters.
3. Click a line of the first multiline. All its lines are highlighted.
4. Click a line of the second. Carry on with the next pair, or press {{key:Enter}} to finish. `K` at the first pick changes the kind. CadCraft keeps the kind you chose and offers it the next time you run the command.

| Kind | Letters | What happens |
|---|---|---|
| Closed cross | `CC` | The first is broken across the whole width of the second. The second is not touched. |
| Open cross | `OC` | All lines of the first are broken, and the two outer lines of the second. |
| Merged cross | `MC` | The outer lines of both are broken and joined round the four corners. Inner lines pass through. |
| Closed tee | `CT` | The first (the stem) ends at the near outer line of the second. |
| Open tee | `OT` | As the closed tee, and that outer line is opened between the stem's lines. |
| Merged tee | `MT` | As the open tee, with the outer corners joined. The stem's inner lines go on to an inner line of the second. |
| Corner | `CO` | Both are cut or lengthened to each other, line by line from the outside in. |

- For a tee or a corner, click each multiline on the part you want to keep.
- A stem or a corner that stops a little short is lengthened to meet.
- Each crossing you clean up is one undo step. The pieces keep their layer, color, linetype and lineweight. Where two corner lines have the same properties they become one polyline.
- Parallel lines drawn before multilines were remembered are recognized by their shape: the lines beside the one you click, on the same layer, evenly spaced and running the same stretch. A single line or polyline counts as a multiline of one line.
- A copy of a multiline is a multiline of its own.
- If a piece that would change is on a locked layer, nothing is changed.
- Multilines with arc segments are refused, as are two that do not meet. A closed multiline can be crossed but not cut back as a stem or a corner.
- The lines cannot be cut or welded one at a time with this command, and vertices cannot be added or removed with it. Multiline styles, caps and fills are not offered, and multiline objects in DWG and DXF files are not read as multilines.

## Match properties

{{cmd:MATCHPROP}} (`MA`, or {{ui:Modify}} › {{ui:More}} › {{ui:Match properties}}): click the object whose look you want, then select the objects to change and press {{key:Enter}}. They take its layer and color; a text takes its height, a dimension its sizes, a hatch its pattern. Type `S` (Settings) at the second question to turn any of these off.

## Align objects

**By points.** {{cmd:ALIGN}} (`AL`, or {{ui:Modify}} › {{ui:More}} › {{ui:Align}}): select the objects and press {{key:Enter}}, then
click a point on them (the source) and where it should go (the destination).

- One pair moves them. Press {{key:Enter}} at `Specify second source point` to stop there.
- Two pairs also turn them, so the line between the two source points lies along the line between the two destination
  points. CadCraft then asks `Scale objects based on alignment points?`: `Y` makes them that much bigger or smaller too.
- A third pair mirrors them when its two points are on opposite sides of that line.

**Edges and spacing.** {{ui:Modify}} › {{ui:More}} › {{ui:Align and distribute}} (or `ALIGNPANEL`) opens a small panel
over the drawing. Select objects, then:

- pick what to line up with in {{ui:Align to}} (the whole selection, the first or the last object you picked, or a point
  you click) and click {{ui:Left}}, {{ui:Center}}, {{ui:Right}}, {{ui:Top}}, {{ui:Middle}} or {{ui:Bottom}};
- or pick {{ui:Equal gaps}} or {{ui:Equal centers}} and click {{ui:Across}} or {{ui:Up and down}}: the outer two objects
  stay, the rest are spaced evenly between them (three objects at least).

Each click is one undo step, and the selection stays, so you can try another. Each object counts by its bounding box, in the
UCS when one is set. On the command line the same is {{cmd:ALIGNTO}} and {{cmd:DISTRIBUTE}}.

## Best fit onto points

{{cmd:BESTFIT}} (`BFIT`, or {{ui:Modify}} › {{ui:More}} › {{ui:Best fit onto points}}) moves a drawing onto surveyed points
when no single move lands them all exactly. Select the objects, then click or type pairs: a point as drawn (source) and where
it was surveyed (destination). Give as many pairs as you have, two at least, and press {{key:Enter}}.

When you type coordinates, write `#x,y`: with Dynamic input on, a plain `x,y` after the first point is taken from the last
point.

Nothing moves yet. A panel shows the scale, the rotation, each pair's residual (from the fitted point to its destination, as x,
y and distance, in drawing units) and the RMS, the square root of the mean of the squared residuals.

- **Method.** {{ui:Helmert}} moves, turns and applies one scale to everything, so shapes keep their angles.
  {{ui:Hold scale at 1}} only moves and turns. {{ui:Affine}} has six parameters (two scales, rotation and shear, besides the
  move) and needs three source points that are not on one line.
- **A bad pair.** Untick it, or type its number at the command line. It is left out of the fit and the RMS, and its residual
  still shows how far off it is.
- {{ui:Apply}} moves the objects in one step, which one Undo takes back. {{ui:Cancel}} or {{key:Esc}} leaves them as they were.

Affine can only be applied to points, lines, construction lines and rays, and polylines without arcs or widths. With anything
else in the selection (circles, arcs, text, blocks, dimensions, hatches) nothing is applied, and the panel says how many there
are and of which kinds. A new pick of the same source point is refused. This is not a change of coordinate system, and it does
not stretch parts of a drawing by different amounts.

## Erase and explode

- {{cmd:ERASE}} (`E`, or {{key:Delete}}) removes the selected objects.
- {{cmd:EXPLODE}} (`X`) breaks a polyline into lines and arcs, a block reference into its objects, and a dimension into lines, arrowheads and text. Exploded dimensions no longer measure themselves.

## Find and repair small gaps and angle errors

A drawing from another office can look right and still not behave: a hatch will not fill, a join stops halfway. The cause is often two ends that are 0.02 apart, or a wall line that is 0.3° off level. {{cmd:CLEANUP}} finds them.

1. Type {{cmd:CLEANUP}} (or open Modify > Find small gaps and angle errors). A small window opens; it does not block the drawing.
2. Leave **Gap up to** and **Angle up to** empty to use the defaults (worked out from the size of the drawing; the gray text shows them), or type your own. A typed value always wins. Press **Scan**.
3. The list is grouped: gap (two ends that almost meet), stops short, runs past, almost level, almost plumb, almost parallel, almost square. Each has a ring in the drawing. Scanning changes nothing: there is no undo step and the drawing is not marked changed.
4. Click a line in the list. The view zooms to it and the repair is drawn as a green dashed preview. Where there are two or more ways to repair it, a list under the line lets you choose (for a gap: both ends to the corner where the lines cross, both ends to the middle, or one end onto the other).
5. Tick the ones you want and press **Fix ticked**, or press **Fix all**. One press is one undo step. The list is scanned again after a repair. **Skip** takes a finding off the list.

Exact joins and exact angles are never listed, and a gap or angle larger than the one you set is never touched. Findings on locked layers are listed as locked and never repaired. Block contents and linked drawings are not looked into, and splines and ellipses are not checked; the window says how many it left out. Not yet tested: sheets, linked drawings, touch screens and Studio windows.

## Common mistakes

- **Typing a distance without `@` at the second point.** `600,0` is the absolute point 600,0, not "600 to the right". Use `@600,0`, or a bare `600` with the crosshair pointing the right way.
- **The rotation went the wrong way.** Positive angles turn counterclockwise.
- **Undo removed more than expected.** One undo takes back the whole last command, including every copy it made.
- **The command did not ask to select objects.** Objects were already selected, so it used them. Press {{key:Esc}} first to start with nothing selected.
