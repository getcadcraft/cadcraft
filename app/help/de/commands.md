---
title: Befehlsreferenz
summary: Jeder Befehl der CadCraft-Zeichenanwendung mit seinen Aliassen, den Fragen, die er stellt, seinen Optionen und Standardwerten.
keywords: Befehle, Aliasse, Befehlsliste, Fläche, Umfang, measuregeom, line, pline, circle, arc, trim, offset, dimlinear, block, insert, layout, plot, zoom, help, copyclip, cutclip, pasteclip, pasteorig, copybase, duplicate, selectall
from: a3f8d63b
---

Geben Sie einen Befehlsnamen oder Alias ein und drücken Sie {{key:Enter}} oder {{key:Space}}. Groß- und Kleinschreibung spielt keine Rolle, und ein führendes `_`, `-`, `.` oder `'` wird ignoriert. Geben Sie `HELP` (oder `?`) ein, um eine kurze Liste jedes Befehls im Verlauf der Befehlszeile auszugeben; drücken Sie {{key:F1}} für diese Hilfe.

So lesen Sie die Eingabeaufforderungen: Optionen stehen in eckigen Klammern, und Sie wählen eine, indem Sie ihre Großbuchstaben eingeben (`D` für Durchmesser). Ein Standardwert steht in spitzen Klammern; drücken Sie {{key:Enter}}, um ihn zu übernehmen. Wo ein Punkt verlangt wird, können Sie klicken oder jedes der Formate aus [Koordinaten- und Abstandseingabe](topic:coordinate-entry) eingeben. Wo ein Abstand verlangt wird, können Sie eine Zahl eingeben oder zwei Punkte anklicken.

Drücken Sie {{key:Enter}}, wo ein Punkt oder ein Objekt verlangt wird und es keinen Standardwert gibt, beendet das den Befehl. {{key:Esc}} bricht ihn ab. Was ein Befehl getan hat, ist ein Rückgängig-Schritt.

## Zeichnen

### LINE

Aliasse: `L`. Gerade Abschnitte, jeder ein eigenes Objekt.

- `Ersten Punkt angeben` (Enter: beim letzten angegebenen Punkt beginnen)
- `Nächsten Punkt angeben [Rückgängig (U)]`, wiederholt. Nach zwei Abschnitten: `[Rückgängig (U)/Schließen (C)]`.
- `U` nimmt den letzten Abschnitt zurück, `C` schließt zum ersten Punkt und beendet. Enter beendet.

### PLINE

Aliasse: `PL`. Eine Polylinie aus Linien- und Bogensegmenten.

- `Startpunkt angeben`
- `Nächsten Punkt angeben [Bogen (A)/Schließen (C)/Rückgängig (U)/Füllen (F)]` (Schließen, sobald es zwei Segmente gibt)
- `F` (Füllen): Keine, Vollfläche, Schraffur, Mauerwerk oder Holz, wie bei der Füllungsoption von WALL. Eine Polylinie, die Sie schließen, bekommt diese Füllung als eigene: siehe {{cmd:SHAPEFILL}}. Die Füllung bleibt für die nächsten Formen eingestellt.
- `A` wechselt zu Bögen: `Endpunkt des Bogens angeben [Linie (L)/Schließen (C)/Rückgängig (U)]`. Jeder Bogen setzt tangential an das vorige Segment an. `L` geht zurück zu Linien, `CL` schließt mit einem Bogen.
- Enter beendet; die Polylinie bleibt offen.

### CIRCLE

Aliasse: `C`.

- `Mittelpunkt des Kreises angeben [3P/2P/Ttr (Tangente, Tangente, Radius)]`
- `Radius des Kreises angeben [Durchmesser (D)] <letzter Radius>`; `D` fragt `Durchmesser des Kreises angeben`.
- `2P`: zwei Enden eines Durchmessers. `3P`: drei Punkte auf dem Kreis.
- `T` (auch der Befehl `TTR`, und {{ui:Zeichnen}} › {{ui:Mehr}} › {{ui:Kreis: Tan, Tan, Radius}}): `Punkt auf dem Objekt für die erste Tangente des Kreises angeben`, dann die zweite, dann der Radius (Enter: der letzte). Der Kreis berührt beide Objekte (Linien, Bögen, Kreise, Polylinien-Segmente, auch in Blöcken); von den Kreisen, die das tun, der, der den Punkten Ihrer Wahl am nächsten berührt. „Kreis existiert nicht“, wenn keiner passt.
- `TTT` (oder {{ui:Zeichnen}} › {{ui:Mehr}} › {{ui:Kreis: Tan, Tan, Tan}}): drei Objekte; der Kreis, der alle drei berührt, dem Ihre Wahl am nächsten liegt (drei Linien ergeben den Innen- oder einen Außenkreis, je nachdem, wo Sie wählen).

### ARC

Aliasse: `A`.

- `Startpunkt des Bogens angeben [Mitte (C)]`, `Zweiten Punkt des Bogens angeben`, `Endpunkt des Bogens angeben`: ein Bogen durch drei Punkte.
- `C`: `Mittelpunkt des Bogens angeben`, `Startpunkt des Bogens angeben`, `Endpunkt des Bogens angeben`. Der Bogen verläuft gegen den Uhrzeigersinn vom Start- zum Endpunkt.

### RECTANG

Aliasse: `REC`, `RECTANGLE`. Eine geschlossene Polylinie.

- `Erste Ecke angeben [Füllen (F)/3 Punkte (3P)]`, `Andere Ecke angeben`. Geben Sie `@Breite,Höhe` für die zweite Ecke ein.
- `F` (Füllen): Keine, Vollfläche, Schraffur, Mauerwerk oder Holz. Das Rechteck kommt mit dieser Füllung als eigene ({{cmd:SHAPEFILL}}), in einem Rückgängig-Schritt.
- `3P` (3 Punkte): die erste Ecke, ein zweiter Punkt, der Länge und Winkel der ersten Seite festlegt, dann ein Punkt auf der anderen Seite, der die Breite festlegt. Das Rechteck kann in jedem Winkel liegen. Für Wände gibt es dieselbe Wahl bei {{cmd:WALLRECT}} (es führt {{cmd:WALLROT}} aus).

### POLYGON

Aliasse: `POL`. Ein regelmäßiges Polygon als geschlossene Polylinie.

- `Anzahl der Seiten eingeben <4>` (3 bis 1024)
- `Mittelpunkt des Polygons angeben`
- `Option eingeben [Dem Kreis einbeschrieben (I)/Dem Kreis umbeschrieben (C)] <I>`
- `Radius des Kreises angeben`: klicken oder einen Punkt eingeben; sein Abstand setzt die Größe, und seine Richtung dreht das Polygon.

### ELLIPSE

Aliasse: `EL`.

- `Endpunkt der Achse der Ellipse angeben [Mitte (C)]`, `Anderen Endpunkt der Achse angeben`, `Abstand zur anderen Achse angeben`
- `C`: `Mittelpunkt der Ellipse angeben`, `Endpunkt der Achse angeben`, dann der Abstand zur anderen Achse.
- `I` (`Isokreis`, nur solange {{cmd:ISODRAFT}} an ist): Mittelpunkt, dann Radius oder `Durchmesser`: die Ellipse, die ein Kreis in der aktuellen isometrischen Ebene zeigt.

### HATCH

Aliasse: `H`, `BH`, `BHATCH`; oder {{ui:Schraffur}} in der Symbolleiste. Gibt zuerst das aktuelle Muster, den Maßstab und den Winkel aus.

- `Innenpunkt wählen [Objekte wählen (S)/Muster (P)/Maßstab (SC)/Winkel (A)]`, wiederholt (`Rückgängig (U)`, sobald es eine Fläche gibt): Jeder Klick fügt die geschlossene Fläche darum hinzu, mit den geschlossenen Formen darin als Inseln. Enter macht eine Schraffur aus allen.
- `S`: `Geschlossene Objekte wählen` (geschlossene Polylinien, Kreise, geschlossene Ellipsen).
- `P`: `Musternamen, SOLID oder ? für die Liste eingeben <aktuell>`. `SC`: `Musterskalierung angeben`. `A`: `Musterwinkel angeben`.
- `G` (Farbverlauf): Die Füllung ist ein Farbverlauf statt eines Musters. Siehe {{cmd:GRADIENT}} für seine Fragen.
- `RS` (Echte Größe): Mauerwerk oder Holz in echter Größe. Mauerwerk fragt den Verband (Läufer, Binder, Flämisch, Stoß), die Steinlänge und die Schichthöhe mit einer Fuge und die Fugenbreite; Holz fragt die Lücke, Brett, Lücke, Brett-Größen (zum Beispiel `20, 50, 20, 100`). Die Größen sind in den Einheiten der Zeichnung, nicht als Maßstab. Die Startgrößen (225 x 75 mit einer Fuge von 10 sowie 20, 50, 20, 100) sind kein geprüfter Standard: Geben Sie Ihre eigenen ein. `Aus` geht zurück zu den Mustern.

Siehe [Schraffur und Flächen füllen](topic:hatch). {{cmd:HATCHLIB}} zeigt jedes Muster.

### GRADIENT

Aliasse: `GD`. Füllt eine Fläche mit einem Farbverlauf aus einer oder zwei Farben. Er fragt zuerst den Farbverlauf ab und fährt dann fort wie {{cmd:HATCH}} (`Innenpunkt wählen`, `S` für geschlossene Objekte, {{key:Enter}} zum Abschließen).

- `Farbverlaufsoption eingeben [Typ (T)/Eine Farbe (O)/Zwei Farben (TW)/Winkel (A)/Zentriert (C)/Beenden (X)] <X>`, wiederholt; er gibt den Farbverlauf jedes Mal so aus, wie er jetzt ist.
- `T`: `LINEAR`, `CYLINDER`, `SPHERICAL`, `HEMISPHERICAL`, `CURVED`, oder eines davon umgekehrt (`INVCYLINDER`, `INVSPHERICAL`, `INVHEMISPHERICAL`, `INVCURVED`). Die ersten Buchstaben genügen.
- `O`: eine Farbe, dann ihre Tönung von 0 bis 1 (0 schattiert sie zu Schwarz, 0.5 ist die Farbe selbst, 1 tönt sie zu Weiß). `TW`: die erste und die zweite Farbe. Eine Farbe ist eine Zahl von 1 bis 255, drei Zahlen wie `255,128,0` oder `#rrggbb`.
- `A`: der Winkel, unter dem der Farbverlauf läuft. `C`: zentriert Ja oder Nein (Nein verschiebt die Mitte des Farbverlaufs an eine Seite).
- Er lehnt eine Farbe oder einen Typ, die er nicht kennt, ab sowie eine Tönung außerhalb von 0 bis 1.

{{cmd:HATCHEDIT}} `G` und {{ui:Eigenschaften}} (Farbverlauf) ändern einen Farbverlauf später oder machen jede Schraffur zu einem Farbverlauf. Ein Farbverlauf wird auf dem Bildschirm gezeichnet und geplottet. DWG und DXF 2004 und neuer behalten ihn als echte Farbverlaufsschraffur; DXF 2000 und DWG 2000 behalten ihn für CadCraft, und andere Programme sehen eine Vollfläche in der ersten Farbe.

### HATCHLIB

Aliasse: `HPAL`, `HATCHPALETTE`; oder {{ui:Schraffurbibliothek}} im Menü Zeichnen › Mehr. Öffnet die Schraffurbibliothek: ein kleines Bild jedes Musters. Die Liste umfasst die eingebauten Muster, Mauerwerk (Läufer, Binder, Flämisch, Stoß) und Holz in echter Größe, Muster aus `.pat`-Dateien, eigene Muster (in diesem Browser gehalten) und die Muster, die die geöffnete Zeichnung enthält. Die Liste kann gefiltert werden.

- Ein Muster wählen: {{ui:Für neue Schraffuren verwenden}} lässt {{cmd:HATCH}} es zeichnen; {{ui:Auf Auswahl anwenden}} ändert die gewählten Schraffuren darauf.
- Mauerwerk und Holz zeigen ihre Größen als Felder (Länge, Höhe und Fuge; oder die Lücke und die Brettliste). Es sind Startgrößen, keine geprüften Normen: Ändern Sie sie.
- {{ui:.pat-Datei laden}} fügt die Muster einer Datei hinzu. {{ui:.pat exportieren}} speichert das gewählte Muster als `.pat`-Datei.
- {{ui:Eine Kopie bearbeiten}} öffnet den Mustereditor: eine Zeile je Schar paralleler Linien (Winkel, Ursprung x und y, Versatz entlang, Abstand quer, Strichelung) mit einem Live-Bild. Ungültige Zeilen sind rot markiert; der Abstand quer darf nicht 0 sein. {{ui:In meinen Mustern speichern}} hält es in diesem Browser. {{ui:Zu dieser Zeichnung hinzufügen}} lässt HATCH es verwenden und gibt es den gewählten Schraffuren. Die Zeichnungsdatei behält ein Muster durch die Schraffuren, die es verwenden; ein Muster, das keine Schraffur verwendet, ist nicht in der Datei.

### SHAPEFILL

Aliasse: `SFILL`; oder {{ui:Form füllen}} im Menü Zeichnen › Mehr. Gibt geschlossenen Formen (geschlossene Polylinien, Rechtecke, Kreise, Ellipsen) eine eigene Füllung. Verwenden Sie die Auswahl oder wählen Sie Formen; dann `Füllung [Keine/Vollfläche/Schraffur/Mauerwerk/Holz]`.

- Die Füllung ist eine Schraffur, die an die Form gebunden ist. Klicken Sie auf die Form, und ihre Füllung ist mit gewählt. Verschieben, drehen, skalieren oder strecken Sie die Form, und die Füllung geht mit; löschen Sie die Form, geht die Füllung auch. Die Füllung zu löschen, nimmt die Form mit.
- `Keine` nimmt die Füllung weg und behält die Form. {{ui:Eigenschaften}} hat einen Abschnitt Füllung für dieselben Wahlen und, bei Mauerwerk und Holz, deren Größen.
- Eine gespeicherte Datei behält eine Polylinie und eine verbundene Schraffur; nichts Neues ist nötig, um sie woanders zu öffnen. Eine Form, die {{cmd:TRIM}} offen geschnitten hat, kann keine Füllung mehr halten: Die Füllung bleibt als einfache Schraffur, und die Befehlszeile sagt, dass die Verbindung endete.
- {{cmd:RECTANG}} und {{cmd:PLINE}} haben eine Option Füllen, die dies beim Zeichnen tut.

### MODELBG

Aliasse: `MBG`. Setzt die Farbe des Zeichenbereichs im Modellbereich: `Design` (folgt dem Seitendesign, Standard), `Weiß`, `Grau`, `Schwarz` oder `Eigene` (geben Sie `#rrggbb` oder ein Farbwort ein). Das Fadenkreuz, die Auswahl- und Kreuzfarben und die Fangmarken ändern die Farbe dort, wo sie auf der gewählten Farbe nicht sichtbar wären. Blätter behalten das Design. Die Wahl wird in diesem Browser gehalten, nicht in der Zeichnung; die Einstellungen haben denselben Schalter.

### ORIGINMARK

Aliasse: `OMK`. `EIN` oder `AUS`: ein kleiner Kreis mit einem Kreuz auf dem Ursprung der Zeichnung, dem Punkt 0,0 des Weltkoordinatensystems. Standardmäßig aus. Die Wahl wird in diesem Browser gehalten; die Einstellungen haben denselben Schalter. Das Achsensymbol in der Ecke ist davon getrennt und zeigt die Richtung der Achsen, nicht den Ursprung.

### FILL, FILLMODE

{{cmd:FILL}} fragt `Modus eingeben [EIN/AUS]` (Enter behält, was jetzt gilt); {{cmd:FILLMODE}} ist dasselbe als Zahl, 1 für ein und 0 für aus. Bei ausgeschalteten Füllungen erscheinen massive und Farbverlaufsschraffuren, Volumenkörper und Spuren als ihre Umrisse, und eine Polylinie mit Breite zeigt sich als ihre Kanten, sodass die Linienzeichnung unter einer schweren Füllung sichtbar wird und ein Prüfplot weniger Tinte braucht. Es ändert, wie die Zeichnung angezeigt, angeklickt und geplottet wird, nicht die Objekte: Musterschraffuren, Textfüllungen und Abdeckungen bleiben, wie sie sind. Die Auswahl richtet sich danach: Bei ausgeschalteten Füllungen wählt ein Klick innerhalb einer massiven Schraffur nichts, ein Klick auf ihren Umriss wählt sie. Ein Rückgängig-Schritt; die Zeichnung wird sofort neu gezeichnet. Die Einstellung wird mit der Zeichnung gespeichert (FILLMODE der Datei) in DWG, DXF 2000 und DXF R12. Sie steht unter Ansicht, Mehr. {{cmd:REGEN}} ist nicht nötig.

### HATCHGENERATEBOUNDARY

Aliasse: `HGB`. Erstellt die Begrenzung aus einer Schraffur neu, die sie verloren hat. `Schraffuren wählen` (oder vorher wählen), dann `Jede Schraffur mit ihrer neuen Begrenzung verknüpfen, damit die Schraffur ihr folgt? [Ja/Nein] <Ja>`.

- Jede Schleife der Schraffur wird eine geschlossene Polylinie auf dem Layer der Schraffur; die neuen Polylinien bleiben gewählt. Eine gekrümmte Kante kommt als die kurzen geraden Stücke zurück, die die Schraffur behält.
- Mit Ja folgt die Schraffur ihrer neuen Begrenzung, wie eine mit {{cmd:HATCH}} erstellte Schraffur. Ein Rückgängig-Schritt.
- Es sagt es, wenn keine Schraffur gewählt war.

### POINT

Aliasse: `PO`; oder {{ui:Zeichnen}} › {{ui:Mehr}} › {{ui:Punkt}}. Punktobjekte, einer pro Klick, bis Enter.

- `Punkt angeben`

### XLINE

Aliasse: `XL`; oder {{ui:Zeichnen}} › {{ui:Mehr}} › {{ui:Konstruktionslinie}}. Konstruktionslinien, nach beiden Seiten endlos. Siehe [Konstruktionslinien und Strahlen](topic:construction-lines).

- `Punkt angeben [Hor/Ver/Ang/Bisect/Offset]`, dann `Durchgangspunkt angeben` für jede Linie, bis Enter.
- `A`: `Winkel der Konstruktionslinie eingeben [Referenz] <0>`; `R` fragt zuerst `Linienobjekt wählen`.
- `B`: `Scheitelpunkt des Winkels angeben`, `Startpunkt des Winkels angeben`, dann `Endpunkt des Winkels angeben` für jede Linie.
- `O`: `Versatzabstand angeben [Durch (T)] <Durch>`, dann `Linienobjekt wählen` und `Seite für den Versatz angeben` (oder `Durchgangspunkt angeben`) für jede Linie.

### RAY

Keine Aliasse; oder {{ui:Zeichnen}} › {{ui:Mehr}} › {{ui:Strahl}}. `Startpunkt angeben`, dann `Durchgangspunkt angeben` für jeden Strahl, bis Enter.

### TEXT

Aliasse: `DT`, `DTEXT`; oder {{ui:Text}} in der Symbolleiste. Einzeiliger Text; jede Zeile ist ein eigenes Objekt.

- `Startpunkt des Textes angeben [Ausrichten (J)]`
- `J`: `Option eingeben [Links/Mitte/Rechts/Mitte vertikal/TL/MC] <L>`, dann `Einfügepunkt des Textes angeben`
- `Höhe angeben <aktuelle Texthöhe>`
- `Drehwinkel des Textes angeben <0>`
- `Text eingeben`, wiederholt: Jedes Enter beginnt die nächste Zeile darunter. Enter auf einer leeren Zeile beendet. {{key:Space}} tippt hier ein Leerzeichen.

### DIVIDE

Alias: `DIV`. {{cmd:DIVIDE}} setzt Markierungen auf eine Linie, einen Bogen, einen Kreis, eine Polylinie, einen Spline oder eine Ellipse, die sie in gleiche Teile schneiden. Wählen Sie das Objekt, dann geben Sie die Anzahl der Teile an (2 bis 32767). Ein offenes Objekt bekommt eine Markierung weniger als Teile; ein geschlossenes bekommt auch am Start eine Markierung. Das Objekt selbst wird nicht geschnitten. Die Markierungen sind Punkte; `Block` fragt stattdessen nach einem Block dieser Zeichnung und ob er sich dreht, um dem Objekt zu folgen. Längen entlang von Splines und Ellipsen werden über kurze Sehnen gemessen. Es lehnt Text, Schraffuren und andere Objekte ab, die keine Länge haben.

### MEASURE

Alias: `ME`. {{cmd:MEASURE}} setzt alle angegebene Länge eine Markierung entlang einer Linie, eines Bogens, Kreises, einer Polylinie, eines Splines oder einer Ellipse, vom Ende aus gezählt, das Ihrem Klick am nächsten liegt (ein geschlossenes Objekt: von seinem Start). Geben Sie die Länge ein oder mit zwei Punkten. Das ferne Ende eines offenen Objekts bekommt keine Markierung. `Block` setzt an jeder Markierung einen Block statt eines Punkts. Es lehnt eine Länge von 0, eine längere als das Objekt und eine ab, die mehr als 32767 Markierungen ergäbe.

### BOUNDARY

Aliasse: `BO`, `BPOLY`. {{cmd:BOUNDARY}} macht eine geschlossene Polylinie um die Fläche, in der der Punkt liegt, den Sie wählen, aus allen Linien, Bögen, Kreisen, Polylinien und Kurven, die sie auf dem Bildschirm begrenzen. Stücke auf einem Bogen oder Kreis kommen als Bogensegmente zurück; Stücke von Ellipsen und Splines kommen als kurze gerade Segmente zurück. Mit eingeschalteten `Inseln` (die Startvorgabe) bekommt auch jede geschlossene Fläche darin ihre eigene Polylinie. Setzen Sie weiter Punkte; Enter beendet. Die Objekte, die die Fläche begrenzen, bleiben, wie sie sind. Es sagt es, wenn kein geschlossener Bereich den Punkt enthält.

### BLEND

{{cmd:BLEND}} zeichnet einen Spline zwischen den Enden zweier offener Kurven. Wählen Sie jede Kurve nahe dem Ende, das verbunden werden soll. `CONtinuity` (Stetigkeit) wählt `Tangente` (der Spline verlässt und erreicht beide Kurven entlang) oder `Glatt` (er folgt zusätzlich der Krümmung an den Enden); die Wahl bleibt für die Sitzung. Die beiden Kurven werden nicht verändert. Es lehnt geschlossene Objekte ab und zwei Enden, die sich schon treffen.

### REGION

Alias: `REG`. {{cmd:REGION}} macht aus geschlossenen Objekten Regionen: ebene Flächen, die Sie verbinden, schneiden und messen können. Wählen Sie Kreise, geschlossene Polylinien, geschlossene Ellipsen oder geschlossene Splines oder Linien, Bögen und offene Polylinien, die Ende an Ende eine Schleife schließen; jede Schleife wird eine Region und ersetzt die Objekte, aus denen sie kam. Bögen bleiben Bögen; Ellipsen und Splines werden zu kurzen geraden Segmenten. Was nicht geschlossen ist und keine Schleife schließt, bleibt, wie es ist, und es sagt, wie viele das sind. In der Zeichnung ist eine Region eine oder mehrere geschlossene Polylinien, die als unbenannte Gruppe zusammengehalten werden, sodass ein Klick die ganze Region wählt und eine Kopie eine eigene Region ist; andere Programme, die die Datei öffnen, sehen geschlossene Polylinien.

Liegen Regionen in der Zeichnung, arbeiten {{cmd:UNION}}, {{cmd:SUBTRACT}} und {{cmd:INTERSECT}} auf der 2D-Registerkarte mit Regionen: `UNION` verbindet die gewählten Regionen zu einer (Regionen, die getrennt liegen, werden eine Region aus mehreren Umrissen), `SUBTRACT` fragt nach den Regionen, von denen abgezogen wird, und dann nach denen, die weggenommen werden (ein Loch bleibt Teil der Region), `INTERSECT` behält die Fläche, die sie gemeinsam haben. Jeder nennt die Fläche des Ergebnisses und ist ein Rückgängig-Schritt. Sie lehnen ab, wenn nichts übrig bliebe oder nichts gemeinsam ist. Auf der 3D-Registerkarte und in einer Zeichnung ohne Regionen funktionieren dieselben Befehle wie bisher auf Volumenkörpern.

## Ändern

Aliasse: `MT`, `T`; oder {{ui:Absatz}} in der Symbolleiste. Absatztext, der auf eine Breite umbricht, an Ort und Stelle eingegeben.

- `Ersten Eckpunkt angeben`
- `Gegenüberliegende Ecke angeben [Höhe (H)/Ausrichten (J)/Zeilenabstand (L)/Drehung (R)/Breite (W)]`: Die Breite zwischen den zwei Ecken ist, wo der Text umbricht. `H` fragt `Höhe angeben`, `J` `Ausrichtung eingeben [TL/TC/TR/ML/MC/MR/BL/BC/BR] <TL>`, `L` `Zeilenabstand-Faktor eingeben (0.25 bis 4)`, `R` `Drehwinkel angeben`, `W` `Breite angeben (0 für keinen Umbruch)` und überspringt die zweite Ecke.
- Dann öffnet sich ein Kasten auf der Zeichnung: Geben Sie den Text ein, {{key:Enter}} für einen neuen Absatz, {{key:Mod+Enter}} oder ein Klick außerhalb beendet, {{key:Esc}} bricht ab. Seine Leiste setzt Höhe, Zeilenabstand, Breite und Ausrichtung. Siehe [Text und Beschriftungen hinzufügen](topic:text#write-a-note-that-wraps).

### TEXTEDIT

Aliasse: `ED`, `DDEDIT`; oder doppelklicken Sie einen Text. `Text zum Bearbeiten wählen`, wiederholt bis {{key:Enter}}: Jeder öffnet sich im selben Kasten. Gestartet auf einem gewählten oder doppelt angeklickten Text bearbeitet er diesen und endet.

### ERASE

Aliasse: `E`, `DELETE`; oder {{key:Delete}} drücken, wenn Objekte gewählt sind.

- `Objekte wählen` (entfällt, wenn schon Objekte gewählt sind)

### MOVE

Aliasse: `M`.

- `Objekte wählen`
- `Basispunkt angeben [Verschiebung (D)]`, `Zweiten Punkt angeben`
- `D`: `Verschiebung angeben`, eingegeben als `dx,dy`.
- Geben Sie bei `Zweiten Punkt angeben` einen Abstand ein (zum Beispiel `500`), um so weit in die Richtung zu verschieben, in die der Zeiger zeigt. Während Sie Wände verschieben, zeigt die Vorschau den lichten Abstand zur nächsten Wand, die parallel zu der verläuft, die Sie verschieben.

### COPY

Aliasse: `CO`, `CP`. Kopien, so oft Sie Punkte angeben.

`Anordnung (A)` bei der Abfrage des zweiten Punkts macht in einem Zug eine Reihe: Geben Sie die Anzahl der Elemente an (das Original zählt als eins), dann den Punkt, wohin die erste Kopie kommt; die anderen folgen im gleichen Abstand. `Einpassen (F)` macht diesen Punkt stattdessen den Ort der letzten Kopie, wobei die anderen gleichmäßig dazwischen verteilt werden.

- `Objekte wählen`
- `Basispunkt angeben [Verschiebung (D)]`
- `Zweiten Punkt angeben [Rückgängig (U)]`, wiederholt bis Enter. `U` nimmt die letzte Kopie zurück.

### ROTATE

Aliasse: `RO`.

- `Objekte wählen`, `Basispunkt angeben`
- `Drehwinkel angeben <letzter Winkel>`: in Grad, gegen den Uhrzeigersinn positiv; oder klicken Sie einen Punkt an, um zu ihm hin zu drehen.

### SCALE

Aliasse: `SC`.

- `Objekte wählen`, `Basispunkt angeben`
- `Skalierungsfaktor angeben`: geben Sie einen Faktor wie `0.5` oder `2` ein. Ein angeklickter Punkt gibt seinen Abstand vom Basispunkt als Faktor.

### MIRROR

Aliasse: `MI`.

- `Objekte wählen`
- `Ersten Punkt der Spiegellinie angeben`, `Zweiten Punkt der Spiegellinie angeben`
- `Quellobjekte löschen? [Ja/Nein] <N>`

### ALIGN

Aliasse: `AL`; oder {{ui:Ändern}} › {{ui:Mehr}} › {{ui:Ausrichten}}.

- `Objekte wählen`
- `Ersten Quellpunkt angeben`, `Ersten Zielpunkt angeben`
- `Zweiten Quellpunkt angeben (Enter zum Fortfahren)`, `Zweiten Zielpunkt angeben`
- `Dritten Quellpunkt angeben (Enter zum Fortfahren)`, `Dritten Zielpunkt angeben`
- Bei zwei Paaren: `Objekte anhand der Ausrichtungspunkte skalieren? [Ja/Nein] <N>`

Siehe [Objekte ausrichten](topic:modify-objects#align-objects).

### ALIGNTO

- `Objekte wählen` (oder die Auswahl), `Ausrichten [Links/Mitte/Rechts/Oben/Mitte vertikal/Unten] <Links>`, `An [Auswahl/Erstes/Letztes/Punkt] <Auswahl>`; `P` fragt nach dem Punkt. Die Auswahl bleibt.

### DISTRIBUTE

- `Objekte wählen` (mindestens drei), `Verteilen [Waagerecht/Senkrecht] <Waagerecht>`, `Gleichmäßig verteilen [Mitten/Abstände] <Abstände>`. Die äußeren zwei bleiben; die Auswahl bleibt.

### ALIGNPANEL

Aliasse: `ALP`; oder {{ui:Ändern}} › {{ui:Mehr}} › {{ui:Ausrichten und verteilen}}. Öffnet das Panel, das ALIGNTO und DISTRIBUTE per Klick ausführt.

### LASER

Aliasse: `LASERCUT`; oder {{ui:Ansicht}} › {{ui:Mehr}} › {{ui:Laser…}}. Öffnet das Laser-Panel über der Zeichnung: was jeder Layer tut (schneiden, ritzen, gravieren, füllen, Bild), die Vorschau, GRBL-G-Code zum Speichern sowie Rahmenfahrt und Senden über Web Serial. Siehe [Eine Zeichnung an einen Laser senden](topic:laser-cutting).

### STRETCH

Aliasse: `S`; oder {{ui:Strecken}}. `Objekte zum Strecken wählen`: Ziehen Sie Kreuzfenster (oder geben Sie `C` ein, oder `CP` für ein Kreuzpolygon) über die Enden, die bewegt werden sollen. `Basispunkt angeben [Verschiebung (D)]`, `Zweiten Punkt angeben`. Punkte innerhalb der Fenster bewegen sich: Linienenden, Polylinien-Eckpunkte (Bogensegmente behalten ihre Höhe), Bemaßungspunkte; Kreise, Ellipsen, Text, Punkte und Blöcke bewegen sich ganz, wenn ihr Mittelpunkt oder Einfügepunkt innen liegt. Eine Auswahl, die vor dem Befehl getroffen wurde, behält die Kreuzfenster (und Lassos), die sie erzeugt haben, sodass sie gleich strecken. Ohne Fenster bewegen sich die Objekte ganz.

### ARRAY, ARRAYRECT, ARRAYPOLAR

Aliasse: `AR`; oder {{ui:Anordnung}}. `Objekte wählen`, dann `Art der Anordnung eingeben [Rechteckig/Polar (PO)] <Rechteckig>` (nur bei ARRAY).

- Rechteckig beginnt mit 4 Spalten × 3 Zeilen, im 1,5-fachen Abstand der Größe der Objekte, als Vorschau. `Option eingeben [Anzahl (COU)/Abstand (S)/Spalten (COL)/Zeilen (R)/Beenden (X)] <X>`: `COU` fragt nach Spalten und Zeilen, `S` nach den Abständen zwischen Spalten und zwischen Zeilen (negativ geht nach links oder unten), `COL` und `R` je eine Richtung.
- Polar fragt `Mittelpunkt der Anordnung angeben`, beginnt mit 6 Elementen rundherum und gedreht. `Option eingeben [Elemente (I)/Füllwinkel (F)/Elemente drehen (ROT)/Beenden (X)] <X>`: `I` Elemente, `F` der Winkel, der gefüllt wird (+ gegen den Uhrzeigersinn, − im Uhrzeigersinn), `ROT` Ja oder Nein.
- {{key:Enter}} (Beenden) erstellt die Kopien als gewöhnliche Objekte. Ein Rückgängig-Schritt.
- `AS` (Assoziativ) wechselt zwischen einfachen Kopien und einer Anordnung, die bearbeitbar bleibt: ein Objekt, das Sie später mit {{cmd:ARRAYEDIT}} ändern, über seine Griffe oder in den Eigenschaften. Die Wahl wird gemerkt ({{cmd:ARRAYASSOCIATIVITY}}); am Anfang steht sie auf einfachen Kopien.

### ARRAYPATH

Kopien entlang einer Kurve. `Objekte wählen`, dann `Pfadkurve wählen`: eine Linie, ein Bogen, ein Kreis, eine Ellipse, eine Polylinie oder ein Spline (nicht eines der Objekte, die angeordnet werden). Der Pfad beginnt an seinem Ende, das den Objekten näher liegt, und das erste Element sind die Objekte dort, wo sie sind.

- `Option eingeben [Methode (M)/Elemente (I)/Abstand (SP)/Ausrichten (AL)/Assoziativ (AS)/Beenden (X)] <X>`, mit einer Vorschau. `M`: `Teilen` verteilt die Elemente gleichmäßig über den ganzen Pfad, `Messen` setzt eins in jedem festen Abstand entlang. `I`: die Anzahl der Elemente (bei Messen bedeutet 0 so viele, wie passen; eine Zahl über das Ende des Pfads hinaus wird auf das beschränkt, was passt). `SP`: der Abstand zwischen den Elementen entlang des Pfads (schaltet auf Messen um). `AL`: Ja dreht jedes Element so, dass es dem Pfad folgt, Nein hält sie aufrecht.
- `AS` wie in {{cmd:ARRAY}}. Ist es an, behält die Anordnung ihre eigene Kopie der Pfadform: Ein späteres Bearbeiten der Pfadkurve verschiebt die Elemente nicht.
- Es lehnt einen Pfad ab, der keine Kurve ist, und ein einzelnes Element.

### ARRAYEDIT

Ändert eine Anordnung, die mit Assoziativ gemacht wurde. `Anordnung wählen` (oder vorher wählen). Er gibt aus, wie die Anordnung jetzt ist, und fragt, bis {{key:Enter}}:

- Rechteckig: `COL` Spalten und ihr Abstand, `R` Zeilen und ihr Abstand, `A` der Winkel, unter dem die Spalten verlaufen.
- Polar: `I` Elemente, `F` der Füllwinkel, `ROT` Elemente drehen Ja oder Nein.
- Pfad: `M` Teilen oder Messen, `I` Elemente, `SP` Abstand, `AL` am Pfad ausrichten.
- `S` (Quelle) öffnet die Objekte, die die Anordnung wiederholt, für sich, wie der Blockeditor. Zeichnen und bearbeiten Sie dort; {{cmd:ARRAYCLOSE}} speichert oder verwirft, und jedes Element folgt.
- `REP` (Ersetzen): `Ersatzobjekte wählen`, `Basispunkt der Ersatzobjekte angeben`, dann die Elemente anklicken, die ersetzt werden sollen, und {{key:Enter}}. Diese Elemente zeigen stattdessen den Ersatz; die Ersatzobjekte verlassen die Zeichnung und leben in der Anordnung. `RES` (Zurücksetzen) zeigt die Quellobjekte in jedem Element wieder.
- Jede Änderung ist ein Rückgängig-Schritt. Es lehnt einfache Kopien, eine einfache Blockreferenz und eine Anordnung auf einem gesperrten Layer ab.

Dieselben Zahlen stehen in den Eigenschaften unter Anordnung, und die Anordnung hat Griffe: Ihr Basispunkt verschiebt sie, der Griff am zweiten Element setzt den Abstand, der Griff hinter dem letzten Element setzt die Anzahl (polar: das zweite Element setzt, wie viele Elemente, das letzte den Füllwinkel). {{cmd:EXPLODE}} macht eine Anordnung wieder zu einfachen Kopien.

### ARRAYCLOSE

Beendet {{cmd:ARRAYEDIT}} Quelle: `Änderungen an den Quellobjekten der Anordnung speichern? [Speichern/Verwerfen] <Speichern>`. Es sagt es, wenn keine Quellobjekte einer Anordnung offen sind. {{cmd:BCLOSE}} tut dasselbe.

### ARRAYASSOCIATIVITY

`Neuen Wert für ARRAYASSOCIATIVITY eingeben (1 = Anordnungen bleiben bearbeitbar, 0 = einfache Kopien)`. Legt fest, womit {{cmd:ARRAY}}, ARRAYRECT, ARRAYPOLAR und {{cmd:ARRAYPATH}} beginnen; ihre Option `AS` ändert dieselbe Einstellung. In diesem Browser gemerkt.

### OFFSET

Aliasse: `O`. Linien, Bögen, Kreise und Polylinien.

Wo eine Polylinie sich nach außen bewegt und ihre geraden Segmente an einer Ecke auseinanderlaufen, entscheidet {{cmd:OFFSETGAPTYPE}}, wie die Lücke geschlossen wird.

- `Versatzabstand angeben [Durch (T)] <letzter Abstand, oder Durch>`
- `Zu versetzendes Objekt wählen [Beide Seiten: Aus, Abschluss: Keiner] [Beide (B)/Abschluss (C)]` (nicht bei Durch angeboten): `B` schaltet Beide Seiten ein oder aus, `C` wählt die Enden `N` Keiner, `F` Flach oder `R` Rund. Mit eingeschalteten Beiden Seiten gibt es keine Seitenabfrage: Ein Klick macht die Kopie auf jeder Seite zugleich, zuerst unter dem Zeiger gezeigt. Eine offene Linie, ein Bogen oder eine Polylinie mit Abschluss Flach oder Rund wird EINE geschlossene Polylinie (ein Schlitz oder ein Wandumriss; die runden Enden sind Halbkreise). Mit Keiner bekommen Sie die zwei Kopien. Eine geschlossene Polylinie oder ein Kreis ergibt seine Kopie innen und außen ohne Abschlüsse. Kann eine Seite nicht gemacht werden (der Abstand ist größer als ein Radius oder eine innere Ecke), kommt `Zu weit versetzen nicht möglich` und nichts wird hinzugefügt. Ein Rückgängig-Schritt pro Klick; beide Einstellungen bleiben für die Sitzung. Beide Seiten wird mit Durch nicht verwendet, weil ein Punkt schon Abstand und Seite gibt. Noch nicht versucht: Splines und Ellipsen (OFFSET nimmt sie nicht), Polylinien mit Breite, enge Kurven, deren Ergebnis sich selbst kreuzt.
- Ohne Beide Seiten: `Zu versetzendes Objekt wählen`, dann `Punkt auf der zu versetzenden Seite angeben` (oder, mit Durch, `Durchgangspunkt angeben`), wiederholt bis Enter.

### OFFSETGAPTYPE

- `Versatz-Eckenlücken: 0 verlängern, 1 abrunden, 2 abfasen`: wie {{cmd:OFFSET}} die Lücken an den äußeren Ecken einer Polylinie schließt. `0` verlängert die Segmente, bis sie sich treffen (die Startvorgabe), `1` verbindet sie mit einem Bogen um die alte Ecke, `2` mit einem geraden Schnitt. Innere Ecken und Bogensegmente sind nicht betroffen. Für diese Sitzung behalten.

### EXTRIM

{{cmd:EXTRIM}} stutzt alles auf einer Seite einer Kante. Wählen Sie die Schneidekante (eine Linie, einen Bogen, einen Kreis, eine Polylinie, eine Ellipse, einen Spline oder eine Konstruktionslinie) und dann einen Punkt auf der Seite, die freigemacht werden soll: Jede Linie, jeder Bogen, Kreis, jede Polylinie und Konstruktionslinie, die die Kante kreuzt, verliert ihren Teil auf dieser Seite, wo sie an der Kante beginnt. Während Sie die Seite wählen, folgen die Stücke, die wegfallen würden, dem Zeiger. Bei einer geschlossenen Kante sind die Seiten innen und außen. Objekte, die die Kante nur berühren, sowie Text, Schraffuren, Splines und Ellipsen, die sie kreuzen, bleiben, wie sie sind. Ein Rückgängig-Schritt.

### TRIMEXTENDMODE

- `Neuen Wert für TRIMEXTENDMODE eingeben (1 Schnell, 0 Standard)`: wie {{cmd:TRIM}} und {{cmd:EXTEND}} beginnen. `1` Schnell: jedes Objekt ist eine Schneidekante oder Begrenzung. `0` Standard: Sie wählen zuerst die Kanten. Auch `(setvar "TRIMEXTENDMODE" 0)` in LISP.

### TRIM

Aliasse: `TR`. Gibt zuerst `Aktuelle Einstellungen: Schnellmodus (TRIMEXTENDMODE 1), Kanten: Nicht verlängern, Ziehen zeichnet einen Pfad` aus. Im Schnellmodus ist jedes sichtbare Objekt eine Schneidekante, und ein Objekt, das nichts kreuzt, wird gelöscht; im Standardmodus fragt er zuerst `Schneidekanten wählen (Enter = jedes Objekt)` und schneidet nur dort.

- `Zu stutzendes Objekt wählen oder Umschalt-Klick zum Dehnen [Schneidekanten (T)/Zaun (F)/Kreuzen (C)/Modus (O)/Kante (E)/Löschen (R)/Rückgängig (U)]`, wiederholt: Klicken Sie das Stück an, das entfernt werden soll (es wird grau und gestrichelt, während der Zeiger darauf ruht), ziehen Sie einen Pfad durch mehrere Stücke (alle gehen in einem Schritt), oder klicken Sie zwei leere Stellen für einen Zaun dazwischen. {{key:Shift}} dehnt stattdessen. `T` wählt Schneidekanten (Standardmodus), `F` fragt Zaunpunkte, `C` zwei Fensterecken (Stücke, die teilweise drin liegen, gehen), `O` fragt `Stutzmodus-Option eingeben [Schnell/Standard]`, `E` fragt `Modus für implizite Kantenverlängerung eingeben [Verlängern/Nicht verlängern]` (EDGEMODE), `R` löscht gewählte Objekte, `U` macht den letzten Klick oder Zug rückgängig. Enter beendet. Siehe [Stutzen und Dehnen](topic:trim-and-extend).

- Ein Klick auf eine Schraffur schneidet die Schraffur: Die Schneidekanten teilen die schraffierte Fläche, und das angeklickte Stück wird entfernt (keine gezeichnete Kontur bleibt an seiner Stelle). Die Schraffur behält ihr Muster oder ihren Farbverlauf; eine Schraffur, die mit ihrer Begrenzung verbunden war, ist danach nicht mehr verbunden, weil sie sie nicht mehr füllt. Es sagt es, wenn keine Schneidekante die Schraffur dort teilt, wenn der Klick neben der Schraffur liegt und wenn nichts übrig bliebe (dann {{cmd:ERASE}} verwenden). Ein gezogener Pfad oder Zaun schneidet keine Schraffuren.

### EXTEND

Aliasse: `EX`. Dasselbe wie TRIM in umgekehrter Richtung: `Zu dehnendes Objekt wählen oder Umschalt-Klick zum Stutzen [Begrenzungskanten (B)/Zaun (F)/Kreuzen (C)/Modus (O)/Kante (E)/Rückgängig (U)]`. Ein Klick verlängert das Ende, das ihm am nächsten liegt, bis zur nächsten Begrenzung; ein gezogener Pfad oder Zaun verlängert jedes Objekt, das er kreuzt; {{key:Shift}} stutzt. `B` wählt Begrenzungskanten (Standardmodus). Modus und Kante werden mit TRIM geteilt.

### LINKVIEWS

Aliasse: `SYNCVIEWS`; oder {{ui:Ansicht}} › {{ui:Mehr}} › {{ui:Ansichten der Teilfenster koppeln}}, oder das Kettensymbol auf den Zeichnungs-Tabs. `Ansichten der Teilfenster koppeln [EIN/AUS]` (Enter wechselt in den anderen Zustand): Solange es an ist, verschiebt oder zoomt ein Pan oder Zoom im aktiven Teilfenster jedes Teilfenster, das dieselbe Art Raum zeigt. Siehe [Den Bildschirm teilen](topic:split-screen).

### OPENIN3D

Keine Aliasse; oder {{ui:Ansicht}} › {{ui:Mehr}} › {{ui:In ModelCraft öffnen}}, wo die 3D-Modellierungs-App eine übergebene Zeichnung annimmt. Öffnet sie dort in einem neuen Tab, als DWG (nichts wird hochgeladen). Blockiert der Browser den Tab, sagt es das.

### LASSOMODE

`Neuen Wert für LASSOMODE eingeben (1 = Lasso, 0 = Rechteck)`: was Drücken und Ziehen auf einer leeren Stelle zeichnet. Dasselbe wie Einstellungen › CadCraft › Zum Auswählen ziehen. Siehe [Lasso-Auswahl](topic:lasso-selection).

### FILLET

Aliasse: `F`. Linien, Bögen, Kreise und Polylinien. Gibt zuerst `Aktuelle Einstellungen: Modus = TRIM, Radius = 0` aus.

- `Erstes Objekt wählen [Rückgängig (U)/Polylinie (P)/Radius (R)/Stutzen (T)/Mehrfach (M)]`
  - `R` fragt `Radius der Abrundung angeben <letzter>`. `T` fragt `Stutzmodus-Option eingeben [Stutzen/Nicht stutzen]`: Bei Nicht stutzen bleiben die Objekte, wie sie sind, und nur der Bogen wird hinzugefügt.
  - `M` hält den Befehl für weitere Ecken offen, bis {{key:Enter}}; `U` nimmt die letzte Ecke zurück, ohne den Befehl zu verlassen.
  - `P` fragt `2D-Polylinie wählen [Radius]` und rundet jede Ecke, an der zwei gerade Segmente zusammentreffen. Abrundungen, die sie schon hat, werden durch den neuen Radius ersetzt; Radius 0 entfernt sie. Ecken, deren Seiten für den Radius zu kurz sind, bleiben und werden gezählt.
- `Zweites Objekt wählen oder Umschalt-Klick für eine scharfe Ecke [Radius (R)]`. Halten Sie {{key:Shift}} beim Klicken für eine scharfe Ecke, unabhängig vom Radius.

Klicken Sie jedes Objekt auf dem Teil an, den Sie behalten wollen. Zwei Linien, die sich nicht treffen, werden verlängert. Zwei parallele Linien bekommen einen Halbkreis quer über die Lücke, am Ende der ersten Linie, das Ihrem Klick am nächsten liegt. Ein Kreis wird nie geschnitten. Zwei Segmente derselben Polylinie, die nebeneinander liegen, bekommen den Bogen innerhalb der Polylinie; eine Polylinie und ein anderes Objekt funktionieren, wenn der Schnitt auf das erste oder letzte Segment der Polylinie fällt.

### CHAMFER

Aliasse: `CHA`. Linien und die geraden Segmente von Polylinien. Gibt zuerst die aktuellen Abstände (oder Länge und Winkel) aus.

- `Erste Linie wählen [Rückgängig (U)/Polylinie (P)/Abstand (D)/Winkel (A)/Stutzen (T)/Methode (E)/Mehrfach (M)]`
  - `D` fragt `Ersten Fasenabstand angeben <letzter>` und `Zweiten Fasenabstand angeben <der erste>`: Der erste wird von der ersten Linie abgeschnitten, die Sie wählen, der zweite von der anderen.
  - `A` fragt `Fasenlänge auf der ersten Linie angeben` und `Fasenwinkel von der ersten Linie angeben`.
  - `E` (Methode) wählt, welche der beiden die nächste Fase verwendet. `T`, `M`, `U` und `P` funktionieren wie bei {{cmd:FILLET}}.
- `Zweite Linie wählen oder Umschalt-Klick für eine scharfe Ecke [Abstand (D)/Winkel (A)/Methode (E)]`. {{key:Shift}}+Klick macht eine scharfe Ecke.

Ein Abstand, der länger als die Linie ist, wird abgelehnt (`Abstand ist zu groß.`).

### BREAK und BREAKATPOINT

Aliasse: `BR`. `Objekt wählen` (wo Sie klicken, ist der erste Punkt), `Zweiten Trennpunkt angeben [Erster Punkt (F)]`; `F` fragt `Ersten Trennpunkt angeben` und `Zweiten Trennpunkt angeben`. Der Teil dazwischen wird entfernt; bei einem Kreis gegen den Uhrzeigersinn ab dem ersten Punkt. BREAKATPOINT fragt `Trennpunkt angeben` und teilt das Objekt dort in zwei (nicht bei einem Kreis).

### LENGTHEN

Aliasse: `LEN`. `Objekt zum Messen wählen [Differenz (DE)/Prozent (P)/Gesamt (T)/Dynamisch (DY)]`: Ein Klick gibt `Aktuelle Länge` aus (und bei einem Bogen den eingeschlossenen Winkel) und fragt `Neue Gesamtlänge eingeben`, mit der aktuellen Länge als Standard: Eine Zahl setzt sie sofort (das Ende, das dem Klick am nächsten liegt, bewegt sich), {{key:Enter}} behält sie. `DE` fragt `Längenänderung eingeben (negativ kürzt) [Winkel (A)]`, `P` `Prozentuale Länge eingeben`, `T` `Gesamtlänge angeben [Winkel (A)]`, `DY` zieht. Dann `Zu änderndes Objekt wählen <Modus und Betrag> [Rückgängig (U)/Differenz (DE)/Prozent (P)/Gesamt (T)/Dynamisch (DY)]`, wiederholt: Das Ende, das dem Klick am nächsten liegt, bewegt sich; ein Modusbuchstabe wechselt den Modus. Beim ersten Mal fragt {{key:Enter}} bei der ersten Abfrage nach der Gesamtlänge, statt eine gemerkte zu verwenden. Linien, Bögen und offene Polylinien.

### JOIN

Aliasse: `J`. `Objekte zum Verbinden wählen`. Linien, Bögen und offene Polylinien, die Ende an Ende aneinanderstoßen, werden zu Polylinien (geschlossen, wenn die Kette sich schließt); Linien auf einer Geraden werden zu einer Linie; Bögen eines Kreises werden zu einem Bogen oder dem Kreis. Die Historie sagt, wie viele Objekte verbunden wurden und wie viele nicht.

### MATCHPROP

Aliasse: `MA`, `PAINTER`. `Quellobjekt wählen`, dann `Zielobjekte wählen [Einstellungen (S)]` und {{key:Enter}}. Kopiert Layer und Farbe und zwischen Objekten derselben Art die Texthöhe und -breite, die Bemaßungsmaße oder das Schraffurmuster. `S` fragt `Eigenschaft ein- oder ausschalten [Farbe (C)/Layer (LA)/Text (T)/Bemaßung (D)/Schraffur (H)]`, wiederholt bis {{key:Enter}}; die Wahl bleibt für die Sitzung.

### EXPLODE

Aliasse: `X`. Polylinien werden zu Linien und Bögen, Blockreferenzen werden zu ihren Objekten, Bemaßungen werden zu Linien, Pfeilspitzen und Text. Eine Anordnung, die bearbeitbar bleibt ({{cmd:ARRAYEDIT}}), wird zu einfachen Kopien ihrer Objekte.

- `Objekte wählen`

### GROUP

Aliasse: `G`. {{cmd:GROUP}} gibt den gewählten Objekten einen Namen, den sie gemeinsam haben. Wählen Sie die Objekte und geben Sie dann einen Namen ein (ohne Leerzeichen; `?` listet die Gruppen; Enter macht eine unbenannte Gruppe) und, bei einer benannten Gruppe, eine optionale Beschreibung. Von da an wählt ein Klick auf eines davon oder ein Fenster, das eines aufnimmt, sie alle, sodass sie zusammen verschoben, kopiert und gelöscht werden; jedes Objekt bleibt trotzdem sein eigenes Objekt. Ein Objekt kann in mehreren Gruppen sein. Eine Kopie einer ganzen Gruppe ist eine neue unbenannte Gruppe; eine Kopie eines einzelnen Mitglieds tritt der Gruppe bei. Gruppen gehören zum Bereich, in dem sie erstellt wurden (Modell oder Blatt). Sie bleiben erhalten, wenn Sie als DWG oder DXF speichern und die Datei in CadCraft wieder öffnen; DXF-2000-Dateien tragen sie auch als Gruppenobjekte für andere Programme, und Gruppen, die in einem anderen Programm erstellt wurden, werden beim Öffnen einer DXF oder DWG gelesen.

### UNGROUP

{{cmd:UNGROUP}} löst Gruppen auf: Wählen Sie Objekte aus den Gruppen (jede Gruppe, in der sie sind, wird aufgelöst) oder geben Sie `Name` und den Namen der Gruppe ein. Die Objekte bleiben in der Zeichnung. Ein Rückgängig-Schritt stellt die Gruppen wieder her.

### GROUPEDIT

{{cmd:GROUPEDIT}} ändert eine Gruppe. Wählen Sie eines ihrer Objekte oder geben Sie `Name` und ihren Namen ein; eine schon gewählte Gruppe wird so genommen, wie sie ist. Dann: `Hinzufügen` (Objekte, einzeln gewählt, nicht Gruppe für Gruppe), `Entfernen` von Objekten, `Umbenennen` der Gruppe, ihre `Beschreibung` ändern oder `Auswählbar` setzen (ob ein Klick auf ein Objekt die ganze Gruppe wählt). `Beenden (X)` oder Enter endet. Eine Gruppe ohne Objekte ist weg.

### PICKSTYLE

- `Gruppenauswahl: 0 ein Klick wählt ein Objekt, 1 seine ganze Gruppe`: Mit `1` (die Startvorgabe) wählt ein Klick oder ein Fenster auf einem gruppierten Objekt seine ganze Gruppe; mit `0` einzelne Objekte, sodass Sie ein Mitglied bearbeiten können. Für diese Sitzung behalten.

## Zwischenablage

Die eigene Zwischenablage von CadCraft: Sie funktioniert innerhalb einer Zeichnung, zwischen Zeichnungen und zwischen CadCraft-Tabs in diesem Browser. Siehe [Kopieren, Einfügen und Duplizieren](topic:copy-paste).

### COPYCLIP

{{key:Mod+C}} oder {{ui:Kopieren}} in der Gruppe {{ui:Bearbeiten}}. Kopiert Objekte in die Zwischenablage, mit den Blöcken und Layern, die sie verwenden. Die Objekte bleiben gewählt.

- `Zu kopierende Objekte wählen` (entfällt, wenn Objekte schon gewählt sind)

### CUTCLIP

{{key:Mod+X}} oder {{ui:Ausschneiden}} im Menü {{ui:Mehr}}. Kopiert Objekte in die Zwischenablage und löscht sie danach (ein Rückgängig-Schritt).

- `Auszuschneidende Objekte wählen` (entfällt, wenn Objekte schon gewählt sind)

### COPYBASE

Kopiert Objekte mit einem Basispunkt, den Sie wählen, in die Zwischenablage; das Einfügen setzt diesen Punkt an die Stelle.

- `Basispunkt angeben`
- `Zu kopierende Objekte wählen`

### PASTECLIP

{{key:Mod+V}} oder {{ui:Einfügen}} in der Gruppe {{ui:Bearbeiten}}. Die Kopie folgt dem Cursor und hängt an der unteren linken Ecke ihrer Ausdehnung (oder ihrem Mittelpunkt oder dem Punkt von `COPYBASE`; siehe [CadCraft-Einstellungen](topic:settings)).

- `Einfügepunkt angeben`

Die eingefügten Objekte sind gewählt. Ein Block, den die Zeichnung schon unter demselben Namen hat, behält die Definition dieser Zeichnung.

Ist eine in MarkupCraft kopierte Fläche neuer als das, was CadCraft kopiert hat (und jünger als 6 Stunden), fügen {{key:Mod+V}} und `PASTECLIP` stattdessen diese Fläche ein: siehe `PASTEAREA`.

### PASTEAREA

Aliasse: `PAREA`. {{ui:Kopierten Bereich einfügen}} im Menü {{ui:Mehr}}. Fügt einen Bereich, der in MarkupCraft mit {{ui:Bereich kopieren}} kopiert wurde, in seiner wahren Größe als Bild ein. Siehe [Bilder in einer Zeichnung](topic:pictures).

- `Die untere linke Ecke des kopierten Bereichs angeben`
- `Papiergröße skalieren um (100 für ein Blatt im Maßstab 1:100; Punkte: zwei Punkte darauf und ihr wahrer Abstand) [Punkte] <1>` (nur wenn das Blatt keinen Zeichnungsmaßstab hatte): eine Zahl, {{key:Enter}} für die Papiergröße oder `P`, dann `Erster Punkt auf dem eingefügten Bereich`, `Zweiter Punkt auf dem eingefügten Bereich` und ihr wahrer Abstand.

### PASTEORIG

{{key:Mod+Shift+V}} oder {{ui:An gleicher Position einfügen}} im Menü {{ui:Mehr}}. Fügt an den Koordinaten ein, von denen die Objekte kopiert wurden. Fragt nichts.

### DUPLICATE

Aliasse: `DUP`. {{key:Mod+D}} oder {{ui:Duplizieren und verschieben}} im Menü {{ui:Mehr}}. Eine Kopie der Objekte wandert vom Ort, an dem sie steht, mit dem Zeiger; {{key:Esc}} lässt nichts zurück. Benutzt die Zwischenablage nicht.

- `Zu duplizierende Objekte wählen` (entfällt, wenn Objekte schon gewählt sind)
- `Angeben, wohin die Kopie kommt (Esc lässt nichts zurück)`: klicken, einen Punkt eingeben, `@dx,dy` (vom Ort des Zeigers aus), oder einen Abstand zum Cursor hin.

### SELECT

Fragt `Objekte wählen` (mit allen Optionen unten) und lässt, was Sie gewählt haben, ausgewählt für den nächsten Befehl oder für `P` später.

### QSELECT

Aliasse: `QS`. Im Browser das Dialogfeld {{ui:Schnellauswahl}} (siehe [Objekte wählen](topic:select-objects#select-by-a-rule-quick-select)). Ohne es fragt die Befehlszeile `Objekttyp eingeben`, `Eigenschaft eingeben`, `Operator eingeben [=/<>/>/</*/Alle wählen] <=>` und `Wert eingeben`. Die Treffer werden zur Auswahl.

### SELECTSIMILAR

Aliasse: `SIM`. `Objekte wählen [Einstellungen (SE)]` (oder die aktuelle Auswahl): wählt jedes Objekt desselben Typs mit demselben Layer und derselben Farbe (und Blocknamen, Schraffurmuster). `SE` fragt `Eigenschaft ein- oder ausschalten [Layer (LA)/Farbe (CO)/Name (NA)/Muster (PA)/Höhe (HE)]`, wiederholt bis {{key:Enter}}.

### SELLINE, SELCRV, SELARC, SELCIRCLE, SELPOLY, SELHATCH, SELBLOCK, SELPOINT, SELDIM, SELTEXT, SELCOLOR, SELLAYER, SELDUP, SELALL, SELNONE, SELINVERT, SELLAST, SELPREV

Ein Wort, kein Dialog: Jeder fügt jedes Objekt dieser Art, das Sie bearbeiten können, der aktuellen Auswahl hinzu, und gibt aus, wie viele er hinzugefügt hat und wie viele gewählt sind („4 hinzugefügt, 4 gewählt.“). Objekte auf gesperrten, gefrorenen oder ausgeschalteten Layern bleiben draußen. {{cmd:SELLINE}} Linien; {{cmd:SELCRV}} Bögen, Kreise, Ellipsen, Polylinien und Splines; {{cmd:SELARC}}, {{cmd:SELCIRCLE}}, {{cmd:SELPOLY}}, {{cmd:SELHATCH}}, {{cmd:SELBLOCK}}, {{cmd:SELPOINT}}, {{cmd:SELDIM}} und {{cmd:SELTEXT}} jeweils eine Art. {{cmd:SELCOLOR}} fragt nach einer Farbe (einer Zahl, `#rrggbb` oder `BYLAYER`) oder einem Klick auf ein Objekt, und nimmt jedes Objekt, das in dieser Farbe gezeichnet ist, einschließlich eines Objekts, das seine Farbe von seinem Layer nimmt. {{cmd:SELLAYER}} fragt nach einem Layernamen oder einem Klick auf ein Objekt auf diesem Layer. {{cmd:SELDUP}} wählt die zusätzlichen Kopien von Objekten, die zweimal oder öfter gezeichnet wurden (die {{cmd:OVERKILL}} löschen würde), nicht das erste jeder Art. {{cmd:SELALL}} fügt alles hinzu; {{cmd:SELNONE}} hebt die Auswahl auf; {{cmd:SELINVERT}} wählt, was jetzt nicht gewählt ist; {{cmd:SELLAST}} fügt das zuletzt gezeichnete Objekt hinzu; {{cmd:SELPREV}} fügt die Objekte der vorigen Auswahl hinzu.

Die Auswahl bleibt nach dem Befehl, sodass der nächste Befehl mit ihr arbeitet: `SELLAYER`, `WALLS`, dann `ERASE`. Da jedes ein Wort ist, lässt es sich eingeben, in einem Skript oder einem Symbolleisten-Makro hinterlegen, und sie erscheinen unter Bearbeiten. Führen Sie dasselbe Wort noch einmal aus, und es fügt nichts Neues hinzu.

### FIND

Keine Aliasse; oder {{ui:Bearbeiten}} › {{ui:Mehr}} › {{ui:Suchen und Ersetzen}}. Im Browser das Dialogfeld {{ui:Suchen und Ersetzen}} (siehe [Text und Beschriftungen hinzufügen](topic:text#find-and-replace-words)). Ohne es: `Zu suchenden Text eingeben`, dann `Ersatztext eingeben (Enter: gefundenes auswählen)`. Sucht in Text, Attributwerten und Bemaßungstext, auf dem offenen Tab oder in der Auswahl.

### SELECTALL und DESELECT

`SELECTALL` (Alias `AI_SELALL`, {{key:Mod+A}}) wählt jedes Objekt, das Sie auf dem offenen Tab bearbeiten können. `DESELECT` (Aliasse `AI_DESELECT`, `SELECTNONE`; oder {{key:Esc}}) hebt die Auswahl auf.

## Bemaßungen

### DIMLINEAR

Aliasse: `DLI`, `DIMLIN`. Waagerechter oder senkrechter Abstand.

- `Ersten Maßhilfslinien-Ursprung angeben [Objekt wählen (S)]` (Enter oder `S`: `Bemaßungsobjekt wählen`, dann eine Linie, einen Bogen, einen Kreis oder ein Polyliniensegment anklicken)
- `Zweiten Maßhilfslinien-Ursprung angeben`
- `Lage der Maßlinie angeben [Text (T)/Waagerecht (H)/Senkrecht (V)/Gedreht (R)]`. `T` fragt nach Text (`<>` ist der gemessene Wert), `H` und `V` legen die Richtung fest, `R` fragt `Winkel der Maßlinie angeben <0>`.

### DIMALIGNED

Aliasse: `DAL`, `DIMALI`. Der wahre Abstand zwischen zwei Punkten.

- Ursprünge wie bei {{cmd:DIMLINEAR}}, dann `Lage der Maßlinie angeben [Text (T)]`.

### DIMANGULAR

Aliasse: `DAN`, `DIMANG`.

- `Bogen, Kreis oder Linie wählen oder Enter für einen Scheitelpunkt`
- Bogen: sein Winkel. Kreis: `Zweiten Winkelendpunkt angeben`. Linie: `Zweite Linie wählen`. Enter: `Winkelscheitelpunkt angeben`, `Ersten Winkelendpunkt angeben`, `Zweiten Winkelendpunkt angeben`.
- `Lage der Maßlinie angeben [Text (T)]`: klicken Sie innerhalb des Winkels, den Sie messen wollen.

### DIMRADIUS und DIMDIAMETER

Aliasse: `DRA`, `DIMRAD`; `DDI`, `DIMDIA`.

- `Bogen oder Kreis wählen`, dann `Lage der Maßlinie angeben [Text (T)]`.

### DIMCONTINUE

Aliasse: `DCO`, `DIMCONT`. Setzt von der letzten linearen oder ausgerichteten Bemaßung fort, die gemacht wurde (oder fragt `Lineare oder ausgerichtete Bemaßung wählen`).

- `Zweiten Maßhilfslinien-Ursprung angeben [Rückgängig (U)]`, wiederholt bis Enter.

### DIMBASELINE

Aliasse: `DBA`, `DIMBASE`. Wie {{cmd:DIMCONTINUE}}, aber jede Bemaßung beginnt am ersten Ursprung und wird weiter außen gestapelt.

### DIMORDINATE

Aliasse: `DOR`, `DIMORD`. `Lage des Merkmals angeben`, dann `Endpunkt der Führungslinie angeben [Xdatum/Ydatum/Text]`. Schreibt, wie weit das Merkmal entlang X oder entlang Y vom BKS-Ursprung entfernt ist, auf einer Führungslinie: Eine Führungslinie, die überwiegend nach oben oder unten läuft, liest X, eine, die seitlich läuft, liest Y; `Xdatum` und `Ydatum` legen das fest. Setzen Sie den Ursprung zuerst mit {{cmd:UCS}} (ohne einen ist es der Punkt 0,0 der Zeichnung). Griffe verschieben das Merkmal, den Ursprung und das Ende der Führungslinie, und der Wert folgt. Als echte Koordinatenbemaßung in DWG und DXF gespeichert. Lehnt ein Führungsende auf dem Merkmal selbst ab.

### DIMARC

Aliasse: `DAR`. `Bogen oder Polylinien-Bogensegment wählen`, dann `Lage der Bogenlängenbemaßung angeben [Text (T)]`. Misst entlang des Bogens (nicht die Sehne) und schreibt das Bogensymbol vor den Wert. Lehnt einen vollen Kreis, eine Linie oder ein gerades Polyliniensegment ab. Eine DWG behält sie als Bogenlängenbemaßung; eine DXF behält sie als Winkelbemaßung mit der Länge als Text, und CadCraft öffnet sie wieder als Bogenlängenbemaßung.

### DIMJOGGED

Aliasse: `DJO`, `JOG`. `Bogen oder Kreis wählen`, `Ersatz für den Mittelpunkt angeben`, `Lage des Knicks angeben`. Eine Radiusbemaßung für eine Kurve, deren Mittelpunkt weit entfernt oder außerhalb des Blatts liegt: Die Maßlinie beginnt am Punkt, den Sie angeben, statt am Mittelpunkt, mit einem Knick darin, und schreibt trotzdem den wahren Radius. Eine DWG behält sie als abgeknickte Radiusbemaßung; eine DXF behält sie als Radiusbemaßung, und CadCraft öffnet sie wieder abgeknickt.

### DIMJOGLINE

Aliasse: `DJL`. `Bemaßung wählen, der ein Knick hinzugefügt werden soll [Entfernen]`, dann `Lage des Knicks angeben (oder Enter drücken)`. Setzt ein Knicksymbol auf die Linie einer linearen oder ausgerichteten Bemaßung, um zu zeigen, dass die Strecke nicht maßstabsgetreu gezeichnet ist; der Wert ändert sich nicht. `Entfernen` nimmt es weg. Lehnt andere Bemaßungsarten ab.

### QDIM

Keine Aliasse. `Geometrie zum Bemaßen wählen`, dann `Lage der Maßlinie angeben [Fortlaufend (C)/Versetzt (S)/Basislinie (B)/Koordinate (O)/Radius (R)/Durchmesser (D)/Bezugspunkt (datumPoint)]`. Bemaßt mehrere Objekte in einem Schritt, von den Enden von Linien und Polyliniensegmenten, den Mittelpunkten von Kreisen und Bögen, Punkten und Blockreferenzen. Eine Lage über oder unter den Objekten misst quer, eine daneben misst nach oben. `Fortlaufend` verkettet die Punkte, `Basislinie` misst alle vom ersten, `Versetzt` verschachtelt Paare von der Mitte nach außen, `Koordinate` gibt jedem Punkt seinen Abstand vom Bezugspunkt (`datumPoint` wählt einen neuen), `Radius` und `Durchmesser` bemaßen jeden gewählten Kreis und Bogen. Der Modus wird gemerkt. Alles, was er macht, ist ein Rückgängig-Schritt. Er sagt es, wenn weniger als zwei Punkte da sind oder keine Bögen oder Kreise für Radius und Durchmesser.

## Ansicht, Datei und Sonstiges

### ZOOM

Aliasse: `Z`.

- `Ecke des Fensters angeben, Maßstabsfaktor eingeben (nX) [Grenzen (E)/Alle (A)/Fenster (W)/Vorherige (P)/Maßstab (S)/Mitte (C)]`. Klicken Sie zwei Ecken für ein Fenster. `E`, `A` oder Enter: die ganze Zeichnung.
- `P` (Vorherige, oder {{ui:Vorherige}} in der Symbolleiste) geht zurück zur Ansicht davor, bis zu 10 Ansichten je Tab; eine Reihe von Mausrad-Schritten oder ein Verschieben zählt als eine Ansicht.
- Eine Zahl wie `2`, `2x` oder `0.5x` (oder `S` und dann die Zahl) zoomt um diesen Faktor herein oder heraus, um die Mitte des Bildschirms.
- `C` fragt `Mittelpunkt angeben` und `Höhe oder Vergrößerung eingeben (nX)`.

### PDFATTACH, PDFIMPORT und die PDF-Befehle

Aliasse: `PDFATT` für {{cmd:PDFATTACH}}, `PDFIM` für {{cmd:PDFIMPORT}}. {{cmd:PDFATTACH}} legt eine PDF-Seite unter die Zeichnung (Datei, Seite, Einfügepunkt, Maßstab, Drehung); {{cmd:PDFIMPORT}} macht die Linien, Kurven, Füllungen und den Text einer Seite zu Zeichnungsobjekten auf Layern, die nach der PDF benannt sind, in wahrer Größe, einem eingegebenen Maßstab oder skaliert aus zwei Punkten und einem wirklichen Abstand. {{cmd:PDFCLIP}} schneidet eine Unterlage zu, {{cmd:PDFADJUST}} setzt Verblassen, Kontrast, Einfarbig oder schaltet sie aus, {{cmd:PDFLAYERS}} schaltet die eigenen Layer der PDF ein oder aus, und {{cmd:PDF}} gibt CadCraft die Dateien, die die Unterlagen einer Zeichnung verwenden, erneut. Siehe [PDF-Unterlagen](topic:pdf-underlay).

### AUTOCOMPLETE

Aliasse: `AUTOC`. Automatische Vervollständigung der Zeichnung: Wenn kein Befehl läuft, zeigt ein grauer Geist, was die eigenen Muster Ihrer Zeichnung als Nächstes sagen. {{cmd:AUTOCOMPLETE}} schaltet ihn `EIN` oder `AUS` (auch Einstellungen › CadCraft) oder `Zeigen` lässt, was er jetzt vorschlagen würde. **Tab** zeichnet den Geist als einen Rückgängig-Schritt, **Esc** verwirft ihn, bis sich die Zeichnung ändert. Er findet drei Dinge in den neuesten Objekten: die nächste Kopie von etwas, das zweimal oder öfter in gleichmäßigem Abstand gezeichnet wurde (Ständer, Stützen, Stufe und Auftritt einer Treppe), die nächsten Stufen einer Polylinientreppe und die fehlende Seite eines Raums oder einer Wandkette. Mitten in {{cmd:LINE}} oder {{cmd:PLINE}} ist der Geist der **nächste Punkt**: die nächste Stufe einer Treppe (Steigung, Auftritt, Steigung …), die vierte Ecke eines Rechtecks, der Punkt, der es schließt, oder noch ein gleicher Schritt. Führen Sie den Zeiger in seine Nähe und drücken Sie **Tab**, als hätten Sie dort geklickt; machen Sie weiter oder drücken Sie Enter. Auf diesem Computer nach Regeln berechnet, ohne Modell.

### AUTOSHEET

Aliasse: `ASH`. Blätter, die sich selbst anordnen. {{cmd:AUTOSHEET}} nimmt die Teile der Zeichnung (Ihre benannten Ansichten, die einzelnen Teile des Modells oder das ganze Modell), wählt eine Papiergröße (oder die, die Sie angeben), gibt jedem Teil einen Standardmaßstab (einen für alle oder den größten, den jedes verträgt) und ordnet die Ansichten in Zeilen auf neuen Blättern an, jeweils mit Schriftfeld und einer Beschriftung (Name und Maßstab) darunter. Was nicht auf ein Blatt passt, bekommt ein eigenes Blatt. Ein Rückgängig-Schritt. Auf diesem Computer nach Regeln berechnet, ohne Modell.

### PHOTOSKETCH

Aliasse: `PSK`. Fotoskizze in eine Zeichnung. Wählen Sie ein Foto (JPEG, PNG oder TIFF) einer Handskizze auf einem Blatt Papier. {{cmd:PHOTOSKETCH}} findet die vier Ecken des Blatts, begradigt die Perspektive, nimmt die Papiergröße, die Sie nennen (`Papier`, oder die nächste Standardgröße), und den `Maßstab` der Skizze (1 : n), dann zeichnet es die Stiftlinien als Linien, Bögen und Kreise nach, mit einem Layer für jede Stiftfarbe (schwarz, rot, blau, grün). Findet es den Rand des Papiers nicht, nimmt es das ganze Foto als Blatt und sagt es. Beschriftung wird weggelassen. Ein Rückgängig-Schritt. Auf diesem Computer mit klassischer Bildverarbeitung erledigt, ohne Modell, ohne etwas irgendwohin zu senden. Siehe auch die Befehle für gescannte Zeichnungen.

### AUTODIM

Aliasse: `ADIM`. Automatische Bemaßung nach Regeln. {{cmd:AUTODIM}} bemaßt die gewählten Objekte (oder die ganze Zeichnung) nach ihren waagerechten und senkrechten Kanten: eine Kette von Bemaßungen entlang der Seiten, die Sie wählen (`Seiten`), eine Gesamtbemaßung außen herum, die Breite jeder Öffnung (ein Abstand zwischen fluchtenden Wandlinien), ein Durchmesser für jede Lochgröße und mit `Raster` der Abstand der Rasterlinien. Eine Bemaßung, die schon da ist, wird nicht noch einmal gemacht. Ein Rückgängig-Schritt. Auf diesem Computer nach Regeln berechnet, ohne Modell.

### GRIDMOVE

Aliasse: `GM`. Das Verschieben einer Rasterlinie nimmt die ganze Gruppe mit. {{cmd:GRIDMOVE}} verschiebt eine Rasterlinie (eine Linie auf einem Layer, dessen Name Raster oder Achse enthält) und alles, was daran hängt: Wände, deren Ende auf der Linie liegt, dehnen sich, um ihr zu folgen; Wände entlang ihr bewegen sich ganz; Stützen (Blockreferenzen und Kreise auf der Linie), ihre Blase und Kennung bewegen sich, und Bemaßungen, deren Punkte darauf liegen, messen den neuen Abstand. Geben Sie zwei Punkte (nur der Teil quer zur Linie zählt) oder `Abstand`. Ein Rückgängig-Schritt nimmt alles zurück. Auf diesem Computer nach Regeln erledigt.

**Eine Rasterlinie erstellen.** Es gibt kein eigenes Rasterlinien-Objekt: Eine Rasterlinie ist eine gewöhnliche Linie auf einem Rasterlayer. Machen Sie einen Layer, dessen Name Raster oder Achse enthält (zum Beispiel `A-GRID`) und machen Sie ihn zum aktuellen Layer, zeichnen Sie eine {{cmd:LINE}} und setzen Sie ihre Kennung (A, B, 1, 2 …) als {{cmd:TEXT}} an ein Ende, in einen Kreis, wenn Sie eine Blase wollen. {{cmd:WALLGRID}} (Wände › An Rasterlinie sperren) sperrt dann eine Wand daran, und {{cmd:GRIDMOVE}} verschiebt sie mit allem, was daran hängt. {{cmd:GRID}} ist etwas anderes: das gepunktete Zeichenraster hinter der Zeichnung.

### DETAILS

Aliasse: `DET`. Details, die Sie finden. {{cmd:DETAILS}} führt die eigenen Details Ihrer Firma: `Hinzufügen` legt einen Block dieser Zeichnung in die Liste, `Liste` und `Entfernen` verwalten sie, und `Suchen` reiht sie für die Auswahl (oder für das, was Sie zuletzt gezeichnet haben) nach den Wörtern in ihren Layern, Blocknamen, Schraffurmustern und Notizen gegen den Namen und die Notizen jedes Details. So findet ein Fenstersturz Ihr Fensterbank-Blech. Wählen Sie eine Nummer und einen Punkt, um es zu platzieren. Mit eingeschaltetem `Hinweis` (auch Einstellungen › CadCraft) gibt die Auswahl von etwas, das ein Detail trifft, eine Zeile in der Statusleiste aus. Die Liste wird in diesem Browser auf diesem Computer gehalten, und diese Liste wird durchsucht. `Teilen` legt sie auch in Ihren Dokumente-Ordner (`.cadcraft/firm-details.json`, mit der Zeichnung jedes Blocks): `Holen` fügt hinzu, was Ihr Team hat und Sie nicht, `Senden` fügt hinzu, was Sie haben und Ihr Team nicht, `Beides` macht beides, und nichts wird auf einer Seite je entfernt. Öffnen Sie zuerst den Dokumente-Ordner ({{cmd:DOCUMENTS}}); ist dieser Ordner ein Ordner eines Team-Cloud-Plans, teilt das ganze Team eine Liste. Ein Detailelement im Bibliothek-Panel hat eine Schaltfläche **Zu den Details meiner Firma hinzufügen**, die es in dieselbe Liste legt. Auf diesem Computer nach Wörtern berechnet, ohne Modell.

### SKETCHFIX

Aliasse: `SKF`. Stiftskizzen werden zu exakter Geometrie. Drücken und ziehen Sie jeweils einen Freihandstrich (Stift, Maus oder Finger), dann Enter. Jeder Strich wird als Linie, Kreis, Bogen, Rechteck oder Polylinie gelesen: Fast waagerechte und senkrechte Linien werden genau waagerecht und senkrecht gemacht, ein geschlossener runder Strich wird zu einem Kreis, ein geschlossener Strich mit vier rechten Ecken zu einem Rechteck, und die Enden der Striche werden zusammengezogen und an die Enden gesetzt, die schon in der Zeichnung sind. Ein Rückgängig-Schritt. Auf diesem Computer nach Regeln berechnet, ohne Modell.

### SCANATTACH und die Befehle für gescannte Zeichnungen

Aliasse: `SCA` {{cmd:SCANATTACH}}, `SCS` {{cmd:SCANSCALE}}, `SCL` {{cmd:SCANALIGN}}, `SCD` {{cmd:SCANDESKEW}}, `SCC` {{cmd:SCANCLEAN}}, `SCR` {{cmd:SCANCROP}}, `SCE` {{cmd:SCANERASE}}, `SCT` {{cmd:SCANTRACE}}, `SCI` {{cmd:SCANINFO}}; {{cmd:RASTERSNAP}} hat keinen. Sie arbeiten an einem Bild, jeweils ein Rückgängig-Schritt. {{cmd:SCANATTACH}} fügt ein PNG, JPEG, TIFF (eine Seite oder alle) oder eine PDF-Seite ein, die ein Bild ist. {{cmd:SCANSCALE}} skaliert das Blatt aus zwei gewählten Punkten und dem wahren Abstand. {{cmd:SCANALIGN}} verschiebt und dreht es auf zwei Punkte (`Blatt an Passform skalieren` Ja/Nein). {{cmd:SCANDESKEW}} zeigt den Winkel der langen Linien des Blatts und dreht das Blatt, sobald Sie `Annehmen` oder einen `Wert` angeben. {{cmd:SCANCLEAN}} macht es schwarzweiß (`Schwelle` Auto/Adaptiv/Stufe, `Flecken`) und `Ausführen`. {{cmd:SCANCROP}} behält ein Fenster. {{cmd:SCANERASE}} löscht ein `Rechteck`, `Polygon` oder `Lasso`. {{cmd:SCANTRACE}} zeichnet Linien und Bögen auf einen neuen Layer nach (`Toleranz`, `Fenster`, `Bögen`, `Reste`, `Ausführen`) und meldet, was es fand und was es als Raster ließ. {{cmd:SCANINFO}} listet die ursprüngliche Datei und die Schritte. {{cmd:RASTERSNAP}} schaltet das Einrasten an den Linien gescannter Blätter EIN oder AUS. Siehe das Thema Gescannte Zeichnungen und das Nachzeichnen.

### REGEN und REGENALL

Aliasse: `RE` für {{cmd:REGEN}}, `REA` für {{cmd:REGENALL}}. Baut auf dem Bildschirm neu auf, was aus der Zeichnung gezeichnet wird: {{cmd:REGEN}} den Tab, den Sie ansehen (auf einem Blatt auch das Modell, das seine Ansichtsfenster zeigen), {{cmd:REGENALL}} jeden Tab, jedes Teilfenster und jede offene Zeichnung. Verwenden Sie sie, wenn das Bild nach einer skriptgesteuerten oder sehr großen Änderung veraltet wirkt oder ein Assistent die Zeichnung bearbeitet hat; die Zeichnung selbst wird nicht berührt, daher gibt es nichts zurückzunehmen.

### NAMEDVIEW

Aliasse: `NV`, `VIEWS`. `Option eingeben [?/Wiederherstellen (R)/Speichern (S)/Fenster (W)/Löschen (D)] <Wiederherstellen>`, dann der Name der Ansicht. `S` speichert die Ansicht auf dem Bildschirm, `W` ein Fenster, das Sie wählen, `R` zeigt eine gespeicherte Ansicht, `D` löscht eine, `?` listet die Ansichten dieses Tabs. Speichern unter einem vorhandenen Namen ersetzt sie; jede Änderung ist ein Rückgängig-Schritt. Ansichten gehören zu dem Tab, auf dem sie gespeichert wurden. DWG- und DXF-Dateien behalten sie (die Tabelle VIEW); die Ansichten eines Blatts kommen auf dem ersten Blatt zurück, da die Datei nicht sagt, welches.

### UNDO und REDO

Aliasse: `U` für {{cmd:UNDO}}; {{cmd:REDO}} hat keinen. Auch {{key:Mod+Z}} und {{key:Mod+Y}}.

### LAYER

Aliasse: `LA`. Springt zum Panel {{ui:Layer}}.

### LINETYPE, LWEIGHT, LTSCALE

{{cmd:LINETYPE}} (`LT`): `Linientyp für neue Objekte eingeben` — `VonLayer`, `VonBlock` oder ein Name (`?` listet sie auf: Durchgehend, die eigenen der Zeichnung, und DASHED, HIDDEN, CENTER, PHANTOM, DOT, DASHDOT, BORDER, DIVIDE mit ihren Größen `2` (halb) und `X2` (doppelt)). {{cmd:LWEIGHT}} (`LW`): die Linienstärke für neue Objekte in mm, oder `VonLayer`, `VonBlock`, `Standard`. {{cmd:LTSCALE}} (`LTS`): der Linientypfaktor der Zeichnung (rückgängig machbar). {{cmd:LWDISPLAY}} (`LWT`): `Linienstärken anzeigen [EIN/AUS]` — dasselbe wie die Schaltfläche {{ui:LWT}} in der Statusleiste. Siehe [Linienstärken und Linientypen](topic:units-papers-scales#line-weights-and-linetypes).

### RENAME, LAYMRG, LAYDEL

{{cmd:RENAME}} (`-RENAME`, `REN`): `Objekttyp zum Umbenennen eingeben [Layer (LA)/Block]`, `Alten Namen eingeben`, dann der neue Name; Objekte oder Referenzen folgen. {{cmd:LAYMRG}}: `Objekt auf dem zusammenzuführenden Layer wählen oder [Name]`, bis {{key:Enter}}, dann `Objekt auf dem Zielayer wählen oder [Name]` und `Y`. {{cmd:LAYDEL}}: `Objekt auf dem zu löschenden Layer wählen oder [Name]`, dann `Y`: Der Layer und jedes Objekt darauf gehen (nicht Layer 0, DEFPOINTS oder der aktuelle Layer). Jeweils ein Rückgängig-Schritt. Siehe [Eine Zeichnung mit Layern ordnen](topic:layers#rename-merge-and-delete-layers).

### LAYISO, LAYUNISO, LAYOFF, LAYFRZ, LAYMCUR, LAYON, LAYTHW

Layer durch Wählen von Objekten; auch im Menü {{ui:Werkzeuge}} des Panels {{ui:Layer}}. {{cmd:LAYISO}}: `Objekte auf dem/den zu isolierenden Layer(n) wählen`, dann {{key:Enter}}: jeder andere Layer geht aus. {{cmd:LAYUNISO}} schaltet sie wieder ein. {{cmd:LAYOFF}} und {{cmd:LAYFRZ}}: `Objekt auf dem Layer wählen, der ausgeschaltet (oder eingefroren) werden soll`, immer wieder; `U` nimmt das letzte zurück, {{key:Enter}} endet. {{cmd:LAYMCUR}}: `Objekt wählen, dessen Layer aktuell werden soll`. {{cmd:LAYON}} schaltet jeden Layer ein, {{cmd:LAYTHW}} taut jeden Layer auf. Jeder Befehl ist ein Rückgängig-Schritt. Siehe [Eine Zeichnung mit Layern ordnen](topic:layers#work-on-layers-by-picking-objects).

### LAYWALK

Öffnet das Fenster Layer durchgehen (auch {{ui:Werkzeuge}} › {{ui:Layer durchgehen}} im Panel {{ui:Layer}}): die Layer mit ihren Objektanzahlen; {{key:Up}} und {{key:Down}} zeigen jeweils einen Layer, ohne die Zeichnung zu ändern. {{ui:Objekte wählen}} markiert die Layer der Objekte, die Sie wählen; {{ui:Markierte bereinigen}} löscht leere Layer (ein Rückgängig-Schritt); {{ui:Beim Beenden wiederherstellen}} entscheidet, ob die Layer so bleiben, wie sie gezeigt wurden, wenn Sie schließen. Ohne Fenster listet es die Anzahlen in der Befehlszeile. Siehe [Eine Zeichnung mit Layern ordnen](topic:layers#walk-through-the-layers).

### LAYERSTATE, LAS, -LAYERSTATE

{{cmd:LAYERSTATE}} (`LAS`) öffnet das Dialogfeld {{ui:Layerzustände}}: die Liste gespeicherter Zustände, einen Namen und eine Notiz, {{ui:Aktuelle Layer speichern}}, {{ui:Umbenennen}}, {{ui:Löschen}} und {{ui:Wiederherstellen}} mit einem Kästchen für jede Eigenschaft (ein oder aus, gefroren, gesperrt, plotten, Farbe, Linientyp, Linienstärke, in neuen Ansichtsfenstern gefroren, Plotstil, Transparenz, Layerbeschreibung, aktueller Layer) und {{ui:Layer ausschalten, die nicht im Zustand enthalten sind}}. Das Dialogfeld sagt, wie viele Layer eine Wiederherstellung ändern würde. Ein Zustand hält die Einstellungen jedes Layers unter einem Namen; eine Wiederherstellung ist ein Rückgängig-Schritt, und der aktuelle Layer wird durch sie nie ausgeschaltet oder eingefroren. `-LAYERSTATE` fragt in der Befehlszeile, für Skripte: `Option für Layerzustand [? / Speichern / Wiederherstellen / Umbenennen / Löschen / Beschreiben]`. Speichern fragt den Namen (`?` listet), `Ersetzen?`, wenn der Name vergeben ist, dann eine Notiz (Enter für keine). Wiederherstellen fragt den Namen, `Wiederherzustellende Eigenschaften [Alle / Auswählen]` (Auswählen nimmt eine Liste wie `on, frozen, color`), und `Layer ausschalten, die nicht im Zustand enthalten sind? [Ja / Nein]`. Dieselbe Liste steht im Panel {{ui:Layer}} und im {{ui:Layer-Manager}} als Auswahlliste {{ui:Layerzustände}} (einen Zustand wählen, um ihn wiederherzustellen; Aktuelle Layer speichern unter und Zustände verwalten stehen am Ende). Zustände werden mit der Zeichnung in DXF und DWG als eigener Datensatz von CadCraft gespeichert. Siehe [Layerzustände](topic:layers#layer-states).

### NEW, OPEN, SAVE, SAVEAS, DXFOUT

{{cmd:NEW}} beginnt eine leere Zeichnung und {{cmd:OPEN}} öffnet eine DWG oder DXF, jeweils in einem eigenen Tab über der Zeichnung (eine unberührte neue Zeichnung wird stattdessen genutzt, statt einen neuen Tab zu öffnen). Beim Schließen eines Tabs mit nicht gespeicherten Änderungen wird zuerst gefragt. Siehe [Den Bildschirm teilen](topic:split-screen).

{{cmd:SAVE}} (Alias `QSAVE`, auch {{key:Mod+S}}) lädt eine Kopie im Format der Zeichnung herunter: DWG, wenn sie aus einer DWG geöffnet wurde, DXF, wenn aus einer DXF. Eine neue Zeichnung verwendet das Format, das zuletzt unter Speichern unter in diesem Browser gewählt wurde, sonst DWG.

{{cmd:SAVEAS}} (auch {{key:Mod+Shift+S}}) öffnet das Dialogfeld {{ui:Kopie speichern unter}}: Wählen Sie {{ui:DWG}} (und seine {{ui:Version}}), {{ui:DXF R12}} oder {{ui:DXF 2000}} in der Version, die Sie wählen (2000, 2004, 2007, 2010, 2013 oder 2018), als Text oder binär, dann {{ui:Speichern}}. Die Wahl bleibt für diese Zeichnung und für neue Zeichnungen in diesem Browser. Eine hier gespeicherte Zeichnung öffnet sich bei der Ansicht, bei der Sie sie verlassen haben (Einstellungen, {{ui:Wenn eine gespeicherte Zeichnung geöffnet wird}}); eine DXF behält die Objekte, die CadCraft nicht zeichnet: siehe [Dateien: was sich öffnet, was sich speichert](topic:files#saving).

{{cmd:DXFOUT}} lädt immer eine Kopie als DXF R12 herunter, ohne das Format zu ändern, das {{cmd:SAVE}} verwendet.

Siehe [Dateien: was sich öffnet, was sich speichert](topic:files#saving).

### TOUR

Aliasse: `TUTORIAL`. Startet die sechsschrittige Tour für die erste Zeichnung noch einmal. Siehe [Erste Schritte](topic:getting-started#prefer-to-be-guided).

### TOOLBARDOCK

Aliasse: `TBDOCK`. `Position der Symbolleiste [Oben/Unten/Links/Rechts]`. Siehe [Einstellungen](topic:settings#toolbar-position).

### COMMANDLINE

Aliasse: `CMDLINE`. `Befehlszeile [Unten angedockt/Schwebend/Eine Zeile/Angezeigte Verlaufszeilen/Befehlsverlauf (F2)]`: Andockt oder lässt die Befehlszeile schweben, macht sie einzeilig, fragt, wie viele Verlaufszeilen gezeigt werden (0 bis 12), oder öffnet den Verlauf. Siehe [Einstellungen](topic:settings#command-line).

### TOPAREA

`Oberer Bereich [Standard/Kompakt]`: Die Leisten über der Zeichnung, wie sie waren, oder kompakt. Siehe [Einstellungen](topic:settings#top-area).

### POLARANG

`Schritt des polaren Winkels in Grad eingeben <90>`: der Schritt, auf den sich die Spurlinien der {{ui:Polar}}-Verfolgung ausrichten (mehr als 0, bis zu 180). In diesem Browser gehalten.

### UNITS

Aliasse: `UN`. Wie Längen geschrieben und eingegeben werden.

- `Längenformat eingeben [Wissenschaftlich/Dezimal/Ingenieur/Architektur/Bruch] <aktuell>`
- Architektur und Bruch: `Nenner des kleinsten anzuzeigenden Bruchs eingeben (1, 2, 4, 8, 16, 32, 64, 128 oder 256)`. Bei den anderen: `Anzahl der Dezimalstellen eingeben (0 bis 8)`.

Neue Bemaßungen folgen dem. Ein Rückgängig-Schritt. Dasselbe wie {{ui:Längenformat}} und {{ui:Genauigkeit}} in {{ui:Aktuelle Einstellungen}}; siehe [Fuß und Zoll](topic:units-papers-scales#feet-and-inches-and-fractions).

### GDSIN

Aliasse: `GDS`. Ein IC-Layout ansehen (eine GDSII-Stream-Datei): Laborversuch, nur zum Ansehen und Messen.

- Ein Dateiauswahldialog nimmt eine `.gds`-Datei; bei mehreren Top-Zellen: `Oberste Zelle zum Zeichnen eingeben`.
- Jeder Layer und Datentyp wird ein Zeichnungslayer (`GDS 1`, `GDS 2/5`); Referenzen und Anordnungen werden flach platziert, in der Benutzereinheit der Datei (meist Mikrometer). Ein Rückgängig-Schritt. Nichts wird simuliert oder geprüft, und die Datei wird nicht zurückgeschrieben.

### DIAGRAM

Aliasse: `TEXTDIAGRAM`, `T2D`. Ein Diagramm aus Text.

- Ein Kasten nimmt den Text (oder eine Zeile mit `;` zwischen den Anweisungen in der Befehlszeile): ein Mermaid-Ablaufdiagramm, ein PlantUML-Komponentendiagramm, D2 oder eine Von-nach-Liste.
- `Oberen linken Eckpunkt des Diagramms angeben`, dann `Texthöhe angeben`.

Blöcke und Verbinder sind gewöhnliche Objekte auf dem Layer `Diagram`, die gewählt werden, wenn es endet. Ein Rückgängig-Schritt. Siehe [Ein Diagramm aus Text zeichnen](topic:text-to-diagram).

### OLELIST

Aliasse: `OLES`. Die OLE-Objekte, die eine DWG trägt und die CadCraft nicht selbst platzieren kann.

- Listet jedes auf: Nummer, Art, Größe und ob es ein Bild gespeichert hat.
- `Option eingeben [Platzieren/Beenden (X)] <Beenden>`: Platzieren fragt die Nummer, die untere linke Ecke und die Breite und zeichnet einen Rahmen mit dem Bild. Ein Rückgängig-Schritt; das behaltene Objekt bleibt unverändert. Siehe [Bilder](topic:pictures#objects-from-other-programs-ole).

### SHXFONTS

Aliasse: `SHX`. Ihre eigenen SHX-Schriften.

- `SHX-Schriftoption eingeben [Ordner/Dateien/Liste/Entfernen/Umkehren/Leeren] <Liste>`

{{ui:Ordner}} liest jede `.shx` in einem Ordner (CadCraft Studio; bei jedem Start erneut), {{ui:Dateien}} nimmt gewählte Dateien (der Browser), {{ui:Umkehren}} legt die Buchstaben einer Schrift vom letzten zum ersten an. Textstile, die eine geladene Schrift nennen, zeichnen darin. Siehe [Text in eigenen SHX-Schriften zeichnen](topic:shx-fonts).

### LIMITS

Wie groß die Zeichnung sein soll.

- `Untere linke Ecke angeben oder [EIN/AUS] <aktuell>`: ein Punkt, `EIN` oder `AUS`.
- `Obere rechte Ecke angeben <aktuell>`.

Das Raster füllt die Grenzen, {{cmd:ZOOM}} Alle zeigt sie, und bei eingeschalteten Grenzen wird ein Punkt außerhalb abgelehnt (`**Außerhalb der Grenzen`). Ein Rückgängig-Schritt; in DWG und DXF gespeichert. Siehe [Grenzen der Zeichnung festlegen](topic:drawing-limits).

### AUNITS

Aliasse: `ANGUNITS`. Wie Winkel angezeigt und eingegeben werden.

- `Winkelformat eingeben [Dezimalgrad/Grad-Minuten-Sekunden/Vermessungsrichtungen] <aktuell>`
- `Anzahl der Dezimalstellen eingeben (0 bis 8)`, oder bei den beiden anderen `Genauigkeit eingeben` (0 Grad, 2 Minuten, 4 Sekunden, 5 bis 8 Dezimalstellen einer Sekunde).

Ein Rückgängig-Schritt; in DWG und DXF gespeichert. Dasselbe wie {{ui:Winkelformat}} in {{ui:Aktuelle Einstellungen}}. Siehe [Richtungen und Winkel eingeben und anzeigen](topic:bearings-and-angles).

### APPLOAD

Aliasse: `AP`; oder {{ui:Ansicht}} › {{ui:Mehr}} › {{ui:Anwendung laden…}}. Das Dialogfeld {{ui:Anwendungen laden}}: `.lsp`-Routinen und `.dcl`-Dialogdateien laden, entladen, aus dem Verlauf erneut laden und die Startgruppe. Die Befehle `(defun c:NAME …)` einer Routine funktionieren dann wie alle anderen. Siehe [Anwendungen laden](topic:load-applications) und [LISP-Routinen ausführen](topic:run-lisp).

### ALIASEDIT, REINIT

{{cmd:ALIASEDIT}} (oder {{ui:Ansicht}} › {{ui:Mehr}} › {{ui:Aliase bearbeiten…}}) öffnet Ihre Aliasdatei (Zeilen `ALIAS, *COMMAND`); {{ui:Speichern}} wendet sie an. {{cmd:REINIT}} wendet sie erneut an. Siehe [Befehlsaliasse bearbeiten](topic:command-aliases).

### MARKMENU

Öffnet das Markierungsmenü, einen Kranz von bis zu acht Befehlen am Zeiger (die Taste ist {{key:Alt+M}}). Es ist aus, bis Sie es in {{ui:Einstellungen}} › {{ui:CadCraft}} › {{ui:Markierungsmenü}} einschalten; wird es eingegeben, während es aus ist, sagt der Befehl das. Siehe [Markierungsmenü](topic:marking-menu).

### OPTIONKEYS

Aliasse: `OPTKEYS`; oder {{ui:Einstellungen}} › {{ui:CadCraft}} › {{ui:Optionsbuchstaben}} › {{ui:Bearbeiten…}}. Öffnet Ihre Datei mit Optionsbuchstaben (Zeilen `BEFEHL.OPTION, BUCHSTABEN`, wie `ARRAY.PO, P`); {{ui:Speichern}} wendet sie an, und {{cmd:REINIT}} wendet sie erneut an. Siehe [Befehlsoptionen eigene Buchstaben geben](topic:option-letters).

### LISPEDIT

Aliasse: `VLIDE`; oder {{ui:Ansicht}} › {{ui:Mehr}} › {{ui:LISP-Editor}}. Öffnet den LISP-Editor, ein Fenster, das neben der Zeichnung offen bleibt.

- Der Text: Zeilennummern, das Gegenstück der Klammer am Cursor wird markiert (rot, wenn es keins gibt), {{key:Enter}} rückt die neue Zeile unter die offene Klammer ein, {{key:Tab}} tippt zwei Leerzeichen, {{key:Esc}} verlässt den Text.
- {{ui:In die Zeichnung laden}} ({{key:Ctrl+Shift+Enter}}): liest jede Form, wie {{cmd:APPLOAD}} es mit der Datei tut, und macht ihre `c:`-Befehle. Die Datei erscheint in der Liste von {{cmd:APPLOAD}}.
- {{ui:Auswahl ausführen}} ({{key:Ctrl+Enter}}): wertet die gewählten Formen aus oder die Form, in der der Cursor steht.
- {{ui:Stopp}}: beendet eine laufende Routine.
- {{ui:Konsole}}: was die Routine ausgegeben hat, und jeder Fehler mit seiner Zeile; ein Klick auf einen Fehler bringt Sie dorthin. Der Text wird jeweils eine Form der obersten Ebene ausgeführt, daher ist die Zeile die der Form, oder darin die Zeile, die die Funktion aufruft, die der Fehler nennt.
- {{ui:Neu}}, {{ui:Öffnen}}, {{ui:Speichern}} ({{key:Ctrl+S}}): eine `.lsp`-Datei. Der Text wird auch in diesem Browser gehalten, sodass das Schließen des Fensters ihn nicht verliert.
- Neben dem Text: die Funktionen, die die Routine definiert, die, die sie aufruft und die dieses LISP noch nicht hat, die, die sie aufruft und die weder darin definiert noch eingebaut sind, und die vollständigen Listen dessen, was eingebaut ist und was nicht.

Ein Text mit einer Klammer, die nie geschlossen wird, oder einer Zeichenkette, die nie endet, wird nicht ausgeführt: Die Zeile wird genannt. Es gibt keinen schrittweisen Debugger, keine Haltepunkte und kein Überwachungsfenster. Siehe [LISP-Routinen ausführen](topic:run-lisp).

### HELP

Aliasse: `?`. Gibt jeden Befehl, seine Aliasse und eine Zeile Beschreibung im Verlauf der Befehlszeile aus. Es öffnet nicht diese Hilfe: Drücken Sie dafür {{key:F1}} oder klicken Sie auf {{ui:Hilfe}}.

## Abfrage „Objekte wählen“

Bei jeder Abfrage „Objekte wählen“: klicken Sie Objekte an, ziehen Sie Fenster (von links nach rechts) und Kreuzfenster (von rechts nach links) mit zwei Klicks, oder drücken und ziehen Sie ein Lasso ({{key:Space}} während des Ziehens: Fenster, Kreuzen, Zaun), {{key:Shift}}+Klick zum Entfernen, und drücken Sie {{key:Enter}}, um abzuschließen. Sie können auch `ALL` (alles), `L` (das letzte Objekt), `P` (Vorherige: was der letzte Befehl verwendete), `F` (Zaun: Objekte, die eine Linie aus Punkten kreuzt; `U` nimmt einen Punkt zurück), `W` (Fenster), `C` (Kreuzen), `R` (Entfernen-Modus: Klicks nehmen Objekte heraus; die Eingabeaufforderung lautet `Objekte entfernen`) und `A` (erneut hinzufügen) eingeben. `?` listet sie auf. Sie werden in der Eingabeaufforderung nicht angezeigt. {{key:Tab}} über überlappenden Objekten markiert das nächste; klicken Sie, um es zu wählen. Siehe [Objekte wählen](topic:select-objects).

### ACCESS

Aliasse: `AX`. Zeichnen ohne Sehen. {{cmd:ACCESS}} schaltet den Zugang `Ein` oder `Aus` und wechselt die Fangtöne (`Ton`) und die Sprachbefehle (`Sprache`); es sagt zuerst den Zustand. Mit eingeschaltetem Zugang wird jeder Befehl und jedes Ergebnis über Ihren Screenreader gesprochen, und der Zeichenbereich hat einen Tastatur-Cursor. Das Hilfethema „Zeichnen ohne Sehen“ enthält die Tasten.

### DESCRIBE

Aliasse: `DESC`. Sagt, was die Zeichnung enthält: wie viele Objekte, welcher Art, wie groß, wie viele Layer, was gewählt ist. Liest nur; ändert nichts.

### WHEREAMI

Aliasse: `WHERE`. Sagt, wo der Cursor ist, in den Einheiten der Zeichnung.

### NEARBY

Sagt, was nahe am Cursor liegt, das nächste zuerst, jeweils mit seinem Abstand und der Seite, auf der es liegt.

### SAYSEL

Sagt, was gewählt ist, ein Satz pro Objekt (Linienlänge, Enden und Winkel; Kreisradius und Mittelpunkt; Text wie geschrieben).

### VOICE

Schaltet gesprochene Befehle ein oder aus. Sie werden auf diesem Computer erkannt; wo der Browser das nicht kann, bleibt die Sprache aus, außer Sie wählen in den Einstellungen den Online-Dienst des Browsers.

### TOUCHCROSSHAIR

Aliasse: `TCX`. Das versetzte Fadenkreuz zum Zeichnen mit dem Finger, damit die Fingerspitze den Punkt nicht verdeckt, den Sie wählen. Ist es an, wählt ein Finger auf der Zeichnung nicht: Er bewegt ein Fadenkreuz, das über dem Finger und seitlich davon sitzt. Objektfang und Verfolgung folgen dem Fadenkreuz. Den Finger zu heben, wählt nichts und lässt das Fadenkreuz, wo es ist. Zum Wählen drücken Sie die Schaltfläche {{ui:Klick}} in der Ecke der Zeichnung oder tippen Sie mit einem zweiten Finger irgendwo auf die Zeichnung. Halten Sie {{ui:Klick}} gedrückt, während Sie mit dem anderen Finger bewegen, um zu ziehen (ein Auswahlfenster, ein Lasso, ein Griff). Ein Finger, der lange still gehalten wird, oder die Schaltfläche {{ui:Enter}}, ist Enter. Zwei Finger verschieben und zoomen wie bisher. Nahe dem unteren Rand und der fernen Seite rückt das Fadenkreuz an den Finger heran, sodass jeder Teil der Zeichnung erreichbar ist. Ein Stift und eine Maus wählen immer direkt.

{{cmd:TOUCHCROSSHAIR}} sagt den Zustand und fragt `EIN`, `AUS`, `Auto` (nur an, wo ein Finger der einzige Zeiger ist, also aus auf einem Computer mit Maus), `Abstand` (wie weit das Fadenkreuz vom Finger sitzt, 24 bis 240 Pixel) oder `Seite` (`Links`: oben und links, für die rechte Hand; `Rechts` für die linke Hand; die Schaltflächen wandern in die andere Ecke). Dieselben Wahlen stehen unter Einstellungen › CadCraft, und auf einem Gerät mit Touchscreen hat die Statusleiste einen Schalter {{ui:Versetztes Fadenkreuz}}. Die Wahlen bleiben in diesem Browser.

### WHOHAS

Sagt, wer eine Zeichnung geöffnet hat. In CadCraft Studio auf einem Computer schreibt das Öffnen einer DWG oder DXF eine kleine Sperrdatei daneben (`Plan.dwg.cclock`: wer, seit wann, welche Version), erneuert sie jede Minute, während die Zeichnung offen ist, und entfernt sie, wenn die Zeichnung geschlossen wird. Das Öffnen einer Zeichnung, die jemand anderes offen hat, sagt wer und seit wann und bietet {{ui:Schreibgeschützt öffnen}} (Speichern fragt dann nach einem neuen Namen), {{ui:Trotzdem öffnen}} (die andere Person wird bei ihrer nächsten Erneuerung benachrichtigt) oder {{ui:Abbrechen}} an. Speichern über einer Datei, die jemand anderes offen hat, fragt zuerst. Eine Sperre, die fünf Minuten lang nicht erneuert wurde, gilt als veraltet: Die andere Kopie wurde ohne Speichern geschlossen oder der Computer schläft.

Für eine DWG schreibt Studio außerdem die zwei Sperrdateien, die andere DWG-Programme verwenden (`Plan.dwl` und `Plan.dwl2`: wer, welcher Computer, wann), und entfernt sie, wenn die Zeichnung geschlossen wird. Liegt das Paar eines anderen Programms neben einer Zeichnung, sagt das Öffnen, wer sie hat, und bietet dieselben drei Wahlen an, und Speichern darüber fragt zuerst. Ihre Dateien werden nie verändert oder entfernt. Einstellungen, Dateien, „Sperrdateien, die andere Programme lesen“ schaltet das aus.

{{cmd:WHOHAS}} fragt `Aktuell` (die offene Zeichnung), `Datei` (eine wählen), `Ordner` (einen Ordner wählen: jede Zeichnung darin, die irgendwo offen ist, wird aufgelistet), `Pfad` (einen vollständigen Pfad eingeben) oder `Name` (der Name, den andere sehen; Ihr Kontoname, wenn Sie angemeldet sind). Studio kann nur Ordner erreichen, die Sie gewählt haben: Für eine Zeichnung, die aus einem nie gewählten Ordner geöffnet wurde, sagt es einmal, dass es die Zeichnung als offen nicht vermerken kann; `Ordner` wählt den Ordner, und die Sperren funktionieren dort von da an. Die Sperre ist ein Hinweis für Menschen, keine Barriere: Ein anderes Programm kann die Datei trotzdem schreiben. Im Browser gibt es keine Ordner, in denen man suchen könnte, und der Befehl sagt das.

### OVERKILL

Löscht doppelte Objekte und räumt überlappende Linien und Bögen auf, für Zeichnungen, die voller doppelter Linien ankommen. `Objekte zum Aufräumen wählen`, {{key:Enter}}, dann noch einmal {{key:Enter}}, um mit den angezeigten Einstellungen aufzuräumen, oder eine davon vorher ändern:

- `Toleranz`: wie nah zwei Koordinaten beieinander liegen müssen, um als gleich zu zählen (0.000001 zu Beginn; 0 bedeutet genau gleich).
- `Ignorieren`: Eigenschaften, die zwischen zwei sonst gleichen Objekten verschieden sein dürfen. Geben Sie einen Namen ein, um ihn umzuschalten: `Farbe`, `LAyer`, `LType`, `ltScale`, `LWeight`, `THickness`, `TRansparency`, oder `None` / `All`. {{key:Enter}} wenn fertig.
- `Überlappung`: ein oder aus. Ein, dann werden Linien entlang einer geraden Linie, die sich überlappen, zu einer Linie (eine Linie, die in einer anderen liegt, wird einfach gelöscht), und Bögen auf einem Kreis, die sich überlappen, zu einem Bogen; Bögen, die einen vollen Umlauf schließen, werden zu einem Kreis, und ein Bogen, der auf einem Kreis liegt, wird gelöscht.
- `Enden`: ein oder aus. Ein, dann werden Linien entlang einer geraden Linie und Bögen auf einem Kreis, die sich nur Ende an Ende berühren, zu einem Stück.

Jede Art Objekt wird auf Dubletten geprüft: Zwei Objekte sind Dubletten, wenn ihre Geometrie innerhalb der Toleranz gleich ist und Layer, Farbe, Linientyp, Linientypfaktor, Linienstärke, Dicke, Transparenz und Höhe übereinstimmen (abzüglich der, die Sie ignorieren). Linien und offene Polylinien passen auch, wenn sie in umgekehrter Richtung gezeichnet sind. Das erste Objekt in der Zeichnungsreihenfolge bleibt und behält seine eigenen Eigenschaften. Der Befehl meldet, wie viele Objekte er geprüft und gelöscht hat: Dubletten, zusammengeführte überlappende Stücke und Stücke, die Ende an Ende verbunden wurden. Ein {{cmd:UNDO}} nimmt alles zurück. Die Einstellungen gelten, bis Sie das Zeichnungsfenster schließen.

Er lässt in Ruhe: Objekte auf gesperrten Layern und ausgeblendete Objekte. Er führt Linien mit Höhe (Z) nicht zusammen (exakte Dubletten davon gehen trotzdem), und er fasst Segmente innerhalb einer Polylinie nicht an (sie werden nicht ausgedünnt), eine Linie, die auf einem Segment einer Polylinie liegt, und eine geschlossene Polylinie, die in umgekehrter Richtung gezeichnet ist.

### CLEANUP

Findet Enden, die sich fast treffen, und Linien, die fast waagerecht, senkrecht, parallel oder rechtwinklig sind, und repariert die, die Sie wählen. Keine Aliasse. Mit Fenster (der übliche Fall) öffnet {{cmd:CLEANUP}} es: zwei Toleranzfelder, **Scannen**, die Liste der Funde, und **Markierte beheben**, **Alle beheben** und **Überspringen**. Ohne Fenster (ein Skript) listet es die Anzahlen nach Art in der Befehlszeile, mit den Optionen `Lücke`, `Winkel`, `Arten`, dann {{key:Enter}}, um sie zu listen, oder `Alleheben`.

- Lücke: zwei freie Enden, die näher beieinander liegen als die Lücke, aber nicht gleich. Reparaturen: beide Enden zur Ecke, an der sich die zwei Linien kreuzen würden, beide Enden zur Mitte, oder ein Ende auf das andere.
- Endet zu früh / ragt über: ein Ende innerhalb der Lücke vom Körper eines anderen Objekts. Reparatur: es auf das Objekt verlängern, oder es darauf zurückstutzen.
- Fast waagerecht / fast senkrecht: eine Linie oder ein gerades Polyliniensegment innerhalb des Winkels zur Waagerechten oder Senkrechten (im aktuellen BKS). Reparatur: um ihre Mitte oder um eines ihrer Enden drehen; Enden, die mit anderen Linien verbunden sind, wandern mit.
- Fast parallel / fast rechtwinklig: eine Linie innerhalb des Winkels zur Parallelen oder zu einem rechten Winkel zu einer Linie, mit der sie ein Ende teilt. Reparatur: Die kürzere Linie dreht sich um das gemeinsame Ende.

Exakte Unterschiede sind nie Funde, eine Lücke oder ein Winkel größer als die Toleranz wird nie angefasst, und der Winkel ist auf höchstens 10° begrenzt. Gesperrte Layer werden gemeldet und in Ruhe gelassen; Blockinhalte, verknüpfte Zeichnungen, Splines und Ellipsen werden nicht geprüft. Polylinien-Eckpunkte wandern, wobei die Wölbungen ihrer Nachbarn erhalten bleiben. Alle beheben ist ein Rückgängig-Schritt. Siehe auch {{cmd:OVERKILL}} (Dubletten und Überlappungen) und {{cmd:AUDIT}} (beschädigte Objekte).

### QRCODE

Platziert einen QR-Code für einen Text oder einen Link als gewöhnliche Geometrie. Keine Aliasse. {{cmd:QRCODE}} fragt `Text oder Link`, zeigt dann die Einstellungen und fragt nach dem Einfügepunkt (die untere linke Ecke des ganzen Quadrats), mit einer Vorschau, die dem Cursor folgt, und dem Drehwinkel. Optionen, eingegeben oder gewählt, bevor der Punkt kommt:

- `Ecc`: die Stufe der Fehlerkorrektur, L, M, Q oder H (am Anfang M). Eine höhere Stufe übersteht mehr Beschädigung und ergibt einen größeren Code.
- `Größe`: die Seite des ganzen Quadrats, **mit Rand**. Mit eingeschaltetem Rand ist der dunkle Teil kleiner: Bei einem 29 × 29-Code (Version 3) und einer Größe von 30 ist der dunkle Teil 30 × 29/37 breit.
- `Modul`: stattdessen die Seite eines kleinen Quadrats. Ein Version-3-Code mit Modul 1 ohne Rand ist 29 × 29.
- `Rand`: die 4 hellen Quadrate um den Code, ein oder aus (zu Beginn an).
- `Kontur`: geschlossene Polylinien statt gefüllter Quadrate. Ein Laser graviert Füllungen, nicht Konturen; lassen Sie dies daher für Gravur aus.
- `Invertieren`: tauscht dunkel und hell über das ganze Quadrat, Rand eingeschlossen.

Der Text wird als UTF-8-Text gehalten; Versionen 1 bis 10 werden erstellt, die kleinste, die passt (bis zu 271 Byte bei Stufe L, 119 bei Stufe H). Ein längerer Text wird mit der Zahl der Byte abgelehnt, die passen. Der Code ist eine Blockreferenz auf dem aktuellen Layer und enthält eine gefüllte Form je Zeile dunkler Quadrate, sodass er wie jede Zeichnung geplottet, exportiert und graviert wird. Die Einstellungen gelten für die Sitzung.

Um einen Code zu ändern, wählen Sie ihn und führen {{cmd:QRCODE}} erneut aus: Der alte Text wird angeboten, Ort, Größe und Drehung bleiben, und das neue Muster ersetzt das alte in einem Rückgängig-Schritt. {{cmd:EXPLODE}} macht ihn zu einfachen gefüllten Formen (dann kann er nicht mehr geändert werden). In einer DXF oder DWG ist der Code Geometrie, die jedes Programm öffnet; CadCraft behält außerdem Text und Einstellungen bei ihm, sodass er wieder geändert werden kann, wenn die Datei zurückkommt. Nicht abgedeckt: das Scannen eines geplotteten oder gravierten Codes mit einem Telefon in kleinen Größen (testen Sie einen, bevor Sie sich darauf verlassen), Kanji-Modus, Mikro-Codes, Texte über Version 10 hinaus. „QR-Code“ ist eine eingetragene Marke ihres Inhabers.

Siehe auch {{cmd:TEXT}} und [Eine Zeichnung an einen Laser senden](topic:laser-cutting).

### XDLIST

Aliasse: `XDL`. `Objekte wählen`, dann für jedes Objekt, das erweiterte Daten trägt: seine Art und sein Handle, wie viele Byte es noch aufnehmen kann, und je Anwendungsname jeden Eintrag (eine Zahl, den Code, seine Art und den Wert). Die eigenen Datensätze von CadCraft (Anwendungsnamen, die mit CADCRAFT beginnen) werden auch aufgelistet, als nur lesbar gekennzeichnet. Objekte ohne Daten werden übersprungen. Die Auswahl bleibt, damit {{cmd:XDATA}} sie verwenden kann.

### XDATA

`Objekte wählen`, `Anwendungsname`, dann `Hinzufügen`, `Ersetzen`, `Bearbeiten`, `Entfernen` oder `Auflisten`.

- `Hinzufügen` und `Ersetzen` fragen nach Einträgen, bis `Fertig`: `Zeichenkette` (Text, bis 255 Zeichen), `Reell`, `Ganzzahl` (-32768 bis 32767), `Lang` (32-Bit-Ganzzahl), `Punkt`, `Layer` (ein vorhandener Layername), `Handle` (das Handle eines Objekts in dieser Zeichnung, hexadezimal), `Beginn` und `Ende` (Steuerklammern, die übereinstimmen müssen). Hinzufügen setzt die Einträge hinter die vorhandenen; Ersetzen tauscht sie gegen die Daten der Anwendung aus.
- `Bearbeiten` listet die Einträge des ersten Objekts und fragt, welche Nummer geändert werden soll, dann nach dem neuen Wert derselben Art.
- `Entfernen` fragt nach einer Eintragsnummer, oder 0 für alle Daten der Anwendung.

Ein neuer Anwendungsname wird zuerst registriert (siehe {{cmd:REGAPP}}); der Verlauf sagt es. Ein Objekt hält bis zu 16.384 Byte erweiterte Daten (XDLIST zeigt, was übrig ist); eine Änderung, die darüber hinausgeht, wird abgelehnt, und nichts ändert sich. Die eigenen Anwendungsnamen von CadCraft und der eigene Name des anderen Programms können nicht geschrieben werden. Ein {{cmd:UNDO}} nimmt die Daten und die Registrierung zurück. Erweiterte Daten werden in DWG- und DXF-Dateien gespeichert. Ein Handle bleibt erhalten, solange die Zeichnung offen ist; Handles werden beim Speichern einer Datei neu nummeriert, daher sollte eine Routine, die ein Objekt wiederfinden muss, einen Namen oder einen Schlüssel speichern. LISP liest und schreibt dieselben Daten: siehe [LISP-Routinen ausführen](topic:run-lisp).

### REGAPP

`Anwendungsname zum Registrieren`. Registriert einen Namen, damit erweiterte Daten darunter angehängt werden können; mit der Zeichnung gespeichert (in einer DWG oder DXF ist es die Anwendungstabelle). Enter allein listet die registrierten Namen. Das `regapp` von LISP tut dasselbe.

### DRAWORDER

Ändert, welche Objekte vorn gezeichnet werden. `Objekte zum Neuordnen wählen`, {{key:Enter}}, dann `Über Objekte`, `Unter Objekte`, `Vorne` oder `Hinten` ({{key:Enter}} = `Hinten`). `Über Objekte` und `Unter Objekte` fragen nach den Bezugsobjekten: Die Auswahl kommt direkt vor das vorderste von ihnen oder direkt hinter das hinterste. Die gewählten Objekte behalten ihre Reihenfolge untereinander. Ein Rückgängig-Schritt. Die Reihenfolge wird mit der Zeichnung in DWG und DXF gespeichert, wo sie die Reihenfolge ist, in der die Objekte geschrieben werden.

Auf dem Bildschirm wird jedes Objekt in der Reihenfolge der Zeichnung gezeichnet, wie andere Programme, die die Datei öffnen, es zeichnen: Eine Vollflächen-Schraffur, eine breite Polylinie oder eine Textabdeckung verdeckt die Linien und den Text dahinter, und was davor liegt, verdeckt sie. Wo eine Linie einen Text kreuzt, sind beide sichtbar. Bilder und angehängte PDF-Seiten bleiben unter den Linien. In einer sehr großen Zeichnung, deren Füllungen und Linien sich überlappen und sich mehr als 256-mal abwechseln, behalten die ersten 256 ihre Reihenfolge, und der Rest zeichnet seine Füllungen unter den Linien, damit das Neuzeichnen schnell bleibt.

Eine Zeichnung, die aus einem anderen Programm geöffnet wurde, behält die Zeichnungsreihenfolge, die jenes Programm gespeichert hat (seine Tabelle der sortierten Objekte, in DWG und DXF 2000 und neuer), für den Modellbereich, jedes Blatt und jeden Block; der Öffnungsbericht sagt es. Eine von CadCraft gespeicherte Zeichnung trägt ihre Reihenfolge als Reihenfolge ihrer Objekte. Ein Löschen, das rückgängig gemacht wird, setzt das Objekt dorthin zurück, wo es in der Reihenfolge war, nicht vor alles.

### TEXTTOFRONT

Bringt Text, Bemaßungen und Führungslinien vor alles andere im offenen Bereich: `Text`, `Bemaßungen`, `Führungslinien` oder `Alle` ({{key:Enter}} = `Alle`). Ein Rückgängig-Schritt. Es sagt es, wenn es keine gibt, oder wenn sie schon vorn sind.

### HATCHTOBACK

Schickt jede Schraffur des offenen Bereichs hinter alles andere, damit Füllungen die Linienzeichnung und den Text in der gespeicherten Datei nicht mehr verdecken. Keine Abfragen. Ein Rückgängig-Schritt.

### ISOLATEOBJECTS

Aliasse: `ISOLATE`. Zeigt nur die gewählten Objekte: Alles andere im offenen Bereich verschwindet aus der Sicht, bis {{cmd:UNISOLATEOBJECTS}}. Anders als {{cmd:LAYISO}} arbeitet er mit den Objekten, die Sie wählen, unabhängig von ihren Layern, und ändert keinen Layer. Ausgeblendete Objekte werden nicht gezeichnet, nicht angeklickt, nicht zum Fang verwendet, nicht gezoomt und nicht geplottet, und Befehle, die `ALL` nehmen, lassen sie aus. Was Sie zeichnen, während Objekte isoliert sind, erscheint wie gewohnt.

Das gilt nur für die Sitzung: Nichts davon wird mit der Zeichnung gespeichert, es ist kein Rückgängig-Schritt, und beim erneuten Öffnen der Zeichnung ist alles sichtbar. Solange Objekte ausgeblendet sind, zeigt die Statusleiste eine Schaltfläche mit ihrer Anzahl; klicken Sie darauf, um sie wieder zu zeigen.

### HIDEOBJECTS

Blendet die gewählten Objekte aus, bis {{cmd:UNISOLATEOBJECTS}}. Dieselben Regeln wie bei {{cmd:ISOLATEOBJECTS}}: nur für die Sitzung, nicht gespeichert, kein Rückgängig-Schritt.

### HISTORY

Aliasse: `HIST`; oder {{ui:Ansicht}} › {{ui:Mehr}} › {{ui:Verlauf…}}. Das Panel Verlauf (CadCraft Studio): die Versionen dieser Zeichnung, die Studio auf diesem Computer behalten hat, wenn Sie sie öffneten und speicherten, und die Versionen in der Cloud für eine Zeichnung, die von dort geöffnet wurde. Für jede: {{ui:Öffnen}} (eigener Tab), {{ui:Wiederherstellen}} (fragt zuerst; die Zeichnung, wie sie jetzt ist, wird aufbewahrt), {{ui:Vergleichen}} (was hinzugefügt, entfernt und geändert wurde, farbig auf der Zeichnung), und {{ui:Name}} / {{ui:Umbenennen}} / {{ui:Name entfernen}}. {{ui:Diese Zeichnung in ihrem jetzigen Stand benennen}} behält die Zeichnung unter einem Namen, den Sie wählen; eine benannte Version wird nie wegen der Kopie- und Größengrenzen verworfen, und das Entfernen eines Namens entfernt nie die Version. Siehe [Verlauf: Versionen und was sich geändert hat](topic:history#name-a-version).

### UNISOLATEOBJECTS

Aliasse: `UNISOLATE`, `UNHIDE`. Zeigt jedes Objekt wieder, das durch {{cmd:ISOLATEOBJECTS}} oder {{cmd:HIDEOBJECTS}} ausgeblendet wurde, und sagt, wie viele zurückkamen.

### LAYLOCKFADE

Legt fest, wie Objekte auf gesperrten Layern aussehen und ob ein Klick sie erreicht. Er sagt den aktuellen Zustand und nimmt dann:

- eine Zahl von 0 bis 90: die Verblassung in Prozent (zu Beginn 50). 0 schaltet das Verblassen aus.
- `EIN` oder `AUS`: Verblassen ein oder aus, wobei der Betrag erhalten bleibt.
- `Wählen`, dann `Ja` oder `Nein`: Darf ein Klick Objekte auf gesperrten Layern wählen, während kein Befehl läuft? `Nein` (die Startvorgabe): Sie können gar nicht gewählt werden. `Ja`: Ein Klick oder ein Fenster wählt sie, damit {{ui:Eigenschaften}} sie zeigen kann; sie können trotzdem nicht geändert werden, und das eigene `Objekte wählen` eines Befehls nimmt sie nie.

Objektfänge finden Objekte auf gesperrten Layern in jedem Fall. Plots werden nie verblasst. Beide Einstellungen gehören Ihnen, nicht der Zeichnung, und stehen auch in {{ui:Einstellungen}} unter {{ui:Gesperrte Layer}}.

### BURST

Zerlegt Blockreferenzen und behält, was ihre Attribute sagen. `Blockreferenzen zum Aufbrechen wählen`, {{key:Enter}}: Jede Referenz wird durch die Objekte des Blocks ersetzt, und der Wert jedes sichtbaren Attributs wird zu gewöhnlichem Text auf dem eigenen Layer dieses Attributs (ein Attribut auf Layer 0 landet auf dem Layer der Referenz, wie die anderen Objekte des Blocks auf Layer 0). Unsichtbare Attribute fallen weg. Ein Block im Block bleibt eine Blockreferenz. Ein Rückgängig-Schritt; er meldet die aufgebrochenen Referenzen und die Attributwerte, die in Text umgewandelt wurden.

Er lehnt eine verknüpfte Zeichnung nach Namen ab (binden Sie sie zuerst, oder kopieren Sie mit {{cmd:NCOPY}} daraus) und lässt andere gewählte Objekte in Ruhe. Für Blockreferenzen ergibt {{cmd:EXPLODE}} dieselben Objekte; {{cmd:BURST}} nimmt nur Blockreferenzen und zählt den Attributtext.

### TXT2MTXT

Aliasse: `T2M`. Verbindet einzeilige Texte zu einem Absatztext. `Einzeiligen Text zum Verbinden wählen`, {{key:Enter}}, dann `Absatz` (die Zeilen laufen zusammen und brechen an der Breite der breitesten Zeile um) oder `Zeilen` (jeder Text bleibt eine eigene Zeile); {{key:Enter}} nimmt die zuletzt benutzte. Die Zeilen werden von oben nach unten geordnet, dann von links nach rechts, entlang der Richtung des obersten Textes. Der Absatz hängt an der oberen linken Ecke des obersten Textes und übernimmt dessen Höhe, Drehung, Stil, Layer und Farbe. Ein Rückgängig-Schritt.

Text, der schon Absatztext ist, leere Texte und andere Objekte in der Auswahl bleiben in Ruhe, und der Befehl sagt, wie viele es waren.

### NCOPY

Kopiert Objekte aus einer Blockreferenz oder einer verknüpften Zeichnung in die Zeichnung, ohne etwas zu zerlegen. `Objekt innerhalb einer Blockreferenz oder verknüpften Zeichnung wählen`: Das Objekt, das dem Klick am nächsten liegt, wird dort kopiert, wo es zu sehen ist, egal wie viele Blöcke tief es sitzt; wählen Sie weitere, dann {{key:Enter}}. Dann `Basispunkt zum Verschieben der Kopien`: {{key:Enter}} lässt sie an Ort und Stelle, oder geben Sie einen Basispunkt und einen zweiten Punkt an. Der ganze Befehl ist ein Rückgängig-Schritt.

Eine Kopie nimmt den Layer, auf dem sie zu sehen ist: Ein Objekt auf Layer 0 in einem Block landet auf dem Layer der Referenz, in der es saß, und eine Farbe ByBlock wird die Farbe dieser Referenz. Aus einer verknüpften Zeichnung wird der Layer `Plan|Walls` zu `Plan$0$Walls` (der Name, den die Verknüpfung ihm gibt), mit Farbe, Linientyp und Linienstärke des verknüpften Layers erstellt. Der Wert eines Attributs wird als Text kopiert. Blockreferenzen auf gesperrten Layern können nicht gewählt werden.

### FLATTEN

Setzt die Höhe (Z) und die Dicke der gewählten Objekte auf 0. `Objekte zum Abflachen wählen`, {{key:Enter}}. Es flacht auch die Objekte innerhalb der Blockdefinitionen ab, die die Auswahl verwendet (und die Blöcke darin), sodass jede Referenz auf diese Blöcke sich ändert; verknüpfte Zeichnungen bleiben, wie sie sind. Ein Rückgängig-Schritt; er meldet, wie viele Objekte sich geändert haben, und sagt es, wenn keines eine Höhe oder Dicke hatte.

Was CadCraft von der dritten Dimension in einer 2D-Zeichnung behält, ist: eine Höhe bei Kreisen, Bögen, Ellipsen, Punkten, Text, Blockreferenzen, Schraffuren, Führungslinien und Polylinien (ihre Höhenlage), eine Höhe an jedem Ende einer Linie, und eine Dicke bei Linien, Kreisen, Bögen, Polylinien, Punkten und Text, so wie die Datei sie hatte. {{cmd:FLATTEN}} löscht genau diese. Es berührt das 3D-Modell auf der 3D-Registerkarte, 3D-Flächen oder Volumenkörper nicht, und ein Objekt, das in einer geneigten Ebene gezeichnet war, wurde beim Öffnen der Datei schon in die Zeichenebene gebracht.

### BREAKLINE

Zeichnet eine Linie mit einem Bruchsymbol, für eine Ansicht, die abgeschnitten wird. Sie nennt die aktuelle Größe und Verlängerung, dann `Erster Punkt der Bruchlinie` (oder `Größe` / `Verlängerung`, um sie vorher zu ändern), `Zweiter Punkt` und `Wo das Bruchsymbol sitzt`: Klicken Sie entlang der Linie, oder {{key:Enter}} für die Mitte. Das Ergebnis ist eine Polylinie auf dem aktuellen Layer: die Linie, die über jeden Punkt um die Verlängerung hinausläuft, mit einem Z-förmigen Strich, so hoch wie die Größe und halb so lang.

`Größe` und `Verlängerung` werden als Ihre Einstellungen gemerkt (die Größe beginnt bei dem Zweifachen der Bemaßungs-Texthöhe mal dem Bemaßungsmaßstab; die Verlängerung bei der Hälfte der Größe). {{key:Enter}} wiederholt den Befehl.

### AUDIT

Prüft die offene Zeichnung auf Schäden und repariert sie. Für Enden, die sich fast treffen, und Linien, die um einen Bruchteil eines Grades abweichen, siehe {{cmd:CLEANUP}}. {{cmd:AUDIT}} sieht jedes Objekt im Modell, auf den Blättern und in Blöcken an und die Layer-Tabelle, und listet, was es findet, nach Art auf:

- Zahlen, die nicht endlich sind oder absurd groß;
- Objekte ohne Größe: eine Linie ohne Länge, ein Kreis ohne Radius, eine Polylinie mit einem Punkt, Text ohne Buchstaben oder Höhe, eine Blockreferenz mit dem Maßstab null;
- Objekte auf einem Layer, den die Zeichnung nicht hat; Verweise auf einen Block, der nicht da ist; Namen von Text- und Bemaßungsstilen und Linientypen, die nicht in der Zeichnung stehen;
- Blöcke, die sich selbst enthalten, direkt oder über andere Blöcke;
- Objekte, die eine ID, einen Schlüssel oder ein Dateihandle teilen;
- Bemaßungen ohne die Punkte, von denen sie gemessen werden, und Schraffuren, deren Begrenzung kein geschlossener Umriss ist.

Dann fragt er `Sollen sie behoben werden? [Ja/Nein]`. `Nein` ändert nichts. `Ja` repariert alles in einem Rückgängig-Schritt: Was nicht gezeichnet werden kann, wird entfernt (schlechte Zahlen, keine Größe, fehlender Block, kaputte Bemaßung, eine Schraffur ohne brauchbare Begrenzung, der Verweis, der einen Kreis von Blöcken schließt); ein fehlender Layer wird angelegt; unbekannte Stil- und Linientypnamen gehen auf die Standardwerte zurück; ein geteilter Schlüssel wird ersetzt. Er meldet, wie viele Objekte entfernt und wie viele repariert wurden. Dieselben Befunde erscheinen im Panel Probleme, jeweils mit eigener {{ui:Reparieren}}-Schaltfläche.

Er lehnt nichts ab, prüft aber nur, was CadCraft selbst zeichnet: Daten, die für andere Programme aufbewahrt werden (3D-Volumenkörper, OLE-Objekte), werden nicht geöffnet.

### RECOVER

Öffnet eine beschädigte DXF oder DWG. {{cmd:RECOVER}} fragt nach der Datei, liest, was sich lesen lässt, statt die Datei abzulehnen, listet auf, was es übersprungen oder angenommen hat, und prüft und repariert dann die Zeichnung, wie {{cmd:AUDIT}} es mit `Ja` tut.

- DXF: Zeilen, die nicht Teil eines Code- und Wertepaars sind, werden übersprungen, bis die Paare wieder stimmen; ein Abschnitt ohne Ende wird geschlossen; eine abgeschnittene Datei wird bis zum Schnitt gelesen; eine binäre DXF, die abgeschnitten ist, wird bis zu ihrem letzten vollständigen Wert gelesen. Lässt sich ein Abschnitt, ein Block oder ein Objekt noch nicht lesen, wird es weggelassen und benannt, und das Lesen geht darüber hinaus weiter.
- DWG: Objekte, die ihre Prüfungen nicht bestehen oder sich nicht decodieren lassen, werden weggelassen, und eine verlorene Objektliste wird neu aufgebaut, indem die Objektdaten durchlaufen werden.

Die Datei auf der Platte wird nicht verändert. Die wiederhergestellte Zeichnung öffnet sich als nicht gespeichert: Speichern Sie sie unter einem neuen Namen. Eine Datei, aus der gar nichts gelesen werden kann, wird mit dem Grund abgelehnt.

### LEGACYTEXT

Wandelt Text, der mit alten 8-Bit-vietnamesischen Schriften getippt wurde, in Unicode um. Kurznamen `TEXTTOUNICODE` und `VNTEXT`.

Ältere vietnamesische Zeichnungen halten ihren Text als westliche Zeichen, die nur die Schrift in Vietnamesisch verwandelt: TCVN3-Text in den ABC-Schriften (`.VnTime`, `.VnArial`, und die Schriften in Großbuchstaben, deren Namen auf `H` enden), und VNI-Text in den VNI-Schriften (`VNI-Times`). CadCraft zeigt solchen Text, sobald die Zeichnung offen ist, so, wie er zu lesen ist, nach der Schrift seines Textstils, des Objekts oder eines Abschnitts im Absatztext; die Datei hält trotzdem die alten Zeichen.

{{cmd:LEGACYTEXT}} sagt, wie viele Texte es in jeder Kodierung gefunden hat, und fragt `… in Unicode umwandeln?`. `Ja` schreibt jeden um (Modell, Blätter, Blöcke, Attributwerte und -definitionen) und gibt den Textstilen eine Unicode-Schrift (Times New Roman, Arial oder Courier New je nach Art der alten Schrift), in einem Rückgängig-Schritt. Formatierung im Absatztext bleibt erhalten.

Wenn kein Text eine bekannte Schrift verwendet (ein Stil, der seinen Schriftnamen verloren hat), fragt es `Gewählte Texte lesen als [Tcvn3/Vni/Keine]`: Wählen Sie die Kodierung und wählen Sie die Texte. Text, der schon Unicode ist, bleibt in Ruhe. Bemaßungstext-Ersetzungen und Text von Mehrfach-Führungslinien werden nicht umgewandelt.

### CONIC

Aliasse: `CON`. Zeichnet einen exakten Kegelschnittbogen (ein Stück einer Ellipse, Parabel oder Hyperbel) als ein Objekt. `Startpunkt`, `Endpunkt`, dann der `Scheitel`: der Punkt, in dem sich die Tangenten an den zwei Enden treffen. Zuletzt `Punkt, durch den die Kurve läuft, oder [Rho]`: Klicken Sie einen Punkt, und die Kurve läuft durch ihn, oder geben Sie `R` und eine Zahl von 0.001 bis 0.999 ein, oder drücken Sie {{key:Enter}}, um das letzte Rho zu behalten (beim ersten Mal 0.5). Rho ist, wie weit die Mitte der Kurve von der Mitte der Linie zwischen Start und Ende entfernt liegt, als Anteil des Weges zum Scheitel: unter 0.5 ein Ellipsenstück (0.4142 mit dem Scheitel an der Ecke eines Quadrats ist ein Viertelkreis), 0.5 eine Parabel, über 0.5 ein Hyperbelstück.

Der Kegelschnitt ist ein Spline: Grad 2, drei Kontrollpunkte und Gewichte 1, w, 1 mit w = rho / (1 − rho). DXF 2000 und DWG behalten ihn als echten rationalen SPLINE, sodass andere Programme ihn als Spline öffnen. {{ui:Eigenschaften}} zeigt seine Art und Rho; seine Griffe verschieben Start, Scheitel, Ende und Rho (der Griff auf der Kurve). Wie jeder Spline funktionieren Versatz, Stutzen, Dehnen, Abrunden, Brechen und Verbinden nicht darauf: {{cmd:EXPLODE}} es zuerst. Siehe [Splines und Polylinien](topic:splines).

### TWEEN

Aliasse: `TW`. Erzeugt Kurven zwischen zwei Kurven. `Erste Kurve wählen`, `Zweite Kurve wählen` (eine Linie, ein Bogen, ein Kreis, eine Polylinie oder ein Spline), dann `Anzahl der Zwischenkurven [Angleichen (M)/Neu anpassen (R)]` (1 bis 500). Angleichen wählt, wie ein Punkt der einen Kurve mit einem Punkt der anderen zusammengeht: nach `Parameter` (die Startvorgabe: Jede Kurve wird so an die andere angepasst, dass sich ihre Form nicht ändert, und die Zwischenkurven werden genau gemischt; zwei Kreise ergeben Kreise) oder nach `Länge` (Punkte mit dem gleichen Anteil an der Länge jeder Kurve werden gepaart; das Ergebnis wird innerhalb einer Toleranz angepasst). Neu anpassen passt jede neue Kurve mit weniger Kontrollpunkten innerhalb einer Toleranz, die Sie angeben, neu an. Laufen die beiden Kurven entgegengesetzt, wird die zweite umgedreht, damit es keine Verdrehung gibt. Die neuen Kurven sind Splines auf dem Layer der ersten Kurve; beide Kurven bleiben.

### TEXTPATH

Aliasse: `ARCTEXT`, `TEXTONPATH`. Setzt Text entlang einer Kurve. `Linie, Bogen, Kreis, Polylinie, Spline oder Ellipse wählen`, `Text eingeben`, die Texthöhe (entfällt, wenn der aktuelle Textstil eine feste Höhe hat), dann eine Vorschau und die Optionen: Seite (die Buchstaben stehen über oder unter der Kurve), Versatz (der Abstand zwischen Kurve und Text), Ausrichten (Links, Mitte, Rechts oder Einpassen, das die Buchstaben über die ganze Kurve verteilt), Abstand (zusätzlicher Raum zwischen den Buchstaben), Umkehren (in die andere Richtung laufen) und bei einer geschlossenen Kurve Punkt (wo auf der Kurve der Text ausgerichtet wird; ohne ihn der oberste Punkt). Drücken Sie {{key:Enter}}, um ihn zu platzieren. Auf einem Kreis beginnt der Text zentriert über dem Scheitel, von außen gelesen. Auf einer offenen Kurve liest er sich von links nach rechts.

Jeder Buchstabe ist gewöhnlicher einzeiliger Text auf dem aktuellen Layer im aktuellen Textstil, und die Buchstaben bilden eine Gruppe, sodass ein Klick sie alle wählt, solange die Gruppenauswahl an ist. DWG und DXF behalten sie als gewöhnlichen Text, und sie werden so geplottet, wie sie gezeigt werden. Sie folgen der Kurve nicht, wenn Sie sie ändern: Löschen Sie sie und führen Sie den Befehl erneut aus. Um den Wortlaut zu ändern, tun Sie dasselbe. Text von rechts nach links und in arabischer Schrift wird abgelehnt, weil seine Buchstaben verbunden sind. An einer scharfen Ecke einer Polylinie können Buchstaben auf der Innenseite einander berühren oder überlappen.

### PLINECONVERTMODE

`Neuen Wert für PLINECONVERTMODE eingeben (0 Linien, 1 Bögen)`. Legt fest, wie {{cmd:SPLINEDIT}} (in Polylinie umwandeln) und {{cmd:PEDIT}} einen Spline in eine Polylinie verwandeln. 0 (das Übliche) ergibt kurze Liniensegmente, so viele je Knotenspanne, wie Sie eingeben. 1 ergibt eine Polylinie aus Bögen (Wölbungssegmente): Sie geben eine Toleranz an, den größten erlaubten Abstand zwischen Kurve und Polylinie, und die Bögen berühren einander tangential, sodass die Kurve glatt bleibt. Bögen brauchen für dieselbe Toleranz weit weniger Segmente, was CNC-, Laser- und Fräsprogramme wollen. Die Einstellung gilt für die Sitzung; bei der Präzisionsabfrage können Sie auch `A` (Bögen) eingeben, und bei der Toleranzabfrage `L` (Linien).

### PLINECONVERTTOL

`Toleranz für das Umwandeln eines Splines in Bögen eingeben (0 = aus der Größe des Splines)`. Der größte Abstand zwischen einem Spline und der Polylinie aus Bögen, die ihn ersetzt, wenn {{cmd:PLINECONVERTMODE}} 1 ist. 0 (das Übliche) bedeutet 0.01 % der Größe des Splines.

### ETRANSMIT

Aliasse: `ARCHIVE`, `ETR`. Packt die offene Zeichnung und alles, was sie verwendet, in eine Zip-Datei, um einen Auftrag an einen Berater oder eine Druckerei zu senden: die Zeichnungen, auf die sie verlinkt (und die, auf die diese verlinken, soweit sie reichen), ihre Bilder, PDF-Unterlagen, die Schriftdateien, die ihre Textstile nennen, die Plotstiltabellen-Datei, die ihre Blätter nennen, und einen Berichtstext, der jede Datei auflistet. Die Pfade in den gepackten Zeichnungen werden relativ gemacht, damit sich die Zip-Datei auf einem anderen Computer so öffnet, wie sie ist; ein Pfad, der schon passt, bleibt, wie er geschrieben wurde. Ihre Zeichnung auf der Platte wird nicht verändert: Das Paket wird aus einer Kopie gebaut, die so gespeichert wird, wie {{cmd:SAVE}} es schreiben würde. Eine verknüpfte Zeichnung, die in CadCraft geladen ist, wird in der gepackten Zeichnung gespeichert.

In CadCraft Studio werden die Dateien neben der Zeichnung gelesen, wenn das Programm dazu berechtigt ist. Im Browser und für alles, was Studio nicht lesen darf, listet das Dialogfeld die Dateien unter „Nicht gefunden: auswählen“ auf, mit {{ui:Dateien wählen}} und {{ui:Ordner wählen}}. Eine Datei mit demselben Namen wird überall in einem gewählten Ordner gefunden. Schriften, die nicht gefunden werden, stehen nur im Bericht: Sie werden auf dem Computer gelesen, der die Zeichnung öffnet. Eine DWG, deren Pfade geändert werden mussten, wird von CadCraft's DWG-Schreiber neu geschrieben; der Bericht sagt, welche Dateien das betraf.

### GISIMPORT

Aliasse: `GIS`, `SHPIN`. Bringt GIS-Daten ein. Wählen Sie eine Shapefile-Datei (die .shp und ihre .dbf, und die .prj und .shx, wenn Sie sie haben, oder eine Zip-Datei mit ihnen) oder eine GeoJSON-Datei. Ein Dialogfeld fragt nach: dem Koordinatensystem (die Zahlen der Datei verwenden, oder in ein System umrechnen, das Sie wählen: nötig für GeoJSON, das in Länge und Breite vorliegt), dem Maßstab (Zeicheneinheiten für eine Einheit der Koordinaten; er beginnt bei den Einheiten der Zeichnung), den Layern (ein Layer für jeden Layer der Datei oder einer für jeden Wert eines Feldes, mit einem Namenspräfix) und den Attributen (erweiterte Daten an jedem Objekt, Blockattribute, beides oder keines, und welche Felder).

Punkte werden zu Punkten, Linien werden zu Polylinien (eine für jeden Teil), und Flächen werden zu geschlossenen Polylinien, äußeren Ringen und Löchern, bereit für {{cmd:HATCH}}. Höhen werden nicht behalten: Die Zeichnung ist 2D. Erweiterte Daten werden unter dem Anwendungsnamen CCGIS als `Feld=Wert`-Zeichenketten geschrieben. Blockattribute verwenden einen Block namens GIS_ und den Namen des Layers mit einem unsichtbaren Attribut für jedes Feld; Punkte bekommen den Block als ihr Symbol, Linien und Flächen bekommen ihn an ihrem ersten Punkt und Mittelpunkt. Der ganze Import ist ein Rückgängig-Schritt. CivilCraft liest dieselben Dateien mit demselben Leser.

### PREVIEWFILE

Aliasse: `PVF`. Wählen Sie DWG- oder DXF-Dateien und sehen Sie das Vorschaubild, das in jeder gespeichert ist, dann öffnen Sie die gewünschte. Speichern legt ein kleines Bild der Ansicht auf dem Bildschirm in DWG-Dateien (alle Versionen außer 2007) und DXF-2000-und-neuer-Dateien; schalten Sie das in den Einstellungen unter Dateien, „Vorschaubild in gespeicherten Dateien“ aus. Das Panel Verlauf zeigt das Bild jeder Version, die es auf diesem Computer behält. Dateien anderer Programme zeigen ihre Bilder auch. Die Anzeige der Bilder im Dateimanager (Windows-Explorer, Finder) ist noch nicht umgesetzt.
