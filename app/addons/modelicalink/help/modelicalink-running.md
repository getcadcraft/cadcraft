---
title: OpenModelica link: saving, running and exporting
summary: Save as Modelica, Run on OpenModelica, Export FMU and Run a Modelica file: what each button does, what Studio asks, where the program is looked for.
section: tasks
order: 3
keywords: save as Modelica, run, export FMU, FMI 2.0, model exchange, co-simulation, omc, Studio, run a Modelica file, cmake
---

## Save as Modelica (everywhere)

Press **Save as Modelica**. The circuit is read from the drawing, checked, and written as one `.mo` file named after the package name you set (letters, digits and underscores). The file needs no library: it is self-contained. Open it in OpenModelica, run the model `<name>.Circuit` and save the result as CSV or MAT; then bring it back with **Open a result file**.

## Run on OpenModelica (Studio)

1. **Check OpenModelica** runs a tiny model once and tells you which OpenModelica would be used and its version, or says that none was found and where to get it (openmodelica.org/download).
2. **Run on OpenModelica** writes the circuit, hands it to your OpenModelica and shows the result next to ours, labeled with the version that ran. **Stop** ends the run. The log is one click away.
3. The first time, Studio asks whether this add-on may start a program on your computer with a script that comes with it. Say yes only if you trust the add-on.
4. **Watch it on the drawing** moves the drawing with the OpenModelica result, using the cursor of the Results palette.

Where the program is looked for, in this order: a copy Studio manages, the one named in **Where OpenModelica is** (the full path of `omc` or of its folder), the search path, OPENMODELICAHOME, then the usual folders. **Choose the program** asks Studio for a file; you can also type the path.

## Export FMU (Studio)

Pick **Model exchange**, **Co-simulation** or **Both** and press **Export FMU**. The file is FMI 2.0. OpenModelica needs a C compiler and cmake to build it. The FMU holds a program built for the computer it was built on: it will not run on another kind of computer. Importing an FMU is not offered.

## Run a Modelica file (Studio)

Choose one or more `.mo` files, say which is the main file and type the model name (for example `Package.Model`) and a stop time. The results appear in a plain view: filter the variables, tick the ones to plot. No diagram is needed.

**A Modelica model is code and can call other programs on your computer. Run only files you trust.** OpenModelica starts a C compiler to build the model; the add-on is not a sandbox.
