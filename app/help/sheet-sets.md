---
title: Sheet sets
summary: Bring sheets from many drawings together in one numbered list, fill their title blocks from the set, publish them as one PDF and archive the set as a zip.
section: tasks
order: 47
keywords: view label, callout, view number, detail number, page setup, sheet set, sheet set manager, ssm, sheetset, ccsheets, dst, sheet list, sheet index, title block, fields, publish, renumber, archive, etransmit, transmittal, subsets, cover sheet, drawing list, several sheets, multiple sheets, select sheets, checked by, drawn by, revision, issue date
---

## What you will learn

How to collect sheets (layouts) from several drawing files into a **sheet set**, number and title them, have their title blocks filled in for you, publish the whole set as one PDF, and pack everything into one zip to send. In the lab build you can also number the views on your sheets once, place view labels and callouts that follow the numbers, and plot the set with one page setup.

A sheet set lives in a small file of its own, `<name>.ccsheets`, in the folder that holds the drawings. The set file lists the sheets with paths from that folder, so you can move or copy the whole folder.

:::note
Opening a folder to read and write needs Chrome or Edge (they can let a page work in a folder you choose), or the desktop app. Other browsers open a set read only: you can look at it and publish it, and the set file downloads instead of saving.
:::

## Start a set

1. Find the {{ui:Sheet set}} section in the left panel, and open its {{ui:Set}} menu. Typing {{cmd:SHEETSET}} (or `SSM`) also brings you there.
2. Choose {{ui:New set…}}. Give the set a name, and if you like the project name and number.
3. Pick the folder that holds the drawings. The set file is saved there.

To open a set later, choose {{ui:Open set…}} and pick the same folder. If the folder holds more than one set, CadCraft asks which.

## Add sheets

1. Choose {{ui:Add sheets from a drawing…}} and pick one of the drawings in the folder.
2. CadCraft reads that drawing in the background (it does not open on screen) and lists its sheets. Tick the ones you want and click {{ui:OK}}.
3. Select a sheet and press {{key:F2}} (or {{ui:Rename and renumber…}}) to give it a number and a title, such as `A-101` and `Floor plan`.

{{ui:New sheet from template…}} makes a new drawing from another drawing's sheet (its title block and viewports), named after the new sheet, and adds it. The set remembers the drawing you used as its template.

## Arrange the set

- **Subsets** group sheets, such as Architectural › Plans: select where it goes and choose {{ui:New subset…}}.
- **Order**: drag a sheet to another place in the list, or onto a subset to move it there. With the keyboard, select it and press {{key:Alt+Up}} or {{key:Alt+Down}}.
- **Open a sheet**: double-click it (or press {{key:Enter}}). Its drawing opens in its own tab, on that sheet.
- **Remove**: select it and press {{key:Delete}}. The drawing itself is not changed.
- **Undo**: {{ui:Undo set change}} and {{ui:Redo set change}} step through what you changed in the set.
- **Renumber**: {{ui:Renumber sheets…}} numbers every sheet, or one subset's, in the order of the list: a prefix, a start and a step (`A-` and `101` give A-101, A-102 …).

Every change is saved in the set file at once.

## Number sheets from their fields

Instead of numbering sheets by hand, let a rule build each number from the sheet's fields, so a sheet that moves to another level or discipline gets its new number by itself.

1. Give each sheet its fields: select it, click {{ui:Rename…}} and, in {{ui:Fields of this sheet}}, write one per line, for example `DISCIPLINE = A` and `LEVEL = 1`. A field the whole set shares (say `DISCIPLINE = A`) can go in the set's {{ui:Properties…}} instead.
2. Open the panel's menu and click {{ui:Numbering rule…}}.
3. Write the rule, for example `{DISCIPLINE}-{LEVEL}{SEQ:2}`. `{SEQ}` counts up among the sheets whose other fields read the same, so level 1 gets A-101, A-102 and level 2 starts again at A-201. `{SEQ:2}` writes it with two digits; `{SUBSET}` is the name of the subset a sheet is in.
4. Choose what happens when a field changes: {{ui:Renumber the sheets}} keeps the numbers following the rule after every change; the other choice numbers them once, now.

The rule is saved in the set file. While it renumbers by itself, change a sheet's fields rather than its number.

## Fill title blocks from the set

A title block gets its text from the set when its attributes are tagged with a field's name:

| Tag | What it shows |
|---|---|
| `SHEETNUMBER` (or `SHEET_NO`, `DWG_NO`) | The sheet's number |
| `SHEETTITLE` (or `TITLE`, `SHEET_TITLE`) | The sheet's title |
| `SHEETDESC` | The sheet's description |
| `PROJECTNAME` (or `PROJECT`) | The project name |
| `PROJECTNUMBER` (or `PROJECT_NO`, `JOB_NO`) | The project number |
| `SHEETSETNAME` | The set's name |
| `SHEETINDEX`, `SHEETCOUNT` | "3 of 12", and 12 |
| Your own, such as `CLIENT` | What you wrote for it in {{ui:Set fields…}} |

{{ui:Set fields…}} holds the project name and number and your own fields, one per line as `NAME = value`.

{{ui:Update drawings}} writes the numbers, titles and fields into the title blocks of every drawing in the set, and renames each sheet's layout tab as the set says (by default number and title, such as `A-101 Floor plan`; {{ui:Set fields…}} › {{ui:Layout tab names}} changes that). Each drawing is saved in place, in its own format and version. After you renumber or rename sheets, run it again and the tabs and title blocks follow.

## A sheet list on the cover sheet

Select the cover sheet in the list and choose {{ui:Put the sheet list on this sheet}}. A table of every sheet (number and title, under its subset) goes in the sheet's upper left corner. {{ui:Update drawings}} and {{ui:Publish to PDF}} keep it up to date. It is one block, `CC_SHEETLIST`: move it like any block reference.

## Change several sheets at once

Click a sheet, then **Shift+click** another to take every sheet between them (in the order the tree shows), or **Ctrl+click** (Cmd+click on a Mac) to add or take away one. With the keyboard: **Shift+Arrow** extends the selection, **Ctrl+A** takes all the sheets of the subset you are in, **Esc** goes back to the one sheet. Shift+click on a subset selects its sheets. The panel foot says how many are selected, for example "12 selected".

With several sheets selected, the menu works on all of them as one step you can undo:

- {{ui:Rename and renumber…}} (or F2, or Enter) opens one window for the lot, headed "12 sheets". A field that has the same value on every sheet shows it; a field that differs shows *Varies* and is changed only if you type in it. Title, description, revision, issue date, drawn by, checked by and your own fields can be changed; the number, the file and the layout cannot, because each sheet has its own. To give your own field to every sheet write `PHASE = Tender` in the list; to take it away from all of them write `PHASE =` with nothing after the sign. These go in the box {{ui:Fields of this sheet}}.
- {{ui:Renumber sheets…}} offers *The selected sheets*: they are numbered in the order of the tree. If a number is already used by a sheet outside the selection, nothing changes and the history names that sheet.
- {{ui:Move selected sheets to a subset…}} and {{ui:Remove}} move or remove them together. Removing leaves the drawings alone.
- {{ui:Publish only the selected sheets}} makes one PDF with just those pages.

Dragging in the list moves one sheet at a time; to move several, use the menu.

A title block shows the fields through attributes tagged `CHECKEDBY` (also `CHECKED_BY`), `DRAWNBY` (also `DRAWN_BY`), `REVISION` (also `REV`) and `DATE` (also `ISSUE_DATE`); {{ui:Update drawings}} writes them in. {{ui:Undo set change}} changes the set, not the drawings, so run {{ui:Update drawings}} again after it. Where a sheet has no value for one of these fields, the text in its title block is left as it is.

If {{ui:Update drawings}} also renamed sheet tabs, the set records the new tab names as a step of its own, and undoing past it leaves the set looking for the old names. In that case put the old values back in the same window instead of using undo. If you have already undone, {{ui:Redo set change}} brings the set back.

## Publish the set

{{ui:Publish to PDF}} makes one PDF with a page per sheet, in the set's order, at each sheet's own paper size, with a bookmark per sheet ("A-101 — Floor plan"). With a subset selected, CadCraft asks whether to publish just that subset. The title blocks in the PDF are filled from the set even before you update the drawings; the drawings themselves are not changed by publishing. The PDF downloads.

{{ui:Publish to DWG…}} writes each sheet as a DWG of its own (DWG 2018): the model and that one sheet, with its title block filled from the set, named by its number and title (`A-101 Level 1 floor plan.dwg`). Choose {{ui:DWG}}, or {{ui:DWG + PDF}} for the set's PDF beside them. A `publish.json` lists every file with its size and SHA-256. When the set's folder can be written (CadCraft Studio, or a folder you picked in the browser) the files go into a folder `<set name> - published`; otherwise they download as one zip. Viewport [class overrides](topic:viewport-overrides) come along in each DWG.

## Archive the set

{{ui:Archive as a zip}} packs the set file, every drawing it uses and what those drawings link to (linked drawings, and theirs in turn, and pictures), keeping their folders, plus a `Transmittal.txt` that lists every file. A link that is not in the set's folder is listed there as missing. Links are found by their path from the drawing, then by their file name anywhere in the folder.

## A support folder for the project

A set can point at one folder of shared support files, so everyone on the project draws with the same fonts, line types, hatches, plot styles, palettes and scripts. Choose {{ui:Set}} › {{ui:Support folder…}} and type a folder inside the set's folder, for example `support`. The path is kept in the set file as `supportFolder`. Start-up scripts ask once for the folder; a folder in {{ui:Options}} › {{ui:Trusted folders}} runs them with no question, and the question has an answer {{ui:Trust this folder}} that adds it (see [Run LISP routines](topic:run-lisp#trusted-folders)).

| File | What CadCraft does with it |
|---|---|
| `.shx`, `.ttf`, `.otf` | A font for text styles, this session |
| `.lin` | Line types, put in the drawing you open |
| `.pat` | Hatch patterns, in the hatch list |
| `.ctb`, `.stb` | Plot styles, listed in the Plot window with the folder's name (see below) |
| `.cctoolpalette` | Tool palettes, added to yours |
| `.pgp` | Command aliases, after your own |
| `.lsp` | Start-up scripts, last, and only if you say yes |

The folder loads when you open the first sheet of the set: fonts, line types and patterns first, so the sheet shows with them. The history says what was loaded, one line for each file. A name your own settings also have: the folder's copy is used, and the line says so. A file the folder lacks is looked for in your own settings as before.

The panel lists what the folder holds by kind. When a file changes on disk and you come back to the window, a note names it and offers {{ui:Reload}}.

A script is a program someone else wrote, and it runs with your drawing open. The first time a folder holds one, CadCraft asks; the answer is kept for that folder, and {{ui:Set}} › {{ui:Ask again about scripts}} forgets it. Nothing runs in the background.

### A folder anywhere, and a folder of your own

The support folder does not have to be inside the set's folder. In {{ui:Set}} › {{ui:Support folder…}} click {{ui:Choose a folder…}} and pick any folder on the computer or on a shared drive. It loads exactly as a folder inside the set does (same order, same history lines, same question about scripts, same {{ui:Reload}} note), and the panel names it and says it is outside the set's folder. The set file keeps only the folder's name (`supportOutsideV1`); an older CadCraft reading the file sees no support folder. The browser's permission to read the folder stays on this computer, not in the file.

- Opening the set on a computer that has no folder for it: one line names the folder the set expects, with a {{ui:Choose a folder…}} button. Nothing fails.
- Next session the browser needs permission again, and only a click can ask for it: the panel shows one line with {{ui:Load support folder}}. After the click the files load. Nothing is asked before.
- A browser without a folder picker (Firefox, Safari) shows the same buttons; the folder is picked again each session and only read.
- {{ui:Options}} › {{ui:Support folder}}: {{ui:Choose…}} a folder of your own. It belongs to no set and loads when CadCraft starts, for every drawing, by the same loader, and the list shows what it holds by kind. With a set open too, your folder loads first and the set's second: on a name both hold the set's is used and the history line says so. {{ui:Forget}} takes the folder away for the next start; what was loaded stays until you reload the page, and the line says so.
- Start-up scripts ask once for each folder. An outside or own folder is told apart by its name and kind, so two folders with the same name are asked about separately.
- In Studio the path and the code are in; this has not been built and tried there yet.

A `words.json` or `words.<language>.json` file in your own support folder replaces labels and messages with your words: see [Your own words for the interface](topic:your-own-words).

### Plot styles from a support folder

Plot style tables in a support folder (`.ctb`, `.stb`) are listed in the Plot window for every drawing, each marked with the folder's name, for example `Heavy (folder Shared)`. They are not copied into the browser's storage. Plot with one, or assign it to the layout, and it is copied into the drawing: that drawing plots the same on a computer that has no support folder. A table of your own with the same name is replaced in the list by the folder's, marked. When the table file changes on disk the {{ui:Reload}} note names it and, after Reload, the list holds the new table. A drawing that already took a copy keeps its copy until you pick the table again.

Good to know: in the browser the folder must be inside the set's folder; Studio's own folder access is not part of this yet. A plot style of the same name as one of yours replaces it in your list.

## View labels and callouts

A detail is numbered once, on its sheet, and everything that points at it follows. In the set's menu:

1. {{ui:Label and callout blocks…}}: the label block and the callout blocks the set uses. CadCraft ships a plain label and two callout bubbles (`CC_VIEWLABEL`, `CC_CALLOUT`, `CC_CALLOUT_ARROW`); to use your own, type the block name and, if it lives in another drawing of the set's folder, the drawing after `@`. A block's attributes `VIEWNUMBER`, `VIEWTITLE`, `VIEWSCALE` and `SHEETNUMBER` are filled in. Leave "Place its label under the viewport" on to get the label as soon as a view is added.
2. Pick a sheet, then {{ui:Sheet views…}}: the sheet's drawing opens and its viewports are listed. Choose one and give it a number and a title (a named view's name is offered). The scale is read from the viewport.
3. {{ui:Place view label}}: the label goes under the viewport with the view's number, title and scale.
4. In any drawing of the set, model or sheet, {{ui:Place callout}}: choose the view and the callout block; the callout shows the view number over the number of the sheet the view is on. Move it where it belongs.
5. After you renumber a view or a sheet, {{ui:Refresh views and callouts}}: the open drawing is updated at once, and the other drawings of the set are changed and saved through the set's folder. The history says how many labels and callouts changed. A callout whose view is gone shows `####` and is listed as broken.

Good to know: these are live fields (`%<viewnumber:id>%`, `%<viewtitle:id>%`, `%<viewscale:id>%`, `%<viewsheet:id>%`), so they also work in text. A drawing opened without its set keeps the last text. Taking a view out of the set, or deleting its viewport, makes its callouts show `####` after the next refresh. Callouts do not carry a link to the sheet yet. Not tested: refresh time for sets of over two hundred sheets. Labels and callouts in other programs' sheet set files are not read.

## One page setup for the whole set

{{ui:Page setup for plotting…}} lists the named page setups of the set's template drawing. Pick one (say an A3 setup) and {{ui:Publish}} puts every sheet of the set on that paper, as that page setup says (area, scale, centring). The sheets' own page setups are not read and nothing is written into the sheets. The choice is kept with the set; pick "None" to plot each sheet with its own setup again.

## The set file

The `.ccsheets` file is JSON you can read in any text editor:

```
{
  "format": "cadcraft-sheetset", "version": 1,
  "name": "Riverside Clinic",
  "properties": { "PROJECTNAME": "Riverside Clinic", "PROJECTNUMBER": "2026-014" },
  "layoutNames": "number-title",
  "sheets": [],
  "subsets": [ { "id": "plans", "name": "Plans", "sheets": [
    { "id": "p1", "file": "plans/Level 1.dwg", "layout": "A-101 Level 1 floor plan", "number": "A-101", "title": "Level 1 floor plan" }
  ] } ]
}
```

The views, the label and callout blocks and the page setup are kept under the keys `viewsV1`, `viewBlocksV1` and `pageSetupV1`; an older build ignores them. Paths are relative to the set's folder, with `/` between folders. CadCraft checks the file when it opens it: an absolute path, a sheet without a file or layout, or text that is not plain is left out, and the history says so.

## Troubleshooting

| What you see | Why | What to do |
|---|---|---|
| "This folder is read only here" | The browser cannot write in a folder | Use Chrome or Edge, or the desktop app; meanwhile {{ui:Download the set file}} keeps your changes |
| A sheet is left out of the PDF: "has no layout named …" | The sheet's layout was renamed or removed in its drawing | Open the drawing and check its tabs; remove the sheet and add it again |
| A title block stays empty | Its attributes have other tags | Rename the attribute tags to the field names above (BEDIT) |
| "already has a layout named … so that tab was not renamed" | Two sheets of one drawing would get the same tab name | Give one of them another number or title |
