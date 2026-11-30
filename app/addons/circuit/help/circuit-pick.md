---
title: Circuit Simulator: pick a common part
summary: Choose a common electronic part for a part on the sheet, see its data sheet link, and let it fill the values it has.
section: reference
order: 16
keywords: component, part number, maker, data sheet, datasheet, library, package, resistor series, E12, E24, Zener, LED, transistor, op-amp
---

## Pick a component

Select a part on the sheet, open **Pick a component** under the schematic, and choose a common part from the list. The list shows only parts that fit the selected part: an NPN transistor offers NPN transistors, a resistor offers the preferred-value series and real resistor families.

**Use for R1** writes four things onto the part: the Library item id, the maker part number, the maker and the package. They are saved with the sheet, kept when you Save and Open, and read by the parts list and the board.

It also fills the values the list has for that part, and only fields the part really has:

- A resistor, capacitor or inductor takes a value from a preferred-number series (E3, E6, E12, E24, E96): choose the digits and the scale.
- A transistor family with printed gain groups, a Zener family with its nominal voltages, and similar families ask you which version you mean.
- A diode or LED gets its saturation current fitted so the model gives the printed forward voltage at the printed current. The ideality factor stays the part's usual value; it is not a maker figure, and the panel says so.
- An op-amp takes its printed typical open-loop gain.

Anything not printed in the maker's data sheet is left as you typed it. **Forget the pick** removes the four labels and keeps the values.

## Where the figures come from

Each entry links to the maker's own data sheet and says the date it was read. The figures are the maker's, read from that sheet; the sheets themselves are linked, never copied. Check the current sheet before you rely on a figure. The list is of common parts and says nothing about who has them for sale.

The preferred-number series were read in a public article that quotes the standard; they are marked as not checked against the standard itself.

## What it does not do

No maker simulation model is included. To simulate with a maker's model, load your own model library under **Netlist (SPICE)**. The timer chip (NE555) and the logic chips (the gates and the D flip-flop) can be picked for their sheet parts. A chip that holds several gates, such as a quad NAND gate, is picked for ONE gate part: the panel says how many the package holds, the gate on the sheet stands for one of them, and on a board it is that chip's first one. Regulators, the reference, the decoder, the shift register and headers have no part on the palette, so they stay under **Data sheets only**, with their data sheets linked. The list works when you are signed out; the Library link opens the Library's own page.
