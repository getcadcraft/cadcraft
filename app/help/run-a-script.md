---
title: Run a command script (SCRIPT)
summary: Run a .scr file, a list of commands and answers as you would type them, on the drawing in one step, and take it all back with one Undo.
section: tasks
order: 48
keywords: script, scr, run script, command script, batch, automate, repeat, macro, typed commands, drop, txt
---

## What you will learn

How to run a command script: a plain text file (`.scr`) that holds commands and their answers exactly as you would type them at the command line.

## Run a script

1. Click {{ui:View}} › {{ui:More}} › {{ui:Run script…}}, or type `SCRIPT` and press Enter.
2. Choose the `.scr` file (a `.txt` file with the same lines works too).
3. CadCraft types the script at the command line for you. The command line says how many lines it runs, and when it ends, what was added, changed and removed.

You can also drop a `.scr` file on the drawing: it runs the same way.

The whole script is **one undo step**: {{key:Mod+Z}} takes everything it did back.

## How a script is read

A script is read the way you type:

- Each line, and each space in a line, ends an answer, like pressing Enter. To give a text with spaces in it, put it on a line of its own where the command asks for a text.
- An empty line is Enter on its own: it ends a command that is waiting for more, or repeats the last one, as at the command line.
- Coordinates are typed as you type them: `0,0`, `@100,0`, `@50<45`.

For example, this script draws a 100 by 50 rectangle and a circle in it:

```
RECTANG 0,0 100,50
CIRCLE 50,25 20
```

## Good to know

- A command that is still waiting for an answer when the script ends is stopped, as with Esc.
- A script cannot answer a window. A command that opens one (rather than asking on the command line) has it closed, and the script stops with a message naming the command; so does `(command …)` in a LISP routine. Use the typed form, such as `-LAYER`, where there is one.
- `SCRIPT` has no short name: `SCR` is {{cmd:SCANCROP}} in CadCraft.
- To load LISP routines (`.lsp`), use [Load applications (APPLOAD)](topic:load-applications) instead.
