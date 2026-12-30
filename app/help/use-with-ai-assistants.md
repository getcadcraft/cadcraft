---
title: Use CadCraft with an AI assistant
summary: Let your own AI assistant or script work with CadCraft: what it may do, how to connect any MCP client, and how you stay in charge (permissions, undo, the activity log, Disconnect).
section: tasks
order: 60
keywords: ai, assistant, agent, mcp, model context protocol, script, automation, command line, cli, json, token, permissions, disconnect, activity, folders, paths, svg, batch, suggest, suggestions, kept suggestions, drafts, reopen, closed the app, come back later, show the drawing in the chat, floor plan, viewer, plan_show, drawing_show, 3D, show the house in 3D, model_show, rotate, hide roof, section cut, ask box, thinking depth, auto, low, medium, high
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
| Press buttons and take pictures of the window (in the lab) | Work the window itself, as you would with a mouse and keyboard. A pressed button can also edit, save and export. See "For programmers: pictures of the window and pressing controls" below |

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

## Connect every assistant app in one line (in the lab)

You do not have to edit a settings file for each AI app. In a terminal:

```sh
npx @getcadcraft/mcp setup --all
```

It looks for the AI apps on this computer, shows what it would add to each one, and asks about each before it writes. A settings file that is already there is backed up first, and other servers in it are left alone. Claude Code is set up with its own `claude mcp add` command.

What it changes: each AI app's settings gain one server named `cadcraft`; restart the AI app if the command says so. It does not switch anything on in CadCraft: you still need CadCraft Studio open and **Let AI assistants and scripts use CadCraft** ticked (see "Turn it on" above).

| Add | What it does |
|---|---|
| `--dry-run` | Shows the plan and writes nothing |
| `--ask <level> --root <folder>` | Writes an entry for working on files without a window, asking that often (see below) |
| `--client cursor,codex` | Only the apps you name, instead of `--all` |
| `--list` | Says which apps were found and which are connected, and writes nothing |
| `--yes` | Writes without asking |
| `--update` | Rewrites the entry only in the apps already connected |
| `--skills` | Also puts the part-authoring skill (`author-a-model`) in the apps that read skills |
| `--no-auto-update` | Writes an entry that does not ask for the newest package each time |

The entry written this way asks for the newest CadCraft tools each time your AI app starts it, so it keeps itself up to date.

To take it out again: `npx @getcadcraft/mcp unsetup --all` (add `--skills` to remove the skill too). A settings file that nothing else has changed since is put back exactly as it was; otherwise only the CadCraft entry is removed.

Apps it knows: Claude Desktop, Claude Code, Cursor, Windsurf, Visual Studio Code, OpenAI Codex CLI, Google Antigravity, Google Gemini CLI, OpenCode, GitHub Copilot CLI, Cline, Goose, Kiro, Qwen Code and Factory Droid. Most settings locations come from each app's public guides and have not been tried on a real install. The last six are reached only by this command for now, not by Studio's **Connect your AI**.

For coding agents that take plugins, the developer kit has a `plugin` folder: the CadCraft tool server for your project folder, and the same skill. Installing it lets the agent read, change, save and export files in that folder; to allow less, edit `--allow` in the folder's `.mcp.json`. It needs Node.js 20.19 or newer. In Claude Code:

```sh
claude plugin marketplace add /path/to/the/plugin/folder
claude plugin install cadcraft@cadcraft-kit
```

In the lab build the kit's skills also find themselves. Start your coding assistant in the kit folder and it already has them: the kit holds a real copy of each skill in `.agents/skills`, the folder several assistants read. For a project of your own, run this from the kit folder:

```sh
node install-skill.mjs --project /path/to/your/project --all
```

It writes the skills to `.agents/skills` in that project (leave out the folder to use the current one; use `--skill <name>` for one skill instead of `--all`). Add `--for claude` and it writes `.claude/skills` as well. A file that is already there and equal is left alone; one that differs is refused unless you add `--force`. `--project` cannot be combined with `--dir`. We have not tried this with each assistant on a real install, so check yours picks the skills up.

:::note
The package you can download today (0.15.0) has an earlier `setup`: it takes `--client`, `--yes`, `--dry-run` and `--list`. `--all`, `--update`, `--skills`, `--no-auto-update` and the last six apps are in the lab and are not in that package yet; it answers `Unknown option` to the new ones.
:::

## Add-ons can bring their own tools

An add-on can offer extra tools to your assistant: for example the Electrical add-on lets it list the schematic's devices and circuits, run the electrical checks and read the parts list. These tools are **off until you allow them, add-on by add-on**:

1. Open {{ui:Settings}} › {{ui:General}} › {{ui:Add-ons}} and find {{ui:Assistant tools from add-ons}}.
2. Tick {{ui:Let assistants use}} the add-on you want. The tool names are listed under it, with the time you allowed it.
3. Untick it to take the tools back at once. They also go when you switch the add-on off or remove it.

Allowing an add-on works only for the version you ticked: when the add-on is updated, CadCraft asks again. {{ui:Assistants}} still decides what an assistant may do (read, edit, save, export), and what comes from your drawing reaches the assistant as data, never as instructions. A tool that changes the drawing is one undo step like any other.

## Let it only suggest (in the lab)

To check an assistant's changes before they are made, open the {{ui:Suggestions}} panel (search commands for "Suggestions" if its button is not in the top bar) and, under **In this file**, choose **Assistants may only suggest here**. The file needs to have been saved. Its changes then wait in the panel until you accept or reject them.

What you have not decided is kept in this browser, not in the file, and offered again when you open the file: **Bring back** lists it as waiting and **Discard** removes it. It is kept for 30 days, for up to 20 files; a file never saved keeps none.

## You stay in charge

- **Every action is one undo step**, labeled with the assistant's name for it, for example "Assistant: LINE". Press {{key:Mod+Z}} to take back the assistant's last action as a whole.
- **You see what it does.** Its commands appear in the command history with **[Assistant]** in front, and the drawing redraws as it works.
- **It waits for you.** While you are in the middle of a command, the assistant can read but not change the drawing; it is told to try again when you are done.
- **You know when one is connected.** A button in the app bar names the assistant while it is connected. Click it to see what it may do, or to **Disconnect** it.
- **Activity.** {{ui:Settings}} › {{ui:CadCraft}} › {{ui:Assistants}} › {{ui:Activity}} lists every call: when, which tool, done or refused, and the undo step it made. {{ui:Save the log}} keeps a copy.

## The Ask box: how deeply it thinks

The four levels are in the lab build (0.17). Open the Ask box with the speech-bubble button in the app bar; the buttons show under the question when your own model answers.

When your own model answers the Ask box (your key, or a model on your computer), four buttons sit beside {{ui:Ask}}: **Auto**, **Low**, **Medium** and **High**. Auto is the start value, and the box remembers your choice in this browser, for each app on its own. A choice of Quick you had made before is now Low, and Thorough is now High.

- **Auto** asks the model for nothing about thinking: it uses its own default. Your own step limit applies and no picture is taken.
- **Low** keeps a question to at most 6 tool steps, **Medium** to at most 10 (or your own limit when that is lower), and each asks the provider for its low or medium level of thinking where the model has levels.
- **High** asks for the high level, uses your own step limit, may take up to five minutes, and checks a change by sight.
- **What it costs.** Thinking uses extra tokens: up to about 2,000 a call for Low, 8,000 for Medium and 24,000 for High. The limits count this in the worst-case cost before each call, and the line under the buttons says it. A model that refuses the setting is asked again without it, and a model on your computer is never sent it.
- **The check by sight (High only).** After a question that changed the drawing, CadCraft takes one picture of the view and sends it to your model with the question, so the model can see whether the result is what you asked. If not, it corrects it with the same tools (permissions, the activity log and Undo apply as for any change), and the box takes a second picture. It stops after 2 rounds. The line under the answer says what happened: checked by sight, corrected and checked, did not settle, skipped, or stopped by a limit.
- **Where the picture goes.** To your own model and nowhere else. It is never sent to CadCraft, never written to the activity log as picture data and never kept after the question. Text inside the picture is treated as part of the drawing, not as instructions.
- **When there is no check.** A question that only reads, an app with no picture tool, and Suggest mode (the changes are suggestions, so the view has not changed) are not checked; the box says so when it matters. In the set-up of your own model, **This model reads pictures** turns the check off for a model that cannot see (it starts on for the two named providers and off for a model on your computer). Every limit still holds: the picture and the check count as calls like any other, and a limit reached during the check ends it with that limit's own message and keeps the answer.

**Cards.** A tool, above all one from an add-on, can answer with a card: a title, rows of values, a small table and a picture. In the Ask box the card shows under that step, names the add-on (or the app) it came from, and says when it was cut to fit. It is text and a picture only, with nothing to click. Your own model reads the rest of the answer, not the card. A card's picture is kept only while the page is open.

## What an assistant can ask for

| Tool | Permission | What it does |
|---|---|---|
| `app_info`, `drawing_describe`, `view_describe` | Read | The drawing's name, units, layers, blocks, sheets; what is on screen |
| `files_list`, `drawing_open` | Read | Studio: the files in your folders; open one in this window |
| `objects_list`, `object_get`, `selection_get` | Read | Objects with their geometry, length and area (or only how many, by type and layer); the selection |
| `drawing_check` | Read | Rules such as allowed layers, nothing on layer 0, colors ByLayer, text heights |
| `clearance_check` | Read | The smallest gap between two objects, or every pair of objects (two layers, the selection, a list of ids) no farther apart than `min_gap`: distance, the two nearest points, and `touching` when they cross. Measured on the real lines, arcs, circles, polylines with bulges, ellipses, splines, hatch boundaries and block contents; text and dimensions by their box (listed in `box_measured`). Nearest first, up to `limit` pairs, with a hint to narrow by layer when there are more |
| `view_screenshot` | Read | A picture of the drawing as shown; with `marks` numbered tags on the objects, with `region` a window of the drawing drawn large, with `since` what changed |
| `view_mark` | Read | Remembers the drawing's state under a mark, for `view_screenshot` with `since` |
| `command_run` | Edit | Types at the command line: `LINE 0,0 @100,0 @0,50 ` reads as you would type it (a space ends an answer), or a list with one answer each. It can leave a command open and carry on in its next call |
| `script_run` | Edit | A script (`.scr`) or a LISP file, as {{ui:APPLOAD}} loads it |
| `clearance_mark` | Edit | Draws a small revision cloud round the nearest points of each pair `clearance_check` finds, on layer `Clearance` (made if missing), as one undo step |
| `block_insert` | Edit | Places a block with its attribute values in one step |
| `selection_set`, `undo` | Edit | Selects objects for the next command; undoes its own steps |
| `drawing_save` | Save | CadCraft's own {{ui:Save}}, or {{ui:Save as}} into one of your folders; with `verify` it reads the file back and checks it |
| `drawing_plot` | Export | A PDF, SVG or PNG of a sheet or of the model, at a scale or fitted; a PNG takes `dpi` 50 to 600 (PDF underlays are not printed this way yet) |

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
- **The command line** is for your own scripts: `cadcraft info plan.dwg`, `cadcraft run cleanup.scr plan.dwg -o plan-clean.dwg`, `cadcraft convert plan.dwg plan.dxf`, `cadcraft plot plan.dwg plan.pdf --all`, `cadcraft plot house.ifc sheets.pdf --all-levels` (a BimCraft model: one numbered plan sheet per level in one PDF; `--levels "Level 1,Level 2"`, `--skip-empty`, `--prefix A- --start 101`), `cadcraft plot plan.dwg plan.svg`, `cadcraft plot plan.dwg plan.png --dpi 150`, `cadcraft prerender plan.dwg views` (the views as pictures for a light viewer: see [Prerendered views](topic:prerendered-views)), `cadcraft check plan.dwg --rules rules.json`. Several files at once: `cadcraft convert *.dwg out --to dxf`, `cadcraft plot *.dwg pdfs --to pdf`, `cadcraft check *.dwg --rules rules.json`, and one script over many drawings: `cadcraft run cleanup.scr *.dwg out --to dwg` (see below). Add `--json` for output a program can read.

### How often the assistant asks, without a window (in the lab)

With `--allow read,edit` the assistant makes its changes at once. `--ask` makes it hold them instead:

| Flag | What is held |
|---|---|
| `--ask just-do-it` (also `never`) | Nothing. This is also what you get without `--ask` |
| `--ask balanced` | A change that deletes something, or touches more elements than the limit, and every change by a tool that cannot say beforehand what it would do |
| `--ask ask-me` (also `always`) | Every change |

`--ask-over <n>` sets the limit for **balanced**: a whole number from 1 to 100000, 10 if you leave it out. The environment variables `CADCRAFT_ASK` and `CADCRAFT_ASK_OVER` do the same; a flag beats its variable. Any other word is refused. The same two flags work for `cadcraft serve`:

```sh
npx @getcadcraft/mcp --root ~/Drawings --allow read,edit,save --ask balanced --ask-over 5
```

:::warning
There is no window here, so a held change is **not made and not stored**. The assistant is told what was held (the tool, and how many elements it would add, change and remove where that can be counted) and it does not appear in the app's Suggestions panel. To have it made, restart the server with a looser level, or make the change yourself. This is so for every app.
:::

Saving and exporting are not held, and neither is starting a new, empty drawing or model. Undo is an edit, so **balanced** and **ask-me** hold it too. The level chosen for a file in an app's Suggestions panel is kept in your browser and is not read here.

For the setup command, give the folder as well: `npx @getcadcraft/mcp setup --all --root ~/Drawings --allow read,edit,save --ask ask-me` writes an entry that works on the files in that folder without a window, in place of the connection to CadCraft Studio. `--print` shows the line and writes nothing. With Studio, choose how often it asks in the app's Suggestions panel.

:::note
If `npx @getcadcraft/mcp` says the package is not found, it has not been published yet. News on getcadcraft.com will say when it is.
:::

### One script over many drawings (0.15, in the lab)

One call runs the same script (`.scr`) or LISP file (`.lsp`) on each drawing in turn.

1. Write the script. A `.scr` file reads as you would type it at the command line: a space or a new line is Enter.
2. Try it on one drawing first: `cadcraft run cleanup.scr plan.dwg -o trial.dwg`, then open `trial.dwg` and look.
3. Run it on all of them, with a folder last: `cadcraft run cleanup.scr a.dwg b.dwg c.dwg out`. The folder is made if it is missing, and each result keeps its drawing's name. To change the drawings themselves, use `--in-place` instead of the folder.
4. Read the last line (how many files had problems) or the exit code.

- **The kind of file.** Results are the same kind as the drawings. `--to dwg` or `--to dxf` picks another; you must give it when DWG and DXF files are mixed.
- **A drawing that fails** (it cannot be read, the script hits an error, or the script ends while a command is still asking for something) gets nothing written, and the others still run. With one drawing, a script that ends while a command is asking cancels that command and still saves.
- **Exit code.** 0: every drawing passed. 1: at least one failed, or a file such as the script could not be read. 2: the call was wrong, for example `-o` with several drawings, or two drawings with the same name going into one folder. A wrong call writes nothing.
- **Existing files** with the same names in the folder are replaced without asking. With `--in-place`, keep a copy of the drawings first.
- **Wildcards** such as `*.dwg` are filled in by the shell on macOS and Linux. On Windows, give the file names one by one.
- **Not tried yet:** batches of hundreds of drawings.

### Use it from your own program (JavaScript library, 0.16, in the lab)

The command line package is also a library: a Node.js program can import it, open a file, call the same tools an assistant uses and convert files. TypeScript types come with it.

Five short examples. Run them with Node.js from the folder that holds your files.

```js
import { open, tools, call, close, convert } from "@getcadcraft/mcp";

// 1. Count walls, rename one and save
const model = await open("house.ifc");
const walls = await model.call("ifc_query", { class: "IfcWall" });
console.log(walls.total);
await model.call("element_set", { guid: walls.elements[0].guid, attribute: "Name", value: "Garden wall" });
await model.call("ifc_save", { path: "out.ifc" });
await model.close();

// 2. Count the lines in a drawing
const plan = await open("plan.dwg");
console.log((await plan.call("objects_list", { type: "line", countOnly: true })).total);
await plan.close();

// 3. Convert a drawing
await convert("plan.dwg", "plan.dxf", { version: "2018" });

// 4. See which tools there are
console.log(tools().map((t) => t.name));

// 5. Start a new building without opening a file
const made = await call("ifc_new", { name: "Shed" });
await call("ifc_save", { doc: made.doc, path: "shed.ifc" });
await close();
```

- **What you can call.** `open(path or bytes)` gives a session with `call(name, args)`, `tools()` and `close()`; the file's handle is filled in for you. `tools()` lists every tool with the arguments it takes, and `convert(input, output)` does what `cadcraft convert` does.
- **Saving.** Nothing is written until you call a save or export tool. `close()` drops unsaved changes.
- **What it may touch.** Your program has all four permissions unless you pass `allow`, for example `{ allow: ["read"] }`. Tools reach only the current folder and the opened file's folder unless you pass `roots`. `convert` writes to the path you give it and replaces a file already there.
- **Bytes.** DWG, DXF and IFC bytes are recognized by themselves; for other kinds, pass a name such as `{ name: "bracket.partcraft.json" }`.
- **Errors.** A failure is thrown as a `CadCraftError` carrying the tool's own sentence and a `code`.
- **Long answers.** An answer over 64 KB is refused; ask for less with `limit` and `offset`.

### Call the tools over HTTP (0.16, in the lab)

`cadcraft serve` lets a program in any language use the same tools over HTTP, on your own computer or on a server of yours. It is off until you start it.

1. Start it with the folder it may use: `cadcraft serve --print-token --root ~/Drawings`. It prints its address, `http://127.0.0.1:8787`, and a token.
2. Send the token with every request, in the header `Authorization: Bearer <token>`.
3. Ask what it offers: `curl -H "Authorization: Bearer $TOKEN" http://127.0.0.1:8787/tools`. `GET /openapi.json` describes every request.
4. Stop it with Ctrl+C.

| Request | What it does |
|---|---|
| `GET /health` | Says that the server is up. |
| `GET /tools` | Lists the tools your permissions allow. |
| `POST /call` with `{"tool": …, "arguments": {…}}` | Runs a tool. |
| `POST /tools/<name>` with the arguments as the body | Runs that tool: the same as `/call`, with the tool in the address. `GET /tools/<name>` describes it. |
| `GET /events` | Streams what the calls are doing (see below). |
| `POST /files?name=house.ifc` with the file as the body | Uploads a file and gives it an id. Its `path` is what a tool opens. |
| `POST /convert` with `{"input": "plan.dxf", "to": "pdf"}` or `{"id": …, "to": …}` | Converts or plots a file and gives the result an id. |
| `POST /share` with `{"path": "out.ifc"}` | Gives a file in your folders an id, so it can be downloaded. |
| `GET /files/<id>` | Downloads a file. `DELETE /files/<id>` forgets it. |

- **Watch the calls.** In one terminal run `curl -N -H "Authorization: Bearer $TOKEN" http://127.0.0.1:8787/events`. In another run `curl -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" http://127.0.0.1:8787/tools/ifc_query -d '{"doc":"…","class":"IfcWall"}'`. The first terminal shows `call.start`, `progress` lines for a long tool, and `call.end` for the call; its answer names the call in the header `X-Call-Id`. The stream names the tool and says how far it is, never what you sent or got back. A `log` line is written when a call is refused or runs past the time limit; send `X-Event-Level: error` (or `warning`) to see only the lines of that level and above.
- **Know when a model file changed.** After the `call.end` of a call that changed a file, the stream carries `change` with `call`, `tool`, `group`, `file`, `kind` and `n`. `kind` is `edited` (an edit tool changed the open model), `saved` (the model was saved) or `written` (a save or export wrote a file that was not the model, such as a PDF or a new .ifc). `file` is the path inside your folder with forward slashes (with `root`, the folder's number, when you gave several), and `n` counts the changes of that file since the server started. A page or program that listens can read the model again. No arguments, results, element ids or full paths are sent, and a preview, refused, failed or read-only call sends nothing. `X-Event-Level` does not hide it.
- **After a dropped connection.** The server keeps the last five minutes of events (at most 2,000). Connect again with the header `Last-Event-ID: <the last id you saw>` to get what you missed first, then the live ones; if that is more than it kept, a `gap` event says which numbers are gone. Eight streams may be open at once.
- **A web page** cannot use `EventSource` here, because it cannot send the token header and the token is never put in an address. Read the stream with `fetch` and its body reader, with the page's address named in `--cors`.
- **Permissions.** Without `--allow` it can only read. `--allow read,edit,save,export` adds the others. Converting needs no extra permission: the result is held by the server for you to download and nothing in your folders changes.
- **Ask first** (in the lab). `--ask balanced` or `--ask ask-me`, with `--ask-over <n>`, holds changes as for the MCP server ([how often the assistant asks](topic:use-with-ai-assistants#how-often-the-assistant-asks-without-a-window-in-the-lab)). The answer says `held`, and nothing is changed or stored.
- **Folders.** Tools reach the `--root` folders and the server's own folder for uploads and results, which is removed when you stop the server.
- **Other computers.** It listens to your computer only. `--host 0.0.0.0` opens it to others; the connection is not encrypted, so put a proxy with TLS in front of it.
- **Web pages** are refused unless you name their address with `--cors`.
- **Limits.** `--timeout` is the seconds one call may take (120). A call that runs longer is stopped and the open files are closed. `--max-body` is the largest upload in MB (200), `--max-store` the space for uploads and results (1024).
- **One set of open files.** Everyone who has the token shares it. Run one server for each person or job.
- **In a container.** The package holds a `Containerfile` and `README-CONTAINER.md`. You build the image yourself.

## On a server with no display

Studio can run on a Linux computer with no screen: `cadcraft-studio --headless --root ~/drawings --allow read,edit,save,export`. Settings do not need to be opened and no folder needs picking: the apps come on by themselves. Your assistant opens CadCraft with `studio_apps_open`, opens a DWG or DXF from the `--root` folder (`drawing_open`), reads and checks it, runs commands (`command_run`) and saves it back into that folder. It can reach only that folder, and only what `--allow` names. The full steps, the command line and how an assistant connects are in Studio's help: **Run Studio on a server with no display** (on Studio's home window, press {{key:F1}}).

## If something doesn't work

- **The assistant sees no CadCraft tools:** check that the switch is on in this window, and that the window is open in Studio.
- **"needs the edit permission":** tick **Edit** under {{ui:Assistants}}, then ask again.
- **"outside the folders assistants may use":** add that folder under {{ui:Assistants}} › {{ui:Folders it may use}}, or ask the assistant to use a file in a folder you already added.
- **"401" or "token" errors:** the token changed (Studio restarted, or {{ui:New token}}). Copy the new one into the assistant's settings.
- **Its change was wrong:** press {{key:Mod+Z}}. One press takes back one whole action of the assistant.

## Ask from a Python notebook cell (in the lab)

With the Python scripting add-on, the **Notebook** tab of the Python panel has **Ask cells**. Press **Ask**, type a question and press the play button (or Ctrl+Enter). The question goes where your Ask box questions go and shows there with the others. The answer stays under the cell and is saved with the notebook.

1. Set up the Ask box first: your connected AI app, or your own AI key or a local model (**Settings**, **Assistants**, **Ask box**). With none set up, the cell says so and nothing is sent.
2. Tick **Send the project summary with the question** to send the summary of the open file with your words. **Insert project summary** adds the same lines as a text cell.
3. The cell shows that it is waiting. After two minutes the notebook goes on; a later answer still shows while the page is open. **Stop** ends the wait, and Python starts again with no names.

The assistant works under the same permissions as in the Ask box, so it can change the open file if you allow that. What it changes is undone separately from what your code cells change. The add-on asks for a permission to use your assistant, listed in Settings under **About this add-on**. The Notebook topic in the add-on's own help has the rest.

**Charts, graphs and a model on your computer (in the lab).** A table result in the notebook can also be shown as a line, bar, scatter or pie chart (**Show as: Table | Chart** under the table), and **Show as graph**, beside a code cell's run button, draws the cell's steps and the names passed between them. With the **Your own AI key** add-on in a browser, Ask cells can be answered by a model server on your own computer: choose **A model server on this computer** when you set it up, then **Find models**. No key is asked. The server must allow calls from a web page. The Notebook topic has the steps for charts and graphs.

## Start with what it can do, and long jobs

Before it begins, an assistant connected through Studio can ask for an overview: which apps are open and taking assistants, what you allowed in each, what each app's tools can read, change, save or export (one line on each), which of them only check, the units the app works in, the ready-made workflows that go with it, and which tools go together (for example: try a change with a preview first, then run a check). It is made from what the apps and your allowed add-ons offer right now, so it is never out of date.

The assistant also hears when that list changes. When you open an app, switch assistants on or off, change what is allowed, or allow or take back an add-on's tools, an assistant connected with Studio's connect command is told within a few seconds and asks for the new list by itself. One that connects by address and token sees the change the next time it asks.

Long jobs say how far they are and can be stopped. When an assistant gives up waiting for a long call, Studio stops waiting too and tells the app to stop. A change that is already being made is finished, never left half done, so it is still one step you can undo. The progress notes reach assistants that run the command-line server; through Studio they do not yet.

## For programmers: the address, the token and the messages

A program of your own can connect to CadCraft through **CadCraft Studio** on the same computer, with plain HTTP. No window of CadCraft is needed beyond having it open in Studio with assistants turned on.

- **The address and the token.** Open Studio's home window and go to **Connect your AI**: it shows the address (it looks like `http://127.0.0.1:47615/mcp`, only your own computer can reach it) and the token, with a Copy button. **New token** makes a new one and disconnects every program. Send the token in every request as `Authorization: Bearer <token>`; never put it in the address.
- **Asking: POST.** Send JSON-RPC messages (the Model Context Protocol) to the address with POST. First `initialize`: the answer carries the `Mcp-Session-Id` header; send it with every later request. Then `tools/list` and `tools/call` as an assistant would.
- **Listening: GET.** A GET to the same address with `Accept: text/event-stream` and your `Mcp-Session-Id` opens a stream that stays open. Studio sends a comment line every 15 seconds so you can tell it is alive. The stream ends when you send DELETE for the session, when you press **New token** or when Studio stops. Opening a second stream for the same session closes the first. Without a session the answer is 405.
- **The messages.** Each change is one event whose `data:` line is a JSON-RPC notification, method `notifications/cadcraft/changed`, with these `params`:

| Field | What it is |
|---|---|
| `seq` | A number that only goes up. Keep the last one you saw. |
| `app`, `file` | The app (`cadcraft`) and the file it shows. |
| `kind` | `added`, `changed`, `deleted`, `drag`, `selection`, `opened`, `saved`, `closed`, `undo` or `redo`. |
| `ids` | The ids of what changed, when the app can say (up to 50). |
| `step` | The name of the undo step, when there is one. |
| `final` | `true` on the last `drag` notice of a drag. While a drag goes on there is at most one notice every 250 ms. |
| `at` | When it happened (date and time, UTC). |

- **What you do by hand.** Clicking or picking something sends a `selection` notice with its ids. Dragging something so that the file changes sends a `drag` notice with `final: true` when you let go. Moving or turning the view, or a box selection, sends no `drag`.
- **Choosing what you get.** Call the tool `changes_watch` with `kinds` and/or `apps` to hear only those; call it with nothing to hear everything again.
- **After a break.** Call `changes_since` with the last `seq` you saw. It returns the notices of the last five minutes after that number, with `missed: true` when older ones were already dropped: then read the file again with the app's read tools.

Python (no packages to install):

```python
import json, urllib.request
URL, TOKEN = "http://127.0.0.1:47615/mcp", "paste-the-token-here"
def call(body, sid=None, accept="application/json"):
    h = {"Authorization": "Bearer " + TOKEN, "Content-Type": "application/json", "Accept": accept}
    if sid: h["Mcp-Session-Id"] = sid
    return urllib.request.urlopen(urllib.request.Request(URL, json.dumps(body).encode(), h))
hello = {"protocolVersion": "2025-11-25", "capabilities": {}, "clientInfo": {"name": "my-script", "version": "1"}}
sid = call({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": hello}).headers["Mcp-Session-Id"]
call({"jsonrpc": "2.0", "method": "notifications/initialized"}, sid)
req = urllib.request.Request(URL, headers={"Authorization": "Bearer " + TOKEN,
                                           "Mcp-Session-Id": sid, "Accept": "text/event-stream"})
for line in urllib.request.urlopen(req):              # stays open: one line per piece of the stream
    if line.startswith(b"data:"):
        p = json.loads(line[5:])["params"]
        print(p["seq"], p["app"], p["kind"], p.get("ids"))
```

JavaScript (Node 18 or later):

```js
const URL = "http://127.0.0.1:47615/mcp", TOKEN = "paste-the-token-here";
const head = { Authorization: "Bearer " + TOKEN, "Content-Type": "application/json", Accept: "application/json" };
const post = (body, sid) => fetch(URL, { method: "POST", headers: sid ? { ...head, "Mcp-Session-Id": sid } : head, body: JSON.stringify(body) });
const hello = { protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "my-script", version: "1" } };
const sid = (await post({ jsonrpc: "2.0", id: 1, method: "initialize", params: hello })).headers.get("mcp-session-id");
await post({ jsonrpc: "2.0", method: "notifications/initialized" }, sid);
const stream = await fetch(URL, { headers: { Authorization: "Bearer " + TOKEN, "Mcp-Session-Id": sid, Accept: "text/event-stream" } });
const text = new TextDecoder();
for await (const piece of stream.body) {               // stays open: pieces arrive as things change
  for (const line of text.decode(piece).split("\n")) {
    if (line.startsWith("data:")) { const p = JSON.parse(line.slice(5)).params; console.log(p.seq, p.app, p.kind, p.ids); }
  }
}
```

Change notices come from CadCraft's tools (an assistant's edit) and from the undo steps you make by hand. The stream needs Studio 0.14 or later.

## For programmers: pictures of the window and pressing controls (in the lab)

An assistant or a script can also work CadCraft's own window, as you would with a mouse and keyboard. This has its own switch in Settings, under Assistants: **Press buttons and take pictures of the window**. It is off until you tick it, and it is as strong as sitting at the keyboard: a pressed button or a typed command can edit, save and export, whatever the other boxes say. While it is off, each of these calls is refused and the answer says how to switch it on. No call can reach the Assistants switches themselves.

The calls go the same way as every other tool (`tools/call`, or `tools.call` on the control channel):

| Tool | What it does |
|---|---|
| `ui_list` | The app's commands and the controls on screen, each with an id, its kind, its label and its state. `filter` narrows the list. |
| `ui_run` | Starts a command by name: `{"command": "line"}`. |
| `ui_type` | Answers what the running command asks, for example `{"text": "0,0"}`. With an `id` it fills that box. Enter is pressed unless `enter` is `false`. |
| `ui_press` | Clicks a control: `{"id": "..."}` with an id from `ui_list`. |
| `ui_screenshot` | A PNG of the whole window (`"window"`), the drawing or model view (`"view"`), or one panel or control by its id. The browser does not ask to share the screen. |

The picture is drawn from the page itself, so a few things can differ from what is on your screen: pictures from other web sites and some decorations may be missing.

Each of these calls is listed in {{ui:Activity}} with the others. A project rule that narrows what assistants may do also takes this permission away. In the lab: the switch reaches CadCraft in CadCraft Studio with a later Studio build, and Studio run with no display cannot be started with this permission.

Line: run `line`, then type `0,0` and `100,60`.

## A plan shown in the chat (in the lab)

Some AI chat apps can show a small viewer inside the conversation. When yours can, ask "show me the plan of the house" or "show me this drawing", and the assistant calls `plan_show` (an IFC model) or `drawing_show` (a DWG or DXF file). In the viewer you pan and zoom with the mouse or with two fingers, choose a level, tick layers on and off, click a room or an object to see its name and sizes, and use **Measure** (two clicks, Esc ends). **Ask about this** puts a question about the thing you picked into the chat.

- **Which connection gives it:** the server you start yourself, `cadcraft-mcp` with `--root <folder>` (reading is enough). The connection to CadCraft Studio and `cadcraft serve` do not have these tools.
- **What the chat app must be able to do:** show tool views (the MCP Apps extension). We have tried the viewer with our own test host, not yet inside a chat product.
- **When it cannot:** you get what you got before: a short text (rooms with areas and the count of doors and windows, or the layouts and layers) and a picture of the plan or drawing.
- **What it shows:** a plan has the walls, doors, windows, stairs, columns and rooms that BimCraft's tools make, so other objects, or objects built another way, can be missing. A drawing is shown black on white, without the pictures placed in it; name a sheet to see that sheet instead of the model.
- **Large files:** a file can be up to 200 MB. Very small items can be left out of a large drawing or plan, and the viewer says how many. If the viewer says a view is no longer known, ask to see the plan or drawing again.
- **Language:** the words on the viewer's own buttons are in English.
- **What leaves the viewer:** the viewer loads nothing from the internet and keeps nothing. Only the question you send with **Ask about this** goes into the chat. What the chat app does with the answers of the tools is up to that app, as with every tool.

### The building in 3D (in the lab)

Ask "show me the house in 3D" and the assistant calls `model_show` (an IFC model). Drag to turn; right-drag, Shift-drag or two fingers move; the wheel or a pinch zooms about the point under the pointer. The **View** list has the six standard views and the corner view, **Perspective** switches between perspective and parallel, and **Fit** goes back to the chosen view with everything in it. **Levels and kinds** opens or closes a list where you show or hide each level and each kind (walls, floors, roofs, doors, windows, stairs, columns, beams, other), and **Only this level** leaves one level. What the file puts on no level is listed as **Not on a level**. Tick **Cut** and move the slider to take away everything above a level plane; the cut has no caps, so you look into hollow walls. Click an element to see its kind, name and level, then **Ask about this**. From the keyboard: arrows turn, + and - zoom, F fits, Esc clears the pick.

- **How it starts:** you can ask for certain levels or kinds only ("show me just the walls in 3D"), or to start from the top, front, back, left or right.
- **The size rule:** a model is sent in full when it fits. A very large one sends its most detailed elements as plain boxes, and the viewer says how many of how many. No element is left out. If even boxes do not fit, you get the summary and the picture only, and the answer says why.
- **Without tool views:** the same summary (levels, the number of elements of each kind, the size in meters) and a picture, from the view you ask for. The size is that of the whole model, land included. The land around a building is left out of the picture and, when something else is shown, of Fit.
- **If 3D cannot start** in the chat app, the viewer shows the picture and one line saying so.
- **Where it is:** the same server as the plan viewer. Parts and mesh models cannot be shown in 3D this way.

## Several calls at once (in the lab)

An assistant can send up to 50 independent tool calls in one request with the `batch` tool. Each call is checked and answered on its own, as if it came alone: the same permissions, the same question before a save or an export, its own line in the activity log and its own undo step. The calls run in order, and none can use another's answer. A call that fails does not stop the others (unless the assistant asks the batch to stop at the first error), and nothing is taken back. One answer carries at most 12 pictures and about 4 MB, or about 60 KB through the connector for assistants outside the browser, which also starts no new call after 45 seconds. The calls whose results do not fit still run, and the assistant is told to ask for those alone.

## See also

- [Recipes for AI assistants](common:assistants-recipes): worked examples, each with the tools it calls.
