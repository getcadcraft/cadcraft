---
title: What's new in 0.12 (earlier)
summary: Page setups and plot styles, PDF with searchable text, parametric blocks, DXF 2000 to 2018, polygon selection, plan tools, shapefiles and GeoJSON, and a Simple layout.
section: start
order: 6
keywords: whats new 0.12, earlier release, whats new, what's new, 0.12, release notes, changelog, changes, version, new features, page setup, plot preview, ctb, stb, plot styles, pdf, parametric blocks, dxf, binary dxf, polygon selection, quick select, hatch library, pocket door, floors, shapefile, geojson, pack, conic, simple layout
---

This is what changed in CadCraft 0.12, compared with 0.11. The big parts are plotting, parametric blocks and the way a selection is made.

## New

### Plotting

- **Page setups and plot styles.** Named page setups are saved in the drawing, there is a plot preview, you can add your own paper sizes, and CTB and named (STB) plot styles have an editor. See [Plot to PDF](topic:plot-pdf).
- **Better PDFs.** A PDF plot carries the drawing's own fonts as searchable text, one layer per drawing layer, many sheets in one file, and writes each block once.

### Blocks

- **Parametric blocks.** Blocks that stretch, flip, repeat and take their sizes from a table, with grips and twenty starter blocks in the Library. See [Parametric blocks](topic:parametric-blocks). Dynamic blocks from DWG files stretch, move, flip and scale from grips and Properties. See [Dynamic blocks](topic:dynamic-blocks).

### Selecting and drawing

- **Selection.** Window and crossing polygons, a pick list for objects that lie on top of each other, and one-word commands such as select all lines, by color, by layer or duplicates. Layer filters by rule. See [Select objects](topic:select-objects).
- **Plans.** Pocket doors and a door and window design panel, a hatch library and pattern editor with brick and timber hatches at real size, a floors panel, and a rectangle in model space made into a viewport at a chosen scale. See [Hatch and fill areas](topic:hatch) and [Floors](topic:floors).
- **Curves.** Conic arcs, tween curves, and splines turned into polylines with arc segments. See [Splines](topic:splines).

### Files

- **DXF.** Saved in the 2000 to 2018 versions, as text or binary, keeping objects CadCraft does not draw. See [Open DWG, save DXF](topic:open-dwg-save-dxf).
- **Working with others.** Pack a drawing with everything it uses into one zip, bring in shapefiles and GeoJSON, and copy a selection to other programs as a vector picture. See [Copy and paste](topic:copy-paste).

## In every app

- **A Simple layout for a first session.** Few tools as big buttons, and one button that brings every tool back. See [The Simple layout](common:simple-layout).
- **About CadCraft.** The Help menu has an About entry that opens the About dialog.
