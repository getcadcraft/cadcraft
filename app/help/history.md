---
title: History: versions and what changed
summary: See the versions of a drawing (copies Studio keeps when you save, and the cloud's), give one a name, open or restore one, compare two or compare with any DWG or DXF, and cloud what changed.
section: tasks
order: 135
keywords: name a version, named version, milestone, rename version, history, versions, version history, restore, previous version, undo a save, compare, compare drawings, dwgcompare, changes, added, removed, changed, snapshot, backup, cloud versions, comparefile, compare with a file, side by side, overlay, revision clouds from changes
---

## What you will make

A look at an earlier version of a drawing, and a list of what is different from now: what was added, what was removed and what changed, marked in color on the drawing.

## Open History

Type `HISTORY` (or `HIST`) and press {{key:Enter}}, or choose {{ui:History…}} in the {{ui:More}} menu of the {{ui:View}} group. The panel opens beside the drawing and stays open while you work, so you can pan and zoom the drawing with the colors on it.

History works in CadCraft Studio. In a browser, the panel only says so.

## Where the versions come from

- **On this computer.** Each time you open a drawing from a file in Studio, and each time you save it, Studio keeps a copy of the file in its own storage on this computer. The first copy is {{ui:As opened}}: the file as it was before your first save over it. Studio keeps the newest 25 copies of each drawing, and the oldest go first when all the copies together pass 400 MB. A save that changes nothing keeps nothing. Nothing is uploaded.
- **In the cloud.** When you open a drawing from your cloud files in Studio, the panel also lists {{ui:In the cloud}}: every version the cloud holds, with its number, who saved it and the note. The panel only reads them. CadCraft does not send its own saves to the cloud yet, so these are the versions saved from other devices and the web. Sign in again in Studio if it says the sign-in ran out.

A drawing you have not saved yet has no copies: save it first.

## Name a version

A version you name is one you can find, compare and restore later by its name.

- To name the drawing as it is now, type a name in {{ui:Name this drawing as it is now}} (for example, Issued for permit) and click {{ui:Keep with this name}}. If the drawing is the same as the newest copy, that copy gets the name; if you have changed it since, Studio keeps a new copy with the name. This needs a drawing that has a file in Studio: save it first.
- To name a version in the list, click {{ui:Name}} on it, type the name and click {{ui:Save name}}. {{ui:Rename}} changes a name; {{ui:Remove name}} takes it off. Removing a name never removes the version: it stays in History like any other.
- A name shows in place of "Saved here", and in {{ui:Compare with}}, so you can compare two named versions: choose one in {{ui:Compare with}}, then click {{ui:Compare}} on the other. {{ui:Show named versions only}} hides the rest of the list.
- Studio drops the oldest unnamed copies past the 25-copy and 400 MB limits, but it never drops a named copy for those limits. A copy that loses its name is under the limits again.
- Names are at most 80 characters, on one line.
- The cloud's versions can be named too. The cloud stores the name next to the version, so every computer and every team member who can see the drawing sees it. Naming needs permission to change the drawing: someone who can only view it sees the names but cannot set them. If the cloud cannot be reached when you name one, the name waits on this computer, the row says so, and History sends it the next time it opens online.

## Open or restore a version

- {{ui:Open}} puts that version in a tab of its own. Your drawing is not touched.
- {{ui:Restore}} replaces this drawing with that version. It asks first. Studio keeps a copy of the drawing as it is now in History (marked {{ui:Before a restore}}) before it does, and nothing is written to the file until you save. A restore cannot be undone with {{key:Mod+Z}}; use that copy.

## Compare

1. Click {{ui:Compare}} on a version. It is compared with {{ui:The drawing as it is now}}; to compare it with another version instead, choose that one in {{ui:Compare with}} first.
2. Read the result under the list: how many objects were added, removed and changed, and a list of them. Click an item in the list to move the view to it.
3. On the drawing:
   - **green** objects were added,
   - **red** objects were removed (they are in the older version only),
   - **orange** objects changed: the new shape is solid and the old one dashed.
4. {{ui:Show on the drawing}} turns the colors off and on; {{ui:Clear the colors}} takes the result away. Closing the panel clears them too.

The list says what changed in a changed object: its text, that it moved, its shape, its layer, color, linetype or lineweight. Each sheet is compared on its own; the colors show on the sheet that is open.

:::note
A drawing has no lasting number for each object, so CadCraft matches objects by what they are: the same object on both sides is unchanged; an object of the same type and layer that lies within its own size of an old one is the same object, changed; whatever is left is added or removed. An object moved far from where it was shows as removed in one place and added in the other. A block reference counts the content of its block.
:::

## Clouds round changes

Under a compare's result, {{ui:Clouds round changes}} draws a rectangular revision cloud round what changed in the model or sheet that is open. Changes no further apart than {{ui:Gap}} share one cloud (the gap starts at five times the dimension text height times the dimension scale). Removed objects are clouded where they were, and a changed object's cloud holds both its old and its new place. The clouds go on layer `REV-CLOUD` (made in magenta if it is missing), with the arc length [REVCLOUD](topic:commands#revcloud) has now. The command line says how many were drawn, and one {{key:Mod+Z}} takes them all away.

## Compare with another file

Someone sends your drawing back: compare it with yours without opening it.

1. Type {{cmd:COMPAREFILE}} (or `DWGCOMPARE`), or open History and click {{ui:Compare with a file…}}, and pick a DWG or DXF.
2. Say which is older. The usual answer is already chosen: {{ui:The picked file is older}}.
3. The drawing turns gray where nothing changed. What is **only in this drawing** is **green**, what is **only in the other file** is **red**, and a changed object is **orange** (the newer shape solid, the older one dashed). A bar over the drawing gives the totals.
4. {{ui:Next}} and {{ui:Previous}} zoom to each change in the open model or sheet.
5. {{ui:Side by side}} shows the other file in a second pane with the same colors; pan or zoom in either pane and both move. That pane is read-only: a left click there picks nothing.
6. {{ui:Clouds round changes}} works as under a History compare (above). {{ui:List in words}} prints the changes as sentences and copies them.
7. {{ui:Close}} puts the colors and the panes back. The compare adds nothing to the drawing and is not an undo step; clouds you drew stay.

The totals count the model and every sheet. CadCraft reads the file you pick and compares it with your drawing as it would be saved now; it does not copy objects from one into the other.

## Common mistakes

- **"No copies yet."** Studio keeps a copy at each open and save of a drawing that has a file on this computer. A drawing opened from a browser tab, or never saved, has none.
- **The cloud list is missing.** It appears for a drawing opened from the cloud in Studio; a file opened from the disk is not a cloud drawing.
- **Everything looks changed.** Two versions saved by different programs write the same drawing in different ways (names of anonymous blocks, rounding). Compare versions saved by CadCraft.
