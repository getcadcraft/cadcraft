---
title: Flächen schraffieren und füllen
summary: Eine Fläche mit einer Volltonfarbe oder einem Standardmuster füllen, indem Sie innerhalb klicken oder geschlossene Formen wählen; Maßstab und Winkel des Musters setzen und eine Schraffur später ändern.
keywords: Schraffur, bhatch, füllen, Volltonfüllung, Muster, ansi31, ansi37, Mauerwerk, Erde, Netz, Schnittlinien, Schwarzfläche, Insel, Begrenzung, Maßstab, Winkel
from: 2922c8d3
---

## Was Sie erstellen

Einen Wandschnitt, gefüllt mit dem Muster ANSI31, mit einer Stütze darin, die leer bleibt, und einer Volltonfüllung in der Stütze.

## Schraffur durch Klicken innerhalb einer Fläche

1. Zeichnen Sie ein Rechteck (`REC`, `0,0`, `@2000,1200`) und einen Kreis darin (`C`, `1000,600`, `300`). Klicken Sie auf {{ui:Alles}}.
2. Klicken Sie in der Gruppe {{ui:Zeichnen}} auf {{ui:Schraffur}} oder geben Sie `H` ein und drücken Sie {{key:Enter}}. Der Verlauf sagt, welches Muster aktuell ist, zum Beispiel `Aktuelle Schraffur: ANSI31, Maßstab 1, Winkel 0°`.
3. Geben Sie `P` ein und drücken Sie {{key:Enter}}, geben Sie `ANSI31` ein und drücken Sie {{key:Enter}}.
4. Geben Sie `SC` ein und drücken Sie {{key:Enter}}, geben Sie `20` ein und drücken Sie {{key:Enter}}. Mustergrößen beziehen sich auf das Papier, daher braucht eine im Maßstab 1:20 geplottete Zeichnung den Maßstab 20.
5. Bei `Innenpunkt wählen` klicken Sie innerhalb des Rechtecks, außerhalb des Kreises. Die Schraffur erscheint als Vorschau.
6. Drücken Sie {{key:Enter}}. Das Rechteck ist schraffiert; der Kreis darin bleibt leer, weil er eine Insel ist.

Klicken Sie innerhalb mehrerer Flächen, bevor Sie {{key:Enter}} drücken, um sie zu einer Schraffur zu machen. `U` nimmt die letzte Fläche zurück.

## Eine Volltonfüllung

1. Geben Sie `H` ein und drücken Sie {{key:Enter}}.
2. Geben Sie `P` ein, drücken Sie {{key:Enter}}, geben Sie `SOLID` ein und drücken Sie {{key:Enter}}.
3. Klicken Sie innerhalb des Kreises und drücken Sie dann {{key:Enter}}.

## Geschlossene Formen, die Sie wählen

Statt innerhalb zu klicken, geben Sie bei `Innenpunkt wählen` `S` (Objekte wählen) ein, wählen geschlossene Polylinien, Kreise oder geschlossene Ellipsen und drücken dann {{key:Enter}}. Formen innerhalb anderer bleiben der Reihe nach leer (die äußere schraffiert, die nächste innen leer, und so weiter).

## Muster

Geben Sie bei der Musterfrage `?` ein, um die Liste zu sehen. Die Standardmuster sind ANSI31 bis ANSI38, LINE, NET, NET3, DASH, SQUARE, BRICK, DOTS und EARTH sowie SOLID. In einer Zeichnung in Zoll (oder mit Fuß und Zoll als Längenformat) werden die Zollgrößen der Muster verwendet, wie in AutoCAD; sonst die Millimetergrößen.

**Landschafts- und Pflastermuster.** Vierzehn weitere Muster, für Lagepläne gezeichnet. Für Bodendecker: GRASS (kleine Büschel aus Halmen), GRAVEL (verstreute Steine), PLANTING (Strauchringe mit einer Mittelmarke), MULCH (kurze Späne in alle Richtungen) und BARK (lange Flocken). Für Pflaster und Mauern: RUNBOND12 (Läuferverband, halb versetzt), RUNBOND13 (Läuferverband, um ein Drittel versetzt), STACKBOND (Fugen fluchten), BASKETWEAVE, HERRINGBONE (unter 90°), ASHLAR (Schichten mit zufälligen Längen), FLAGSTONE (unregelmäßige Platten), SETTS (kleine versetzte Pflastersteine) und HEXAGON. Die „zufälligen“ sind jedes Mal beim Zeichnen gleich, daher ändert sich eine Zeichnung zwischen Sitzungen nie. Es sind Musterlinien wie die Standardmuster, sie skalieren und drehen sich daher wie diese und werden in DXF- und DWG-Dateien mit ihren eigenen Linien gespeichert, wie die Standardmuster. Ihre Größe bei Maßstab 1 ist eine Papiergröße, wenige Millimeter pro Stein: Stellen Sie den Maßstab auf die wirkliche Größe, zum Beispiel einen Maßstab von 20, um 6-mm-Ziegel als 120-mm-Ziegel auf einer Zeichnung 1:1 in Millimetern zu zeichnen. In einer Zeichnung in Zoll sind die Größen dieselben Muster in Zoll. {{cmd:HATCHLIB}} zeigt jedes mit einem Bild.

{{ui:Winkel}} (`A`) dreht das ganze Muster: ANSI31 unter 90° verläuft in die andere Richtung.

**Musterdateien.** Geben Sie bei `Innenpunkt wählen` `F` (Musterdatei) ein und wählen Sie eine Datei `.pat`. Die darin enthaltenen Muster kommen in die Liste; bei mehr als einem werden Sie gefragt, welches Sie verwenden wollen. Eine Datei ohne Muster, das CadCraft lesen kann, sagt es, und jedes übersprungene Muster wird gezählt. Größen in einer `.pat`-Datei haben keine eigene Einheit, daher werden sie in den Einheiten der Zeichnung gelesen. Es wurden nur Dateien im üblichen `.pat`-Format ausprobiert; keine, die ein anderes Programm erstellt hat.

**Aus Bildern wählen.** Geben Sie bei `Innenpunkt wählen` `LB` (LiBrary) ein oder klicken Sie es in der Befehlszeile an: Die Schraffurbibliothek öffnet sich mit einem Bild jedes Musters. Wählen Sie eines, schließen Sie die Bibliothek und fahren Sie mit dem Wählen von Flächen fort.

**Wirkliche Größe.** Ziegel und Holz können aus ihrer wirklichen Größe statt aus einem Maßstab gezeichnet werden. Bei der Musterfrage in `HATCH` geben Sie `RS` ein oder öffnen Sie {{cmd:HATCHLIB}}. Ziegel nimmt seinen Verband (Läufer, Binder, Flämisch oder Stoß), die Ziegellänge und die Schichthöhe mit einer Fuge sowie die Fugenbreite: zum Start 225 x 75 mit einer Fuge von 10, dann Ihre eigenen. Holz nimmt eine Liste: Lücke, Brett, Lücke, Brett (zum Start 20, 50, 20, 100). Die Größen sind in den Einheiten der Zeichnung und bleiben in den {{ui:Eigenschaften}} unter Wirkliche Größe bearbeitbar. Diese Startgrößen sind kein geprüfter Standard.

**Die Bibliothek.** {{cmd:HATCHLIB}} zeigt ein Bild jedes Musters, lässt Sie `.pat`-Dateien laden und exportieren und bearbeitet eine Kopie jedes Musters Zeile für Zeile mit einer Live-Vorschau.

## Eine Schraffur ändern

Wählen Sie sie (klicken Sie eine ihrer Linien an). In den {{ui:Eigenschaften}}: {{ui:Muster}}, {{ui:Mustermaßstab}} und {{ui:Musterwinkel}}. Schraffuren aus geöffneten Zeichnungen zeigen ihr Muster, wenn es eines der Standardmuster ist; andere zeigen sich als helle Tönung ihrer Farbe.

## Die Linien unter einer Füllung sehen

{{cmd:FILL}} `OFF` (oder {{cmd:FILLMODE}} `0`) verwandelt jede Voll- und Farbverlaufsfüllung in der Zeichnung in ihren Umriss und eine Polylinie mit Breite in ihre Kanten. Verwenden Sie es, um Linien unter einer schweren Füllung zu sehen oder um Tinte bei einem Prüfplot zu sparen; der Plot folgt dem. `FILL` `ON` bringt die Füllungen zurück. An der Zeichnung ändert sich nichts, und die Einstellung wird mit der Datei gespeichert. <!-- ORS2.6 -->

## Häufige Fehler

- **„Keine geschlossene Begrenzung um diesen Punkt.“** Es gibt eine Lücke im Umriss, oder ein Teil liegt außerhalb des Bildschirms: CadCraft schaut nur auf das, was auf dem Bildschirm ist. Schließen Sie die Lücke (zoomen Sie an die Ecken heran) oder zoomen Sie heraus.
- **„Das Muster ist zu dicht, um es in diesem Maßstab zu zeichnen.“** Die Linien lägen enger, als die Zeichnung zeigen kann. Verwenden Sie einen größeren Maßstab: Probieren Sie den Plotmaßstab (20 für 1:20).
- **Das Muster sieht riesig oder winzig aus.** Der Maßstab ist in Zeicheneinheiten je Mustereinheit; siehe Schritt 4 oben.
- **Die Schraffur folgt ihrem Umriss nicht mehr.** Eine mit {{cmd:HATCH}} erstellte Schraffur bleibt bei den Objekten, aus denen sie gemacht wurde: Verschieben, drehen oder skalieren Sie den Umriss, und die Schraffur geht mit; formen Sie sie mit einem Griff um, und die Schraffur wird neu berechnet. Die Verbindung endet, wenn der Umriss sich nicht mehr schließt, wenn Sie die Schraffur selbst von Hand umformen oder wenn Sie sie stutzen, und die Befehlszeile sagt es. Nichts geht verloren: Schraffieren Sie die Fläche erneut, um sie neu zu verbinden.

## Eine Schraffur, die an ihrer Begrenzung bleibt

Eine Schraffur, die Sie mit `HATCH` erstellen, merkt sich, was sie begrenzt. Verschieben, drehen oder skalieren Sie die Begrenzung, und die Schraffur und ihr Muster gehen mit. Ziehen Sie einen Griff, um die Begrenzung umzuformen, und die Schraffur wird neu berechnet. Verschieben Sie die Schraffur allein, kommt ihre Begrenzung mit, wie eine gefüllte Form in einem Zeichenprogramm.

Die Verbindung endet, und die Befehlszeile sagt es, wenn die Begrenzung sich nicht mehr schließt oder Sie die Schraffur von Hand umformen. Die Schraffur selbst bleibt. Geben Sie `AS` während des Schraffierens ein, um eigenständige Schraffuren zu machen. Kopieren Sie eine Schraffur mit ihrer Begrenzung, hat die Kopie eine eigene Verbindung.

`HATCHEDIT` (`HE`) ändert Muster, Maßstab, Winkel und Ursprung einer Schraffur und verbindet sie mit einer Begrenzung oder beendet die Verbindung. Die Verbindung wird in DWG- und DXF-2000-Dateien gespeichert. Eine DXF-R12-Datei hat kein Schraffurobjekt, und Verbindungen, die in anderen Programmen gemacht wurden, werden nicht gelesen: Verwenden Sie dafür `HATCHEDIT` und Verbinden.

Eine Schraffur, die keine Begrenzung mehr hat (die Begrenzung wurde gelöscht, oder die Datei kam ohne sie), kann sie zurückbekommen: `HATCHGENERATEBOUNDARY` (`HGB`) zeichnet eine geschlossene Polylinie um jede Schleife der Schraffur und verbindet die Schraffur, wenn Sie mit Ja antworten, mit ihnen.

**Griffe an einer Schraffur.** Wählen Sie eine Schraffur, und sie zeigt einen Griff an jeder Ecke ihrer Begrenzung und einen am Musterursprung. Ziehen Sie eine Ecke, um eine nicht verbundene Schraffur umzuformen. Bei einer verbundenen Schraffur formt der Eckgriff die Objekte um, die sie begrenzen (ein Linienende, ein Polylinienscheitel), und die Schraffur folgt; eine Ecke, die keine Ecke eines Begrenzungsobjekts ist (ein Stück eines Kreises), beendet die Verbindung. Ziehen Sie den Ursprungsgriff, um das Muster zu verschieben. Eine Schraffur mit hunderten Ecken zeigt nur den Ursprungsgriff.

## Eine Form mit eigener Füllung

{{cmd:SHAPEFILL}}, oder die Option Füllen von {{cmd:RECTANG}} und {{cmd:PLINE}}, gibt einer geschlossenen Form eine eigene Füllung: eine damit verbundene Schraffur, die man nicht aus Versehen auseinandernehmen kann. Wählt man eine, werden beide gewählt; Verschieben, Strecken und Löschen wirken auf beide. Es ist dieselbe verbundene Schraffur wie oben, daher ist die Datei eine Polylinie und eine Schraffur, und jedes Programm kann sie öffnen.

## Eine Farbverlaufsfüllung

`GRADIENT` (`GD`) füllt eine Fläche mit einem Farbverlauf statt mit einem Muster: dieselben Auswahlen wie `HATCH`, nachdem er nach der Art fragt (linear, zylindrisch, kugelförmig, halbkugelförmig, gekrümmt, und jede davon umgekehrt), einer Farbe mit einer Tönung oder zwei Farben, dem Winkel und ob zentriert. In `HATCH` tut die Option `G` dasselbe. `HATCHEDIT` `G` oder {{ui:Eigenschaften}} unter Farbverlauf ändert einen Farbverlauf oder macht jede Schraffur zu einem.

Ein Farbverlauf zeigt sich auf dem Bildschirm und in Plots. Speichern Sie als DWG 2004 oder neuer, dann bekommen andere Programme eine echte Farbverlaufsschraffur. DXF 2004 und neuer behalten ihn ebenfalls. DXF 2000 und DWG 2000 kennen keinen Farbverlauf: Dort behält CadCraft ihn für sich, und andere Programme sehen eine Volltonfüllung in der ersten Farbe.

## Eine Schraffur stutzen

`TRIM` schneidet eine Schraffur wie jedes andere Objekt. Klicken Sie die Schraffur auf der Seite der Schneidekante an, die verschwinden soll: Die Kanten teilen die schraffierte Fläche, und dieses Stück wird entfernt. Im Schnellmodus ist jedes Objekt eine Schneidekante; wählen Sie bei vielen zuerst die Kanten (Option `T`). Eine gestutzte Schraffur ist nicht mehr mit ihrer Begrenzung verbunden, weil sie sie nicht mehr füllt.

### Ein Polygon aus einer Schraffur herausschneiden

1. Schraffieren Sie eine Fläche.
2. Zeichnen Sie die Schneidform als geschlossene Polylinie: Geben Sie `PL` ein, klicken Sie die Ecken an und geben Sie dann `C` ein, um sie zu schließen. Sie kann innerhalb der Schraffur liegen oder deren Kante kreuzen.
3. Geben Sie `TR` ein und drücken Sie {{key:Enter}}.
4. Klicken Sie auf eine Schraffurlinie **innerhalb** des Polygons, um diesen Teil zu entfernen und ein Loch zu lassen. Klicken Sie auf eine Schraffurlinie **außerhalb** des Polygons, um nur das zu behalten, was innen liegt.
5. Drücken Sie {{key:Enter}}. Sie können das Polygon danach löschen; die Schraffur behält ihre neue Form.

Kreuzen andere Linien dieselbe Fläche und schneiden sie ebenfalls, geben Sie zuerst `T` ein und wählen Sie nur das Polygon als Schneidekante.
