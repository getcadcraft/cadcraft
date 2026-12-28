---
title: Map layers under the drawing
summary: Show street maps, aerial pictures or a picture with a world file under the model space, placed by the drawing's coordinate system.
section: tasks
order: 89
keywords: map, map layers, maplayers, ml, geomap, basemap, aerial, satellite, tiles, xyz, wms, wmts, map service, world file, coordinate system, epsg, state plane, utm, georeference, site plan, geolocation, geographic location, geodata, saved, dwg, dxf, wkt, prj, xml, definition file, coordinate system dictionary, local grid, site grid, no epsg number
---

## What you will make

A site plan drawn over an aerial picture or a street map, each in the right place.

## Tell CadCraft where the drawing is

1. Set the drawing's units in {{ui:Properties}} › {{ui:Units}} (for example feet or meters).
2. Type {{cmd:MAPLAYERS}} (or `ML`) and press {{key:Enter}}.
3. Under {{ui:Where the drawing is}}, type a name or an EPSG code in {{ui:Find a system}} (for example `2277` or `Texas Central`) and choose it in {{ui:System}}.
4. If the drawing is drawn in that system's own coordinates, leave the placement at 0. If not, give one drawing point ({{ui:Drawing X}}, {{ui:Drawing Y}}), where that point is on the map grid ({{ui:Easting}}, {{ui:Northing}}), and how far the drawing is turned from east ({{ui:Turned (°)}}).
5. Click {{ui:Use this system}}.

## Give the system as text

Type {{cmd:GEOGRAPHICLOCATION}} (or `GEO`) and press {{key:Enter}}, then {{key:Enter}} again at the prompt: the same dialog opens with the cursor in {{ui:Paste definition}}. Paste the system as WKT text, as a `.prj` file holds it, or as an XML definition, and click {{ui:Read definition}}, or click {{ui:Open definition file…}} and choose a file (`.xml`, `.wkt`, `.prj` or `.txt`). When the text is a system CadCraft lists, its name and EPSG code are shown and chosen; set the point and the turn and click {{ui:Use this system}}.

A system with no EPSG number, such as a local site grid, works the same way: it is shown by the name in its text, marked "no EPSG number", and the drawing keeps the text itself. It must be a projected system (a map grid) in meters, feet or US survey feet, up to 20,000 characters. Text that cannot be read, a system in degrees and a definition that does not convert a point to latitude and longitude and back are refused in words; the drawing's system stays as it was.

To skip the dialog, type an EPSG code (`32633`), or type or paste WKT or XML text, at the prompt of {{cmd:GEOGRAPHICLOCATION}}; the point and the turn the drawing has are kept.

## A definition in XML

*In the lab, 0.15.*

Some programs and survey offices hand out a coordinate system as XML. Paste it or open the file as above.

- **The XML names a listed system by its EPSG number.** The system is shown and chosen; click {{ui:Use this system}}. The drawing places the map layers exactly as when you type the number, and keeps your XML as the definition it saves in the location record, for as long as the drawing stays in that system.
- **It has no EPSG number, or one CadCraft does not list as a map grid** (a system in degrees, for one). The drawing keeps the XML at once and shows the name in it. CadCraft cannot place the drawing from it, so map layers are not placed; any system the drawing had is taken off ({{cmd:UNDO}} brings it back). The XML is saved with the drawing.

The XML is kept as you gave it, except that it is written on one line. Text that is not well-formed XML, has a DOCTYPE, is longer than 60,000 characters or does not describe a coordinate system is refused, and the drawing is unchanged. CadCraft calculates nothing from the XML itself.

## Add a layer

1. Turn on {{ui:Map layers from the internet}} at the top of the dialog. Until then nothing is asked of any server; when it is on, the servers you add see the area on screen and your internet address, never your drawing.
2. In {{ui:Add a layer}}, choose what it comes from:
   - **Tiles (XYZ)**: a tile address with `{z}`, `{x}` and `{y}`, a name and the credit its provider asks for.
   - **WMS**, **WMTS** or **ArcGIS**: the service's address, then {{ui:Get layers}} and choose one.
   - **A picture**: a PNG or JPEG with its world file (and its `.prj` when there is one).
3. The layer shows under the drawing. Its credit shows at the bottom right of the drawing.

Each layer in the list can be hidden, made more or less see-through, moved up or down, or removed.

A JPEG 2000 picture that carries its place can be attached to the drawing there: see [JPEG 2000 pictures](topic:pictures#jpeg-2000-pictures).

Each change to the system or the layers is one step of {{cmd:UNDO}}.

## Saved with the drawing

The coordinate system and the list of layers are saved in the drawing when you save it as DWG or DXF, and come back when you open it again, on any computer. Pictures from files are not saved: add them again after opening. The {{ui:Map layers from the internet}} switch is not saved in the drawing: it belongs to this browser, so a drawing someone sends you asks no server for anything until you turn it on yourself.

What other programs see:

| Saved as | The drawing's location | The map layers |
|---|---|---|
| DWG 2010, 2013 or 2018, DXF 2000 | Written the standard way programs read a drawing's geographic location: the system's EPSG code (or your XML definition, or, for a system with none, its WKT text), one drawing point and where it is on the map grid, the units and north. | CadCraft only |
| DWG 2000, 2004 or 2007, DXF R12 | CadCraft only (CadCraft says so when you save) | CadCraft only |
| PDF from {{ui:Plot}}, model tab, with {{ui:Write the drawing's location into the PDF}} ticked | The latitude and longitude of the plotted area's corners, with the system's EPSG code or WKT text (see [Put the location in the PDF](topic:plot-pdf#put-the-location-in-the-pdf)) | Not written |

- **Checked:** the ODA File Converter reads the location with no errors, and a DXF library (ezdxf) reads the EPSG code and the placement exactly.
- **Checked (PDF):** the corners written into a PDF agree with the projection to within a centimeter, and CadCraft places its own PDF back on the same coordinates.
- **Not checked yet:** whether other drafting programs recognize the system from its EPSG code or its text. A program that keeps its own list of systems under other names may show the drawing with no location.
- **Not checked yet (PDF):** how map programs read the location in the PDF.
- Other programs show a block named `CADCRAFT_GEO` in the block list. It is CadCraft's own copy of the system and the layers; it is never placed in the drawing. Leave it there.

## Drawings from other programs

When a drawing from another program has a geographic location, CadCraft reads it:

- If it names an EPSG code, or holds the WKT text of a projected system, {{ui:Where the drawing is}} shows that system and the map layers are placed by it.
- If CadCraft cannot use the system (another program's own name for it, a definition that is not a projected system's WKT text and names no EPSG code, or a scale factor), the location is not used, but it is kept and saved back as it was, so the other program still finds it. Choose a system in {{ui:Where the drawing is}} to replace it.

:::note
Map layers are drawn on screen only: they do not plot. Use only map services whose terms allow it, and keep their credit visible.
:::
