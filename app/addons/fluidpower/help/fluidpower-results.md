---
title: Fluid power: running and reading results
summary: Check, run in the background, stop, and read the plots, events, cursor values and CSV file; the movement on the drawing; showing a result that came from elsewhere.
section: tasks
order: 5
keywords: run, check, stop, worker, plot, series, cursor, events, CSV, results, movement, live, overlay, steady state
---

## Check

**Check** reads the circuit from the drawing and asks the engine whether it can run. Each refusal is a row in the Problems list that names the part or net and marks it on the drawing: a port that joins nothing, a pump without a prime mover, a value out of its range, a part that does not work in the chosen medium. It then finds the operating point with every piston held at its start; a circuit with no steady state is reported there. **Run** does the first part by itself and will not start while there are errors.

## Run

**Run** simulates for the end time you set. The engine runs in a Web Worker, so the page stays usable; the bar and the line below it show progress and the time elapsed, and **Stop** ends the run at once. Small circuits run in a fraction of a second; a circuit of about 30 parts takes some seconds per second of simulated time at a 1 ms step, and the **Accuracy** choice **Quick** about halves that.

## Results

- **Plots** show the series you tick under **Series to plot**, one plot for each quantity: position, speed, force, pressure, flow. The default is each cylinder's position and the pressures at the pump and cylinder ports. Press anywhere on a plot to put the cursor there; the red line moves on every plot.
- **Values at the cursor** lists each ticked series at the cursor time.
- **Events** lists what the engine located: a valve cracking or reseating, a piston leaving or reaching an end stop, a spool passing its overlap. Click one and the cursor goes to that time.
- **Save all as CSV**, **Save shown as CSV** and **Save events** write files in SI units.

Series are named by the part tag or the net name: N3.p is the pressure of net N3, C1.x is the position of cylinder C1. Name a net with {{cmd:FPNAME}} to give its pressure a name you recognize.

## Movement on the drawing

**Movement** (or {{cmd:FPLIVE}}) lays a picture over the drawing at the cursor time: each cylinder's piston and rod at their position, each valve's active square shaded, each line colored by the pressure of its net with a legend, and arrows for the direction of flow at the ends of the lines. Play, Pause and Step move the cursor. The picture is not part of the drawing: nothing is added or changed, and switching it off leaves the drawing exactly as it was. A change to the drawing while it runs stops it. The arrow for a cylinder port is the speed times the piston area; oil compression and leakage are left out of it.

## A result from elsewhere

Another add-on (the OpenModelica link) can put a result in the Results palette. It is labeled with its source and drawn dashed over ours so the two can be compared on one plot; see the topic "Fluid power: the module for other add-ons".

## When the circuit changed after the run

If the circuit on the drawing is no longer the one that was run, the Results palette says **The drawing changed after this run**, with **Run again**. A change that leaves the circuit as it was (moving a label, or undoing back) does not mark it. The round **What can I do here?** button lists the run, results and movement tools, and says what is missing first (for example a circuit on the drawing, with a button that adds an example).
