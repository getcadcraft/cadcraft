---
title: OpenModelica link: the two engines and when to use which
summary: Our engine inside Fluid power and OpenModelica solve the same equations. Use ours for quick work on the page, OpenModelica as a second opinion, for its solvers and for the Modelica and FMU world.
section: tasks
order: 2
keywords: engine, solver, OpenModelica, compare, second opinion, DASSL, tolerance, Modelica, FMU
---

## Same equations, two solvers

The Modelica file this add-on writes uses the same equations as our engine: every net is a node with a pressure, oil and air follow the same laws, cylinders and accumulators switch modes at located events. Only the solver differs. Ours is TR-BDF2 written for this add-on; OpenModelica brings its own (DASSL by default) and a compiled model.

## When to use which

- **Our engine** (Fluid power, Run): nothing to install, runs in the background on the page, works in a browser and in Studio, and moves the drawing at the cursor time. Use it while you draw.
- **OpenModelica**: use it as a second opinion before you rely on a number, when you want its solvers and tolerances, when the circuit is part of a larger Modelica model, or when you need an FMU.

## How close they are

On ten test circuits (relief valve, cylinder with end stops, accumulator, pneumatic charging and a stroke, a motor circuit and others) our engine and OpenModelica 1.27.2 agreed to within 6e-5 of full scale at tight tolerances, and within 3e-4 on an undamped oil spring that rings for 0.3 s. At our engine's default tolerance a ringing transient can differ by a few tenths of a percent of full scale; that is the integrator's tolerance, not the model. The table under **Open a result file** shows the largest difference per series for your circuit. These checks were done on one computer with one OpenModelica version; they are not a proof for every circuit.

Where the two disagree by more than you expect, look first at the tolerance, then at events: a jump is sampled once before and once after it, and the table leaves out samples within 3 ms of one of our events.
