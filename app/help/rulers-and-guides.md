---
title: Rulers and guide lines
summary: Show rulers along the top and left of the drawing, drag guide lines out of them, snap to the guides, and choose the units and the zero point.
section: tasks
order: 25
keywords: rulers, ruler, guides, guide lines, guide, ruler units, zero point, origin, snap to guides, lock guides, horizontal guide, vertical guide, align, millimeters, inches, rulers command, guides command
---

## What you will make

A plan with two guide lines, one horizontal and one vertical, and a line that starts exactly where the two guides cross.

Rulers measure the drawing along its edges, and guides are thin lines that you place by hand to line things up. Guides are not objects: they are never printed, plotted or exported as drawing geometry, and no command selects them.

## Show the rulers

1. Click {{ui:Rulers}} in the status bar, or type `RULERS` and press {{key:Enter}}, then `ON` and press {{key:Enter}}.

A strip appears along the top and another along the left of the drawing area, with a small box where they meet. The drawing area gets a little smaller by the width of one strip, and gets its old size back when you turn the rulers off.

The numbers follow every pan and zoom. The steps are 1, 2 or 5 times a power of ten, the same feel as the grid. A small marker on each ruler shows where the pointer is, and the objects you have selected are shaded on both rulers.

The rulers show the units of the space you are looking at:

- In the model, the unit the drawing was made in (for example millimeters). A drawing with no unit shows plain numbers.
- On a sheet, the paper's own unit (millimeters or inches), counted from the paper's lower-left corner.

:::note
The rulers rest, with a one-line message, while the view is turned (a plan view that is not square to the world) and while you are inside a viewport. Turn the view back or leave the viewport to see them again. With a split screen they follow the active pane. On the 3D tab they are hidden.
:::

## Make a guide

1. Press on the top ruler and drag down into the drawing. A horizontal guide follows the pointer, with its position beside it.
2. Let go where you want it.
3. Press on the left ruler and drag right into the drawing for a vertical guide.

Hold {{key:Alt}} while you drag to get the other direction (drag from the top ruler to get a vertical guide).

To move a guide, press on it and drag. Drag it back onto its ruler to remove it, or click it and press {{key:Delete}}. Double-click a guide to type its exact position, such as `250` or `1 1/2`. A unit written after the number, such as `2in`, is converted.

Each guide is one undo step, so {{key:Ctrl+Z}} takes the last one away.

:::tip
While a command is running, a click near a guide picks a point as it always does; guides are only grabbed when no command is running.
:::

## Snap to guides

With {{ui:Snap}} on, a point snaps onto a guide when you are near it, and to the crossing of a horizontal and a vertical guide. The marker says "Guide" or "Guide crossing".

1. Type `L` and press {{key:Enter}}.
2. Move the pointer near the place where your two guides cross. The crossing marker appears.
3. Click. The line starts exactly on the crossing.

To stop the snapping without hiding the guides, open the corner menu and untick {{ui:Snap to guides}}.

## The corner menu

Click the small box where the rulers meet.

- **Ruler units.** Follow the drawing, or millimeters, centimeters, meters, inches, feet, and on a sheet also points. For inches you can choose fractions (1 1/2) or decimals (1.5).
- **Set ruler zero here.** Click in the drawing where the rulers should count from. You can also drag from the corner box onto the drawing. Double-click the corner box to put zero back. The zero point is kept with the drawing for each space (the model and every sheet).
- **Show guides, Lock guides, Clear guides.** A locked guide cannot be moved or removed until you unlock. {{ui:Guides}} in the status bar shows or hides them.

## Typed commands

| Command | What it does |
|---|---|
| {{cmd:RULERS}} | Turn the rulers on or off, choose the units, set or reset the zero point |
| {{cmd:GUIDES}} | Add a horizontal or vertical guide at a typed position, lock, hide, clear or list them |

## Good to know

- Guides belong to one space. The model has its own, and every sheet has its own.
- Guides are saved in the drawing file and come back when it is opened again. Other programs open the file without them and show nothing.
- Your choice of rulers on or off, and of units, is yours; it stays when you open another drawing. An add-on that needs the rulers (for example a drawing add-on) may turn them on while it is on, and your own setting is back when it is switched off.
