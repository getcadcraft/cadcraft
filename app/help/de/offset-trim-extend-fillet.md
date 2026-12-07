---
title: Wände versetzen, stutzen, dehnen, abrunden und fasen
summary: Mit Versetzen einzelne Linien zu doppelten Wänden machen, die Ecken mit Abrunden bereinigen und Linien mit Stutzen und Dehnen schneiden und verlängern.
keywords: versetzen, stutzen, dehnen, abrunden, fasen, Fase, trennen, Trennpunkt, verlängern, Wände, Ecke, schneiden, verlängern, parallel, Radius, bereinigen
from: 8c7372ab
---

## Was Sie erstellen

Einen kleinen Raum mit 200 dicken Wänden: Die Innenseite wird gezeichnet, die Außenseite versetzt, die Ecken werden bereinigt und eine Türöffnung durch eine Wand geschnitten.

## Die Innenseite zeichnen

1. Geben Sie `L` ein und drücken Sie {{key:Enter}}.
2. Geben Sie `0,0` ein und drücken Sie {{key:Enter}}.
3. Geben Sie `@5000,0` ein und drücken Sie {{key:Enter}}.
4. Geben Sie `@0,4000` ein und drücken Sie {{key:Enter}}.
5. Geben Sie `@-5000,0` ein und drücken Sie {{key:Enter}}.
6. Geben Sie `C` ein und drücken Sie {{key:Enter}}.
7. Klicken Sie auf {{ui:Alles}}.

Sie haben vier getrennte Linien. (Eine geschlossene Polylinie ließe sich in einem Zug versetzen; getrennte Linien zeigen, wie Abrunden die Ecken bereinigt.)

## Die Außenseite versetzen

1. Geben Sie `O` ein und drücken Sie {{key:Enter}}. Die Eingabeaufforderung lautet `Versatzabstand angeben [Durch] <Durch>:`.
2. Geben Sie `200` ein und drücken Sie {{key:Enter}}.
3. Klicken Sie bei `Zu versetzendes Objekt wählen` die untere Linie an.
4. Klicken Sie bei `Punkt auf der zu versetzenden Seite angeben` irgendwo darunter. Eine parallele Linie erscheint 200 darunter.
5. Klicken Sie die rechte Linie an, dann rechts davon.
6. Klicken Sie die obere Linie an, dann darüber.
7. Klicken Sie die linke Linie an, dann links davon.
8. Drücken Sie {{key:Enter}}, um den Befehl zu beenden.

Sie sollten vier äußere Linien sehen, jede so lang wie ihre innere Linie, sodass sich die äußeren Ecken nicht treffen.

:::tip
Drücken Sie bei der Abstandsfrage {{key:Enter}}, um den letzten Abstand erneut zu verwenden. Geben Sie `T` für Durch ein: Dann geht jede Kopie durch den Punkt, den Sie anklicken, in welchem Abstand auch immer das ist.
:::

{{cmd:OFFSET}} funktioniert an Linien, Bögen, Kreisen und Polylinien. Das Versetzen einer geschlossenen Polylinie versetzt den ganzen Umriss, Ecken eingeschlossen.

## Ein Schlitz oder ein Wandumriss in einem Schritt

Wenn Sie eine Mittellinie haben und den Umriss darum wollen, müssen Sie nicht zweimal versetzen und die Enden von Hand schließen.

1. Zeichnen Sie eine Linie (oder einen Bogen oder eine Polylinie).
2. Geben Sie `O` ein und drücken Sie {{key:Enter}}, tippen Sie die halbe Breite (zum Beispiel `5`) und drücken Sie {{key:Enter}}.
3. Geben Sie `B` ein und drücken Sie {{key:Enter}} (Beide Seiten: Ein), dann `C` und {{key:Enter}}, dann `R` für runde Enden oder `F` für flache Enden.
4. Klicken Sie die Linie an. Eine geschlossene Polylinie erscheint um sie herum: ein Schlitz mit runden Enden oder ein Rechteck mit flachen Enden. Eine Schraffur füllt sie, weil sie geschlossen ist.

Mit der Kappe auf `N` erhalten Sie die zwei parallelen Kopien und keine Enden. OFFSETGAPTYPE entscheidet weiterhin die Ecken einer Polylinie. Drücken Sie `B` erneut, um Beide Seiten auszuschalten und wieder die Seite zu wählen. Geschlossene Formen ergeben eine Kopie innen und eine außen. Splines und Ellipsen werden nicht versetzt.

## Die äußeren Ecken mit Abrunden bereinigen

{{cmd:FILLET}} verbindet zwei Linien an einer Ecke: Es stutzt oder verlängert beide, sodass sie sich treffen. Mit einem Radius von 0 ist die Ecke eckig.

1. Geben Sie `F` ein und drücken Sie {{key:Enter}}. Die Eingabeaufforderung lautet `Erste Linie wählen [Radius]:`.
2. Hat das letzte Abrunden einen Radius verwendet, geben Sie `R` ein, drücken Sie {{key:Enter}}, tippen Sie `0` und drücken Sie {{key:Enter}}.
3. Klicken Sie die äußere untere Linie nahe ihrem rechten Ende an.
4. Klicken Sie bei `Zweite Linie wählen` die äußere rechte Linie nahe ihrem unteren Ende an.

Die beiden Linien treffen sich nun in einer scharfen Ecke, und der Befehl endet.

5. Drücken Sie {{key:Enter}}, um {{cmd:FILLET}} zu wiederholen, und machen Sie die nächste Ecke.
6. Wiederholen Sie, bis alle vier äußeren Ecken zusammentreffen.

Klicken Sie jede Linie auf dem Teil an, den Sie **behalten** wollen. Bei einem Radius über 0 fügt Abrunden stattdessen einen Bogen zwischen den Linien ein.

:::tip
Geben Sie bei der ersten Eingabeaufforderung `M` ein, um alle vier Ecken in einem Zug zu machen, oder zeichnen Sie die Außenseite als eine geschlossene Polylinie und geben Sie `P` ein: Jede Ecke wird auf einmal gemacht. Halten Sie {{key:Shift}} beim Anklicken der zweiten Linie für eine scharfe Ecke, ohne den Radius zu ändern.
:::

## Eine Ecke mit Fase abschrägen

{{cmd:CHAMFER}} schneidet eine Ecke mit einer geraden Linie ab.

1. Geben Sie `CHA` ein und drücken Sie {{key:Enter}}.
2. Geben Sie `D` ein und drücken Sie {{key:Enter}}. Tippen Sie `300` und drücken Sie {{key:Enter}} für den ersten Abstand, dann {{key:Enter}}, um 300 auch für den zweiten zu verwenden.
3. Klicken Sie die innere obere Linie nahe ihrem linken Ende an, dann die innere linke Linie nahe ihrem oberen Ende.

Die Ecke wird entlang jeder Linie 300 zurückgeschnitten, und eine Schrägkante verbindet sie. Geben Sie `A` statt `D` ein, um eine Länge auf der ersten Linie und einen Winkel anzugeben.

## Eine Türöffnung mit Stutzen schneiden

Zeichnen Sie zuerst die zwei Türpfosten quer über die untere Wand, dann stutzen Sie die Wandlinien zwischen ihnen.

1. Geben Sie `L` ein und drücken Sie {{key:Enter}}.
2. Geben Sie `1000,200` ein und drücken Sie {{key:Enter}}.
3. Geben Sie `@0,-600` ein und drücken Sie {{key:Enter}}, dann noch einmal {{key:Enter}}.
4. Drücken Sie {{key:Enter}}, um {{cmd:LINE}} zu wiederholen.
5. Geben Sie `1900,200` ein und drücken Sie {{key:Enter}}.
6. Geben Sie `@0,-600` ein und drücken Sie {{key:Enter}}, dann noch einmal {{key:Enter}}.

Sie haben nun zwei kurze Linien, die die untere Wand im Abstand von 900 kreuzen.

7. Geben Sie `TR` ein und drücken Sie {{key:Enter}}. Der Verlauf sagt `Aktuelle Einstellungen: Schnellmodus, Kanten: Nicht verlängern`.
8. Klicken Sie die innere untere Linie zwischen den beiden Pfosten an. Das Stück verschwindet. (Verweilen Sie vorher mit dem Zeiger darauf: Das Stück, das entfernt wird, wird grau und gestrichelt.)
9. Klicken Sie die äußere untere Linie zwischen den beiden Pfosten an. Auch dieses Stück verschwindet.
10. Klicken Sie den Teil jedes Pfostens an, der über die Wand hinausragt, und den Teil darunter.
11. Drücken Sie {{key:Enter}}, um den Befehl zu beenden.

Sie sollten eine 900 breite Öffnung in der unteren Wand sehen, wobei die Pfosten die Wandenden schließen.

Im Schnellmodus (Standard) fragt Stutzen nicht zuerst nach Schneidekanten: Jedes sichtbare Objekt ist eine Schneidekante. Wählen Sie das Stück, das verschwinden soll, oder ziehen Sie einen Pfad durch mehrere Stücke, um sie alle auf einmal zu stutzen. Geben Sie `U` ein und drücken Sie {{key:Enter}}, um die letzte Auswahl oder den letzten Zug zurückzuholen, ohne den Befehl zu verlassen. Zaun, Kreuzen, gewählte Kanten und {{key:Shift}} zum Dehnen stehen unter [Stutzen und Dehnen](topic:trim-and-extend).

## Eine Linie bis zu einer anderen dehnen

{{cmd:EXTEND}} verlängert ein Linien-, Bogen- oder Polylinienende, bis es das nächste Objekt in dieser Richtung trifft.

1. Geben Sie `L` ein und drücken Sie {{key:Enter}}.
2. Geben Sie `1000,2000` ein und drücken Sie {{key:Enter}}.
3. Geben Sie `@2000,0` ein und drücken Sie {{key:Enter}}, dann noch einmal {{key:Enter}}. Die Linie endet 2000 vor der rechten Wand.
4. Geben Sie `EX` ein und drücken Sie {{key:Enter}}.
5. Klicken Sie die neue Linie nahe ihrem rechten Ende an.
6. Drücken Sie {{key:Enter}}, um den Befehl zu beenden.

Die Linie läuft nun bis zur inneren Fläche der rechten Wand. Jedes sichtbare Objekt ist eine Begrenzung; wählen Sie nahe dem Ende, das wachsen soll. Innerhalb von {{cmd:TRIM}} tut {{key:Shift}}+Klick dasselbe.

## Trennen und verlängern

{{cmd:BREAK}} (`BR`, oder {{ui:Ändern}} › {{ui:Mehr}} › {{ui:Trennen}}) schneidet eine Lücke ohne Schneidekante: Klicken Sie das Objekt dort an, wo die Lücke beginnt (dieser Klick ist der erste Punkt), dann dort, wo sie endet. Bei einem Kreis geht der Teil gegen den Uhrzeigersinn vom ersten bis zum zweiten Punkt. `F` bei der zweiten Frage lässt Sie den ersten Punkt erneut geben, und {{cmd:BREAKATPOINT}} teilt ein Objekt an einem Punkt in zwei, ohne Lücke.

{{cmd:LENGTHEN}} (`LEN`) ändert eine Länge an einem Ende:

1. Geben Sie `LEN` ein und drücken Sie {{key:Enter}}. Klicken Sie eine Linie an, nahe dem Ende, das sich bewegen soll: Ihre aktuelle Länge wird angezeigt, und Sie werden nach der neuen Gesamtlänge gefragt. Tippen Sie sie (kleiner zum Kürzen, größer zum Verlängern) und drücken Sie {{key:Enter}}; das angeklickte Ende bewegt sich, das andere bleibt. {{key:Enter}} allein behält die Länge.
2. Oder wählen Sie die Art: `DE` (Differenz: ein Betrag zum Hinzufügen, negativ zum Abziehen; `A` für den Winkel eines Bogens), `P` (Prozent: 50 halbiert sie), `T` (Gesamt: die Länge, die sie haben soll) oder `DY` (Dynamisch: das Ende ziehen).
3. Klicken Sie jedes Objekt nahe dem Ende an, das sich bewegen soll. Die Eingabeaufforderung nennt die Art und ihren Betrag (`Gesamt 1200`); tippen Sie dort `DE`, `P`, `T` oder `DY`, um sie zu ändern. `U` nimmt das letzte zurück; {{key:Enter}} beendet.

Linien, Bögen und offene Polylinien (ihr Endsegment) können verlängert werden.

## Häufige Fehler

- **Eine ganze Linie verschwand.** Nichts kreuzte sie, daher hat der Schnellmodus sie gelöscht. Tippen Sie `U`, um sie zurückzuholen; prüfen Sie, dass die schneidende Linie sie wirklich kreuzt (zoomen Sie hinein), und dass sie nicht auf einem Layer liegt, der aus ist.
- **„Keine Begrenzung in dieser Richtung.“** Dehnen fand nichts, worauf es treffen kann. Wählen Sie näher am Ende, das wachsen soll.
- **„Radius ist zu groß.“** Der Bogen würde über das Ende einer der Linien hinauslaufen. Verwenden Sie einen kleineren Radius.
- **„Nur das erste oder letzte Segment einer offenen Polylinie kann zurückgeschnitten werden.“** Wählen Sie zwei nebeneinanderliegende Segmente der Polylinie oder tippen Sie `P`, um jede Ecke davon abzurunden.
- **Das Versetzen ging auf die falsche Seite.** Die Seite ist dort, wo Sie nach dem Wählen des Objekts klicken. Machen Sie mit {{key:Mod+Z}} rückgängig und klicken Sie auf die andere Seite.
- **„Zu weit versetzen nicht möglich.“** Der Versatz würde den Bogen, Kreis oder die Polylinie umstülpen. Verwenden Sie einen kleineren Abstand.
