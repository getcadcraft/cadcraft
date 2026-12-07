---
title: Sheets, terminal plans and lists
summary: Add numbered sheets, then make the sheet list, terminal plan, cable list, parts list, cross-reference list and potential overview as tables on new sheets, as CSV files, or all in one spreadsheet workbook.
section: tasks
order: 30
keywords: electrical, elsheet, sheet, frame, title block, path, elreport, elr, sheet list, terminal plan, terminal list, cable list, parts list, bill of materials, bom, cross-reference list, potential overview, L1, N, PE, xlsx, workbook, csv, export
---

## Sheets

{{cmd:ELSHEET}} adds a sheet (A3 with ten paths, or A4 with eight). A new sheet takes the project, plant, location and drawn-by values of the first sheet; the title is asked. The title block's fields are the frame's attributes: select the frame and change them in {{ui:Properties}}. Sheet numbers come from the title block's {{ui:Sheet}} field.

## Lists

Type {{cmd:ELREPORT}} (`ELR`) and choose:

| List | What it says |
|---|---|
| `S` Sheet list | every sheet: number, title, plant, location, revision, date |
| `T` Terminal plan | every terminal by strip: its number, wire number, what its top and its bottom connect to, its function text, and a bridge column |
| `C` Cable list | every core of every marked cable: wire number, from, to, the cable's type and length |
| `P` Parts list | one row per maker and part number, how many, and which tags use it |
| `X` Cross-reference list | one row per link between a coil and a contact: the device tag, the part (coil, NO, NC, CO), the pins, where the coil is, where the contact is, and `ok` or `Missing` |
| `N` Potential overview | one group per named potential (L1, L2, L3, N, PE, then the rest by name) with every device pin on it, its sheet and path, and its wire number |

Then `D` puts it on new sheets (as many as it needs, "Parts list (1 of 3)" …), `V` saves a CSV file, or `E` saves all the lists in one Excel file (see below). The terminal plan starts a new sheet whenever the strip changes, titled "Terminal plan" and the strip ("(1 of 2)" inside a strip too long for one sheet). The same six lists and the Excel file are in {{cmd:EXPORT}}.

The parts list reads the maker, part number and order number of each device from the part that has them: the coil for a contactor and its contacts, the device for everything else. Terminals count one by one. A symbol ticked {{ui:Second drawing}} is left out of every list, so a device drawn twice is counted once.

**Cross-reference list.** A row says `Missing` when one end has no counterpart: a contact whose tag has no coil, or a coil none of whose contacts is drawn (the same two findings as {{cmd:ELCHECK}}). A part ticked {{ui:External}} says `External` instead. Run {{cmd:ELUPDATE}} after an edit, then make the list again.

**Potential overview.** A net takes its name from its continuation arrows ({{cmd:ELLINK}}); a net that is a protective earth or PEN conductor is called `PE` or `PEN`; every other net is listed last under "No name", by wire number. Arrows with one name make one net across sheets, so a potential drawn on two sheets is one group and its header says "2 sheets". The same name in two different plants or locations is two groups, each with its place. Two separate nets with one name and one place share a group that says "2 nets". A terminal's top and bottom are one net and show once.

## All lists in one workbook

Choose `E` as the output of {{cmd:ELREPORT}} (or "Electrical: all lists" in {{cmd:EXPORT}}) and one `.xlsx` file is saved with a sheet for each of the six lists. The first row of every sheet is frozen and has a filter, the columns are as wide as their cells, sheet numbers, core numbers and quantities are numbers, and every other cell is text, so a tag like `-K1` is never taken for a formula. A list with no rows is still a sheet with its header. The Excel file is always all six lists, whichever list you picked first.

:::note
**Function and bridge in the terminal plan.** The Function column is the terminal's own function text (its lines joined with " / "); a terminal with none shows the function text placed over its path with {{cmd:ELFUNCTEXT}}. The Bridge column draws a vertical line with a dot on each bridged terminal; in a CSV it says `start`, `through` or `end`. The old six columns are unchanged and the two new ones come last.
:::

:::note
A CSV cell that starts with `=`, `+`, `-` or `@` (a tag like `-K1`) gets a leading `'`, so a spreadsheet shows it as text and never runs it as a formula.
:::
