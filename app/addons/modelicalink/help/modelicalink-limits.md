---
title: OpenModelica link: limits and licenses
summary: What the link cannot do, what was and was not tested, and the license and name notices for OpenModelica.
section: reference
order: 5
keywords: limits, licence, license, OpenModelica, Open Source Modelica Consortium, not affiliated, Windows, macOS, FMU import, sandbox
---

## An aid, not an approval

Results from either engine are for study and screening. They are not an approval, a certificate or a safety case. Have a licensed engineer review the circuit and the results.

## License and name

This add-on's own code is Apache-2.0, like the core. Its own files contain nothing of OpenModelica, and CadCraft does not host it. In CadCraft Studio, after you agree, it can download one OpenModelica version from the OpenModelica project's own servers and keep it in a folder of its own; or it starts a copy you already have; either way OpenModelica is a separate program. The downloaded files are the project's, under its license, which you are shown a link to first. We have not read that license in full, so this page does not say what it allows. OpenModelica is a project of the Open Source Modelica Consortium and has its own license. This add-on is not affiliated with or endorsed by the Open Source Modelica Consortium; the name is used only to say what the add-on works with.

## Limits

- The circuit must be one Fluid power can read and check. The Modelica file has the same equations as our engine, with these differences: the "start from a steady state" option has no twin in the Modelica file, and a signal is an if-chain in time.
- FMU: FMI 2.0 only, model exchange, co-simulation or both. Needs a C compiler and cmake with OpenModelica. The binary is for the computer it was built on. FMU import is not built.
- Run a Modelica file: a model with libraries needs those files chosen with it; the Modelica Standard Library is used only if your OpenModelica has it. A model is code and can call other programs.
- A run has a time limit of 30 minutes and a size limit on what comes back.
- In a browser nothing is run; files are saved and read only.

## What was tested

The writer and the reader were checked against OpenModelica 1.27.2 on one Linux computer. The run script was driven by a stand-in for Studio's bridge, with the real script and a real OpenModelica. Studio itself, Windows and macOS were not tested for this build.
