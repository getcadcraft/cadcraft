---
title: Review notes
summary: Pin a note to a point or an object, reply to it, mark it done and keep the whole exchange inside the drawing file.
section: tasks
order: 68
keywords: review notes, REVNOTE, RN, REVNOTES, note on a drawing, comments in the drawing, replies, done, open, punch list, pinned note
---

A review note is pinned to a point or to an object of the drawing. It has a text, a name, a time, replies, and a state: open or done. The notes are kept in the drawing file, so whoever opens the file sees them. Review notes are in the lab. To have people with no copy of the drawing mark it up in a browser, use [review links](topic:review-links) instead.

## Try it on the sample house

Ana checks a floor plan and leaves three notes. Ben answers one, and the drawing changes. Type {{cmd:SAMPLES}} and open the {{ui:Sample house}}, then zoom in on the floor plan.

### Ana adds three notes

1. Type `REVNOTE`, click beside the front door, type `Make the front door 36 inches wide` and press {{key:Enter}}.
2. Type `REVNOTE`, then `O`, pick the right-hand window of the top wall and type `Center this window on the bedroom wall`.
3. Type `REVNOTE`, click in the bath and type `Show the exhaust fan in the bath`.

### Ben replies

Click mark 1, type `A 36 inch door fits. Changing it today.` in the reply box and press {{key:Enter}}.

### The window moves and its note follows

Type `MOVE`, pick the window that has note 2, press {{key:Enter}}, then type `0,0` and `-50,0`. The window goes 50 inches to the left, and mark 2 goes with it.

### Finish and list

Click mark 1 and choose {{ui:Done}}. Type `REVNOTES`: the list shows two open notes and one done. Tick {{ui:Hide done notes}} to leave only the open marks on the drawing, and save the drawing to keep the notes in it.

## Add a note

1. Type {{cmd:REVNOTE}} (or `RN`).
2. Click a point. To pin the note to an object, type `O` and pick the object.
3. Type the text and press Enter.

A numbered mark shows where the note is: orange while it is open, green when it is done. Marks for notes at the same place sit side by side. The first time, you may be asked for your name. It is remembered in this browser.

## Read, reply, finish

Click a mark. Its card shows the note and its replies, each with a name and a time (shown in your local time).

- Type in the reply box and press Enter, or click {{ui:Reply}}. Shift and Enter starts a new line.
- {{ui:Done}} marks the note done; {{ui:Open again}} undoes that.
- {{ui:Delete}} removes the note with its replies. You are asked first when someone else wrote it.

Each change is one undo step.

## Notes on objects

A note on an object follows it when you move, turn, size, stretch or mirror the object. A copy of the object does not copy the note. If the object is erased, the note stays where it was and its card says so. A command that replaces an object with new pieces, such as exploding it, counts as erasing it.

## The list

Type {{cmd:REVNOTES}}, or click {{ui:Review notes}} on the {{ui:Annotate}} tab. The list shows each note's number, first line, name, time, number of replies and state.

- {{ui:Open}}, {{ui:Done}}, {{ui:Mine}} and {{ui:This layout}} filter the list. The search box looks in notes and replies.
- Click a note to zoom to it and open its card.
- {{ui:Hide done notes}} also hides the marks of done notes.
- {{ui:Save the list}} writes a CSV file with the number, state, name, time, text, replies, x, y and layout of every note.

Numbers follow the order of the list, so deleting a note renumbers the ones after it.

## Marks are not objects

A window does not select them, and counts, Zoom extents, Purge and the 3D view ignore them. The marks are not shown in the 3D view, or while you work inside a viewport. A plot leaves them out unless you tick {{ui:Review notes}} in the plot window. With {{ui:Hide done notes}} on, done notes are left out of the plot too.

## Files

Notes are kept when you save as DWG, or as DXF 2000 or later. DXF R12 cannot hold them, and saving says so. Other programs show nothing for them. A program, or an older CadCraft, that opens a drawing and saves it again may drop them.

A drawing holds up to 2,000 notes, each with up to 200 replies; a note or reply is up to 2,000 characters.
