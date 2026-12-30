---
title: Your own words for the interface
summary: A translation file in your support folder replaces labels and messages with your own words, ahead of the built-in language.
section: tasks
order: 50
keywords: translation, translate, own words, words.json, language file, rename menu, relabel, interface words, support folder, localization, wording
---

## What you will learn

How to change the words CadCraft shows, for your own wording or your company's terms, with a file in your support folder.

## Start from the words file

1. Open {{ui:Settings}} with the gear in the app bar and find {{ui:Support folder}}.
2. Click {{ui:Save words file}}. It writes `words.en.json` (the name carries the language in use) with every text the app has and what it reads now, one line each.
3. Delete every line you do not want to change, edit the others, and keep the braces at the start and end and a comma between lines.

A file that only renames the File group of the toolbar holds:

```
{ "toolbar.group.file": "Documents" }
```

## Put it to use

1. Name the file `words.json` to use it in every language, or `words.de.json` (German), `words.fr.json` (French) and so on for one language. When both files name a text, the language's file wins.
2. Put it in a folder, then click {{ui:Choose…}} under {{ui:Support folder}} and pick that folder.

The list shows each words file and how many texts it gave. Labels the page can change do so at once. Some change only after the page is loaded again: click {{ui:Reload the page}} (save your drawing first).

The texts are kept in this browser, so they are there at the next start before you allow the folder to be read again. Take the file out of the folder and let the folder be read again, or click {{ui:Forget}}, and the built-in words are back. When you edit a file, CadCraft notes that it changed and offers {{ui:Reload}}.

Nothing is sent anywhere: the file is read on your computer. Only your own folder is read for words, not the folder of a sheet set.

## Lines that are left out

A line that cannot be used is listed with the reason, and the rest still load:

- the app has no text with that name (texts of add-ons cannot be changed);
- the value is not text;
- the `{…}` placeholders differ from the built-in text: keep them as they are, you may move them in the sentence;
- a text that changes with a number must keep the same forms (`one`, `other` and so on);
- the text is longer than 2,000 characters, or empty;
- the text holds `<` or `&`.

## What does not change

- A label printed with the page that reads the same as several other texts changes only where CadCraft knows which one it is (the toolbar's groups and buttons, menus and dialogs the app builds itself). Elsewhere, give every text with those words the same new text.
- Command names typed at the command line stay as they are. With an interface language other than English, a command's translated name follows a changed button label after a reload.
