---
title: OpenModelica link: reading a result back
summary: How a result file is read, how it is labeled and drawn over ours, and how to read the table of largest differences.
section: tasks
order: 4
keywords: result file, CSV, MAT, overlay, differences, compare, Results palette, series names
---

## Open a result file

Press **Open a result file** and choose a CSV or MAT file from OpenModelica. The names in the file are matched to our series (for example `C1.x`, the position of cylinder C1, or `N_press.p`, the pressure at a net) using the Modelica file this add-on writes from the **current** drawing. If you changed the drawing after saving the file, save it again and rerun, so the names agree.

The result goes into the Fluid power **Results** palette, labeled OpenModelica. Our result is drawn solid and the OpenModelica result dashed, on the same plots, with one cursor. Series the file does not hold are named, not guessed.

## Compare with our engine

With **Also show our engine's result** ticked, the add-on runs our engine on the same drawing if there is no current result, and fills a table: for each series in both, the largest difference in the series' unit and as a share of the full scale (the largest value of our series), and the time where it happens, biggest first. Samples within 3 ms of one of our events are left out and counted in the note under the table, because a jump is sampled once before it and once after.

A difference of a few hundredths of a percent is the solvers' tolerance. A large difference on one series is worth a look: check the parameters you changed in OpenModelica, the tolerance and the step, and the events.

## One source per label

A new result from OpenModelica replaces the older one with the same label. The **x** next to a source in the Results palette removes it.
