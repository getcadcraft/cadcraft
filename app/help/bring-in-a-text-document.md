---
title: Bring in a text document
summary: Open or drop a text document (.docx) and its text, headings, lists, tables and pictures come into the drawing as objects you can edit.
section: tasks
order: 141
keywords: docx, text document, import document, word processor, bring in text, DOCXIN, IMPORT, table, pictures, headings, numbered list, footnotes, headers
---

A text document (`.docx`) comes into the drawing as ordinary drawing objects: paragraph text, tables and pictures. Nothing stays linked to the file. This is in the 0.16 lab build.

## Steps

1. Drag the file onto the drawing and let go where the text should start. Or type {{cmd:IMPORT}} and press {{key:Enter}}, choose the file, and click the upper left corner after the window. {{ui:Open}} with a `.docx` file starts a new drawing with the text at 0,0.
2. The window shows what the file holds. Tick what to bring: text, tables, pictures, headers and footers, footnotes, text boxes. Headers, footnotes and text boxes are off until you tick them.
3. Type the {{ui:Body text height}}. Other sizes keep the proportions of the document. {{ui:Column width}} is filled in from the document's page at the same proportion; type another to change it.
4. Tick {{ui:One text object per paragraph}} for separate objects. Otherwise the paragraphs between two tables or pictures become one paragraph text. With page breaks in the file, {{ui:Pages side by side}} starts a new column at each.
5. Choose {{ui:OK}}. A message counts what came in and what was left out. One Undo removes all of it.

## What the objects are

- Headings are larger and bold, as the document's styles make them. Bold, italic, underline, strike-through, color and font are kept in [paragraph text](topic:format-paragraph-text).
- Bullets and list numbers are written as text in front of each line, with a hanging indent. They do not renumber when you edit.
- Justified paragraphs come in aligned left.
- A table becomes a CadCraft table with its merged cells and column widths. A cell has one look: mixed formatting inside a cell becomes the look of its first words. A table wider than the column is narrowed to it.
- Pictures come in at their size in the document, at the same proportion as the text. Cropped pictures come in whole.
- Tracked changes: inserted text is kept, deleted text is left out.
- Equations, charts, diagrams, embedded objects and comments are not brought in; the message counts them.
- A paragraph's own indents are kept when the text comes in. Editing the text in the box keeps only the first paragraph's indents.

A password protected document, an older `.doc` file, a damaged file and a file that is not a document are refused in words.

## Typed options

{{cmd:DOCXIN}} asks for the file, then takes the corner or one of: {{ui:Height}}, {{ui:Width}}, {{ui:Objects}} (one per paragraph), {{ui:Pages}} (side by side), {{ui:Text}}, {{ui:TAbles}}, {{ui:PIctures}}, {{ui:HEaders}}, {{ui:Footnotes}}, {{ui:teXtboxes}}. Each of the last eight switches on or off.
