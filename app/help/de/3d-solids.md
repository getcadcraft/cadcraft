---
title: In 3D modellieren
summary: Die Zeichnung im 3D-Tab ansehen und daraus einfache Volumenkörper machen: extrudieren (mit Verjüngung oder entlang eines Pfads), drehen, Flächen drücken und ziehen, Quader, Zylinder und Keile, verbinden, abziehen und schneiden, dann verschieben, kopieren, drehen und löschen sowie flache 2D-Ansichten davon auf einem Blatt platzieren.
keywords: 3d, drei d, Volumenkörper, solids, 3dsolid, Region, Körper, acis, sat, sab, Volumenkörper aus anderen Programmen, 3D-Zeichnung öffnen, extrudieren, ext, drehen, rev, Sweep, Verjüngung, Pfad, presspull, drücken ziehen, Quader, Zylinder, cyl, Keil, 3dorbit, orbit, Ansicht, vscurrent, visueller Stil, schattiert, verdeckte Linie, Drahtmodell, Röntgen, xray, iso, Perspektive, parallel, glb, gltf, obj, stl, export3d, stlout, objout, glbout, 3dface, ViewCube, Vereinigen, uni, Abziehen, su, Schnittmenge, in, boolesch, Volumenkörper verbinden, viewbase, flatshot, flache Ansicht, 2D-Ansicht, Zeichnungsansicht, Vorderansicht, Draufsicht, Seitenansicht, verdeckte Linien
from: b76c5443
---

## Was Sie erstellen

Ein 1000 × 600 großer Raumgrundriss, extrudiert zu einem 400 hohen Block, eine Fläche nach oben gezogen und daneben ein Zylinder – dann wird das Modell mit der Zeichnung gespeichert und für einen 3D-Viewer oder einen Drucker exportiert.

Die Registerkarte {{ui:3D}} liegt neben {{ui:Modell}} unter der Zeichnung. Sie zeigt den Zeichnungsbereich des Modells, der in den Layerfarben auf dem Boden liegt (Layer, die aus oder gefroren sind, bleiben verborgen), und die Volumenkörper, die Sie erstellen. Beim ersten Öffnen lädt die 3D-Ansicht; danach wechselt sie sofort.

## Eine Form extrudieren

1. Auf der Registerkarte „{{ui:Modell}}“ `REC` eingeben und {{key:Enter}} drücken. `0,0` eingeben, {{key:Enter}}, `@1000,600` eingeben, {{key:Enter}}.
2. Auf die Registerkarte {{ui:3D}} klicken. Die Symbolleiste zeigt die Gruppe {{ui:3D}} anstelle der Zeichnungsgruppen.
3. {{ui:Extrusion}} klicken (oder {{cmd:EXTRUDE}}, `EXT` eingeben). In das Rechteck klicken und dann {{key:Enter}} drücken.
4. `400` eingeben und {{key:Enter}} drücken. Der Verlauf meldet „1 Volumenkörper extrudiert, 400 hoch“ mit dessen Volumen.

Geschlossene Polylinien (auch mit Bögen), Rechtecke, Polygone, Kreise und Ellipsen lassen sich extrudieren; Linien und offene Polylinien nicht – der Verlauf sagt dann, warum. Sie können auch zuerst auf der Registerkarte {{ui:Modell}} die Formen wählen und dort `EXTRUDE` eingeben. Statt die Höhe einzugeben, können Sie sie auch anklicken: Der Umriss folgt dem Cursor nach oben und unten. Eine negative Höhe geht nach unten. Geben Sie bei der Höhenangabe `D` ein, um die 2D-Formen nach dem Extrudieren zu löschen (`D` noch einmal behält sie).

Bei der Höhenangabe fragt `T` (Verjüngungswinkel) nach einem Winkel in Grad: Die Seiten neigen sich um diesen Winkel nach innen, sodass die Oberseite kleiner wird (ein negativer Winkel macht sie größer). Ein für die Form zu steiler Winkel wird abgelehnt. `P` (Pfad) lässt die Formen stattdessen entlang eines Pfads sweepen (siehe unten).

## Drehen und Sweep

- {{cmd:REVOLVE}} (`REV`, oder {{ui:Mehr}} › {{ui:Um eine Achse drehen}}): geschlossene Formen wählen, {{key:Enter}} drücken, dann die beiden Enden der Achse anklicken (oder `X` bzw. `Y` eingeben für die Achse der Zeichnung durch 0,0), dann einen Winkel eingeben oder {{key:Enter}} drücken für eine volle Umdrehung. Die Form dreht sich um die Achse und steht aus dem Boden heraus: Zeichnen Sie neben einer Linie den halben Umriss einer Vase und drehen Sie ihn um die Linie. Die Form darf die Achse berühren, aber nicht überqueren. Eine volle Umdrehung hat 48 Schritte.
- {{cmd:SWEEP}} (oder {{ui:Mehr}} › {{ui:Sweep entlang eines Pfads}}, oder `P` bei der Höhenangabe von EXTRUDE): geschlossene Formen wählen (das Profil), {{key:Enter}} drücken, dann den Pfad anklicken: eine Linie, Polylinie, Bogen, Kreis oder Ellipse. Das Profil steht quer zum Pfad, mit der Mitte auf ihm, und läuft entlang; Ecken werden auf Gehrung geschnitten, und ein geschlossener Pfad ergibt einen Ring. Ein kleines Rechteck, entlang des Raumumrisses gesweept, ergibt eine Fußleiste; ein Kreis entlang einer Polylinie ergibt ein Rohr.

## Eine Fläche drücken und ziehen

1. {{ui:Drücken/Ziehen}} klicken (oder {{cmd:PRESSPULL}} eingeben).
2. Auf die Oberseite des Blocks klicken.
3. `100` eingeben und {{key:Enter}} drücken, oder den Cursor bewegen und klicken. Der Block ist jetzt 500 hoch.

## Quader, Zylinder und Keile

- {{cmd:BOX}}: zwei Ecken anklicken oder eingeben, dann eine Höhe.
- {{cmd:CYLINDER}} (`CYL`): der Mittelpunkt, der Radius, dann eine Höhe. Zylinder und extrudierte Kreise haben 48 Seiten und werden glatt schattiert.
- {{cmd:WEDGE}} (`WE`): zwei Ecken und eine Höhe. An der ersten Ecke ist er voll hoch und läuft an der anderen auf null aus.

Auf der Registerkarte {{ui:3D}} trifft ein Klick die Fläche oder Kante unter dem Cursor, sonst den Boden; so kann ein Quader auf einem anderen Volumenkörper stehen.

## Volumenkörper verschieben, kopieren, drehen und löschen

Auf der Registerkarte {{ui:3D}} wählt ein Klick einen Volumenkörper; von links nach rechts ziehen für ein Fenster, von rechts nach links für ein Kreuzen. Dann:

- {{cmd:MOVE}}: Basispunkt und Ziel anklicken oder `<100,0,0>` (oder `@100,0`) eingeben für eine Strecke entlang X, Y und Z.
- {{cmd:COPY}}: wie oben, das Original bleibt erhalten.
- {{cmd:ROTATE}}: einen Winkel eingeben (er dreht um die Mitte der Auswahl, um Z), oder Mittelpunkt, Startpunkt und Winkel anklicken.
- {{cmd:ERASE}} oder {{key:Delete}}.

## Volumenkörper verbinden, abziehen und schneiden

{{ui:Mehr}} in der 3D-Symbolleiste öffnen oder den Befehl eingeben:

- {{cmd:UNION}} (`UNI`): Volumenkörper wählen, {{key:Enter}} drücken: sie werden zu einem Volumenkörper.
- {{cmd:SUBTRACT}} (`SU`): die zu behaltenden Volumenkörper wählen und {{key:Enter}} drücken, dann die wegzunehmenden wählen und {{key:Enter}} drücken. Ein Loch durch einen Block: einen Zylinder hindurchzeichnen und dann den Zylinder abziehen.
- {{cmd:INTERSECT}} (`IN`): Volumenkörper wählen, {{key:Enter}} drücken: übrig bleibt nur, was allen gemeinsam ist.

Der Verlauf meldet das Volumen des Ergebnisses. Jeder Schritt ist ein Rückgängig-Schritt. Der erste Lauf lädt die 3D-Boolesche Engine (etwa 0.5 MB; enthalten in {{ui:Für Offline speichern}}). Nur geschlossene Volumenkörper lassen sich verbinden: Ein Volumenkörper mit offenen Kanten (aus losen 3D-Flächen anderer Programme) wird mit diesem Grund abgelehnt. Das Ergebnis ist ein Volumenkörper; gekrümmte Flächen bleiben aus ebenen Facetten aufgebaut, wie der Zylinder.

Doppelklicken Sie auf einen Volumenkörper, um seine Flächen und Kanten einzeln zu bearbeiten; {{key:Esc}} schließt das wieder. Jede 3D-Änderung ist ein Rückgängig-Schritt im selben Verlauf wie die Zeichnung: {{key:Mod+Z}} macht die letzte Aktion auf einem der beiden Tabs rückgängig.

## Flache Ansichten auf einem Blatt

1. Einen Blatt-Tab öffnen (oder auf {{ui:Modell}} bleiben) und {{cmd:VIEWBASE}} (oder `FLATSHOT`) eingeben.
2. Die Ansicht wählen: {{key:Enter}} für die Vorderansicht, oder `T` (Draufsicht), `R` (rechts), `L` (links), `BA` (hinten), `BO` (unten), `I` (isometrisch).
3. {{key:Enter}} zeigt verdeckte Linien, gestrichelt; `H` lässt sie weg.
4. {{key:Enter}} übernimmt den Maßstab, den CadCraft vorschlägt: auf einem Blatt der größte Standardmaßstab (zum Beispiel 1:20), bei dem die Ansicht auf weniger als die halbe Papierfläche passt. Oder einen Maßstab eingeben: `1:50`, `2:1`.
5. Anklicken oder eingeben, wohin der Mittelpunkt der Ansicht kommt.

Die Ansicht ist eine Blockreferenz, `VIEW-FRONT-1` und so weiter: sichtbare Kanten auf dem Layer VIEW-VISIBLE (0.5 mm), verdeckte auf VIEW-HIDDEN (gestrichelt, 0.25 mm). Verschieben, bemaßen und plotten Sie sie wie jede andere Zeichnung. Sie ist ein Bild der Volumenkörper zum Zeitpunkt der Erstellung: Nach einer Änderung löschen Sie die Ansicht und führen {{cmd:VIEWBASE}} erneut aus. Für weitere Ansichten führen Sie den Befehl pro Ansicht einmal aus.

## Umsehen

Mit dem Mausrad ziehen, um zu kreisen, {{key:Shift}} + Mausrad ziehen oder die rechte Taste zum Verschieben, und am Mausrad drehen, um am Cursor zu zoomen. Auf einem Trackpad kreisen zwei Finger, und ein Zusammenziehen zoomt. Ein Rechtsklick ohne Ziehen ist {{key:Enter}}, wie auf den anderen Tabs. `3DORBIT` lässt die linke Taste kreisen, bis Sie {{key:Enter}} oder {{key:Esc}} drücken.

- {{ui:Ansichten}} (oder {{cmd:VIEW}}): Iso, {{ui:Oben}}, {{ui:Unten}}, Vorne, Hinten, {{ui:Links}}, {{ui:Rechts}}, Perspektive oder Parallel sowie Alles (Grenzen) zoomen.
- {{ui:Stil}} (oder {{cmd:VSCURRENT}}, `VS`): Schattiert, Schattiert mit Kanten, Verdeckte Linie, Drahtmodell oder Röntgen.

Punkte, die Sie anklicken, rasten an den Volumenkörpern (Ecken, Kanten, Flächen) und an der 2D-Zeichnung auf dem Boden ein: den Enden und Mitten ihrer Linien und Bögen sowie Punkten entlang davon. Die 2D-Linien werden auf der Registerkarte {{ui:3D}} nie gewählt. Wenn ein Befehl 2D-Objekte verlangt (EXTRUDE, REVOLVE, SWEEP), wählt ein Klick eines aus; ein Ziehen von links nach rechts nimmt, was ganz im Fenster liegt, und ein Ziehen von rechts nach links nimmt, was es kreuzt, wie auf der Registerkarte {{ui:Modell}}.

Oben rechts auf der Registerkarte {{ui:3D}} sitzt ein Blickwürfel: Klicken Sie auf eine Fläche, Kante oder Ecke, um von dort aus zu schauen, ziehen Sie ihn zum Kreisen, und die Hausschaltfläche führt zurück zur isometrischen Ansicht. Das ist {{ui:Automatisch}}, der Anfang von {{ui:Eckenanzeige}} in [CadCraft-Einstellungen](topic:settings). Auf {{ui:ViewCube}} gestellt, zeigt die Registerkarte {{ui:Modell}} ebenfalls einen Würfel, der von oben schaut; ein Klick auf eine andere Seite öffnet die Registerkarte {{ui:3D}} aus dieser Richtung. Auf {{ui:Achsensymbol}} gestellt, zeigen beide Tabs stattdessen das Achsenzeichen.

## Volumenkörper aus anderen Programmen

Eine Zeichnung aus einem anderen Programm kann 3D-Volumenkörper, Regionen und Körper enthalten (3DSOLID, REGION, BODY: das andere Programm bewahrt ihre Form als ACIS-Daten). CadCraft zeigt die im Modellbereich auf der Registerkarte 3D in der Farbe ihres Layers und mit eigenen Kanten, beim ersten Öffnen des Tabs; die Befehlszeile meldet dann, wie viele gezeichnet wurden.

- Sie werden so gezeigt, wie sie sind: Sie können sie nicht wählen, verschieben oder ändern. Layer, die aus oder gefroren sind, blenden sie aus.
- Speichern als DWG schreibt jeden unverändert zurück, in jeder DWG-Version, sodass das andere Programm sie wieder erhält. DXF-Dateien behalten sie nicht: CadCraft schreibt sie nur in DWG und meldet das beim Speichern als DXF.
- Gezeichnet werden: ebene Flächen sowie Flächen auf Zylindern, Kegeln, Kugeln, Tori und einfachen Spline-Flächen, mit geraden, runden und Spline-Kanten. Eine Fläche auf einer anderen Art von Oberfläche, oder eine, die CadCraft nicht anlegen kann, wird nicht geraten: Sie wird weggelassen und aufgelistet, zum Beispiel „Noch nicht umgesetzt (3D-Volumenkörper): 2 Flächen auf spline-surface (sweepsur), eine Oberfläche, die noch nicht umgesetzt ist.“
- Volumenkörper in Blöcken werden noch nicht gezeigt; „Info zu dieser Datei“ zählt sie.

Gekrümmte Flächen werden als kleine ebene Stücke gezeichnet, daher kann ein gekrümmter Volumenkörper aus der Nähe ein wenig facettiert wirken; wie fein, wählen Sie unten.

### Wie fein gekrümmte Flächen gezeichnet werden

Gekrümmte Flächen werden als kleine ebene Stücke gezeichnet. Die Wahl ist {{ui:Gekrümmte Flächen von 3D-Volumenkörpern aus anderen Programmen}} in [CadCraft-Einstellungen](topic:settings): **Grob** (15° zwischen den Stücken, weniger Dreiecke, eine leichtere Zeichnung), **Normal** (7.5°, wie bisher), **Fein** (3.75°, runder, schwerer) oder **Benutzerdefiniert**, wo Sie drei Grenzwerte festlegen und der feinste je Fläche gilt:

- der Winkel zwischen benachbarten Stücken, in Grad;
- der Abstand von der echten Fläche, in den Einheiten der Datei (0 bedeutet keine Grenze): Ein kleiner Rundungsradius bekommt wenige Stücke unter diesem Grenzwert und viele unter dem Winkelgrenzwert;
- die längste Kante eines Stücks, in den Einheiten der Datei (0 bedeutet keine Grenze).

Ebene Flächen ändern sich nie. Benachbarte Flächen treffen sich bei jeder Einstellung immer lückenlos.

Wenn eine Zeichnung mit solchen Volumenkörpern geöffnet wird, stellen die Öffnen-Optionen dieselbe Frage und sagen, etwa wie viele Dreiecke die Wahl ergibt. Auf der Registerkarte {{ui:3D}} ändert {{ui:Volumenkörper neu zeichnen}} sie, ohne neu zu öffnen, und zeigt die Dreiecke vorher und nachher. Die Planlinien, die verdeckten Linienansichten auf einem Blatt sowie die STL-, OBJ- und GLB-Dateien, die Sie aus der 3D-Gruppe exportieren, nutzen dieselbe Wahl (die Volumenkörper aus anderen Programmen sind auch in diesen Dateien enthalten). Überschreitet eine sehr feine Wahl für einen einzelnen Volumenkörper 2 Millionen Dreiecke, meldet CadCraft „Grenze erreicht“, nennt stattdessen die Einstellung, die es verwendet hat, und lässt keine Fläche weg.

Die Wahl wird in den Einstellungen dieser App gespeichert, nicht in der Zeichnung; eine feinere Wahl macht eine schwerere Zeichnung, die langsamer zu öffnen, zu zeichnen und zu exportieren ist. Sie wird nicht für STEP oder andere 3D-Formate angeboten und nicht pro Volumenkörper.

## Speichern und exportieren

Beim Speichern bleibt das 3D-Modell erhalten, in DWG und in DXF. Jede Fläche wird als 3D-Fläche auf dem Layer `CC-3D` abgelegt, damit andere Programme die Volumenkörper zeigen; CadCraft behält seine eigene exakte Kopie in der Datei, die beim erneuten Öffnen der Zeichnung gelesen wird, mit der 3D-Ansicht so, wie sie war (Kamera, Projektion und visueller Stil). 3D-Flächen anderer Programme kommen auf der Registerkarte 3D als lose Flächen an, zu einer Gruppe zusammengefasst. Eine 3D-Fläche in einem Block kommt einmal für jede Referenz dieses Blocks im Modell, platziert und gedreht wie die Referenz; im Block selbst und auf einem Blatt wird eine 3D-Fläche flach gezeichnet, als ihr Umriss.

{{ui:Exportieren}} in der 3D-Gruppe lädt die Volumenkörper allein herunter: GLB für Viewer und das Web ({{cmd:GLBOUT}}), OBJ ({{cmd:OBJOUT}}) oder STL für den 3D-Druck, in Millimetern ({{cmd:STLOUT}}). {{cmd:EXPORT3D}} fragt, welches.

:::note
Das 3D-Modell hat wirkliche Größe. Eine Zeichnung ohne Einheiten zählt als Millimeter, also ist `1000` ein Meter. Wenn Sie die Einheiten der Zeichnung später ändern ({{ui:Eigenschaften}}, bei nichts ausgewähltem), werden die Volumenkörper mit skaliert, damit sie auf der Zeichnung bleiben, und der Verlauf sagt es. Ein {{key:Mod+Z}} macht die Änderung der Einheiten und das Skalieren zusammen rückgängig.
:::
