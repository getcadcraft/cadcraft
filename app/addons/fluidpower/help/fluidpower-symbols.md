---
title: Fluid power: the parts and their symbols
summary: Every part type in the Parts palette, how the symbols are drawn, what each port is called, and the tags the parts get.
section: tasks
order: 2
keywords: symbol, ISO 1219, valve, square, spring, solenoid, pump, motor, cylinder, tank, accumulator, filter, gauge, port, tag, layer
---

## The parts

The **Parts** palette lists every part the engine knows, under **Hydraulic (oil)** and **Pneumatic (air)**, in four groups: supply and storage, valves, actuators, and lines and accessories. A part that works in oil and in air (a cylinder, a throttle, a 3/2 valve) is in both. Point at a button to see the part's ports and what its model leaves out.

## How they are drawn

The symbols are drawn by this add-on's own code after the usual conventions of ISO 1219-1: a square for each valve position with flow arrows and blocked ports, a spring or a solenoid at each end, a cylinder outline with piston and rod, a circle with a filled triangle for a pump, a motor with the triangle turned inward, a tank, a gas-charged accumulator, a diamond for a filter, a circle for a gauge. **We have not read ISO 1219-1 in the original, so the symbols are not checked against the standard.**

On a directional valve the lines join the square that shows the rest position (the square with the spring). The square at the solenoid end shows the actuated position. A 4/3 valve shows its center position in the middle, and the picture follows the **Center position** value; a 2/2 or 3/2 valve that is open at rest is drawn that way when **Open at rest** is on.

## Ports

Every port has the name the engine uses: P (pressure), T (tank), A and B (work ports), EA and EB (exhaust ports of a 5/2 valve), S (pump suction), M (a shaft). The names are written beside the ports of valves, pumps, motors and cylinders. A cylinder's port A is the cap side (pressure there extends the rod); port B is the rod side.

## Tags and layers

Each part gets a tag by itself (V1, C1, PU1 and so on). The tag is the part's name in the circuit and in the results; change it in Properties. Tags must be unique.

Parts are blocks named FP_ followed by the type, on the layer FP-PART. Working lines are on FP-LINE, pilot and drain lines on FP-PILOT (dashed), and net names and the run settings on FP-NET.
