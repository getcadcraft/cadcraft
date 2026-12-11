---
title: Content from a drawing
summary: Take blocks, layers, linetypes, text styles and dimension styles from another DWG or DXF, without opening it, and bring only the ones you tick into the drawing you are working in.
section: tasks
order: 121
keywords: content, adc, design center, content from a drawing, import layers, copy layers from another drawing, import dimension style, copy dimstyle, import text style, import linetype, load linetype, resource manager, office standard, reuse, blocks from another drawing, template
---

You start a drawing and want the office's layers, a dimension style and a few blocks from last month's job. You do not have to open that job.

## Bring things in

1. Type {{cmd:CONTENT}} (short: `ADC`), or choose {{ui:From a drawing…}} in the {{ui:Blocks}} panel, or {{ui:Blocks}} › {{ui:More}} › {{ui:Content from a drawing}}.
2. Click {{ui:Choose a file}} and pick a DWG or DXF. It is read on this computer; it is not opened as a drawing and nothing is uploaded.
3. Five lists show what it holds, each with its count: {{ui:Blocks}} (with a small picture), {{ui:Layers}}, {{ui:Linetypes}}, {{ui:Text styles}} and {{ui:Dimension styles}}. A row marked {{ui:here}} names something this drawing already has. {{ui:Filter by name}} narrows all five.
4. Tick rows, or the box in a heading for all the rows it shows, and click {{ui:Bring in}}.

The history says, for each list, what was added, what was kept and what was replaced. One {{key:Mod+Z}} takes all of it back.

Layer `0`, `Defpoints` and unnamed blocks are not listed. A list longer than 5,000 rows shows the first 5,000 and says how many more there are.

## What comes with it

You do not need to tick what an item depends on. These come too when this drawing does not have them:

- a layer's linetype;
- a dimension style's text style and arrowhead blocks;
- a block's layers and their linetypes, its text and dimension styles, and the blocks inside it.

What comes along this way never overwrites anything here. A text style names a font; the font itself is not copied, and the history says when this computer does not have it.

## A name that is already here

The one here is kept, and the history lists it as kept. Tick {{ui:Replace what exists}} to give the ticked items the file's settings instead:

- **Layers** take the file's color, linetype, lineweight and plot setting. On, off, frozen and locked stay as they are here.
- **Text styles and dimension styles** change, and the text and dimensions that use them change with them.
- **Blocks** are redefined, with the blocks inside them, and every reference follows. The history says how many references that is. When the block's attributes changed, run {{cmd:ATTSYNC}} to bring the references' attributes up to date.

A linked drawing (xref) is never replaced by a block of the same name.

## Place a block straight away

{{ui:Place}} on a block row brings the block in with what it needs, closes the dialog and starts {{cmd:INSERT}} with it. Bringing in and placing are two undo steps.

## Drawings in other units

Block definitions keep their own numbers. When the file's units differ (millimeters into inches, say), {{ui:Place}} inserts at the matching scale, as {{cmd:INSERT}}'s `File` option does, and the history states the scale; if you insert the block later with {{cmd:INSERT}}, type `S` and that scale. Sizes in text and dimension styles are copied as they are written. A file that states no units is asked about when you choose it.

## Recent files

The last eight files are listed. CadCraft Studio keeps their paths and reads them again from disk. A browser cannot reopen a file by itself: the last three you read stay ready until you close the page, and an older one is chosen again.

## Not covered here

Table and multileader styles, hatch patterns, plot styles and sheets are not taken from another drawing, and one file is read at a time. For a hatch pattern file, see [Hatch patterns](topic:hatch). For one block or a whole drawing as a block, see [Insert from a file or the library](topic:insert-from-file-and-library).
