---
title: Marking menu
summary: An optional ring of up to eight commands that opens round the pointer when you press Alt+M or type MARKMENU: move toward one and let go. Switch it on in Settings and edit each ring.
section: tasks
order: 97
keywords: marking menu, markmenu, ring menu, pie menu, radial menu, flick, gesture, shortcut, commands at the pointer, alt m, settings
---

The **marking menu** is a ring of up to eight commands that opens round the pointer. You move toward one command and let go: with practice it becomes a flick you make without looking. It is **off by default**, so nobody's habits change unasked.

## Switch it on

Open Settings ({{key:Mod+,}}), the CadCraft tab, **Marking menu**, and choose **On**. The choice is kept in this browser with your other settings, not in the drawing. Switching it on changes nothing about the mouse: see "The right button" below.

## Open it

- Press {{key:Alt+M}} with the pointer over the drawing. The ring opens round the pointer (round the middle of the drawing if the pointer has not moved over it yet) and stays inside the window.
- Or type {{cmd:MARKMENU}} at the command line. With the setting off it says so and tells you where to switch it on.

The ring works on the Model and sheet tabs, not on the 3D tab.

## Use it

1. Move toward a command: it lights. Let go or click to run it. A click in the middle, a click well outside the ring, or {{key:Esc}} closes it, and the focus goes back to the command line.
2. With the keyboard, go round the ring with the arrow keys, run with {{key:Enter}}, close with {{key:Esc}}. The ring is a menu with menu items, so a screen reader names it and its commands.
3. A ring command runs exactly as if you had typed it at the command line: it appears in the command history and in the commands you can recall with the arrow keys, and an editing command such as {{cmd:MOVE}} is one step of {{cmd:UNDO}}. It works on the objects already selected.
4. While a command is waiting for an answer, the ring shows grayed out and does not start another one. Press {{key:Esc}} first.

## The two rings

| You have | The ring holds, from the top clockwise |
|---|---|
| Nothing selected | LINE, PLINE, CIRCLE, ARC, DIMLINEAR, HATCH, MTEXT, ZOOM E (zoom to the extents) |
| Objects selected | MOVE, COPY, ROTATE, MIRROR, SCALE, OFFSET, TRIM, ERASE |

## The right button

The marking menu does not use the right button. In CadCraft a right click is {{key:Enter}} (it ends a command, finishes a selection, or repeats the last command), a right drag pans where the input style allows it (from a selected object it offers [Move here, Copy here or Paste as block](topic:mouse-trackpad-touch#drag-selected-objects-with-the-right-button)), and a right click on a rectangle may offer Make viewport. All of that stays as it is, with the menu on or off. The [object menu](topic:object-menu) is the menu that changes with the kind of object under the pointer; it does not use the right button either.

## Edit a ring

In Settings, **Marking menu**, pick a ring under **Edit the ring for**, then choose a command for each of the eight directions from the list of commands. Choose the empty entry to leave a direction without a command, or the default entry to take the original back. **Reset to defaults** puts both rings back. {{key:Alt+M}} is kept for the ring: a My tools button or a shortcut cannot take it.

## Not covered

Touch and pen do not open the ring (a long press is still a right click, {{key:Enter}}), and a trackpad needs no special step: the key is the way in. The other apps have their own ring or none yet. A list-style context menu is still not built.

Related: [Mouse, trackpad and touch](topic:mouse-trackpad-touch), [Command reference](topic:commands).
