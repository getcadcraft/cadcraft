---
title: Snap to points on objects
summary: Use object snaps, Ortho and the grid to pick exact endpoints, midpoints, centers and intersections with the mouse.
section: tasks
order: 20
keywords: origin, 0 0, ucs origin, ori, geometric center, centroid, gcen, center marker, hover, osnap, object snap, endpoint, midpoint, center, intersection, perpendicular, quadrant, nearest, node, insertion, ortho, grid, f3, f8, f7, polar tracking, polar, polarang, object snap tracking, otrack, tracking, f10, f11, deferred perpendicular, temporary tracking point, tt, tk, tracking, point filters, .x, .y, .xy
---

## What you will make

A rectangle with its two diagonals, a circle centered where they cross, and a line from the middle of one side square onto the circle. Every point is picked with the mouse, and every point is exact.

## How snapping works

While a command asks for a point, CadCraft looks for snap points within about 10 pixels of the crosshair. When it finds one, a marker and a label appear ("Endpoint", "Intersection"), and a click lands **exactly** on that point, not where the crosshair is.

Snaps are on when {{ui:Snap}} in the status bar is pressed. {{key:F3}} turns them on and off.

The snaps you can use are:

| Snap | Lands on |
|---|---|
| Endpoint | The ends of lines, arcs and polyline segments |
| Midpoint | The middle of lines, arcs and polyline segments |
| Center | The center of circles, arcs and ellipses, and of polyline arc segments (see [Find a center from the outline](topic:object-snaps#find-a-center-from-the-outline)) |
| Geometric center | The middle of the area a closed polyline encloses (its centroid), arc segments counted. Typed for one pick: `GCEN` |
| Quadrant | The 0, 90, 180 and 270 degree points of circles and arcs |
| Intersection | Where two objects cross |
| Perpendicular | The point on an object square to the last point. For a line's first point there is no last point yet: the marker says "deferred" and the foot is worked out once the next point is known (see [Start a line square to an object](topic:object-snaps#start-a-line-square-to-an-object)) |
| Tangent | The point on a circle or arc where a line from the last point just touches it. With no last point yet (a line's first point), the marker says "deferred": the touch point is worked out once the next point is known, so a line from Tangent to Tangent touches both circles |
| Nearest | The nearest point on any object |
| Node | Point objects |
| Insertion | The insertion point of text and block references |
| Origin | The point 0,0: of the current coordinate system (UCS) in the model, of the sheet on a sheet tab. No object has to be there. Typed for one pick: `ORI` |

All of them are on by default except Tangent and Nearest. If you changed your snaps before {{ui:Geometric center}} was added, tick it once in the list. Nearest tends to win when you want something else; turn Tangent on when you need it. {{ui:Origin}} starts unticked: tick it in the list. It is not one of the `OSMODE` numbers, so setting `OSMODE` leaves your tick as it is.

## Find a center from the outline

You do not need to know where a center is before you snap to it.

1. While a command asks for a point, rest the pointer on the outline of a circle, an arc or an ellipse (with {{ui:Center}} ticked), or of a closed polyline (with {{ui:Geometric center}} ticked).
2. A thin center marker appears on the drawing. It stays while you move towards it, until you rest on another outline or the point is taken.
3. Move to the marker: it snaps, with its label. Click.

An open polyline shows no geometric center, and neither does a closed one that encloses no area, or a polyline inside a block. With {{ui:Snap}} off, or the snap unticked, nothing shows.

## Choose your snaps

1. Click the small arrow next to {{ui:Snap}} in the status bar. The {{ui:Object snaps}} list opens.
2. Tick or untick snaps. Changes apply at once.
3. Click the arrow again to close the list.

CadCraft remembers your choice, and the {{ui:Grid}}, {{ui:Ortho}} and {{ui:Snap}} settings, in this browser.

## Steps

1. Type `REC` and press {{key:Enter}}.
2. Type `0,0` and press {{key:Enter}}.
3. Type `@4000,3000` and press {{key:Enter}}. A rectangle appears.
4. Click {{ui:Extents}}.
5. Type `L` and press {{key:Enter}}.
6. Move the crosshair to the lower-left corner. The marker shows "Endpoint". Click.
7. Move to the upper-right corner until "Endpoint" shows. Click.
8. Press {{key:Enter}} to end the line.
9. Press {{key:Enter}} again to repeat {{cmd:LINE}}, and draw the other diagonal from the lower-right corner to the upper-left corner the same way.
10. Type `C` and press {{key:Enter}} to start a circle.
11. Move the crosshair to where the diagonals cross. The marker shows "Intersection". Click.
12. Type `800` and press {{key:Enter}}.

You should see a circle centered exactly on the crossing.

13. Type `L` and press {{key:Enter}}.
14. Move to the middle of the left side of the rectangle until "Midpoint" shows. Click.
15. Move the crosshair onto the circle, on its left side. The marker shows "Perpendicular" or "Quadrant"; both are the same point here. Click.
16. Press {{key:Enter}}.

The new line runs from the middle of the left side and stops exactly on the circle.

## Start a line square to an object

Perpendicular also works for a line's **first** point, before there is anything to measure from.

1. Type `L` and press {{key:Enter}}.
2. Type `PER` and press {{key:Enter}}, then move the crosshair onto a line, an arc, a circle or a polyline segment. The marker reads `Perpendicular (deferred)`. Click.
3. Give the second point. The line starts at the foot of the perpendicular from that point, so it leaves the object square to it.

The second point can be deferred too: `TAN` on a circle draws a line square to the first object that just touches the circle; `PER` on a second object draws a line square to both. A line and a circle give a line through the circle's center; two lines must be parallel, or CadCraft says so and asks again. If the foot falls past the end of the object, the line starts on its extension. Ellipses and splines give no deferred perpendicular.

Perpendicular is one of the snaps that is on to begin with, so a click on the middle part of an object for a line's first point is read this way too. If you want the line to start where you click, hold {{key:Shift}} for that click or untick Perpendicular. Of the drawing commands, {{cmd:LINE}} takes a deferred point.

## Skip a snap for one click

Hold {{key:Shift}} while you click. Object snaps are ignored for that click, and the point goes exactly where the crosshair is (or along the Ortho direction, if Ortho is on).

## Ortho

{{ui:Ortho}} ({{key:F8}}) keeps the next point straight across or straight up and down from the base point. It applies to clicks and to direct distance entry (a bare number typed at the prompt). Object snaps win over Ortho: if a snap marker shows, the click goes to the snap.

## Polar tracking

{{ui:Polar}} ({{key:F10}}) is Ortho at more angles. While a command has a base point (the last point of a line, a move's base point), the pointer lines up whenever it comes near a ray from it at a multiple of the polar step: a dotted line shows, and a label by the crosshair reads `Polar: 1200 < 30°`. Click to use that point, or type a distance: `1200` goes exactly 1200 along the ray.

The step is 90° until you change it: type {{cmd:POLARANG}}, press {{key:Enter}}, and type `30` (or 45, 22.5, 15 …). Polar and Ortho exclude each other: turning one on turns the other off.

## Object snap tracking

{{ui:Track}} ({{key:F11}}) lines the pointer up with snap points you have rested on, so you can pick a point level with one corner and above another without drawing helper lines.

1. Turn on {{ui:Snap}} and {{ui:Track}}, and start a command that asks for a point (`L`).
2. Rest the pointer on a snap point, such as a corner, for half a second, without clicking. A small cross marks it: it is acquired. Rest on it again to drop it.
3. Move the pointer straight away from it, horizontally or vertically. A dotted line follows the pointer and the label reads `Track: 600 < 90°`. Click, or type a distance.
4. Acquire a second point, and move to where the vertical through one meets the horizontal through the other: the pointer snaps to that crossing (`Track: where two lines meet`).

With {{ui:Polar}} on as well, acquired points track at every polar angle. Up to seven points are kept, until the command ends. {{key:Shift}} turns tracking off for one click, like snaps.

A distance typed while the pointer is on a tracking line goes along that line from the acquired point, not from the last point: in {{cmd:LINE}}, rest on a corner, move up from it and type `25` to start the line 25 above the corner. It works the same for the first point of a command (a circle's center, a wall's start) and for every later point.

## A point at a distance from another point (From)

Type `FROM` (or `FRO`) at any prompt that asks for a point to place the point at a set distance from a point you pick, such as a circle's center 300 along a line from where two lines meet:

1. Start the command, for example `C` for a circle, and type `FROM` at `Specify center point`.
2. At `Base point (FROM)`, click the point to measure from. Snaps work here, and so do snap words such as `INT` or `END`.
3. At `Offset from the base point`, type `@300,0` (or `300,0`: the offset always counts from the base), `@300<45`, or point the way you want and type `300`. Move along a line with {{ui:Polar}} or {{ui:Track}} on and the distance follows that line.

The command carries on as if you had clicked that point. {{key:Enter}} at either step drops From and asks for the point again.

## A temporary tracking point (TT)

When you only need a tracking line once, type `TT` at any prompt that asks for a point:

1. Start the command, for example `C` for a circle, type `TT` and press {{key:Enter}}.
2. At `Temporary tracking point`, click the point to line up with, such as a corner. A small cross marks it. Nothing is drawn there.
3. Move away from it level or plumb. A dotted line follows. Type a distance, such as `25`, or click.

It works with {{ui:Track}} off as well. You can give more than one before the point itself. The temporary points are forgotten as soon as the prompt has its point. {{key:Enter}} at `Temporary tracking point` goes back without adding one.

## Level and plumb steps (TRACKING)

Type `TK` (or `TRACKING`) at a point prompt to reach a point by steps that run only level or plumb, without drawing helper lines:

1. At `First tracking point`, click where to start from.
2. At `Next point (Enter to end)`, move the crosshair the way you want to go and type a distance, or click: a click is held level or plumb with the last step. Typed coordinates such as `@20,5` are taken as typed.
3. Repeat as often as needed, then press {{key:Enter}}. The command gets the last point.

For example, in {{cmd:LINE}}: `TK`, click a corner, move up and type `10`, move right and type `20`, {{key:Enter}}. The line starts 20 to the right of the corner and 10 above it.

## Point filters (.X, .Y, .XY)

A filter takes one coordinate from one point and the other from another:

1. At a point prompt type `.X` and press {{key:Enter}}. The prompt reads `.X of`.
2. Click a point, such as the end of a line. Only its X is taken.
3. At `(need Y)`, click another point, such as the midpoint of a second line. Its Y completes the point.

`.Y` works the other way round and then asks `(need X)`. `.XY` takes the whole point, since a flat drawing has no height to ask for; it is there for scripts and habits that use it. Snaps, snap words and typed coordinates work at each step. In a turned UCS the coordinates are those of the UCS. There is no filter for height (`.Z`, `.XZ`, `.YZ`).

## Grid

{{ui:Grid}} ({{key:F7}}) shows a grid of lines behind the drawing, with heavier lines every fifth line; the spacing changes as you zoom. It is only a guide until you turn on {{ui:Grid snap}} ({{key:F9}}): then clicks land on the nearest grid point, unless an object snap takes the point first.

## Function keys on your computer

{{key:F9}} is Grid snap, {{key:F10}} is Polar and {{key:F11}} is Track.

:::mac
On a Mac, F3, F7, F8 and F9 usually control Mission Control and media. Hold **fn** with the key, or turn on standard function keys, as described in [Keys, mice and trackpads](common:keys). The status bar buttons always work.
:::

:::firefox
In Firefox, F7 is also the key for caret browsing. If Firefox asks whether to turn caret browsing on, choose **No**. Use the {{ui:Grid}} button if the question keeps coming back.
:::

:::touch
On a touch screen there is no hover, so the snap marker only appears where your finger touches. Zoom in close for small targets, or type coordinates instead.
:::

## Step through the snaps with Tab

Where several snaps lie under the pointer (for example the end of a line and a crossing close to it), the marker shows the best one. While a command asks for a point, press {{key:Tab}} to step the marker to the next snap and {{key:Shift+Tab}} to step back; the status line says "Snap 2 of 4: Intersection". The next click, or {{key:Enter}}, takes the snap shown. Moving the pointer away, {{key:Esc}}, or the end of the prompt puts the marker back to the best snap. Tab steps snaps only when nothing is typed on the command line, no dynamic input field is locked, and at least two snaps are under the pointer; otherwise Tab does what it did (moves between dynamic input fields, completes a command name, or cycles overlapping objects when you are selecting). Stepping alone never adds a tracking point.

## Dimensions and object snap

Object snap leaves out the ends and middles of a dimension's **extension lines**, so a new dimension does not catch a point beside the part that the last dimension put there. The ends of the dimension line still snap. To snap on extension lines as well, type {{cmd:OSOPTIONS}} and `0` (the default is `4`). `OSOPTIONS` adds up two choices: `1` ignores hatches, `4` ignores the ends of extension lines.

## Common mistakes

- **The click went to the wrong point.** Look at the marker label before you click: Endpoint wins over Midpoint when both are near. Zoom in, or untick snaps you do not need.
- **No marker appears.** {{ui:Snap}} is off, or the snap you want is unticked, or the object is on a layer that is off or frozen.
- **Snaps grab the wrong thing in a busy drawing.** Zoom in. The snap distance is measured in screen pixels, so zooming in makes it smaller on the drawing.
- **Expecting Shift to give a straight line.** In CadCraft, Shift turns snaps off for one click. Use {{ui:Ortho}} for straight lines.
- **Expecting points to land on grid points.** Turn on {{ui:Grid snap}} ({{key:F9}}), or type coordinates for round numbers.
