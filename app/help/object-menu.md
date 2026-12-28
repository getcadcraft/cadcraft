---
title: Object menu
summary: An optional small menu at the pointer for the object under it: the commands that fit its kind, the general ones, and layer, color, linetype and lineweight set in place. Off by default; switch it on in Settings or with the OBJ button in the status bar.
section: tasks
order: 98
keywords: object menu, objmenu, obj, context menu, commands at the pointer, arc, circle, spline, table, picture, image, radius, transparency, layer, color, linetype, lineweight, long press, trim, extend, settings
---

The **object menu** is a small menu that shows up at the pointer for the object under it. It offers the commands that fit that kind of object, the general edit commands, and the object's layer, color, linetype and lineweight, so a quick change does not need the Properties panel. It is **off by default**.

## Switch it on

Open Settings ({{key:Mod+,}}), the CadCraft tab, **Object menu**, and choose **On**. Or press the **OBJ** button in the status bar. The choice is kept in this browser with your other settings, not in the drawing.

## Open it

- **Mouse:** with no command running, rest the pointer on an object (or on a selected object) for a moment. A small mark appears beside the pointer. Move onto the mark and the menu opens. The object becomes the selection when it was not already.
- **Touch:** there is no resting pointer on a touch screen, so a **long press** on an object opens it. A long press on empty drawing is still the right button.
- **Keyboard:** select the objects and press {{key:Shift+F10}} (or the Menu key), or type {{cmd:OBJMENU}}. Focus goes into the menu: the up and down arrow keys move between entries, {{key:Enter}} runs one, {{key:Esc}} closes it. The menu and its entries have names a screen reader reads.

The menu works on the Model and sheet tabs, not on the 3D tab, and only while no command is running or waiting for an answer.

## What is in it

| Selection | Panels |
|---|---|
| A line | Trim, Extend, Lengthen, Break, Offset; then the general panel |
| A polyline | Pedit, Join, Explode, Offset, Break |
| Text | Text edit, Style, Convert to multiline text, Bring to front |
| A hatch | Hatch edit, Generate boundary, Hatch origin, Send to back |
| A block | Block edit, Attribute edit, Explode, Burst |
| An arc | Radius, start angle and end angle (typed in place); Lengthen, Join, Trim, Extend, Break, Offset, Fillet |
| A circle | Radius and diameter (typed in place); Break, Offset, Trim, Fillet |
| A spline | Edit fit points, Edit control points, Close or Open, Convert to polyline |
| A table | Edit cell, Insert row, Insert column, Merge cells, Export |
| A picture | Transparency (typed in place); Clip, Adjust, Picture files |
| A dimension | Dimension text edit, Dimension style, Dimension edit, Dimension break |
| A viewport | Open in Model here, Viewport layers, Viewport clip, Hide, Show |
| Other objects | Trim, Extend, Break, Offset, Fillet |
| Mixed kinds | The count of each kind (a click on a count, such as "1 Circle", keeps only that kind selected), and the general panel |

The **general** panel is Move, Copy, Rotate, Erase and Match properties. The last panel holds **layer, color, linetype and lineweight**, the same fields as in the Properties panel: a change is made at once, for every selected object, as one step of {{cmd:UNDO}}. Objects on a locked layer stay as they are.

## Values and commands for arcs, circles, splines, tables and pictures

A value typed into the menu is applied with {{key:Enter}} and is one step of {{cmd:UNDO}}, as in the Properties panel.

- **Arc and circle:** Radius, the two angles and Diameter are the same fields as in the Properties panel. {{cmd:JOIN}} with only the arc selected asks what to join to it.
- **Spline:** Edit fit points, Edit control points and Convert to polyline are {{cmd:SPLINEDIT}}. They act on one spline, so they are not offered for several; Edit fit points is offered only for a spline drawn through points.
- **Table:** Edit cell, Insert row, Insert column and Merge cells are {{cmd:TABLEDIT}}: click the cell the command asks for, answer its questions, then press {{key:Enter}} to finish. Export is {{cmd:TABLEEXPORT}} and saves a CSV file.
- **Picture:** Transparency is the picture's Fade, from 0 (solid) to 100 percent. Clip is {{cmd:IMAGECLIP}} for the selected picture, Adjust is {{cmd:IMAGEADJUST}}, and Picture files ({{cmd:IMAGE}}) lists the drawing's pictures and takes the files that are missing.

A command entry runs exactly as if you had typed it at the command line: it appears in the command history and the recall list, and an editing command is one step of {{cmd:UNDO}}.

## Change a panel

In Settings, **Object menu**, choose a kind and type its commands, separated by commas. A name that is not a command is left out. **Reset to defaults** gives every panel its own commands back.

## The right button

The right button keeps its meaning (Enter, or a drag to pan). Nothing in the object menu listens to it.

Panels added by add-ons are not built yet.
