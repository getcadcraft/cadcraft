---
title: Plot to PDF
summary: Make a PDF of a sheet at full size, or of the model at a scale or fitted to the paper, print it from the browser or from Studio, save it as a PNG, JPG, BMP, TIFF or SVG, or save it as one web page.
section: tasks
order: 130
keywords: show plot styles, preview plot styles on screen, showplotstyles, block attributes, object data, user properties, attribute values in the pdf, several windows, batch plot, frames, details, many pages, pagesetup, psetup, named plot style, stb, page setup manager, plot, print, printer, copies, png, jpg, jpeg, bmp, tiff, dpi, resolution, quality, svg, picture, pdf, publish, exportpdf, paper, scale, monochrome, grayscale, black and white, line weight, pen, page setup, plot window, plot style, plot style table, ctb, color dependent, screening, plotstyles, stylesmanager
---

## What you will make

A PDF of a sheet at full size, then a quick PDF of the model at 1:100, and a printout.

The PDF is made inside your browser; nothing is uploaded. It is a vector PDF: lines stay sharp at any zoom, and text can be searched.

## Plot a sheet

1. Click the sheet's tab under the drawing.
2. Press {{key:Mod+P}}, click {{ui:Plot}}, or type `PLOT` and press {{key:Enter}}.

The {{ui:Plot to PDF}} dialog opens. It says which sheet it plots and on what paper, "at full size … as you see it". The preview on the right shows the sheet.

3. In {{ui:Plot style}}, choose {{ui:Monochrome (black)}} for black lines, {{ui:Color (as drawn)}} to keep the colors, {{ui:Grayscale}}, or a table of your own (see [Plot style tables](topic:plot-pdf#plot-style-tables)). The sheet keeps this choice: it is saved with the drawing.
4. In {{ui:Line weight}}, choose a pen width from 0.13 mm to 0.70 mm. Lines with the default lineweight print at this width; lines with their own lineweight (layer or object, or their color's pen in the table) print at that.
5. Click {{ui:Download PDF}}.

The browser downloads a PDF named after the drawing and the sheet, for example `Drawing1-A-101 Plan.pdf`. The history reports its size in bytes and its paper size in millimeters.

A sheet always plots at 1:1 on its own paper. To change the paper, change it on the sheet itself (see [Set up a sheet](topic:sheets-and-viewports)). Layers set not to plot are left out, and so are viewport frames.

## Every sheet in one PDF

Type {{cmd:PUBLISH}} and the {{ui:Publish sheets}} list opens with every sheet of the drawing; {{key:Enter}} publishes them into one PDF, a page per sheet in list order, each at its own paper size. With two or more sheets, the {{ui:All sheets in one PDF}} button of the {{ui:Plot to PDF}} dialog does the same without the list. Each sheet plots with its own plot style table; a sheet with none chosen uses the one you last chose in the plot dialog, and the pen width you last chose. With a monochrome table, gradients print black like everything else: pick a color table on the sheet to keep them in color.

## Sheets from several drawings

- {{ui:Add drawings…}} (or drop files on the list) adds other drawings: tick the layouts you want, and {{ui:Model}} for the model space, then {{ui:Add these sheets}}. Add the picture files a drawing uses the same way.
- Drag a row to change the order (or press {{key:Alt+Up}} or {{key:Alt+Down}} in its name box), type over a sheet's name, remove it with ×.
- The page setup column plots the sheet on one of the drawing's named page setups, or {{ui:As saved in the layout}}.
- {{ui:Publish to}} makes {{ui:One PDF}} or {{ui:A PDF per sheet}} (several files come in a zip). {{ui:Pictures}} can cap the resolution of pictures.

The sheets of all drawings go into one PDF: a picture, a font and a repeated block used on several sheets are stored once, so the file is smaller than the separate ones. The history says how many sheets and bytes, and what was stored once. Title blocks of the other drawings are plotted as those drawings were saved. For a worked example with two drawings, see [Publish several drawings as one PDF](topic:publish-many-drawings).

## Bookmarks, links and gradients

- **{{ui:Bookmarks}}.** A bookmark per drawing with its sheets under it (only the sheets when all come from one drawing). Tick {{ui:Named views as bookmarks}} to put each sheet's named views under it.
- **{{ui:Links}}.** An object or text with a hyperlink is a link you can click in the PDF, over the area it covers. A hyperlink that names a drawing, a sheet or a named view in the same PDF goes to that page: `structure.dwg`, `structure.dwg#S-101 Frame` or `#S-101 Frame`. A callout or text holding the sheet number of a sheet view goes to that sheet. Hyperlinks inside block definitions are not carried.
- **Gradient hatches** are written as smooth PDF shadings, not as strips. A gradient with a see-through color stop is still written as strips.

## Keeping the list: .dsd files

{{ui:Save list…}} writes the sheet list, the output choice, bookmarks and links into a `.dsd` file; {{ui:Load list…}} reads one back. `.dsd` is a plain text format that other CAD software also writes; settings CadCraft does not use stay in the file when you save it again. A list that asks for DWF or a plotter is published as PDF.

A `.dsd` holds the file paths of the computer that saved it. The browser cannot open them, so CadCraft matches drawings by file name: add the files, or choose their folder with {{ui:Look in a folder…}}. Drawings not found are listed, never skipped silently, and if you publish anyway the history names each one. CadCraft Studio first tries the paths in the list.

Typed forms: `-PUBLISH` asks for a `.dsd` file (select its drawings with it, if you like) and publishes it without the list; `+PUBLISH` opens the list with a `.dsd` asked for first. In a script, {{cmd:PUBLISH}} asks `Sheets to plot [All/Some]` and plots the open drawing.

## What the PDF carries

A plotted PDF is more than lines:

- **Text is text.** Every text is written as real text, so you can search and copy it. When a text style names a font that is a TrueType file (for example `arial.ttf`) and the computer can hand it over, the text is written in that font and the PDF carries a small copy of it with only the letters used. The history says which fonts were embedded. In a browser, the first time a text style names a font that CadCraft does not carry itself, the browser may ask whether CadCraft may see the fonts on your computer; if you say no, that text prints in the standard font. In CadCraft Studio there is no question: it reads the TrueType fonts installed on your computer (the system font folders and your own fonts folder, and nothing else), so a text style that names Arial, Segoe UI or any other installed TrueType font is embedded. A font the computer does not have, an OpenType font with PostScript outlines, and a font whose license does not allow embedding are not embedded: that text prints in the standard font, and the history names the font and its text style.
- **Layers.** When the plot uses two or more drawing layers, each one is a layer in the PDF (a drawing that uses a single layer has nothing to switch, so it gets none). In a PDF reader's layers panel, turn a layer off to hide it and on to bring it back. Layers set not to plot are not in the file. The history says how many layers the PDF has.
- **Repeated blocks are written once.** When a block is placed many times, the PDF holds one drawing of it and places it again each time, so the file is smaller and quicker to open. A block that is stretched unevenly, holds filled shapes or a hatch, or holds text and is mirrored is drawn out in full, as before; so are attribute values, which differ per block (the drawn letters: to carry the values as data too, see the next point). The history says how many insertions were shared.
- **Block attributes as properties.** A PDF can also say which marks on the page are a block and what its attribute values are, for PDF readers that show object data. It is off until you tick it: see [Block attributes as PDF properties](topic:plot-pdf#block-attributes-as-pdf-properties).
- **The drawing's location (geospatial PDF).** A plot of the model can say where on the earth the plotted area is, so a map program that reads geospatial PDF can put the page on a map. It is off until you tick it: see [Put the location in the PDF](topic:plot-pdf#put-the-location-in-the-pdf).

## Plot the model

1. Click the {{ui:Model}} tab.
2. Press {{key:Mod+P}}.

The dialog says it plots the model onto a sheet of paper, and shows more settings:

3. In {{ui:Area}}, choose what to plot:
   - {{ui:Everything (extents)}}: the whole drawing.
   - {{ui:What is on screen}}: the area you see in the drawing now.
   - {{ui:A window…}}: then click {{ui:Pick}}, click two corners on the drawing, and the dialog comes back.
   - {{ui:Several windows…}}: one PDF with a page for each of several areas (see [Several windows in one PDF](topic:plot-pdf#several-windows-in-one-pdf)).
4. In {{ui:Paper}}, choose a size: ISO A4 to A0, Letter, Legal, Tabloid and ANSI C and D, or ARCH C, D and E.
5. In {{ui:Orientation}}, choose {{ui:Landscape}} or {{ui:Portrait}}.
6. In {{ui:Scale}}, choose {{ui:Fit to paper}} or a scale such as `1:100`.

Under the settings, a line reports the scale and how big the area comes out on the paper. If it is bigger than the paper, it says so: the edges are cut off. Choose a smaller scale, a bigger paper, or {{ui:Fit to paper}}.

7. Click {{ui:Download PDF}}.

A model plot leaves a 5 mm margin round the edge, because most printers cannot print to the edge. {{ui:Fit to paper}} gives an odd scale (the history and the info line say "(fitted)"); choose a standard scale when the drawing must measure true.

:::note
Scales read in real units. For 1:100 to be right, set {{ui:Units}} in {{ui:Current settings}} to what one drawing unit is. A unitless drawing is taken to be in millimeters.
:::

### Block attributes as PDF properties

In the lab, the {{ui:Plot to PDF}} dialog ({{key:Mod+P}}) has a tick, {{ui:Block attributes as PDF properties}}. It works for the model, for a sheet through its viewports, for several windows, for tiled pages and for every sheet in one PDF.

1. Tick the box. The choice is kept with the plot settings in this browser. A page setup keeps it too.
2. Click {{ui:Download PDF}}. The history says how many blocks carried properties.

Every block reference with attributes that prints then has its own entry in the PDF, tied to its lines and letters on the page. Its properties are {{ui:Block}} (the block's name), {{ui:Layer}}, then one for each attribute, named by its tag, in the block's order. Invisible and constant attributes are included, and values keep accented and non-Latin letters. A block with attributes inside another such block is listed under it. A block seen through two viewports, or on two pages, has one entry. The page looks the same as with the box off, except that where see-through lines of two blocks cross, the crossing can look a little darker. The file is larger: much larger when thousands of blocks have attributes.

**Anyone who gets the PDF can read these values, the hidden ones too.** Leave the box off for a file that must not say them.

Blocks without attributes, the cells of tables and other objects get no properties. Blocks outside the plotted window are left out. With {{ui:All sheets in one PDF}}, a sheet with a page setup follows that setup's choice; a sheet without one follows the tick in the dialog. CadCraft does not read these properties back when you import a PDF. The file is marked for properties, not tagged for screen readers or PDF/A.

How you see the properties depends on the PDF reader: many show the page and nothing else. Look for a tool that shows object data or the document's structure.

### Put the location in the PDF

When the drawing has a location (see [Map layers under the drawing](topic:map-layers); type {{cmd:GEOGRAPHICLOCATION}}), the {{ui:Plot to PDF}} dialog on the {{ui:Model}} tab has a tick, {{ui:Write the drawing's location into the PDF}}.

1. Set the area, paper and scale as usual and tick the box. The choice is kept with the other plot settings in this browser.
2. Click {{ui:Download PDF}}. The history says the PDF carries the drawing's location.

The page then holds, in the form the PDF standard (ISO 32000-2) gives: the four corners of the plotted area on the page, the latitude and longitude of the same corners, and the coordinate system by its EPSG number, or by its WKT text when it has none. A drawing turned from grid north is handled: each corner is converted on its own. Latitude and longitude are on the coordinate system's own datum, as the standard asks. The lines, the layout and the look of the page do not change.

**Anyone who gets the PDF can read where on the earth the plotted area is.** Leave the box off for a file that must not say.

The tick is not offered, and no location is written, on a sheet (layout), with {{ui:Several windows…}}, with {{ui:Tile over pages}}, with {{ui:Every sheet in one PDF}}, in picture, SVG, DWF and web page files, or when the drawing has no location or CadCraft cannot use its coordinate system. Latitude and longitude are only as good as the coordinate system's datum and the point you gave. The corners have been checked against the projection; how other map programs read the file has not been checked yet.

To put such a PDF back under a drawing in the right place, see [PDF underlays](topic:pdf-underlay#place-by-the-pdfs-location).

### Several windows in one PDF

Detail drawings kept side by side in the model, each in a frame, can become one PDF with a page for each, without making sheets.

1. In {{ui:Area}}, choose {{ui:Several windows…}}.
2. Fill the list in one of three ways:
   - {{ui:Frames on a layer…}}: choose the layer your frames are on. Each closed polyline with four square corners, lying straight (not at an angle), is one window. They are listed left to right, top row first. Rectangles at an angle and other polylines on that layer are left out, and the history counts them. The layer may be set not to plot.
   - {{ui:Frames of a block…}}: choose a block, such as a title frame. Every insert of it in the model is one window, as large as what the insert draws.
   - {{ui:Pick windows}}: the dialog closes; click two corners for each window, one after another, then press {{key:Enter}}. Each window is drawn with its number. {{key:Esc}} also ends the picking and keeps the windows already picked. Picked windows are added to the list.
3. The list shows each window's number and size in drawing units. {{ui:Up}} and {{ui:Down}} change the page order, {{ui:Remove}} takes one out, {{ui:Remove all}} empties the list. Click a row to see its page in the preview.
4. Choose paper, orientation, scale, plot style and line weight as usual, then click {{ui:Download PDF}}.

- Every page uses the same paper and orientation. {{ui:Fit to paper}} fits each window on its own; at a fixed scale a window larger than the paper is still plotted with its edges cut off, and the history names it.
- A page shows what is inside its window (and half a millimeter past it, so a frame's line is whole); what lies beside the window is left off. This differs from {{ui:A window…}}, which also prints whatever else falls on the paper.
- {{ui:Frames on a layer…}} and {{ui:Frames of a block…}} replace the list. They read the drawing at the moment you choose them: move a frame and choose again.
- The list is kept with the drawing, also in DWG and DXF files; changing it changes the drawing, and {{cmd:UNDO}} takes it back. A page setup does not keep the list.
- At most 200 windows. PDF only: the picture files, SVG, DWF, the web page and, in CadCraft Studio, sending to a printer are not offered. {{ui:Tile over pages}} is not used with several windows.

### Drew it in inches and the plot comes out tiny

A 36 × 24 rectangle on ARCH D paper at 1:1 should fill the sheet, but the dialog says "The area comes out 36 × 24 mm". The numbers in the drawing do not say whether they are millimeters or inches: the drawing's {{ui:Units}} setting does, and a drawing with {{ui:Millimeters}} or {{ui:Unitless}} plots as millimeters whatever paper you choose. Showing lengths as `3'-0"` (the {{ui:Architectural}} length format) only changes how they are written; it does not change the units.

1. Click the {{ui:Model}} tab and press {{key:Esc}} so nothing is selected.
2. In {{ui:Current settings}}, set {{ui:Units}} to {{ui:Inches}} (or {{ui:Feet}} if one unit is a foot).
3. Open {{ui:Plot to PDF}} again: with {{ui:Scale}} 1:1 the area now comes out 914.4 × 609.6 mm (36 × 24 in) and fills the ARCH D sheet. The dialog gives the size in millimeters; 25.4 mm is 1 inch.

Setting {{ui:Units}} changes no geometry. The dialog also says so when the area is a small part of the paper, and names the units it reads.

## Plot style tables

A plot style table says what each of the 255 standard drawing colors prints as, the way a color-dependent plot style table (CTB) does in other CAD programs. Three are built in:

| Table | Prints |
|---|---|
| {{ui:Color (as drawn)}} | Every object in its own color. |
| {{ui:Monochrome (black)}} | Every color black: the usual choice for drawings. |
| {{ui:Grayscale}} | Every color as its gray, so colors stay apart on a black-and-white printer. |

To make your own, for example red lines thick and black, everything else thin:

1. In the {{ui:Plot to PDF}} dialog, click {{ui:Edit tables…}} (or type {{cmd:PLOTSTYLES}}).
2. Click {{ui:New}}, and type a name such as `office` in {{ui:Name}}. To start from a built-in table instead, choose it in {{ui:Table}} and click {{ui:Copy}}.
3. Click a color in the grid. {{key:Shift}}+click selects a range of colors, {{key:Mod}}+click adds one more, and {{ui:Select every color}} takes them all.
4. Set what the selected colors print as:
   - {{ui:Prints in}}: {{ui:Its own color}}, {{ui:Black}} or {{ui:Another color…}}.
   - {{ui:As a gray}}: the color as its gray.
   - {{ui:Ink (%)}}: 100 is full ink, 50 is half way to white (screening), for background lines.
   - {{ui:Lineweight}}: {{ui:Its own lineweight}} keeps the object's or layer's lineweight; a value prints every line of that color at that width.
   - {{ui:Linetype}}: print every line of that color with another linetype (for example everything red dashed); {{ui:Use the object's linetype}} leaves them.
   - {{ui:Line end}} and {{ui:Line join}}: butt, square or round ends, and miter, bevel or round corners (round, as before, when you set nothing).
   - {{ui:Fill style}}: a solid fill of that color prints as hatch lines (horizontal or vertical bars, slants, crosshatch, diamonds, square dots) instead of ink, for printers and plans where flat ink is too heavy.
   The table itself has two more settings: {{ui:Lineweights}}, the widths it knows (a printed line goes to the nearest of them), and {{ui:Linetype scale}}, a factor on the dashes of every linetype that is not an ISO one.
5. Click {{ui:Done}}. The table is kept in the drawing, and the sheet (or the model) now plots with it. {{ui:Cancel}} drops the changes.

A color with its own pen shows a dot in its corner, and a dot at the bottom when it sets a lineweight. An object with a true color (not one of the 255) uses the pen of the nearest standard color.

The drawing keeps its tables and each sheet's choice when you save as DWG (2000 to 2018) or DXF (R12 or 2000), and opens with them again. Other programs see the name in each sheet's page setup (`office.ctb`), not the table itself. A drawing from another program whose page setup names a table such as `monochrome.ctb` plots with the built-in table of that name; for any other name the dialog says the drawing does not have it, and plots the drawing colors until you choose a table or make one with that name.

### Tables from a support folder

Plot style tables (`.ctb`, `.stb`) in a sheet set's support folder, or in the support folder of your own in {{ui:Options}}, are listed in {{ui:Plot style}} for every drawing, each marked with the folder's name. Choosing one copies it into the drawing, so the drawing plots the same where the folder is not there. The folder's table is used instead of a table of your own with the same name. When the file changes on disk, {{ui:Reload}} in the sheet set panel brings the new table into the list; a drawing that already took a copy keeps its copy until you choose the table again. See [Sheet sets](topic:sheet-sets).

### Show plot styles on screen

Click {{ui:Plot styles}} in the status bar (or type {{cmd:SHOWPLOTSTYLES}}, `ON` or `OFF`) to see the drawing as its plot style table prints it, before you plot: each color in the color it prints as, its screening, and its lineweight, in the model, on sheets and through their viewports. The table is the one the sheet (or the model) has chosen in {{ui:Plot to PDF}}; with none chosen, the one the dialog would start with.

- While it is on, the drawing is shown on a white ground, also in the model, so black lines can be seen, and lineweights show even with {{ui:LWT}} off.
- Only the picture changes. No object or layer is changed, and a saved file keeps its colors.
- It is off to begin with and set for each tab ({{ui:Model}} and every sheet) on its own. For a drawing opened from a file, this browser remembers it.
- Not shown on screen: line end, join and fill styles of the pens, pen linetypes, and the colors of pictures, PDF underlays, point clouds and 3D views. Check those in the preview of {{ui:Plot to PDF}}.

### Named plot styles

A named table is a list of styles with names instead of 255 colors: {{ui:New named table}} in {{ui:Plot style tables}}. Type a name, click {{ui:Add style}}, and set what that style prints as (color, gray, ink, lineweight, linetype). {{ui:Normal}} is the object's own look and stays. Then:

- In {{ui:Plot style}}, choose the named table for the sheet or the model.
- In the {{ui:Layers}} dialog a {{ui:Plot style}} column appears while a named table is in use: choose a style for each layer.
- In the right panel, {{ui:Plot style}} of an object offers the table's styles; {{ui:By layer}} uses its layer's.
- {{cmd:PLOT}} and {{cmd:PUBLISH}} print each object with its style. Line ends, joins and fill styles belong to color tables.
- {{ui:Export plotter file}} writes a `.stb` (named) or `.ctb` (color) file; {{ui:Import…}} reads one. DWG and DXF files keep the table, the layers' and the objects' style names, and say the drawing plots by named styles. The files are laid out like another program's own: a `.ctb` exported from CadCraft was opened and plotted by that program, with the colors, gray, screening and lineweights it holds.

### Only the colors in use

A table lists 255 colors. Tick {{ui:Only colors this drawing uses}} in {{ui:Plot style tables}} to show just the colors that objects, layers and the blocks placed in the drawing plot in. All 255 stay in the table and in the file.

To use a table in another drawing, click {{ui:Export}} in {{ui:Plot style tables}} (it saves `office.plotstyle.json`), then {{ui:Import…}} in the other drawing. {{ui:Import…}} also takes a `.ctb` or `.stb` file from another program, such as its monochrome, grayscale and screening tables. The color, gray, screening, lineweight and line end and join of each color are read; pen numbers, linetypes and fill styles are not, and a named table (`.stb`) is read as a named table. Compare the first plot with what you expect, and send us the file if it is wrong.

## Page setups

A page setup is a named set of the choices in this dialog: paper, orientation, what to plot, scale, offset, plot style table and line weight. It is kept in the drawing, and each sheet (and the model) has its own current one.

1. In the {{ui:Plot to PDF}} dialog, set what you want, type a name in {{ui:Save as}} and click {{ui:Save as new}}. {{ui:Update}} puts the dialog's choices back into the setup chosen in {{ui:Page setup}}.
2. Next time, choose the setup in {{ui:Page setup}}: paper, orientation, area, scale, offset and plot style table are filled in. The preview on the right shows the result as you change anything.
3. {{ui:Manage…}} (or {{cmd:PAGESETUP}}) opens the manager to make, change, delete and copy setups, and to add paper sizes of your own with margins. {{ui:Center the plot}} turned off lets you give an offset in millimeters from the center of the printable area.

DWG and DXF 2000 files keep the setups for other programs to read, as each sheet's plot settings and as named page setups. See {{cmd:PAGESETUP}}.

## Print

**In the browser**, click {{ui:Print…}}. CadCraft makes the PDF and opens the browser's own print dialog for it. Choose "Actual size" or 100% (not "Fit") there to keep the scale. If the browser will not print from the page, the PDF opens in a new tab instead: print it from there with {{key:Mod+P}}.

You can also click {{ui:Open to print}}: the PDF opens in a new browser tab, and you print it from there.

:::safari
Safari may show the PDF and wait for you to use **File**, then **Print**.
:::

If your browser blocks the new tab, CadCraft downloads the PDF instead and says so in the history. Allow pop-ups for the site to open it in a tab next time.

**In CadCraft Studio**, the {{ui:Plot to PDF}} dialog lists the printers of the computer. Choose the {{ui:Printer}}, the {{ui:Paper in the printer}} and the number of {{ui:Copies}}, then click {{ui:Print…}}. {{ui:Same as the plot}} picks the printer's paper that is the size of the sheet (A3 for an A3 sheet); when the printer has none, it uses its own paper and fits the sheet to it. On Windows the sheet is sent as a 300 dpi picture, because Windows cannot print a PDF without a PDF program; on Linux and macOS the PDF itself goes to the system's print service. Nothing leaves the computer.

## Picture and SVG files

To save the plotted sheet as a picture, choose the kind under {{ui:Picture file}}: PNG, JPG, BMP or TIFF. Type the {{ui:Picture resolution (dpi)}}, from 72 to 1200 (300 to start), then click the button, which is named for the kind ({{ui:Download PNG}}, {{ui:Download JPG}} and so on). An A4 sheet lying flat is 1754 × 1240 pixels at 150 dpi and 3508 × 2480 at 300 dpi.

- **PNG** is compressed without loss and suits most reports and web pages.
- **JPG** also has {{ui:JPG quality (1–100)}} (90 to start): a lower number makes a smaller file with softer lines.
- **BMP** and **TIFF** are not compressed, so the files are large (about 26 MB for A4 at 300 dpi). The TIFF is the one a print shop usually asks for. JPG, BMP and TIFF files record the resolution, so another program places them at the sheet's size; the PNG does not record it.

A very large sheet is lowered in resolution when it would be bigger than the browser can make; the history says so. A BMP or TIFF of about 1 GB or more is refused. The choices are remembered in this browser; they are not part of a page setup.

{{ui:Download SVG}} saves the sheet as a scalable drawing in millimeters, with the lines and text of the plot. Pictures and SVG come from the same plot as the PDF, with the same plot style, line weight and area. Pictures placed in the drawing are drawn into the PNG, JPG, BMP and TIFF.

## Save as a web page

{{ui:Download web page}} (or the command `HTMLOUT`, which opens this dialog) saves the plotted sheet as one `.html` file. Send it to someone who has no CAD program: it opens in any browser, offline, and fetches nothing. The file holds the drawing as a picture made of lines, the text, a viewer and the drawing's file name; it holds nothing about you or your computer.

In the page: drag (or one finger) to pan, use the wheel or two fingers to zoom at the pointer, {{ui:Fit}} shows the whole sheet again. Lines keep their screen width when you zoom. The list of layers has a tick for each one, and {{ui:All}} and {{ui:None}}. {{ui:Measure}} reads the distance between two clicks, with the two parts across and up, in the drawing's units; it snaps to the nearest end, corner or center within 10 pixels, and Esc ends it. Keys: `+` and `-` zoom, `0` fits, the arrow keys pan. A line at the foot of the page gives the drawing name, the date, the units and the scale.

- It comes from the same plot as the PDF, with the same plot style, line weight and area. From a sheet, distances use the scale of the first viewport (the page says when the viewports differ).
- Pictures placed in the drawing are left out; the page and the history say how many. The PDF has them.
- Measuring snaps to at most 200,000 points; when a drawing has more, the page and the history say so. Very large drawings make a large file and a slow page.
- Not in the page: 3D, editing, several sheets in one file.

## Print at full size over several pages

A part longer than your paper can still be a full-size template. Choose a scale (for example 1:1), and the {{ui:Tile over pages}} tick appears under it; it is not there for {{ui:Fit to paper}} or a sheet (layout). The info line then reads, for example, "4 × 2 = 8 pages of ISO A4", and the preview draws the page grid over the whole drawing with each page's name (A1 is the top left, A2 the next one to the right, B1 the first one below).

1. Tick {{ui:Tile over pages}}. {{ui:Overlap (mm)}} is how much neighboring pages share (10 by default). Tick {{ui:Leave out empty pages}} to skip pages with nothing on them (an L-shaped part has one); they are hatched in the preview.
2. {{ui:Download PDF}} writes one PDF with a page for each tile. Each page has dashed trim lines, a registration cross in a small circle where trim lines meet (the same cross is printed on both neighbors, inside the overlap), its name and "page k of n" in the margin. Page 1 also has a 100 mm ruler and a small map of the pages.
3. **Print at 100 %, not fit to page.** Measure the ruler on page 1: it must be 100 mm. If it is not, the printer scaled the page.
4. Cut along the trim lines, put the crosses on top of each other, and tape the pages together.

- The pages have a 10 mm margin all round for the marks and labels. The page count is limited to 200: choose a larger paper or a smaller scale when the window says so.
- Tiled plots are PDF only: the picture files, SVG and the web page are not offered while the tick is on. {{ui:Tile over pages}}, the overlap and the empty-page choice are remembered with the others, and a page setup keeps them with its scale.
- Pictures and point clouds are not tiled: a page with one is never called empty.

## Pictures

Pictures print at their own resolution, under the lines. {{ui:Pictures}} in the dialog caps them at 600, 300 or 150 dpi for a smaller file. Lines, text and hatches always stay sharp (vector), and transparency stays transparency. See [Pictures in a drawing](topic:pictures).

## Settings that are remembered

The dialog remembers your last paper, orientation, scale and line weight in this browser. The plot style table is kept with each sheet in the drawing; a sheet with none chosen starts on the one you chose last. A picked window is kept until you reload the page; after that the dialog starts at {{ui:Everything (extents)}}. The list of {{ui:Several windows…}} is kept with the drawing.

## Common mistakes

- **The PDF is blank or the buttons are gray.** There is nothing to plot (an empty model), or {{ui:A window…}} is chosen and no window is picked yet ("Pick the window to plot.").
- **Text shows "?" in the PDF.** Text in Polish, Czech, Cyrillic, Greek and the other scripts of Europe prints as itself: the PDF then carries the letters it needs (from the Liberation Sans font, which has Helvetica's widths), and the text can still be selected and searched. Chinese, Japanese and Korean text prints as itself too: when a drawing has it, the plot fetches a larger font (about 10 MB, once) and the PDF carries only the characters used, so it needs a connection the first time (not in an offline copy that was saved before). Hebrew prints from the same embedded font as Latin text, and Arabic, Persian and Urdu text makes the plot fetch one more font (under 1 MB, once); right-to-left lines are ordered and their letters joined (see [Text](topic:text)). Rare ideographs outside those fonts, and scripts that need complex shaping such as Hindi, print as "?", and the history counts them.
- **All lines are the same thickness.** Their lineweight is the default: give layers or objects a {{ui:Lineweight}} in the right panel (see [Line weights and linetypes](topic:units-papers-scales#line-weights-and-linetypes)), or set lineweights per color in a [plot style table](topic:plot-pdf#plot-style-tables).
- **"(not in this drawing)" next to the plot style.** The drawing came from another program and names a table it does not include. Choose one of the tables, or make one with that name.
- **Construction lines printed.** Set their layer not to plot: click its printer button in the {{ui:Layers}} panel.
- **The printout is the wrong size.** The printer scaled it. Print at actual size.
- **{{key:Mod+P}} opened the browser's print dialog.** The cursor was in a box in the right panel, or another dialog was open. Press {{key:Enter}} or {{key:Esc}} to leave the box, then try again, or click {{ui:Plot}}.
- **{{key:Mod+P}} did nothing.** A command is running. Press {{key:Esc}} first.
