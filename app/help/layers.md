---
title: Organize a drawing with layers
summary: Create layers for walls, doors and notes, set colors, make a layer current, and turn layers off, freeze, lock or keep them from plotting.
section: tasks
order: 70
keywords: laymch, movetolayer, copytolayer, move to layer, move objects to another layer, change layer, LAYTRANS, translate layers, layer standard, layer map, rename layers, nested layer filter, layer, layers, la, current layer, freeze, thaw, lock, off, on, plot, no plot, colour, color, layer properties, layiso, layuniso, isolate, layoff, layfrz, laymcur, layon, laythw, rename, laymrg, merge, laydel, delete layer, layer state, layer states, layerstate, las, save layers, restore layers, laywalk, layer walk, walk layers, step through layers, empty layers, purge empty layers
---

## What you will make

Three layers, Walls, Doors and Notes, each with its own color, with objects drawn on each and moved between them.

To take layers another drawing already has, with their colors and linetypes, use [Content from a drawing](topic:content-from-a-drawing).

## The Layers panel

Layers live in the panel on the left, under {{ui:Layers}}. Each row shows, from left to right:

- a dot: filled for the **current** layer, where new objects go;
- a color swatch;
- the layer name;
- four buttons: on/off (eye), freeze (snowflake), lock (padlock) and plot (printer).

Every drawing has a layer called `0`. Typing `LA` and pressing {{key:Enter}} jumps to the panel.

## Create layers

1. Click {{ui:New layer}} above the list. A name box opens.
2. Type `Walls` and press {{key:Enter}} (or click {{ui:Add}}).

The status bar says "Added layer Walls and made it current." The new layer gets color 7 (black on the light theme, white on the dark one).

3. Click {{ui:New layer}} again, type `Doors` and press {{key:Enter}}.
4. Click {{ui:New layer}} again, type `Notes` and press {{key:Enter}}.

Notes is now current.

## Give each layer a color

1. Click the color swatch on the Walls row. The color dialog opens.
2. The dialog opens on {{ui:Basic}} when the color is an everyday one: click one of the twelve large colors. Under {{ui:My palettes}} you keep your own: choose a color on any tab, then on {{ui:Basic}} press {{ui:Add chosen color}}. {{ui:New palette}} starts another set, {{ui:Remove color}} takes the chosen color out of the set, and {{ui:Delete palette}} removes a set you made. Palettes are kept in this browser. If you choose {{ui:Index color}}, the dialog opens there from then on; choose {{ui:Basic}} to go back.
3. On {{ui:Index color}}, click one of the 255 numbered colors, or type a number (1 to 255) or a name such as `red` in the {{ui:Number or name}} box. The standard colors and the grays are in the two small rows under the grid. Color 7 is drawn black on a light page and white on a dark one.
4. Or open {{ui:True color}} to pick any color: drag in the square, move the hue slider, or type the red, green and blue values or a hex code such as `#12ab34`.
5. {{ui:Color books}}, offered for objects, layers and the current color, holds colors with names, from files you load yourself; CadCraft comes with none. Press {{ui:Load color book…}} and choose a color book or palette file that you may use (`.acb`, `.ase`, `.aco`, `.gpl` or `.pal`). Find a color with {{ui:Search by name}}, then click it or move with the arrow keys. It is applied as a true color and keeps its book and color name. Point at a layer's swatch to read the name; when you select an object whose own color came from a book, Properties shows it as {{ui:Color name}}. Loaded books are kept in this browser; {{ui:Remove book}} takes one out.
6. {{ui:Recent}} lists the colors used in this drawing and the ones you picked lately in this browser. Click one to use it again.
7. Press {{key:Enter}} or click {{ui:OK}}. {{key:Esc}} or {{ui:Cancel}} leaves the layer as it was.

In the grid, the arrow keys move from color to color and {{key:Enter}} accepts the one you are on.

The swatch and everything on Walls that is colored {{ui:By layer}} change. The same dialog opens from the color swatch in the Layers panel, from {{ui:Select color…}} at the end of the {{ui:Color}} list in Properties (for the selected objects, or the current color when nothing is selected), and from the color of a class and of a plot-style pen.

:::note
A number you choose stays that number in a DWG or DXF file. A true color is saved as a true color in DWG 2004 and later and in DXF 2000 and later. The old R12 DXF format has no true color, so there it is saved as the nearest standard color.

An object's color from a color book also keeps its book and color name in DWG 2004 and later and in DXF 2000 and later. A layer keeps them in DWG 2004 and later; a DXF keeps the layer's color without the name. The AutoCAD 2000 DWG and the R12 DXF formats hold only the standard colors, so the name is left out there.
:::

## Draw on a layer

1. Click the name **Walls** in the list. Its dot fills and the status bar says "Current layer: Walls".
2. Draw a rectangle (`REC`). It goes on Walls.
3. Click **Doors**, and draw an arc (`A`). It goes on Doors.

You can also choose the current layer in {{ui:Current settings}} on the right (nothing selected), under {{ui:Layer}}.

## Move objects to another layer

Select the objects first. Then use whichever of these is nearest to hand; each is one undo step, and objects on a locked layer stay where they are (the history says how many moved and how many stayed).

- **In the Layers list:** a small filled dot appears on every row that holds part of your selection. Point at the row you want and click the small arrow button on it ({{ui:Move selection to this layer}}); the button also shows when you reach the row with {{key:Tab}}. Or drag the dot of one row onto another row. Right-click a row for {{ui:Move selection to this layer}} and {{ui:Select the objects on this layer}}.
- **Move one object, or one group:** click the small arrow at the left of a layer's name to open it. Its objects are listed, the top of the drawing order first, one line each (an object made of several parts, such as a drawing made with the Illustration Studio, is one line). Click a line to select it ({{key:Ctrl}} or {{key:Shift}} click adds), point at it to see it in the drawing, and drag it onto another layer's row.
- **In the drawing:** right-click a selected object and choose {{ui:Move to layer…}} (it needs {{ui:Settings}} › {{ui:Right-click on the drawing}} set to show the menu). Type a few letters to find the layer, or choose {{ui:New layer…}}.
- **By command:** {{cmd:LAYMCH}} (also {{cmd:MOVETOLAYER}}) asks for the layer: type its name, `O` and pick an object on it, or `NEW` and a name. {{cmd:COPYTOLAYER}} puts a copy on the other layer, in place. Both are in {{ui:Tools}} at the top of the {{ui:Layers}} panel.
- **In the right panel:** choose the new layer in {{ui:Layer}}.

The objects take the new layer's color if their color is {{ui:By layer}}. Add-ons can do the same through their own layers calls.

## Off, freeze, lock and plot

| Button | What it does |
|---|---|
| On/off (eye) | Hides the layer's objects. They cannot be seen, selected or snapped to. |
| Freeze (snowflake) | Same effect as off in CadCraft. Kept separate because other programs treat them differently, and the setting is saved. |
| Lock (padlock) | Objects stay visible and you can snap to them, but they cannot be selected or changed. Good for a background you trace over. |
| Plot (printer) | When pressed, the layer is shown on screen but **left out of plots** and PDFs. Use it for construction lines and notes to yourself. |

Hover a button to see what it will do ("Turn off", "Freeze", "Lock", "Do not plot this layer").

You cannot turn off the current layer: the status bar says "That is the current layer. Make another layer current first." Clicking a layer's name to make it current also turns it on and thaws it.

Every layer change, in the panel or by a command, is one undo step: {{key:Mod+Z}} puts it back.

## Work on layers by picking objects

You do not need to know a layer's name: pick an object on it. Type the command, or open {{ui:Tools}} at the top of the {{ui:Layers}} panel.

| Command | What it does |
|---|---|
| {{cmd:LAYISO}} | Select objects, press {{key:Enter}}: only their layers stay on, every other layer is turned off. If the current layer is turned off, one of the isolated layers becomes current. |
| {{cmd:LAYUNISO}} | Turns back on the layers the last {{cmd:LAYISO}} turned off, and gives back the current layer it changed. |
| {{cmd:LAYOFF}} | Click objects one after another: each one's layer is turned off. Type `U` to take back the last one, {{key:Enter}} to finish. |
| {{cmd:LAYFRZ}} | The same, freezing each layer. |
| {{cmd:LAYMCUR}} | Click an object: its layer becomes current (and is turned on and thawed). With one object already selected, that one is used. |
| {{cmd:LAYCUR}} | Select objects, press {{key:Enter}}: they move to the current layer. |
| {{cmd:LAYLCK}} | Click an object: its layer is locked. |
| {{cmd:LAYULK}} | Click an object on a locked layer: the layer is unlocked. |
| {{cmd:SETBYLAYER}} | Select objects, press {{key:Enter}}: their color, linetype, lineweight and transparency follow the layer again. It asks about ByBlock and about the objects inside blocks. |
| {{cmd:LAYON}} | Turns every layer on. |
| {{cmd:LAYTHW}} | Thaws every layer. |
| {{cmd:LAYERP}} | Takes back the last change to layer settings, and keeps what you drew since. Use it again for the change before that. |

The current layer is never turned off or frozen this way: the history says so, and you can make another layer current with {{cmd:LAYMCUR}} first. Picking a block reference uses the reference's own layer.

## Walk through the layers

Someone sends you a drawing with eighty layers and you want to know what is on each. Type {{cmd:LAYWALK}}, or open {{ui:Tools}} › {{ui:Layer walk}} in the {{ui:Layers}} panel. A small window lists every layer with its object count; layers with no object anywhere are marked empty. The window stays open while you work: the command line, zoom and pan keep working.

- Click a layer, or press {{key:Down}} and {{key:Up}}: the drawing shows that layer alone. Layers that are off or frozen are shown too while you walk (that is the point). {{key:Ctrl}} or {{key:Shift}} click, or {{key:Shift}} with the arrows, shows several.
- Type a filter such as `a*` (`*` and `?` stand for any text and any one letter, capitals do not matter) to list only the layers that match.
- {{ui:Select objects}} asks for objects in the drawing and marks their layers in the list.
- Tick empty layers and press {{ui:Purge ticked}} to delete them in one undo step. Layer 0, the current layer and the layers of a linked drawing cannot be ticked.
- Walking changes only what you see: the Layers panel switches do not move, there is no undo step and the drawing is not marked as changed. Plots, sheets and saved files never use it.
- {{ui:Close}} or {{key:Esc}}: with {{ui:Restore on exit}} ticked (the default) the drawing looks as before. Untick it and the layers shown are turned on and all others off, as one undo step; the current layer is never turned off (if it is not shown, the first shown layer becomes current).

Not tried yet: the Layer walk with Studio windows, touch screens, sheets and viewports, and linked drawings. It shows the model space.

## Rename, merge and delete layers

- {{cmd:RENAME}}: type `LA`, the old name and the new one. Every object on the layer follows. (`B` renames a block the same way, with every reference to it.)
- {{cmd:LAYMRG}}: click an object on each layer to merge (or type `N` and a name), press {{key:Enter}}, then pick the target layer and answer `Y`. The objects move to the target — in the model, on sheets and inside blocks — and the merged layers go.
- {{cmd:LAYDEL}}: pick an object on the layer (or `N` and its name) and answer `Y`. The layer goes **with every object on it**, everywhere. Layer 0, DEFPOINTS and the current layer cannot be deleted.

Each is one undo step. All three are in {{ui:Tools}} at the top of the {{ui:Layers}} panel.

1. Click one wall line, then type `LAYISO` and press {{key:Enter}}. Only Walls stays on.
2. Draw or change what you need on Walls.
3. Type `LAYUNISO` and press {{key:Enter}}. Doors and Notes come back.

## Translate layers to a standard

A drawing that came with someone else's layer names can be brought to your own with `LAYTRANS` (alias `LTR`; the layer tools menu, {{ui:Translate layers…}}).

1. Run `LAYTRANS`. On the left are the layers of the drawing with the number of objects on each; on the right are the layers of your standard. At first the standard is the layers of this drawing; choose {{ui:Standard from a drawing…}} to read the layers of another drawing or a template instead.
2. Pair the layers: pick one or more on the left, pick one on the right (or type a new name) and choose {{ui:Pair}}. {{ui:Pair equal names}} pairs the layers whose names are the same, in any case, by itself. Several drawing layers can go to one standard layer, and that merges them.
3. Choose {{ui:Translate}}. Every object moves to its new layer, in the model, on the sheets and inside blocks, and so do the layers frozen in a viewport. The layers that are left empty are removed. A layer of the standard that the drawing does not have yet is made with the color, linetype and lineweight of the standard; one it already has is used as it is. It is one undo step.

{{ui:Save map…}} writes the pairs, with the standard, as a map file, and {{ui:Load map…}} brings them back for the next drawing; pairs for layers the drawing does not have are left out. A map file is CadCraft's own format. Layer 0 and Defpoints are never translated. Layers you did not pair stay as they are.

## A layer for each kind of object

Draw dimensions on A-DIMS, hatches on A-HATCH and layout viewports on a layer that does not print, without changing the current layer before each command.

1. Open {{ui:Settings}} › {{ui:Drawing}} › {{ui:Layer by kind}}. Every row starts on {{ui:Current layer}}, so a drawing behaves as before.
2. Type a layer name for a kind, or pick one from the list. A name that does not exist is fine: the layer is made the first time an object of that kind is drawn. Tick {{ui:Not printed}} for a layer made for viewports, say.
3. Draw as usual. A new dimension goes on its layer, the current layer stays as it was.

The kinds are dimensions, leaders, text, tables, hatches, revision clouds, layout viewports, center marks, centerlines, images and external references. {{cmd:KINDLAYER}} does the same from the command line.

- Only **new** objects are ruled. Objects already drawn, copies, pasted objects and objects a script makes with a layer named are not moved.
- It is one undo step, and kept in the drawing (DWG and DXF). Undoing a dimension removes the dimension; the layer made for it stays. Setting a kind back to {{ui:Current layer}} sends the next object to the current layer again.
- Not tried yet: drawings saved by other programs with such settings, and Studio windows. Not built: a layer per dimension style, rules by object size.

## Common mistakes

- **New lines went on the wrong layer.** Check which dot is filled before you draw. A new layer becomes current as soon as you add it.
- **An object will not select.** Its layer is locked, off or frozen.
- **The layer still prints in another program.** DXF R12 cannot store "do not plot". CadCraft keeps the setting for itself when the drawing has a sheet, but other programs will plot that layer.
- **Layer names in capitals after saving.** DXF R12 stores names in capitals, so `Walls` comes back as `WALLS`, and spaces become `_`. A saved DWG keeps names as you typed them.
- **Renaming, merging or deleting a layer.** Use {{cmd:RENAME}}, {{cmd:LAYMRG}} or {{cmd:LAYDEL}} (also in {{ui:Tools}}): see below.

## Group layers

Keep the list short by putting layers in folders, such as Existing, Proposed and Services. Each folder folds, and its switches turn all its layers on or off, freeze them or lock them together. The current layer is never turned off.

In {{ui:Tools}} on the Layers panel, choose {{ui:Add ready-made groups}} for a set made for small residential work, {{ui:Group by name}} to group layers that share a prefix (`E-Walls`, `E-Doors`), or {{ui:New group}}. Drag a layer onto a folder, or use the list above the layers for the current layer. Type in {{ui:Find a layer}} to narrow the list. `LAYGROUP` (`LG`) does the same at the command line.

To rename a group, double-click its name (or select it and press {{key:F2}}), type the new name and press {{key:Enter}}; {{key:Esc}} keeps the old one, and {{cmd:UNDO}} puts it back. {{ui:New group}} is in {{ui:Tools}} on the Layers panel.

The layers themselves don't change, so other CAD programs see them as an ordinary flat list. CadCraft keeps the groups in the file.

## Layer filters

A filter lists the layers that match a rule, so on a drawing with hundreds of layers you see only the ones you want. Under the search box of the Layers panel (and at the top of the {{cmd:LAYER}} manager) the Layer filter drop-down starts on {{ui:All layers}}. Pick a saved filter to list only the layers that match it. The funnel button opens the rule form:

- {{ui:Layer names}}: names with `*` (any run of characters) and `?` (one character), several separated by commas: `A-*, S-*` or `*-DIM`. Capitals do not matter.
- {{ui:Color}}: a color number or `#rrggbb`, the layer's own color.
- {{ui:Linetype}}, and {{ui:On}}, {{ui:Frozen}}, {{ui:Locked}} and {{ui:Plot}} set to Any, Yes or No.

Type a {{ui:Filter name}} and choose {{ui:Save filter}}. Saving a name that exists changes that filter; {{ui:Delete filter}} removes it. The rules are checked again every time the list is drawn, so a new layer that matches joins the filter by itself, and a layer drops out when its name or switches stop matching. That is the difference from a group above, which is a list you fill by hand. The panel and the manager share the filter you picked, and a filter can be combined with the search box. Filters are kept in the file in CadCraft's own record, like groups: other programs open the drawing with all its layers and do not see the filters, and filters made in another program are not read. Making or deleting a filter is one undo step. <!-- ORS2.2 -->

A filter can also be made **inside another filter**. In the form, choose {{ui:Inside filter}}; the new filter lists only the layers that pass its own rule and the rule of every filter above it, so `Architecture` (`A-*`) with `Red` inside it lists the red layers whose names start with `A-`. In the drop-down the filters show as a tree, each one indented under its parent. A filter cannot be inside itself or inside one of its own filters, and deleting a filter moves the filters inside it up one level. The nesting is saved in the drawing with the filters.



## Layer states

A layer state remembers how every layer is set (on or off, frozen, locked, plot, color, linetype, lineweight, frozen in new viewports and plot style) under a name, so you can bring it back later: one state for the day's plans, one with only the structure, one for plotting. Use the {{ui:Layer states}} drop-down under the filter bar of the Layers panel (and in the {{cmd:LAYER}} manager), or type `LAYERSTATE` (`LAS`).

1. Set the layers the way you want them.
2. In the {{ui:Layer states}} drop-down choose {{ui:Save current layers as}}, type a name (and a note if you like) and choose {{ui:Save current layers}}. Saving over a name that exists asks first.
3. Change the layers as you work.
4. To come back, choose the state's name in the drop-down. Everything is restored at once, and {{cmd:UNDO}} takes the whole restore back in one step.

Choose {{ui:Manage states}} for the dialog: the list of states with their notes, {{ui:Rename}} and {{ui:Delete}}, and the tick boxes of what a restore takes. Untick {{ui:Color}}, for example, to bring back only which layers are on and frozen. Tick {{ui:Turn off layers that are not in the state}} to switch off the layers made after the state was saved; the dialog says how many layers a restore would change. A layer deleted since the state was saved is left out, and the current layer is never turned off or frozen by a restore. Layer states are saved with the drawing, in DXF and in DWG, in CadCraft's own record.

At the command line, `-LAYERSTATE` asks for the option (Save, Restore, REname, Delete, DEscribe or `?` for the list) and the name, so a script can type the answers.
