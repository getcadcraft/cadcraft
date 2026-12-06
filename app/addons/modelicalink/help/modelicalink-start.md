---
title: OpenModelica link: what it is
summary: Save a Fluid power circuit as one Modelica file, read a result file from your own OpenModelica and compare it with our engine, and in CadCraft Studio run the circuit, export an FMU or run a Modelica file of your own.
section: start
order: 1
keywords: OpenModelica, Modelica, FMU, FMI, co-simulation, result file, CSV, MAT, compare, Fluid power, Studio, add-on
---

## What you'll do

The OpenModelica link works with the **Fluid power** add-on. Fluid power draws a hydraulic or pneumatic circuit on the main drawing and runs it with our own engine. This add-on takes the same drawing to OpenModelica, a separate, free Modelica program, and brings its answer back next to ours.

1. Switch on **Fluid power** and **OpenModelica link** in {{ui:Settings}} › {{ui:Add-ons}}. If Fluid power is not added, the link's palette says so and has a button that opens its page in the Library.
2. Draw or place a circuit, for example one of the example circuits of Fluid power.
3. Open the **OpenModelica link** palette.
   - **Save as Modelica** writes the circuit as one self-contained `.mo` file. Problems with the circuit are shown first.
   - **Open a result file** reads a CSV or MAT result from a run you made in your own OpenModelica and puts it in the Fluid power **Results** palette, labeled OpenModelica, next to our result.
4. In CadCraft Studio only: **Run on OpenModelica**, **Export FMU** and **Run a Modelica file**. In a browser these buttons are off, with one sentence saying why; saving and opening files work everywhere.

## What it does not do

Its own files contain nothing of OpenModelica, and CadCraft does not host it. In Studio, after you agree, it can download one OpenModelica version from the OpenModelica project's own servers and keep it in a folder of its own (see **Our copy of OpenModelica**), or it uses one you already have. It does not import an FMU. It is an aid, not an approval: have a licensed engineer review the circuit and the results.
