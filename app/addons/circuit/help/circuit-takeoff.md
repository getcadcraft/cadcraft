---
title: Send the parts list to TakeoffCraft
summary: Make the parts list of a circuit or of a board from Board design, group identical parts, multiply by the boards to build and send it to TakeoffCraft as counted items.
section: tasks
order: 60
keywords: parts list, bill of materials, takeoff, quantity, designators, boards to build, price list
---

## Make the list

Open the **Parts list to quantity takeoff** section under the schematic. Pick **This circuit**, or **The board in Board design** when that add-on is on and has a board. Type the number of **Boards to build** and choose **Make the list**.

Identical parts are one line with their designators (R3 R4 R5 are one line of three). Parts are the same when they have the same maker part number and maker, or, with none, the same kind, value and package. The quantity is the count per board times the boards to build. Sources, meters and other instruments are not parts to buy; they are named under the table and left off.

Where a component was chosen from the Library, its maker part number, maker and package go on the line. Without that, the line says the kind and the value you typed.

## Send it

**Send to TakeoffCraft** opens TakeoffCraft in a new tab with one count item per line, in EA. The count comes from the file: the item needs no marks on a sheet and says "(from file)" in the item list. Marks you add on a sheet count on top. Where both apps share one window (SuperCad Studio) the items join the open takeoff directly. **Save as file** writes a `.quantities.json` file instead; in TakeoffCraft choose File, Open takeoff.

Each item's name carries the kind, value, package, part number and the designators, the item's note carries the designators and the per-board count, and the count is the line's total. Sending again updates the same items: the count, the note and the name follow the new file; the prices you set in TakeoffCraft stay. A rename you made by hand is replaced by the name in the file. This needs a TakeoffCraft that knows count items from a file (this lab build); an older TakeoffCraft makes typed quantities instead.

## Prices

We send no prices and ship none. TakeoffCraft prices an item only from your own price list: give an entry in your list the same name and type as the item (Count) and it is priced from there. Until then the items show "no rate".

## What it does not do

- It does not look parts up or check that a part can be bought.
- More than 500 different lines are refused: TakeoffCraft takes 500 items from one file.
- Designators in an item's name are those at the time of the first send; later sends update quantities only.
