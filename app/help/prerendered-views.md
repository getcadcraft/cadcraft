---
title: Prerendered views: a drawing as pictures for a light viewer
summary: Read a drawing once on a server or at the command line and keep its views as pictures, so a page or a phone can show them without the editor.
section: tasks
order: 96
keywords: prerender, prerendered, view folder, light viewer, png, svg, server, cadcraft prerender, plot to png, fast open, phone, low memory, view.json
---

A **view folder** holds a drawing's views as pictures: for the model and for each layout, a small PNG and a vector SVG, plus the points a distance measure snaps to. A page shows them with a **light viewer** that has no drawing engine in it, so it starts quickly and uses little memory, even on a phone. This is available in the lab build first.

## At a glance

- `cadcraft prerender plan.dwg views` reads the drawing once and writes `views/<id>/`. Run it again and it answers at once, "kept", and writes nothing.
- The folder name is a fingerprint of the drawing's bytes and the options: change one byte of the drawing and you get a new folder.
- The light viewer shows the small PNG first, then swaps to the vector view; it has pan, wheel and pinch zoom, {{ui:Fit}}, a layer list, one tab for the model and each layout, and {{ui:Measure}}.
- It is a way to look and measure. To change the drawing, open it in CadCraft.

## At the command line

```
cadcraft prerender plan.dwg views
cadcraft prerender *.dwg views --size 1200 --json
cadcraft plot plan.dwg plan.png --dpi 150
```

| What | Meaning |
|---|---|
| `--size` | The long side of each PNG in pixels, 200 to 4000 (default 1600). |
| `--color` | Draw in the layers' colors instead of black on white. |
| `--json` | Print the folder, whether it was kept, and each view's files as JSON. |

Exit code 0 means every drawing was done, 1 means some failed (the others are still done), 2 means the command was used wrongly.

`cadcraft plot` also writes a **PNG** now: `plan.png` is the model fitted on the default paper, black on white, with lines, arcs, hatches and lettering; `--layout`, `--paper`, `--scale`, `--color` and `--pen` work as they do for a PDF. `--dpi` (50 to 600, default 150) sets the size. A picture over the size limit is refused, and the message names the dpi that fits. `--to png` writes a folder of drawings, and the assistant tool `drawing_plot` takes a `.png` name too.

## What is in a view folder

| File | Contents |
|---|---|
| `view.json` | The drawing's name, size and fingerprint, its units, and for each view: its name (Model or the layout), the sheet size in millimeters, the scale, the layers (name, color, on or off) and the files. |
| `<n>.png` | The small picture of view number n. |
| `<n>.svg` | The vector view, with one group per layer, so a layer can be switched. |
| `<n>.snap.json` | The line ends, arc ends and centers and corners a measure snaps to. |

## From a server of your own

`cadcraft serve` can make a view for a program that calls it: `POST /prerender` with `{ "input": "plan.dwg" }` (a file inside one of the server's folders) or the id of an uploaded file. It needs the **export** permission (`--allow export`). The answer names the view and its files; `GET /views/<id>/<file>` sends each. A second call for the same drawing says `"cached": true`. The files are sent as unchanging, because the fingerprint is in the address, so a browser keeps them; an SVG is sent with a policy that allows no script. The views live in the server's own space (counted against `--max-store`) and are removed when the server stops.

To show one on your own page, give the light viewer the address of the folder (`view-page.js` and `view-page.css` in the app's folder; the viewer cleans the SVG again before it puts it in the page and never runs anything in it).

## In the lab

Staff and lab testers can try it at `/lab/prerender`: pick a sample drawing; the first time the server renders it (a few seconds, and the page says how long); after that the page says "Kept from" and the files come from the browser's cache. {{ui:Open in CadCraft}} opens the same drawing in the editor.

## What is left out

- Placed pictures are not in the PNG or the view; the number left out is in `view.json`.
- Lettering is drawn in one font (Liberation Sans). A letter that font does not have is left blank and counted in `view.json` as `missingGlyphs`.
- Measuring snaps to the first 200,000 points of a very large drawing and says so.
- 3D solids are not drawn; the views are the plotted sheets.

See also [Use CadCraft with AI assistants](topic:use-with-ai-assistants) and [CadCraft in a web page](topic:embed-in-a-web-page).
