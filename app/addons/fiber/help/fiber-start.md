---
title: Fiber networks: getting started
summary: Plan the splices of a fiber network through its closures and check the loss of each link against a transceiver's power budget. A planning aid.
section: start
order: 1
keywords: fiber, fibre, optical, splice plan, closure, buffer tube, loss budget, splitter, PON, GPON, connector, transceiver, color code, TIA-598, add-on
---

## What you'll do

1. Switch the add-on on in {{ui:Settings}} › {{ui:Add-ons}}, then open the **Fiber networks** tab. Press **Load the example** to see a feeder, a distribution cable and a drop in two closures.
2. Under **Cables**, add each cable with its number of tubes, fibers per tube and color code. Fibers are numbered through the whole cable: with 12 fibers a tube, fiber 13 is the first fiber of tube 2.
3. Under **Closures and splices**, add a closure and its splices, one by one, or press **Splice them** to join a run of fibers in order, a tray at a time.
4. Under **Links and loss budgets**, add a link, name its starting fiber and give the transceiver's figures, or pick a loss class for a passive optical network.
5. Read the **Result** and the sources, then press **Save the report**.

## What the plan tells you

- Each closure's table: the splices with tube and fiber colors, the tray and the type, and how many fibers of each cable stay dark.
- Any problem: a fiber spliced twice in a closure, a fiber that is not in its cable, an unknown cable.
- For a link, the way of the light through every closure, its length and the splices it passes.

## The loss budget

The loss is the fiber, the splices, the connectors and any splitters. The budget is the transmitter's lowest power less the receiver's sensitivity. The margin is what is left after the loss and the margin you set aside. If the receiver could be overdriven on a short link, it says how much attenuation to add. A splitter's loss comes from a table of lowest and highest values, or from a figure you type, which always wins.

## In CadCraft

Press **Draw this plan in the drawing** under a closure: its splice table is added as lines, circles and text on the layers FIBER-PLAN and FIBER-TEXT, one undo step. It does not follow later changes: draw it again.

A planning aid, not an approval: measure the built link. Figures from standards we do not hold are marked **not checked against the standard**.
