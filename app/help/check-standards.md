---
title: Check a drawing against standards
summary: Save the office's layers, styles, linetypes and blocks from a model drawing as a standards file, then check any drawing against it and fix what differs before it is issued.
section: tasks
order: 122
keywords: standards, check standards, CHECKSTANDARDS, STANDARDS, CAD standards, office standards, standards file, ccstandards, drawing check, layer standard, wrong layer, bylayer, color override, purge layer, merge layer, ignore finding, QA before issue
---

Someone in the office keeps one drawing that is right: its layers, text and dimension styles, linetypes and blocks. Save it as a standards file, and anyone can check their drawing against it and fix what differs.

## Try it: a room with three findings

You will make a small model drawing, save it as a standard, then check a second drawing that differs from it in three ways.

### Make the model drawing

1. In an empty drawing, click {{ui:New layer}} in the {{ui:Layers}} panel, type `WALL` and press {{key:Enter}}. Click its color swatch and give it color `1` (red).
2. Type `REC`, then `0,0`, then `@6000,4000`. Type `REC` again, then `200,200`, then `@5600,3600`. Type `ZOOM`, then `E`.
3. Type {{cmd:STANDARDS}}, set the name to `Office` and click {{ui:Save standards}}. `Office.ccstandards` is saved to your computer. Close the window.

### Draw one that differs

1. Type `NEW`. In the new drawing, make a layer `WALL` and give it color `5` (blue), then draw the same two rectangles.
2. Make a layer `JUNK` with color `3`. Draw a line on it: `L`, `4200,200`, `@0,3600`, {{key:Enter}}.
3. Click layer **0** in the list and draw another line: `L`, `200,1800`, `@2600,0`, {{key:Enter}}.
4. Click that line, set {{ui:Color}} to {{ui:Red}} in Properties, and press {{key:Esc}}.

### Check it

1. Type {{cmd:STANDARDS}}, click {{ui:Attach a file…}}, choose `Office.ccstandards`, then click {{ui:Check drawing}}. Three findings are listed: layer JUNK is not in the standard, layer WALL differs in color, and one object on layer 0 has its own color.
2. Click the last finding. The red line is selected and the view zooms to it.

### Fix the three findings

1. Click {{ui:Fix}} beside {{ui:Layer WALL differs: color}}. The walls turn red.
2. Beside the JUNK finding choose `WALL` in {{ui:Move to…}}, then click {{ui:Fix}}. The line moves to WALL and the layer JUNK is gone.
3. Click {{ui:Fix}} beside the last finding. The line follows layer 0 again, and the panel says {{ui:No findings.}}

Type `U` three times to take the three fixes back; the findings return. Now try {{ui:Ignore}} on one of them and open {{ui:Ignored}} to see it.

## Save the standards

1. Open the model drawing and type {{cmd:STANDARDS}}. In the classic toolbar layout it is also under {{ui:View}} › {{ui:More}} › {{ui:Standards files}}.
2. Under {{ui:Save standards from this drawing}}, give it a name and choose the rules: whether objects must take their color, linetype and lineweight from the layer, whether this drawing's blocks are the only ones allowed, and which text heights are allowed (leave the field empty for any).
3. Click {{ui:Save standards}}. You get a `.ccstandards` file to share.

The file holds each layer's color, linetype, lineweight and plot setting, the text styles, dimension styles and linetypes, a print of each block definition, the drawing units and length format, and your list of checks. It holds no geometry.

## Check a drawing

1. In the drawing to be checked, type {{cmd:STANDARDS}}, click {{ui:Attach a file…}} and choose the standards file.
2. Click {{ui:Check drawing}}, or type {{cmd:CHECKSTANDARDS}} at any time.

The panel stays open while you work and checks again after each change. Click a finding to select the objects and zoom to them.

| Check | What it finds | {{ui:Fix}} does |
| --- | --- | --- |
| Layers not in the standard | A layer the file does not name | Moves its objects, also those inside blocks, to the layer you choose in {{ui:Move to…}}, then removes the layer |
| Layers that differ | Color, linetype, lineweight or plot | Sets them to the standard |
| Text and dimension styles | A style of the same name with other settings | Sets the style to the standard; the text or dimensions that use it follow |
| Linetypes | A linetype that is missing or has another pattern | Adds or changes it |
| Own color, linetype or lineweight | Objects that do not follow their layer | Sets them ByLayer |
| Text heights | Text at a height the file does not allow | Sets the nearest allowed height |
| Unknown or changed blocks | A block the file does not list, or one drawn differently | Nothing: replace the block yourself, or ignore it |
| Units | Other drawing units or length format | Sets the length format; change drawing units with {{cmd:UNITS}} |
| Unused blocks | A block nothing uses | Removes it |
| Drawing damage | The number of errors {{cmd:AUDIT}} finds | {{ui:Run AUDIT}} |

{{ui:Fix all}} appears beside a check that has several findings of one kind. Every {{ui:Fix}} is one undo step, and so is {{ui:Fix all}}. {{ui:Fix}} changes the drawing at once: a layer set to the standard changes how everything on it looks and plots.

Objects on locked layers are left, and the panel says how many. Objects inside blocks are checked for their layer only, not for their own color, linetype or lineweight. Layers and blocks that come from a linked drawing are not checked.

## Ignore a finding

{{ui:Ignore}} leaves a finding as it is. It moves to {{ui:Ignored}} with your name and the date, and is saved in the drawing (DWG and DXF), so the next person sees it. {{ui:Restore}} brings it back.

## Choose and order the checks

Open {{ui:Checks and their order}}. Switch a check off, or drag it (or use the arrows) to move it. To keep your choice, type a name and click {{ui:Save set}}; the set stays with you in this app. {{ui:Save standards}} writes the order you are using into the file as its default.

## Where the file is kept

You can attach more than one file; where two name the same thing, the first one counts. In a browser the drawing keeps the file's name, and the browser keeps a copy of the last eight files you attached or saved. On another computer, attach the file again. CadCraft Studio keeps the file's path and reads it again at each check. A file that cannot be found is listed as missing, and the other checks still run.

## Not the same as the office standard

{{cmd:OFFICESTANDARD}} is the record shared with other CadCraft apps: text heights on paper, layer names, title block fields and templates. A standards file is for checking a drawing: it holds what each layer, style and block should be. To bring layers and styles into a drawing instead of checking them, see [Content from a drawing](topic:content-from-a-drawing).

## Limits

Standards files of other programs are not read. Drawings are not checked while you draw, and a folder of drawings cannot be checked in one go. On a very large drawing each check can take a while; close the panel while you draw.

To check what changed between two revisions of a drawing instead, see [Review what changed between two drawings](topic:review-changes).
