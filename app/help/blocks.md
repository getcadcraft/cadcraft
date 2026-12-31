---
title: Make and insert blocks
summary: Turn a drawn door into a block, place it again at other positions, scales and angles, and tidy up unused blocks.
section: tasks
order: 110
keywords: block, bmake, insert, ddinsert, symbol, purge, explode, redefine, base point, reference, count, bcount, schedule, csv, attributes, data extraction, building services, equipment, radiator, equipment tag, BimCraft, legend, symbol legend, key to symbols
---

## What you will make

A door symbol made into a block called `DOOR-900`, then placed three times: as drawn, turned 90 degrees, and mirrored.

A block is a named group of objects. You draw it once; every place you use it is a **block reference** that points back to the one definition. The {{ui:Blocks}} section in the left panel lists the blocks in the drawing and how often each is used.

## Draw the door

1. Type `L` and press {{key:Enter}}.
2. Type `0,0` and press {{key:Enter}}.
3. Type `@0,900` and press {{key:Enter}}, then press {{key:Enter}} again. This is the door leaf.
4. Type `A` and press {{key:Enter}}.
5. Type `C` and press {{key:Enter}} to give the center first.
6. Type `0,0` and press {{key:Enter}} for the center.
7. Type `900,0` and press {{key:Enter}} for the start point.
8. Type `0,900` and press {{key:Enter}} for the end point. This is the swing.
9. Click {{ui:Extents}}.

Arcs go counterclockwise from the start point to the end point.

## Make the block

1. Type `B` and press {{key:Enter}}, or click {{ui:Make}} in the Blocks group.
2. At `Enter block name`, type `DOOR-900` and press {{key:Enter}}.
3. At `Specify insertion base point`, type `0,0` and press {{key:Enter}}. This is the hinge: the point that lands where you place the block.
4. At `Select objects`, drag a window round the leaf and the arc.
5. Press {{key:Enter}}.

The history says `Block "DOOR-900" made from 2 objects, and they were replaced by one reference to it.` The {{ui:Blocks}} panel lists DOOR-900 with `1×` beside it: one reference. Click the door: it now selects as one object, a "Block reference".

:::tip
You can select the objects first and then type `B`. CadCraft still asks for the name and base point, then uses your selection.
:::

## Insert the block

1. Type `I` and press {{key:Enter}}, or click {{ui:Insert}} next to DOOR-900 in the {{ui:Blocks}} panel.
2. At `Enter block name or [File/Library] <DOOR-900>`, press {{key:Enter}}. (The panel's {{ui:Insert}} button fills in the name for you.)
3. The door follows the crosshair. Click where the hinge should go.

A second door appears.

## Insert turned or scaled

1. Type `I` and press {{key:Enter}}, then press {{key:Enter}} to accept the name.
2. At `Specify insertion point [Scale/Rotate]`, type `R` and press {{key:Enter}}.
3. Type `90` and press {{key:Enter}}. The preview turns.
4. Click to place it.

Type `S` instead to set a scale factor; it applies to both directions. They last until that insert is placed: every new insert starts at rotation 0 and scale 1. To mirror a door, insert it and then use {{cmd:MIRROR}} on the reference.

## Change a placed block

Select a block reference. In the right panel you can change its {{ui:X}}, {{ui:Y}}, {{ui:Scale X}}, {{ui:Scale Y}} and {{ui:Rotation}}. A negative {{ui:Scale X}} flips it.

To edit a block where it sits, with the rest of the drawing faded, shown or hidden as you choose, see [Edit a title block where it is](topic:attributes#edit-a-title-block-where-it-is-refedit) and [Fade or hide the rest of the sheet](topic:sheets-and-viewports#fade-or-hide-the-rest-of-the-sheet).

## Make your own block count as equipment

If you draw building services with your own blocks, say once what each block is. BimCraft can then build that equipment in 3D from your drawing.

1. In model space, select one reference of the block.
2. In the right panel, under {{ui:Building services}}, set {{ui:This block is}}: a radiator, a boiler, a fan coil unit and so on.
3. Check {{ui:Width}} and {{ui:Depth}}. They start at the size the block is drawn. Some kinds ask for a {{ui:Diameter}} or a number of {{ui:Outlets}} instead.
4. Set {{ui:System}}, {{ui:Height, all inserts}} (the underside above the floor) and, if you like, a {{ui:Product reference}}.

Every reference of the block in model space now counts, including ones you place later. To give one of them a different height, select it and set {{ui:Height, this insert}}. Choose {{ui:Not equipment}} to take it all back. Each change is one undo step, and the values are saved in DWG and DXF.

**Where the block's base point is, the equipment stands.** Put it in the middle of the block in plan. For a radiator, put it in the middle of the wall side, with the radiator above it in the block. Draw a wall-hung boiler with its wall side at the top. {{ui:Base point}} appears in the panel when the base point is somewhere else.

The size you type is used as it is: scaling a reference does not change it.

**Tags.** To send a tag such as `R-01` with a piece of equipment, select its reference and type {{ui:Tag, this insert}}. BimCraft gives the equipment it builds that tag. A tag is one line of at most 40 characters; a longer one is cut.

If the block has an attribute that holds the tag, choose that attribute under {{ui:Tag from attribute}} instead. Every reference that has the attribute then takes its tag from the attribute's value, and follows it when the value changes. This replaces the tags you typed on those references, and an empty value means no tag. {{ui:None, typed for each insert}} does not bring the typed tags back: each reference keeps the tag it has at that moment, and you can type a new one. To get the typed tags back, undo the choice.

A reference without the attribute keeps its own tag, which you type as before. If you rename or remove the attribute later, the tags stay but no longer follow it. After renaming it, choose it again under its new name.

## Redefine a block

To change every door at once, make a block with the same name:

1. Draw the new version of the door.
2. Type `B` and press {{key:Enter}}, and type `DOOR-900`.
3. At `Block "DOOR-900" already exists. Redefine it?`, type `Y` and press {{key:Enter}}.
4. Give the base point and select the new objects, as before.

Every reference to DOOR-900 now shows the new version.

Or edit the block itself: {{ui:Blocks}} › {{ui:More}} › {{ui:Edit block}} ({{cmd:BEDIT}}) opens it on its own, and {{ui:Save block}} puts it back. See [Block attributes](topic:attributes#change-a-block-the-block-editor).

## Count blocks and export a schedule

Type {{cmd:COUNT}} (or {{ui:Blocks}} › {{ui:More}} › {{ui:Count blocks}}), then:

- click one door: every door in this space is selected, and the history says how many there are here and in the whole drawing;
- or press {{key:Enter}}: the history lists every block with its count, most first;
- or type `E`, then `C` for a CSV of the counts (in the model, on sheets, in total) or `A` for one row per reference with its layer, position, rotation and every attribute value — a schedule you can open in a spreadsheet.

Unnamed blocks (dimensions, tables) and references inside other blocks are not counted. Cells that start like a formula (`=`, `+`, `-`, `@`) get a leading `'` so a spreadsheet shows them as text.

## Make a legend of the drawing <!-- MW.1261 -->

In the lab build. {{cmd:LEGEND}} (`LEG`) makes a table titled Legend: one row for each block in use, with a picture of it, its name and how many times it is placed.

1. Type `LEGEND` and press {{key:Enter}}. Or choose {{ui:Annotate}} › {{ui:More}} › {{ui:Legend}}.
2. To list layers too, type `L` and press {{key:Enter}}. Each layer in use gets a short line in its color, linetype and lineweight.
3. Click where the top left corner of the table goes.

Before you click you can also choose:

- `C`: leave out or show the count column.
- `W`: count only what is wholly inside a window. `O`: count only objects you select. `A`: count the whole drawing, model and sheets (the usual choice).
- `B`: leave out or show the block rows.

The `B`, `L` and `C` choices stay as you set them for your next legend, until you close CadCraft.

After you add or remove blocks, bring the legend up to date: type `LEGEND`, then `U`, and click the legend. The counts change and new blocks and layers gain rows. A description you typed in a cell (double-click the cell) is kept. A legend of selected objects asks you to select them again.

A block placed inside another block is counted once for every placement of the outer one. Unnamed blocks, such as dimensions and tables, and linked drawings are not listed. The pictures are ordinary block references grouped with the table, so the legend plots and saves with the drawing.

## When one click selects a whole drawing

A drawing that came in as one block, such as an imported DWG, selects as one object: a click anywhere on it picks all of it. The status line says why ("A block: its objects select as one. Explode (X) breaks it up."), and the right panel shows a note under its heading: "This is a block (name): several objects that select and move as one. Explode breaks it into its separate objects." with an {{ui:Explode}} button. Press it, or type {{cmd:EXPLODE}}, and a click then picks one object. It is one undo step.

Objects in a named group select together in the same way. The status line says how many objects were picked and in which group ("N objects selected, in group name. UNGROUP takes it apart."), and the panel note says "These objects are in a group (name), so one click selects all of them." with an {{ui:Ungroup}} button. {{ui:Ungroup}} or {{cmd:UNGROUP}} takes the group apart (one undo step) and a click then picks one object. {{cmd:EXPLODE}} on grouped objects answers that they are in a group, not a block, and points to {{cmd:UNGROUP}}; {{cmd:PICKSTYLE}} set to `0` lets a click pick one object without taking the group apart.

## Explode and purge

- {{cmd:EXPLODE}} (`X`) turns a selected block reference back into separate objects. The definition stays.
- {{cmd:PURGE}} (`PU`) removes block definitions that nothing uses any more. The history says how many it removed.

## Block names

A name can be up to 255 characters and can contain spaces, but it cannot start with an asterisk, and cannot contain `<` `>` `/` `\` `"` `:` `;` `?` `*` `|` `=` or a backtick. When you save DXF R12, names are written in capitals, other characters than letters, digits, `$`, `_` and `-` become `_`, and names are cut to 31 characters; the history says how many changed. Short names in capitals, digits and hyphens, like `DOOR-900`, survive unchanged. A saved DWG keeps names as you typed them, upper and lower case; only characters DWG does not allow change (a `|` becomes `$0$`, others become `_`).

## Keep the blocks you use most on tabs

Drag a block from the drawing onto the [Tool palettes](topic:tool-palettes) panel (`TP`), and it is one click away in every drawing.

## Write a block or objects to a file of their own

Type `W` ({{cmd:WBLOCK}}) and choose **Objects**, **Block** or **Entire drawing**. The result is a new DWG or DXF holding only the layers, styles and blocks it uses, with your base point as its origin. For objects you can keep them, turn them into a block, or delete them from this drawing.

## A QR code is a block too

{{cmd:QRCODE}} places a QR code as a block reference of filled shapes on the current layer: select it and run `QRCODE` again to change its text, or {{cmd:EXPLODE}} it to plain shapes. See [QRCODE](topic:commands).

## Common mistakes

- **The block landed far from the crosshair.** The base point was not on the objects. Make the block again with the base point on a corner or a hinge.
- **"No objects selected; nothing made."** You pressed {{key:Enter}} before selecting anything.
- **"This drawing has no blocks yet: F inserts one from a file, L from the library (or make one with BLOCK)."** Type `F` to bring a block in from another drawing, or `L` for the library. See [Insert from a file or the library](topic:insert-from-file-and-library).
- **"A viewport cannot go in a block."** Leave viewport frames out of the selection.
