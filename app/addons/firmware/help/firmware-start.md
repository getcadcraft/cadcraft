---
title: Firmware: getting started
summary: Check C source against a subset of the MISRA C:2012 rules, read complexity figures and a call graph, see a memory map from a linker map file, read build problems, and start a FreeRTOS or Zephyr project. Building and flashing use the programs on your computer through CadCraft Studio. An aid, not a compliance claim.
section: start
order: 1
keywords: firmware, embedded, C, MISRA, coding rules, static check, cyclomatic complexity, nesting, call graph, recursion, memory map, linker map, flash, RAM, build log, compiler, GCC, clang, make, CMake, flash a board, FreeRTOS, Zephyr, real-time, project start, version control, git, pipeline, add-on
---

## What you'll do

1. Switch the add-on on in {{ui:Settings}} › {{ui:Add-ons}}, then open the **Firmware** tab.
2. Under **Source files**, press **Open files** and pick the `.c` and `.h` files of your project, or press **Load the sample**. The files are read in the page and are not sent anywhere.
3. Read **Checks**: each finding gives the file and line, the rule number, and what was found.
4. Read **Figures and call graph**: complexity, nesting and length for every function, and which function calls which.
5. Under **Memory map**, press **Open a map file** and pick the map file your linker wrote.

## What the checks are, and are not

The checks read your C with our own reader and look for the plain cases of 36 rules of MISRA C:2012. Each rule is cited by its number. The words beside it describe what this checker looks for: they are not the rule's own text, which we do not reproduce.

- We do not hold the MISRA C:2012 document. Rule numbers, topics and categories are matched from public summaries and are **not checked against the standard itself**.
- Each check is narrow. No finding does not mean the code keeps the rule.
- Whole families are not looked at: the type rules (10.x), pointer conversions (11.x), names (5.x), initialization (9.x) and more. The list is under **The rules in this subset**.
- **What the preprocessor did not handle** lists every macro, header or directive that was passed over, so you know where the reading is thin. The compiler's own headers are normally not among your files: the usual type names are assumed.

## Figures

Complexity is the cyclomatic number: one, plus one for each `if`, loop, `case`, conditional operator, `&&` and `||`. Nesting is the deepest stack of `if`, loops and `switch`. Lines run from the start of the function to its closing brace. Set your own limits under **Figures and call graph**; functions over them are shown in color and listed in Problems.

The call graph follows calls by name. A call through a pointer is counted and not followed. Recursion is shown in red.

## Memory map

The map file of the GNU linker is read: the memory regions of your linker script with what is used and free, the sections, and the biggest object files. Initialized data counts in RAM and, for its start values, in flash. Other linkers' map files are refused with the reason.

## Build and flash

Building and flashing start programs on your computer, so they need CadCraft Studio. Name the **Project folder on this computer**, choose make or CMake, and press **Build**. Studio asks you once before the first run. The build log is read into problems with file and line, and the map file the build wrote opens in **Memory map**. To flash, choose your flashing program under **Flash with**.

In a browser, nothing is started. You can still paste a build log under **Read a build log**, press **Save the run package** to run the same steps by hand with Node, and open the result it writes with **Open a result**.

## Project start

**Project start** makes a first set of files for FreeRTOS or Zephyr from our own templates: sources, a Makefile and CMake files, a linker script from your flash and RAM figures, a start-up file, and a build pipeline file. No kernel code is included; the README says where you get the kernel. We have not built these starts against the real kernels: treat them as a first draft.

## Run-time error proof

Open **Run-time error proof** with C files loaded. Type the values your inputs can have, one per line like `read_sensor.raw = 0..4095`, and press **Prove no run-time errors**. Each division, array index, shift and signed calculation is marked proved safe for every value, could fail, or fails for every value. Things it cannot follow (pointers, floating point, goto, inline assembly) are listed under **Passed over**. No alarm does not mean the whole program is safe.

## C++ and Rust checks

Open C++ or Rust files (`.cpp`, `.hpp`, `.rs`) and press **Check C++ and Rust files**. The rules are the add-on's own, listed under the results.

## Debugger

**Assemble and connect** talks to a simulated target with the standard remote debugging protocol: step, continue, set a breakpoint, read memory. In Studio, **Run the debugger** starts your own debugger on your image and reads its stack, registers and memory.

## Certification material

Fill in the project name, the standard you work to and your requirements (`ID: text` per line), write the ID in a comment above or inside the function that meets it, and press **Make the pages**. You get eleven pages, some filled from your project. They are templates, not a certificate.

## Embedded Linux

Pick Yocto or Buildroot, a target machine and press **Make the files**. Save the project as a zip, or build it through Studio. The build itself was not run by us.

## Version control and pipeline

In Studio, **Read the state of the project folder** asks git for the branch, the last commit and what has changed. In a browser, run the command shown and paste what it prints. **Save the pipeline file** saves a build file for your code host.

## Your own rule wording

Under **Checks**, the block **Your own data** keeps a text file of rule wording from your own copy of the standard: one rule per line, the rule number (11.4, Rule 11.4 or Dir 4.1), a space or tab, then the text; a line starting with # is a comment. Say which document it comes from, press **Keep**, then **Use**: each finding shows your text beside our rule number. **Stop using it** brings back findings as they were. The panel says whether the set is kept in your Library (only you can see it) or on this device only; **Save as a file** gives you the same text back. We do not hold the standard and ship none of its words.
