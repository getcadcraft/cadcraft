---
title: What's new in 0.12.1
summary: A patch release to 0.12: a guided tour, menus that stay on screen, a full-screen crosshair, tear-off toolbars, the finished PRO-cad1 layout with a compact ribbon, a faster first paint and new Settings.
section: start
order: 5
keywords: whats new, what's new, 0.12.1, patch, release notes, changelog, changes, version, new features, guided tour, tour, start card, menus, crosshair, tear-off toolbars, pro-cad1, ribbon, compact ribbon, settings, tooltips, units, add-ons, problems panel, pen, stylus
---

This is what changed in CadCraft 0.12.1, a patch release to 0.12. It switches on a set of interface features that were finished but until now ran only in our test builds. Everything in 0.12 is still there: see What's new in 0.12 (earlier).

## In the lab build (0.16)

- **Assistant suggestions you have not decided are kept** in this browser and offered again when you open the file: **Bring back** or **Discard**. A file never saved keeps none. See [Let it only suggest](topic:use-with-ai-assistants).
- **A sheet or the model in a window of its own, for a second monitor. Both windows work on the same drawing, with one undo history and a shared clipboard.** See [A sheet in a window of its own](topic:sheets-and-viewports).
- **Text from lines reads lettering in fonts CadCraft does not know, by text recognition on your computer, and reads the solid fills a PDF import makes of outlined text.** See [Turn lettering drawn as lines back into text](topic:text-from-lines).
- **PDF import: ellipses, splines, arc polylines, gradient and patterned fills.** See [PDF underlays and PDF import](topic:pdf-underlay).
- **An assistant or script can work the window itself: list and press buttons, run commands, type answers and take a picture of the window.** It is off until you tick **Press buttons and take pictures of the window** under Assistants in Settings. See [Use CadCraft with an assistant](topic:use-with-ai-assistants).

## In the lab build (0.15)

- **The drawing's location takes a coordinate system definition in XML, pasted or opened from a file, and keeps it in the drawing (DWG and DXF).** See [Map layers under the drawing](topic:map-layers).
- **Plot to PDF can write the drawing's location into the PDF, and a PDF that carries a location can be attached in place.** See [Plot to PDF](topic:plot-pdf#put-the-location-in-the-pdf).
- **LISP reactors: a routine can run its own function when a command starts or ends, or when objects are added, changed or erased.** See [Run LISP routines](topic:run-lisp).
- **A drawing can use a coordinate system that has no EPSG number: paste its WKT text or open its .prj, and it is kept in the drawing (DWG and DXF).** See [Map layers under the drawing](topic:map-layers).
- **Wiring: each wire as its own part.** With the Harness add-on, the parts list can have one line per wire, cable and harness with its own part number (W-1, C-1, H-1) that stays when wires are added or deleted; the wire list and from-to list show the same number. Help for the add-on says how.
- **Linked drawings: attach several files in one go, with one question, one insertion point and one Undo; the Linked drawings panel has an Attach button.** See [Files, formats and saving](topic:files).
- **Documents panel: Back up folder puts the whole project folder, history included, into one zip; Restore a backup adds what is missing and overwrites nothing.** See [Documents and revisions (the vault)](topic:documents-walkthrough).

## Fixed

- **The start card.** There was no pointer over the start card: the card let the mouse through to the drawing under it. It now takes the mouse, as in the other seven apps; close the card to draw there.

## Getting around

- **A guided tour.** "I'm new…" walks you through the app on your first session, from the start card.
- **Menus that stay on screen.** Menus and pop-up panels move back inside the window instead of running off an edge. When the toolbars leave the drawing too little room on a short or zoomed window, the app offers to tighten the layout (one row of tools, a folded ribbon, then icons only). Nothing changes without your Yes.
- **Tear-off toolbars.** In the classic layout, a toolbar's "…" pulls it into its own window.
- **A full-screen crosshair**, with its own switch in Settings.
- **Type anywhere.** In layouts with a docked command line (Duncan, Rhino), start typing with the pointer over the drawing and the letters land in the command line, with the matching commands listed above it.
- **Tooltips in two stages:** the tool's name and shortcut first, one line of description a moment later.
- **Units on import.** A file with no units set asks for its units once, and the answer is kept for that file.

## The finished PRO-cad1 layout

- Smaller typed fields, fonts and close, pin and menu marks in panels; one zoom, one inset and one text size for panels and menus.
- A panel's caret folds only its own section, and what you left open stays open next time.
- The ribbon gets ‹ › scroll buttons when its tools run past the edge, a group's close mark that shows when you point at the group, and shorter labels. With Settings › Toolbar buttons › Icons only, the whole ribbon gets compact.
- Menus, pop-ups and dialogs have drop shadows.
- Pick a layout for this app only or for every app. Toolbar rows (Wrap, 1 row, Automatic) work inside a layout's tool rows.
- The window paints faster at start: the layout's frame is drawn from the first bytes of the page and the app bar stays up while the layout loads.

## Settings

- The sections sit in a new order: Interface first, then Language and units, Input, Other; Input devices is under Input.
- Hardware specs shows the exact report the app would send before you share it.
- The view cube sits at the top or the bottom, the same in every app.
- One list of every "Don't show this again" and "Don't ask again", each with Show again.

## Add-ons and more

- The add-ons on your account load in every app when you are signed in, and an add-on can no longer start twice after a reload.
- An add-on that opens its own screen clears the start card.
- A new version of the Problems panel, one shared pen and stylus handler, About › Report a problem that can add the steps you took, the icon set on every button, and larger icons in the browser tab.

## In the 0.15 lab build

- **Copy files to another project.** Documents panel: tick files and choose {{ui:Copy to another project…}}, with the files they use if you like. Nothing there is replaced. See [Copy files to another project](topic:documents-walkthrough#copy-files-to-another-project).
- **Move several files into a folder.** Documents panel: tick files and choose {{ui:Move to folder…}}; history and revisions go with them. See [Move files into a folder](topic:documents-walkthrough#move-files-into-a-folder).
- **3D solids inside blocks are shown on the 3D tab**, once for every place the block is inserted, turned, mirrored and nested ones included. See [Model in 3D](topic:3d-solids).
- Harness in 3-D: a turn tighter than the bend radius is opened out where there is room, and clips are drawn as saddles in the panel's picture. Points and clips are typed in CadCraft.
- Harness in 3-D: place a splice or an inline device such as a fuse on a bundle with a slider; the wire list shows each wire in pieces, and the parts list counts them.
- Harness in 3-D: a route can be a hose, a ribbon cable or a strip with its own size and smallest bend radius; flat ones lie on the faces they follow, and lengths and cut lengths are listed by kind.

- **Documents panel: Archive puts a file away without deleting it; Show archived lists such files and Bring back returns one.** See [Documents: check out, revisions and release](topic:documents).
- **Documents panel: a search box finds files by name, folder, number or state across every folder of the project.** See [Documents: check out, revisions and release](topic:documents).
- CadCraft keeps the Annotative tick of text and dimension styles in DWG and DXF. See [Text styles](topic:text-styles).
- CadCraft: objects made by other programs' add-ons are drawn from the picture saved with them, and can be selected, moved and plotted.
- PartCraft and CadCraft: the font list writes your own words in each font (here: in the paragraph text box). See [Format paragraph text](topic:format-paragraph-text).
- Command line: `cadcraft run` takes many drawings and a folder, runs the script on each and ends with one exit code.
- CadCraft: QR codes made by QRCODE now draw two small squares that were left blank beside the corner marks, so more scanners read small codes. Edit a code made earlier to redraw it.

## In the 0.14 lab build

- CadCraft: a sheet viewport can show your 3D solids from the front, a side or an isometric corner, hidden-line or shaded, and plots to scale, with flat objects at their height, layers frozen per viewport, and a button that takes the 3D tab's view.
- Harness in 3-D: lead a bundle through points you place and hold it with clips on the parts; clips are counted in the parts list.
- CadCraft: polar and path arrays can have rows, and a path array follows its curve when you edit the curve.
- Live: Show who changed what outlines every object changed in the session in the color of the person who changed it last.
- Laser: one switch turns the output of every layer on or off, and Only this layer sends one layer for a test.
- Autosave interval: set how soon and how often unsaved work is kept for recovery.
- Text styles and dimension styles have an Annotative tick: text and dimensions made in such a style keep their size on paper at every scale.
- CadCraft: GEOGRAPHICLOCATION opens the drawing's location, and a coordinate system can be pasted as text or opened from a .prj file.
- CadCraft: constrained geometry follows in the preview while you drag.
- CadCraft: drag a drawing tab along the strip to put the open drawings in the order you want (or Ctrl+Shift+Left and Right).
- Every app: Esc stops slow work, the same as the Stop button on the working card.
- Electrical add-on: terminal blocks with several levels, and terminal numbers that count up as you place them.
- Electrical add-on: cable cores named by number, conductor or color, marked where the wires cross the cable, and listed in the cable list.
- Router carving: turn the carved block in a 3D view, and put several cuts, each with its own shapes, bit and depth, in one job.
