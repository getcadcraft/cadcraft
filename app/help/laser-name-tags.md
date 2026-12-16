---
title: Burn a batch of name tags, each with its own name and number
summary: Draw one tag, load a list of names, set a serial number and burn five different tags from one job in the Laser panel.
section: tasks
order: 139
keywords: variable text, serial number, name tags, name badge, rating plate, numbered parts, CSV, list of names, copies, grid, batch, laser, laser cutter, laser engraver, LASER
---

You need five name tags, each with a different name and a number that counts up. In this walkthrough you draw one tag and the {{ui:Laser}} panel makes the other four. This is in the lab build. All the rules and limits are in [Text that changes from piece to piece](topic:laser-cutting#text-that-changes-from-piece-to-piece).

:::warning
Wear eye protection that fits your laser, keep the lid closed where there is one, and never leave a running laser alone.
:::

## Draw one tag

1. Make two layers, CUT and TEXT, and give them different colors.
2. With CUT as the current layer, type `REC`, then `0,0` and `@60,20`: a tag 60 by 20 mm.
3. Make TEXT the current layer. Type `DT`, then the start point `4,12`, the height `5`, the rotation `0` and the text `SN {serial}`. Press {{key:Enter}} on an empty line to finish.
4. Type `DT` again: start point `4,4`, height `4`, rotation `0`, text `{name}`.

The words in braces are places to be filled in. `{serial}` is the number; `{name}` must match a heading in your list.

## Choose what each layer does

1. Type `LASER` and press {{key:Enter}}.
2. Set the layer CUT to **Cut** and the layer TEXT to **Engrave lines**, with a power and speed you have tested on this material.

## Fill in the number and the list

1. Make a list in a text editor or a spreadsheet and save it as a CSV file named `names.csv`. The first line is the heading:

```
name
Anna
Boris
Carla
Dmitri
Ewa
```

2. Under {{ui:Variable text and copies}}, set {{ui:Next serial number}} to `101` and {{ui:Digits}} to `4`.
3. Press {{ui:Load CSV list…}} and pick your file. Each row is one tag. Untick a row to leave it out.

## Lay out the tags

1. Set {{ui:Copies across}} to `3` and {{ui:Copies down}} to `2`. The gaps between tags are {{ui:Gap across (mm)}} and {{ui:Gap down (mm)}}.
2. Above the preview the panel says five pieces on one bed, serial 0101 to 0105. The sixth place stays empty.
3. Step through the tags with the arrows and read each one before you burn.

With more tags than one grid holds, the job has several beds and stops between them: change the material, then press resume.

## Save or send

1. Set your work zero at the lower left corner of the whole grid, and check there is room for it: here 184 by 42 mm.
2. Press {{ui:Save G-code…}} and send the file with your laser's own program. Where you can connect from the browser, frame the job and then send it: see [Send from the browser](topic:laser-cutting#send-from-the-browser).

## Make more later

Saving or sending moved the next serial number on to 0106, and it is kept with your drawing: save the drawing. The list is not kept, so load it again next time. To remake a tag, type its number back into {{ui:Next serial number}} and tick only its row.
