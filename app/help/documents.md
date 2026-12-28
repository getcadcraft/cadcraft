---
title: Documents: check out, revisions and release
summary: Keep a project folder's drawings under control: check a file out so nobody else changes it, check it in as a new revision, send it for review and release it with an approver's name; history, what uses what, a bill of materials, and title blocks that show the revision.
section: tasks
order: 136
keywords: propose changes, proposal, proposals, accept changes, decline changes, suggest changes, move to folder, move files, copy to another project, copy files, new folder, select several, organize, back up, backup, restore, zip, archive, archived, put away, bring back, find a file, search, filter, project settings, approvers, admins, revision letters, ASME, read-only, compare revisions, open copy, partcraft, bimcraft, documents, DOCUMENTS, DOCS, vault, document management, pdm, check out, check in, checkout, checkin, lock, revision, rev, revision letter, release, released, approve, approval, review, obsolete, where used, bom, bill of materials, title block, revision block, project folder, file list, list of files, file register, csv, spreadsheet
---

## What you will make

A project folder where every drawing has a revision (A.1, A.2 … then A, B …) and a state (Work in progress, For review, Released, Obsolete), where only one person at a time can change a file, and where every check-out, check-in, approval and broken check-out is written down with who did it and when.

Everything is kept in the folder itself, in a hidden `.ccvault` folder beside your drawings. A folder on a shared drive or a synced folder works for a whole team. There is no server and nothing is uploaded.

## Open Documents

Type `DOCUMENTS` (or `DOCS`) and press {{key:Enter}}. The panel opens beside the drawing.

Choose {{ui:Choose the project folder}} and pick the folder that holds the project's drawings. Project folders work in CadCraft Studio and in browsers that can open a folder (Chrome, Edge). In other browsers the panel says so.

The first time, type your name (it goes on everything you do) and the name of this computer. If you are signed in, your name is already there.

## Start a vault

A folder that is not a vault yet offers {{ui:Start a vault in this folder}}. Type the project's name. Then open {{ui:Files not in the vault}} and choose {{ui:Add}} beside each file to bring under control. A file you add starts at revision **A.1**, Work in progress.

## Find a file

*In the lab, 0.15.*

The {{ui:Find a file}} box above the list searches every folder of the project at once. Type part of a name; only the matching files stay, each with the folder it is in, and a count says how many of the folder's files are showing.

- You can type a **file name, a folder name, a document number, a revision, a state** (for example Released) **or the name of the person** who has a file checked out. With several words, every one must match. Capitals and accents do not matter.
- `*` stands for any characters and `?` for one. A word with either must match a whole name: `pl*n?` finds a folder called plans, `*.pdf` every PDF.
- Files that are not in the vault yet are narrowed by name and folder in the list below (they are looked for up to eight folders deep).
- {{key:Down}} goes from the box to the first file found, {{key:Down}} and {{key:Up}} move between the files, and {{key:Enter}} selects one, like a click. {{key:Esc}} empties the box; in an empty box it closes the panel.

The words stay in the box while you work, also after the panel is closed and opened again, until you choose another project folder.

## Change a drawing

1. Choose {{ui:Open}} beside a drawing. It opens in CadCraft. If it is not checked out to you, look but do not change it: Save refuses to write over it and says why (use Save As to keep a copy of your own).
2. Choose {{ui:Check out}}. Nobody else can check it out now; the panel shows them who has it, on which computer, since when.
3. Draw.
4. Choose {{ui:Check in}} and say what changed. The drawing you have open is saved into the project folder in its own format and becomes the next revision (A.1, then A.2). Checking in with no change keeps the revision.

{{ui:Undo check-out}} gives the file back without a new revision.

## Review and release

- {{ui:Send for review}}: the file is read-only while it is reviewed.
- {{ui:Approve}}: type the approver's name. A.3 becomes **A**, Released. Released files are read-only.
- {{ui:Send back}}: back to Work in progress, with the reason.
- {{ui:New revision}} on a released file checks it out for the next letter: its first check-in is **B.1**. {{ui:Undo check-out}} before that leaves it at A.
- {{ui:Make obsolete}} retires a released file.

A project can keep a list of who may approve, and can require that the approver is not the person who checked the file in (see Project settings below).

## Move files into a folder

*In the lab, 0.15.*

1. Tick the box in front of each file. Files that are not in the vault yet have a box too. A bar at the foot of the panel says how many are ticked.
2. Choose {{ui:Move to folder…}}. Pick a folder of the project, or {{ui:New folder…}} and type its name (a slash makes a folder inside a folder). {{ui:Top of the project folder}} brings files back out.
3. Choose {{ui:Move}}. The files are listed under their folder's name.

A file keeps its history, its revisions and its check-out when it moves, and History says where it went. Each file is copied, the copy is read back, and only then is the original removed; if anything goes wrong the original stays where it was.

Some files are left in place, and the panel names each with the reason: a name the folder already has (nothing is ever overwritten), a file checked out to someone else, a released or in-review file (start a new revision, or send it back, first), and an archived file.

Links the vault knows between files follow the move. A file whose own contents still name the old place (an xref or a document reference) is listed: open it, point the link at the new place and save it. Folders left empty stay; the hidden `.ccvault` folder is never moved.

Moving needs a folder with a vault (see [Documents](topic:documents-walkthrough)). The panel moves files, not folders: it does not rename or remove a folder, and you cannot drag a file onto one. A folder name cannot start or end with a dot or use characters such as `:`, `?` or `*`, and folders go at most eight deep.

## Copy files to another project

*In the lab, 0.15.*

1. Tick the files, then choose {{ui:Copy to another project…}} in the bar at the foot of the panel.
2. Choose the other project's folder. Cancelling the folder chooser changes nothing.
3. Type a {{ui:Subfolder there (optional)}} if you want one. Tick {{ui:With the files they use}} to bring the parts of an assembly and the files a drawing refers to, each once, as far as the Documents panel knows those links.
4. Choose {{ui:Copy}}. The result names what was copied, skipped and not copied.

Each file keeps the folder it is in, so links written relative to a file still reach. Nothing in the other folder is ever replaced: a file whose name is already there is skipped. If the other folder has its own Documents history, each copy is a new file in it, at its first revision and as {{ui:Work in progress}}, and its History says which project it was copied from. If it is a plain folder, the file is only written.

The copy is the last check-in. A file checked out to you is copied as it is in the folder now. A file someone else has checked out is copied from its last check-in, and the result says so; so it does for changes made without a check-out, which are not copied. Released and archived files can be copied.

History, revisions and check-outs do not travel. The project you copy from is not changed. Copying works between project folders on this computer only, not cloud folders.

Limits: the folder you copy from needs a vault (Documents history), and you cannot copy into that same folder. A file not yet added to Documents is copied as it is in the folder. A part of an assembly is found by its part number, so a part with no number in the assembly, or one not added to this project, is not brought along.

**Duplicate a file in the folder** (lab build). {{ui:Duplicate}} on a file's row, or Ctrl+D (Cmd+D) with the focus on the row, writes "name copy" in the same folder (then "name copy 2"); nothing is replaced. A copy of a file in the vault is a new file there: first revision, Work in progress, none of the original's history or check-out. It holds what {{ui:Copy to another project…}} would take: your working file if you have it checked out, otherwise the last check-in, and the panel says when that differs from the file in the folder. A file that is not in the vault is simply copied. In a cloud folder Duplicate is not offered yet.

## Archive a file instead of deleting it

*In the lab, 0.15.*

A file nobody works on any more can be put away. Deleting it would lose it and its history; {{ui:Archive}} does not. **Nothing is moved or removed in the project folder**: the file and every revision copy stay where they are.

1. Choose {{ui:Archive}} beside the file and type why. If other files use it, the question says how many and names up to five.
2. The file leaves the list. Tick {{ui:Show archived}} above the list to see archived files, greyed, after the others, each with who archived it, when and why.
3. {{ui:Bring back}} returns it in the state and revision it had. History shows both steps.

An archived file takes no change until you bring it back. Open shows it read-only, and Save will not write over it. The {{ui:Uses}} and {{ui:Used by}} lists and the bill of materials mark it as archived. A file that is checked out, or in review, cannot be archived: check it in, or approve or send it back, first.

**Archive or obsolete?** {{ui:Make obsolete}} is a statement about the design (do not use it): only a released file can be obsolete, and it stays in the list. Archive only tidies the list, in any state but review.

Anyone working in the project folder can archive a file or bring it back. It is one file at a time, and nothing is ever removed after a while. Each time you choose the folder, {{ui:Show archived}} starts unticked.

An older version of the app does not know about Archive. It lists an archived file like any other and lets you work on it, and its History shows the two steps without words. The archive mark is kept, so this version still shows the file as archived.

## Back up and restore the folder

*In the lab, 0.15.*

{{ui:Back up folder…}} writes the whole project folder, `.ccvault` included and lock files left out, to one zip. {{ui:Restore a backup…}} lists what is in a zip and adds only what is missing: nothing is overwritten. See [Documents and revisions (the vault)](topic:documents-walkthrough).

## Save a list of the files

*In the lab, 0.16.*

With a project folder chosen, {{ui:Save file list…}} saves `<folder>-files-YYYY-MM-DD.csv`: a file register with one line for every file in the folder and its subfolders, to open in a spreadsheet. A vault is not needed; a cloud folder has no such button.

The columns are Name, Folder, Kind, Size (bytes), Last changed, Created, Added to Documents, Revision, State, Checked out by, Note, Description, Objects, Sheets, Sheet names, Plates and Plate names. Dates are in your computer's local time. The `.ccvault` folder and lock files are not listed. A file the vault tracks shows its revision, state, who holds it, and the note of its last revision, and archived files are listed with the state archived; a file that is not tracked leaves those cells empty. **Added to Documents** is the time of the file's first revision; it is empty for a file with no history, because the first-made time of a file is not known here.

**Created** is the date the file itself keeps where this app can read one; otherwise it is the time of the file's first record in the folder's history (the same as Added to Documents); with neither it is empty. The time a file was last changed is never used for it. **Sheets** is how many sheets a file has, and **Sheet names** lists them in order, separated by semicolons, in one cell. CadCraft reads drawings. For a DXF, Created is the creation date in its header, and the sheets are its layouts in tab order (model space is not a sheet). For a DWG, Created comes from its header, and Sheets and Sheet names stay empty: reading the layout names would mean opening the whole drawing. **Objects** stays empty. An app reads only its own kind of file; the other files of the folder keep these cells empty. A file that cannot be read, or one over 20 MB, still has its line, with those cells empty, and the notice says how many were not read. While a long list is made, a card shows how far it is; **Stop** ends it and nothing is saved. A name or note that starts with `=`, `+`, `-` or `@` gets a leading `'` so a spreadsheet does not run it as a formula. The file starts with a byte order mark so accents and other letters read right. Some folders in desktop apps give no size or time; those cells are then empty.

**Description** is read from a DXF that CadCraft saved: the comments in the drawing's properties ({{cmd:DWGPROPS}}), or the subject when there are no comments. It stays empty for a DWG and for drawings of other programs. **Plates** and **Plate names** are for PartCraft print layouts and stay empty here.

## Propose changes to a file someone has checked out

*In the lab, 0.16.*

When a drawing is checked out to a colleague, or is released, you cannot change it, but you can send changes for the person who has it to accept or decline, object by object.

1. In {{ui:Documents}}, open the file's row and choose {{ui:Propose changes}}. A working copy of the newest revision opens. The title bar over the drawing says it is a proposal for that file and revision (for example A-101.dxf, revision A.2). The file in the folder is never touched, and {{cmd:SAVE}} on the copy does not write over anything.
2. Change the copy: move a wall line, delete a text, add a circle on a new layer `PROPOSED`.
3. Type a note and choose {{ui:Send proposal}}. If nothing differs from the revision, the bar says so and nothing is sent. {{ui:Discard the copy}} sends nothing.
4. The row of the file now shows **Proposals waiting: 1**.

The person who has the file checked out opens it (Documents, {{ui:Open}}) and chooses {{ui:Review proposals}}. A list shows each changed, removed and added object in the words Compare uses, and the drawing shows them in Compare's colors: green for added, red for removed, orange for changed with the old shape dashed.

1. {{ui:Zoom}} goes to an object.
2. {{ui:Accept}} makes that change in the open drawing: a moved line moves, an added object is added, a removed one is deleted. A layer, line type, text style or block the object needs is brought along if your drawing has none of that name; one your drawing already has is kept as it is, and the line says so. {{ui:Decline}} leaves the drawing as it is. {{ui:Accept all}} accepts every change that has no warning.
3. Each accepted change is one undo step: {{key:Mod+Z}} takes back one at a time, and the line goes back to Waiting.
4. Type a note and choose {{ui:Close the proposal}}. Anything still waiting counts as declined.

Accepting changes only the drawing that is open. It is not a check-in: the new revision is made when you check in.

The proposer's row shows the answer: how many changes were accepted and declined, and the note. The history lists the proposal, and its close with the counts, with names and times.

If you checked in a new revision before reviewing, the review says the proposal was made from an older revision. An object you changed since then is marked and starts as declined.

A released drawing takes proposals the same way; the review is offered to whoever checks out the new revision.

A proposal is refused, in words, when it has no difference, when the file was removed from the folder or archived, when it is not a drawing of the file's kind or is larger than the vault keeps, and when the file already has 20 proposals waiting. A proposal is read like any drawing you open: nothing in it runs during the review.

## Project settings

Open {{ui:Project settings}} in the panel:

- **Approvers**: one name per line. When there are any, only they can approve a release.
- **The approver must be someone other than the author**: the "four eyes" rule.
- **Admins**: one name per line. When there are any, only they can break someone else's check-out or change these settings.
- **Revision letters to leave out**: {{ui:Use the ASME Y14.35 sequence}} skips I, O, Q, S, X and Z, or type your own letters. Letters already given stay; the choice applies to the next revisions.
- **A check-out counts as stale after**: the number of days (14 by default).

Choose {{ui:Save settings}}. The change is written in the log with who made it.

## Someone left a file checked out

{{ui:Break check-out}} frees a file someone else has checked out (they are away, or their computer died). You must type a reason: it is written in the log with whose check-out it was. When the project has admins, only they can do this. A check-out older than 14 days is marked as a long time.

## History, revisions, uses, used by

Choose a file's name to see:

- {{ui:History}}: every event, newest first, with who, which computer and when.
- {{ui:Revisions}}: each revision kept. A copy of every revision is in the vault (the same content is kept once). {{ui:Open copy}} opens that revision as a plain copy that cannot overwrite the vault's file. {{ui:Compare with}} lists what was added, removed and changed between that revision and the one before it (or any other you choose), and colors it on the drawing.
- {{ui:Uses}}: the drawings it links to (xrefs), the documents an IFC model points to, the parts of a PartCraft assembly.
- {{ui:Used by}}: every file in the vault that uses this one.

{{ui:Bill of materials (CSV)}} saves the list of everything a file uses, level by level, with quantities, revisions and states, for a spreadsheet.

## A revision block on the sheet

With a drawing open that has a layout, choose {{ui:Revision block}}. A table of the released revisions (revision, date, by, approved, description) is drawn at the top right of the sheet you are viewing. When you approve a release, the table is brought up to date.

## Revision in the title block

Give your title block's attributes one of these tags and choose {{ui:Fill title blocks}} on the open drawing:

| Tag | Filled with |
|---|---|
| `VAULT.REV`, `REV`, `REVISION`, `REV_NO` | the revision (B, or B.2 while it is worked on) |
| `VAULT.STATE` | the state (Released …) |
| `VAULT.DATE`, `REV_DATE`, `REVDATE` | the date of the latest revision |
| `VAULT.APPROVER`, `APPROVED_BY` | who approved the latest release |

## PartCraft and BimCraft

PartCraft and BimCraft have the same Documents panel for their own files: parts and assemblies in PartCraft, IFC models in BimCraft. Checking in saves the model that is open into the project folder, and an assembly shows which parts it uses and a bill of materials.

## Good to know

- Two people on the same shared folder cannot both check out a file: the check-out is a file the system refuses to make twice. In a browser, and in a Studio whose shell is older than this feature, this is as strict as the folder allows: two check-outs in the same split second could both succeed. The panel says which applies.
- Do not edit or delete the `.ccvault` folder by hand. The log in it is the record; the vault rebuilds its list from it if needed.
- Changing a file in the folder without checking it out is shown as {{ui:Changed in the folder without a check-out}}.

## Recent files on the start card

Renaming or deleting a file from the list of recent files (lab build) is described in [Getting started](topic:getting-started). It works on the file itself, not on the vault's record of it: for a file in a project folder, use the Documents panel.
