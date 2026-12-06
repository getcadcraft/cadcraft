---
title: Noch nicht umgesetzt
summary: Was diese Version der Zeichen-App CadCraft noch nicht tut und was Sie stattdessen heute tun können.
keywords: fehlt, Einschränkungen, ctb, stb, Plotstil, Eigenschaften, ucs, anmerkend, dynamischer Block, Spline, Fahrplan, nicht unterstützt, DWG speichern, Schraffur, Strecken, Anordnung, Verbinden, Trennen, Verlängern, Linientyp, Linienstärke, Xref, Cloud, 3D, Volumenkörper, boolesche Operationen, Mehrfachführungslinie, Ausblendung
from: 1b283c57
---

CadCraft ist in Entwicklung. Diese Seite listet auf, was die aktuelle Version nicht tut, damit Sie nicht danach suchen müssen. Jeder Punkt sagt, was Sie stattdessen heute tun.

## Dateien und Speichern

| Noch nicht umgesetzt | Stattdessen, heute |
|---|---|
| Eine CadCraft-DWG, in AutoCAD selbst geprüft | Jede gespeicherte Version wird von den DWG-Lesern dreier anderer Programme und von CadCraft zurückgelesen. Siehe [Was eine DWG behält und ändert](topic:files#what-a-dwg-keeps-and-changes). |
| Mehrfachführungslinien in einer gespeicherten DXF | Eine DXF kennt hier keine Mehrfachführungslinie: Sie wird in jeder Version als die Linien, Pfeilspitze und Text gespeichert, die sie zeichnen. Speichern Sie als DWG, um sie als Mehrfachführungslinie zu behalten. |
| Im Browser über die geöffnete Datei speichern | Jedes Speichern lädt eine neue Kopie herunter; ersetzen Sie die alte Datei selbst, wenn Sie das wollen. In CadCraft Studio schreibt {{key:Mod+S}} in die geöffnete Datei zurück. |
| Speichern in der Cloud und Synchronisierung zwischen Computern | CadCraft sendet seine Speicherungen noch nicht in die Cloud: Bewahren Sie Ihre DWG- und DXF-Dateien in Ihren eigenen Ordnern auf. In CadCraft Studio listet der [Verlauf](topic:history) die Cloud-Versionen einer anderswo gespeicherten Zeichnung und Kopien Ihrer eigenen Speicherungen auf diesem Computer. |
| Überlagerungen und das Bearbeiten einer verknüpften Zeichnung an Ort und Stelle | Fügen Sie die Zeichnung als Verknüpfung an und laden Sie sie neu, nachdem Sie die andere Zeichnung geändert haben. Eine Verknüpfung bleibt eine Verknüpfung, wenn Sie als DWG speichern, und {{cmd:XCLIP}} beschneidet sie. |
| Bilder in DXF; Ausblendungen, die darunter Liegendes verbergen | DXF behält ein Bild als seinen Rahmen mit dem Dateinamen; DWG behält es als Bild – siehe [Bilder in einer Zeichnung](topic:pictures). Eine Ausblendung zeigt sich als ihr Rahmen. |
| Bearbeiten von Mehrfachführungslinien mit gekrümmten Führungslinien, mit Führungslinien auf beiden Seiten des Inhalts oder mit einem Block, der ungleichmäßig gedreht oder skaliert ist | Sie werden so gezeichnet, wie das andere Programm sie gezeichnet hat, und bewegen sich als Ganzes. Mehrfachführungslinien mit geraden Führungslinien zu einem Ziel und Text oder einem Block als Inhalt kommen bearbeitbar herein ({{cmd:MLEADEREDIT}}). |
| In Tabellen anderer Programme: eine Zelle mit einem Block, Textformatierung innerhalb einer Zelle, zellenweise Rahmen und Farben einer DXF-Tabelle, eine in Spalten zerlegte Tabelle | Die Tabelle öffnet sich als bearbeitbare Tabelle ({{cmd:TABLEDIT}}) und wird so gezeigt, wie das andere Programm sie gezeichnet hat, bis Sie sie bearbeiten; dann zeichnet CadCraft sie aus ihren Zellen neu: einfacher Text, Formeln wie `=G3*H3` und `=Sum(I3:I9)`, Ausrichtung und Texthöhen. Eine Blockzelle ist danach leer. Eine unberührte DWG-Tabelle wird mit den Zelldaten zurückgespeichert, mit denen sie kam. |
| Ein echtes Tabellenobjekt in einer gespeicherten DXF | Eine DWG behält eine Tabelle als Tabelle, die andere Programme bearbeiten können. Eine DXF behält sie als den Block, der sie zeichnet, mit dem eigenen Datensatz von CadCraft: CadCraft öffnet sie wieder als Tabelle; andere Programme sehen einen Block. Eine gespiegelte oder ungleichmäßig skalierte Tabelle wird auch in einer DWG so gespeichert. |
| Einfügen von CadCraft-Objekten als Objekte in ein anderes Programm und Einfügen der Zeichnungsobjekte eines anderen Programms in CadCraft | CadCraft-Objekte werden zwischen CadCraft-Zeichnungen und -Tabs kopiert. Eine Kopie legt außerdem ein Bild (SVG und PNG) in die Zwischenablage des Systems, sodass andere Programme die Zeichnung als Bild einfügen. Um die Objekte selbst zu verschieben, speichern Sie als DWG oder DXF und öffnen Sie sie dort. Siehe [Kopieren, Einfügen und Duplizieren](topic:copy-paste#into-other-programs). |

## Zeichnen und Bearbeiten

| Noch nicht umgesetzt | Stattdessen, heute |
|---|---|
| Schraffurmuster, die CadCraft nicht hat, und Farbverlaufsfüllungen genau so, wie andere Programme sie malen | Geöffnete Schraffuren mit Mustern, die CadCraft nicht hat, zeigen sich als Tönung. Eine Farbverlaufsfüllung ({{cmd:GRADIENT}}) wird für jeden Typ auf CadCraft-eigene Weise gemalt: der Art nach wie bei anderen Programmen, nicht Punkt für Punkt. DWG und DXF ab 2004 behalten sie als echte Farbverlaufsschraffur; in einer DXF 2000- oder DWG 2000-Datei liest nur CadCraft sie zurück, und andere Programme sehen eine Volltonfüllung. Muster werden aus einer `.pat`-Datei geladen, und eine Schraffur kann mit ihrer Begrenzung verbunden werden und folgt ihr dann: siehe [Flächen schraffieren und füllen](topic:hatch). |
| Linientypen mit Formen oder Text darin und Linienstärken in einer gespeicherten DXF R12 | Formen und Text im Linientyp einer Datei werden aus ihren Strichen auf dem Bildschirm und in Plots ausgelassen; eine DXF 2000 bis 2018, die aus einer DXF gespeichert wurde, behält den eigenen Linientyp-Datensatz der Datei. Speichern Sie als DWG, um Linienstärken zu behalten. |
| Bearbeiten dessen, was eine DXF enthält und CadCraft nicht zeichnet | Diese Objekte (Flächen, Toleranzen, Schraubenlinien, Wörterbücher, Datensätze) werden von Speichern als DXF behalten und zurückgeschrieben, können aber nicht gewählt oder bearbeitet werden. |
| Die koreanische Johab-Codetabelle | Eine DXF in der Johab-Codetabelle öffnet sich, wobei ihr Text aus dieser Tabelle als westliche Zeichen angezeigt wird. |
| Gemusterte Schraffuren in einer gespeicherten DXF | R12 kennt keine Schraffur: Sie werden als ihre Umrisse gespeichert. Speichern Sie als DWG, um das Muster zu behalten. |
| Eine Schraffur-Musterbibliothek, die in der Zeichnungsdatei gehalten wird | Die Schraffurbibliothek ({{cmd:HATCHLIB}}) behält Ihre eigenen Muster in diesem Browser. Eine Zeichnungsdatei behält ein Muster nur über die Schraffuren, die es verwenden; ein Muster, das keine Schraffur verwendet, ist nicht in der Datei. Holz in wirklicher Größe hat Lücken und Bretter, aber keine Brettlängen oder Stoßverbindungen. |
| Anordnungen, die ein anderes Programm erstellt hat oder bearbeiten kann; Zeilen und Ebenen in Pfad- und polaren Anordnungen; eine Anordnung, die ihrer Pfadkurve folgt | Eine assoziativ ({{cmd:ARRAY}}, {{cmd:ARRAYPATH}}; geändert mit {{cmd:ARRAYEDIT}}) erstellte Anordnung wird als Blockreferenz mit den eigenen Zahlen von CadCraft gespeichert: Andere Programme zeigen, verschieben, plotten und zerlegen sie, können aber ihre Anzahlen nicht ändern, und eine in einem anderen Programm erstellte Anordnung öffnet sich hier als gewöhnliche Blockreferenz. Eine Pfad-Anordnung behält eine Kopie ihres Pfads: Das spätere Bearbeiten der Kurve verschiebt die Elemente nicht. |
| Beschnittene Blattansichtsfenster von und zu anderen Programmen | Ein mit {{cmd:VPCLIP}} beschnittenes oder mit {{cmd:MVIEW}} Polygonal bzw. Objekt erstelltes Ansichtsfenster wird mit dem eigenen Umriss von CadCraft gespeichert: Andere Programme öffnen es als das Rechteck darum, und ein in einem anderen Programm beschnittenes Ansichtsfenster öffnet sich hier als sein Rechteck. DXF R12 behält nur das Rechteck. |
| {{cmd:PEDIT}} Ecke bearbeiten (eine Ecke nach der anderen in der Befehlszeile) | Griffe und der Eckenbrowser in den Eigenschaften (jede Ecke, ihre Breiten und ihre Wölbung). Der Rest von PEDIT ist umgesetzt: siehe [Splines und Polylinien](topic:splines). |
| {{cmd:BREAK}}, {{cmd:LENGTHEN}}, {{cmd:OFFSET}}, {{cmd:TRIM}}, {{cmd:EXTEND}}, {{cmd:FILLET}} und {{cmd:JOIN}} an Ellipsen und Splines | {{cmd:EXPLODE}} einen Spline (oder {{cmd:PEDIT}} auf ihn), um eine Polylinie zu erhalten, die diese Befehle nehmen. |
| Abrundung und Fase zwischen einem Bogensegment einer Polylinie und dem Segment daneben; Abrundung, die eine Linie zu einer Polylinie verbindet | {{cmd:EXPLODE}} die Polylinie, dann die Stücke abrunden. Der Abrundungsbogen wird als eigenes Objekt hinzugefügt. |
| Stutzen und Dehnen: die Option Projekt (3D) und das Verlängern eines Bogenendes einer Polylinie | Stutzen in der Ebene der Zeichnung; für ein Bogenende die Polylinie zerlegen oder den Bogen neu zeichnen. |
| OLE-Objekte: Einfügen, Ausführen oder Bearbeiten; Anzeigen der Objekte in einer DWG an der Stelle, wo die Datei sie hält; Metafile-Bilder | Siehe [Bilder](topic:pictures#objects-from-other-programs-ole). Die Objekte einer DXF zeigen sich als ihre Bitmap oder ein beschrifteter Rahmen; die einer DWG werden behalten, aber nicht an Ort und Stelle gezeichnet (OLELIST listet sie auf und setzt eine Kopie eines Bildes dorthin, wo Sie es sagen). |
| Textformatierung (fett, gestapelte Brüche, Farben je Wort) im Absatztext eingeben; andere Schriften als die eine Schrift im Stil Helvetica; Spalten | Eine Formatierung, die aus einer Datei kam, wird behalten, gezeichnet und gespeichert (siehe Text); neuer Absatztext hat eine Höhe und eine Farbe. |
| Absatztext, der in seiner Drehung bearbeitet wird | Der Editor öffnet waagerecht; der Text behält seine Drehung. |
| Mehrfachführungslinien, die als Mehrfachführungslinien-Objekte in einer DXF gespeichert werden | Eine DWG behält sie als Mehrfachführungslinien, mit jeder Führungslinie und einem Block als Inhalt; eine DXF behält, was sie zeichnen (Linien, Pfeilspitzen und der Text oder der Block). |
| In Tabellen ({{cmd:TABLE}}): Text, der innerhalb einer Zelle umbricht, Tabellen, die in Teile zerfallen, der eigene Textstil einer Tabellenvorlage und Farben je Zeilenart in einem Dialog, eine Datenverknüpfung zu einer Tabellenkalkulationsdatei (`.xlsx`) oder eine, die die Datei selbst liest | Der Text einer Zelle bricht nur dort um, wo Sie ihn umbrechen ({{key:Alt+Enter}}); machen Sie die Spalte breiter. {{cmd:DATALINK}} liest eine `.csv`-Datei, und {{cmd:DATALINKUPDATE}} bittet Sie, die Datei erneut zu wählen. {{cmd:DATAEXTRACTION}} und {{cmd:COUNTTABLE}} erstellen eine Tabelle, die der Zeichnung nicht von selbst folgt: Führen Sie sie erneut aus (eine laufende Zählung: {{cmd:BOMTABLE}}). |
| Attributdefinitionen, die in einer gespeicherten Datei für sich stehen (außerhalb eines Blocks), mehrzeilige Attribute | Legen Sie Attributdefinitionen vor dem Speichern in einen Block: Allein gespeichert werden sie als Text, der die Bezeichnung zeigt. |
| Layerzustände in der Form, die andere Programme lesen (eine Zustandsdatei und die Layerzustands-Datensätze einer DWG oder DXF): Die Zustände eines anderen Programms werden hier nicht aufgelistet, und eine DWG verwirft sie beim Speichern | {{cmd:LAYERSTATE}} behält Ihre Zustände im eigenen Datensatz von CadCraft, in DXF und DWG; die Zustände eines anderen Programms in einer DXF werden unverändert weitergereicht. |
| Gespeicherte Auswahlfilter | Zaun (`F`), Fenster, Kreuzen, Fenster- und Kreuzpolygone (`WP`, `CP`), Entfernen (`R`), {{cmd:QSELECT}} für eine Regel, {{cmd:SELECTSIMILAR}}. |

## Das Panel Eigenschaften

| Noch nicht umgesetzt | Stattdessen, heute |
|---|---|
| Die Passungsauswahl zeichnen sowie die waagerechte Textposition und Text unter der Linie bei Bemaßungen, die nicht linear oder ausgerichtet sind | Sie werden am Objekt behalten, in den Eigenschaften gezeigt und gespeichert; CadCraft setzt den Text nach seiner eigenen Regel. |
| Materialien, die andere Programme sehen | Eine gespeicherte Datei behält den Materialnamen für CadCraft; andere Programme zeigen das Material des Layers. |
| Transparenz in DWG 2000- und DXF-Dateien | Andere Programme zeigen diese Objekte voll deckend; CadCraft behält die Transparenz. Speichern Sie als DWG 2004 oder neuer, damit es alle sehen. |
| Eine Schraffurverbindung, die in einem anderen Programm erstellt wurde | CadCraft speichert seine eigene Verbindung in DWG- und DXF-2000-Dateien; in anderen Programmen erstellte Verbindungen werden nicht gelesen. Verwenden Sie `HATCHEDIT` und Verbinden: siehe [Flächen schraffieren und füllen](topic:hatch). |
| Koordinaten in den Eigenschaften im BKS | Die Eigenschaften zeigen Weltkoordinaten; die Statusleiste und {{cmd:ID}} zeigen BKS-Koordinaten. Siehe [Ansicht drehen und eigene Koordinaten verwenden](topic:ucs-and-turned-view). |
| Eine eigene Position für ein anmerkendes Objekt bei jedem seiner Maßstäbe; Lesen der Datensätze je Maßstab, die andere Programme führen | Ein anmerkender Text oder eine anmerkende Bemaßung hält eine Liste von Maßstäben ({{cmd:OBJECTSCALE}}), und jedes Ansichtsfenster zeigt es in der Größe für seinen Maßstab, am selben Ort. Die Liste wird als eigene Daten von CadCraft gespeichert: Ein anderes Programm sieht das Objekt im einen Maßstab, für den es bemessen ist, und eine in einem anderen Programm erstellte Liste wird nicht gelesen. Siehe [Einheiten, Papiere und Maßstäbe](topic:units-papers-scales#annotate-by-scale). |
| Eine Nachschlagezeile aus einer Liste für den Nachschlageparameter eines dynamischen Blocks wählen (Abstände, Winkel, Punkte, Spiegelungen, Anordnungen und polare Streckungen sind umgesetzt: Eigenschaften › Benutzerdefiniert und die Griffe ändern sie); dynamische Blöcke bleiben dynamisch, wenn Sie in einer anderen DWG-Version oder als DXF speichern | Der Nachschlagetext wird in Eigenschaften › {{ui:Benutzerdefiniert}} nur gelesen. Ein dynamischer Block bleibt dynamisch, wenn Sie ihn als DWG in der Version speichern, in der die Zeichnung kam. Siehe [Dynamische Blöcke](topic:dynamic-blocks). |
| Toleranz der Spline-Anpassung, Spline-Grad 6 und höher, 3D-Splines | Anpassungs- und Kontrollpunkte, Grad 1 bis 5 und Gewichte sind umgesetzt: siehe [Splines und Polylinien](topic:splines). Die Höhe (Z) eines Splines wird nicht behalten. |

## Präzisionshilfen

| Noch nicht umgesetzt | Stattdessen, heute |
|---|---|
| Verfolgung von Punkten über Befehle hinweg und das Dialogfeld für die Verfolgungseinstellungen (relative Polarwinkel, zusätzliche Winkel) | {{cmd:POLARANG}} setzt die Schrittweite; erfassen Sie die Punkte im nächsten Befehl erneut. |
| Einrasten am Raster | Geben Sie Koordinaten ein; das Raster ist nur eine optische Hilfe. |
| Bogen- und Längenoptionen beim Wählen der Ecken einer Fläche und MEASUREGEOM Volumen | Zeichnen Sie den Umriss mit {{cmd:PLINE}} (Bögen eingeschlossen), dann {{cmd:AREA}} `O`. |
| Dynamische Eingabe für Griffe und ihre Optionsliste (der Pfeil nach unten) | Die Befehlszeile zeigt die Optionen. |
| Winkel in Grad-Minuten-Sekunden, Gon oder Vermessungsrichtungen | Geben Sie Dezimalgrad ein: `30.5` für 30°30'. |
| Ein Dialog zur Ansichtsverwaltung; benannte Ansichten eines Blatts, die auf diesem Blatt zurückkommen | {{cmd:NAMEDVIEW}} listet Ansichten auf und stellt sie wieder her. Eine gespeicherte Datei behält sie, aber die Ansichten eines Blatts kommen auf dem ersten Blatt zurück. |

## Blätter, Bemaßungen und Plotten

| Noch nicht umgesetzt | Stattdessen, heute |
|---|---|
| Felder für den Maßstab eines Ansichtsfensters, ein benanntes Objekt wie ein Layer oder ein Block, ein Hyperlink und Blattsatz-Felder über Blattnummer und Name hinaus; Felder, die als Feldobjekte geschrieben werden, die andere Programme aktualisieren | {{cmd:FIELD}} hat das Datum, den Dateinamen, die Blattnummer, Name und Anzahl, die Eigenschaften der Zeichnung ({{cmd:DWGPROPS}}), Fläche, Länge und andere Eigenschaften eines Objekts sowie Formeln, in Text, Attributen und Tabellenzellen. Ein anderes Programm zeigt ein CadCraft-Feld als den Text, den es zuletzt gelesen hat; CadCraft liest Datum, Dateiname, Eigenschaft, Blatt- und Ausdrucksfelder eines anderen Programms und lässt die anderen Arten als Text. Der Maßstab eines Ansichtsfensters wird von Hand eingegeben. |
| Speichern, welcher Bemaßungsstil aktuell ist; Bemaßungstext, der an eine freie Stelle gezogen wurde | Eine Zeichnung öffnet mit dem aktuellen Standard. Der Text sitzt auf der Maßlinie (DIMTEDIT Links / Rechts / Mitte). Siehe [Bemaßungsmaße festlegen](topic:dimension-settings). |
| Bearbeitbare zweizeilige Winkelbemaßungen aus geöffneten Dateien, die CadCraft nicht berechnen kann | Sie werden so gezeigt, wie sie in der Datei gezeichnet sind. Koordinaten-, Bogenlängen- und Radiusbemaßungen mit Knick öffnen sich als Bemaßungen, die Sie bearbeiten können. |
| Prüfung der CTB- und STB-Leser und -Schreiber gegen eine Datei eines anderen Programms (sie sind nach der veröffentlichten Beschreibung gebaut), Dithering, Stiftnummern, Graustufen aus einer CTB, adaptive Anpassung des Linientyps und Enden-, Verbindungs- und Füllstile in einer benannten Tabelle | Erstellen Sie die Tabelle in {{ui:Plotstil-Tabellen}} (Farbe, Grau, Tinte, Linienstärke, Linientyp, Linienende und -verbindung sowie Füllstil je Farbe): siehe [Plotstil-Tabellen](topic:plot-pdf#plot-style-tables). |
| Lesen einer Plotter-Definition (PC3) und die Papierliste eines echten Druckers aus einer Seiteneinrichtung wählen | Benennen Sie das Papier in {{ui:PAGESETUP}} (fügen Sie eigene Größen mit Rändern hinzu); der Drucker wird beim Drucken gewählt. |
| Hindi und andere Schriften, die komplexes Formen in PDFs brauchen, und seltene Ideogramme (europäische Schriften, Kyrillisch, Griechisch, Hebräisch, Arabisch, Persisch, Urdu, Thai, Chinesisch, Japanisch und Koreanisch im Druck) | Sie werden als „?“ gedruckt. |
| Einbetten einer OpenType-Schrift mit PostScript-Umrissen (.otf), einer Schriftsammlung (.ttc) oder einer Schrift, die Einbetten verbietet, in einer geplotteten PDF | Der Text wird in der Standardschrift gedruckt; der Verlauf nennt die Schrift und ihren Textstil. TrueType-Schriften werden als Teilmenge eingebettet: siehe [Was die PDF enthält](topic:plot-pdf#what-the-pdf-carries). |
| Arabische sowie chinesische, japanische oder koreanische Texte in derselben geplotteten PDF | Ein Plot enthält eine Schrift: Eines der beiden Schriftsysteme wird als „?“ gedruckt. |
| Ausdrückliche Richtungsmarken im Text (Einbettungen, Überschreibungen, Isolierungen) | Sie werden ignoriert: Jede Zeile wird allein nach ihren Buchstaben geordnet. |
| Bilder innerhalb einer angehängten PDF-Seite, in einem Plot | Die Linien, Füllungen und der Text der Seite werden gedruckt. Eine Seite, die nur ein Bild ist, kommt mit {{cmd:SCANATTACH}} hinein, und Bilder werden gedruckt. Siehe [PDF-Unterlagen](topic:pdf-underlay#plot-and-save). |
| Einen Auftrag aus CadCraft Studio an einen Laser senden (Studio hat kein Web Serial) | Speichern Sie den G-Code und senden Sie ihn mit dem eigenen Programm Ihres Lasers oder aus Chrome oder Edge. Siehe [Eine Zeichnung an einen Laser senden](topic:laser-cutting#send-from-the-browser). |

## Bedingungen und Parameter

| Noch nicht umgesetzt | Stattdessen, heute |
|---|---|
| Bedingungen auf Blättern, in Blöcken, an Ellipsen, Splines oder Text | Bedingungen setzen Sie auf dem Tab {{ui:Modell}}, an Linien, Polylinien, Kreisen, Bögen und Punkten. |
| Glatt (G2) und das direkte Bedingen der Wölbung eines Polylinien-Bogens | Tangential und gleich; ein Bogensegment folgt seinen beiden Enden. |
| Referenzielle (angetriebene) Maßbedingungen und `3Punkt` in {{cmd:DCANGULAR}} | Eine einfache Bemaßung (DIMLINEAR …) zeigt einen Wert, ohne ihn anzutreiben. |
| Maßbedingungen mit fester Größe auf dem Papier und ihr Plotten | Sie werden nur auf dem Bildschirm gezeigt; fügen Sie für den Plot einfache Bemaßungen hinzu. |
| Bedingungen, die durch EXPLODE, BREAK, JOIN und andere Befehle, die neue Objekte erzeugen, und an gestutzten Polylinien erhalten bleiben | Bedingen Sie sie erneut (AUTOCONSTRAIN hilft). {{cmd:MIRROR}} und {{cmd:TRIM}} von Linien, Bögen und Kreisen behalten sie. |
| Konfigurationstabellen in CadCraft | Ändern Sie die Parameter im Panel. |
| Eine geprüfte Hin- und Rückführung mit SolidWorks | Prüfen Sie die Skizze, die das Makro erstellt, bevor Sie sich darauf verlassen. |

## 3D

| Noch nicht umgesetzt | Stattdessen, heute |
|---|---|
| Abrundungen, Fasen, Schalen und Loft-Körper; Sweeps entlang eines ansteigenden Pfads (3D-Pfade) | Umrisse mit Bögen extrudieren, Flächen drücken und ziehen, drehen und entlang flacher Pfade sweepen. |
| Extrudieren in eine andere Richtung als nach oben | Zeichnen Sie die Form auf dem Boden und extrudieren Sie sie nach oben oder unten (mit einer Verjüngung oder entlang eines Pfads, wenn Sie wollen); drehen Sie den Körper danach. |
| Höhe und Dicke von 2D-Objekten | Die Zeichnung liegt auf dem Boden (Höhe 0) auf dem 3D-Tab. |
| Bearbeiten von Volumenkörpern, Regionen und Körpern aus anderen Programmen; ihre Anzeige in Blöcken; ihre Flächen auf gesweepten, gelofteten oder anderen Freiformflächen; Polyflächen- und Polygonnetze | Volumenkörper im Modellbereich werden auf dem 3D-Tab so gezeigt, wie sie sind, und in einer DWG unverändert zurückgespeichert; was nicht gezeichnet wird, wird beim Öffnen des 3D-Tabs aufgelistet. Fordern Sie Netze als 3D-Flächen im Modellbereich an. Siehe [Volumenkörper aus anderen Programmen](topic:3d-solids#solids-from-other-programs). |
| Kopieren und Einfügen von Volumenkörpern | Verwenden Sie auf dem 3D-Tab {{cmd:COPY}}. Die Zwischenablage hält nur 2D-Objekte. |
| Schnitte, Ansichten, die späteren Änderungen an den Körpern folgen, und schattierte Körper auf geplotteten Blättern | {{cmd:VIEWBASE}} setzt flache Ansichten (eine Momentaufnahme); führen Sie es nach einer Änderung der Körper erneut aus. |
| Materialien, Texturen und Beleuchtungseinstellungen | Die visuellen Stile: schattiert, Kanten, verdeckte Linien, Drahtmodell, Röntgen. |
| Kartenlayer, die geplottet werden, auf den Ansichtsfenstern von Blättern und auf dem 3D-Tab; Bilder aus Dateien, die mit der Zeichnung gespeichert wurden; der Standort einer Zeichnung, der für andere Programme in DWG 2000–2007 und DXF R12 geschrieben wird | Kartenlayer werden auf dem Bildschirm unter dem Modellbereich gezeigt; das System und die Layerliste werden mit der Zeichnung gespeichert: siehe [Kartenlayer unter der Zeichnung](topic:map-layers) |
| E57-Scans mit mehr als 6 Millionen Punkten oder 512 MB, eigene Dateien der Scanner-Hersteller (RCP, RCS, FLS, LGS, TZF, ZFS), eine mit der Zeichnung gespeicherte oder geplottete Punktwolke, Einrasten an einer Wolke auf dem 3D-Tab, aufrechte (Schnitt-)Scheiben auf dem Tab Modell | Exportieren Sie große Scans oder Scans der Hersteller als LAS oder LAZ ([Punktwolkenformate](topic:point-cloud-formats)); hängen Sie die Wolke bei jedem Öffnen der Zeichnung wieder an; zeichnen Sie aus einer Grundrissscheibe auf dem Tab Modell nach: siehe [Ist-Linien über einer Punktwolke nachzeichnen](topic:point-clouds) |
| Registrieren von Scans: Zielmarken (Kugeln, Schachbretter) in einem Scan selbst finden, alle Scans gemeinsam lösen (Bündelausgleich), Maßstab, Registrieren an einem Modell | Wählen Sie übereinstimmende Punkte oder geben Sie Zielkoordinaten ein, dann verfeinern Sie jeden Scan einzeln mit ICP: siehe [Mehrere Scans zu einem zusammenführen](topic:register-scans) |

## Routinen und Anpassen

| Noch nicht umgesetzt | Stattdessen, heute |
|---|---|
| Kompiliertes oder geschütztes LISP (.fas, .vlx), native Programme (.arx, .crx, .dbx) und VBA (.dvb) | Laden Sie den `.lsp`-Quelltext einer Routine mit {{cmd:APPLOAD}}. |
| `grread` von LISP, Reaktoren (`vlr-…`), Kurvenfunktionen (`vlax-curve-…`), Wörterbücher, `acet-…` der Express Tools | Der Rest der Sprache läuft: siehe [LISP-Routinen ausführen](topic:run-lisp). Die Befehlszeile nennt eine fehlende Funktion, sobald eine Routine sie erreicht. |
| Bilder und Dias im Dialog einer Routine | Sie werden als leere Rahmen gezeigt; der Rest des Dialogs funktioniert. |
| CraftScript (.craft), Lua und Python in CadCraft | Führen Sie sie im Skript-Arbeitsbereich von PartCraft aus. |
| Layer-, Farb- und Linientyplisten in den Band-Menüstilen | Verwenden Sie das Panel {{ui:Layer}} und {{ui:Eigenschaften}}. |
| Die Startsuite und Aliasse, die auf Ihrem Computer gehalten oder synchronisiert werden | Sie werden in diesem Browser gehalten; die Desktop-App und der Cloud-Dienst werden sie für Sie halten. In Studio werden `acad.lsp` und `acaddoc.lsp` aus einem Unterstützungsordner gelesen, den Sie wählen (Anwendungen laden). |

## Hilfe

Die Hilfe beschreibt diese Version. Wenn etwas hinzukommt, wandert es aus dieser Seite in die Anleitungen.
