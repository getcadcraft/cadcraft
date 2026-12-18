---
title: Sheets, terminal plans and lists
summary: Add numbered sheets, then make the cover sheet, sheet list, device list, terminal plan, cable list, parts list, PLC input and output list, cross-reference list and potential overview, with the columns you choose, as sheets, CSV files or one spreadsheet workbook.
section: tasks
order: 30
keywords: electrical, elsheet, sheet, frame, title block, path, elreport, elr, sheet list, terminal plan, terminal list, cable list, parts list, bill of materials, bom, cross-reference list, potential overview, L1, N, PE, xlsx, workbook, csv, export, cover sheet, device list, plc, input output, i/o list, address, sheet type, description, columns, column file, heading
---

## Sheets

{{cmd:ELSHEET}} adds a sheet (A3 with ten paths, or A4 with eight). A new sheet takes the project, plant, location and drawn-by values of the first sheet; the title is asked. The title block's fields are the frame's attributes: select the frame and change them in {{ui:Properties}}. Sheet numbers come from the title block's {{ui:Sheet}} field.

**Type and description.** After the title, {{cmd:ELSHEET}} asks for the sheet's type (Circuit diagram, Panel layout, Overview, Layout, or your own words) and a description. Both are optional: press Enter to leave one empty. For a sheet you already have, open it, type {{cmd:ELSHEET}} and choose `T`; Enter keeps what is there and a single dot `.` empties it. Both are kept in the drawing with the title block's values and show in the sheet list.

## Lists

Type {{cmd:ELREPORT}} (`ELR`) and choose:

| List | What it says |
|---|---|
| `O` Cover sheet | a first sheet with the project, plant, location, date, number of sheets, revision and who drew it |
| `S` Sheet list | every sheet: number, title, plant, location, revision, date, type and description |
| `D` Device list | every device tag once: description, part number, maker, the sheets it is on and the place of its main part |
| `I` PLC input and output list | one row per PLC point: controller, module, slot, DI / DO / AI / AO, address, data type, symbol name, comment, what it is wired to, location, sheet and path |
| `T` Terminal plan | every terminal by strip: its number, wire number, what its top and its bottom connect to, its function text, a bridge column, the cable core of its wire, its level when the terminal is a block of several levels, and its type |
| `C` Cable list | every core of every marked cable: its name (number, conductor or color code), its color, wire number, from, to, the cable's type and length |
| `P` Parts list | one row per maker and part number, how many, and which tags use it |
| `X` Cross-reference list | one row per link between a coil and a contact: the device tag, the part (coil, NO, NC, CO), the pins, where the coil is, where the contact is, and `ok` or `Missing` |
| `N` Potential overview | one group per named potential (L1, L2, L3, N, PE, then the rest by name) with every device pin on it, its sheet and path, and its wire number |

Then `D` puts it on new sheets (as many as it needs, "Parts list (1 of 3)" …), `V` saves a CSV file, or `E` saves all the lists in one Excel file (see below). The terminal plan starts a new sheet whenever the strip changes, titled "Terminal plan" and the strip ("(1 of 2)" inside a strip too long for one sheet). The cover sheet, every list and the Excel file are also in {{cmd:EXPORT}}.

The parts list reads the maker, part number and order number of each device from the part that has them: the coil for a contactor and its contacts, the device for everything else. Terminals count one by one. A symbol ticked {{ui:Second drawing}} is left out of every list, so a device drawn twice is counted once. To set maker, order number and description once per device type, use the parts catalog (see Parts catalog).

**Cover sheet.** `D` puts it first in the drawing as sheet number 0, so no other sheet, cross-reference or wire number changes. Its values come from the title blocks of the other sheets; where they differ, all of them are shown. The number of sheets is the number of lines in the sheet list at that moment (the cover included). Run it again after adding sheets: the same cover is filled in again, and anything else you drew on it stays.

**Device list.** A device drawn in several places (a coil and its contacts, a motor drawn twice) is one line. A terminal strip is one line, and so is a PLC module with all its points. Cables, installation devices and boards on a plan are not in this list.

**PLC input and output list.** The address is the PLC point's {{ui:PLC address}} in {{ui:Properties}}; {{ui:PLC controller}}, {{ui:PLC slot}}, {{ui:PLC data type}} and {{ui:PLC symbol name}} are filled in there too. The comment is the point's function text, the module is its device tag. Rows are sorted by controller, slot and address. A data type you give decides digital or analog; without one, a word address (`IW64`, `QW2`, `AIW0`) is analog with the type WORD or DWORD, and a bit address (`I0.0`) is BOOL.

**Cross-reference list.** A row says `Missing` when one end has no counterpart: a contact whose tag has no coil, or a coil none of whose contacts is drawn (the same two findings as {{cmd:ELCHECK}}). A part ticked {{ui:External}} says `External` instead. Run {{cmd:ELUPDATE}} after an edit, then make the list again.

**Potential overview.** A net takes its name from its continuation arrows ({{cmd:ELLINK}}); a net that is a protective earth or PEN conductor is called `PE` or `PEN`; every other net is listed last under "No name", by wire number. Arrows with one name make one net across sheets, so a potential drawn on two sheets is one group and its header says "2 sheets". The same name in two different plants or locations is two groups, each with its place. Two separate nets with one name and one place share a group that says "2 nets". A terminal's top and bottom are one net and show once.

## Terminals with several levels

A terminal block with two to four levels is one part on the strip. Place a terminal ({{cmd:ELSYMBOL}}, `terminal`): after the point it asks **Levels**. Press Enter for one level. With 2 to 4 it places level 1 and then asks for the other levels on the next clicks; Esc leaves the rest unplaced and {{cmd:ELCHECK}} lists them. A level reads the number, a dot and the level ("12.2"); with one level the label is the number alone, so older drawings read as before. Levels of one block may sit on different sheets.

The terminal plan has one row per level, the rows of a block together, with the level in its own column (also in the CSV and Excel files). The parts list counts a block once. A level placed twice, a block with a level never placed, and a level above the block's levels are reported by the checks. Files written for other programs carry the label "12.2" as the terminal number (not tested against other programs).


Choose `E` as the output of {{cmd:ELREPORT}} (or "Electrical: all lists" in {{cmd:EXPORT}}) and one `.xlsx` file is saved with a sheet for the cover and for each list. The first row of every sheet is frozen and has a filter, the columns are as wide as their cells, sheet numbers, core numbers and quantities are numbers, and every other cell is text, so a tag like `-K1` is never taken for a formula. A list with no rows is still a sheet with its header. The Excel file always holds all of them, whichever list you picked first.

## Your own columns

Type {{cmd:ELREPORT}} and choose `L`. In the dialog pick a list, then:

- untick a column to leave it out, move it with {{ui:Up}} and {{ui:Down}}, type your own heading, or give it a width in characters (empty = fitted to what is in it);
- {{ui:Reset to ours}} gives that list its own columns again;
- {{ui:Save to a file}} writes the choice for every list to a small `.json` file, and {{ui:Read a file}} takes it into another drawing. A file with a list, a column or a setting this version does not know is refused and nothing changes;
- {{ui:OK}} keeps the choice.

The choice is kept in the drawing, on a sheet's frame, and is used for the lists made from then on: on sheets, as CSV and in the workbook, the panel schedule ({{cmd:ELPANEL}}) too. Sheets already made stay as they are. A drawing with no sheet yet keeps the choice while the tab is open and writes it in with its first sheet. The cover sheet and the cable and fill schedule of {{cmd:ELCARRIER}} have fixed columns. You choose among each list's own columns; there is no column of your own and no table layout that you draw.

:::note
**Function and bridge in the terminal plan.** The Function column is the terminal's own function text (its lines joined with " / "); a terminal with none shows the function text placed over its path with {{cmd:ELFUNCTEXT}}. The Bridge column draws a vertical line with a dot on each bridged terminal; in a CSV it says `start`, `through` or `end`. In our column order these two come last.
:::

:::note
A CSV cell that starts with `=`, `+`, `-` or `@` (a tag like `-K1`) gets a leading `'`, so a spreadsheet shows it as text and never runs it as a formula.
:::
