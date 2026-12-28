---
title: Getting started with CadCraft
summary: What the CadCraft drafting app does, where it runs, and your first drawing from a blank screen to a saved file.
section: start
order: 10
keywords: start, first drawing, new, open, save, save as, begin, tutorial, introduction, quick start, list of files, file list, CSV, spreadsheet, file register
---

CadCraft is a 2D drafting app. You draw and edit lines, arcs, polylines, text, dimensions and blocks, set up sheets with title blocks and viewports, and plot them to PDF. It opens DWG and DXF drawings and saves them as DWG or DXF.

It runs in your web browser. There is nothing to install: the site gives you the address, and the whole app loads into the page. Your drawings open from your own computer and are saved back to it. **Nothing is uploaded.**

If you have drafted before, read [Coming from other drafting software](topic:coming-from) after this page. Most habits carry over, and the few that do not are listed there.

## Prefer to be guided?

Type `TOUR` (or click {{ui:Take the tour}} on the start card, or {{ui:Settings}} › {{ui:CadCraft}} › {{ui:Take the tour again}}). Six short steps in a box over the drawing: draw a line and a circle, move it, trim it, erase something and dimension it. Each step finishes when you do it, and you can skip a step or the whole tour. It starts by itself only the first time. The [cheat sheet](topic:cheat-sheet) has the 40 commands you will use most, and the [command map](topic:command-map) every command there is.

**Recent files on the start card** appear as tiles with a small picture of each drawing as it looked at its last save; the two buttons beside {{ui:Recent files}} switch to a plain list and back. The pictures stay on this computer, are never sent anywhere, and go when you take a file off the list. {{ui:Add a description}} under a tile or row takes one line of your own words (up to 200 characters); it is kept with that file's entry on this computer only, not written into the file. Files are listed in Chrome, Edge and CadCraft Studio; where saving is a download, the picture goes to the file you opened. Press Enter to keep a description, or Escape to leave it as it was. The start screen shows the six newest files and remembers for each app whether you chose tiles or the list. A file not saved since the pictures arrived shows a plain icon until its next save. In the lab build, {{ui:Sort}} beside the two view buttons puts the files shown in another order: {{ui:Last used}}, {{ui:Name (A to Z)}}, {{ui:Name (Z to A)}} or {{ui:Oldest first}} (numbers in names count as numbers). It changes the order only, never which files are shown; the choice is kept for this app on this computer, and {{ui:Save list}} keeps its own order (every file, newest first). A phone's short start card does not show it. In the lab build, {{ui:Find}} in the same heading narrows the list as you type: a file stays when every word you type is in its name, its folder or its description (capitals and accents do not matter), and the matching letters of the name are marked. It searches all the files of this app that the recent list keeps (up to the twenty), including those past the number shown, in the order {{ui:Sort}} chooses, and a line says how many match. {{key:Esc}} or the × button empties the box, and it starts empty after a reload. It does not look inside files, in the Documents panel or in your account. A phone's short start card does not show it. In the lab build, {{ui:Save list}} under the list saves recent-files.csv, a spreadsheet file with one line for each file of this app in the recent list: name, folder, size in bytes, last changed, last opened, last saved here and your description. It includes the files past those shown, up to the twenty the app keeps, so it is a list of recent files and not of every file in a folder. In a browser the file is downloaded and the folder column is empty; CadCraft Studio asks where to save it. A file saved as a download has no size. Text that a spreadsheet would run as a formula is kept as text, with an apostrophe in front. A phone's short start card does not show the button. Above it, **Open now** names the files open in this window (when there are two or more; a click goes to that one), and **Last session** brings back the files that were open when the app was last closed, with **Reopen all** and a button for each; the browser may ask to allow each file again, a file that is gone says so, and the list is offered once. **Clear the list** empties it too.

**Duplicate a file** (lab build). Each recent file has a {{ui:Duplicate}} button beside the remove button; with the keyboard focus on the file, Ctrl+D (Cmd+D on a Mac) does the same. The copy is byte for byte the same file, named "name copy" (then "name copy 2"), keeps your description, goes to the top of the list and is not opened. In CadCraft Studio and the desktop apps it is written straight into the original's folder. In a browser the save window opens in that folder with the name filled in, because a page may not write beside a file without it; the browser may first ask to read the file, and Cancel leaves everything as it was. A downloaded file has no folder, so its button is greyed and says why: open it and use {{ui:Save as}}. A file you saved as a download is listed only in a place left over beside files that can be reopened.

**Rename, delete and the file's menu** (lab build). Right-click a recent file (on a touch screen press and hold it; with the keyboard press the menu key or Shift+F10) for **Open**, **Duplicate**, **Rename…**, **Delete…** and **Remove from this list**. **Rename…** (or F2 on the file) turns the name into a text box: Enter renames the file itself, Esc leaves it. The ending stays as it is, and a file of the same name is never replaced. Where the browser cannot rename a file where it is, **Save under the new name** opens the save window, writes the file there and then removes the old one. **Delete…** (or the Delete key on the file) asks first, then removes the file from the computer, not only the entry, and it cannot be undone. **Remove from this list** leaves the file where it is. A file that is open in this window has to be closed first. An action that cannot work is greyed and says why: a downloaded file, for one, is out of the app's reach.

## What you need

- A recent Chrome, Edge, Firefox or Safari on a Mac, Windows or Linux computer. See [Browsers and platforms](common:browsers).
- A mouse with a wheel is the most comfortable. A trackpad works; see [Mouse, trackpad and touch](topic:mouse-trackpad-touch).
- A keyboard. CadCraft is driven by typed commands, like most drafting programs.

## The idea in one paragraph

You type a command (or click its button), and the command line at the bottom asks you questions one at a time: "Specify first point", "Specify next point". You answer each question by clicking in the drawing or by typing a value, then pressing {{key:Enter}}. Pressing {{key:Esc}} cancels. That is the whole interaction model; everything else is detail.

## Your first drawing

You will draw a 4000 by 3000 rectangle out of lines, put a circle in the middle, and save the file.

1. Open CadCraft. The command line at the bottom shows `Command:` and the drawing area shows a short "Start drawing" card.
2. Type `L` and press {{key:Enter}}. You do not need to click the command line first: typing anywhere goes there.
3. The prompt changes to `Specify first point:`. Type `0,0` and press {{key:Enter}}.
4. Type `@4000,0` and press {{key:Enter}}. A line appears, running right. The `@` means "from the last point".
5. Type `@0,3000` and press {{key:Enter}}.
6. Type `@-4000,0` and press {{key:Enter}}.
7. Type `C` and press {{key:Enter}}. `C` is the Close option: the last line goes back to the first point and the command ends.
8. Click {{ui:Extents}} in the View group of the toolbar. The rectangle fills the screen.

You should now see four lines forming a rectangle, and the history above the command line lists what you typed.

9. Type `C` and press {{key:Enter}} to start the circle command.
10. Type `2000,1500` and press {{key:Enter}} for the center.
11. Type `500` and press {{key:Enter}} for the radius.

A circle appears in the middle of the rectangle.

12. Press {{key:Mod+S}}, or click {{ui:Save}} in the File group.

The browser downloads `Drawing1.dwg` to your usual downloads folder, and the history says it saved a copy as DWG. That file opens in CadCraft again, and in most other CAD programs. (If you chose DXF in {{ui:Save as}} before, in this browser, a new drawing saves as `Drawing1.dxf` instead.)

:::tip
Press {{key:Enter}} on an empty command line to repeat the last command. Press {{key:Space}} instead of {{key:Enter}} if you prefer: outside of text, it does the same.
:::

## Open an existing drawing

1. Press {{key:Mod+O}}, or click {{ui:Open}}.
2. Choose a `.dwg` or `.dxf` file in the file picker.

You can also drag a DWG or DXF file from {{pick:mac=Finder|windows=File Explorer|linux=your file manager}} and drop it on the drawing area. The file is read in the page; it never leaves your computer.

See [Files: what opens, what saves](topic:files) for what is kept and what is converted.

## Saving: what to expect

Saving in a browser works differently from a desktop program:

- {{ui:Save}} always **downloads a new copy**. It does not overwrite the file you opened. If a file with the same name is already in your downloads folder, the browser usually adds a number, such as `Drawing1 (1).dwg`.
- {{ui:Save}} uses the drawing's format: DWG if you opened a DWG, DXF if you opened a DXF. To choose, press {{key:Mod+Shift+S}} or click {{ui:Save as}}, then pick {{ui:DWG}} (and its version), {{ui:DXF R12}} or {{ui:DXF 2000}} to {{ui:DXF 2018}}. See [Saving](topic:files#saving).
- The file you opened is never changed.
- Opening another file, or {{ui:New}}, puts it in its own tab over the drawing, so nothing you have open is closed. If you close a drawing's tab or leave the page with unsaved changes, CadCraft asks first: {{ui:Save a copy first}}, discard or {{ui:Cancel}}. Closing the browser tab shows the browser's own "Leave site?" question instead.

Cloud saving is not available yet. In the 0.16 lab build you can open and save on [a WebDAV drive of your own](topic:open-from-a-drive), which is off until you switch it on. Where your files go and why they stay private is explained in [Your files and privacy](common:your-files).

In the lab build, {{ui:Tour of the screen}} goes over the tools, the drawing, the layers and lists, Properties, the command line or command search, and Help, one at a time, on the layout you have. Open it from {{ui:Help}} or from the start card; a part your layout does not show is skipped.

In the lab build, a first start offers a short card: {{ui:Show me around}} opens it, and its second step, {{ui:Choose your layout}}, draws up to four screen layouts with the one in use selected. Pick one and the app changes at once; going on without a pick keeps what you have. The last step offers the {{ui:Tour of the screen}} for the layout you chose. The first thing you draw closes the card, and on a phone the layout step is left out.

## Your own template for new drawings

Keep a drawing of your own, with your layers, text and dimension styles, sheets with a title block and settings, and every new drawing starts from a copy of it.

1. Open the drawing you want as the template.
2. Type {{cmd:NEWTEMPLATE}} and press {{key:Enter}}, then click {{ui:Use this drawing}}. The dialog shows its name, the date and how many objects and layers it holds. {{ui:Choose a file…}} keeps a DWG or DXF file from your computer instead, as it is.
3. {{cmd:NEW}} now opens a copy: the layers, styles and sheets are there, the objects of the model only if the template had them, the name is Drawing1 (or the next free number), and {{ui:Save}} asks for a name. The template itself is never written over. The first drawing you see after loading the page, and the plus button on the tab bar, start from it too.
4. {{ui:None}} (or `-NEWTEMPLATE` and `None` at the command line) goes back to an empty new drawing.

The template is kept in this browser only, at most 20 MB, and one at a time: keeping another asks before it replaces the first. A drawing you open from a file, a shared link or Studio, and a recovered drawing, never take the template. The page does not wait for it: the first drawing appears at once and takes the template a moment later, only while you have not touched it.

With a template, its own units, length format and text height stand and Default Policies are not applied to new drawings; without one nothing changes. See [Default Policies](topic:default-policies).

## Where to go next

Press {{key:F1}} or click {{ui:Help}} in the bar at the top to open this help beside the drawing at any time. It works with no connection.

- [The CadCraft screen](topic:workspace) names every bar and panel.
- [Draw with coordinates](topic:draw-with-coordinates) is the best first walkthrough.
- [Keyboard and mouse](topic:keyboard) lists every key.
- Type `HELP` at the command line for a list of every command, or read the [Command reference](topic:commands).
