---
title: Objekte wählen
summary: Objekte einzeln, mit einem Fenster oder einem Kreuzfenster wählen, vor oder während eines Befehls, und Objekte wieder aus einer Auswahl nehmen.
keywords: wählen, Auswahl, Fenster, Kreuzfenster, Substantiv-Verb, anklicken, alle, letzter, vorheriger, Zaun, entfernen, hinzufügen, Tab, durchlaufen, überlappend, qselect, Schnellauswahl, Filter, ähnliche wählen, selectsimilar, Umschalt, Auswahl aufheben, ctrl+a, pickfirst
from: 47f88398
---

## Was Sie lernen

Wie Sie die Objekte wählen, mit denen ein Befehl arbeitet. CadCraft hat zwei Arten zu arbeiten, und beide sind gut:

- **Zuerst wählen, dann der Befehl** (Substantiv-Verb). Wählen Sie Objekte, dann tippen Sie `M` für Verschieben. Der Befehl übernimmt Ihre Auswahl und geht direkt zu seiner nächsten Frage.
- **Zuerst der Befehl, dann wählen** (Verb-Substantiv). Tippen Sie `M`; der Befehl fragt `Objekte wählen:`; Sie wählen und drücken dann {{key:Enter}}.

## Ein Objekt nach dem anderen wählen

1. Ohne laufenden Befehl klicken Sie eine Linie an. Sie wird hervorgehoben, und ihre Griffe (kleine Quadrate) erscheinen. Das rechte Panel zeigt ihre Eigenschaften.
2. Klicken Sie ein anderes Objekt an. Es kommt zur Auswahl hinzu.
3. Halten Sie {{key:Shift}} und klicken Sie ein gewähltes Objekt an. Es wird aus der Auswahl genommen.
4. Drücken Sie {{key:Esc}}. Nichts ist gewählt.

:::note
Wählt ein Klick eine ganze Zeichnung oder mehrere Objekte auf einmal, ist das Objekt ein Block oder ein Mitglied einer Gruppe. Die Statuszeile sagt, welches, und das rechte Panel bietet {{ui:Zerlegen}} (Block) oder {{ui:Gruppierung aufheben}} (Gruppe) an, um es aufzulösen. Siehe [Blöcke erstellen und einfügen](topic:blocks#when-one-click-selects-a-whole-drawing).
:::

## Fenster und Kreuzfenster

Klicken Sie einmal auf leeren Raum, bewegen Sie den Zeiger und klicken Sie erneut: ein Rechteck. Drücken und Ziehen zeichnet stattdessen ein Freihand-Lasso, mit denselben zwei Arten (siehe [Lasso-Auswahl](topic:lasso-selection); die Einstellungen können ein Ziehen das Rechteck zeichnen lassen). Welche Objekte Sie erhalten, hängt von der Richtung ab:

| Sie bewegen | Rahmen | Wählt |
|---|---|---|
| Von links nach rechts | Fenster | Nur Objekte, die **ganz innerhalb** des Rahmens liegen |
| Von rechts nach links | Kreuzfenster | Objekte innerhalb des Rahmens **und** Objekte, die er berührt |

1. Zeichnen Sie einige sich überschneidende Linien und Kreise.
2. Klicken Sie auf leeren Raum links von einigen Objekten, bewegen Sie sich nach rechts und klicken Sie erneut. Nur die vollständig innen liegenden Objekte werden gewählt.
3. Drücken Sie {{key:Esc}}.
4. Klicken Sie auf leeren Raum rechts, bewegen Sie sich nach links über einige Objekte und klicken Sie erneut. Alles, was der Rahmen berührt, wird gewählt.
5. Halten Sie {{key:Shift}} gedrückt und ziehen Sie einen Rahmen oder ein Lasso über einige gewählte Objekte. Sie kommen aus der Auswahl heraus.

## Zuerst wählen, dann einen Befehl ausführen

1. Wählen Sie zwei Kreise.
2. Geben Sie `M` ein und drücken Sie {{key:Enter}}.

Der Verlauf sagt `2 gefunden`, und die Eingabeaufforderung geht direkt zu `Basispunkt angeben`. Beenden Sie das Verschieben (siehe [Verschieben, Kopieren, Drehen, Skalieren und Spiegeln](topic:modify-objects)).

Wenn ein Befehl endet, wird die Auswahl aufgehoben, damit der nächste Befehl frisch beginnt.

Befehle, die so eine Auswahl nehmen: {{cmd:ERASE}}, {{cmd:MOVE}}, {{cmd:COPY}}, {{cmd:ROTATE}}, {{cmd:SCALE}}, {{cmd:MIRROR}}, {{cmd:EXPLODE}}, {{cmd:BLOCK}} und {{cmd:LIST}}. {{cmd:OFFSET}}, {{cmd:FILLET}} und {{cmd:CHAMFER}} fragen immer danach, Objekte einzeln zu wählen; {{cmd:TRIM}} und {{cmd:EXTEND}} nehmen einen Klick oder einen Pfad, den Sie durch die Stücke ziehen (siehe [Stutzen und Dehnen](topic:trim-and-extend)).

## Zuerst einen Befehl ausführen, dann wählen

1. Stellen Sie sicher, dass nichts gewählt ist ({{key:Esc}}).
2. Geben Sie `E` ein und drücken Sie {{key:Enter}}. Die Eingabeaufforderung lautet `Objekte wählen:`.
3. Klicken Sie Objekte an oder ziehen Sie Fenster und Kreuzfenster. Der Verlauf zählt jede Wahl (`1 gefunden`, `3 gefunden`).
4. Drücken Sie {{key:Enter}}, {{key:Space}} oder klicken Sie mit der rechten Taste, um das Wählen zu beenden.

Die Objekte werden gelöscht, und der Verlauf sagt, wie viele.

Bei einer Eingabeaufforderung `Objekte wählen:` können Sie außerdem eingeben:

- `ALL`, dann {{key:Enter}}: jedes Objekt, das Sie auf dem offenen Tab bearbeiten können.
- `L` (oder `LAST`), dann {{key:Enter}}: das zuletzt gezeichnete Objekt.
- `P` (Vorheriges): die Objekte, mit denen der letzte Befehl gearbeitet hat, falls sie noch da sind.
- `F` (Zaun): Klicken Sie oder tippen Sie Punkte entlang einer Linie; jedes Objekt, das die Linie kreuzt, wird hinzugefügt. Drücken Sie {{key:Enter}}, um den Zaun zu beenden; `U` nimmt seinen letzten Punkt zurück.
- `W` (Fenster) oder `C` (Kreuzfenster): zwei Ecken, in welcher Richtung Sie auch ziehen.
- `WP` (Fenster-Polygon) oder `CP` (Kreuzfenster-Polygon): Klicken Sie die Ecken eines Polygons mit beliebig vielen Seiten an, dann {{key:Enter}}, um es zu schließen; `U` nimmt die letzte Ecke zurück. `WP` fügt Objekte hinzu, die ganz im Polygon liegen, `CP` fügt Objekte hinzu, die darin liegen oder es berühren. Sie funktionieren an jeder Eingabeaufforderung `Objekte wählen:`. Bei {{cmd:STRETCH}} ist ein `CP` das Kreuzfenster-Polygon: Was darin liegt, bewegt sich, Linienenden und Scheitelpunkte darin bewegen sich, der Rest bleibt. <!-- ORS3.5 -->
- `R` (Entfernen): Ab jetzt nehmen Klicks, Fenster und Zäune Objekte **heraus**. Die Eingabeaufforderung lautet `Objekte entfernen:`. `A` (Hinzufügen) schaltet zurück.
- `?`: die Liste dieser Optionen im Verlauf.

Diese Optionen werden nicht in der Eingabeaufforderung angezeigt, wie in AutoCAD.

## Eines von mehreren übereinanderliegenden Objekten wählen

Wo Objekte sich überlappen oder berühren, nimmt ein Klick das nächstliegende. Um ein anderes zu bekommen:

1. Halten Sie den Zeiger ruhig an der Stelle.
2. Drücken Sie {{key:Tab}}. Das nächste Objekt dort wird hervorgehoben, und die Statusleiste sagt, welches es ist („2 von 3: Linie auf Layer Wände“).
3. Drücken Sie {{key:Tab}} erneut, bis das gewünschte hervorgehoben ist, dann klicken Sie, ohne den Zeiger zu bewegen.

Bewegen Sie den Zeiger, beginnt es von vorn. Das funktioniert ohne laufenden Befehl, bei `Objekte wählen:` und überall, wo ein Befehl nach einem einzelnen Objekt fragt.

In {{ui:Einstellungen}} kann das Durchlaufen der Auswahl auf {{ui:Liste am Zeiger}} gestellt werden (es ist nur {{key:Tab}}, bis Sie es ändern). Dann öffnet ein Klick, wo mehrere Objekte übereinanderliegen, außerdem eine kleine Liste am Zeiger, jede Zeile ein Objekt mit seinem Layer. Klicken Sie auf eine Zeile oder drücken Sie {{key:Tab}} oder die Pfeiltasten, um sie hinabzugehen, und {{key:Enter}}, um zu wählen; {{key:Esc}} schließt die Liste, ohne zu wählen. Die Zeile, auf der Sie stehen, wird in der Zeichnung hervorgehoben. <!-- ORS3.5 -->

## Nach einer Regel wählen: Schnellauswahl

{{cmd:QSELECT}} (`QS`, oder {{ui:Bearbeiten}} › {{ui:Mehr}} › {{ui:Schnellauswahl}}) wählt jedes Objekt, das einer Regel entspricht, etwa jeden Kreis mit einem Radius unter 50 oder jede Blockreferenz namens DOOR-900.

1. Öffnen Sie {{ui:Schnellauswahl}}.
2. Wählen Sie {{ui:Objekttyp}} (die Liste zählt jeden Typ), dann {{ui:Eigenschaft}}: {{ui:Layer}}, {{ui:Farbe}}, und bei einigen Typen {{ui:Länge}}, {{ui:Radius}}, {{ui:Fläche}}, {{ui:Texthöhe}}, {{ui:Textinhalt}}, {{ui:Blockname}} oder {{ui:Schraffurmuster}}.
3. Wählen Sie {{ui:Operator}} und {{ui:Wert}}. `*` passt mit Platzhaltern (`DOOR-*`); {{ui:Alle wählen}} nimmt jedes Objekt des Typs. Die Anzahl unten zeigt, wie viele passen, während Sie wählen.
4. {{ui:Anwenden}}: die Treffer einschließen oder alles andere. {{ui:Anwenden auf}} {{ui:Aktuelle Auswahl}} grenzt ein, was Sie gewählt hatten; {{ui:An aktuelle Auswahl anhängen}} fügt hinzu.
5. Klicken Sie auf {{ui:Wählen}}. Dann führen Sie den gewünschten Befehl aus: Er verwendet die Auswahl.

## Alle einer Art auf einmal wählen, mit einem Wort

Geben Sie {{cmd:SELLINE}}, {{cmd:SELCRV}}, {{cmd:SELDIM}}, {{cmd:SELTEXT}}, {{cmd:SELCOLOR}}, {{cmd:SELLAYER}} oder {{cmd:SELDUP}} ein (auch {{cmd:SELARC}}, {{cmd:SELCIRCLE}}, {{cmd:SELPOLY}}, {{cmd:SELHATCH}}, {{cmd:SELBLOCK}}, {{cmd:SELPOINT}}, {{cmd:SELALL}}, {{cmd:SELNONE}}, {{cmd:SELINVERT}}, {{cmd:SELLAST}}, {{cmd:SELPREV}}). Jedes fügt zur Auswahl hinzu und sagt, wie viele es hinzugefügt hat, sodass Sie sie verketten können: `SELTEXT` und dann `SELLINE` wählt den Text und die Linien. Sie stehen unter Bearbeiten und funktionieren in Skripten. <!-- ORS2.8 -->

## Ähnliche wählen

Wählen Sie ein oder mehrere Objekte und geben Sie {{cmd:SELECTSIMILAR}} (`SIM`) ein, oder wählen Sie {{ui:Bearbeiten}} › {{ui:Mehr}} › {{ui:Ähnliche wählen}}. Jedes Objekt desselben Typs auf demselben Layer und mit derselben Farbe wird gewählt; Blockreferenzen brauchen zusätzlich denselben Block, Schraffuren dasselbe Muster. Geben Sie `SE` bei ihrer Eingabeaufforderung `Objekte wählen` ein, um festzulegen, was übereinstimmen muss.

## Jetzt wählen, später verwenden

Geben Sie `SELECT` ein und drücken Sie {{key:Enter}}, wählen Sie Objekte auf eine der oben genannten Arten und drücken Sie {{key:Enter}}. Sie bleiben für den nächsten Befehl gewählt, und `P` wählt sie bei einer späteren Eingabeaufforderung `Objekte wählen:` erneut.

## Alles wählen

Ohne laufenden Befehl drücken Sie {{key:Mod+A}} oder wählen Sie {{ui:Alles wählen}} im Menü {{ui:Bearbeiten}} › {{ui:Mehr}} der Symbolleiste, um jedes Objekt zu wählen, das Sie auf dem offenen Tab bearbeiten können. Haben Sie etwas in der Befehlszeile eingegeben, wählt {{key:Mod+A}} stattdessen diesen Text: Drücken Sie zuerst {{key:Esc}}, um ihn zu leeren. Bei einer Eingabeaufforderung `Objekte wählen:` tippen Sie `ALL`. {{ui:Auswahl aufheben}} im selben Menü oder {{key:Esc}} hebt die Auswahl auf.

:::tip
Wenn Sie lieber möchten, dass jeder Klick die Auswahl ersetzt (und {{key:Shift}} sie ergänzt), stellen Sie {{ui:Objekte anklicken}} in den [Einstellungen von CadCraft](topic:settings) auf {{ui:Ersetzt die Auswahl}}.
:::

## Was sich nicht wählen lässt

- Objekte auf einem Layer, der **aus**, **eingefroren** oder **gesperrt** ist. Gesperrte Objekte bleiben sichtbar, und Sie können noch daran einrasten, aber Sie können sie nicht wählen oder ändern.
- Auf einem Blatt-Tab das Modell, das in einem Ansichtsfenster gezeigt wird. Sie wählen die eigenen Objekte des Blatts (das Schriftfeld, Notizen, die Rahmen der Ansichtsfenster). Um das Modell zu bearbeiten, gehen Sie auf den Tab {{ui:Modell}}.

## Schnell löschen

Wählen Sie Objekte und drücken Sie {{key:Delete}} (oder {{key:Backspace}}, wenn die Befehlszeile keinen Cursor hat). Auf einer Mac-Tastatur funktioniert die Taste mit der Beschriftung Delete, sobald Sie in die Zeichnung geklickt haben; solange die Befehlszeile den Cursor hat, drücken Sie fn und Delete zusammen. Das führt {{cmd:ERASE}} auf der Auswahl aus. Passiert nichts, haben Sie etwas in der Befehlszeile eingegeben: Drücken Sie {{key:Esc}} oder geben Sie stattdessen `E` ein und drücken Sie {{key:Enter}}.

## Häufige Fehler

- **Das Fenster hat zu wenig erwischt.** Sie haben von links nach rechts gezogen, was nur das vollständig Innenliegende nimmt. Ziehen Sie für ein Kreuzfenster von rechts nach links.
- **Ein Klick auf leeren Raum begann einen Rahmen.** Ein Klick auf leeren Raum beginnt ein Fenster; der zweite Klick beendet es. Drücken Sie {{key:Esc}} oder klicken Sie mit der rechten Taste, um es zu verwerfen.
- **Ein Klick auf leeren Raum hat die Auswahl aufgehoben.** Das tut er, außer Sie halten {{key:Shift}}. Um die Auswahl bei einem solchen Klick zu behalten und sie nur mit {{key:Esc}} zu leeren, stellen Sie {{ui:Klick auf eine leere Stelle}} auf {{ui:Behält die Auswahl}} in den [Einstellungen von CadCraft](topic:settings#clicking-an-empty-spot).
- **Der Befehl nahm Objekte, die Sie nicht meinten.** Es war noch etwas gewählt, als Sie ihn starteten. Drücken Sie vor einem Befehl {{key:Esc}}, um ohne Auswahl zu beginnen.
- **Nach einem Befehl ist nichts gewählt.** Das ist Absicht: Ein beendeter Befehl hebt die Auswahl auf.
