---
title: Befehlskarte: was Sie eingeben
summary: Jeder Befehl von CadCraft mit seinen Kurznamen, von A bis Z, aus dem Programm selbst erstellt, und die Gewohnheiten aus anderen Zeichenprogrammen, die sich unterscheiden.
keywords: Befehlskarte, Befehle, Aliasse, Kurznamen, Umstieg, Befehlsliste, was eingeben, löschen, stutzen, Entsprechung, Unterschiede
from: 3d72114f
---

CadCraft übernimmt die Befehlsnamen und Kurznamen, die man aus anderen Zeichenprogrammen kennt: Geben Sie `L` für eine Linie ein, `TR` zum Stutzen, `E` zum Löschen. Für die meisten gibt es also keine Übersetzungstabelle zu lernen: Der Name, den Sie kennen, ist hier derselbe. Die Liste unten enthält jeden Befehl von CadCraft, aus dem Programm selbst erstellt. {{key:Enter}} wiederholt den letzten Befehl; `HELP` in der Befehlszeile gibt dieselbe Liste aus.

Die wenigen, die nicht gleich sind oder noch nicht umgesetzt wurden:

- **Speichern** lädt im Browser eine Kopie herunter ({{cmd:SAVE}}, {{cmd:SAVEAS}}); in CadCraft Studio schreibt es die Datei. Siehe [Umstieg von anderer CAD-Software](topic:coming-from).
- **PLOT** erstellt ein PDF (auch PNG und SVG), mit einer Plotstiltabelle; es gibt keinen Seiteneinrichtungs-Manager.
- **DIMSTYLE** und **PEDIT** sind umgesetzt; **PEDIT** hat keine Option „Scheitelpunkt bearbeiten“ (das machen Griffe).
- **TABLE** ist noch nicht umgesetzt; {{cmd:XREF}}, {{cmd:SPLINE}} und {{cmd:WBLOCK}} sind umgesetzt.
- Die eigenen Befehle einer Routine (AutoLISP `C:NAME`) erscheinen, nachdem Sie sie mit {{cmd:APPLOAD}} geladen haben; sie sind hier nicht aufgeführt.

## Alle Befehle (457)

| Befehl | Kurznamen | Was er tut |
|---|---|---|
| `3DORBIT` | `3DO`, `ORBIT` | Die 3D-Ansicht mit der linken Taste kreisen |
| `ACCESS` | `AX` | Zeichnen ohne Sehen ein- oder ausschalten: Ergebnisse werden über Ihren Screenreader gesprochen, mit einem Tastatur-Cursor auf der Zeichnung, Fangtönen und gesprochenen Befehlen. |
| `ALIASEDIT` | | Befehlsaliasse in einer Textdatei bearbeiten (das vertraute Format L, *LINE) |
| `ALIGN` | `AL` | Objekte so verschieben und drehen, dass Quellpunkte auf Zielpunkte fallen (ein, zwei oder drei Paare), und sie bei Wunsch skalieren |
| `ALIGNPANEL` | `ALP` | Das Panel Ausrichten und verteilen öffnen |
| `ALIGNTO` | | Die linken, mittleren, rechten, oberen, mittleren oder unteren Kanten der gewählten Objekte ausrichten, an der Auswahl, dem ersten oder letzten angeklickten Objekt oder einem Punkt |
| `ANNOALLVISIBLE` | `ANNOALL` | Beschriftungsfähige Objekte in jedem Maßstab zeigen, oder nur dort, wo der Maßstab des Ansichtsfensters (oder der Zeichnung) in ihrer Liste steht |
| `ANNOSCALE` | `CANNOSCALE` | Den Beschriftungsmaßstab der Zeichnung setzen: beschriftungsfähiger Text und Bemaßungen werden so skaliert, dass sie gleich groß gedruckt werden |
| `APPLOAD` | `AP` | Anwendungen laden: LISP-Routinen (.lsp) und ihre Dialogdateien (.dcl); die Startgruppe (AP) |
| `ARC` | `A` | Bogen: 3 Punkte, Start/Mitte/Ende, Start/Mitte/Winkel, Start/Mitte/Länge, Start/Ende/Winkel, Start/Ende/Richtung, Start/Ende/Radius, Mitte/Start/Ende, Mitte/Start/Winkel, Mitte/Start/Länge, Fortsetzen |
| `AREA` | `AA` | Fläche und Umfang nach Punkten oder eines Objekts; Hinzufügen und Abziehen halten eine laufende Summe (AA) |
| `ARRAY` | `AR` | Kopien in Zeilen und Spalten oder rund um einen Mittelpunkt (AR) |
| `ARRAYASSOCIATIVITY` | | Legt fest, ob die ARRAY-Befehle Anordnungen machen, die bearbeitbar bleiben (1), oder einfache Kopien (0) |
| `ARRAYCLOSE` | | Beendet das Bearbeiten der Quellobjekte einer Anordnung |
| `ARRAYEDIT` | | Ändert eine mit der Option Assoziativ gemachte Anordnung: Anzahl, Abstand, Quellobjekte, ein Element |
| `ARRAYPATH` | | Kopien von Objekten entlang einer Linie, eines Bogens, einer Polylinie oder einer anderen Kurve |
| `ARRAYPOLAR` | | Kopien rund um einen Mittelpunkt |
| `ARRAYRECT` | | Kopien in Zeilen und Spalten |
| `ASBUILT` | `ASB` | ASBUILT liest die Ist-Punkte, die ein Trupp gemessen hat (CSV / TXT, wie EXPORTPOINTS sie schreibt), und vergleicht sie mit den Punkten der Zeichnung: innerhalb oder außerhalb der Toleranz, nicht gemessen, zusätzlich. Markiert sie auf dem Layer AS-BUILT und lädt einen CSV-Bericht herunter. |
| `ATTDEF` | `ATT`, `DDATTDEF`, `-ATTDEF` | Ein Attribut definieren (eine Kennung, nach der ein Block einen Wert abfragt), das in einen Block gesetzt wird (ATT) |
| `ATTEDIT` | `ATE`, `-ATTEDIT` | Attributwerte einer Blockreferenz in der Befehlszeile nacheinander bearbeiten (Enter behält einen Wert) |
| `ATTSYNC` | | Die Referenzen eines Blocks in Einklang mit seinen Attributdefinitionen bringen: neue mit ihren Standards hinzugefügt, entfernte gelöscht, Positionen und Text zurückgesetzt; Werte bleiben |
| `AUDIT` | | Prüft die offene Zeichnung auf Schäden: Zahlen, die nicht endlich sind, Objekte ohne Größe, fehlende Layer, Blöcke, Stile und Linientypen, Blöcke, die sich selbst enthalten, gemeinsame IDs, kaputte Bemaßungen und Schraffuren. Listet, was gefunden wurde, nach Art, und fragt, bevor repariert wird; die Reparatur ist ein Rückgängig-Schritt. |
| `AUNITS` | `ANGUNITS` | Wie Winkel angezeigt und eingegeben werden: Dezimalgrad, Grad-Minuten-Sekunden oder Richtungen wie N45°23'30"E (ANGUNITS) |
| `AUTOCOMPLETE` | `AUTOC` | Automatische Vervollständigung der Zeichnung ein oder aus, oder die Muster der Zeichnung jetzt als Vorschläge auflisten. |
| `AUTOCONSTRAIN` | | Koinzidenz-, waagerechte und senkrechte Abhängigkeiten hinzufügen, wo die Geometrie schon nah beieinander liegt |
| `AUTODIM` | `ADIM` | Nach Regeln bemaßen: Gesamtmaß, Ketten entlang der Seiten, Öffnungen, Lochdurchmesser und Rasterabstände, ohne bereits Bemaßtes zu wiederholen. |
| `AUTOSHEET` | `ASH` | Legt Blätter selbst an: wählt Papier und Standardmaßstäbe und platziert jede Ansicht mit Beschriftung und Schriftfeld. |
| `BATTMAN` | | Blockattribut-Manager: Reihenfolge, Kennungen, Aufforderungen, Standards und Modi der Attribute eines Blocks, dann seine Referenzen aktualisiert |
| `BCLOSE` | | Blockeditor schließen: den Block speichern oder die Änderungen verwerfen |
| `BCONSTRUCTION` | `BCONS` | Blockeditor: Objekte als Konstruktionsgeometrie markieren oder sie wieder gewöhnlich machen (BCONS) |
| `BCONVERT` | | BCONVERT findet sich wiederholende Geometrie und verwandelt sie in Blockreferenzen. Wählen Sie die sich wiederholenden Objekte: Jede andere Gruppe von Objekten im offenen Bereich mit derselben Geometrie, verschoben und mit beliebigem Winkel gedreht, wird gefunden, und mit eingeschalteten Gespiegelt oder Skaliert auch Spiegelbilder und Kopien in anderer Größe. Geben Sie dem neuen Block einen Namen und einen Basispunkt; die Auswahl und jede Kopie werden zu Referenzen darauf, jede mit eigener Drehung und Skalierung. Oder wählen Sie Block und nennen einen vorhandenen Block, um lose Kopien seiner Objekte zu finden. Eine Kopie muss denselben Layer, dieselbe Farbe, denselben Linientyp und dieselbe Linienstärke haben, außer Eigenschaften steht auf Ignorieren. Objekte auf gesperrten Layern bleiben unberührt. Ein Rückgängig-Schritt. |
| `BEDIT` | `BE` | Blockeditor: Objekte und Attribute eines Blocks bearbeiten; BCLOSE speichert (BE) |
| `BLEND` | | BLEND: ein Spline zwischen den Enden zweier offener Kurven, nahe den Enden angeklickt, um sie zu verbinden. CONtinuity: Tangente folgt beiden Richtungen, Glatt folgt außerdem der Krümmung. |
| `BLOCK` | `B`, `BMAKE` | Einen Block aus Objekten erstellen (sie werden zu einer Referenz) |
| `BLOCKREPLACE` | | BLOCKREPLACE: jede Referenz auf einen Block wird zu einer Referenz auf einen anderen, am selben Ort mit demselben Maßstab und derselben Drehung. Werte von Attributen, die beide Blöcke haben, bleiben. |
| `BLOCKSPALETTE` | `BLOCKSPAL` | BLOCKSPALETTE zeigt den Bereich Blöcke mit dem Cursor in seinem Filter. Der Bereich zeigt ein Bild jedes Blocks (die zuletzt platzierten zuerst), als Liste oder Raster; klicken Sie ein Bild an oder ziehen Sie es auf die Zeichnung, um den Block mit INSERT zu platzieren. Unter Bibliotheken fügen Sie eine eigene DWG- oder DXF-Datei hinzu: Ihre Blöcke werden mit Bildern aufgelistet und beim Platzieren in diese Zeichnung kopiert. In CadCraft Studio kann auch ein Ordner mit Zeichnungen hinzugefügt werden, und Dateien und Ordner werden gemerkt. |
| `BOMEDIT` | `BOMCOLUMNS` | Spalten, Gruppierung, Sortierung, Titel, Summen und Bemerkungen einer Stücklistentabelle |
| `BOMEXPORT` | | Eine Stücklistentabelle als .csv-Datei speichern |
| `BOMTABLE` | `BOM` | Eine live aktualisierte Stücklistentabelle eines Bereichs oder der ganzen Zeichnung |
| `BOMUPDATE` | | Jede Stücklistentabelle jetzt aktualisieren, auch eingefrorene |
| `BOMZONE` | `BZONE` | Ein benannter Bereich der Zeichnung für eine Stückliste: zwei Ecken, ein Polygon oder der Umriss eines geschlossenen Objekts |
| `BOUNDARY` | `BO`, `BPOLY` | BOUNDARY (BO): einen Punkt innerhalb einer geschlossenen Fläche wählen und eine geschlossene Polylinie um sie herum erhalten. Bögen bleiben Bögen. Inseln umreißt auch die Flächen darin. |
| `BOX` | | Ein Quader: zwei Ecken und eine Höhe (3D) |
| `BPARAMETER` | `BPARAM` | Noch nicht umgesetzt: einen Parameter (etwa Sichtbarkeit) zu einem Block hinzufügen. |
| `BPARAMS` | `BPM`, `BLOCKPARAMS` | Blockparameter: benannte Parameter mit Formeln und mehrere Sichtbarkeitsparameter in einem Block. Funktioniert im Blockeditor (die gewählten Objekte einem Zustand zuweisen) und an einer gewählten Referenz (ihre eigenen Werte und Zustände). |
| `BREAK` | `BR` | Eine Linie, einen Bogen, einen Kreis oder eine Polylinie zwischen zwei Punkten brechen (BR) |
| `BREAKATPOINT` | | Eine Linie, einen Bogen oder eine Polylinie an einem Punkt in zwei teilen |
| `BREAKLINE` | | Eine Linie mit einem Bruchsymbol zeichnen; ihre Größe und die Verlängerung über die Enden werden gemerkt. |
| `BREPLACE` | | BREPLACE tauscht einen Block gegen einen anderen aus. Gewählt: Blockreferenzen wählen und den Block nennen, der stattdessen verwendet wird. Alle: einen Block und seinen Ersatz nennen, und jede Referenz in jedem Bereich und innerhalb anderer Blöcke ändert sich. Eine Referenz behält ihren Ort, Maßstab, ihre Drehung und ihren Layer und die Werte der Attribute, die beide Blöcke haben; Werte, für die der neue Block keinen Platz hat, werden verworfen und benannt. |
| `BSEARCH` | | BSEARCH findet Blöcke. Name: ein Teil eines Blocknamens oder ein Muster mit * und ?. Attribut: ein Wert (oder TAG=Wert), den die Attribute einer Referenz halten. Geometrie: Objekte oder eine Blockreferenz wählen, und die Blöcke, deren Form mindestens zu 85 % ähnlich ist, werden aufgelistet, am besten zuerst; Größe, Drehung und Spiegelung zählen nicht. Die im offenen Bereich gefundenen Referenzen werden gewählt, bereit für den nächsten Befehl. |
| `BURST` | | Blockreferenzen zerlegen und behalten, was ihre Attribute sagen: jeder Wert wird zu Text auf dem Layer des Attributs. |
| `BVHIDE` | `BVH` | Im Blockeditor: Objekte im aktuellen Sichtbarkeitszustand ausblenden. |
| `BVSHOW` | `BVSH` | Im Blockeditor: Objekte zeigen, die der aktuelle Sichtbarkeitszustand ausblendet (sie erscheinen verblasst, um sie zu wählen). |
| `BVSTATE` | `BVS` | Im Blockeditor, bei einem Block mit Sichtbarkeitszuständen: zu einem Zustand wechseln oder einen hinzufügen, umbenennen oder löschen. |
| `CAL` | | Eine Länge oder Zahl berechnen: + − * / und Klammern, wie Sie sie überall eingeben |
| `CENTERLINE` | `CL` | Mittellinie zwischen zwei Linien: in der Mitte zwischen ihnen oder entlang der Winkelhalbierenden, wenn sie sich treffen (CL) |
| `CENTERMARK` | `CM`, `DIMCENTER`, `DCE` | Mittelmarke: ein Kreuz im Mittelpunkt eines Kreises oder Bogens, mit Mittellinien bis knapp darüber hinaus (CM) |
| `CHAMFER` | `CHA` | Die Ecke zwischen zwei Linien abschrägen (D zwei Abstände, A Länge und Winkel, P jede Ecke einer Polylinie) |
| `CHSPACE` | | CHSPACE: Objekte zwischen einem Blatt und dem Modell durch ein Ansichtsfenster verschieben. Sie werden skaliert und gedreht, damit sie von der anderen Seite gleich aussehen. Auf einem Blatt gehen sie ins Modell; während Sie durch ein Ansichtsfenster arbeiten (MSPACE), kommen sie aufs Blatt. |
| `CIRCLE` | `C` | Mittelpunkt und Radius, Durchmesser, 2 oder 3 Punkte |
| `CLASS` | | Die gewählten Objekte in eine Klasse legen, oder ohne Auswahl die aktive Klasse setzen (? listet sie auf) |
| `CLASSES` | `CLS` | Der Bereich Klassen: Klassen sortieren Objekte über Layer hinweg; anzeigen, ausblenden und gestalten, und pro Ansichtsfenster überschreiben (CLS) |
| `CLEANUP` | | Enden finden, die sich fast treffen, und Linien, die fast waagerecht, senkrecht, parallel oder rechtwinklig sind; jede zeigen und die gewählten reparieren. |
| `CLOSE` | | Die offene Zeichnung schließen (fragt nach nicht gespeicherten Änderungen) |
| `COMMANDLINE` | `CMDLINE` | Die Befehlszeile andocken oder schweben lassen, einzeilig machen, ihre Verlaufszeilen setzen oder den Verlauf öffnen (F2) |
| `COMPARESETTINGS` | `CMPSET` | Bemaßungsstile, Textstile, Layer, Blätter oder Einheiten vergleichen: zwei in dieser Zeichnung oder diese Zeichnung gegen eine andere offene, und einen Wert hinüberkopieren. |
| `CONIC` | `CON` | Einen exakten Kegelschnittbogen zeichnen (ein Stück einer Ellipse, Parabel oder Hyperbel) als ein Objekt: Start, Ende, Scheitel, dann Rho oder ein Punkt auf der Kurve. Er wird in DWG und DXF als Spline gespeichert. |
| `CONSTRAINTBAR` | `CBAR` | Die Abhängigkeitsleisten ein- oder ausblenden (Alle zeigen / Alle ausblenden, oder pro Objekt) |
| `COPY` | `CO`, `CP` | Objekte kopieren, so oft Sie klicken |
| `COPYBASE` | | Objekte mit einem Basispunkt, den Sie wählen, in die Zwischenablage kopieren |
| `COPYCLIP` | | Objekte in die Zwischenablage kopieren (Ctrl+C); PASTECLIP platziert sie |
| `COUNT` | `BCOUNT` | Blockreferenzen zählen: eine anklicken, um jede Referenz ihres Blocks zu wählen und zu zählen |
| `COUNTTABLE` | | Eine Tabelle der Blockanzahlen platzieren |
| `CREDITS` | | Legt die Quellenangaben der Bibliothek als Tabelle in die Zeichnung. Erneut ausführen, um die Tabelle aus den jetzigen Elementen der Zeichnung zu aktualisieren. |
| `CURSORSIZE` | | Die Größe des Fadenkreuzes: 100 läuft von Kante zu Kante über die Zeichnung (Einstellungen › Cursor › Vollbild) |
| `CUTCLIP` | | Objekte in die Zwischenablage ausschneiden (Ctrl+X): kopieren, dann löschen |
| `CYLINDER` | `CYL` | Ein Zylinder: Mittelpunkt, Radius und Höhe (3D) |
| `DATAEXTRACTION` | `EATTEXT`, `DX` | Blöcke, ihre Attribute und Objekteigenschaften als Tabelle in der Zeichnung oder einer CSV-Datei auflisten |
| `DATALINK` | `DL` | Eine Tabelle aus einer CSV-Datei, die sich die Datei merkt, damit sie erneut gelesen werden kann |
| `DATALINKUPDATE` | `DLU` | Die Datei einer Datenverknüpfung erneut lesen und ihre Tabellen neu füllen |
| `DCALIGNED` | `DCALI` | Bemaßungsabhängigkeit: wahrer Abstand zwischen Punkten, einem Punkt und einer Linie oder zwei Linien |
| `DCANGULAR` | `DCANG` | Bemaßungsabhängigkeit: Winkel zwischen zwei Linien oder eines Bogens |
| `DCCONVERT` | | Bemaßungen, die auf abhängigkeitsfähiger Geometrie gezeichnet sind, in Bemaßungsabhängigkeiten umwandeln |
| `DCDIAMETER` | `DCDIA` | Bemaßungsabhängigkeit: Durchmesser eines Kreises oder Bogens |
| `DCDISPLAY` | | Bemaßungsabhängigkeiten auf der Zeichnung ein- oder ausblenden |
| `DCHORIZONTAL` | `DCHOR` | Bemaßungsabhängigkeit: waagerechter Abstand |
| `DCLINEAR` | `DCLIN` | Bemaßungsabhängigkeit: waagerechter oder senkrechter Abstand, ab dort, wo Sie platzieren |
| `DCRADIUS` | `DCRAD` | Bemaßungsabhängigkeit: Radius eines Kreises oder Bogens |
| `DCVERTICAL` | `DCVER` | Bemaßungsabhängigkeit: senkrechter Abstand |
| `DELBLOCKS` | | Blöcke löschen: jede Referenz (auch verschachtelte, auf jedem Blatt) und die Definitionen |
| `DELCONSTRAINT` | `DELCON` | Jede Abhängigkeit (geometrisch und bemaßend) von den gewählten Objekten entfernen |
| `DELOPENING` | | Eine Tür oder ein Fenster aus einer Wand nehmen. |
| `DESCRIBE` | `DESC` | Sagt, was die Zeichnung enthält: wie viele Objekte, welcher Art, wie groß, was gewählt ist. |
| `DESELECT` | `AI_DESELECT`, `SELECTNONE` | Die Auswahl aufheben (Esc) |
| `DETAILS` | `DET` | Die eigenen Details Ihrer Firma, gefunden für das, was Sie zeichnen: finden, einen Block hinzufügen, auflisten, entfernen, die Angebote ein- oder ausschalten. |
| `DIAGRAM` | `TEXTDIAGRAM`, `T2D` | Ein Diagramm aus Text zeichnen: ein Mermaid-Ablaufdiagramm, ein PlantUML-Komponentendiagramm, D2, eine Von-nach-Liste oder draw.io-XML, als bearbeitbare Blöcke und Verbinder |
| `DIMALIGNED` | `DAL`, `DIMALI` | Wahrer Abstand zwischen zwei Punkten |
| `DIMANGULAR` | `DAN`, `DIMANG` | Winkel zwischen zwei Linien, eines Bogens oder über drei Punkte |
| `DIMARC` | `DAR` | Bogenlängenbemaßung: der Abstand entlang eines Bogens, mit dem Bogensymbol (DAR) |
| `DIMASZ` | | Bemaßungseinstellung: Pfeilgröße |
| `DIMBASELINE` | `DBA`, `DIMBASE` | Bemaßungen, gestapelt von einer Basislinie |
| `DIMBREAK` | `DBREAK` | Maßlinien und Maßhilfslinien dort brechen, wo sie andere Objekte kreuzen (Auto), zwischen zwei Punkten (Manuell), oder die Unterbrechungen entfernen |
| `DIMCONSTRAINT` | `DCON` | Bemaßungsabhängigkeiten: linear, ausgerichtet, Winkel, Radius, Durchmesser, umwandeln |
| `DIMCONTINUE` | `DCO`, `DIMCONT` | Eine Kette von Bemaßungen, jede vom Ende der letzten |
| `DIMDEC` | | Bemaßungseinstellung: Dezimalstellen |
| `DIMDIAMETER` | `DDI`, `DIMDIA` | Durchmesser eines Bogens oder Kreises |
| `DIMDISASSOCIATE` | `DDA`, `DIMDISASSOC` | Bemaßungen von den Objekten lösen, an die sie gebunden sind (DDA) |
| `DIMEDIT` | `DED`, `DIMED` | Bemaßungstext ändern (Start, Neu, Drehen) oder die Maßhilfslinien schräg stellen (Schräg) |
| `DIMEXE` | | Bemaßungseinstellung: Verlängerung über die Maßlinie hinaus |
| `DIMEXO` | | Bemaßungseinstellung: Versatz vom Ursprung |
| `DIMFXL` | | Bemaßungseinstellung: Länge fester Maßhilfslinien |
| `DIMFXLON` | | Bemaßungseinstellung: Maßhilfslinien mit fester Länge (0 aus, 1 ein) |
| `DIMGAP` | | Bemaßungseinstellung: Abstand um den Text |
| `DIMINSPECT` | | Prüfbemaßung: ein Rahmen um den Wert mit einer Bezeichnung und wie oft das Teil geprüft wird |
| `DIMJOGGED` | `DJO`, `JOG` | Abgeknickte Radiusbemaßung: ein Radius, der von einem näheren Punkt gezeichnet wird, wenn der Mittelpunkt weit entfernt liegt (DJO) |
| `DIMJOGLINE` | `DJL` | Ein Knicksymbol zur Maßlinie einer linearen oder ausgerichteten Bemaßung hinzufügen, um zu zeigen, dass die Strecke nicht maßstabsgetreu ist (DJL) |
| `DIMLINEAR` | `DLI`, `DIMLIN` | Waagerechter oder senkrechter Abstand (R für jeden Winkel) |
| `DIMLUNIT` | | Bemaßungseinstellung: Längenformat (1 wissenschaftlich, 2 dezimal, 3 Ingenieur, 4 Architektur, 5 Bruch) |
| `DIMORDINATE` | `DOR`, `DIMORD` | Koordinatenbemaßung: der X- oder Y-Abstand eines Punkts vom BKS-Ursprung, auf einer Führungslinie (DOR) |
| `DIMOVERRIDE` | `DOV`, `DIMOVER` | Bemaßungsvariablen an gewählten Bemaßungen überschreiben, ohne ihren Stil zu ändern; Löschen setzt den Stil zurück (DOV) |
| `DIMRADIUS` | `DRA`, `DIMRAD` | Radius eines Bogens oder Kreises |
| `DIMREASSOCIATE` | `DRE`, `DIMREASSOC` | Die Punkte einer Bemaßung an Objekte binden, damit sie folgt und neu misst, wenn diese sich bewegen (DRE) |
| `DIMSCALE` | | Bemaßungseinstellung: Gesamtmaßstab (Größen × diesen Wert) |
| `DIMSPACE` | | Gleichmäßiger Abstand zwischen parallelen Bemaßungen, von einer Basisbemaßung gemessen (0 richtet sie aus, Auto ist die doppelte Texthöhe) |
| `DIMSTYLE` | `DST`, `DDIM`, `D` | Benannte Bemaßungsstile erstellen, ändern, aktuell setzen, löschen, anwenden und vergleichen (der Dialog; -DIMSTYLE in der Befehlszeile) |
| `DIMTEDIT` | `DIMTED` | Bemaßungstext nach links, rechts oder in die Mitte der Maßlinie verschieben oder drehen |
| `DIMTEXTUNIT` | `DTU` | Bemaßungstext in mm, cm, m oder km oder in den eigenen Einheiten der Zeichnung: die gewählten Bemaßungen, sonst neue (DTU) |
| `DIMTXT` | | Bemaßungseinstellung: Texthöhe |
| `DIST` | `DI` | Abstand und Winkel zwischen zwei Punkten |
| `DISTRIBUTE` | | Die gewählten Objekte gleichmäßig verteilen, seitlich oder auf und ab: gleiche Schritte zwischen Mittelpunkten oder gleiche Abstände; die äußeren zwei bleiben |
| `DIVIDE` | `DIV` | DIVIDE (DIV): Markierungen, die eine Linie, einen Bogen, einen Kreis, eine Polylinie, einen Spline oder eine Ellipse in gleiche Teile schneiden. Punkte, oder mit Block ein Block an jeder Markierung. |
| `DOCUMENTS` | `DOCS` | Das Dokumente-Panel öffnen: Zeichnungen aus- und einchecken, Revisionen, Freigabestatus und Genehmigung für einen Projektordner |
| `DOOR` | `DR` | Eine Tür in eine Wand setzen. Die Seite, die Sie anklicken, ist die Seite, zu der sie schwingt. |
| `DRAWORDER` | | Die Zeichenreihenfolge ändern: Objekte nach vorn bringen, nach hinten schicken, oder über oder unter andere Objekte setzen. |
| `DUPLICATE` | `DUP` | Eine Kopie, die mit dem Zeiger wandert: klicken, um sie abzusetzen (Ctrl+D) |
| `DWGPROPS` | `DRAWINGPROPS` | Die Eigenschaften der Zeichnung: Titel, Autor und das Übrige, sowie Ihre eigenen Name-Wert-Paare |
| `DXFOUT` | | Die Zeichnung als DXF R12 herunterladen (Speichern behält ihr eigenes Format) |
| `EATTEDIT` | `DDATTE` | Attribute einer Blockreferenz bearbeiten: Werte, Text und Eigenschaften, ein Attribut nach dem anderen |
| `EDITFADE` | | Den Rest der Zeichnung anzeigen, verblassen oder ausblenden, während Sie in einem Blatt-Ansichtsfenster arbeiten oder einen Block an Ort und Stelle bearbeiten. |
| `ELLIPSE` | `EL` | Endpunkte der Achse und die andere Halbachse |
| `ERASE` | `E`, `DELETE` | Objekte entfernen |
| `ETRANSMIT` | `ARCHIVE`, `ETR` | ETRANSMIT: die Zeichnung mit allem, was sie verwendet, in eine Zip-Datei packen. |
| `EXPLODE` | `X` | Polylinien, Blöcke und Bemaßungen in ihre Teile zerlegen |
| `EXPORT` | `EXP` | Eine Kopie der Zeichnung in einem Dateityp speichern, den ein Add-on schreibt |
| `EXPORT3D` | `3DEXPORT` | Das 3D-Modell exportieren: GLB, OBJ oder STL |
| `EXPORTPOINTS` | `EXPPTS` | Punkte und die Einfügepunkte von Blöcken mit einem Attribut als Beschreibung in eine CSV- oder TXT-Datei schreiben (PNEZD, PENZD oder XYZ) für BIM- und Vermessungsprogramme |
| `EXTEND` | `EX` | Objekte verlängern, bis sie andere treffen: nahe einem Ende klicken, durch mehrere ziehen, oder Shift+Klick zum Stutzen |
| `EXTRIM` | | EXTRIM: eine Schneidekante wählen, dann eine Seite. Alles, was die Kante kreuzt, wird auf dieser Seite gestutzt. Die Stücke, die wegfallen würden, zeigen sich, wenn Sie den Zeiger bewegen. |
| `EXTRUDE` | `EXT` | Geschlossene 2D-Objekte zu Volumenkörpern extrudieren (3D) |
| `FIELD` | | Ein Feld in einen Text, eine Tabellenzelle oder ein Attribut setzen: ein Datum, der Dateiname, die Blattnummer, eine Zeicheneigenschaft, die Fläche oder Länge eines Objekts oder eine Formel |
| `FILL` | | FILL schaltet Füllungen für die ganze Zeichnung ein oder aus. Aus, massive und Verlaufsschraffuren, breite Polylinien, Volumenkörper und Spuren erscheinen als Umrisse. |
| `FILLET` | `F` | Die Ecke zwischen zwei Objekten abrunden oder eckig machen (R Radius, P jede Ecke einer Polylinie, M mehrere) |
| `FILLMODE` | | FILLMODE ist die Füllungseinstellung als Zahl: 1 Füllungen ein, 0 Füllungen aus. Dasselbe wie FILL. |
| `FIND` | | Wörter in Text, Attributwerten und Bemaßungstext suchen und ersetzen |
| `FLATTEN` | | Die Höhe (Z) und Dicke der gewählten Objekte auf 0 setzen, auch in den Blöcken, die sie verwenden. |
| `FLOOR` | | Das Geschoss wählen, auf dem Sie zeichnen, eines hinzufügen oder die Auswahl auf eines verschieben oder kopieren. |
| `FLOORLAYERS` | | Geschosse in Layer namens Floor-Layer umwandeln, für eine Datei, die an jemanden ohne Geschosse geht. |
| `FLOORS` | `FLR` | Das Geschosse-Panel öffnen: Geschosse in einem Modellbereich stapeln. |
| `GCCOINCIDENT` | | Abhängigkeit: zwei Punkte treffen sich, oder ein Punkt bleibt auf einem Objekt |
| `GCCOLLINEAR` | | Abhängigkeit: zwei Linien bleiben auf einer Linie |
| `GCCONCENTRIC` | | Abhängigkeit: zwei Kreise oder Bögen teilen einen Mittelpunkt |
| `GCEQUAL` | | Abhängigkeit: zwei Linien bleiben gleich lang, oder zwei Kreise/Bögen gleich groß im Radius |
| `GCFIX` | | Abhängigkeit: ein Punkt oder ein ganzes Objekt bleibt, wo es ist |
| `GCHORIZONTAL` | | Abhängigkeit: eine Linie (oder zwei Punkte) bleibt waagerecht |
| `GCPARALLEL` | | Abhängigkeit: zwei Linien bleiben parallel |
| `GCPERPENDICULAR` | | Abhängigkeit: zwei Linien bleiben im rechten Winkel |
| `GCSYMMETRIC` | | Abhängigkeit: zwei Punkte, Linien oder Kreise spiegeln sich an einer Linie |
| `GCTANGENT` | | Abhängigkeit: eine Linie und ein Kreis oder Bogen (oder zwei davon) bleiben tangential |
| `GCVERTICAL` | | Abhängigkeit: eine Linie (oder zwei Punkte) bleibt senkrecht |
| `GDSIN` | `GDS` | Ein IC-Layout ansehen (eine GDSII-Stream-Datei): jeder Layer und Datentyp als Zeichnungslayer, flach, in Benutzereinheiten; nur zum Ansehen und Messen (Laborversuch) |
| `GEOMCONSTRAINT` | `GCON` | Geometrische Abhängigkeiten: waagerecht, senkrecht, parallel, tangential, koinzident… |
| `GISIMPORT` | `GIS`, `SHPIN` | GISIMPORT: eine Shapefile- oder GeoJSON-Datei in die Zeichnung holen. |
| `GLBOUT` | | Das 3D-Modell als GLB (glTF) exportieren |
| `GRADIENT` | `GD` | Füllt eine Fläche mit einem Verlauf aus einer oder zwei Farben |
| `GRID` | | Das Raster setzen: der Abstand zwischen den Linien, jede N-te Linie als Hauptlinie, EIN oder AUS, oder Auto, um wieder dem Zoom zu folgen |
| `GRIDMOVE` | `GM` | Eine Rasterlinie verschieben und mitnehmen, was daran hängt: Wände dehnen sich, Stützen, Blasen und Kennzeichen wandern, Bemaßungen folgen. |
| `GROUP` | `G` | GROUP (G): den gewählten Objekten einen gemeinsamen Namen geben. Ein Klick auf eines davon wählt dann alle. Eingabe bei Name macht eine unbenannte Gruppe. |
| `GROUPEDIT` | | GROUPEDIT: eine Gruppe ändern. Eines ihrer Objekte oder ihren Namen wählen, dann Objekte Hinzufügen oder Entfernen, Umbenennen, ihre Beschreibung ändern oder festlegen, ob ein Klick sie ganz wählt. |
| `HATCH` | `H`, `BH`, `BHATCH`, `-HATCH` | Eine Fläche mit einer Vollfläche oder einem Muster füllen: innen klicken oder geschlossene Objekte wählen (H) |
| `HATCHEDIT` | `HE` | Eine Schraffur ändern: Muster, Maßstab, Winkel, Ursprung und ihre Verbindung zu einer Begrenzung. |
| `HATCHGENERATEBOUNDARY` | `HGB` | Erstellt die Begrenzungspolylinien aus einer Schraffur neu, verbunden oder nicht |
| `HATCHLIB` | `HPAL`, `HATCHPALETTE` | HATCHLIB öffnet die Schraffurbibliothek: eine Vorschau jedes Musters (eingebaut, Mauerwerk und Holz in echter Größe, .pat-Dateien, eigene und die, die diese Zeichnung enthält). Eines für neue Schraffuren oder die gewählten wählen, .pat-Dateien laden oder exportieren oder eine Kopie im Mustereditor mit Live-Vorschau bearbeiten. |
| `HATCHTOBACK` | | Jede Schraffur hinter alles andere schicken. |
| `HELP` | `?` | Diese Liste |
| `HIDEOBJECTS` | | Die gewählten Objekte ausblenden, bis UNISOLATEOBJECTS. Wird nicht mit der Zeichnung gespeichert. |
| `HISTORY` | `HIST` | HISTORY (HIST): die Versionen dieser Zeichnung – auf diesem Computer gespeicherte Kopien, wenn Studio sie speichert, und die Versionen der Cloud – zum Öffnen, Wiederherstellen und Vergleichen, mit dem Geänderten farbig markiert. |
| `HTMLOUT` | `WEBPAGE` | Die geplottete Zeichnung als eine Webseite speichern, die offline öffnet |
| `ID` | | Koordinaten eines Punkts |
| `IMAGE` | `IM` | CadCraft die Bilddateien geben, die eine Zeichnung verwendet (eine DWG speichert nur, wo sie waren) |
| `IMAGEADJUST` | `IAD` | IMAGEADJUST (IAD): Helligkeit, Kontrast, Verblassen, Sättigung und Farbton der gewählten Bilder; Zurücksetzen setzt einen Wert oder alle auf das Bild zurück, wie es kam. |
| `IMAGEATTACH` | `IAT`, `IMAGEATT` | Ein Bild (PNG, JPEG, BMP, GIF oder TIFF) aus einer Datei platzieren. |
| `IMAGECLIP` | `ICL` | Ein Bild auf ein Rechteck oder ein Polygon zuschneiden oder den Zuschnitt entfernen. |
| `IMPORT` | `IMP` | Eine Datei einer Art, die ein Add-on liest, in diese Zeichnung importieren |
| `INSERT` | `I`, `DDINSERT` | Einen Block platzieren (S Maßstab, R drehen); F aus einer DWG/DXF-Datei, L aus der Bibliothek |
| `INTERSECT` | `IN` | Nur behalten, was Volumenkörper gemeinsam haben (3D), oder die Fläche, die 2D-Regionen gemeinsam haben |
| `ISODRAFT` | | ISODRAFT: isometrisches Zeichnen ein oder aus, oder direkt auf die Ebene Links, Oben oder Rechts. Solange es an ist, folgen Ortho und polare Spur den zwei Achsen der Ebene, das Raster wird isometrisch gezeichnet, und ELLIPSE hat Isokreis. |
| `ISOLATEOBJECTS` | `ISOLATE` | Nur die gewählten Objekte zeigen; alles andere in diesem Bereich bleibt ausgeblendet, bis UNISOLATEOBJECTS. Wird nicht mit der Zeichnung gespeichert. |
| `ISOPLANE` | | ISOPLANE: die isometrische Ebene wählen, auf der gezeichnet wird: Links, Oben oder Rechts. Enter geht zur nächsten, wie F5 es tut, solange isometrisches Zeichnen an ist. |
| `JOIN` | `J` | Linien, Bögen und Polylinien, die Ende an Ende aneinanderstoßen, zu einer Polylinie verbinden; Linien auf einer Geraden zu einer Linie (J) |
| `KINDLAYER` | `LAYERBYKIND` | Den Layer wählen, auf den neue Bemaßungen, Schraffuren, Tabellen und andere Objektarten kommen (KINDLAYER) |
| `LASER` | `LASERCUT` | Das Laser-Panel öffnen: Layer an einen Laserschneider oder Graviergerät senden (GRBL G-Code) |
| `LASSOMODE` | | Drücken und Ziehen zeichnet ein Lasso (1) oder ein Rechteck (0) |
| `LAYDEL` | | Einen Layer und jedes Objekt darauf löschen (im Modell, auf Blättern und in Blöcken) |
| `LAYER` | `LA`, `DDLMODES`, `LAYERPALETTE`, `CLASSICLAYER` | Den Layer-Manager öffnen: jeder Layer in einer Tabelle |
| `LAYERPANEL` | | Das Layer-Panel anzeigen |
| `LAYERSTATE` | `LAS` | Layerzustände: speichern, wie jeder Layer eingestellt ist, unter einem Namen, und später wiederherstellen. LAYERSTATE öffnet den Dialog; -LAYERSTATE fragt in der Befehlszeile. |
| `LAYFRZ` | | Den Layer jedes Objekts frieren, das Sie wählen |
| `LAYGROUP` | `LG` | Layer im Layer-Panel zu Ordnern gruppieren. |
| `LAYISO` | | Die Layer der gewählten Objekte isolieren (alle anderen Layer aus) |
| `LAYLOCKFADE` | | Einstellen, wie stark Objekte auf gesperrten Layern verblassen, und ob ein Klick sie wählen kann. |
| `LAYMCUR` | | Den Layer des Objekts, das Sie wählen, zum aktuellen Layer machen |
| `LAYMRG` | | Layer zusammenführen: ihre Objekte wandern auf einen Zielayer, und die zusammengeführten Layer verschwinden |
| `LAYOFF` | | Den Layer jedes Objekts, das Sie wählen, ausschalten |
| `LAYON` | | Jeden Layer einschalten |
| `LAYOUT` | `LO`, `NEWLAYOUT` | Ein neues Blatt mit Schriftfeld und Ansichtsfenster |
| `LAYTHW` | | Jeden Layer auftauen |
| `LAYUNISO` | | Die Layer wieder einschalten, die LAYISO ausgeschaltet hat |
| `LAYWALK` | | Die Layer der Zeichnung nacheinander durchgehen, in einem kleinen Fenster; die Zeichnung wird nicht verändert, außer Sie fragen danach |
| `LEGACYTEXT` | `TEXTTOUNICODE`, `VNTEXT` | Wandelt Text, der mit alten vietnamesischen Schriften getippt wurde (TCVN3 / ABC-Schriften wie .VnTime und VNI-Schriften wie VNI-Times), in Unicode um. Solcher Text wird bereits so angezeigt, wie er zu lesen ist; dies schreibt ihn endgültig um, mit einer Zählung und einem Rückgängig-Schritt. |
| `LENGTHEN` | `LEN` | Linien, Bögen und Polylinien verlängern oder kürzen: um einen Betrag, einen Prozentsatz, auf eine Gesamtlänge oder durch Ziehen (LEN) |
| `LIBRARY` | `LIB` | Das Bibliothekspanel: Elemente platzieren, auf Aktualisierungen prüfen, Quellenangaben |
| `LIMITS` | | Die Zeichnungsgrenzen setzen: EIN, AUS, oder die untere linke und obere rechte Ecke. Bei eingeschalteten Grenzen werden Punkte außerhalb abgelehnt |
| `LINE` | `L` | Gerade Abschnitte, jeder ein eigenes Objekt |
| `LINETYPE` | `LT`, `CELTYPE` | Der Linientyp, den neue Objekte bekommen (nach Layer, nach Block oder ein benannter) |
| `LINKVIEWS` | `SYNCVIEWS` | Jedes Fenster gemeinsam verschieben und zoomen (geteilter Bildschirm), um zwei Zeichnungen oder Revisionen zu vergleichen |
| `LISPEDIT` | `VLIDE` | LISPEDIT (oder VLIDE) öffnet den LISP-Editor: ein Fenster, um eine Routine zu schreiben, zu laden und auszuprobieren. In die Zeichnung laden liest jede Form, wie APPLOAD die Datei lädt, und macht ihre Befehle. Auswahl ausführen wertet die gewählten Formen aus, oder die Form, in der der Cursor steht. Die Konsole zeigt, was die Routine ausgegeben hat, und jeden Fehler mit seiner Zeile. Die passende Klammer wird beim Tippen markiert, und Enter rückt die neue Zeile ein. Neu, Öffnen und Speichern arbeiten mit einer .lsp-Datei. Die Listen neben dem Text zeigen die Funktionen, die die Routine definiert, die, die sie aufruft und die dieses LISP noch nicht hat, und alle, die sie hat. Das Fenster blockiert die Zeichnung nicht, daher kann eine Routine nach Punkten fragen; Stopp oder Esc beendet eine laufende Routine. |
| `LIST` | `LI`, `LS` | Objekte im Verlauf beschreiben |
| `LTSCALE` | `LTS` | Der Linientypfaktor der Zeichnung (jede Strich- und Lücke wird damit multipliziert) |
| `LWDISPLAY` | `LWT` | Linienstärken auf dem Bildschirm ein- oder ausblenden (die Schaltfläche LST in der Statusleiste) |
| `LWEIGHT` | `LW`, `LINEWEIGHT` | Die Linienstärke, die neue Objekte bekommen (nach Layer, nach Block, Standard oder mm) |
| `MAKEVIEWPORT` | `MKVP` | Ein Ansichtsfenster aus einem Rechteck im Modellbereich machen: das Rechteck zeichnen oder wählen, das Blatt (oder Neu) und den Maßstab wählen; das Ansichtsfenster zeigt genau dieses Fenster in diesem Maßstab. Sie können auch ein Rechteck rechtsklicken und Ansichtsfenster erstellen wählen. |
| `MAPLAYERS` | `ML`, `GEOMAP` | Karten-Layer unter dem Modellbereich: das Koordinatensystem der Zeichnung, Kacheln, WMS, WMTS, ArcGIS, Bilder |
| `MARKMENU` | | Das Markierungsmenü öffnen, ein Kranz von Befehlen am Zeiger (auch Alt+M); in den Einstellungen eingeschaltet |
| `MASSPROP` | | MASSPROP: Querschnittseigenschaften von Regionen und geschlossenen Objekten: Fläche, Umfang, Schwerpunkt, Momente und Produkt der Trägheit, Trägheitsradien und die Hauptachsen. Genau für Linien und Bögen. Kann den Bericht in eine Textdatei schreiben. |
| `MATCHPROP` | `MA`, `PAINTER` | Eigenschaften übertragen: Layer, Farbe und mehr von einem Objekt auf andere kopieren (MA) |
| `MEASURE` | `ME` | MEASURE (ME): eine Markierung alle angegebene Länge entlang einer Linie, eines Bogens, Kreises, einer Polylinie, eines Splines oder einer Ellipse, vom Ende, das Ihrem Klick am nächsten ist. Punkte, oder mit Block ein Block an jeder Markierung. |
| `MEASUREGEOM` | `MEA` | Eine Strecke, einen Radius, einen Winkel oder eine Fläche messen (MEA) |
| `MINSERT` | | MINSERT: einen Block in einem Zug in Zeilen und Spalten platzieren. Jeder ist eine eigene Referenz, sodass Sie jede verschieben oder löschen können. |
| `MIRROR` | `MI` | Objekte an einer Linie spiegeln |
| `MLEADER` | `MLD`, `MLEAD` | Mehrfach-Führungslinie: ein Pfeil, eine Führungslinie und eine Notiz als ein Objekt (MLD) |
| `MLEADERALIGN` | `MLA` | Mehrfach-Führungslinien an einer von ihnen entlang einer Richtung ausrichten, mit gleichem Abstand oder zwischen zwei Punkten verteilt (MLA) |
| `MLEADERCOLLECT` | `MLC` | Mehrere Mehrfach-Führungslinien zu einer sammeln: ihre Blöcke in einer Reihe oder Spalte, oder ihre Notizen untereinander (MLC) |
| `MLEADEREDIT` | `MLE` | Führungslinien zu einer Mehrfach-Führungslinie hinzufügen oder entfernen; ihren Inhalt zwischen Text und Block umschalten (MLE) |
| `MLINE` | | Parallele Linien zusammen zeichnen, an den Ecken verbunden. |
| `MODELBG` | `MBG` | MODELBG setzt die Farbe des Zeichenbereichs im Modellbereich: dem Design folgen, Weiß, Grau, Schwarz oder eine eigene Farbe. Das Fadenkreuz, die Auswahlfarben und die Fangmarken ändern sich, damit sie darauf sichtbar bleiben. Blätter behalten das Design. Die Wahl wird in diesem Browser gespeichert, nicht in der Zeichnung. |
| `MOVE` | `M` | Objekte um einen Basispunkt und einen zweiten Punkt verschieben |
| `MSPACE` | `MS` | Am Modell durch ein Ansichtsfenster des offenen Blatts arbeiten (oder im Ansichtsfenster doppelklicken). |
| `MTEXT` | `MT`, `T` | Absatztext: Breite ziehen, dann an Ort und Stelle tippen; Enter beginnt einen neuen Absatz (T) |
| `MVIEW` | `MV` | Ein Ansichtsfenster auf das Modell, auf einem Layout |
| `NAMEDVIEW` | `NV`, `VIEWS` | Benannte Ansichten: die Ansicht auf dem Bildschirm (oder ein Fenster) unter einem Namen speichern und zurückkehren (NV) |
| `NCOPY` | | Objekte aus einer Blockreferenz oder verknüpften Zeichnung in die Zeichnung kopieren, ohne sie zu zerlegen. |
| `NEARBY` | | Sagt, was nahe am Cursor liegt, das nächste zuerst, mit Abstand und Seite. |
| `NEW` | | Eine neue Zeichnung beginnen |
| `OBJECTSCALE` | `OBJSCALE` | Beschriftungsmaßstäbe beschriftungsfähigen Texts und Bemaßungen: einen Maßstab hinzufügen, einen löschen, den aktuellen Maßstab hinzufügen oder sie auflisten (jedes Ansichtsfenster zeigt sie in der Größe für seinen eigenen Maßstab) |
| `OBJOUT` | | Das 3D-Modell als OBJ exportieren |
| `OFFICESTANDARD` | `OFFSTD` | Der Bürostandard: Texthöhen auf Papier, Layer, Schriftfeldfelder und Vorlagen in einem Datensatz. Zeigt den gültigen und woher er kommt; eine .json-Datei in diese Zeichnung importieren, fehlende Bürolayer hinzufügen, die Schriftfeldfelder auflisten. |
| `OFFSET` | `O` | Parallele Kopien in einem Abstand |
| `OFFSETGAPTYPE` | | OFFSETGAPTYPE: wie OFFSET die Lücken an den äußeren Ecken einer Polylinie schließt. 0 verlängert die Segmente, 1 fügt einen Bogen hinzu, 2 einen geraden Schnitt. Für diese Sitzung behalten. |
| `OLELIST` | `OLES` | Die OLE-Objekte auflisten, die eine Zeichnung trägt, und eine Kopie des Bildes eines davon dorthin legen, wo Sie wollen |
| `OPEN` | | Eine DWG oder DXF von diesem Computer öffnen |
| `OPENIN3D` | | Diese Zeichnung in der 3D-Modellierungs-App in einem neuen Tab öffnen (nichts wird hochgeladen) |
| `OPENING` | | Eine Tür oder ein Fenster einer Wand wählen: die Wand und diese Öffnung werden gewählt, und Eigenschaften zeigt die Öffnung auf einer eigenen Seite. Ein Klick auf eine Öffnung tut dasselbe. |
| `OPENINGMODE` | | Wählen, was die Türen und Fenster einer Wand beim Strecken tun: ihrem Anfang folgen oder bleiben, wo sie sind, außer sie werden mit der Wand gewählt. |
| `OPTIONKEYS` | `OPTKEYS` | Befehlsoptionen eigene Buchstaben geben (ARRAY.PO, P), in einer Textdatei |
| `ORIGINMARK` | `OMK` | ORIGINMARK zeigt oder verbirgt eine kleine Markierung am Ursprung der Zeichnung, dem Punkt 0,0 des Weltkoordinatensystems. Standardmäßig aus. Die Wahl wird in diesem Browser gespeichert. |
| `OSNAP` | `DDOSNAP`, `OSNAPSETTINGS`, `SHORTCUTMENU` | Das Objektfang-Menü öffnen: wählen, welche Fänge an sind. Auch ein Rechtsklick auf Fang in der Statusleiste. |
| `OVERKILL` | | Doppelte Objekte löschen und überlappende oder Ende-an-Ende-Linien und Bögen innerhalb einer Toleranz zusammenführen. |
| `PAGESETUP` | `PSETUP` | Seiteneinrichtungen: benannte Plot-Einstellungen (Papier, was geplottet wird, Maßstab, Versatz, Plotstiltabelle, Stift), in der Zeichnung gehalten. Erstellen, ändern, löschen, eine für ein Blatt aktuell setzen, aus einer anderen Zeichnung kopieren, und Papiergrößen mit Rändern hinzufügen |
| `PARAMETERS` | `PAR`, `PARAMETERSMANAGER`, `PARAM` | Das Parameter-Panel: Benutzerparameter und Bemaßungsabhängigkeiten in einer Tabelle |
| `PARTSLIST` | `PLIST` | Eine Teileliste aller Normteile und Stahlprofile, die aus der Bibliothek platziert wurden |
| `PASTEAREA` | `PAREA` | Einen in MarkupCraft kopierten Bereich (Bereich kopieren) in seiner wahren Größe als Bild einfügen. |
| `PASTEBLOCK` | | PASTEBLOCK: fügt ein, was Sie kopiert haben, als einen Block. Der Block bekommt einen eigenen Namen; RENAME gibt ihm Ihren. |
| `PASTECLIP` | | Die Zwischenablage einfügen: sie folgt dem Cursor, klicken Sie, wo sie hinkommt (Ctrl+V) |
| `PASTEORIG` | | Die Zwischenablage an den Koordinaten einfügen, von denen sie kopiert wurde (Ctrl+Shift+V) |
| `PBEXPORT` | `PBX` | PBEXPORT: einen Block und seine Parameter als Bibliothekselement-Datei speichern. |
| `PBLOCK` | `PARAMBLOCK`, `PBK` | PBLOCK: festlegen, was die Parameter eines Blocks tun. Aktionen hinzufügen (strecken, verschieben, drehen, skalieren, spiegeln, Anordnung, polare Anordnung), Griffe, Größentabellen und die Werte, die ein Parameter annimmt. Erst die Parameter mit BPARAMS erstellen. |
| `PDF` | | CadCraft die PDF-Dateien geben, die die Unterlagen der Zeichnung verwenden |
| `PDFADJUST` | | Eine PDF-Unterlage verblassen, im Kontrast ändern, einfarbig machen oder ausschalten |
| `PDFATTACH` | `PDFATT` | Eine PDF-Seite als Unterlage anhängen (PDFATTACH) |
| `PDFCLIP` | | Eine PDF-Unterlage auf ein Rechteck oder Polygon zuschneiden |
| `PDFIMPORT` | `PDFIM` | Die Linien, Füllungen und Texte einer PDF-Seite in Zeichnungsobjekte umwandeln (PDFIMPORT) |
| `PDFLAYERS` | | Die Layer einer PDF-Unterlage ein- oder ausschalten |
| `PEDIT` | `PE` | Eine Polylinie bearbeiten: schließen, öffnen, verbinden, Breite, Kurve einpassen, Spline-Kurve, Kurve auflösen, Linientyp-Erzeugung, umkehren; Linien, Bögen und Splines können in Polylinien umgewandelt werden |
| `PENPRESSURE` | | Ob der Druck eines Stiftstrichs die Linienstärke setzt, die SKETCHFIX und SKETCHLIVE erzeugen (standardmäßig an). In diesem Browser gehalten. |
| `PHOTOSKETCH` | `PSK` | Macht aus einem Foto einer Handskizze auf Papier Linien und Bögen in einem Maßstab, begradigt die Perspektive und gibt jeder Stiftfarbe einen eigenen Layer. |
| `PICKSTYLE` | | PICKSTYLE: ob das Wählen eines Objekts einer Gruppe die ganze Gruppe wählt (1, die Startvorgabe) oder nur dieses Objekt (0). Für diese Sitzung behalten. |
| `PLAN` | | Die Ansicht so drehen, dass die X-Achse des BKS (aktuelles BKS, ein gespeichertes BKS oder das Welt-BKS) auf dem Bildschirm waagerecht liegt. Nichts in der Zeichnung verschiebt sich. |
| `PLINE` | `PL` | Eine Polylinie aus Linien- und Bogensegmenten |
| `PLINECONVERTMODE` | | Wie ein Spline in SPLINEDIT und PEDIT zu einer Polylinie wird: 0 kurze Liniensegmente (Sie geben die Segmente je Spanne an), 1 Bögen (Sie geben eine Toleranz an; viel weniger Segmente) |
| `PLINECONVERTTOL` | | Der größte Abstand zwischen einem Spline und den Bögen, die ihn ersetzen, wenn PLINECONVERTMODE 1 ist |
| `PLOT` | `PRINT`, `PUBLISH`, `EXPORTPDF` | In PDF plotten: ein Layout, oder das Modell in einem Maßstab |
| `PLOTSTYLES` | `STYLESMANAGER`, `PSTABLES` | Plotstiltabellen: festlegen, wie jede Farbe druckt (Farbe, Schwarz, Grau, Tinte, Linienstärke); mit der Zeichnung gehalten (STYLESMANAGER) |
| `POINT` | `PO` | Punktobjekte |
| `POINTCLOUD` | `PC` | Die angehängte Punktwolke: Schnitt, Höhe, Dicke, Farbe, Größe, sichtbar, Zoom, lösen |
| `POINTCLOUDATTACH` | `PCATTACH`, `POINTCLOUDATT` | Eine Punktwolke (LAS, LAZ, XYZ, PTS) unter der Zeichnung anhängen |
| `POLARANG` | | Der Schritt der polaren Spur in Grad (90, 45, 30, 22.5, 15 …) |
| `POLYGON` | `POL` | Ein regelmäßiges Polygon |
| `PRESSPULL` | | Eine Fläche eines Volumenkörpers drücken oder ziehen (3D) |
| `PREVIEWFILE` | `PVF` | PREVIEWFILE: die in DWG- und DXF-Dateien gespeicherten Vorschaubilder ansehen und dann eines öffnen. |
| `PROPERTIES` | `PR`, `PROPS`, `CH`, `MO`, `DDMODIFY` | Das Eigenschaften-Panel öffnen (auch Ctrl+1, oder ein Objekt doppelklicken) |
| `PROPERTIESCLOSE` | `PRCLOSE` | Das Eigenschaften-Panel an den Rand des Fensters einklappen |
| `PSPACE` | `PS` | Das Ansichtsfenster verlassen, in dem Sie arbeiten, und zurück zum Blatt gehen (oder außerhalb doppelklicken). |
| `PUBLISH` | `-PUBLISH` | Mehrere oder alle Blätter in eine PDF plotten (eine Seite und ein Lesezeichen je Blatt) |
| `PURGE` | `PU` | Blockdefinitionen entfernen, die nichts verwendet |
| `QDIM` | | Schnellbemaßung: mehrere Objekte auf einmal bemaßen (fortlaufend, Basislinie, versetzt, Koordinate, Radius oder Durchmesser) |
| `QPMODE` | `QP` | Schnelle Eigenschaften am Cursor ein oder aus |
| `QRCODE` | | Einen QR-Code für einen Text oder einen Link als gewöhnliche Geometrie platzieren, die sich plottet, exportiert und graviert. Einen Code wählen und QRCODE erneut ausführen, um seinen Text zu ändern. |
| `QSELECT` | `QS` | Schnellauswahl: jedes Objekt eines Typs, dessen Layer, Farbe, Größe oder Name passt (QS) |
| `RASTERSNAP` | | Das Einrasten an den Linien gescannter Blätter ein- oder ausschalten. |
| `RAY` | | Strahl: eine Konstruktionslinie von einem Punkt, nach einer Seite endlos. |
| `RECOVER` | | Öffnet eine beschädigte DXF oder DWG: überspringt, was sich nicht lesen lässt, statt die Datei abzulehnen, sagt, was übersprungen wurde, und prüft und repariert die Zeichnung wie AUDIT. |
| `RECTANG` | `REC`, `RECTANGLE` | Eine geschlossene Polylinie aus zwei Ecken |
| `REDLINE` | `RDL` | Rotmarkierung zur Revision: ein MarkupCraft-Rotmarkierungspaket lesen, jede Änderung annehmen oder ablehnen, die angenommenen mit einem Revisionsprotokoll mit Wolke versehen und die Antwortdatei speichern (RDL) |
| `REDO` | | Wiederholt, was rückgängig gemacht wurde |
| `REFCLOSE` | | Das Bearbeiten eines Blocks an Ort und Stelle beenden: ihn speichern oder die Änderungen verwerfen |
| `REFEDIT` | | Einen Block an Ort und Stelle bearbeiten, wo eine Referenz darauf sitzt, mit dem Rest der Zeichnung verblasst, angezeigt oder ausgeblendet, wie Sie wählen; REFCLOSE speichert ihn |
| `REGAPP` | | Einen Anwendungsnamen registrieren, damit erweiterte Daten darunter angehängt werden können. Enter allein listet die registrierten Namen auf. |
| `REGEN` | `RE` | Neu aufbauen, was in diesem Tab aus der Zeichnung gezeichnet ist |
| `REGENALL` | `REA` | Neu aufbauen, was in jedem Tab, Fenster und jeder offenen Zeichnung gezeichnet ist |
| `REGION` | `REG` | REGION (REG): Flächen (Regionen) aus geschlossenen Objekten machen, oder aus Linien, Bögen und Polylinien, die Ende an Ende eine Schleife schließen. UNION, SUBTRACT und INTERSECT verbinden dann Regionen, und MASSPROP gibt ihre Querschnittseigenschaften. |
| `REGISTERSCANS` | `REGSCAN`, `SCANREG` | Mehrere Scans registrieren: sie über gewählte Punktpaare oder Ziele in einen Rahmen setzen, mit ICP verfeinern, eine LAS- oder E57-Datei exportieren |
| `REINIT` | | Ihre Aliasdatei neu laden |
| `RENAME` | `-RENAME`, `REN` | Einen Layer oder Block umbenennen (jedes Objekt oder jede Referenz folgt) |
| `REVCLOUD` | `RC` | Revisionswolke: ein Rechteck, ein Polygon, einen Freihandpfad oder ein Objekt umranden (RC) |
| `REVOLVE` | `REV` | Geschlossene 2D-Objekte um eine Achse in Volumenkörper drehen (3D) |
| `ROTATE` | `RO` | Objekte um einen Basispunkt drehen |
| `SAMPLES` | `SAMPLE` | Eine der Musterzeichnungen von CadCraft öffnen (ein Architektursatz, eine Bestandsaufnahme), um daraus zu lernen |
| `SAVE` | `QSAVE` | Die Zeichnung in ihrem Format (DWG oder DXF) herunterladen |
| `SAVEAS` | | Die Zeichnung als DWG oder DXF herunterladen: wählen Sie, welche |
| `SAYSEL` | | Sagt, was gewählt ist, je ein Satz pro Objekt. |
| `SCALE` | `SC` | Objekte um einen Basispunkt skalieren |
| `SCALELISTEDIT` | `SCALELIST` | Die eigenen Maßstäbe der Zeichnung hinzufügen, bearbeiten und löschen; sie erscheinen in den Maßstablisten des Ansichtsfensters und zum Plotten und werden in der Datei gespeichert (SCALELIST) |
| `SCANALIGN` | `SCL` | Ein gescanntes Blatt an zwei Punkten ausrichten: verschieben, drehen und, wenn Sie wollen, skalieren. |
| `SCANATTACH` | `SCA`, `SCANIMAGE` | Eine gescannte Zeichnung einfügen: eine PNG-, JPEG- oder TIFF-Datei (eine Seite oder alle Seiten einer mehrseitigen Datei) oder eine PDF-Seite, die ein Bild ist. |
| `SCANCLEAN` | `SCC` | Ein gescanntes Blatt schwarzweiß machen und Flecken entfernen. |
| `SCANCROP` | `SCR` | Ein gescanntes Blatt auf ein Fenster zuschneiden. |
| `SCANDESKEW` | `SCD` | Den Winkel finden, in dem die langen Linien eines gescannten Blatts liegen, und das Blatt gerade drehen, sobald Sie den Winkel annehmen. |
| `SCANERASE` | `SCE` | Einen Bereich eines gescannten Blatts löschen: ein Rechteck, ein Polygon oder ein Lasso. |
| `SCANINFO` | `SCI` | Die ursprüngliche Datei eines gescannten Blatts und die seither unternommenen Schritte zeigen. |
| `SCANSCALE` | `SCS` | Ein gescanntes Blatt skalieren: zwei Punkte darauf wählen und den wahren Abstand zwischen ihnen eingeben. |
| `SCANTRACE` | `SCT` | Ein gescanntes Blatt auf einem neuen Layer in Linien und Bögen nachzeichnen, mit einer Toleranz, die Sie setzen. Text und Schraffur bleiben als Raster. |
| `SELALL` | | SELALL fügt jedes Objekt hinzu, das Sie bearbeiten können. |
| `SELARC` | | SELARC fügt jeden Bogen hinzu. |
| `SELBLOCK` | `SELINSERT` | SELBLOCK fügt jede Blockreferenz hinzu. |
| `SELCIRCLE` | | SELCIRCLE fügt jeden Kreis hinzu. |
| `SELCOLOR` | `SELCOLOUR` | SELCOLOR fügt jedes Objekt hinzu, das in einer Farbe gezeichnet ist, die Sie eingeben oder von einem Objekt wählen. |
| `SELCRV` | `SELCURVE` | SELCRV fügt jeden Bogen, Kreis, jede Ellipse, Polylinie und jeden Spline hinzu. |
| `SELDIM` | | SELDIM fügt jede Bemaßung hinzu. |
| `SELDUP` | `SELDUPLICATES` | SELDUP fügt die zusätzlichen Kopien von Objekten hinzu, die zweimal oder öfter gezeichnet wurden (die OVERKILL löschen würde); das erste jeder Art bleibt draußen. |
| `SELECT` | | Objekte jetzt wählen (für P, Vorherige, im nächsten Befehl) |
| `SELECTALL` | `AI_SELALL` | Jedes Objekt wählen, das Sie auf diesem Tab bearbeiten können (Ctrl+A) |
| `SELECTSIMILAR` | `SIM` | Jedes Objekt wählen, das den angeklickten ähnelt: gleicher Typ, Layer und Farbe (SIM) |
| `SELHATCH` | | SELHATCH fügt jede Schraffur hinzu. |
| `SELINVERT` | | SELINVERT wählt, was jetzt nicht gewählt ist. |
| `SELLAST` | | SELLAST fügt das zuletzt gezeichnete Objekt hinzu. |
| `SELLAYER` | | SELLAYER fügt jedes Objekt auf einem Layer hinzu, den Sie eingeben oder von einem Objekt wählen. |
| `SELLINE` | | SELLINE fügt jede Linie hinzu, die Sie bearbeiten können. |
| `SELNONE` | | SELNONE hebt die Auswahl auf. |
| `SELPOINT` | | SELPOINT fügt jeden Punkt hinzu. |
| `SELPOLY` | `SELPOLYLINE` | SELPOLY fügt jede Polylinie hinzu. |
| `SELPREV` | `SELPREVIOUS` | SELPREV fügt die Objekte der vorherigen Auswahl hinzu. |
| `SELTEXT` | | SELTEXT fügt jeden Text und Absatztext hinzu. |
| `SHAPEFILL` | `SFILL` | SHAPEFILL gibt geschlossenen Formen eine eigene Füllung: massiv, ein Schraffurmuster, Mauerwerk oder Holz in echter Größe, oder keine. Die Füllung ist eine Schraffur, die an ihre Form gebunden ist, sodass das Wählen der Form auch die Füllung wählt, und Verschieben, Strecken und Löschen der Form dasselbe mit der Füllung tun. Eine Datei behält sie als Polylinie und verbundene Schraffur. RECTANG und PLINE haben dieselbe Option Füllen. |
| `SHEETSET` | `SSM`, `SHEETSETMANAGER` | Zeigt das Blattsatz-Panel: Blätter aus vielen Zeichnungen, nummeriert, als eine PDF veröffentlicht. |
| `SHORTCUTS` | `KEYS` | Jedem Befehl eine eigene Taste geben (Ctrl oder Alt mit einem Buchstaben, oder eine freie Funktionstaste), gehalten in diesem Browser oder der Desktop-App. |
| `SHXFONTS` | `SHX` | CadCraft SHX-Schriften aus einem Ordner oder aus Dateien geben, damit Textstile, die sie nennen, damit zeichnen (auflisten, entfernen, umkehren) |
| `SKETCHFIX` | `SKF` | Freihandstriche zeichnen; jeder wird eine saubere Linie, Kreis, Bogen, Rechteck oder Polylinie, rechtwinklig gemacht und mit den anderen verbunden. |
| `SKETCHLIVE` | `SKL` | Mit einem Stift skizzieren: Jeder Strich wird eine genaue Linie, Kreis, Bogen oder Rechteck, sobald Sie den Stift heben, an der Zeichnung eingerastet, mit seiner Größe zum Überschreiben. |
| `SPLINE` | `SPL` | Einen Spline durch Punkte zeichnen (oder mit einem Kontrollpolygon), oder eine Polylinie in einen Spline umwandeln |
| `SPLINEDIT` | `SPE` | Einen Spline bearbeiten: Anpasspunkte, Kontrollpunkte und Gewichte, öffnen oder schließen, umkehren oder in eine Polylinie umwandeln |
| `SPLIT` | | Den Zeichenbereich in Teilfenster teilen (wie VPORTS im Modell; auch von einem Blatt aus) |
| `STEELMEMBER` | `SMEMBER` | Ein Stahlstab in 3D aus einem Normprofil: zwei Punkte (ein Träger) oder ein Basispunkt und eine Höhe (Stütze) |
| `STLOUT` | | Das 3D-Modell als STL exportieren (Millimeter) |
| `STRETCH` | `S` | Strecken: ein Kreuzfenster über die Enden ziehen, um zu verschieben; was darin liegt, verschiebt sich, der Rest bleibt (S) |
| `STYLE` | `ST`, `TEXTSTYLE`, `DDSTYLE` | Textstile: die Schrift, Höhe, Breite und Neigung, die neuer Text übernimmt (der Dialog; -STYLE in der Befehlszeile) |
| `SUBTRACT` | `SU` | Volumenkörper von anderen wegnehmen (3D), oder 2D-Regionen von Regionen |
| `SWBOUT` | `SWMACRO` | Ein Makro für SolidWorks (.swb) herunterladen, das das Modell als eine eingeschränkte Skizze neu aufbaut |
| `SWEEP` | | Geschlossene 2D-Objekte entlang eines Pfads (Linie, Polylinie, Bogen, Kreis) in Volumenkörper sweepen (3D) |
| `TABLE` | `TB` | Eine Tabelle erstellen: Zeilen und Spalten oder aus Tabellenzellen in der Zwischenablage oder einer CSV-Datei |
| `TABLEDIT` | `TABLEEDIT`, `TABEDIT` | Eine Tabelle bearbeiten: in eine Zelle tippen, Zeilen und Spalten einfügen und löschen, Größen, verbundene Zellen, Ausrichtung |
| `TABLEEXPORT` | | Speichern, was eine Tabelle zeigt, als CSV-Datei |
| `TABLEPASTE` | `PASTETABLE` | Eine Tabelle aus Tabellenzellen in der Zwischenablage machen |
| `TABLESTYLE` | `TS` | Tabellenstile: Texthöhen, Ausrichtung, Rand und Rahmen für Titel-, Kopf- und Datenzeilen |
| `TAGS` | | Kennungen an Blockreferenzen: eine Kennung definieren (Art, erlaubte Werte, Blöcke, für die sie gilt), sie auf die gewählten Referenzen setzen und sie als Liste auflisten, die Sie als CSV speichern können |
| `TEXT` | `DT`, `DTEXT` | Einzeiliger Text; Enter beginnt die nächste Zeile |
| `TEXTEDIT` | `ED`, `DDEDIT` | Text an Ort und Stelle bearbeiten: einen Text wählen (oder doppelklicken) (ED) |
| `TEXTMASK` | `TMASK` | Eine Hintergrundmaske hinter Texte legen (Hintergrund der Zeichnung oder eine Farbe), oder sie entfernen. |
| `TEXTPATH` | `ARCTEXT`, `TEXTONPATH` | Text entlang einer Linie, eines Bogens, Kreises, einer Polylinie, eines Splines oder einer Ellipse setzen: Seite, Abstand, Ausrichtung (einschließlich Einpassen), Buchstabenabstand, umkehren. Jeder Buchstabe ist gewöhnlicher einzeiliger Text, gruppiert. |
| `TEXTTOFRONT` | | Allen Text, alle Bemaßungen und Führungslinien vor alles andere bringen. |
| `TOOLBAR` | | Wählen, was die Symbolleistenschaltflächen zeigen: Symbole und Text, nur Symbole oder nur Text (Ctrl+F1) |
| `TOOLBARDOCK` | `TBDOCK` | Die Symbolleiste oben, unten, links oder rechts im Fenster andocken |
| `TOOLBARROWS` | | Wählen, wie viele Zeilen die Symbolleiste nutzt: umbrechen, 2 oder 1 (Shift+Ctrl+F1) |
| `TOPAREA` | | Die Leisten über der Zeichnung auf Standard oder kompakt setzen |
| `TOUCHCROSSHAIR` | `TCX` | Versetztes Fadenkreuz für das Zeichnen mit dem Finger: ein Finger bewegt ein Fadenkreuz, das oberhalb und seitlich davon sitzt, sodass der Finger den Wählpunkt nicht verdeckt. Den Finger heben wählt nichts; die Schaltfläche Klick oder ein Tipp mit einem zweiten Finger wählt am Fadenkreuz, und Halten von Klick beim Bewegen zieht. Langes Drücken oder die Schaltfläche Enter ist Enter. Zwei Finger verschieben und zoomen. Optionen: EIN, AUS, Auto (nur an, wo ein Finger der einzige Zeiger ist), Abstand, Seite. |
| `TOUR` | `TUTORIAL` | Die sechsschrittige Tour für die erste Zeichnung noch einmal machen |
| `TRIM` | `TR` | Objekte bis dorthin zurückschneiden, wo andere sie kreuzen: ein Stück klicken, durch mehrere ziehen, oder Shift+Klick zum Verlängern |
| `TRIMEXTENDMODE` | | Wie TRIM und EXTEND beginnen: 1 Schnell (jedes Objekt ist eine Schneidekante oder Begrenzung), 0 Standard (zuerst die Kanten wählen) |
| `TTR` | | Ein Kreis, der zwei Objekte tangiert, mit einem Radius, den Sie geben (dasselbe wie CIRCLE T). |
| `TURNLEFT` | | Die Ansicht 90° nach links drehen (gegen den Uhrzeigersinn): BKS Z -90, und die Ansicht folgt. Nichts in der Zeichnung verschiebt sich. |
| `TURNRIGHT` | | Die Ansicht 90° nach rechts drehen (im Uhrzeigersinn): BKS Z 90, und die Ansicht folgt. Nichts in der Zeichnung verschiebt sich. |
| `TURNWORLD` | | Zurück zur Welt: BKS Welt, und die Ansicht ist wieder waagerecht. |
| `TWEEN` | `TW` | Kurven zwischen zwei Kurven erzeugen: wie viele, angepasst nach Parameter oder nach Bogenlänge, optional mit weniger Kontrollpunkten neu angepasst. Die neuen Kurven sind Splines. |
| `TXT2MTXT` | `T2M` | Einzeilige Texte zu einem Absatztext verbinden, von oben nach unten. |
| `UCS` | | Ihr eigenes Koordinatensystem: ein Ursprung und eine X-Achse (Ursprung, Z-Winkel, 3Punkt, Objekt, Vorherige, Welt, Benannt). Eingegebene Punkte, Ortho, polare Spur, Raster und neuer Text folgen ihm; die Ansicht dreht sich, sodass ihre X-Achse waagerecht liegt. Nichts in der Zeichnung verschiebt sich. |
| `UNDO` | `U` | Den letzten Befehl rückgängig machen |
| `UNGROUP` | | UNGROUP: Gruppen auflösen. Objekte der Gruppen wählen oder einen Namen geben. Die Objekte bleiben in der Zeichnung. |
| `UNION` | `UNI` | Volumenkörper zu einem verbinden (3D), oder 2D-Regionen zu einer Region |
| `UNISOLATEOBJECTS` | `UNISOLATE`, `UNHIDE` | Jedes durch ISOLATEOBJECTS oder HIDEOBJECTS ausgeblendete Objekt wieder zeigen. |
| `UNITS` | `UN`, `DDUNITS` | Wie Längen angezeigt und eingegeben werden: dezimal, Fuß und Zoll, Brüche (UN) |
| `UPDATEFIELD` | `UPDATEFIELDS` | Die Felder erneut berechnen und wählen, wann sie sich von selbst aktualisieren |
| `USDOUT` | | Das 3D-Modell als USD exportieren (.usda-Text, .usdc-Binär oder ein .usdz-Paket) |
| `VIEW` | `-VIEW`, `V` | Standard-3D-Ansichten, perspektivisch oder parallel (3D) |
| `VIEWBASE` | `FLATSHOT` | Eine flache 2D-Ansicht der 3D-Volumenkörper platzieren (vorn, oben, seitlich oder isometrisch, verdeckte Linien gestrichelt) auf einem Blatt oder im Modell |
| `VIEWLABEL` | `VL` | Ein Ansichtstitel auf einem Blatt, der den Namen der Ansicht seines Ansichtsfensters zeigt und sich mit ihm ändert. |
| `VOICE` | | Gesprochene Befehle ein- oder ausschalten. Sie werden auf diesem Computer erkannt. |
| `VPCLIP` | | Ein Blatt-Ansichtsfenster auf ein geschlossenes Objekt oder ein gezeichnetes Polygon zuschneiden; Entf macht es wieder zu einem Rechteck |
| `VPLAYER` | | Layer in einigen Ansichtsfenstern allein einfrieren oder auftauen (Frieren, Auftauen, Zurücksetzen), und wählen, welche Layer neue Ansichtsfenster gefroren beginnen (Vpvisdflt). |
| `VPORTS` | `VIEWPORTS` | Den Zeichenbereich in Teilfenster teilen, jedes mit eigener Ansicht (auf einem Blatt: ein Ansichtsfenster, wie MVIEW) |
| `VPVIEW` | | Festlegen, was ein Ansichtsfenster zeigt: ein Fenster auf dem Modell wählen |
| `VSCURRENT` | `VS`, `SHADEMODE` | Visueller Stil der 3D-Ansicht: schattiert, Kanten, verdeckte Linie, Drahtmodell, Röntgen |
| `WALL` | `WA` | 2D-Wände wie eine Polylinie zeichnen. Sie verbinden sich und tragen Türen und Fenster. |
| `WALLARC` | `WARC` | Einen Wandbogen zeichnen. Grundrisswände sind gerade, daher wird der Bogen als kurze gerade Wände (je 15 Grad) gezeichnet, die sich verbinden. |
| `WALLDELSEG` | | Ein Stück einer Wand zwischen zwei Punkten löschen. Was übrig bleibt, bleibt als eine oder zwei Wände. |
| `WALLDIM` | | Einen neuen Wert für eine Bemaßung eingeben: Die Wand an ihrem fernen Ende bewegt sich rechtwinklig zu sich selbst, die Wand am ersten Ende hält, und die mit ihr verbundenen Wände folgen. Liegt ein Ende an einer Tür oder einem Fenster, gleitet diese Tür oder dieses Fenster stattdessen entlang seiner Wand. |
| `WALLDISJOIN` | | Eine Wand nahe einem Ende wählen, um Verbindungen an diesem Ende zu untersagen: das Ende wird rechtwinklig gezeichnet, und nichts folgt ihm. Wieder wählen, um sie zu erlauben. |
| `WALLGRID` | | Eine Wand an einer Rasterlinie sperren: entlang ihr oder mit einem Ende darauf. Die Linie mit GRIDMOVE verschieben, und die Wand folgt. |
| `WALLHOLD` | | Ausrichten und sperren: Eine Wand behält ihren Platz gegenüber einer anderen Wand (auf ihrer Linie oder im Abstand, den sie hat). Bewegt sich eine, folgt die andere. |
| `WALLHOLDDIM` | | Den Abstand zwischen zwei parallelen Wänden sperren. Bewegt sich eine, folgt die andere, um ihn zu halten. |
| `WALLHOLDS` | | Die Sperren der Wände auflisten. |
| `WALLJOIN` | `WJ` | Zwei Wände verbinden: beide laufen bis dorthin, wo ihre Mittellinien sich treffen, und bilden eine Ecke, oder eine endet an der anderen, um ein T zu bilden. Jede Wand auf dem Teil anklicken, der bleibt. |
| `WALLJOINS` | | Jeder Wand einer älteren Zeichnung ihre ID geben und die Verbindungen zwischen ihnen speichern. Das passiert auch bei der ersten Änderung, die Sie machen. |
| `WALLJOINSTYLE` | | Eine Ecke anklicken, an der zwei Wände Ende an Ende aufeinandertreffen, um zu ändern, wie sie gezeichnet wird: Gehrung, stumpf, rechtwinklig abschließen. T wechselt, welche Wand durchläuft. |
| `WALLOFFSET` | `WO` | Eine Wand um einen Abstand rechtwinklig zu sich selbst verschieben (die mit ihr verbundenen Wände folgen), oder eine Kopie in diesem Abstand machen. |
| `WALLPICK` | | Wände auf einer Linie oder Polylinie der Zeichnung machen, mit den Linien, die dazu verbunden sind, wenn Sie Ja sagen. |
| `WALLPOLY` | `WP` | Wände um ein regelmäßiges Polygon mit 3 bis 64 Seiten zeichnen, wie POLYGON. |
| `WALLRECT` | `WR` | Vier verbundene Wände aus zwei gegenüberliegenden Ecken zeichnen, wie RECTANG. |
| `WALLREJOIN` | | Zwei Teile einer Wand wieder zu einer Wand machen. Der erste behält seinen Platz in der Zeichnung. |
| `WALLROT` | | Vier verbundene Wände als ein Rechteck zeichnen, das in jeden Winkel gedreht ist: die erste Seite, dann wie weit hinaus. |
| `WALLSPLIT` | `WS` | Eine Wand an einem Punkt oder dort, wo eine andere Wand kreuzt, in zwei teilen. Die Teile bleiben verbunden, außer Sie verlangen eine Lücke oder freie Enden. Türen und Fenster gehen mit ihrem Teil. |
| `WALLSPLITGAP` | | Eine Wand mit einer Lücke teilen: die Lücke eingeben, die Wand wählen, dann den Punkt. Die Teile behalten freie Enden und können wieder verbunden werden. |
| `WALLSTRETCH` | | Mit einem Fenster strecken: Wandenden darin bewegen sich, ganz darin liegende Wände bewegen sich ganz, und Wände, die an ihre Seiten stoßen, gleiten mit. |
| `WALLTAN` | | Eine Wand mit einem Bogen fortsetzen, der sie entlang der Wand verlässt (als kurze gerade Wände gezeichnet). |
| `WALLTRACE` | | Wände um die kleinste geschlossene Fläche aus Linien und Wänden um den Punkt machen, den Sie anklicken. |
| `WALLUNHOLD` | | Die Sperren von einer Wand nehmen (und die Sperren anderer Wände zu ihr). |
| `WBLOCK` | `W`, `-WBLOCK` | Einen Block, einige Objekte oder die ganze Zeichnung in eine neue DWG- oder DXF-Datei schreiben (W) |
| `WEDGE` | `WE` | Ein Keil: zwei Ecken und eine Höhe; er fällt von der ersten Ecke weg ab (3D) |
| `WHEREAMI` | `WHERE` | Sagt, wo der Cursor ist. |
| `WHOHAS` | | Sagt, wer eine Zeichnung geöffnet hat. CadCraft Studio hält neben jeder offenen Zeichnung eine kleine Sperrdatei (Plan.dwg.cclock: wer, seit wann, welche Version) und entfernt sie beim Schließen. Optionen: Aktuell (die offene Zeichnung), Datei (eine wählen), Ordner (jede Zeichnung in einem Ordner, die irgendwo offen ist; das erlaubt Studio auch, Sperrdateien in diesem Ordner zu halten), Pfad (einen eingeben), Name (der Name, den andere sehen). Eine Sperre, die fünf Minuten lang nicht aktualisiert wurde, gilt als veraltet. Im Browser nicht verfügbar. |
| `WINDOW` | `WN` | Ein Fenster in eine Wand setzen. |
| `XATTACH` | `XA` | Eine andere DWG oder DXF in diese Zeichnung verknüpfen, nur lesbar angezeigt (XREF listet sie auf und lädt sie neu) |
| `XCLIP` | `XC` | Blockreferenzen und verknüpfte Zeichnungen auf ein Rechteck oder Polygon zuschneiden, oder den Zuschnitt entfernen. |
| `XDATA` | | Erweiterte Daten einer Anwendung an den gewählten Objekten hinzufügen, ersetzen, ändern oder entfernen. Einträge sind Text, Reelle Zahlen, Ganzzahlen, Punkte, Layernamen, Handles und Steuerklammern. |
| `XDLIST` | `XDL` | Die erweiterten Daten der gewählten Objekte auflisten, nach Anwendungsname. |
| `XLINE` | `XL` | Konstruktionslinie, nach beiden Seiten endlos: durch zwei Punkte, waagerecht, senkrecht, unter einem Winkel, einen Winkel halbierend oder versetzt zu einer Linie. |
| `XREF` | `XR`, `-XREF` | Verknüpfte Zeichnungen (externe Referenzen): auflisten, anhängen, neu laden, binden, lösen |
| `ZOOM` | `Z` | Grenzen oder ein Fenster |
