---
title: Parts catalog
summary: Keep the maker, part number, order number and description of each device type once in the drawing, pick them on the devices, and bring the catalog in and out as a CSV file.
section: tasks
order: 24
keywords: electrical, catalog, parts catalog, elcatalog, elcat, maker, manufacturer, order number, part number, description, device type, csv, import, export, take over, parts list
---

## Type a part once

Type {{cmd:ELCATALOG}} (`ELCAT`) and press {{key:Enter}}. The window lists the lines of the catalog. A line is one device type: its {{ui:Type}} (the name you pick it by, for example K-9A), {{ui:Maker}}, {{ui:Part number}}, {{ui:Order number}}, {{ui:Description}} and any other fields you want to keep (type them as `name=value; name=value`). Fill the fields and press {{ui:Add}}. Click a line to change it, then {{ui:Change}}. Two lines cannot have the same type (capitals and spaces do not count).

The catalog is kept in the drawing, on its sheet frames, so it travels with the file. A drawing with no sheet yet keeps it in this tab until you add one (see Sheets and lists); the catalog can hold a few hundred lines. A drawing saved without a catalog opens as before.

## Pick it on a device

Select a device, a coil, a contact or a terminal and open {{ui:Properties}} › {{ui:Electrical}}. {{ui:Part (catalog)}} lists the lines by type, maker and order number. When a line is picked, the maker, part number, order number and description show "from the catalog" and cannot be typed over there. Choose the empty entry to clear the pick: the values typed on the device come back (they were never removed).

All the lists (parts list, device list, the CSV files and the Excel file) read the part through the same rule: the catalog line when the device has one, else what is typed. A change to a line shows in every list at once, and no device is edited. A contactor's part is on its coil and its contacts follow it, as before. A description typed on a device is used when the line has none.

## Take over from the drawing

{{ui:Take over from drawing}} reads the maker, part number and order number typed on your devices, makes one line for each different set (the type is the part number, or the symbol's name when there is none) and picks it on those devices. It is one undo step. Devices that already have a line are left alone. If an order number is on more than one line when capitals, spaces and dashes are ignored (`AC 100` and `ac-100`), the window says so: they may be one part, and you merge them by hand by changing the devices' pick and deleting the extra line.

## Delete

{{ui:Delete}} asks again when devices use the line: they go back to the values typed on them, which stay on the devices when you pick a line.

## CSV

{{ui:Export CSV}} writes Type, Maker, Part number, Order number, Description and then one column for each other field. {{ui:Import CSV}} reads a file from your computer: the first row names the columns, in any order, with the comma, semicolon or tab, and a byte order mark from a spreadsheet is fine. A column it does not know is kept as an other field. A line with a type already in the catalog updates that line; the other lines are added. A price column, if you have one, is plain text: nothing is added up.

## Check

{{cmd:ELCHECK}} lists devices that have no part, once the drawing has a catalog, and notes the catalog lines no device uses (a note, not an error).

## Not built

Catalogs from a maker or a web service, prices, and 2D and 3D data per part are not in this version. Several thousand devices have not been tried.
