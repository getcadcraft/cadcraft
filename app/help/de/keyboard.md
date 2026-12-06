---
title: Tastatur und Maus
summary: Jede Taste, jede Mausaktion und jede Taste der Befehlszeile in der Zeichen-App CadCraft, so wie der Code sie behandelt.
keywords: Tastatur, Tastenkürzel, Tasten, Maus, Rad, Schwenken, Zoomen, Rechtsklick, mittlere Taste, F3, F7, F8, Strg, Befehlstaste, Hotkeys, Kopieren, Ausschneiden, Einfügen, Duplizieren, Zwischenablage, Alles wählen
from: 42bc8877
---

Die Tastenkürzel werden für Ihren Computer angezeigt. Auf einem Mac verwendet jedes {{key:Mod}}-Kürzel unten die Befehlstaste, und die Steuerungstaste funktioniert ebenfalls. Wie Tasten geschrieben werden und wie Sie die F-Tasten auf einem Mac verwenden, steht unter [Tasten, Mäuse und Trackpads](common:keys).

## Befehle eingeben

| Taste | Was sie tut |
|---|---|
| Ein Buchstabe, eine Ziffer oder ein Zeichen | Geht in die Befehlszeile, wo sich auch der Zeiger befindet, außer ein Feld in einem Panel hat den Cursor |
| {{key:Enter}} | Sendet, was Sie eingegeben haben. Bei einer leeren Eingabeaufforderung: wiederholt den letzten Befehl, beendet einen Befehl, schließt eine Auswahl ab oder übernimmt den Standardwert in `<…>` |
| {{key:Space}} | Dasselbe wie {{key:Enter}}, außer wenn CadCraft nach Text fragt (Text, Blocknamen, Bemaßungstext); dort tippt es ein Leerzeichen |
| {{key:Esc}} | Bricht den Befehl ab. Wenn kein Befehl läuft: bricht einen Griff-Verschiebung oder ein Auswahlfenster ab und hebt dann die Auswahl auf |
| {{key:Tab}} | Übernimmt den vorgeschlagenen Befehl, der rechts von der Befehlszeile erscheint. Wenn nichts eingegeben ist und der Zeiger über überlappenden Objekten steht: hebt dort das nächste hervor (klicken, um es zu wählen) |
| {{key:Up}} {{key:Down}} | Blättert durch die Zeilen, die Sie vorher eingegeben haben (die letzten 100) |

## Zeichnen und Bearbeiten

| Taste | Was sie tut |
|---|---|
| {{key:Mod+Z}} | Macht den letzten Befehl rückgängig |
| {{key:Alt+M}} | Öffnet das [Markierungsmenü](topic:marking-menu), wenn Sie es in den Einstellungen eingeschaltet haben |
| {{key:Mod+Y}} oder {{key:Mod+Shift+Z}} | Wiederholen |
| {{key:Mod+A}} | Wählt jedes Objekt, das Sie auf dem offenen Tab bearbeiten können ({{cmd:SELECTALL}}). Haben Sie etwas in der Befehlszeile eingegeben, wählt es stattdessen diesen Text |
| {{key:Delete}} | Löscht die gewählten Objekte ({{cmd:ERASE}}), außer Sie haben etwas in der Befehlszeile eingegeben |
| {{key:Backspace}} | Löscht die gewählten Objekte, wenn die Befehlszeile keinen Cursor hat; in der Befehlszeile löscht es, was Sie eingegeben haben |
| {{key:Esc}} | Wenn kein Befehl läuft: hebt die Auswahl auf ({{cmd:DESELECT}}) |
| {{key:Mod+S}} | Speichert eine Kopie im Format der Zeichnung (DWG oder DXF) |
| {{key:Mod+Shift+S}} | Speichern unter: DWG oder DXF wählen und dann eine Kopie speichern |
| {{key:Mod+O}} | Öffnet eine DWG oder DXF |
| {{key:Mod+P}} | In PDF plotten |

Rückgängig, Wiederholen, Alles wählen und Plotten tun nichts, solange ein Befehl läuft: Drücken Sie zuerst {{key:Esc}}.

## Kopieren, Ausschneiden und Einfügen

| Taste | Was sie tut |
|---|---|
| {{key:Mod+C}} | Kopiert die Auswahl in die Zwischenablage ({{cmd:COPYCLIP}}). Ist nichts gewählt, fragt CadCraft nach Objekten |
| {{key:Mod+X}} | Ausschneiden: kopiert die Auswahl und löscht sie dann ({{cmd:CUTCLIP}}) |
| {{key:Mod+V}} | Einfügen: Die Kopie folgt dem Cursor; klicken Sie oder geben Sie einen Punkt ein, um sie abzusetzen ({{cmd:PASTECLIP}}) |
| {{key:Mod+Shift+V}} | An gleicher Position einfügen: an den Koordinaten, von denen sie kopiert wurde ({{cmd:PASTEORIG}}) |
| {{key:Mod+D}} | Duplizieren: Eine Kopie der Auswahl wandert mit dem Zeiger; klicken Sie, um sie abzusetzen, {{key:Esc}} lässt nichts zurück ({{cmd:DUPLICATE}}) |

Dieselben Aktionen stehen in der Gruppe {{ui:Bearbeiten}} der Symbolleiste ({{ui:Kopieren}}, {{ui:Einfügen}}) und in ihrem Menü {{ui:Mehr}}. Während ein anderer Befehl läuft, beenden Sie ihn oder drücken Sie zuerst {{key:Esc}}; erneutes Drücken von {{key:Mod+V}} oder {{key:Mod+D}}, während eine Kopie dem Cursor folgt, beginnt von vorn. Wenn Sie etwas in der Befehlszeile eingegeben haben oder ein Befehl nach Text fragt, kopieren, ausschneiden und einfügen diese Tasten stattdessen diesen Text. Siehe [Kopieren, Einfügen und Duplizieren](topic:copy-paste).

## Schalter

| Taste | Schalter | Schaltfläche in der Statusleiste |
|---|---|---|
| {{key:F3}} | Objektfang ein oder aus | {{ui:Fang}} |
| {{key:F7}} | Raster ein oder aus | {{ui:Raster}} |
| {{key:F8}} | Ortho ein oder aus | {{ui:Ortho}} |
| {{key:F10}} | Polarverfolgung ein oder aus | {{ui:Polar}} |
| {{key:F11}} | Objektfangverfolgung ein oder aus | {{ui:Verfolgen}} |
| {{key:F12}} | Dynamische Eingabe ein oder aus | {{ui:Dyn}} |

:::mac
Auf einem Mac sind F3, F7 und F8 meist Mission Control und Medientasten. Halten Sie damit **fn** gedrückt oder schalten Sie die Standard-Funktionstasten in den Systemeinstellungen ein, wie unter [Tasten, Mäuse und Trackpads](common:keys) beschrieben. Die Schaltflächen der Statusleiste funktionieren immer.
:::

:::firefox
F7 in Firefox kann auch fragen, ob die Caret-Navigation eingeschaltet werden soll. Wählen Sie **Nein**, und verwenden Sie die Schaltfläche {{ui:Raster}}, falls es weiter fragt.
:::

## Hilfe

| Taste | Was sie tut |
|---|---|
| {{key:F1}} | Öffnet oder schließt diese Hilfe neben der Zeichnung. Sie funktioniert auch, während ein Befehl läuft, und erreicht nie die Befehlszeile. |
| {{key:Esc}} | Wenn der Cursor im Hilfe-Panel steht: löscht die Suche oder schließt das Panel |

Die Schaltfläche {{ui:Hilfe}} in der Leiste oben tut dasselbe wie {{key:F1}}. Während Sie im Suchfeld der Hilfe tippen, erreicht nichts die Befehlszeile. Klicken Sie auf die Zeichnung, um die Tasten wieder CadCraft zu geben; das Panel bleibt daneben offen.

:::mac
Auf einer Mac-Tastatur halten Sie **fn** gedrückt und drücken F1, oder klicken Sie auf {{ui:Hilfe}}.
:::

## Bildschirm

| Taste | Was sie tut |
|---|---|
| {{key:Ctrl+Shift+F}} | Wechselt zwischen normal, Vollbild und Vollbild mit ausgeblendeten Leisten. Dies verwendet auf jedem Computer die Steuerungstaste, auch auf dem Mac. |
| {{key:Left}} {{key:Right}} | Wenn ein Tab unter der Zeichnung den Fokus hat: der vorige oder nächste Tab |

Im Vollbild braucht der Browser vielleicht das erste {{key:Esc}}, um das Vollbild zu verlassen. Drücken Sie {{key:Esc}} erneut, um einen Befehl abzubrechen.

## Dialoge

| Taste | Was sie tut |
|---|---|
| {{key:Esc}} | Schließt den Dialog ({{ui:In PDF plotten}} oder eine Frage wie „Nicht gespeicherte Änderungen“, wo es {{ui:Abbrechen}} bedeutet) |
| {{key:Tab}} | Wechselt zwischen den Einstellungen und Schaltflächen des Dialogs |

Solange ein Dialog offen ist, sind die Tasten der Zeichnung aus.

## Felder im Panel

In einem Feld im rechten oder linken Panel:

| Taste | Was sie tut |
|---|---|
| {{key:Enter}} | Übernimmt den Wert und verlässt das Feld |
| {{key:Esc}} | Setzt den alten Wert zurück und verlässt das Feld |
| {{key:Tab}} | Übernimmt und wechselt zum nächsten Feld |

Solange ein Feld den Cursor hat, tippen Buchstaben dorthin und nicht in die Befehlszeile.

## Maus

| Aktion | Was sie tut |
|---|---|
| Klick | Wählt einen Punkt, wenn ein Befehl danach fragt; wählt ein Objekt, wenn er nach Objekten fragt; sonst wählt er ein Objekt oder einen Griff |
| Umschalt+Klick | Nimmt ein gewähltes Objekt aus der Auswahl (wenn {{ui:Objekte anklicken}} auf {{ui:Ersetzt die Auswahl}} in den [Einstellungen](topic:settings) steht, fügt es es hinzu). Beim Wählen eines Punkts: ignoriert für diesen Klick die Objektfänge |
| Klick auf leeren Raum, dann nochmals klicken | Ein Auswahlfenster: von links nach rechts ist es ein Fenster, von rechts nach links ein Kreuzfenster |
| Ziehen auf leerem Raum | Ein Lasso: Bewegen Sie zuerst nach rechts, ist es ein Fenster, zuerst nach links ein Kreuzfenster; {{key:Space}} während des Ziehens wechselt zwischen Fenster, Kreuzen und Zaun; {{key:Esc}} verwirft es (LASSOMODE 0 oder die Einstellungen machen es wieder zum Rechteck) |
| Ziehen durch Stücke bei STUTZEN oder DEHNEN | Stutzt (oder dehnt) jedes Stück, das der Pfad kreuzt; halten Sie {{key:Shift}} für den anderen Modus |
| Einen Griff ziehen | Verschiebt den Griff (oder klicken Sie den Griff an und dann die Stelle, wohin er soll) |
| Text doppelklicken | Wählt ihn und setzt den Cursor in sein Feld {{ui:Text}} im rechten Panel |
| Rechtsklick | Enter. Während eine Griff-Verschiebung oder ein Auswahlfenster läuft: bricht es ab |
| Mit der rechten Taste ziehen | Schwenkt |
| Rad | Zoomt hinein und heraus um das Fadenkreuz |
| Mit dem Rad (mittlere Taste) ziehen | Schwenkt |
| Doppelklick auf das Rad | Zoomt auf die ganze Zeichnung (Ausdehnung) |
| Eine DWG oder DXF auf die Zeichnung ziehen | Öffnet sie |

Auf einem Trackpad oder einem Touchscreen siehe [Maus, Trackpad und Touch](topic:mouse-trackpad-touch).

## Tasten, die der Browser behält

{{key:Mod+N}}, {{key:Mod+W}} und {{key:Mod+T}} gehören immer dem Browser. CadCraft verwendet sie nicht: Verwenden Sie {{ui:Neu}} oder geben Sie `NEW` für eine neue Zeichnung ein. Die Zwischenablage von CadCraft gehört CadCraft: {{key:Mod+C}} und {{key:Mod+V}} kopieren Objekte zwischen CadCraft-Zeichnungen und -Tabs, nicht zu oder von anderen Programmen.

:::mac
Wenn {{key:Mod+Y}} den Verlauf Ihres Browsers öffnet statt zu wiederholen, verwenden Sie {{key:Mod+Shift+Z}} oder die Schaltfläche {{ui:Wiederholen}}.
:::

## Wo Verschieben zu finden ist

Verschieben ist der Befehl `MOVE` (Taste {{key:M}}): Wählen Sie die Objekte, dann einen Basispunkt und einen zweiten Punkt oder einen eingegebenen Abstand. `ALIGN` und `DISTRIBUTE` gibt es ebenfalls. BimCraft verwendet dieselben Namen für dieselben Aufgaben bei Gebäudeelementen, aber dessen {{key:M}} ist Messen: Dort ist Verschieben {{key:Shift+M}}.
