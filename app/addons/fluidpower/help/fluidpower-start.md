---
title: Fluid power: getting started
summary: Draw a hydraulic or pneumatic circuit on the main drawing with ISO 1219-1 style symbols, join the ports with lines, check it, run it, and read the pressures, flows and cylinder positions. An aid, not an approval.
section: start
order: 1
keywords: fluid power, hydraulic, pneumatic, circuit, symbol, ISO 1219, valve, cylinder, pump, simulation, add-on
---

## What you'll do

1. Switch the add-on on in {{ui:Settings}} › {{ui:Add-ons}}. Three palettes appear: **Parts**, **Run** and **Results**.
2. In **Parts**, open **Example circuits**, pick one and press **Place**. Or build your own: click a part to place it on the drawing, then draw lines between the ports with **Line**.
3. In **Run**, press **Check**, then **Run**. The engine works in the background, so the page stays usable; **Stop** ends a run at once.
4. In **Results**, look at the plots, click an event to move the cursor to it, read the values at the cursor, and press **Movement** to see the cylinders, valves and pressures move on the drawing.

The circuit is the drawing. Nothing is kept anywhere else: the add-on reads the parts and lines from the drawing every time you check or run, so a circuit saved as DXF or DWG opens again with the same circuit.

## The commands

| Command | What it does |
|---|---|
| {{cmd:FPPART}} | Place a part. R turns it, M keeps placing. |
| {{cmd:FPLINE}} | Draw a working line. It ends on a port or on another line. |
| {{cmd:FPPILOT}} | The same, on the dashed pilot and drain layer. |
| {{cmd:FPNAME}} | Name a net, so its pressure has a name in the results. |
| {{cmd:FPEXAMPLE}} | Place one of the three example circuits. |
| {{cmd:FPNEW}} | Remove the circuit from the drawing. |
| {{cmd:FPCHECK}} | Check the circuit; the problems go to the Problems list. |
| {{cmd:FPRUN}} | Run the circuit. |
| {{cmd:FPLIVE}} | Show movement on the drawing at the cursor time. |

## What this is not

An engineering aid, not an approval or a certificate. The models are lumped textbook models; the topic "Fluid power: what the models leave out" lists what they leave out. Have a licensed engineer review a circuit and its results before anything is built from them.
