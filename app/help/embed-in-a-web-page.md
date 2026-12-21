---
title: CadCraft in a web page: one frame, one script line
summary: Show a drawing inside another web page, or let people edit one there, with a frame tag or one script line, and let the page around it talk to the drawing by messages.
section: tasks
order: 95
keywords: embed, frame, iframe, web page, website, host page, postmessage, messages, script tag, look only, view only, edit in a page, embed-host, download, save to the page
---

CadCraft can sit inside another web page as a **frame**: the page shows a drawing to look at, or the full editor, and can send it a few simple messages. This is available in the lab build first, on pages that people with a lab sign-in open. Nothing is public until the owner of the site publishes it.

## At a glance

- **Look** (`embed=view`): pan (drag), zoom (wheel or pinch), {{ui:Fit}}, a layer list, the layout tabs and {{ui:Measure}}. No tool bars, no command line. A key or command that would change the drawing does nothing and says "This drawing is open to look at". A file dropped on it is refused. Nothing is saved for recovery.
- **Edit** (`embed=edit`): the full editor in the frame. {{key:Mod+S}} (Save) and Save As do not download a file when a page is connected: they hand the drawing's bytes to the page, which receives the **whole drawing**.
- The drawing is read in the visitor's browser. It is not uploaded to CadCraft.

## One frame tag

```
<iframe src="/lab/cadcraft?embed=view&src=https://your.site/plan.dxf" allow="fullscreen; clipboard-write"></iframe>
```

| Part of the address | Meaning |
|---|---|
| `embed` | `view` or `edit`. Any other value, including `1` (the value SuperCad Studio uses), is not this mode. |
| `src` | The drawing's address. The visitor's browser fetches it with no cookies, http or https only, up to 150 MB. Your file server must allow other sites to read it (CORS). |
| `name` | The file name to show when the address has no name with `.dwg` or `.dxf` at its end. |
| `layout` | A layout (sheet) name to open first. |
| `download` | `1` lets a look-only frame hand the drawing out (Get the drawing and Save). |

If the file cannot be fetched (the other site does not allow it, it is missing, it is too big or it is not a drawing), the frame says so in words and sends an `error` message to the page.

## One script line

```
<div id="frame2" style="height:480px"></div>
<script src="https://YOUR-CADCRAFT/assets/apps/cadcraft/dev/embed-host.js" data-cadcraft-embed
        data-mode="edit" data-src="https://your.site/plan.dwg" data-target="#frame2"></script>
```

The script makes the frame (`data-mode`, `data-src`, `data-name`, `data-layout`, `data-target`, `data-app-url` for where the app lives, `data-allow-download`) and gives the page `CadCraftEmbed`. For a frame you wrote yourself, `CadCraftEmbed.attach(iframe)` returns the same object.

| Call | What it does |
|---|---|
| `ready` | A promise: the frame has started. |
| `open(address or bytes, name)` | Opens a drawing. Bytes picked on the page are handed to the frame: nothing is uploaded. |
| `setMode('view' or 'edit')` | Switches the frame between look and edit. |
| `fit()`, `zoom(x1, y1, x2, y2)` | Fit, or zoom to a window in drawing units. |
| `layers()`, `setLayer(name, on)` | The layer list, and switch one layer on or off in the frame (this is a view setting, not an edit). |
| `setLayout(name)` | Opens a layout, or `Model`. |
| `getDrawing('dwg' or 'dxf')` | The drawing's bytes. Refused in a look frame unless it was started with `data-allow-download`. |
| `saved(ok)` | Answers a `save` message; after `saved(true)` the frame's unsaved mark clears. |
| `on(type, fn)`, `destroy()` | Listen for a message of the frame, or remove the frame. |

## The messages

Every message is `{ cadcraft: 'embed', v: 1, id, type, ... }`. An answer carries the `id` of the question. A message type the frame does not know answers `error` with `code: 'unknown'`; a different `v` answers `error` with the versions spoken.

| Page to frame | Frame to page |
|---|---|
| `hello`, `open { url or bytes, name }`, `mode { mode }`, `fit`, `zoom { window }`, `layers`, `layer { name, on }`, `layout { name }`, `get { format }`, `saved { ok }` | `ready { v, mode, app, version }`, `opened { name, layouts, layers, extents, units }`, `changed { dirty }`, `save { name, format, bytes }`, `selection { count }`, `error { code, message }` |

## What the site owner must set

- Without a setting, only a page on the same site can hold the frame (the page header says `X-Frame-Options: SAMEORIGIN`), and the frame answers only that page.
- To let another site frame it, the owner lists that site's exact origin (for example `https://your.site`) in the server setting `EMBED_ORIGINS`, separated by commas. `*` is not accepted. The frame then answers messages from those origins only. A message from any other page, window or from a sandboxed frame is ignored without an answer, and the frame never sends a message to "any" origin.
- The page around the frame receives the whole drawing when someone presses Save in an edit frame, or when it asks with `get`. Only embed an edit frame in a page you trust with those drawings.
- Browsers send the sign-in cookie into a frame only for the same site, so on another site a person must be signed in to CadCraft in that browser to use a page that needs it.

## What is not built

- The two modes work in the lab build only. Whether the public app page takes them is the owner's decision at a release.
- Nothing is tried from another site yet: the lab tests use a page on the same site and a sandboxed frame that must be ignored.
- No selection or entity messages besides the count of selected objects, and no way to draw from the page.
