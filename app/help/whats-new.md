---
title: What's new in 0.12.1
summary: A patch release to 0.12: a guided tour, menus that stay on screen, a full-screen crosshair, tear-off toolbars, the finished PRO-cad1 layout with a compact ribbon, a faster first paint and new Settings.
section: start
order: 5
keywords: whats new, what's new, 0.12.1, patch, release notes, changelog, changes, version, new features, guided tour, tour, start card, menus, crosshair, tear-off toolbars, pro-cad1, ribbon, compact ribbon, settings, tooltips, units, add-ons, problems panel, pen, stylus
---

This is what changed in CadCraft 0.12.1, a patch release to 0.12. It switches on a set of interface features that were finished but until now ran only in our test builds. Everything in 0.12 is still there: see What's new in 0.12 (earlier).

## In the lab build (0.16)
- **Paste from other windows and programs.** CadCraft: a copy now travels on the system clipboard as objects, so {{key:Mod+V}} in a second window or profile pastes the real blocks, layers and dimensions (and the vector picture has one group per layer). Ctrl+V also takes a vector drawing (SVG), DXF text, or several lines of text copied elsewhere, and {{cmd:PASTESPEC}} (`PA`) lists what the clipboard holds and pastes the form you choose. See [Copy, paste and duplicate](topic:copy-paste).
- **Command names by the crosshair.** With {{ui:Dyn}} ({{key:F12}}) on, a command name typed with nothing running shows at the crosshair with its matches, the first marked: {{key:Down}} and {{key:Up}} move, {{key:Tab}} completes, {{key:Enter}} or {{key:Space}} runs it, {{key:Esc}} clears. See Coordinate entry.
- **LEADER, and multileader styles.** CadCraft: {{cmd:LEADER}} draws a leader line with bends, an arrowhead (or none), a straight or spline line and a note, as one object you can select and drag by its grips. {{cmd:MLEADERSTYLE}} keeps named multileader styles in the drawing (arrow, landing, gap, text, content, point limit, color, linetype, lineweight) with a preview, New, Modify, Set current, Rename and Delete; the Properties panel has a {{ui:Multileader style}} row, a style change redraws its multileaders in one undo step, and {{ui:Content from a drawing}} brings another drawing's styles in. Saved in DWG and DXF.
- **Say what kind of report it is, and attach the log and a copy of the file.** {{ui:Report a problem}} (in {{ui:About}}) has three choices above the text, {{ui:A problem}}, {{ui:An idea}} and {{ui:A question}}, and two boxes you tick: {{ui:Attach the activity log}} (with {{ui:See what is sent}}) and {{ui:Attach a copy of the open file}} (your open drawing in its own format (DWG, or the DXF you chose), with its size). They travel in one zip that only our staff see, kept 14 days; nothing is sent until {{ui:Send}}.
- **Interface size: Automatic.** {{ui:Settings}} › {{ui:General}} › {{ui:Interface size}} has a new last entry, {{ui:Automatic}}: the bars, panels, dialogs and the touch toolbar take a size from the width of your display (90 % on a 13 inch laptop, 100 % on a 1920 monitor, 120 % from 2400 points, 130 % from 3200), a line under the list says which, and the size follows when you move the window to another screen. A size you chose before is never changed. Every app follows the choice.
- **UCS manager and a UCS icon you can drag.** CadCraft: {{cmd:UCSMAN}} lists the saved coordinate systems (set current, save, rename, delete, with a preview of the axes), {{cmd:UCSICON}} shows, hides and places the icon, and a click on the icon gives it grips to move the origin or turn the X or Y axis.
- **Copies that differ only in their text become one block with an attribute.** CadCraft: {{cmd:BCONVERT}} has a new option, `Text may differ`: a circle with 101 and its copies with 102, 103 … become references of one block whose attribute (TEXT1, or a tag you type) holds each number; a text that is the same in every copy stays text. One Undo puts it back.
- **Open now and Last session on the start card.** With two or more drawings open, {{ui:Open now}} above {{ui:Recent files}} names them in tab order with the one in front marked; a click goes to that tab. After the app was closed, {{ui:Last session}} lists the saved files that were open, with {{ui:Reopen all}} and a button for each (the browser may ask to allow each file); it is offered once. {{ui:Settings}} › {{ui:General}} › {{ui:At start: reopen the last session}} opens them by itself in Studio.
- **Ask box: Quick or Thorough, and a check by sight.** With your own model, two buttons beside {{ui:Send}} choose how carefully a question is answered; Thorough asks for extended reasoning and, after a change to the drawing, sends one picture of the view to your own model to check the result and correct it (at most 2 rounds). A setting on the own-model card, {{ui:This model reads pictures}}, turns the picture off. Help: Use CadCraft with AI assistants.
- **A drawing as a picture from the command line, and views prepared once for a light viewer.** `cadcraft plot plan.dwg plan.png` writes a PNG (lines, hatches and lettering, `--dpi` 50 to 600); `cadcraft prerender plan.dwg views` keeps each view as a PNG and a vector SVG that a light viewer shows with pan, zoom, layers, layout tabs and Measure, and a server of your own can do the same on request. See [Prerendered views](topic:prerendered-views). Lab only.
- **CadCraft in a frame of another web page.** One frame tag or one script line shows a drawing to look at (pan, zoom, Fit, layers, layout tabs, Measure) or the full editor inside a page, and the page can send it a few messages (Fit, zoom, layers, open its own file, switch look and edit, get the drawing, take the Save); only the origins the site owner lists may speak to it. See [CadCraft in a web page](topic:embed-in-a-web-page). Lab only.
- **One finger pans on a touch screen.** CadCraft: a finger dragged on empty space now moves the drawing (Zoom Previous steps back); a second finger carries on as a pinch. Settings › CadCraft › {{ui:One-finger drag}} › {{ui:Lasso}} keeps the old lasso. While a command asks for a point or for objects, the finger drag is as before.
- **Hatch patterns and gradient fills from another drawing.** CadCraft: {{cmd:CONTENT}} lists the **Hatch patterns** and **Gradient fills** a drawing's hatches use; tick some, {{ui:Bring in}} to use them in {{cmd:HATCH}}, keep them under Your patterns, or {{ui:Place}} one to start hatching with it. See [Content from a drawing](topic:content-from-a-drawing#hatch-patterns-and-gradient-fills).
- **Rebuild dimensions also finds angle and ordinate dimensions.** CadCraft: {{cmd:DIMREBUILD}} now reads an arc with a head at each end and a number with a degree sign as an angular dimension, and three or more numbers on leaders that fit one origin as ordinate dimensions; the list shows **Angular** and **Ordinate** finds, a wrong number is marked doubtful. Degrees only, no minutes and seconds.
- **A support folder anywhere, and one of your own.** CadCraft: {{ui:Set}} › {{ui:Support folder…}} › {{ui:Choose a folder…}} picks a folder outside the set's folder; the set file keeps only its name, the browser asks permission again with one {{ui:Load support folder}} button next session. {{ui:Options}} › {{ui:Support folder}} is a folder of your own for every drawing. Plot style tables in a support folder are listed in the Plot window with the folder's name and copied into a drawing only when it plots with one. See [Sheet sets](topic:sheet-sets#a-folder-anywhere-and-a-folder-of-your-own).
- **Propose changes to a drawing someone else has checked out.** CadCraft: in Documents, {{ui:Propose changes}} opens a working copy; {{ui:Send proposal}} hands your changes to the person who has the file, who sees each changed, removed and added object in Compare's colors, accepts or declines each one, and closes the proposal with a note. Accepting changes the open drawing only; the revision is made at check-in.
- **Trusted folders: LISP files, scripts and command tools in a folder you choose run without the question.** CadCraft: {{ui:Options}} › {{ui:Trusted folders}} lists them, each for the folder only or every folder inside it, and the support-folder question has a new answer, {{ui:Trust this folder}}. See [Run LISP routines](topic:run-lisp#trusted-folders).
- **A drawing that is opening shows how far it has got and can be stopped.** CadCraft: opening a big DWG or DXF shows a card with the file's size, what it is doing and a bar; **Stop** or Esc ends the open and the drawing you had stays as it was.
- **A drawing of your own as the template for new drawings, and a hatch pattern made from lines you draw.** CadCraft: {{cmd:NEWTEMPLATE}} keeps the open drawing, or a DWG or DXF file, as the start of every new drawing: its layers, styles, sheets and settings, with its own units standing over Default Policies. In the hatch library, New pattern then From the drawing… turns the lines inside a rectangle you pick into a repeating pattern, with curves as short straight lines. See [Your own template for new drawings](topic:getting-started) and [A pattern from lines you drew](topic:hatch).
- **Tab steps through the snaps, and attribute values go out to a file and back.** CadCraft: while a command asks for a point, Tab moves the marker to the next object snap under the pointer (Shift+Tab goes back) and the click takes the one shown. ATTOUT saves the attribute values of blocks to a text file for a spreadsheet and ATTIN reads it back by handle, in one undo step. Help: Object snaps, Block attributes.
- **Save a list of every file in the project folder.** CadCraft: in Documents, Save file list… writes a CSV with one line per file of the folder and its subfolders: folder, size, dates, revision, state, note. Objects and Sheets are filled for PartCraft's files only.
- **Seven ready color themes.** Settings, Global, Color theme: Pastel, High contrast light, High contrast dark, Deep navy, Cool slate, Warm charcoal and Evergreen; a click puts one in use in every app, and Restore brings its colors back after you change them.
- **`cadcraft serve` says when a model file changed.** The event stream sends `change` with the file's path inside your folder and `edited`, `saved` or `written`, so a page or program that listens can read the model again. Help: Use with AI assistants.
- **`cadcraft serve` has an address for each tool and an event stream.** `POST /tools/<name>` runs one tool with the arguments as the body, and `GET /events` shows each call starting, how far it is and how it ended, with `Last-Event-ID` to catch up after a dropped connection. Help: Use with AI assistants, Call the tools over HTTP.
- **Ribbon cables and strips open out over an edge.** Harness in 3-D add-on: a band that folds over an edge goes round an arc of its smallest bend radius, clear of the part, and the panel says how much the length changed; where there is no room the fold stays sharp and is reported. See Hoses, ribbon cables and strips.

- **Low-voltage add-on: a house by the optional dwelling method.** Type the floor area and the small-appliance and laundry circuits; the loads are pooled, the first 10,000 VA in full and the rest at 40 %, and only the larger of heating and cooling counts. See the add-on's help, A dwelling by the optional method.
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
