---
title: Mouse, trackpad and touch
summary: How to zoom, pan, right-click and pick in CadCraft with a wheel mouse, a Mac or PC trackpad, or a touch screen, and what differs between browsers.
section: reference
order: 50
keywords: one-finger drag, trackpad, touchpad, magic mouse, touch, tablet, ipad, pan, zoom, pinch, right click, two-finger, middle button, browser, chrome, firefox, safari, edge
---

CadCraft is designed for a mouse with a wheel. Everything also works with a trackpad, with a few habits to learn. Touch screens work for picking, with limits.

## Wheel mouse

- **Zoom:** roll the wheel. The drawing zooms about the crosshair, so point at what you want to see.
- **Pan:** hold the wheel down and drag, or drag with the right button (starting anywhere but on a selected object).
- **Move, copy or make a block of what is selected:** drag it with the right button; see below.
- **Zoom to everything:** double-click the wheel, or click {{ui:Extents}}.
- **Back to the view before:** click {{ui:Previous}} in the View group, or type `Z`, {{key:Enter}}, `P`, {{key:Enter}}. A run of wheel steps counts as one view, so one {{ui:Previous}} undoes it. Save views you come back to with {{cmd:NAMEDVIEW}} (`NV`).
- **Enter:** right-click. **Settings**, then **Right-click on the drawing**, can make it open a shortcut menu instead: always (**Menu**), or only when the button is held a quarter of a second (**Quick: Enter; held: menu**). The menu holds the running command's options, the edits of what is selected (a block's or a text's own too), or Undo, Zoom and Paste when nothing is. An add-on that is on can add entries of its own at the end of that menu, shown when they fit what is selected and no command is running; switching the add-on off takes them away (in the lab). The optional [marking menu](topic:marking-menu) does not change this: it opens with {{key:Alt+M}} or the command {{cmd:MARKMENU}}.

### Entries of your own

You can put your own entries in the shortcut menu (in the lab). Open {{ui:Settings}}, and under {{ui:Right-click on the drawing}} find {{ui:Your own entries}}, then click {{ui:Add}}. Each entry has:

- **{{ui:Name}}:** the words in the menu.
- **{{ui:What it types}}:** a command line, such as `ZOOM E` or `LAYER S WALLS`. Command names are suggested while you type the first word. Each word after the command answers its next question, as when you type it at the command line. If the command then offers a list of further options (as {{cmd:CHPROP}} does), Enter ends it, so `CHPROP LA WALLS` moves what is selected to the layer WALLS in one undo step.
- **{{ui:Icon}}:** one of a short list, or {{ui:None}}.
- **{{ui:Group (optional)}}:** a heading to list it under.
- **{{ui:Shows}}:** {{ui:Always}}, {{ui:With objects selected}} or {{ui:With nothing selected}}.

In the menu your entries come after the built-in ones and before those of add-ons: first the entries without a group, then each group under its heading, in the order of your list. {{ui:Up}} and {{ui:Down}} change the order; {{ui:Edit}} and {{ui:Remove}} change the list. The list is kept in this browser.

Your entries show only when a right click opens the menu ({{ui:Menu}}, or a held click with {{ui:Quick: Enter; held: menu}}); while the right click is {{key:Enter}}, as it comes, also in the {{ui:Drafting classic}} style, there is no menu to hold them. None show while a command is asking for something. An entry whose first word is not a command here is left out of the menu and marked {{ui:(not a command here)}} in the list. The menu holds up to 40 entries of your own; a name or group can have 40 characters, and what it types 200.

### Drag selected objects with the right button

1. Select the objects.
2. Press the right button on one of them and drag. The selection follows the pointer. Where you pressed is the base point, and it takes an object snap if one is there. At the release point, object snaps, {{ui:Ortho}} and polar tracking work as they do in {{cmd:MOVE}}.
3. Release. A menu opens at the pointer: {{ui:Move here}}, {{ui:Copy here}}, {{ui:Paste as block}} or {{ui:Cancel}}. The arrow keys and {{key:Enter}} work; {{key:Esc}} or a click elsewhere cancels.

{{ui:Move here}} and {{ui:Copy here}} do what {{cmd:MOVE}} and {{cmd:COPY}} do. {{ui:Paste as block}} makes one block of the selection and places a reference where you released; the originals stay, and the clipboard is not touched. Each choice is one undo step.

A drag that starts on empty space, or on an object that is not selected, pans as before, and a right-click without a drag is unchanged. The menu does not appear while a command is running, on the 3D tab, inside a sheet viewport, or with a pen or a finger. To have the drag pan instead, open {{ui:Settings}}, and under {{ui:CadCraft}} set {{ui:Right-button drag on selected objects}} to {{ui:Pan}}.

### The wheel pans instead of zooming

Some mice scroll smoothly: the wheel sends many small steps, as two fingers on a trackpad do. This is common on a Mac, with a mouse whose own software has a smooth scrolling setting, and with a mouse that has a touch surface in place of a wheel. CadCraft cannot tell such a wheel from a trackpad, so the wheel moves the drawing up and down and does not zoom.

To make it zoom:

1. Open {{ui:Settings}} ({{key:Mod+,}}).
2. Under {{ui:Global}}, open {{ui:Input devices}}.
3. On the {{ui:Trackpad}} card, set {{ui:Two-finger scroll}} to {{ui:Zoom}}.
4. If the wheel now zooms the wrong way, tick {{ui:Reverse the direction}} on the same card.

The setting applies to every app. A trackpad's two-finger scroll then zooms too; a pinch still zooms as before. You can also turn smooth scrolling off in the mouse's own software, and the wheel zooms in steps again.

Holding the wheel down and dragging pans with either setting. If it does not, check in the mouse's own software that the wheel button is set to a middle click.

## Trackpad

:::mac
- **Pan:** move two fingers on the trackpad, in any direction: the drawing follows your fingers. You can also drag with a two-finger click held down (a right-button drag).
- **Zoom:** pinch with two fingers. Zooming follows the crosshair.
- **Right-click (Enter):** click with two fingers. Turn on "Secondary click" in **System Settings**, then **Trackpad**, if it does nothing. Control-click may count as an ordinary click in CadCraft rather than a right-click, so use the two-finger click.
- **Zoom to an area:** click {{ui:Window}} in the View group and click two corners.
:::

:::windows linux
- **Pan:** move two fingers on the touchpad, in any direction: the drawing follows your fingers. You can also drag with the right button held down.
- **Zoom:** pinch with two fingers. Zooming follows the crosshair.
- **Right-click (Enter):** click with two fingers, or click the lower-right corner of the touchpad, depending on your touchpad settings.
- **Zoom to an area:** click {{ui:Window}} in the View group and click two corners.
:::

Holding {{key:Space}} and dragging does **not** pan in CadCraft: {{key:Space}} is Enter.

A mouse wheel still zooms, one step at a time. A touchpad that sends its scrolling in whole steps, as a wheel does, zooms with a two-finger scroll instead of panning: zoom out, point at the area you want and zoom back in. The 3D tab keeps its own trackpad moves (see [Model in 3D](topic:3d-solids#look-around)).

## Touch screens and tablets

CadCraft reads a finger as a mouse click:

- A tap picks a point or an object, or selects.
- Dragging **one finger on empty space pans** the drawing with your finger; lift it and the view stays. {{ui:Zoom Previous}} steps back to the view before the drag. Nothing is selected by the drag. Settings › CadCraft › **One-finger drag** can be set to **Lasso**: the drag then draws a lasso (moving right first a window, left first a crossing; see [Lasso selection](topic:lasso-selection)).
- To window-select by touch with the setting on Pan, start a command that asks for objects (such as {{cmd:ERASE}}) and drag: the window or crossing is drawn as it is with a mouse. Or set One-finger drag to Lasso.
- While a command asks for a **point**, a finger drag does not pan: you are aiming. A drag that starts on a grip moves the grip. A mouse or a pen drag on empty space still draws the lasso.
- In {{cmd:TRIM}} and {{cmd:EXTEND}}, dragging a finger through pieces trims or extends them all.
- Dragging a selected object's grip moves the grip (grips and the pick box are bigger for a finger).
- **Pinch** with two fingers to zoom about the point between them; move two fingers together to **pan**. A second finger cancels whatever the first one began, so a pinch never leaves a mark.
- A **long press** (hold still for about half a second) is a right click: {{key:Enter}}. It ends a command, finishes a selection, or repeats the last command.

Under the command line a **key row** appears: {{ui:Esc}}, Undo, Redo, the characters a tablet keyboard hides (`@` `,` `<` `'` `"` `-`), {{ui:Snap}}, {{ui:Ortho}}, a keyboard button, and a big {{ui:Enter}}. Tap the keyboard button (or the command line) to type a command or a number.

A tap with a finger or a pen on a value box opens our own **number pad** beside the box: digits, the decimal point, minus, `+ * / ( )`, Backspace (hold it to repeat), {{ui:Clear}}, {{ui:Next}} and {{ui:Enter}}. It opens on number boxes in the panels and dialogs, and on the value beside the crosshair: after you pick the first point of a line, tap the value that shows there. There it also has `@ < , ' "`, and {{ui:Next}} locks the length and moves to the angle. While the pad is open the key row hides its {{ui:Enter}}, so that there is only one. The command line keeps the device's keyboard.
- {{ui:Enter}} does what the Enter key does in that box. {{ui:Next}} takes the value and goes to the next value box, as Tab does.
- The first key replaces the value of a box you have just tapped. Tap in the box again to put the caret where you want it.
- {{ui:abc}} closes the pad and lets the device's own keyboard come for that box, for names, variables and formulas. The pad is back after you leave the box.
- The ✕ button, the Esc key or a tap outside the pad and the box closes it. Drag the bar at the top to move it; it stays there until you close the app.
- A mouse click never opens the pad.

{{ui:Number pad on touch}} in Settings chooses {{ui:Auto}}, {{ui:Always}} or {{ui:Never}}. With {{ui:Auto}}, typing on a real keyboard closes the pad and keeps it closed until you close the app.


There is no hover, so snap markers only show where your finger is.

:::touch
You are using a touch screen. For anything more than a quick look, an attached keyboard and a mouse or trackpad make CadCraft much easier to use.
:::

## Browsers

CadCraft works the same in Chrome, Edge, Firefox and Safari, on Mac, Windows and Linux. The differences are small:

| Topic | What to know |
|---|---|
| Opening a DWG | Large drawings take a few seconds to read in every browser; the status line shows "Reading …" meanwhile |
| Downloads | Each browser decides where downloads go and whether to ask first; see [Browsers and computers](common:browsers) |
| Open to print | Opens the PDF in a new tab. If the browser blocks pop-ups, CadCraft downloads the PDF instead |
| F7 | Firefox may offer caret browsing; choose No |
| Leaving with unsaved changes | Every browser shows its own "Leave site?" question, which CadCraft cannot change |

:::safari
In Safari, a PDF opened with {{ui:Open to print}} may show in the tab without printing: use **File**, then **Print**.
:::

:::firefox
Firefox may ask what to do with each download. Choose to save the file, or change this once in Firefox's settings under Downloads.
:::
