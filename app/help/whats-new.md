---
title: What's new in 0.12.1
summary: A patch release to 0.12: a guided tour, menus that stay on screen, a full-screen crosshair, tear-off toolbars, the finished PRO-cad1 layout with a compact ribbon, a faster first paint and new Settings.
section: start
order: 5
keywords: whats new, what's new, 0.12.1, patch, release notes, changelog, changes, version, new features, guided tour, tour, start card, menus, crosshair, tear-off toolbars, pro-cad1, ribbon, compact ribbon, settings, tooltips, units, add-ons, problems panel, pen, stylus
---

This is what changed in CadCraft 0.12.1, a patch release to 0.12. It switches on a set of interface features that were finished but until now ran only in our test builds. Everything in 0.12 is still there: see What's new in 0.12 (earlier).

## Fixed

- **The start card.** There was no pointer over the start card: the card let the mouse through to the drawing under it. It now takes the mouse, as in the other seven apps; close the card to draw there.

## Getting around

- **A guided tour.** "I'm new…" walks you through the app on your first session, from the start card.
- **Menus that stay on screen.** Menus and pop-up panels move back inside the window instead of running off an edge. When the toolbars leave the drawing too little room on a short or zoomed window, the app offers to tighten the layout (one row of tools, a folded ribbon, then icons only). Nothing changes without your Yes.
- **Tear-off toolbars.** In the classic layout, a toolbar's "…" pulls it into its own window.
- **A full-screen crosshair**, with its own switch in Settings.
- **Type anywhere.** In layouts with a docked command line (Duncan, Rhino), start typing with the pointer over the drawing and the letters land in the command line, with the matching commands listed above it.
- **Tooltips in two stages:** the tool's name and shortcut first, one line of description a moment later.
- **Units on import.** A file with no units set asks for its units once, and the answer is kept for that file.

## The finished PRO-cad1 layout

- Smaller typed fields, fonts and close, pin and menu marks in panels; one zoom, one inset and one text size for panels and menus.
- A panel's caret folds only its own section, and what you left open stays open next time.
- The ribbon gets ‹ › scroll buttons when its tools run past the edge, a group's close mark that shows when you point at the group, and shorter labels. With Settings › Toolbar buttons › Icons only, the whole ribbon gets compact.
- Menus, pop-ups and dialogs have drop shadows.
- Pick a layout for this app only or for every app. Toolbar rows (Wrap, 1 row, Automatic) work inside a layout's tool rows.
- The window paints faster at start: the layout's frame is drawn from the first bytes of the page and the app bar stays up while the layout loads.

## Settings

- The sections sit in a new order: Interface first, then Language and units, Input, Other; Input devices is under Input.
- Hardware specs shows the exact report the app would send before you share it.
- The view cube sits at the top or the bottom, the same in every app.
- One list of every "Don't show this again" and "Don't ask again", each with Show again.

## Add-ons and more

- The add-ons on your account load in every app when you are signed in, and an add-on can no longer start twice after a reload.
- An add-on that opens its own screen clears the start card.
- A new version of the Problems panel, one shared pen and stylus handler, About › Report a problem that can add the steps you took, the icon set on every button, and larger icons in the browser tab.

## In the 0.14 lab build

- CadCraft: a sheet viewport can show your 3D solids from the front, a side or an isometric corner, hidden-line or shaded, and plots to scale, with flat objects at their height, layers frozen per viewport, and a button that takes the 3D tab's view.
- Harness in 3-D: lead a bundle through points you place and hold it with clips on the parts; clips are counted in the parts list.
- CadCraft: polar and path arrays can have rows, and a path array follows its curve when you edit the curve.
- Live: Show who changed what outlines every object changed in the session in the color of the person who changed it last.
- Laser: one switch turns the output of every layer on or off, and Only this layer sends one layer for a test.
- Autosave interval: set how soon and how often unsaved work is kept for recovery.
- Text styles and dimension styles have an Annotative tick: text and dimensions made in such a style keep their size on paper at every scale.
- CadCraft: GEOGRAPHICLOCATION opens the drawing's location, and a coordinate system can be pasted as text or opened from a .prj file.
- CadCraft: constrained geometry follows in the preview while you drag.
- CadCraft: drag a drawing tab along the strip to put the open drawings in the order you want (or Ctrl+Shift+Left and Right).
- Every app: Esc stops slow work, the same as the Stop button on the working card.
- Electrical add-on: terminal blocks with several levels, and terminal numbers that count up as you place them.
- Electrical add-on: cable cores named by number, conductor or color, marked where the wires cross the cable, and listed in the cable list.
- Router carving: turn the carved block in a 3D view, and put several cuts, each with its own shapes, bit and depth, in one job.
