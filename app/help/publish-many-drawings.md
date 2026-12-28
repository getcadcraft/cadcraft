---
title: Publish several drawings as one PDF
summary: List sheets from two drawings, add a link between them, save the list and publish one PDF with bookmarks, using the two sample drawings.
section: tasks
order: 131
keywords: publish, sheet list, dsd, batch publish, batch plot, many drawings, several drawings, one pdf, multiple files, bookmarks, links, hyperlink in pdf, drawing set, issue a set
---

## What you will make

One PDF of five sheets: four from the sample house and one from the sample as-built plan, with a bookmark for each and a link you can click from the first sheet to the last. You also keep the sheet list in a file, so you can publish the set again.

This is in the lab build. For the sheets of one drawing only, {{cmd:PUBLISH}} and {{key:Enter}} is enough: see [Plot to PDF](topic:plot-pdf#every-sheet-in-one-pdf). For a numbered set with filled title blocks, see [Sheet sets](topic:sheet-sets).

## Get the two drawings

1. Type {{cmd:SAMPLES}}, press {{key:Enter}} and open {{ui:Sample as-built (metric, from a scan)}}.
2. Press {{key:Mod+S}} and keep the file name `sample-asbuilt.dwg`. Remember where the file is.
3. Type {{cmd:SAMPLES}} again and open {{ui:Sample house (architectural, feet and inches)}}. It opens in a tab of its own, and stays the drawing in front for the rest of this example.

## Add a link

1. Click the {{ui:A-101 FLOOR PLAN}} sheet.
2. Type `TEXT`, then enter `13,22.6` for the start point, `0.5` for the height and `0` for the rotation. Type `SEE THE AS-BUILT PLAN`, press {{key:Enter}}, then press {{key:Enter}} again on the empty line.
3. Click the text to select it. In {{ui:Properties}}, type `#AB-101 AS-BUILT PLAN` in {{ui:Hyperlink}} and press {{key:Enter}}.

The part after `#` is the name of a sheet. In the PDF, the text becomes a link to that sheet. A web address in the same field opens the web page.

## List the sheets

1. Type {{cmd:PUBLISH}} and press {{key:Enter}}. The {{ui:Publish sheets}} list opens with the four sheets of the house.
2. Click {{ui:Add drawings…}} and choose `sample-asbuilt.dwg`.
3. Under {{ui:Sheets to add}}, leave `AB-101 AS-BUILT PLAN` ticked and click {{ui:Add these sheets}}. Five rows show {{ui:Found}}.

To change the order, drag a row. To change a sheet's name, type over it: the name is the bookmark in the PDF. Leave the names as they are for this example, because the link goes by name.

## Save the list and publish

1. Click {{ui:Save list…}}. You get a `.dsd` file.
2. Check that {{ui:Publish to}} is {{ui:One PDF}} and that {{ui:Bookmarks}} and {{ui:Links}} are ticked.
3. Click {{ui:Publish}}. The PDF downloads, and the history says how many sheets it has.

Open the PDF. Its bookmarks panel has one entry for each drawing with that drawing's sheets under it. Click the text on the first sheet: the reader goes to the as-built plan.

## Publish the set again

1. Open the house drawing, type {{cmd:PUBLISH}} and click {{ui:Load list…}}. Choose the `.dsd` file.
2. A browser cannot open the file paths a list holds, so drawings that are not open are named under the buttons. Click {{ui:Add drawings…}} and choose them, or click {{ui:Look in a folder…}} and choose their folder.
3. When every row shows {{ui:Found}}, click {{ui:Publish}}.

## Good to know

- Save a drawing you have changed before you add it from a file: the list reads the file you choose, not another open tab. The drawing in front is read as it is on screen.
- Title blocks of the other drawings are plotted as those drawings were saved. To fill them from one list of numbers and titles, use a [sheet set](topic:sheet-sets).
- A hyperlink inside a block definition is not carried into the PDF.
- {{ui:Publish to}} also makes {{ui:A PDF per sheet}}; several files come in a zip.
- Plot styles, line weights and page setups work as for one drawing: see [Plot to PDF](topic:plot-pdf#sheets-from-several-drawings).
