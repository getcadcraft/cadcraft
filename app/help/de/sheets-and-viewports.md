---
title: Ein Blatt mit Schriftfeld und Ansichtsfenstern einrichten
summary: Ein Blatt (Layout) mit Rahmen und Schriftfeld erstellen, den Maßstab des Ansichtsfensters setzen, ein zweites Ansichtsfenster für ein Detail hinzufügen und das Schriftfeld ausfüllen.
keywords: Rest ausblenden, Rest verblassen, Rest verbergen, andere Ansichtsfenster abdunkeln, refedit verblassen, Layout kopieren, Layout verschieben, Layout-Tabs neu ordnen, Layout umbenennen, Layout löschen, Blatt duplizieren, -layout, layout, Blatt, Papierbereich, Ansichtsfenster, mview, vpview, makeviewport, mkvp, Ansichtsfenster erstellen, Rechteck, Rechtsklick, Schriftfeld, Maßstab, Papiergröße, Rahmen, vports, Plotmaßstab, mspace, pspace, Modellbereich, in Ansichtsfenster wechseln, Ansichtsfenster doppelklicken
from: ad305048
---

## Was Sie erstellen

Ein Blatt A3 mit Schriftfeld, der ganze Grundriss in einem Ansichtsfenster im Maßstab 1:100 und ein zweites Ansichtsfenster, das eine Ecke im Maßstab 1:20 zeigt.

## Modell und Blätter

Sie zeichnen das Gebäude auf dem Tab {{ui:Modell}} in voller Größe: Eine 6 m lange Wand ist 6000 Einheiten lang in Millimetern. Ein **Blatt** (ein Layout) ist ein Stück Papier, in Millimetern oder Zoll gemessen. Ein **Ansichtsfenster** ist ein Fenster im Blatt, das das Modell in einem Maßstab zeigt.

## Bevor Sie beginnen

1. Öffnen oder zeichnen Sie einen Grundriss auf dem Tab {{ui:Modell}}.
2. Drücken Sie {{key:Esc}}, damit nichts gewählt ist.
3. Setzen Sie in den {{ui:Aktuellen Einstellungen}} die {{ui:Einheiten}} auf die Einheit, in der Sie gezeichnet haben, zum Beispiel {{ui:Millimeter}}.

Die Einheiten sind wichtig: Ein Ansichtsfenster-Maßstab wie 1:100 bedeutet, dass ein Millimeter auf dem Papier 100 wirkliche Millimeter zeigt, daher muss CadCraft wissen, was eine Zeicheneinheit ist. Eine Zeichnung, die als {{ui:Ohne Einheit}} belassen wird, gilt in der Einheit des Papiers (Millimeter auf ISO-Papier, Zoll auf US-Papier).

## Das Blatt erstellen

1. Klicken Sie auf die Schaltfläche {{ui:+}} rechts neben den Tabs unter der Zeichnung, oder geben Sie `LAYOUT` ein und drücken Sie {{key:Enter}}, oder klicken Sie auf {{ui:Neues Blatt}}.

Ein neuer Tab, `Layout1`, öffnet sich. Sie sollten ein Blatt auf einem dunkleren Tisch sehen: einen Rahmen, ein Schriftfeld in der unteren rechten Ecke und ein Ansichtsfenster darüber, das das ganze Modell im größten Standardmaßstab zeigt, der passt. Der Verlauf nennt das Papier: ISO A3 für metrische und Zeichnungen ohne Einheit, Tabloid (ANSI B) für Zeichnungen in Zoll oder Fuß.

2. Klicken Sie auf {{ui:Alles}}, um das Blatt auf den Bildschirm einzupassen.

## Das Papier wählen

1. Drücken Sie {{key:Esc}}, damit nichts gewählt ist. Die Überschrift des rechten Panels lautet „Blatt: Layout1“.
2. Tippen Sie unter {{ui:Name}} `A-101 Grundriss` und drücken Sie {{key:Enter}}. Der Tab wird umbenannt.
3. Wählen Sie unter {{ui:Papier}} eine Größe.
4. Wählen Sie unter {{ui:Ausrichtung}} {{ui:Querformat}} oder {{ui:Hochformat}}.

:::warning
Das Ändern des Papiers verschiebt oder skaliert nichts, was schon auf dem Blatt liegt. Prüfen Sie danach, ob Rahmen, Schriftfeld und Ansichtsfenster noch passen, und verschieben oder ändern Sie sie mit den Griffen. Der Wechsel zwischen Millimeter- und Zollpapier behält die Zahlen, daher ändert sich alles in der Größe: Die Statuszeile warnt Sie davor.
:::

## Den Maßstab des Ansichtsfensters setzen

1. Klicken Sie auf den Rahmen des Ansichtsfensters (seine Kante). Die Überschrift des Panels lautet „Ansichtsfenster“.
2. Wählen Sie unter {{ui:Maßstab}} `1:100`.

Das Modell im Ansichtsfenster wird im Maßstab 1:100 neu gezeichnet, an seiner Stelle zentriert. Die Liste bietet metrische Maßstäbe von 10:1 bis 1:10000; Zeichnungen in Zoll oder Fuß bekommen außerdem Architekturmaßstäbe (1/4" = 1'-0" und ähnlich) und technische Maßstäbe (1" = 20' und ähnlich). {{ui:Ganzes Modell einpassen}} setzt einen genauen, nicht standardmäßigen Maßstab, der alles passt.

3. Ist der Grundriss nicht mehr zentriert, ändern Sie {{ui:X}} und {{ui:Y}} unter {{ui:Ansichtsmitte (Modell)}} im rechten Panel: Sie sind der Modellpunkt, der in der Mitte des Ansichtsfensters gezeigt wird.

## Einen Teil des Modells in einem Ansichtsfenster zeigen

1. Wählen Sie das Ansichtsfenster und klicken Sie im rechten Panel auf {{ui:Fenster im Modell wählen…}} (oder geben Sie `VPVIEW` ein und drücken Sie {{key:Enter}}).
2. CadCraft wechselt auf den Tab {{ui:Modell}}. Klicken Sie eine Ecke des Bereichs an, der gezeigt werden soll.
3. Klicken Sie die gegenüberliegende Ecke an.

Sie sind zurück auf dem Blatt, und das Ansichtsfenster zeigt diesen Bereich im größten Standardmaßstab, der passt; der Verlauf sagt, welcher. {{ui:Ganzes Modell zeigen}} geht zurück zum ganzen Grundriss in einem Standardmaßstab.

## Ein Ansichtsfenster aus einem Rechteck im Modell machen

Wenn Sie wissen, was Sie zeigen wollen, beginnen Sie im Modell.

1. Zeichnen Sie auf dem Tab {{ui:Modell}} ein Rechteck um den Teil, der gezeigt werden soll (`REC`).
2. Klicken Sie das Rechteck mit der rechten Taste an und wählen Sie {{ui:Ansichtsfenster erstellen}}, oder wählen Sie es und geben Sie `MAKEVIEWPORT` (`MKVP`) ein. Ohne Auswahl fragt der Befehl stattdessen nach zwei Ecken, oder `O`, um ein Objekt zu wählen.
3. Tippen Sie den Namen oder die Nummer des Blatts oder `Neu` für ein neues Blatt. Ein neues Blatt kommt mit seinem Rahmen und Schriftfeld und nur diesem Ansichtsfenster.
4. Tippen Sie den Maßstab, zum Beispiel `1:50`. {{key:Enter}} nimmt den größten Standardmaßstab, bei dem das Rechteck auf das Blatt passt.
5. Auf einem vorhandenen Blatt klicken Sie, wo die Mitte des Ansichtsfensters hinsoll, oder drücken Sie {{key:Enter}}, um es zu zentrieren. Das Ansichtsfenster eines neuen Blatts ist zentriert; verschieben Sie es mit seinem Griff.

Das Ansichtsfenster hat genau die Größe des Rechtecks in diesem Maßstab und zeigt genau dieses Fenster, sodass nichts außerhalb des Rechtecks erscheint. Ist es größer als der Zeichenbereich des Blatts, sagt der Verlauf es: Vergrößern Sie den Rahmen oder wählen Sie einen kleineren Maßstab. Ein Rückgängig nimmt das Ansichtsfenster (und ein neues Blatt) wieder weg. {{cmd:VPVIEW}} macht das Gegenteil: Es richtet ein Ansichtsfenster aus, das schon auf einem Blatt liegt.

## Ein zweites Ansichtsfenster für ein Detail hinzufügen

1. Schaffen Sie Platz auf dem Blatt: Wählen Sie das erste Ansichtsfenster und ziehen Sie einen Eckgriff, um es zu verkleinern.
2. Geben Sie `MV` ein und drücken Sie {{key:Enter}}, oder klicken Sie in der Gruppe Blätter auf {{ui:Ansichtsfenster}}.
3. Klicken Sie eine Ecke des neuen Ansichtsfensters auf dem Blatt an.
4. Klicken Sie die gegenüberliegende Ecke an.

Das neue Ansichtsfenster zeigt das ganze Modell. Der Verlauf nennt seinen Maßstab.

5. Klicken Sie auf den Rahmen des neuen Ansichtsfensters.
6. Klicken Sie {{ui:Fenster im Modell wählen…}} und wählen Sie einen kleinen Bereich um eine Ecke des Grundrisses.
7. Wählen Sie unter {{ui:Maßstab}} `1:20`.

Die Rahmen der Ansichtsfenster liegen auf dem Layer `Ansichtsfenster`, der so gesetzt ist, dass er nicht plottet: Die Rahmen erscheinen auf dem Bildschirm, aber nicht in der PDF.

## Das Schriftfeld ausfüllen

Das Schriftfeld besteht aus gewöhnlichen Linien und Text auf dem Layer `Schriftfeld`. Es beginnt mit dem Zeichnungsnamen, dem Maßstab des ersten Ansichtsfensters, dem heutigen Datum und der Blattnummer.

1. Doppelklicken Sie den großen Titeltext. Ein Bearbeitungsfeld öffnet sich darüber.
2. Tippen Sie den Titel des Blatts.
3. Klicken Sie auf {{ui:OK}} oder drücken Sie {{key:Mod+Enter}}.

Tun Sie dasselbe für die anderen Felder. Verwenden Sie {{cmd:TEXT}}, um in die leere Zelle „GEZEICHNET“ zu schreiben. Der Text SCALE aktualisiert sich nicht von selbst, wenn Sie den Maßstab eines Ansichtsfensters ändern: Bearbeiten Sie ihn von Hand.

## Auf dem Blatt zeichnen

Alles, was Sie auf einem Blatt-Tab zeichnen, liegt auf dem Papier, in Papiereinheiten: Text mit einer Höhe von 3,5 ist auf einem ISO-Blatt 3,5 mm hoch. Notizen, Nordpfeile und Blattrahmen gehören hierher.

Um den Grundriss selbst zu ändern, gehen Sie auf den Tab {{ui:Modell}} oder arbeiten Sie durch ein Ansichtsfenster (nächster Abschnitt); jedes Ansichtsfenster zeigt die Änderung.

## Am Modell durch ein Ansichtsfenster arbeiten

1. Doppelklicken Sie innerhalb eines Ansichtsfensters, abseits des Rahmens. Oder geben Sie `MS` ein und drücken Sie {{key:Enter}}: Bei einem Ansichtsfenster auf dem Blatt geht es direkt hinein; bei mehreren klicken Sie in das gewünschte.

Der Rahmen wird dicker gezeichnet, der Verlauf sagt, dass Sie darin sind, und der Tab des Blatts bleibt gewählt. Alles, was Sie jetzt zeichnen oder ändern, liegt im Modell, in Modelleinheiten, wie auf dem Tab {{ui:Modell}}: Eine Linie, die in einem Ansichtsfenster im Maßstab 1:100 gezeichnet wird, ist in wirklichen Millimetern. Layer, die in diesem Ansichtsfenster eingefroren sind, können hier nicht gewählt werden.

2. Drehen Sie am Rad oder ziehen Sie mit der mittleren Taste, um zu zoomen und zu schwenken, was das Ansichtsfenster zeigt. Das Blatt bleibt, wo es ist.
3. Doppelklicken Sie irgendwo außerhalb des Rahmens oder geben Sie `PS` ein und drücken Sie {{key:Enter}}.

Sie sind zurück auf dem Blatt. Das Ansichtsfenster behält die Ansicht, mit der Sie es verlassen haben; {{key:Mod+Z}} stellt die alte Ansicht in einem Schritt wieder her. Ein Klick auf einen beliebigen Tab unter der Zeichnung verlässt ebenfalls das Ansichtsfenster.

:::note
Ein Ansichtsfenster, dessen Anzeige gesperrt ist ({{ui:Anzeige gesperrt}} in den Eigenschaften), behält seine Ansicht: Darin bewegen Schwenken und Zoomen stattdessen das ganze Blatt. Ein ausgeschaltetes Ansichtsfenster lässt sich nicht betreten.
:::

### Den Rest des Blatts verblassen oder ausblenden

Während Sie in einem Ansichtsfenster sind, können das Schriftfeld, die Notizen und die anderen Ansichtsfenster blass oder verschwunden sein, sodass Sie nur sehen, woran Sie arbeiten. Die Leiste oben sagt, dass Sie darin arbeiten, und hat drei Schaltflächen: {{ui:Zeigen}} (wie es immer war), {{ui:Verblassen}} und {{ui:Ausblenden}}. Verwenden Sie die Pfeiltasten, um zwischen ihnen zu wechseln. Ihr eigenes Ansichtsfenster und das Papier bleiben.

Geben Sie {{cmd:EDITFADE}} ein, um den Zustand zu sehen, oder {{cmd:EDITFADE}} `80`, um den Rest um 80 Prozent zu verblassen (5 bis 90). Einstellungen › CadCraft › {{ui:Der Rest beim Arbeiten darin}} setzt dieselbe Wahl und den Betrag, und {{ui:Zurücksetzen}} stellt die Standardwerte wieder her. Die Wahl wird für Sie gehalten, nicht in der Zeichnung gespeichert.

Dieselbe Wahl gilt, wenn Sie einen Block dort bearbeiten, wo er sitzt ({{cmd:REFEDIT}}). Mit {{ui:Ausblenden}} werden Objekte außerhalb des Blocks nicht gezeichnet und können nicht gefangen werden. Plots, PDF- und Bildexporte sowie Vorschaubilder werden nie verblasst oder ausgeblendet.

## Ein Ansichtsfenster mit seinem Namen beschriften

Ein Ansichtstitel unter einem Ansichtsfenster kann den Namen der Ansicht des Ansichtsfensters zeigen und ihm folgen:

1. Geben Sie der Ansicht einen Namen: Wählen Sie den Rahmen des Ansichtsfensters und tragen Sie {{ui:Ansichtsname}} in den Eigenschaften ein — oder speichern Sie die Ansicht auf dem Tab {{ui:Modell}} mit {{cmd:NAMEDVIEW}} und geben Sie bei gewähltem Ansichtsfenster `VPVIEW`, `V` und den Namen der Ansicht ein: Das Ansichtsfenster zeigt diese Ansicht und übernimmt ihren Namen.
2. Geben Sie `VIEWLABEL` (`VL`) ein und drücken Sie {{key:Enter}}, dann klicken Sie, wo die Beschriftung hinsoll ({{key:Enter}} setzt sie unter die untere linke Ecke des Ansichtsfensters).

Ändert sich der Ansichtsname, ändert sich die Beschriftung mit ihm, im selben Rückgängig-Schritt.

## Einen Layer in einem Ansichtsfenster einfrieren

Um einen Layer in einem Ansichtsfenster auszublenden, in den anderen aber nicht (zum Beispiel Möbel in einem Detail):

1. Wählen Sie den Rahmen des Ansichtsfensters oder arbeiten Sie darin (Doppelklick).

Das Panel {{ui:Layer}} bekommt auf jeder Zeile eine weitere Schaltfläche, und eine Zeile darüber in der Liste sagt es.

2. Klicken Sie auf diese Schaltfläche in der Zeile des Layers.

Der Layer verschwindet nur in diesem Ansichtsfenster. Klicken Sie erneut, um ihn aufzutauen; {{key:Mod+Z}} macht beides rückgängig. Für mehrere Layer oder Ansichtsfenster auf einmal geben Sie `VPLAYER` ein: `F` (Einfrieren) oder `T` (Auftauen), die Layernamen (`A-*` nimmt jeden Layer, der mit A- beginnt), dann `C` (Aktuell), `A` (Alle) oder `S` (Wählen). `VPLAYER` `V` (Vpvisdflt) wählt Layer, in denen neue Ansichtsfenster eingefroren beginnen.

## Weitere Blätter

Jedes {{ui:+}} fügt ein weiteres Blatt hinzu (`Layout2`, `Layout3` …) mit der nächsten Blattnummer.

## Ein Blatt kopieren, umbenennen, löschen oder verschieben

Klicken Sie mit der rechten Taste auf den Tab eines Blatts unter der Zeichnung. Das Menü hat:

- {{ui:Dieses Blatt kopieren}}: ein Duplikat mit seinem Schriftfeld, seinen Ansichtsfenstern (Maßstab, Ansicht und eingefrorene Layer), Notizen und Papier, direkt hinter dem Original platziert und geöffnet. Es heißt `Name (2)`; benennen Sie es als Nächstes um.
- {{ui:Umbenennen}}: Der Tab wird zu einem Feld. Tippen Sie den neuen Namen und drücken Sie {{key:Enter}} ({{key:Esc}} behält den alten). Ein Name darf nicht leer sein, nicht `Modell` und nicht der eines anderen Blatts.
- {{ui:Dieses Blatt löschen}}: Es geht ohne Nachfrage; {{key:Mod+Z}} bringt es zurück.
- {{ui:An den Anfang verschieben}}, {{ui:Nach links verschieben}}, {{ui:Nach rechts verschieben}}, {{ui:An das Ende verschieben}}: ändern die Reihenfolge der Tabs.

Sie können einen Tab auch an eine neue Stelle ziehen: Eine Leiste zeigt, auf welcher Seite des anderen Tabs er landet. Die Reihenfolge der Tabs ist die Reihenfolge, in der {{cmd:PUBLISH}} die Blätter in die PDF setzt.

Über die Befehlszeile geben Sie `-LAYOUT` ein und drücken {{key:Enter}}, dann wählen Sie eine Option: `New` (Neu), `Copy` (Kopieren), `Delete` (Löschen), `Rename` (Umbenennen), `Move` (Verschieben, an eine Stellennummer, oder `Start` oder `End`), `Set` (ein Blatt nach Namen öffnen) oder `?` (die Blätter auflisten). `LAYOUT` allein erstellt weiterhin nur ein neues Blatt. Sie können das geöffnete Blatt auch umbenennen oder löschen, im rechten Panel nach Drücken von {{key:Esc}}: {{ui:Name}} und {{ui:Dieses Blatt löschen}}.

Ein Blatt plotten Sie mit {{ui:Dieses Blatt plotten}} oder {{key:Mod+P}}; siehe [In PDF plotten](topic:plot-pdf).

## Häufige Fehler

- **Das Ansichtsfenster zeigt nichts.** Das Modell ist leer, oder die Ansicht zeigt irgendwohin anders. Wählen Sie den Rahmen und klicken Sie auf {{ui:Ganzes Modell zeigen}}.
- **Die Maßstabliste zeigt nur Verhältnisse und keine Fuß-und-Zoll-Maßstäbe.** Setzen Sie {{ui:Einheiten}} auf dem Tab {{ui:Modell}} auf {{ui:Zoll}} oder {{ui:Fuß}}.
- **1:100 sieht zehnmal zu groß oder zu klein aus.** Die Einheiten der Zeichnung stimmen nicht. Setzen Sie {{ui:Einheiten}} auf das, was eine Einheit wirklich ist.
- **Ein Klick auf den Grundriss im Ansichtsfenster wählt nichts.** Auf einem Blatt wählen Sie die eigenen Objekte des Blatts. Doppelklicken Sie zuerst innerhalb des Ansichtsfensters, um über es am Grundriss zu arbeiten.
- **Klicks außerhalb des Ansichtsfensters tun nichts.** Sie sind in einem Ansichtsfenster: Doppelklicken Sie außerhalb davon oder geben Sie `PS` ein, um wieder auf dem Blatt zu arbeiten.
- **„Ansichtsfenster gehören auf ein Layout. Öffnen Sie zuerst einen Layout-Tab (oder erstellen Sie einen mit LAYOUT).“** {{cmd:MVIEW}} funktioniert nur auf einem Blatt-Tab.
