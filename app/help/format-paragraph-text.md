---
title: Format paragraph text
summary: Change the font, size, bold, italic, color and alignment of part of a note, and type degree, plus-minus and diameter signs, in the paragraph text box.
section: tasks
order: 82
keywords: mtext editor, paragraph text, format text, bold, italic, underline, strike-through, colour, color, font size, align, degree sign, plus-minus, diameter, textedit, ddedit, text box
---

## What you'll do

Write a note, make one word bold and red, change its size, add a degree sign, and finish.

## Steps

1. Type {{cmd:MTEXT}} and press {{key:Enter}}, or double-click an existing text, or type {{cmd:TEXTEDIT}} and pick it. The text box opens with a formatting row above it.
2. Type your note. {{key:Enter}} starts a new paragraph.
3. Select a word with the mouse or {{key:Shift+Right}}.
4. In the formatting row use {{ui:Font}} to open the font list (the same one as in the [text style](topic:text-styles) dialog: built-in, SHX fonts you loaded, common fonts, your computer's fonts, or {{ui:Other...}} for any name; in the 0.14 lab build you can type part of a name to [find it](topic:text-styles)) and pick the font (in the 0.15 lab build each row of this list writes the text in the box in that font, with the font's name beside it, up to 24 characters; with an empty box, and for SHX fonts, a row shows the name only), {{ui:Size}} for the size of the selection, and the buttons {{ui:Bold}}, {{ui:Italic}}, {{ui:Underline}} and {{ui:Strike-through}}, and {{ui:Color}} to pick a color. With nothing selected, {{ui:Size}} changes all of the text.
5. Use {{ui:Align left}}, {{ui:Center}} or {{ui:Align right}} for the alignment.
6. To type a symbol, put the cursor where it goes and click {{ui:Degree sign}}, {{ui:Plus-minus sign}} or {{ui:Diameter sign}}.
7. Click {{ui:OK}} or press {{key:Ctrl+Enter}} to save the text. {{ui:Cancel}} or {{key:Esc}} leaves it as it was.

## Notes

- The box also has {{ui:Height}}, {{ui:Line spacing}}, {{ui:Width}} (0 = no wrapping) and {{ui:Justify}}.
- The formatting is written as paragraph text codes together with the plain words, so find, snap, DXF and DWG keep working. Set the font of whole notes with a [text style](topic:text-styles).
- There are no bullet or numbered lists, tab ruler or justified paragraphs yet.
- Text of a whole document can be brought in with its headings and lists: see [Bring in a text document](topic:bring-in-a-text-document).
- Plotted PDFs set text in Helvetica.
