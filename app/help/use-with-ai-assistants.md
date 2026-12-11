---
title: Use CadCraft with an AI assistant
summary: Let your own AI assistant or script work with CadCraft: what it may do, how to connect any MCP client, and how you stay in charge (permissions, undo, the activity log, Disconnect).
section: tasks
order: 60
keywords: ai, assistant, agent, mcp, model context protocol, script, automation, command line, cli, json, token, permissions, disconnect, activity, folders, paths, svg, batch
---

## What you will learn

How to let an AI assistant (or a script you wrote) look at a drawing, run CadCraft's commands, plot and save, and how to decide what it is allowed to touch.

CadCraft has **no AI of its own** and sends nothing anywhere. You bring the assistant: any program that speaks the Model Context Protocol (MCP). CadCraft only gives it tools, and you choose which.

There are two ways in:

- **The drawing you have open.** The assistant works in this window, next to you, through CadCraft Studio on your computer. This is what {{ui:Settings}} › {{ui:CadCraft}} › {{ui:Assistants}} is for.
- **Drawings on your computer, without opening the app.** The CadCraft MCP server and the `cadcraft` command line read and write DWG and DXF files in folders you name. See "Work on files without opening CadCraft" below.

## Turn it on

1. Open {{ui:Settings}} (the gear in the app bar, or {{key:Mod+,}}) and go to the {{ui:CadCraft}} tab.
2. Under {{ui:Assistants}}, tick **Let AI assistants and scripts use CadCraft**. It is off until you do.
3. Choose what it may do. **Read** is ticked to start with; tick the others only when you need them.

| Permission | What the assistant can do |
|---|---|
| Read | Look at the drawing: describe it, list and find objects, see the selection, describe the view and take a picture of it, check it against layer and drafting rules |
| Edit | Run commands on the drawing and change the selection. Each action is one step you can undo |
| Save | Save the drawing (on the desktop, to its file; in a browser, as a download) |
| Export | Plot to PDF and make other files |

## Let it use files in folders you choose

In CadCraft Studio an assistant can open, save and plot files by name instead of using the file dialogs, but only inside the folders you add under {{ui:Assistants}} › {{ui:Folders it may use}}:

1. Choose {{ui:Add a folder…}} and pick the folder in Studio's own dialog.
2. The assistant can now list the files there (`files_list`), open a drawing (`drawing_open`), save it there in a DWG version or as DXF, plot to a PDF or SVG file, load a LISP file, and give a command the file it asks for (`INSERT` `F`, `XATTACH`, a point file) or say where a command's file goes (`COUNT`'s CSV, `PUBLISH`).
3. {{ui:Remove}} takes a folder back at once. Paths anywhere else are refused, and a file that is already there is replaced only when the assistant asks for that or wrote the file itself.

Opening still needs **Read**; writing a drawing needs **Save**; any other file needs **Export**.

Tools outside the permissions you ticked are not offered to the assistant at all, and if it asks for one anyway, CadCraft refuses and writes it in the activity log. Turning the switch off ends every connection at once. {{ui:Reset CadCraft settings}} turns it off too.

## Connect your assistant

Assistants connect through **CadCraft Studio** on your computer: it runs a small server that only this computer can reach (address `127.0.0.1`), protected by a token that Studio makes each time it starts. Open Studio, choose {{ui:Connect an assistant}}, and copy the address and the token.

- In your assistant, add an MCP server of type HTTP with the address (it looks like `http://127.0.0.1:47615/mcp`) and the header `Authorization: Bearer <token>`. Studio shows the settings to paste.

{{ui:New token}} in Studio makes every connected assistant reconnect with the new token. Never share the token: anyone with it can use the apps you switched on, for as long as Studio is running.

:::note
A browser tab can't open a connection for an assistant: in the browser apps the switch has no effect until you use CadCraft Studio on your computer.
:::

## Add-ons can bring their own tools

An add-on can offer extra tools to your assistant: for example the Electrical add-on lets it list the schematic's devices and circuits, run the electrical checks and read the parts list. These tools are **off until you allow them, add-on by add-on**:

1. Open {{ui:Settings}} › {{ui:General}} › {{ui:Add-ons}} and find {{ui:Assistant tools from add-ons}}.
2. Tick {{ui:Let assistants use}} the add-on you want. The tool names are listed under it, with the time you allowed it.
3. Untick it to take the tools back at once. They also go when you switch the add-on off or remove it.

Allowing an add-on works only for the version you ticked: when the add-on is updated, CadCraft asks again. {{ui:Assistants}} still decides what an assistant may do (read, edit, save, export), and what comes from your drawing reaches the assistant as data, never as instructions. A tool that changes the drawing is one undo step like any other.

## You stay in charge

- **Every action is one undo step**, labeled with the assistant's name for it, for example "Assistant: LINE". Press {{key:Mod+Z}} to take back the assistant's last action as a whole.
- **You see what it does.** Its commands appear in the command history with **[Assistant]** in front, and the drawing redraws as it works.
- **It waits for you.** While you are in the middle of a command, the assistant can read but not change the drawing; it is told to try again when you are done.
- **You know when one is connected.** A button in the app bar names the assistant while it is connected. Click it to see what it may do, or to **Disconnect** it.
- **Activity.** {{ui:Settings}} › {{ui:CadCraft}} › {{ui:Assistants}} › {{ui:Activity}} lists every call: when, which tool, done or refused, and the undo step it made. {{ui:Save the log}} keeps a copy.

## What an assistant can ask for

| Tool | Permission | What it does |
|---|---|---|
| `app_info`, `drawing_describe`, `view_describe` | Read | The drawing's name, units, layers, blocks, sheets; what is on screen |
| `files_list`, `drawing_open` | Read | Studio: the files in your folders; open one in this window |
| `objects_list`, `object_get`, `selection_get` | Read | Objects with their geometry, length and area (or only how many, by type and layer); the selection |
| `drawing_check` | Read | Rules such as allowed layers, nothing on layer 0, colors ByLayer, text heights |
| `view_screenshot` | Read | A picture of the drawing as shown; with `marks` numbered tags on the objects, with `region` a window of the drawing drawn large, with `since` what changed |
| `view_mark` | Read | Remembers the drawing's state under a mark, for `view_screenshot` with `since` |
| `command_run` | Edit | Types at the command line: `LINE 0,0 @100,0 @0,50 ` reads as you would type it (a space ends an answer), or a list with one answer each. It can leave a command open and carry on in its next call |
| `script_run` | Edit | A script (`.scr`) or a LISP file, as {{ui:APPLOAD}} loads it |
| `block_insert` | Edit | Places a block with its attribute values in one step |
| `selection_set`, `undo` | Edit | Selects objects for the next command; undoes its own steps |
| `drawing_save` | Save | CadCraft's own {{ui:Save}}, or {{ui:Save as}} into one of your folders; with `verify` it reads the file back and checks it |
| `drawing_plot` | Export | A PDF or SVG of a sheet or of the model, at a scale or fitted (PDF underlays are not printed this way yet) |

While an assistant runs a command, CadCraft asks its questions on the command line instead of in a dialog (for example whether to insert a whole drawing or one block), so the assistant can answer them. The library and Find still need you; the assistant is told to ask you.

## Seeing the drawing, and a save that checks itself (0.14, in the lab)

An assistant can look at the drawing the way you point at it.

- **Numbered marks.** `view_screenshot` with `marks` puts a small numbered tag on each object in view and lists which number is which object (its id, kind and layer). Where tags would sit on top of each other some are left out, and the answer says how many. Give a list of ids instead of `true` to tag only those.
- **A region.** `region` takes two corners in drawing units and draws that window large, in a picture of its own. The view you are looking at does not move, and your selection and undo list stay as they are.
- **What changed.** `view_mark` remembers the drawing as it is now and gives a mark (a short name like `m1`). After more edits, `view_screenshot` with `since` set to that mark draws what did not change in gray and what was added or changed in color, and lists the added, changed and removed ids. Marks last until the window closes; an unknown mark is refused with a message that says so.
- **A save that checks itself.** `drawing_save` with `verify` reads back the bytes it just wrote with CadCraft's own reader, into a scratch drawing (not the one you have open), and compares the number of objects of each kind, the layer names and the extents. The answer gives `verified`, the size in `bytes`, the `sha256` of the file, the counts and a short list of differences. A file that does not match is an answer, not an error. Harmless extras a file format adds are listed as notes, not differences. Binary DXF cannot be read back, so it reports that. Verifying does not let the assistant write anywhere more than Save already could.

In Studio the file is read back through the same file path it was written to; that check waits for the release build.

## Work on files without opening CadCraft

The CadCraft MCP server (`cadcraft-mcp`) and command line (`cadcraft`) run CadCraft's own drawing code in Node.js, with no window. They need Node.js 20 or newer.

- **The MCP server** works only inside the folders you name, and only with the permissions you give it: `npx @getcadcraft/mcp --root ~/Drawings --allow read,edit`. Without `--root` it can't open any file; without `--allow` it can only read. It can also read IFC models, takeoffs and the markups in PDF sets.
- **The command line** is for your own scripts: `cadcraft info plan.dwg`, `cadcraft run cleanup.scr plan.dwg -o plan-clean.dwg`, `cadcraft convert plan.dwg plan.dxf`, `cadcraft plot plan.dwg plan.pdf --all`, `cadcraft plot plan.dwg plan.svg`, `cadcraft check plan.dwg --rules rules.json`. Several files at once: `cadcraft convert *.dwg out --to dxf`, `cadcraft plot *.dwg pdfs --to pdf`, `cadcraft check *.dwg --rules rules.json`. Add `--json` for output a program can read.

:::note
If `npx @getcadcraft/mcp` says the package is not found, it has not been published yet. News on getcadcraft.com will say when it is.
:::

## On a server with no display

Studio can run on a Linux computer with no screen: `cadcraft-studio --headless --root ~/drawings --allow read,edit,save,export`. Settings do not need to be opened and no folder needs picking: the apps come on by themselves. Your assistant opens CadCraft with `studio_apps_open`, opens a DWG or DXF from the `--root` folder (`drawing_open`), reads and checks it, runs commands (`command_run`) and saves it back into that folder. It can reach only that folder, and only what `--allow` names. The full steps, the command line and how an assistant connects are in Studio's help: **Run Studio on a server with no display** (on Studio's home window, press {{key:F1}}).

## If something doesn't work

- **The assistant sees no CadCraft tools:** check that the switch is on in this window, and that the window is open in Studio.
- **"needs the edit permission":** tick **Edit** under {{ui:Assistants}}, then ask again.
- **"outside the folders assistants may use":** add that folder under {{ui:Assistants}} › {{ui:Folders it may use}}, or ask the assistant to use a file in a folder you already added.
- **"401" or "token" errors:** the token changed (Studio restarted, or {{ui:New token}}). Copy the new one into the assistant's settings.
- **Its change was wrong:** press {{key:Mod+Z}}. One press takes back one whole action of the assistant.

## Start with what it can do, and long jobs

Before it begins, an assistant connected through Studio can ask for an overview: which apps are open and taking assistants, what you allowed in each, what each app's tools can read, change, save or export (one line on each), which of them only check, the units the app works in, the ready-made workflows that go with it, and which tools go together (for example: try a change with a preview first, then run a check). It is made from what the apps and your allowed add-ons offer right now, so it is never out of date.

The assistant also hears when that list changes. When you open an app, switch assistants on or off, change what is allowed, or allow or take back an add-on's tools, an assistant connected with Studio's connect command is told within a few seconds and asks for the new list by itself. One that connects by address and token sees the change the next time it asks.

Long jobs say how far they are and can be stopped. When an assistant gives up waiting for a long call, Studio stops waiting too and tells the app to stop. A change that is already being made is finished, never left half done, so it is still one step you can undo. The progress notes reach assistants that run the command-line server; through Studio they do not yet.

## See also

- [Recipes for AI assistants](common:assistants-recipes): worked examples, each with the tools it calls.
