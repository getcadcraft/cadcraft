---
title: Set the font and size of text with text styles
summary: Make named text styles with a font, height, width and slant, set one current for new text, and change a style to change all the text that uses it.
section: tasks
order: 81
keywords: text style, style, STYLE, ST, TEXTSTYLE, -STYLE, font, text height, width factor, oblique, slant, change font, standard style, apply style, DDSTYLE, search fonts, find a font, font list
---

## What you'll do

Make a text style called `Notes` with its own font and height, use it for new text, and later change the style so every note that uses it changes at once.

## Steps

1. Type {{cmd:STYLE}} (`ST`) and press {{key:Enter}}, or click {{ui:Text style}} on the {{ui:Draw}} toolbar. The {{ui:Text style}} dialog lists the styles in the drawing. Every drawing has `Standard`.
2. Click {{ui:New…}}, type `Notes` as the name of the new style and click {{ui:OK}}. The status line says "Text style Notes made and set current."
3. Click {{ui:Font}} to open the font list and click a font; the section Find a font below says how to search it. Set {{ui:Height (0 = ask each time)}} to a number, such as `2.5`, so every new text gets that height. Leave it at `0` to be asked each time.
4. Set {{ui:Width factor}} and {{ui:Oblique angle (°)}} if you want narrower, wider or slanted letters. The sample line shows the result.
5. Click {{ui:Close}}. Draw text with {{cmd:TEXT}} or {{cmd:MTEXT}}: new text takes the current style.
6. To use a style you already made, open the dialog again, pick it in the list and click {{ui:Set current}}.
7. To put a style on text that is already drawn, select the text, open the dialog, pick the style and click {{ui:Apply to selected text}}.

## Find a font

The font list shows every font, whatever is set now. Common and computer fonts are written in their own face; built-in and SHX entries are not. The headings are: {{ui:Built-in}}, {{ui:SHX fonts in this drawing}} (only when you have loaded some), {{ui:Common fonts}} and {{ui:This computer}}.

The cursor is in the search box at the top when the list opens (the search box is new in the 0.14 lab build). Type part of a name: for example, `rom` leaves Times New Roman. A font stays when the letters appear anywhere in its name; capitals and accents do not matter, and a heading with no font left is hidden.

- {{key:Enter}} picks the first font left. With nothing typed it keeps the font in use.
- {{key:Down}} goes into the list, where {{key:Up}}, {{key:Down}} and {{key:Enter}} move and pick, and typing the first letters of a name jumps to it. {{key:Up}} from the first row goes back to the search box.
- {{key:Esc}} empties the search box. With the box empty it closes the list and changes nothing.
- When no name matches, the list says so. Press {{key:Enter}} to take what you typed into the {{ui:Other...}} box, then {{key:Enter}} again to use it as the font name.

The search box is empty each time the list opens. It searches the fonts in the list: in a browser that can read your fonts, click {{ui:Show my computer's fonts}} once and allow it to add them; CadCraft Studio lists them without asking. For any other name, choose {{ui:Other...}} and type it. There is no list of favorite or recent fonts.

## Change a style later

Change the font, height, width or slant of a style in the dialog and every text that uses it follows, in one undo step ({{key:Mod+Z}}). The status line says how many texts followed.

## Notes

- {{ui:Delete}} refuses `Standard`, and a style that text still uses: change that text to another style first.
- **Annotative** (tick in the dialog): text made in this style is annotative. Its height is then the size on paper: height 2.5 at the annotation scale 1:50 makes text 125 tall in a millimeter drawing, and `ANNOSCALE` 1:100 makes it 250. The tick is only the default for new text; Properties still has its own tick for each object. A mark **A** in the list shows annotative styles. Ticking it for a style that text already uses asks once whether to make that text annotative too (Yes = one undo step); unticking never changes any text.
- The styles are saved in the drawing's STYLE table, so DXF and DWG files keep them. The Annotative tick of a style is kept too: DXF 2000 to 2018 and DWG files carry it, and a drawing that arrives with annotative styles opens with the tick set. DXF R12 has no place for it, so saving in that format leaves the tick out and the save report says so (the flag on each dimension is still saved there; text loses its own).
- On the command line, `-STYLE` does the same with options (Current, New, Font, Height, Width, Oblique, Delete, List). A style's name instead of an option asks in a script's order: font, height, width factor, oblique angle, backwards, upside down and, for an `.shx` font, vertical. The style is made, or changed, and becomes the current one. `STYLE` in a LISP routine does the same.
- A font that is not on the computer reading the drawing is shown in another face.
- The paragraph text box ({{cmd:MTEXT}}) has the same font list in its formatting row.
