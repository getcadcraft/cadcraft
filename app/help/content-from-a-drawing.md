---
title: Content from a drawing
summary: Take blocks, layers, linetypes, text, dimension and multileader styles and pictures from another DWG or DXF, without opening it, and bring only the ones you tick into the drawing you are working in.
section: tasks
order: 121
keywords: import pictures, images from another drawing, logo, import multileader style, content, adc, design center, content from a drawing, import layers, copy layers from another drawing, import dimension style, copy dimstyle, import text style, import linetype, load linetype, resource manager, office standard, reuse, blocks from another drawing, template
---

You start a drawing and want the office's layers, a dimension style and a few blocks from last month's job. You do not have to open that job.

## Bring things in

1. Type {{cmd:CONTENT}} (short: `ADC`), or choose {{ui:From a drawing…}} in the {{ui:Blocks}} panel, or {{ui:Blocks}} › {{ui:More}} › {{ui:Content from a drawing}}.
2. Click {{ui:Choose a file}} and pick a DWG or DXF. It is read on this computer; it is not opened as a drawing and nothing is uploaded.
3. Lists show what it holds, each with its count: {{ui:Blocks}} (with a small picture), {{ui:Layers}}, {{ui:Linetypes}}, {{ui:Text styles}}, {{ui:Dimension styles}}, {{ui:Multileader styles}}, {{ui:Materials}}, {{ui:Pictures}}, {{ui:Hatch patterns}} and {{ui:Gradient fills}}. A row marked {{ui:here}} names something this drawing already has. {{ui:Filter by name}} narrows all of them.
4. Tick rows, or the box in a heading for all the rows it shows, and click {{ui:Bring in}}.

The history says, for each list, what was added, what was kept and what was replaced. One {{key:Mod+Z}} takes all of it back.

Layer `0`, `Defpoints` and unnamed blocks are not listed. A list longer than 5,000 rows shows the first 5,000 and says how many more there are.

## What comes with it

You do not need to tick what an item depends on. These come too when this drawing does not have them:

- the [materials](topic:materials-and-textures) a layer or a block uses, with their texture pictures;
- a layer's linetype;
- a dimension style's text style and arrowhead blocks;
- a block's layers and their linetypes, its text and dimension styles, the blocks inside it and the pictures in it.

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

## Pictures

{{ui:Pictures}} lists the image files the other drawing places, each with its size in pixels, how many times it is placed and {{ui:file missing}} when CadCraft does not have the file. A DWG or DXF keeps only a picture's name, so a picture is usually marked missing at first: click {{ui:Add the picture files}} and choose the files, or the folder that holds them.

Tick pictures and click {{ui:Bring in}}. With {{ui:Place the ticked pictures}} ticked you click the lower-left corner of each; it is placed once, at the size it had in the other drawing (scaled for other units as blocks are). Everything brought in is one undo step; {{key:Esc}} at a point brings in nothing. Unticked, a picture is only kept with the drawing, and {{cmd:IMAGEATTACH}} offers it beside choosing a file, for as long as the page stays open.

- A picture without its file is not brought in, and the history names it. A block that holds one comes in with the picture's frame, and the history says which file is missing.
- A file with the same name as a different picture already here comes in under a new name (`logo-2.png`); the one here is not changed. The same file is used again.
- This drawing keeps only the name too. {{ui:Save}} also writes the pictures brought in beside the drawing (in a browser, as downloads). Keep them with it: opening the drawing again asks for them.

## Hatch patterns and gradient fills

Two more headings list the fills the file's hatches use. **Hatch patterns** shows each pattern the file carries under its own name, with its picture (the patterns CadCraft has built in, such as ANSI31, are not listed; a brick or timber pattern is listed at real size and comes in as that kind). **Gradient fills** shows each gradient as a small swatch with its kind and colors; equal gradients are one row. A pattern with more lines or dashes than the hatch library holds is listed as not usable, with the reason. Two hatches of one name with different lines show once, the first, marked *differs in this file*.

Tick the ones you want and press {{ui:Bring in}}. A pattern joins the Hatch library's loaded patterns and {{cmd:HATCH}} can use it. With {{ui:Keep in Your patterns}} ticked it is also kept in this browser, under Your patterns, for your next visits (if the browser will not keep it, the history says it lasts until the page closes). A gradient is listed in the Hatch panel next to the Gradient tile, under its kind and colors, with its angle, centered state and stops; kept gradients are listed there too, at most 50. A name already there is kept unless {{ui:Replace what exists}} is ticked.

{{ui:Place}} on a pattern or gradient brings it in, closes the dialog and starts {{cmd:HATCH}} with it chosen; pick a closed area. Bringing a fill in changes nothing in the drawing, adds no undo step and does not mark the drawing as changed; only a hatch you make does.

When the file's units differ from this drawing's, pattern sizes are multiplied by the ratio, the way {{ui:Place}} scales a block (a millimeter pattern in an inch drawing by 1/25.4); a note under the lists says so when a pattern is ticked. 
## Not covered here

Table styles, plot styles and sheets are not taken from another drawing, and one file is read at a time. For a hatch pattern file, see [Hatch patterns](topic:hatch). For one block or a whole drawing as a block, see [Insert from a file or the library](topic:insert-from-file-and-library).
