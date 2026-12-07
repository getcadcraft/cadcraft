---
title: Eine Zeichnung mit Layern ordnen
summary: Layer für Wände, Türen und Notizen anlegen, Farben setzen, einen Layer aktuell machen und Layer ausschalten, einfrieren, sperren oder vom Plotten ausnehmen.
keywords: Layer, Layers, la, aktueller Layer, einfrieren, auftauen, sperren, aus, ein, plotten, nicht plotten, Farbe, Layer-Eigenschaften, layiso, layuniso, isolieren, layoff, layfrz, laymcur, layon, laythw, umbenennen, laymrg, zusammenführen, laydel, Layer löschen, Layerzustand, Layerzustände, las, Layer speichern, Layer wiederherstellen, laywalk, Layer durchgehen, Layer durchlaufen, leere Layer, leere Layer bereinigen
from: 553b5fe0
---

## Was Sie erstellen

Drei Layer, Wände, Türen und Notizen, jeder mit einer eigenen Farbe, mit Objekten auf jedem und Objekten, die zwischen ihnen verschoben werden.

## Das Panel Layer

Layer liegen im Panel links unter {{ui:Layer}}. Jede Zeile zeigt von links nach rechts:

- einen Punkt: gefüllt für den **aktuellen** Layer, auf dem neue Objekte landen;
- ein Farbfeld;
- den Layernamen;
- vier Schaltflächen: ein/aus (Auge), einfrieren (Schneeflocke), sperren (Vorhängeschloss) und plotten (Drucker).

Jede Zeichnung hat einen Layer namens `0`. Wenn Sie `LA` eingeben und {{key:Enter}} drücken, springt der Cursor zum Panel.

## Layer anlegen

1. Klicken Sie oberhalb der Liste auf {{ui:Neuer Layer}}. Ein Namensfeld öffnet sich.
2. Tippen Sie `Wände` und drücken Sie {{key:Enter}} (oder klicken Sie auf {{ui:Hinzufügen}}).

Die Statusleiste sagt „Layer Wände hinzugefügt und aktuell gesetzt.“. Der neue Layer erhält Farbe 7 (Schwarz im hellen Design, Weiß im dunklen).

3. Klicken Sie erneut auf {{ui:Neuer Layer}}, tippen Sie `Türen` und drücken Sie {{key:Enter}}.
4. Klicken Sie erneut auf {{ui:Neuer Layer}}, tippen Sie `Notizen` und drücken Sie {{key:Enter}}.

Notizen ist jetzt aktuell.

## Jedem Layer eine Farbe geben

1. Klicken Sie auf das Farbfeld in der Zeile Wände. Der Farbwähler Ihres Systems öffnet sich.
2. Wählen Sie eine Farbe und bestätigen Sie.

Das Farbfeld und alles auf Wände, das {{ui:Nach Layer}} gefärbt ist, ändern sich.

:::note
Eine gewählte Farbe, die einer der 255 Standard-CAD-Farben entspricht, wird als deren Nummer gespeichert. Jede andere Farbe bleibt in CadCraft genau erhalten, wird aber in einer DWG- oder DXF-Datei als nächstliegende Standardfarbe gespeichert.
:::

## Auf einem Layer zeichnen

1. Klicken Sie in der Liste auf den Namen **Wände**. Sein Punkt wird gefüllt, und die Statusleiste sagt „Aktueller Layer: Wände“.
2. Zeichnen Sie ein Rechteck (`REC`). Es kommt auf Wände.
3. Klicken Sie auf **Türen** und zeichnen Sie einen Bogen (`A`). Er kommt auf Türen.

Sie können den aktuellen Layer auch in den {{ui:Aktuellen Einstellungen}} rechts wählen (wenn nichts gewählt ist), unter {{ui:Layer}}.

## Objekte auf einen anderen Layer verschieben

1. Wählen Sie die Objekte.
2. Wählen Sie im rechten Panel unter {{ui:Layer}} den neuen Layer.

Sie wandern auf diesen Layer und übernehmen seine Farbe, wenn ihre Farbe {{ui:Nach Layer}} ist.

## Aus, einfrieren, sperren und plotten

| Schaltfläche | Was sie tut |
|---|---|
| Ein/aus (Auge) | Blendet die Objekte des Layers aus. Sie sind nicht zu sehen, nicht zu wählen und nicht einrastbar. |
| Einfrieren (Schneeflocke) | Wirkt in CadCraft wie Aus. Getrennt gehalten, weil andere Programme sie unterschiedlich behandeln, und die Einstellung wird gespeichert. |
| Sperren (Vorhängeschloss) | Die Objekte bleiben sichtbar, und Sie können daran einrasten, aber sie lassen sich nicht wählen oder ändern. Gut für einen Hintergrund, den Sie nachzeichnen. |
| Plotten (Drucker) | Ist sie gedrückt, wird der Layer auf dem Bildschirm gezeigt, aber **von Plots und PDFs ausgenommen**. Verwenden Sie sie für Konstruktionslinien und Notizen an sich selbst. |

Fahren Sie mit dem Zeiger über eine Schaltfläche, um zu sehen, was sie tut („Ausschalten“, „Einfrieren“, „Sperren“, „Diesen Layer nicht plotten“).

Den aktuellen Layer können Sie nicht ausschalten: Die Statusleiste sagt „Das ist der aktuelle Layer. Machen Sie zuerst einen anderen Layer aktuell.“ Klicken Sie auf den Namen eines Layers, um ihn aktuell zu machen, schaltet das ihn auch ein und taut ihn auf.

Jede Layer-Änderung, im Panel oder durch einen Befehl, ist ein Rückgängig-Schritt: {{key:Mod+Z}} stellt sie wieder her.

## Mit Layern arbeiten, indem Sie Objekte wählen

Sie müssen den Namen eines Layers nicht kennen: Wählen Sie ein Objekt darauf. Geben Sie den Befehl ein oder öffnen Sie {{ui:Werkzeuge}} oben im Panel {{ui:Layer}}.

| Befehl | Was er tut |
|---|---|
| {{cmd:LAYISO}} | Objekte wählen, {{key:Enter}} drücken: Nur deren Layer bleiben an, jeder andere Layer wird ausgeschaltet. Ist der aktuelle Layer ausgeschaltet, wird einer der isolierten Layer aktuell. |
| {{cmd:LAYUNISO}} | Schaltet die Layer wieder ein, die das letzte {{cmd:LAYISO}} ausgeschaltet hat, und gibt den aktuellen Layer zurück, den es geändert hat. |
| {{cmd:LAYOFF}} | Objekte nacheinander anklicken: Der Layer jedes angeklickten Objekts wird ausgeschaltet. `U` nimmt das letzte zurück, {{key:Enter}} beendet. |
| {{cmd:LAYFRZ}} | Dasselbe, aber jeden Layer einfrierend. |
| {{cmd:LAYMCUR}} | Ein Objekt anklicken: Sein Layer wird aktuell (und eingeschaltet und aufgetaut). Ist schon ein Objekt gewählt, wird dieses verwendet. |
| {{cmd:LAYON}} | Schaltet jeden Layer ein. |
| {{cmd:LAYTHW}} | Taut jeden Layer auf. |

Der aktuelle Layer wird auf diesem Weg nie ausgeschaltet oder eingefroren: Die Historie sagt es, und Sie können zuerst mit {{cmd:LAYMCUR}} einen anderen Layer aktuell machen. Wählen Sie eine Blockreferenz, wird der eigene Layer der Referenz verwendet.

## Layer durchgehen

Jemand schickt Ihnen eine Zeichnung mit achtzig Layern, und Sie wollen wissen, was auf jedem liegt. Geben Sie {{cmd:LAYWALK}} ein oder öffnen Sie {{ui:Werkzeuge}} › {{ui:Layer durchgehen}} im Panel {{ui:Layer}}. Ein kleines Fenster listet jeden Layer mit seiner Anzahl an Objekten; Layer ohne Objekte überall sind als leer markiert. Das Fenster bleibt offen, während Sie arbeiten: Befehlszeile, Zoomen und Schwenken funktionieren weiter.

- Klicken Sie auf einen Layer oder drücken Sie {{key:Down}} und {{key:Up}}: Die Zeichnung zeigt diesen Layer allein. Layer, die aus oder eingefroren sind, werden während des Durchgehens ebenfalls gezeigt (das ist der Sinn). {{key:Ctrl}} oder {{key:Shift}} mit Klick oder {{key:Shift}} mit den Pfeilen zeigt mehrere.
- Tippen Sie einen Filter wie `a*` (`*` und `?` stehen für beliebigen Text und einen beliebigen Buchstaben; Groß- und Kleinschreibung spielt keine Rolle), um nur die passenden Layer aufzulisten.
- {{ui:Objekte wählen}} fragt nach Objekten in der Zeichnung und markiert deren Layer in der Liste.
- Setzen Sie Häkchen bei leeren Layern und drücken Sie {{ui:Markierte bereinigen}}, um sie in einem Rückgängig-Schritt zu löschen. Layer 0, der aktuelle Layer und die Layer einer verknüpften Zeichnung können nicht angekreuzt werden.
- Das Durchgehen ändert nur, was Sie sehen: Die Schalter im Panel Layer bewegen sich nicht, es gibt keinen Rückgängig-Schritt, und die Zeichnung wird nicht als geändert markiert. Plots, Blätter und gespeicherte Dateien verwenden es nie.
- {{ui:Schließen}} oder {{key:Esc}}: Mit angekreuztem {{ui:Beim Beenden wiederherstellen}} (Standard) sieht die Zeichnung wieder so aus wie vorher. Entfernen Sie das Häkchen, werden die gezeigten Layer eingeschaltet und alle anderen ausgeschaltet, als ein Rückgängig-Schritt; der aktuelle Layer wird nie ausgeschaltet (wird er nicht gezeigt, wird der erste gezeigte Layer aktuell).

Noch nicht versucht: das Layer-Durchgehen mit den Fenstern von Studio, Touchscreens, Blättern und Ansichtsfenstern sowie verknüpften Zeichnungen. Es zeigt den Modellbereich.

## Layer umbenennen, zusammenführen und löschen

- {{cmd:RENAME}}: Geben Sie `LA`, den alten Namen und den neuen ein. Jedes Objekt auf dem Layer folgt. (`B` benennt einen Block genauso um, mit jeder Referenz darauf.)
- {{cmd:LAYMRG}}: Klicken Sie auf je ein Objekt auf jedem Layer, der zusammengeführt werden soll (oder geben Sie `N` und einen Namen ein), drücken Sie {{key:Enter}}, dann wählen Sie den Zielayer und antworten Sie mit `Y`. Die Objekte wandern auf den Zielayer – im Modell, auf Blättern und in Blöcken –, und die zusammengeführten Layer verschwinden.
- {{cmd:LAYDEL}}: Wählen Sie ein Objekt auf dem Layer (oder `N` und seinen Namen) und antworten Sie mit `Y`. Der Layer geht **mit jedem Objekt darauf**, überall. Layer 0, DEFPOINTS und der aktuelle Layer können nicht gelöscht werden.

Jeder ist ein Rückgängig-Schritt. Alle drei stehen in {{ui:Werkzeuge}} oben im Panel {{ui:Layer}}.

1. Klicken Sie eine Wandlinie an, geben Sie dann `LAYISO` ein und drücken Sie {{key:Enter}}. Nur Wände bleibt eingeschaltet.
2. Zeichnen oder ändern Sie auf Wände, was Sie brauchen.
3. Geben Sie `LAYUNISO` ein und drücken Sie {{key:Enter}}. Türen und Notizen kommen zurück.

## Ein Layer für jede Art von Objekt

Bemaßungen zeichnen Sie auf A-DIMS, Schraffuren auf A-HATCH und Blattansichtsfenster auf einen Layer, der nicht druckt, ohne den aktuellen Layer vor jedem Befehl zu ändern.

1. Öffnen Sie {{ui:Einstellungen}} › {{ui:Zeichnung}} › {{ui:Layer nach Art}}. Jede Zeile beginnt auf {{ui:Aktueller Layer}}, sodass sich eine Zeichnung wie bisher verhält.
2. Tippen Sie einen Layernamen für eine Art oder wählen Sie einen aus der Liste. Ein Name, den es noch nicht gibt, ist in Ordnung: Der Layer wird beim ersten Zeichnen eines Objekts dieser Art angelegt. Setzen Sie das Häkchen bei {{ui:Nicht gedruckt}}, etwa für einen Layer, der für Ansichtsfenster angelegt wurde.
3. Zeichnen Sie wie gewohnt. Eine neue Bemaßung kommt auf ihren Layer, der aktuelle Layer bleibt, wie er war.

Die Arten sind Bemaßungen, Führungslinien, Text, Tabellen, Schraffuren, Revisionswolken, Blattansichtsfenster, Mittelmarkierungen, Mittellinien, Bilder und externe Referenzen. {{cmd:KINDLAYER}} tut dasselbe über die Befehlszeile.

- Nur **neue** Objekte werden eingeordnet. Schon gezeichnete Objekte, Kopien, eingefügte Objekte und Objekte, die ein Skript mit einem benannten Layer erzeugt, werden nicht verschoben.
- Es ist ein Rückgängig-Schritt und bleibt in der Zeichnung erhalten (DWG und DXF). Rückgängig einer Bemaßung entfernt die Bemaßung; der Layer, der dafür angelegt wurde, bleibt. Setzen Sie eine Art zurück auf {{ui:Aktueller Layer}}, geht das nächste Objekt wieder auf den aktuellen Layer.
- Noch nicht versucht: Zeichnungen, die andere Programme mit solchen Einstellungen gespeichert haben, und Studio-Fenster. Nicht umgesetzt: ein Layer je Bemaßungsstil, Regeln nach Objektgröße.

## Häufige Fehler

- **Neue Linien landeten auf dem falschen Layer.** Prüfen Sie, welcher Punkt gefüllt ist, bevor Sie zeichnen. Ein neuer Layer wird aktuell, sobald Sie ihn anlegen.
- **Ein Objekt lässt sich nicht wählen.** Sein Layer ist gesperrt, aus oder eingefroren.
- **Der Layer druckt in einem anderen Programm noch.** DXF R12 kann „nicht plotten“ nicht speichern. CadCraft behält die Einstellung für sich, wenn die Zeichnung ein Blatt hat, aber andere Programme werden diesen Layer plotten.
- **Layernamen nach dem Speichern in Großbuchstaben.** DXF R12 speichert Namen in Großbuchstaben, daher kommt `Wände` als `WÄNDE` zurück, und Leerzeichen werden zu `_`. Eine gespeicherte DWG behält Namen so, wie Sie sie getippt haben.
- **Umbenennen, Zusammenführen oder Löschen eines Layers.** Verwenden Sie {{cmd:RENAME}}, {{cmd:LAYMRG}} oder {{cmd:LAYDEL}} (auch in {{ui:Werkzeuge}}): siehe unten.

## Layer gruppieren

Halten Sie die Liste kurz, indem Sie Layer in Ordnern ablegen, etwa Bestand, Planung und Versorgung. Jeder Ordner klappt auf und zu, und seine Schalter schalten alle seine Layer gemeinsam ein oder aus, frieren sie ein oder sperren sie. Der aktuelle Layer wird nie ausgeschaltet.

Wählen Sie in {{ui:Werkzeuge}} im Panel Layer {{ui:Fertige Gruppen hinzufügen}} für einen Satz, der für kleine Wohnbauprojekte gedacht ist, {{ui:Nach Namen gruppieren}}, um Layer mit einem gemeinsamen Präfix zu gruppieren (`E-Wände`, `E-Türen`), oder {{ui:Neue Gruppe}}. Ziehen Sie einen Layer auf einen Ordner oder nutzen Sie die Liste über den Layern für den aktuellen Layer. Tippen Sie in {{ui:Layer suchen}}, um die Liste einzugrenzen. `LAYGROUP` (`LG`) tut dasselbe in der Befehlszeile.

Um eine Gruppe umzubenennen, doppelklicken Sie auf ihren Namen (oder wählen Sie sie und drücken {{key:F2}}), tippen den neuen Namen und drücken {{key:Enter}}; {{key:Esc}} behält den alten, und {{cmd:UNDO}} stellt ihn wieder her. {{ui:Neue Gruppe}} steht in {{ui:Werkzeuge}} im Panel Layer.

Die Layer selbst ändern sich nicht, daher sehen andere CAD-Programme sie als gewöhnliche flache Liste. CadCraft behält die Gruppen in der Datei.

## Layerfilter

Ein Filter listet die Layer, die einer Regel entsprechen, sodass Sie bei einer Zeichnung mit Hunderten Layern nur die sehen, die Sie wollen. Unter dem Suchfeld des Panels Layer (und oben im Manager {{cmd:LAYER}}) beginnt das Auswahlfeld Layerfilter auf {{ui:Alle Layer}}. Wählen Sie einen gespeicherten Filter, um nur die passenden Layer aufzulisten. Die Trichter-Schaltfläche öffnet das Regelformular:

- {{ui:Layernamen}}: Namen mit `*` (beliebig viele Zeichen) und `?` (ein Zeichen), mehrere durch Kommas getrennt: `A-*, S-*` oder `*-BEM`. Groß- und Kleinschreibung spielt keine Rolle.
- {{ui:Farbe}}: eine Farbnummer oder `#rrggbb`, die eigene Farbe des Layers.
- {{ui:Linientyp}} sowie {{ui:Ein}}, {{ui:Eingefroren}}, {{ui:Gesperrt}} und {{ui:Plotten}} auf Beliebig, Ja oder Nein.

Tippen Sie einen {{ui:Filternamen}} und wählen Sie {{ui:Filter speichern}}. Speichern eines vorhandenen Namens ändert diesen Filter; {{ui:Filter löschen}} entfernt ihn. Die Regeln werden bei jedem Zeichnen der Liste neu geprüft, sodass ein neuer passender Layer dem Filter von selbst beitritt und ein Layer herausfällt, wenn sein Name oder seine Schalter nicht mehr passen. Das ist der Unterschied zu einer Gruppe oben, die eine Liste ist, die Sie von Hand füllen. Das Panel und der Manager teilen den gewählten Filter, und ein Filter lässt sich mit dem Suchfeld kombinieren. Filter werden in der Datei im eigenen Datensatz von CadCraft gehalten, wie Gruppen: Andere Programme öffnen die Zeichnung mit allen Layern und sehen die Filter nicht, und in einem anderen Programm erstellte Filter werden nicht gelesen. Einen Filter zu erstellen oder zu löschen ist ein Rückgängig-Schritt. <!-- ORS2.2 -->

## Layerzustände

Ein Layerzustand merkt sich, wie jeder Layer eingestellt ist (ein oder aus, eingefroren, gesperrt, plotten, Farbe, Linientyp, Linienstärke, in neuen Ansichtsfenstern eingefroren und Plotstil), unter einem Namen, damit Sie ihn später zurückholen können: einen Zustand für die Pläne des Tages, einen nur mit der Struktur, einen zum Plotten. Verwenden Sie die Auswahl {{ui:Layerzustände}} unter der Filterleiste des Panels Layer (und im Manager {{cmd:LAYER}}) oder geben Sie `LAYERSTATE` (`LAS`) ein.

1. Stellen Sie die Layer so ein, wie Sie sie wollen.
2. Wählen Sie in der Auswahl {{ui:Layerzustände}} {{ui:Aktuelle Layer speichern unter}}, tippen Sie einen Namen (und eine Notiz, wenn Sie wollen) und wählen Sie {{ui:Aktuelle Layer speichern}}. Speichern über einem vorhandenen Namen fragt zuerst.
3. Ändern Sie die Layer während der Arbeit.
4. Um zurückzukehren, wählen Sie den Namen des Zustands in der Auswahl. Alles wird sofort wiederhergestellt, und {{cmd:UNDO}} nimmt die ganze Wiederherstellung in einem Schritt zurück.

Wählen Sie {{ui:Zustände verwalten}} für den Dialog: die Liste der Zustände mit ihren Notizen, {{ui:Umbenennen}} und {{ui:Löschen}} sowie die Kästchen, was eine Wiederherstellung übernimmt. Entfernen Sie zum Beispiel das Häkchen bei {{ui:Farbe}}, um nur wiederherzustellen, welche Layer ein und eingefroren sind. Setzen Sie das Häkchen bei {{ui:Layer ausschalten, die nicht im Zustand enthalten sind}}, um die Layer auszuschalten, die nach dem Speichern des Zustands entstanden sind; der Dialog sagt, wie viele Layer eine Wiederherstellung ändern würde. Ein Layer, der seit dem Speichern des Zustands gelöscht wurde, wird ausgelassen, und der aktuelle Layer wird durch eine Wiederherstellung nie ausgeschaltet oder eingefroren. Layerzustände werden mit der Zeichnung gespeichert, in DXF und in DWG, im eigenen Datensatz von CadCraft.

In der Befehlszeile fragt `-LAYERSTATE` nach der Option (Speichern, Wiederherstellen, Umbenennen, Löschen, Beschreiben oder `?` für die Liste) und dem Namen, sodass ein Skript die Antworten eintippen kann.
