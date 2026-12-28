---
title: Viewport class and layer overrides
summary: On a sheet, hide a class, or give a class or a layer another look, in one viewport only; the model and the other viewports stay as they are.
section: tasks
order: 121
keywords: hide in viewport, hide object in viewport, VPHIDE, VPSHOW, show in viewport, viewport, layer override, viewport layer color, viewport linetype, viewport lineweight, viewport transparency, class override, viewport override, hide class in viewport, sheet, layout, VPLAYER, plot, Vectorworks
---

A sheet often shows the same model more than once: a plan with the furniture and a plan without it, or a lighting plan where only the lights are in color. A viewport class override changes how one [class](topic:classes) shows **in that viewport only**.

1. Open the sheet and select one viewport.
2. Open the Classes panel (`CLASSES`) and pick the class.
3. Under {{ui:This viewport}}, tick {{ui:Hide in this viewport}}, or set {{ui:Color here}}, {{ui:Lineweight here}} or {{ui:Fill here}}.

The list below shows every class this viewport changes. {{ui:Clear this viewport's overrides}} takes them all off. Each change is one undo step.

## What an override changes

- **Hide** hides the class and every class under it in this viewport.
- **Color, lineweight and fill** change the objects of the class whose value is not set on the object itself, that is, objects that take it by class or by layer. An object with its own color keeps it, as with a viewport layer override.

Overrides show on screen and in plots and PDFs, including a sheet set published to PDF. They work together with the viewport's frozen layers and layer overrides.

Overrides are saved with the drawing in DWG and DXF (with the class list, in the block `CADCRAFT_CLASSES`) and come back on the same viewport when the file is opened in CadCraft.

## Layer overrides in a viewport

A layer can have its own color, linetype, lineweight and transparency in one viewport, for example furniture gray, thin and dashed on one plan only. No second layer and no copy of the drawing is needed.

1. Open the sheet and select one viewport (or double-click inside it).
2. In the {{ui:Layers}} panel, each layer now has a second line under {{ui:In this viewport}}: color, linetype, lineweight and transparency (0 to 90 percent).
3. Set what you want. A faded cell shows the layer's own value. A changed cell is marked and has an ✕ that takes the change off again.

{{ui:Clear this viewport's layer overrides}}, under the list, takes them all off. The same four columns are in the Layer manager ({{cmd:LAYER}}) when a viewport is selected.

With {{cmd:VPLAYER}}: choose `C` (Color), `L` (Linetype), `LW` (LWeight) or `TR` (TRansparency), type the value, then the layer names (commas between, `*` and `?` as wildcards), then `C` (Current), `A` (All) or `S` (Select). `R` (Reset) thaws the layers you name and clears their overrides. `?` lists what the viewport changes. One run of the command is one undo step. A linetype must be one that {{cmd:LINETYPE}} `?` lists.

An object with its own color, linetype, lineweight or transparency keeps it; the override changes what is taken from the layer. Overrides show on screen and in plots and PDFs; a monochrome or grayscale plot style still decides the printed color.

Layer overrides are saved in DWG and DXF and come back in CadCraft; in a DXF other programs do not see them, and the history says so. They are not part of layer states.

In a viewport with a 3D view, color, linetype and lineweight also drive the 3D solids on the layer, and two more cells set their hidden edges. See [Visual styles](topic:visual-styles).

## Hide single objects in one viewport

To leave out one object, or a few, in one viewport only, you do not need a layer of their own.

1. Open the sheet. Go inside the viewport (double-click it, or run {{cmd:VPHIDE}} with the viewport selected: it takes you inside).
2. Run {{cmd:VPHIDE}} (alias `VPH`; {{ui:Sheets}} menu, {{ui:Hide in viewport}}) and pick the objects. You can select first, then run the command.
3. The objects disappear from this viewport. The model and every other viewport still show them.

{{cmd:VPSHOW}} (alias `VPS`, {{ui:Show in viewport}}) brings them back. While it asks, the hidden objects are drawn pale; click one to show it again, or choose `All` for every one. Both commands are one undo step each.

A hidden object stays out of the plot and the PDF for that viewport, and you cannot pick it or snap to it through that viewport. {{ui:Properties}} for the viewport frame shows {{ui:Hidden objects}}, the number it hides. A copy of the viewport hides the same objects; showing them in the copy does not change the original.

The list is saved with the drawing in DWG and DXF and comes back on the same viewport when you open the file in CadCraft. A block or a linked drawing is hidden as a whole. {{ui:All}} in {{cmd:VPSHOW}} clears the list.

## Adjust what a viewport shows

To change the whole view rather than one class, select the viewport's frame and use {{ui:Adjust view}} in {{ui:Properties}} (or {{cmd:IMAGEADJUST}}): brightness, contrast, fade, saturation and hue, each with its own reset. It is applied after the layer and class overrides. See [Set up a sheet with a title block and viewports](topic:sheets-and-viewports).
