---
title: Der CadCraft-Bildschirm
summary: Ein Rundgang durch jede Leiste, jedes Panel und jeden Tab der Zeichen-App, mit dem Namen, den sie auf dem Bildschirm hat.
keywords: bildschirm, oberfläche, symbolleiste, menüband, panels, befehlszeile, statusleiste, tabs, layout-tabs, eigenschaften, layer-panel, rundgang
from: bc3b2644
---

Der Bildschirm hat sieben Teile. Von oben nach unten: die App-Leiste, die Symbolleiste, der Zeichenbereich mit einem Panel auf jeder Seite, die Tabs unter der Zeichnung, die Befehlszeile und die Statusleiste.

## Die App-Leiste

Die schmale Leiste ganz oben gehört zur Website, nicht zur Zeichnung. Sie zeigt das Zeichen von CadCraft, den Namen der App, welche Version Sie verwenden, einen Link zur Seite der App, eine Schaltfläche {{ui:Hilfe}} (oder {{key:F1}}), eine Schaltfläche {{ui:Für offline speichern}}, eine Schaltfläche {{ui:Vollbild}} und zwei Designschaltflächen, {{ui:Papier}} und {{ui:Modell}}.

Die Schaltfläche {{ui:Einstellungen}} (Zahnrad) enthält die eigenen Einstellungen von CadCraft und die, die alle Apps gemeinsam haben: siehe [Einstellungen von CadCraft](topic:settings).

{{ui:Für offline speichern}} behält eine Kopie von CadCraft, einschließlich seines DWG-Lesers, in diesem Browser, damit es ohne Verbindung öffnet. Seine Beschriftung zeigt den Zustand: „Speichern N von M“, „Offline bereit“, „Speichern fehlgeschlagen“ oder „Offline nicht verfügbar“. Siehe [Offline arbeiten](common:offline).

:::note
Die Schaltflächen {{ui:Papier}} und {{ui:Modell}} in der App-Leiste ändern nur die Farben des Bildschirms: {{ui:Papier}} ist ein helles Design, {{ui:Modell}} ein dunkles. Sie haben nichts mit dem Tab {{ui:Modell}} unter der Zeichnung zu tun, der zwischen der Zeichnung und ihren Blättern umschaltet.
:::

Die Schaltfläche {{ui:Vollbild}} oder {{key:Ctrl+Shift+F}} (die Strg-Taste auf jedem Computer, auch am Mac) wechselt durch drei Bildschirmmodi: normal, Vollbild und Vollbild mit ausgeblendeten Leisten. Bei ausgeblendeten Leisten bringen Sie sie zurück, indem Sie den Zeiger an den oberen Rand des Bildschirms bewegen.

## Die Symbolleiste

Unter der App-Leiste liegt die Symbolleiste. Jede Schaltfläche führt einen Befehl aus, genau so, als hätten Sie ihn eingetippt, sodass die Befehlszeile in beiden Fällen dieselben Fragen stellt. Fahren Sie mit dem Zeiger über eine Schaltfläche, um ihr Befehlskürzel zu sehen. In der Symbolleiste kommen {{ui:Datei}}, {{ui:Bearbeiten}} und {{ui:Ansicht}} zuerst, dann {{ui:Zeichnen}}, {{ui:Ändern}} und die anderen Werkzeuggruppen; in einem Fenster schmaler als 1920 Pixel zeigen {{ui:Bearbeiten}} und {{ui:Ansicht}} nur Symbole. Die Gruppen sind:

| Gruppe | Schaltflächen |
|---|---|
| Datei | {{ui:Neu}}, {{ui:Öffnen}}, {{ui:Speichern}}, {{ui:Speichern unter}}, {{ui:Plotten}} |
| Zeichnen | {{ui:Linie}}, {{ui:Polylinie}}, {{ui:Kreis}}, {{ui:Bogen}}, {{ui:Rechteck}}, {{ui:Polygon}}, {{ui:Ellipse}}, {{ui:Text}}, {{ui:Absatz}}, {{ui:Schraffur}} und {{ui:Mehr}}: {{ui:Punkt}}, {{ui:Konstruktionslinie}} und {{ui:Strahl}} (siehe [Konstruktionslinien und Strahlen](topic:construction-lines)) |
| Ändern | {{ui:Verschieben}}, {{ui:Kopieren}}, {{ui:Drehen}}, {{ui:Skalieren}}, {{ui:Spiegeln}}, {{ui:Strecken}}, {{ui:Versetzen}}, {{ui:Stutzen}}, {{ui:Dehnen}}, {{ui:Abrunden}}, {{ui:Fase}}, {{ui:Zerlegen}}, {{ui:Löschen}} und {{ui:Mehr}}: {{ui:Array}}, {{ui:Verbinden}}, {{ui:Eigenschaften übertragen}}, {{ui:Unterbrechen}} und {{ui:Verlängern}} |
| Anmerken | {{ui:Linear}}, {{ui:Ausgerichtet}}, {{ui:Winkel}}, {{ui:Radius}}, {{ui:Durchmesser}} (Bemaßungen), {{ui:Hinweislinie}} (Mehrfachhinweis) und {{ui:Mehr}}: {{ui:Fortlaufende Bemaßung}}, {{ui:Basisbemaßung}} und {{ui:Revisionswolke}} |
| Parametrisch | {{ui:Auto}}, {{ui:Einschränken}}, {{ui:Bemaßung}}, {{ui:Parameter}} und {{ui:Mehr}} mit jeder Einschränkung (siehe [Eine Zeichnung einschränken](topic:constraints)) |
| Blöcke | {{ui:Erstellen}}, {{ui:Einfügen}}, {{ui:Bibliothek}} und {{ui:Mehr}}: {{ui:Block bearbeiten}} und {{ui:Attribut definieren}} |
| Blätter | {{ui:Neues Blatt}}, {{ui:Ansichtsfenster}} |
| Bearbeiten | {{ui:Rückgängig}}, {{ui:Wiederherstellen}}, {{ui:Kopieren}} (in die Zwischenablage), {{ui:Einfügen}} und {{ui:Mehr}}: ein Menü mit {{ui:Ausschneiden}}, {{ui:Kopieren}}, {{ui:Einfügen}}, {{ui:An Ort einfügen}}, {{ui:Duplizieren und verschieben}}, {{ui:Löschen}}, {{ui:Alles wählen}}, {{ui:Nichts wählen}}, {{ui:Schnellauswahl}}, {{ui:Ähnliches wählen}} und {{ui:Suchen und ersetzen}}, jeweils mit seiner Taste |
| Ansicht | {{ui:Ausdehnung}}, {{ui:Fenster}}, {{ui:Vorherige}} und {{ui:Mehr}}: {{ui:Abstand messen}}, {{ui:Fläche}}, {{ui:Messen (Radius, Winkel …)}}, und das geteilte Bild: {{ui:Nebeneinander teilen}}, {{ui:Untereinander teilen}}, {{ui:Vier Teilfenster}}, {{ui:Ein Teilfenster}} (siehe [Den Bildschirm teilen](topic:split-screen)), sowie {{ui:Ansicht um 90° nach links drehen}}, {{ui:Ansicht um 90° nach rechts drehen}}, {{ui:Zurück zur Welt}} (siehe [Die Ansicht drehen](topic:ucs-and-turned-view)) |

{{ui:Kopieren}} in der Gruppe {{ui:Ändern}} ist der Befehl {{cmd:COPY}} (Basispunkt, dann wohin jede Kopie kommt); {{ui:Kopieren}} in der Gruppe {{ui:Bearbeiten}} legt Objekte in die Zwischenablage für {{ui:Einfügen}}. Siehe [Kopieren, Einfügen und Duplizieren](topic:copy-paste). Die Schaltfläche des laufenden Befehls bleibt hervorgehoben, bis der Befehl endet. Die Quickinfos nennen die Windows-Tastenkürzel („Strg+O“); am Mac funktioniert auch {{key:Mod+O}}.

In einem kurzen Fenster (etwa einem Laptop, dessen Anzeige auf 125 % oder mehr skaliert ist) nimmt die Symbolleiste nie den Platz der Zeichnung weg: Wenn der Zeichnung zu wenig Höhe bliebe, lassen die Schaltflächen die Wörter unter ihren Symbolen und die Gruppennamen weg (fahren Sie mit dem Zeiger über eine Schaltfläche für ihren Namen), und reicht das noch nicht, wird die Symbolleiste zu einer Zeile, die seitlich scrollt. Ein höheres Fenster bringt die Wörter zurück.

## Das linke Panel

Das Panel auf der linken Seite hat drei Abschnitte.

- **{{ui:Layer}}.** Jeder Layer der Zeichnung, mit einem ausgefüllten Punkt beim aktuellen. Klicken Sie einen Namen an, um diesen Layer aktuell zu machen. Jede Zeile hat ein Farbfeld (klicken Sie es an, um eine Farbe zu wählen) und vier Schaltflächen: ein/aus (Auge), einfrieren (Schneeflocke), sperren (Vorhängeschloss) und plotten (Drucker). {{ui:Neuer Layer}} öffnet ein Feld zum Hinzufügen. Siehe [Eine Zeichnung mit Layern ordnen](topic:layers).
- **{{ui:Blöcke}}.** Die in der Zeichnung definierten Blöcke, wie oft jeder verwendet wird, und eine Schaltfläche {{ui:Einfügen}} für jeden. Siehe [Blöcke erstellen und einfügen](topic:blocks).
- **{{ui:Zeichnung}}.** Angaben zur geöffneten Datei: Name (mit „(geändert)“, wenn es ungespeicherte Änderungen gibt), Format, Größe, Einheiten, Anzahl der Objekte, Layer, Blöcke und Blätter. Nach dem Öffnen einer Datei listet ein Kasten „Über diese Datei“, was CadCraft nicht zeigen konnte oder umwandeln musste.

## Der Zeichenbereich

Die Mitte des Bildschirms ist die Zeichnung. Der Zeiger ist ein Fadenkreuz. Wenn CadCraft einen Punkt verlangt, zeigen eine kleine Markierung und eine Beschriftung („Endpunkt“, „Mittelpunkt“), wo ein Objektfang landen wird. Wenn es Objekte verlangt, hat das Fadenkreuz ein Auswahlkästchen, und Objekte darunter leuchten auf.

Ist die Zeichnung leer, zeigt eine Karte „Mit einer Zeichnung beginnen“ einige erste Befehle. Sie verschwindet, sobald Sie einen Befehl ausführen oder eine Datei öffnen. Sie können eine DWG- oder DXF-Datei irgendwo auf diesem Bereich ablegen, um sie zu öffnen.

## Die Tabs unter der Zeichnung

Unter der Zeichnung liegen die Tabs: zuerst {{ui:Modell}}, dann {{ui:3D}}, dann ein Tab pro Blatt (Layout), dann eine Schaltfläche {{ui:+}}.

- {{ui:Modell}} ist die Zeichnung selbst, in voller Größe, in Zeicheneinheiten.
- {{ui:3D}} zeigt die Zeichnung auf dem Boden liegend und die daraus erstellten Volumenkörper. Während er angezeigt wird, hat die Symbolleiste eine Gruppe {{ui:3D}} an Stelle der Zeichnungsgruppen. Siehe [Im 3D-Modell](topic:3d-solids).
- Jeder Blatt-Tab ist ein Blatt Papier mit einem Schriftfeld und Ansichtsfenstern auf das Modell. Was Sie dort zeichnen, ist in Papiereinheiten (Millimeter oder Zoll). Doppelklicken Sie innerhalb eines Ansichtsfensters, um über es am Modell zu arbeiten (siehe [Am Modell durch ein Ansichtsfenster arbeiten](topic:sheets-and-viewports#work-on-the-model-through-a-viewport)). Ein langer Blattname wird auf seinem Tab abgeschnitten; fahren Sie mit dem Zeiger über den Tab für den ganzen Namen. Bei vielen Blättern zeigt {{ui:Einstellungen}} › {{ui:CadCraft}} › {{ui:Blatt-Tabs}} › {{ui:Nur Blattnummern}} auf dem Tab nur die Nummer jedes Blatts (A-101).
- {{ui:+}} erstellt ein neues Blatt mit Rahmen, Schriftfeld und einem Ansichtsfenster. Es ist dasselbe wie der Befehl {{cmd:LAYOUT}}.
- Doppelklicken Sie einen Blatt-Tab, um ihn umzubenennen. Ist ein Tab fokussiert, wechseln {{key:Left}} und {{key:Right}} zwischen den Tabs.

Jeder Tab behält seinen eigenen Zoom und Schwenk. Siehe [Ein Blatt einrichten](topic:sheets-and-viewports).

## Das rechte Panel: Eigenschaften

Das Panel auf der rechten Seite ändert sich mit dem, was gewählt ist.

- **Nichts gewählt, auf dem Tab {{ui:Modell}}:** die Überschrift lautet {{ui:Aktuelle Einstellungen}}. Hier setzen Sie {{ui:Layer}}, {{ui:Farbe}} und {{ui:Texthöhe}} für neue Objekte, die Zeichnungs-{{ui:Einheiten}} und die Größen für neue Bemaßungen ({{ui:Texthöhe}}, {{ui:Pfeilgröße}}, {{ui:Nachkommastellen}}, {{ui:Gesamtmaßstab}}).
- **Nichts gewählt, auf einem Blatt:** die Überschrift lautet „Blatt:“ und der Blattname. Sie können das Blatt umbenennen, sein {{ui:Papier}} und seine {{ui:Ausrichtung}} ändern, {{ui:Dieses Blatt plotten}} oder {{ui:Dieses Blatt löschen}}. Die Einstellungen für neue Objekte folgen darunter.
- **Ein Objekt gewählt:** sein Typ als Überschrift (Linie, Kreis, Text, Bemaßung, Ansichtsfenster …), dann sein Layer, seine Farbe und seine Geometrie. Tippen Sie einen neuen Wert und drücken Sie {{key:Enter}}, um ihn zu ändern.
- **Mehrere Objekte gewählt:** wie viele, und ihr gemeinsamer {{ui:Layer}} und ihre {{ui:Farbe}}. Ändern Sie eines davon, ändern Sie alle. „Verschieden“ bedeutet, dass sie sich unterscheiden.

Siehe [Mit Griffen und Eigenschaften bearbeiten](topic:grips-and-properties).

Darunter öffnet sich das Panel {{ui:Parameter}}, wenn Sie {{ui:Parameter}} wählen oder {{cmd:PARAMETERS}} eintippen: jeder Parameter und jede Bemaßungseinschränkung in einer Tabelle. Siehe [Parameter und Gleichungen verwenden](topic:parameters).

## Die Befehlszeile

Unten liegt die Befehlszeile: der Verlauf dessen, was Sie getan haben, und darunter die Eingabeaufforderung.

- Die Beschriftung der Eingabeaufforderung lautet `Command:`, wenn nichts läuft. Während ein Befehl läuft, zeigt sie die Frage, seine Optionen in eckigen Klammern und den Standard in spitzen Klammern, zum Beispiel `Specify radius of circle [Diameter] <500>:`.
- Während Sie einen Befehlsnamen tippen, schlägt rechts ein Hinweis passende Befehle vor. Drücken Sie {{key:Tab}}, um den ersten zu übernehmen. „No such command“ bedeutet, dass nichts passt.
- {{key:Up}} und {{key:Down}} holen Zeilen zurück, die Sie vorher eingegeben haben.
- Der Verlauf behält die letzten 400 Zeilen. Meldungen von Befehlen, Messungen von {{cmd:DIST}} und {{cmd:LIST}} sowie Berichte über Speichern und Plotten erscheinen hier.

## Die Statusleiste

Die allerletzte Zeile ist die Statusleiste.

- **Koordinaten** links: das X und Y des Fadenkreuzes. Während ein Befehl einen Basispunkt hat, zeigt sie außerdem Abstand und Winkel dazu, zum Beispiel `Δ 1200 < 90°`.
- **Meldungen** in der Mitte, etwa „Ortho ein“ oder „Aktueller Layer: Wände“. Sie verblassen nach einigen Sekunden.
- **{{ui:Raster}}**, **{{ui:Ortho}}**, **{{ui:Polar}}**, **{{ui:Fang}}**, **{{ui:Verfolgen}}**, **{{ui:Dyn}}** und **{{ui:LWT}}** rechts. Jede ist ein Schalter; eine gedrückte Schaltfläche ist eingeschaltet. {{ui:LWT}} zeigt Linienstärken auf dem Bildschirm (siehe [Linienstärken und Linientypen](topic:units-papers-scales#line-weights-and-linetypes)). Der kleine Pfeil neben {{ui:Fang}} öffnet {{ui:Objektfänge}}, wo Sie ankreuzen, welche Fänge aktiv sind. Siehe [Auf Punkte an Objekten fangen](topic:object-snaps).

## Das Dialogfeld In PDF plotten

{{ui:Plotten}} (oder {{key:Mod+P}}) öffnet das Dialogfeld {{ui:In PDF plotten}} mit den Einstellungen links und einer Live-Vorschau rechts. Siehe [In PDF plotten](topic:plot-pdf).

## Die Hilfe

{{key:F1}} oder die Schaltfläche {{ui:Hilfe}} öffnet diese Hilfe als Seitenpanel; die Zeichnung bleibt daneben nutzbar. Sie funktioniert ohne Verbindung. {{key:F1}} erneut oder {{key:Esc}} im Panel schließt es. Siehe [Diese Hilfe verwenden](common:help). Das Menü Hilfe enthält außerdem {{ui:Über CadCraft}}, das die Version und Ausgabe zeigt, die Sie verwenden, einen Link zur Seite der App und eine Schaltfläche {{ui:Ein Problem melden}}.
