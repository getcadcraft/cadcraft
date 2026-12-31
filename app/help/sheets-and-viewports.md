---
title: Set up a sheet with a title block and viewports
summary: Make a sheet (layout) with a border and title block, set the viewport scale, add a second viewport for a detail, and fill in the title block.
section: tasks
order: 120
keywords: new window, open in a new window, second window, second monitor, two monitors, 3d viewport, viewport view, front view, isometric viewport, shaded viewport, vp3d, adjust viewport, fade viewport, grey viewport, brightness, contrast, saturation, hue, imageadjust, iad, editfade, fade the rest, hide the rest, dim other viewports, refedit fade, copy layout, move layout, reorder layout tabs, rename layout, delete layout, duplicate sheet, -layout, layout, sheet, paper space, viewport, mview, vpview, makeviewport, mkvp, make viewport, rectangle, right-click, title block, scale, paper size, border, vports, plot scale, mspace, pspace, model space, enter viewport, double-click viewport
---

## What you will make

An A3 sheet with a title block, the whole plan in one viewport at 1:100, and a second viewport showing one corner at 1:20.

## Model and sheets

You draw the building on the {{ui:Model}} tab, at full size: a 6 m wall is 6000 units long in millimeters. A **sheet** (a layout) is a piece of paper, measured in millimeters or inches. A **viewport** is a window cut in the sheet that shows the model at a scale.

## Before you start

1. Open or draw a plan on the {{ui:Model}} tab.
2. Press {{key:Esc}} so nothing is selected.
3. In {{ui:Current settings}}, set {{ui:Units}} to the unit you drew in, for example {{ui:Millimeters}}.

Units matter: a viewport scale such as 1:100 means one millimeter on the paper shows 100 real millimeters, so CadCraft needs to know what one drawing unit is. A drawing left as {{ui:Unitless}} is taken to be in the paper's unit (millimeters on ISO paper, inches on US paper).

## Make the sheet

1. Click the {{ui:+}} button to the right of the tabs under the drawing, or type `LAYOUT` and press {{key:Enter}}, or click {{ui:New sheet}}.

A new tab, `Layout1`, opens. You should see a sheet on a darker desk: a border, a title block in the lower-right corner and one viewport above it showing the whole model at the largest standard scale that fits. The history names the paper: ISO A3 for metric and unitless drawings, Tabloid (ANSI B) for drawings in inches or feet.

2. Click {{ui:Extents}} to fit the sheet on screen.

## Choose the paper

1. Press {{key:Esc}} so nothing is selected. The right panel heading reads "Sheet: Layout1".
2. In {{ui:Name}}, type `A-101 Plan` and press {{key:Enter}}. The tab is renamed.
3. In {{ui:Paper}}, choose a size.
4. In {{ui:Orientation}}, choose {{ui:Landscape}} or {{ui:Portrait}}.

:::warning
Changing the paper does not move or resize what is already on the sheet. After changing it, check that the border, the title block and the viewport still fit, and move or resize them with grips. Switching between millimeter and inch paper keeps the numbers, so everything changes size: the status bar warns you.
:::

## Set the viewport scale

1. Click the viewport's frame (its edge). The panel heading reads "Viewport".
2. In {{ui:Scale}}, choose `1:100`.

The model inside the viewport redraws at 1:100, centered where it was. The list offers metric scales from 10:1 to 1:10000; drawings in inches or feet also get architectural scales (1/4" = 1'-0" and the like) and engineering scales (1" = 20' and the like). {{ui:Fit the whole model}} sets an exact, non-standard scale that fits everything.

3. If the plan is no longer centered, change {{ui:X}} and {{ui:Y}} under {{ui:View center (model)}} in the right panel: they are the model point shown in the middle of the viewport.

## Show part of the model in a viewport

1. With the viewport selected, click {{ui:Pick a window on the model…}} in the right panel (or type `VPVIEW` and press {{key:Enter}}).
2. CadCraft switches to the {{ui:Model}} tab. Click one corner of the area to show.
3. Click the opposite corner.

You are back on the sheet, and the viewport shows that area at the largest standard scale that fits; the history says which. {{ui:Show the whole model}} goes back to the whole plan at a standard scale.

## Make a viewport from a rectangle on the model

When you know what you want to show, start from the model.

1. On the {{ui:Model}} tab, draw a rectangle round the part to show (`REC`).
2. Right-click the rectangle and choose {{ui:Make viewport}}, or select it and type `MAKEVIEWPORT` (`MKVP`). With nothing selected the command asks for two corners instead, or `O` to pick an object.
3. Type the sheet's name or number, or `New` for a new sheet. The prompt shows its default in angle brackets (the sheet you are on, else the first sheet, else `New`) and {{key:Enter}} takes it. A new sheet comes with its border and title block and only this viewport.
4. Type the scale, for example `1:50`, or press {{key:Enter}} to take the one shown in angle brackets: the largest standard scale at which the rectangle fits the sheet.
5. On an existing sheet, click where the center of the viewport goes, or press {{key:Enter}} to center it. A new sheet's viewport is centered; move it with its grip.

The viewport is exactly the rectangle's size at that scale and shows exactly that window, so nothing outside the rectangle shows. If it is bigger than the sheet's drawing area the history says so: enlarge the border or pick a smaller scale. One undo takes the viewport (and a new sheet) away. {{cmd:VPVIEW}} does the reverse: it aims a viewport that is already on a sheet.

## Add a second viewport for a detail

1. Make room on the sheet: select the first viewport and drag a corner grip to make it smaller.
2. Type `MV` and press {{key:Enter}}, or click {{ui:Viewport}} in the Sheets group.
3. Click one corner of the new viewport on the sheet.
4. Click the opposite corner.

The new viewport shows the whole model. The history says its scale.

5. Click the new viewport's frame.
6. Click {{ui:Pick a window on the model…}} and pick a small area round one corner of the plan.
7. In {{ui:Scale}}, choose `1:20`.

Viewport frames are on the layer `Viewports`, which is set not to plot, so the frames show on screen but not in the PDF.

## Fill in the title block

The title block is made of ordinary lines and text on the layer `Title block`. It starts with the drawing name, the scale of the first viewport, today's date and the sheet number.

1. Double-click the large title text. An editing box opens over it.
2. Type the title of the sheet.
3. Click {{ui:OK}}, or press {{key:Mod+Enter}}.

Do the same for the other fields. Use {{cmd:TEXT}} to write in the empty "DRAWN BY" cell. The SCALE text does not update itself when you change a viewport's scale: edit it by hand.

## Draw on the sheet

Anything you draw on a sheet tab is on the paper, in paper units: text 3.5 high is 3.5 mm tall on an ISO sheet. Notes, north arrows and sheet borders belong here.

To change the plan itself, go to the {{ui:Model}} tab, or work through a viewport (next section); every viewport shows the change.

## Work on the model through a viewport

1. Double-click inside a viewport, away from its frame. Or type `MS` and press {{key:Enter}}: with one viewport on the sheet it goes straight in; with several, click inside the one you want.

The frame is drawn heavier, the history says you are inside, and the sheet's tab stays selected. Everything you draw or change now is on the model, in model units, as on the {{ui:Model}} tab: a line drawn inside a viewport at 1:100 is in real millimeters. Layers frozen in this viewport cannot be picked here.

2. Turn the wheel or drag with the middle button to zoom and pan what the viewport shows. The sheet stays where it is.
3. Double-click anywhere outside the frame, or type `PS` and press {{key:Enter}}.

You are back on the sheet. The viewport keeps the view you left it with; {{key:Mod+Z}} puts the old view back in one step. Clicking any tab under the drawing also leaves the viewport.

:::note
A viewport whose display is locked ({{ui:Display locked}} in Properties) keeps its view: inside it, pan and zoom move the whole sheet instead. A viewport that is turned off cannot be entered.
:::

### Open the model where a viewport looks

To go to the {{ui:Model}} tab at the very place a viewport shows, hold {{key:Mod}} and double-click the viewport. Or right-click it, select it and choose {{ui:Open in Model here}} in Properties or in its object menu, or type {{cmd:VPMODEL}}. The model opens with the same centre, the same extent (as large as the window takes it) and the same turn. {{ui:Zoom previous}} (`ZOOM P`) goes back to the model view you had before.

The viewport is not changed. A pan or zoom you made inside an active viewport is kept first. A viewport that shows a 3D view cannot be opened this way, and a window that shows only one sheet asks you to use the main window. A plain double-click still works on the model through the viewport.

### Fade or hide the rest of the sheet

While you are inside a viewport, the title block, the notes and the other viewports can be pale or gone, so you see only what you are working on. The bar at the top says you are working inside and has three buttons: {{ui:Show}} (as it always was), {{ui:Fade}} and {{ui:Hide}}. Use the arrow keys to move between them. Your own viewport and the paper stay.

Type {{cmd:EDITFADE}} to see the state, or {{cmd:EDITFADE}} `80` to fade the rest by 80 percent (5 to 90). Settings › CadCraft › {{ui:The rest while working inside}} sets the same choice and the amount, and {{ui:Reset}} puts the defaults back. The choice is kept for you, not saved in the drawing.

The same choice applies when you edit a block where it sits ({{cmd:REFEDIT}}). With {{ui:Hide}}, objects outside the block are not drawn and cannot be snapped to. Plots, PDF and image exports and thumbnails are never faded or hidden.

## Show the 3D solids in a viewport

A viewport can look at your 3D solids instead of the plan. Select the viewport and, in {{ui:Properties}}, set {{ui:View}} to {{ui:Front}}, {{ui:Back}}, {{ui:Left}}, {{ui:Right}} or one of the four isometric corners, then {{ui:Visual style}}. Or type {{cmd:VP3D}}, pick the viewport and answer the two questions. {{ui:Plan}} is the drawing as before.

The {{ui:Visual style}} list also offers the drawing's own [visual styles](topic:visual-styles), and the {{ui:Layers}} panel can change the color and linetype of the solids in that viewport only.

- **Hidden line** draws the edges you can see. **Wireframe** draws every edge, the hidden ones too. **Shaded** is a picture of the solids, lit from one side. **Shaded with edges** is that picture with the edges drawn over it.
- The scale is the viewport's scale: one unit of the model is the same length on paper as in a plan viewport, so at 1:10 an edge of 800 mm measures 80 mm on the sheet. The viewport looks at the point it is aimed at, so {{ui:Show the whole model}} and {{cmd:VPVIEW}} still center it.
- Change the solids on the {{ui:3D}} tab and go back to the sheet: the viewport shows the new shape. It is drawn again only when the solids, the view or the size change, not at every pan.
- The plot and the PDF write hidden line and wireframe as lines (they stay sharp when you zoom in) and the shaded picture at 300 dots per inch, at most 4096 dots on a side; a bigger viewport is written at a lower resolution. Everything is cut off at the viewport's frame. Shaded views are drawn by CadCraft itself, so they also show on a computer where the 3D tab will not start.
- DWG and DXF keep the view, the style, the scale and the height of the point the viewport looks at. A viewport made in another program with a turned view direction opens as the nearest of these views, or as a kept direction.
- Flat drawing objects (lines, arcs, polylines, hatch outlines, text) are drawn in the 3D viewport too, each at its height (its elevation, 0 when it has none), as lines in the same view and scale. They are drawn over the solids, not hidden behind them, and text stays upright at its place.
- Layers frozen in this viewport (the snowflake in the last column of the layer list) hide their objects here. The solids are on the layer `CC-3D`: freeze it in this viewport to leave them out of it.
- {{ui:Use the 3D tab's view}} (in {{ui:Properties}}, or {{cmd:VP3DTAB}}) copies the direction the {{ui:3D}} tab looks in now into the selected viewport. A direction that is front, a side or an isometric corner becomes that view; straight down becomes {{ui:Plan}}, which does not show CadCraft's own solids; any other is kept as a direction. Only the direction is taken: a sheet view is parallel, with no perspective. Without a 3D tab open yet, the view saved with the drawing is used.
- Plots to SVG and PNG carry the shaded picture as the PDF does (the same 300 dots per inch, 4096 dots at most on a side).
- Not here: dimensions through a 3D viewport, perspective, sections and materials.

## Adjust what a viewport shows

Make a plan pale behind your notes, or grey, without touching the model or the other viewports.

1. On the sheet, click the viewport's frame.
2. In {{ui:Properties}}, open {{ui:Adjust view}}. Drag a slider or type a value: {{ui:Fade}} `60` and {{ui:Saturation}} `0` give a pale grey view.
3. {{ui:Reset}} beside a row puts that value back. {{ui:Reset all}} puts the viewport back as it was.

| Setting | Range | Unchanged |
|---|---|---|
| Brightness | 0 to 100 | 50 |
| Contrast | 0 to 100 | 50 |
| Fade (towards the paper) | 0 to 100 | 0 |
| Saturation | 0 to 200 % | 100 |
| Hue | -180 to 180 degrees | 0 |

You can also select the frame and type {{cmd:IMAGEADJUST}} (or `IAD`). Several viewports are set together, and a row shows **Mixed** where they differ. Each change, and each drag of a slider, is one undo step.

- **What changes:** lines, fills, hatches, text, PDF underlays and pictures seen through this viewport. A picture that has its own adjustment gets that first, then the viewport's. The title block, the sheet's own notes, the viewport frame, the other viewports and the model stay as they are.
- **Inside the viewport** ({{cmd:MSPACE}} or double-click) the adjustment stays on, so what you see is what plots.
- **PDF:** the lines and text stay lines and text; only their colors change.
- **Files:** DWG and DXF keep the values as CadCraft's own data on the viewport. Other programs show the view without them.
- **Not changed:** a point cloud under the drawing. In an SVG export, pictures keep their own colors.

## Label a view with its name

A view title under a viewport can show the viewport's view name and keep up with it:

1. Give the view a name: select the viewport's frame and fill in {{ui:View name}} in Properties — or save the view on the {{ui:Model}} tab with {{cmd:NAMEDVIEW}} and, with the viewport selected, type `VPVIEW`, `V` and the view's name: the viewport shows that view and takes its name.
2. Type `VIEWLABEL` (`VL`) and press {{key:Enter}}, then click where the label goes ({{key:Enter}} puts it under the viewport's lower-left corner).

When the view name changes, the label changes with it, in the same undo step.

## Freeze a layer in one viewport

To hide a layer in one viewport but not the others (furniture in a detail, say):

1. Select the viewport's frame, or work inside it (double-click).

The {{ui:Layers}} panel gets one more button on each row, and a line above the list says so.

2. Click that button on the layer's row.

The layer disappears from that viewport only. Click again to thaw it; {{key:Mod+Z}} undoes either. For several layers or viewports at once, type `VPLAYER`: `F` (Freeze) or `T` (Thaw), the layer names (`A-*` takes every layer starting with A-), then `C` (Current), `A` (All) or `S` (Select). `VPLAYER` `V` (Vpvisdflt) picks layers that new viewports start frozen in.

A layer can also look different in one viewport. With the viewport selected, set the color, linetype, lineweight or transparency on the layer's second line in the {{ui:Layers}} panel, or use `VPLAYER` `C` (Color), `L` (Linetype), `LW` (LWeight) or `TR` (TRansparency). `R` (Reset) takes them off. See [Viewport class and layer overrides](topic:viewport-overrides).

## A sheet in a window of its own

This is in the lab build (0.16).

With two monitors you can have the model on one and a sheet on the other. Right-click a sheet tab (or the Model tab) at the bottom of the drawing and choose {{ui:Open in a new window}}. From the keyboard, move to the tab and press the menu key or Shift+F10.

The new window shows that sheet with its own command line, toolbar, zoom and pan. It has no side panels, so the sheet gets the room. Its toolbar is one row of the classic bars, whatever layout the main window uses; scroll it sideways to reach the rest. It works on the same drawing as the main window:

- An edit in either window shows in the other at once, including through the viewports.
- There is one undo history. Undo in either window takes back the last change, whichever window made it.
- When both windows show the same sheet, they share the selection. The clipboard is always shared, so you can copy in one window and paste in the other.
- Opening, saving and closing drawings ({{ui:New}}, {{ui:Open}}, {{ui:Save}}, {{ui:Save as}}, {{ui:Close}}) stay in the main window. Closing the main window closes the other one, and so does switching the main window to another drawing. A window whose sheet is deleted closes too.

The window reopens where you last left it. If nothing opens, the browser has blocked the new window: allow pop-ups for this site and choose the menu entry again.

## More sheets

Each {{ui:+}} adds another sheet (`Layout2`, `Layout3` …) with the next sheet number.

## Copy, rename, delete or move a sheet

Right-click a sheet's tab under the drawing. The menu has:

- {{ui:Copy this sheet}}: a duplicate with its title block, viewports (scale, view and frozen layers), notes and paper, placed right after the original and opened. It is called `Name (2)`; rename it next.
- {{ui:Rename}}: the tab turns into a box. Type the new name and press {{key:Enter}} ({{key:Esc}} keeps the old one). A name must not be empty, `Model` or one another sheet has.
- {{ui:Delete this sheet}}: it goes without asking; {{key:Mod+Z}} brings it back.
- {{ui:Move to the start}}, {{ui:Move left}}, {{ui:Move right}}, {{ui:Move to the end}}: change the order of the tabs.

You can also drag a tab to a new place: a bar shows which side of the other tab it will land on. The order of the tabs is the order {{cmd:PUBLISH}} puts the sheets in the PDF.

From the command line, type `-LAYOUT` and press {{key:Enter}}, then choose an option: `New`, `Copy`, `Delete`, `Rename`, `Move` (to a place number, or `Start` or `End`), `Set` (open a sheet by name) or `?` (list the sheets). `LAYOUT` on its own still just makes a new sheet. You can also rename the open sheet, or delete it, in the right panel after pressing {{key:Esc}}: {{ui:Name}} and {{ui:Delete this sheet}}.

Plot a sheet with {{ui:Plot this sheet}} or {{key:Mod+P}}; see [Plot to PDF](topic:plot-pdf).

## Common mistakes

- **The viewport shows nothing.** The model is empty, or the view is aimed somewhere else. Select the frame and click {{ui:Show the whole model}}.
- **The scale list shows only ratios and no feet-and-inch scales.** Set {{ui:Units}} to {{ui:Inches}} or {{ui:Feet}} on the {{ui:Model}} tab.
- **1:100 looks ten times too big or small.** The drawing units are wrong. Set {{ui:Units}} to what one unit really is.
- **Clicking the plan inside the viewport selects nothing.** On a sheet you select the sheet's own objects. Double-click inside the viewport first to work on the plan through it.
- **Clicks outside the viewport do nothing.** You are inside a viewport: double-click outside it, or type `PS`, to work on the sheet again.
- **"Viewports go on a layout. Open a layout tab (or make one with LAYOUT) first."** {{cmd:MVIEW}} only works on a sheet tab.
