---
title: What's new in 0.11 (earlier)
summary: Million-object drawings that pan smoothly, faster DWG saves, autosave that writes only the change, OVERKILL, groups, isometric drafting, a UCS, more dimension types, annotative scales, your own option letters, dynamic block parameters, and the Drafting layout.
section: start
order: 7
keywords: whats new 0.11, earlier release, whats new, what's new, 0.11, release notes, changelog, changes, version, new features, million objects, big drawings, pan, frame rate, graphics card, dwg save, autosave, overkill, isolate, hide objects, group, ungroup, groupedit, divide, measure, boundary, blend, chspace, pasteblock, region, massprop, isometric, isodraft, isocircle, ucs, user coordinate system, dimordinate, dimarc, dimjogged, qdim, dimbreak, dimspace, centermark, centerline, multileader, mleaderedit, mleaderalign, mleadercollect, annotative, annoscale, objectscale, extrim, offsetgaptype, copy array, measuregeom, burst, txt2mtxt, ncopy, flatten, breakline, laylockfade, locked layers, whohas, optionkeys, option letters, dynamic blocks, bparams, parameters manager, visibility states, drafting layout, dock, interface style, icons, theme
---

This is what changed in CadCraft, the 2D and 3D drawing app of CadCraft Studio 0.11, compared with 0.10. The big parts are big drawings that stay fast, many drafting and dimension commands people expect, your own option letters and a new Drafting layout.

## New

### Big drawings, faster

- **A million objects pan smoothly.** On a graphics card, a 1,000,000-object drawing pans with a median frame of 10 ms instead of 690 ms, 100 frames a second (the display's limit); at 1.3 million objects 10 ms instead of 650 ms. A full redraw after the pan stops still takes about 710 ms at extents.
- **Faster DWG saves.** 1 million objects save as DWG 2018 in 14.9 to 15.5 s instead of 26.8 to 27.3 s, with about 1.4 GB less extra memory and the same file byte for byte (measured outside the browser on our workstation). Saving a 100,000-object drawing as DWG no longer freezes the page: the longest pause is 58 ms instead of 8.4 s, although the whole save still takes about 7 s.
- **Autosave writes the change, not the drawing.** After one edit in a 100,000-object drawing, the next autosave writes 169 bytes instead of 9,663,404.

### Drafting commands

- **Clean up a drawing.** {{cmd:OVERKILL}} deletes duplicate and overlapping objects. {{cmd:ISOLATEOBJECTS}} and {{cmd:HIDEOBJECTS}} show or hide the selection for a while, and {{cmd:UNISOLATEOBJECTS}} brings everything back. See [OVERKILL](topic:commands#overkill).
- **Named groups.** {{cmd:GROUP}}, {{cmd:UNGROUP}} and {{cmd:GROUPEDIT}}. See [GROUP](topic:commands#group).
- **Small commands people expect.** {{cmd:DIVIDE}}, {{cmd:MEASURE}}, {{cmd:BOUNDARY}}, {{cmd:BLEND}}, {{cmd:CHSPACE}}, {{cmd:PASTEBLOCK}} (paste as a block) and {{cmd:BREPLACE}} (replace a block).
- **Regions and section properties.** {{cmd:REGION}} and {{cmd:MASSPROP}}. See [MASSPROP](topic:commands#massprop).
- **Isometric drafting.** {{cmd:ISODRAFT}} turns on the isometric snap and planes; while it is on, the circle command draws isocircles. See [ISODRAFT](topic:commands#isodraft).
- **Your own coordinates.** {{cmd:UCS}} sets an origin, turns the axes, or lines them up with an object for angled drawings. See [Turn the view and use your own coordinates (UCS)](topic:ucs-and-turned-view).
- **Editing depth.** {{cmd:EXTRIM}} trims everything on one side of an edge, {{cmd:OFFSETGAPTYPE}} chooses how offset corners close, {{cmd:COPY}} takes `Array` to make a row of copies, and {{cmd:MEASUREGEOM}} measures by the cursor.
- **Clean-up tools.** {{cmd:BURST}} explodes a block and keeps its attribute values, {{cmd:TXT2MTXT}} turns text into paragraph text, {{cmd:NCOPY}} copies from inside a block or link, {{cmd:FLATTEN}} flattens to 2D, and {{cmd:BREAKLINE}} draws a break-line symbol.

### Dimensions and annotation

- **More dimension types.** {{cmd:DIMORDINATE}}, {{cmd:DIMARC}}, {{cmd:DIMJOGGED}}, {{cmd:QDIM}}, {{cmd:DIMBREAK}}, {{cmd:DIMSPACE}}, {{cmd:CENTERMARK}} and {{cmd:CENTERLINE}}. See [DIMORDINATE](topic:commands#dimordinate).
- **Multileader editing.** {{cmd:MLEADEREDIT}} adds and removes leader lines, {{cmd:MLEADERALIGN}} lines them up and {{cmd:MLEADERCOLLECT}} collects blocks onto one leader.
- **Annotative text and dimensions at several scales at once.** {{cmd:ANNOSCALE}} sets the drawing's annotation scale, {{cmd:OBJECTSCALE}} adds scales to an object, and {{cmd:ANNOALLVISIBLE}} chooses whether they show at every scale. See [ANNOSCALE](topic:commands#annoscale).

### Layers and working together

- **Locked layers fade.** Objects on a locked layer are drawn faded, and object snaps still find them. {{cmd:LAYLOCKFADE}} sets the amount, also in {{ui:Settings}} under {{ui:Locked layers}}. See [LAYLOCKFADE](topic:commands#laylockfade).
- **Who has this drawing open.** CadCraft says when a drawing is already open somewhere else, and by whom; {{cmd:WHOHAS}} asks about any drawing or folder. See [WHOHAS](topic:commands#whohas).

### Command line

- **Option letters of your own.** {{cmd:OPTIONKEYS}} opens an editor over the full list of commands and options, so you can give any option your own letters. Your letters follow your account. A short form that can mean only one option is taken. See [Give command options your own letters](topic:option-letters).

### Blocks

- **Dynamic block parameters.** A block can carry several visibility parameters, each with its own states, and your own parameters and formulas. {{cmd:BPARAMS}} opens the Parameters manager. See [Dynamic blocks](topic:dynamic-blocks).

### Layout

- **The Drafting layout.** Menu bar, quick-access strip, ribbon, file tabs, view cube and navigation bar, command line, Model and Layout tabs and status toggles, in a dark chrome. See [The Drafting layout: a 2D drafting workspace](common:layout-drafting).

## Fixed

- A DWG file that AutoCAD 2022 called not valid; Plans.dwg lost 15 block references when saved as DWG and opened again.
- {{cmd:ARRAY}} refused `P` at "Enter array type". {{cmd:WALLPOLY}} came out slanted and refused a typed radius while the pointer was still on the center. You can now snap to a wall's center line.
- {{cmd:DIMANGULAR}} drew an extra line at each arrow and refused two sides of a polyline. {{cmd:WALLDIM}} and other distance prompts showed decimals in a feet-and-inches drawing.
- {{cmd:GRID}} sets the grid spacing and every Nth line as a major line.
- Object snaps and typed snap words were refused while a command such as Polyline ran; Choose snaps did not show the Object snaps list in the ribbon and Pro layouts; dragging the command window's top edge did not show more history in the Pro layouts.
- A layer group could not be renamed. Ctrl+V of a copied word into the empty command line ran {{cmd:PASTECLIP}}. F or L typed in "Filter blocks" opened File or Library instead of filtering.
- The cursor hid behind pop-ups and froze in full screen.

## In every app

- **One dock manager.** A ribbon set becomes a palette and back, and any tool group docks to an edge of the drawing, tabs, floats or takes its own window. See [Dock a group of tools beside the drawing, and bring your windows back](common:dock-tool-groups).
- **Arrange by dragging** and save it as your own layout, and each app keeps its own layout. See [Arrange your own layout and save your setups](common:layout-own).
- **Interface style** is the one name in {{ui:Settings}} for the choice of arrangement. See [Pick an interface style](common:interface-styles).
- **The command line** can sit in the status strip, float over the drawing, take its own window or hide.
- **One set of icons** in every layout, and **sun and moon** buttons for the light and dark theme. See [One set of icons in every layout](common:icons-one-set) and [Light and dark: the sun and the moon](common:theme-light-dark).
- A menu or pop-up no longer falls off an edge of its panel or the window.

## Said plainly

- The fast pan needs a graphics card; with software rendering a frame is still slow.
- The first autosave of a big drawing still writes the whole file; only the saves after it write just the change.
- The new tools were checked by automated tests in a browser, not yet by a person on a real project.
- Languages beyond English are machine drafts, and some words new in 0.11 are still English only.

For the version before this one, see [What's new in 0.10](topic:whats-new-0-10).
