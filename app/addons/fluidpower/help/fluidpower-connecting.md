---
title: Fluid power: connecting the parts
summary: How lines join ports, what makes a junction, why a crossing is not a connection, and how a pump gets its prime mover.
section: tasks
order: 3
keywords: line, connect, port, junction, dot, crossing, pilot, drain, net, shaft, prime mover, motor, pump
---

## Drawing a line

Press **Line** in the Parts palette (or type {{cmd:FPLINE}}), click where the line starts, then click the next points. The line is drawn square: a click that differs in both directions from the last point gets a corner. A click on a port or on another line ends the line there. Press Enter to end it anywhere. **Pilot line** draws the same line dashed on the pilot layer.

## What joins

- A line's end on a port joins that port. So does a line that passes exactly over a port.
- A line's end on another line's end, or on its middle, joins the two. Where three or more meet, a dot is drawn for you and kept up to date.
- Two ports at the same point join. That is how a motor is coupled to a pump.
- **Two lines that cross with no end at the crossing are not joined**, and no dot is drawn.

Move a part and its lines stay where they were: draw the lines again or use the drawing's own stretch. The circuit is read from the drawing every time, so whatever touches is what is joined.

## Pilot and drain lines

The engine has no pilot ports on its valves; a valve switches by its command table. A dashed line is drawn for the picture and joins ports exactly as a working line does, so a drain line to a tank works.

## The pump and its prime mover

A pump turns through a shaft. Put a **Prime mover** (the circle with M) against the pump so that the two shaft ports touch: the prime mover's port is on its right, the pump's on its left. The reader makes a shaft net from that coupling and lists it in the Problems list as a note. A pump with no prime mover is refused by Check.

## Tanks and the air supply

An oil circuit needs a tank symbol (several are fine; each is open to atmosphere unless you set a tank pressure), and an air circuit needs an air supply or an exhaust. A tank or an air supply makes its net a fixed-pressure boundary.
