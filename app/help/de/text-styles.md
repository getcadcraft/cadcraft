---
title: Schrift und Größe von Text mit Textstilen festlegen
summary: Benannte Textstile mit Schrift, Höhe, Breite und Neigung erstellen, einen für neuen Text aktuell setzen und einen Stil ändern, um alle Texte zu ändern, die ihn verwenden.
keywords: Textstil, Stil, STYLE, ST, TEXTSTYLE, -STYLE, Schrift, Texthöhe, Breitenfaktor, Schräge, Neigung, Schrift ändern, Standardstil, Stil anwenden, DDSTYLE
from: ea5e8e87
---

## Was Sie tun

Sie erstellen einen Textstil namens `Notizen` mit eigener Schrift und Höhe, verwenden ihn für neuen Text und ändern den Stil später, sodass sich jede Notiz, die ihn verwendet, auf einmal ändert.

## Schritte

1. Geben Sie {{cmd:STYLE}} (`ST`) ein und drücken Sie {{key:Enter}}, oder klicken Sie auf {{ui:Textstil}} in der Symbolleiste {{ui:Zeichnen}}. Der Dialog {{ui:Textstil}} listet die Stile der Zeichnung. Jede Zeichnung hat `Standard`.
2. Klicken Sie auf {{ui:Neu…}}, tippen Sie `Notizen` als Namen des neuen Stils und klicken Sie auf {{ui:OK}}. Die Statuszeile sagt „Textstil Notizen erstellt und aktuell gesetzt.“.
3. Klicken Sie auf {{ui:Schrift}}, um die Liste der Schriften zu öffnen. Sie zeigt immer jede Schrift in ihrem eigenen Schnitt, unabhängig davon, was gerade gesetzt ist: {{ui:Eingebaut}}, {{ui:SHX-Schriften in dieser Zeichnung}} (nur wenn Sie welche geladen haben), {{ui:Gängige Schriften}} und {{ui:Dieser Computer}}. Klicken Sie eine Schrift an, oder verwenden Sie {{key:Down}}, {{key:Up}} und {{key:Enter}}, oder tippen Sie die ersten Buchstaben eines Namens, um dorthin zu springen. {{key:Esc}} schließt die Liste und ändert nichts. In einem Browser, der Ihre Schriften lesen kann, klicken Sie einmal auf {{ui:Schriften meines Computers anzeigen}} und erlauben Sie es; CadCraft Studio listet sie ohne Nachfrage. Für jeden anderen Namen wählen Sie {{ui:Andere…}} und tippen ihn. Setzen Sie {{ui:Höhe (0 = jedes Mal fragen)}} auf eine Zahl, etwa `2.5`, damit jeder neue Text diese Höhe bekommt. Lassen Sie sie auf `0`, um jedes Mal gefragt zu werden.
4. Setzen Sie {{ui:Breitenfaktor}} und {{ui:Neigungswinkel (°)}}, wenn Sie schmalere, breitere oder schräge Buchstaben wollen. Die Mustezeile zeigt das Ergebnis.
5. Klicken Sie auf {{ui:Schließen}}. Zeichnen Sie Text mit {{cmd:TEXT}} oder {{cmd:MTEXT}}: Neuer Text nimmt den aktuellen Stil.
6. Um einen Stil zu verwenden, den Sie schon erstellt haben, öffnen Sie den Dialog erneut, wählen Sie ihn in der Liste und klicken Sie auf {{ui:Als aktuell setzen}}.
7. Um einem schon gezeichneten Text einen Stil zu geben, wählen Sie den Text, öffnen Sie den Dialog, wählen Sie den Stil und klicken Sie auf {{ui:Auf gewählten Text anwenden}}.

## Einen Stil später ändern

Ändern Sie Schrift, Höhe, Breite oder Neigung eines Stils im Dialog, und jeder Text, der ihn verwendet, folgt in einem Rückgängig-Schritt ({{key:Mod+Z}}). Die Statuszeile sagt, wie viele Texte gefolgt sind.

## Hinweise

- {{ui:Löschen}} lehnt `Standard` ab und einen Stil, den noch Text verwendet: Ändern Sie diesen Text zuerst auf einen anderen Stil.
- Die Stile werden in der Tabelle STYLE der Zeichnung gespeichert, daher behalten DXF- und DWG-Dateien sie.
- In der Befehlszeile tut `-STYLE` dasselbe mit Optionen (Aktuell, Neu, Schrift, Höhe, Breite, Schräge, Löschen, Liste).
- Eine Schrift, die auf dem Computer, der die Zeichnung liest, nicht vorhanden ist, wird in einem anderen Schnitt angezeigt.
- Das Feld für Absatztext ({{cmd:MTEXT}}) hat dieselbe Schriftliste in seiner Formatierungsleiste.
