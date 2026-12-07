---
title: Neuerungen in 0.9 (früher)
summary: Schraffuren, die ihrer Begrenzung folgen, Layergruppen, gestapelte Geschosse, 2D-intelligente Wände mit Türen und Fenstern, Textstile und ein formatierter Texteditor, eine schwebende Befehlszeile, Rasterfang, zehn Arten, einen Bogen zu zeichnen, und das Dokumente-Panel.
keywords: neuerungen 0.9, früheres Release, was ist neu, 0.9, Versionshinweise, Änderungsprotokoll, schraffur, assoziative schraffur, hatchedit, pat-datei, musterdatei, layergruppen, laygroup, geschosse, gestapelte geschosse, floorlayers, intelligente wände, wand, tür, fenster, wandwerkzeuge, textstil, stil, mtext-editor, absatztext, formatierung, schwebende befehlszeile, befehlszeile, oberer bereich, kompakt, am raster fangen, grid snap, f9, bogen, dokumente-panel, auschecken, stahlprofile britisch, draw.io, thailändischer text, dxf r12, was ist neu, änderungsprotokoll, änderungen, 0.8, 0.8.1, version, neue funktionen, autovervollständigung, geist, tab, sketchfix, photosketch, autosheet, details, gridmove, autodim, tags, überarbeitung, zusammenführen, git, fossil, access, zeichnen ohne Sehen, bildschirmleser, grenzen, peilungen, aunits, shx, diagramm, ole, verlauf, vergleichen, in worten, eigenschaften, fuß und zoll, strecken, sprachen, eingabegeräte, probleme, live, assistenten
from: 40e66785
---

Das hat sich in CadCraft 0.9 gegenüber 0.8.1 geändert. CadCraft ist die 2D- und 3D-Zeichen-App von CadCraft Studio 0.9 und seinen acht Apps. 0.9 vollendet das Zeichnen von Grundrissen, bringt Textstile und einen echten Texteditor und schafft mehr Platz auf dem Bildschirm.

## Neu

### Grundrisszeichnen

- **Schraffuren, die ihrer Begrenzung folgen.** {{cmd:HATCH}} verknüpft sich mit dem, was sie begrenzt. Verschieben, drehen oder skalieren Sie die Begrenzung, folgen die Schraffur und ihr Muster; formen Sie sie um, wird die Schraffur neu berechnet. {{cmd:HATCHEDIT}} (`HE`) ändert eine Schraffur nachträglich und stellt die Verknüpfung her oder beendet sie. Siehe [Schraffur und Füllflächen](topic:hatch).
- **Schraffur-Musterdateien.** Geben Sie bei der Frage von {{cmd:HATCH}} `Innenpunkt wählen` `F` (Musterdatei) ein und wählen Sie eine `.pat`-Datei. Nur Dateien im üblichen Format wurden getestet.
- **Layergruppen.** Unter {{ui:Werkzeuge}} im Panel {{ui:Layer}}: {{ui:Neue Gruppe}}, {{ui:Fertige Gruppen hinzufügen}}, {{ui:Nach Name gruppieren}} und {{ui:Layer finden}}; oder tippen Sie {{cmd:LAYGROUP}} (`LG`). Siehe [Eine Zeichnung mit Layern ordnen](topic:layers#group-layers).
- **Gestapelte Geschosse.** {{cmd:FLOORS}} (`FLR`) oder {{ui:Geschosse…}} im Menü {{ui:Mehr}} der Gruppe {{ui:Ansicht}}. Ein Ansichtsfenster auf einem Blatt kann unter {{ui:Gezeigtes Geschoss}} in den Eigenschaften ein Geschoss zeigen. {{cmd:FLOORLAYERS}} macht Geschosse zu Layern für eine Datei, die an jemand anderen geht. Siehe [Geschosse in einer Zeichnung stapeln](topic:floors).
- **2D-intelligente Wände, Türen und Fenster.** {{cmd:WALL}} (`WA`), {{cmd:DOOR}} (`DR`), {{cmd:WINDOW}} (`WN`) und {{cmd:DELOPENING}}. Ecken, T-Verbindungen und Kreuzungen werden für Sie berechnet. Wände führen eine Aufzeichnung, wie sie sich verbinden, und die Eigenschaften erhalten Verbindung am Anfang verbieten / am Ende verbieten, eine Bezugslinie und eine bearbeitbare Länge. Siehe [2D-Wände, Türen und Fenster zeichnen](topic:walls-2d).
- **Das Wandwerkzeug für Grundrisswände.** Geben Sie {{cmd:WALLRECT}}, {{cmd:WALLPOLY}}, {{cmd:WALLARC}}, {{cmd:WALLTRACE}}, {{cmd:WALLDIM}}, {{cmd:WALLOFFSET}}, {{cmd:WALLSPLIT}}, {{cmd:WALLGRID}} und die übrigen ein. Sie haben noch keine Schaltflächen in der Symbolleiste. Siehe [Wandformen, Schnitte, Versetzungen und Sperren für 2D-Wände](topic:wall-tools-2d).

### Text

- **Textstile.** {{cmd:STYLE}} (`ST`) oder {{ui:Textstil}} in der Symbolleiste {{ui:Zeichnen}}: benannte Stile mit Schrift, Höhe, Breitenfaktor und Neigung. Siehe [Schrift und Größe von Text mit Textstilen festlegen](topic:text-styles).
- **Ein formatierter Absatztexteditor.** {{cmd:MTEXT}}, {{cmd:TEXTEDIT}} oder ein Doppelklick auf Text öffnet ein Feld mit Schrift, Größe, Fett, Kursiv, Unterstreichung, Durchstreichung, Farbe, Ausrichtung und den Zeichen für Grad, Plus-minus und Durchmesser, dazu {{ui:OK}} und {{ui:Abbrechen}}. Siehe [Absatztext formatieren](topic:format-paragraph-text).
- **Ein Diagramm aus draw.io-XML.** {{cmd:DIAGRAM}} (`T2D`) liest auch eingefügtes draw.io-XML. Siehe [Ein Diagramm aus Text zeichnen](topic:text-to-diagram).
- **Thailändischer Text in einem PDF-Plot.** Er wurde vorher als Fragezeichen gedruckt.

### Mehr Platz und Zeichenhilfen

- **Eine schwebende, schmalere Befehlszeile und ein kompakter oberer Bereich.** Ziehen Sie den Griff der Befehlszeile, um sie schweben zu lassen, ziehen Sie ihre obere Kante für weniger Zeilen, und {{key:F2}} öffnet den Verlauf. {{ui:Einstellungen}} › {{ui:CadCraft}} › {{ui:Befehlszeile}} und die Auswahl für den oberen Bereich haben dieselben Einstellungen. Siehe [Einstellungen](topic:settings#command-line).
- **Menü des Objektfangs.** Klicken Sie mit der rechten Maustaste auf {{ui:Fang}} in der Statusleiste oder tippen Sie {{cmd:OSNAP}}.
- **Am Raster fangen.** Die Schaltfläche {{ui:Rasterfang}} in der Statusleiste oder {{key:F9}}: Gewählte Punkte gehen zum nächsten Rasterpunkt, wenn kein Objektfang den Punkt übernommen hat.
- **Ein Bogen auf zehn Arten und Fortsetzen.** {{ui:Bogen}} in der Symbolleiste {{ui:Zeichnen}} oder {{cmd:ARC}}: 3 Punkte, die Familie Anfang/Mittelpunkt/Ende und die Familie Mittelpunkt/Anfang/Ende sowie Fortsetzen (drücken Sie {{key:Enter}} am Anfangspunkt) von der letzten Linie, dem letzten Bogen oder der letzten Polylinie.
- **Das Dokumente-Panel.** {{cmd:DOCUMENTS}} (`DOCS`) oder {{ui:Dokumente…}} im Menü {{ui:Mehr}} der Gruppe {{ui:Ansicht}}: Überarbeitung, Status und Auschecken für jede Zeichnung in einem Projektordner. Es öffnet sich als zentrierter Dialog. Siehe [Dokumente](topic:documents).

### Dateien

- **Britische Stahlprofile.** 976 Profile im Panel Standard, getippt wie auf Zeichnungen (zum Beispiel `305x165x40 UB`).
- **Südafrikanische Pakete** (Zeichenpraxis und Bauvorschriften) als Pakete der Erweiterung Bauvorschriften. Die Zahlen sind nicht geprüft.
- **Erweiterungen für CadCraft,** auf Anfrage hinzugefügt und standardmäßig aus: Innenbeleuchtungsplanung, Chipentwurf (HDL zu Layout), Fräsen mit dem Router, Schaltungssimulation, Rollenketten-Kettenräder und Ländermodule der Bauvorschriften.

## Behoben

- Das Verschieben, Drehen oder Skalieren einer Schraffur ließ ihr Muster zurück.
- {{cmd:GRIDMOVE}} zog eine ganze Grundrisswand mit, die nur an der Rasterlinie beginnt. Eine Wand wird jetzt nach ihren Enden beurteilt.
- Das Raster wurde nur innerhalb der Zeichnungsgrenzen gezeigt, auch wenn die Grenzen aus waren.
- Die Blockliste im Seitenpanel scrollt, und ein Name, der kein Block ist, listet die Blöcke auf, die damit beginnen („Meinten Sie“).
- DXF-R12-Dateien, die AutoCAD ablehnte („Unbekannte Gruppe 1001 für Tabelle“), öffnen sich dort jetzt.
- Sehr große Dateien (etwa 70.000 Objekte und mehr) ließen sich nicht öffnen und meldeten „Maximum call stack size exceeded“.
- DWG-Dateien ab AutoCAD 2018 mit hoher Wartungsversion ließen sich nicht öffnen und meldeten „bad BITLONG code 11“.
- Im Feld für Absatztext behält eine neue Größe, die für einen markierten Teil eingegeben wird, die Auswahl.

## In jeder App

Sprechblasen-Hinweise an jedem Steuerelement mit einem Hinweis, ein Starttipp, den Sie schließen können, Tab-Leisten, die scrollen, wenn sie nicht passen, und ein Browser-Tab-Titel, der der offenen Zeichnung folgt (`<Zeichnung> - CadCraft | CadCraft`). {{ui:Einstellungen}} › {{ui:Layout}} ist jetzt eine Auswahlliste mit zweizeiligen Auswahlmöglichkeiten. Die Sprachliste in {{ui:Einstellungen}} ist länger als in 0.8. Gemeinsames Bearbeiten in Echtzeit, Bibliothekssammlungen sowie Gewichts- und Temperatureinheiten sind in den Hinweisen zu Studio beschrieben.

## Ehrliche Grenzen

- Absatztext hat keine Aufzählungs- oder nummerierten Listen, kein Tabulatorlineal und keinen Blocksatz. Geplottete PDFs setzen Text in Helvetica.
- Grundrisswände sind gerade, daher wird ein Bogen als kurze Wände gezeichnet. Die Prüfung des Wandwerkzeugs durch die Community steht noch aus.
- Layergruppen werden nicht im eigenen Format von AutoCAD geschrieben, daher zeigt AutoCAD eine flache Liste. Andere Programme zeigen alle Geschosse zusammen, es sei denn, Sie führen {{cmd:FLOORLAYERS}} aus.
- Das Dokumente-Panel wurde noch nicht von zwei Personen auf einer echten Freigabe ausprobiert. Das Fräsen mit dem Router lief auf keiner echten Maschine. Die Beleuchtungsberechnung wurde gegen eine Photonenverfolgung geprüft, nicht gegen ein anderes Programm. Technische Erweiterungen sind Prüfhilfen, kein Ersatz für die Durchsicht durch eine Ingenieurin oder einen Ingenieur.
- Andere Sprachen als Englisch sind maschinelle Entwürfe, und einige der neuen Wörter sind nur auf Englisch.

## Früher: 0.8 und 0.8.1

Das hat sich in CadCraft 0.8 und 0.8.1 gegenüber 0.7 geändert. 0.8 (1. November 2026) bringt Zeichenhilfen, die mit Ihrer eigenen Zeichnung arbeiten, nach Regeln auf Ihrem Computer und ganz ohne Modell, und 0.8.1 (2. November 2026) behebt Fehler, die nach ihm gemeldet wurden.

### Neu

**Eine Zeichnung, die Ihren Gedanken zu Ende führt**

- **Ein Geist zeigt, was als Nächstes kommt.** Ohne laufenden Befehl zeigt ein grauer gestrichelter Geist, was die eigenen Muster Ihrer Zeichnung als Nächstes vorgeben: der nächste Ständer im gleichen Abstand, die nächste Stufe einer Treppe, die fehlende Wand eines Raums. Drücken Sie {{key:Tab}}, um ihn als einen Rückgängig-Schritt zu zeichnen, oder {{key:Esc}}, um ihn zu verwerfen. Er betrachtet nur die neuesten Objekte, daher bleibt er bei einer großen Zeichnung flüssig. Schalten Sie ihn unter {{ui:Einstellungen}} › {{ui:CadCraft}} oder mit {{cmd:AUTOCOMPLETE}} `Off` aus.
- **Der nächste Punkt beim Zeichnen einer Linie.** Mitten in {{cmd:LINE}} oder {{cmd:PLINE}} ist der Geist der nächste Punkt: die nächste Stufe einer Treppe, die vierte Ecke eines Rechtecks oder der Punkt, der es schließt. Bringen Sie den Cursor in seine Nähe und drücken Sie {{key:Tab}}, als hätten Sie dort geklickt.
- **Stiftskizzen werden zu präziser Geometrie.** {{cmd:SKETCHFIX}}: Zeichnen Sie grobe Striche mit einem Stift, einer Maus oder dem Finger, und jeder wird zu einer sauberen Linie, einem Kreis, Bogen, Rechteck oder einer Polylinie, die an das bereits Gezeichnete fängt. Siehe [Mit dem Stift skizzieren und präzise Geometrie erhalten](topic:sketch-with-a-pen).
- **Ein Foto einer Skizze wird zur Zeichnung.** {{cmd:PHOTOSKETCH}} (`PSK`) findet das Papier in einem Foto, richtet die Perspektive gerade, wendet das Papierformat und den Maßstab an, die Sie angeben, und zeichnet die Stiftlinien auf einen Layer für jede Stiftfarbe nach. Beschriftungen werden nicht nachgezeichnet.
- **Nach Regeln bemaßen.** {{cmd:AUTODIM}} (`ADIM`) erstellt Ketten von Bemaßungen entlang der Seiten, die Sie wählen, eine Gesamtgröße, Öffnungsbreiten, Lochdurchmesser und mit `Grid` den Rasterabstand. Es wiederholt nie eine Bemaßung, die schon da ist.
- **Verschieben Sie eine Rasterlinie, und der Satz folgt.** {{cmd:GRIDMOVE}} (`GM`): Wände, die an der Rasterlinie enden, strecken sich mit ihr, Wände entlang ihr, Stützen, ihre Blase und ihr Kennzeichen wandern mit, und Bemaßungen darauf messen den neuen Abstand. Ein Rückgängig-Schritt.

**Blätter, Details und Kennzeichen**

- **Blätter, die sich selbst anordnen.** {{cmd:AUTOSHEET}} nimmt Ihre benannten Ansichten (oder die getrennten Teile des Modells), wählt ein Papierformat und einen üblichen Maßstab und setzt die Ansichten auf neue Blätter mit Schriftfeld und einer Beschriftung aus Name und Maßstab. Alles bleibt bearbeitbar. Siehe [Blätter für mich anordnen lassen](topic:lay-out-sheets-for-me).
- **Die Details Ihrer Firma, angeboten, während Sie zeichnen.** {{cmd:DETAILS}} (`DET`) bewahrt Ihre eigenen Detailblöcke auf. Wenn das, was Sie wählen, nach den Wörtern auf seinen Layern, Blocknamen und Notizen zu einem passt, sagt die Statusleiste es; wählen Sie es und setzen Sie es. {{cmd:DETAILS}} › Teilen legt Ihre Liste in Ihren Dokumente-Ordner und holt herein, was Ihr Team hinzugefügt hat. Die Einstellungen schalten die Angebote aus.
- **Kennzeichen auf Blöcken.** {{cmd:TAGS}} definiert ein Kennzeichen (seine Art, die Werte, die es annehmen darf, die Blöcke, für die es gilt), setzt es auf die gewählten Blockreferenzen und listet sie als Tabelle, die Sie als CSV speichern können. Die Definitionen werden in der DWG gehalten. Siehe [Kennzeichen](topic:tags).
- **Zeichnungsgrenzen.** {{cmd:LIMITS}} setzt ein Rechteck für die Zeichnung: Das Raster füllt es aus, und Zoom Alles zeigt es. Die Grenzen erscheinen als Umriss und werden in DWG und DXF zusammen mit den Papiergrenzen gespeichert. Siehe [Zeichnungsgrenzen festlegen](topic:drawing-limits).

**Mit anderen Menschen und anderen Programmen arbeiten**

- **Ein Markup in eine Überarbeitung verwandeln.** {{cmd:REDLINE}} liest das Paket, das MarkupCraft schreibt, und listet jede Änderung auf. Nehmen Sie jede mit einer Notiz an oder lehnen Sie sie ab: Die angenommenen erhalten eine Revisionswolke und ein Revisionsprotokoll in einem Rückgängig-Schritt, und Sie speichern die Antwortdatei, die die Markups in MarkupCraft schließt. Siehe [Ein Markup in eine Überarbeitung verwandeln](topic:redline-to-revision).
- **Zeichnungen, die git und Fossil zusammenführen können.** Mit eingeschalteten {{ui:Zusammenführungsfreundliche Dateien}} unter {{ui:Einstellungen}} › {{ui:CadCraft}} bekommt jedes Objekt einen Schlüssel, der sich nie ändert (Dateien sind etwa 10 Prozent größer). `cadcraft merge base ours theirs` führt dann die Änderungen zweier Personen an einer DWG oder DXF Objekt für Objekt zusammen und meldet nur die Stellen, an denen zwei Personen dasselbe geändert haben. Siehe [Die Änderungen zweier Personen an einer Zeichnung zusammenführen](topic:merge-drawings).
- **Was sich geändert hat, in Worten.** Im Verlauf gibt Vergleichen eine klare Liste: wo sich Dinge geändert haben, wie groß die Stellen sind, was hinzugefügt, entfernt oder geändert wurde und der Text, der bearbeitet wurde. Siehe [Mit Worten sagen, was sich geändert hat](topic:changes-in-words).
- **Peilungen und Winkel.** Geben Sie eine Richtung als Peilung eines Vermessers wie N45°23'30"E ein oder in Grad, Minuten und Sekunden, überall, wo ein Winkel verlangt wird; AUNITS legt fest, wie Winkel angezeigt werden. Siehe [Peilungen und Winkel eingeben und anzeigen](topic:bearings-and-angles).
- **Ihre eigenen SHX-Schriften.** Geben Sie CadCraft einen Ordner mit SHX-Schriften, und Textstile, die sie benennen, werden in ihnen gezeichnet, auf dem Bildschirm und in Plots. Siehe [Text in Ihren eigenen SHX-Schriften zeichnen](topic:shx-fonts).
- **Ein Diagramm aus Text.** {{cmd:DIAGRAM}} liest ein Mermaid-Flussdiagramm, ein PlantUML-Komponentendiagramm, D2 oder eine Von-nach-Liste und zeichnet Blöcke und Verbinder, die Sie bearbeiten können. Siehe [Ein Diagramm aus Text zeichnen](topic:text-to-diagram).
- **OLE-Objekte in einer DWG.** {{cmd:OLELIST}} listet die OLE-Objekte auf, die eine DWG trägt und die CadCraft nicht selbst platzieren kann, und setzt eine Kopie eines Bildes dorthin, wo Sie es angeben. Siehe [Bilder](topic:pictures#objects-from-other-programs-ole).
- **Ihre Berechnungen bleiben bei der Zeichnung.** Berechnungsblätter und Konstruktionsbegründungen werden mit der Klassentabelle in der DWG gehalten.

**Zeichnen ohne Sehen**

- Schalten Sie {{ui:Zeichnen ohne Sehen}} unter {{ui:Einstellungen}} ein (oder tippen Sie {{cmd:ACCESS}} und antworten Sie mit `On`). CadCraft spricht jeden Befehl und jedes Ergebnis über Ihren Bildschirmleser, beschreibt die Zeichnung und was nahe am Cursor ist, lässt Sie den Cursor mit der Tastatur bewegen und Punkte wählen und spielt für jeden Fang und jeden Griff einen Ton. Wo Ihr Browser auf Ihrem Computer Sprache erkennen kann, können Befehle gesprochen werden. Siehe [Ohne Sehen zeichnen](topic:draft-without-sight).

**In jeder App**

- **Sprachen.** 54 Sprachen; zehn sind neu (Litauisch, Lettisch, Bosnisch, Marathi, Telugu, Albanisch, Afrikaans, Filipino, Swahili, Usbekisch). Sprachen außer Englisch sind maschinelle Entwürfe, bis eine Muttersprachlerin oder ein Muttersprachler sie liest.
- **Eingabegeräte.** Steuerung über Trackpad, Stift, 3D-Maus, Gamecontroller und MIDI.
- **Zeilen der Symbolleiste und das Eigenschaftsraster.** {{ui:Einstellungen}} › {{ui:Allgemein}} › {{ui:Zeilen der Symbolleiste}} bietet in den anderen Apps Umbrechen, 2 Zeilen oder 1 Zeile. CadCraft behält seine eigene Einstellung unter {{ui:Einstellungen}} › {{ui:CadCraft}} (siehe [Zeilen der Symbolleiste](topic:settings#toolbar-rows)). Das gemeinsame Eigenschaftsraster ist in drei anderen Apps, nicht in CadCraft.
- **Probleme, Live und Erweiterungen.** Ein gemeinsames Panel Probleme, das in jeder App warnt, eine Live-Ansicht, wer wo ist, in CadCraft Studio (siehe [An einer Zeichnung gemeinsam arbeiten](topic:work-live)), und eine Liste der Erweiterungen.
- **Ihre KI verbinden.** Eine Verbindung von CadCraft Studio zu allen acht Apps, mit einer Stufe je App von nur lesen, vorschlagen oder bearbeiten und einem Protokoll in einfachen Worten darüber, was der Assistent getan hat. CadCraft hat keine eigene KI, und Fragen in jeder App nutzt die KI, die Sie verbinden.

### Behoben in 0.8.1

- **Eigenschaften zeigten 150 statt 12'-6"** in Zeichnungen mit Fuß und Zoll. Felder, die die App selbst liest, behalten wieder ihren Text.
- **DWG-Dateien, deren Klassenabschnitt als falscher Typ gelesen wurde** (GitHub cadcraft#5), öffnen sich jetzt richtig.
- **Das Fadenkreuz erscheint nicht mehr hinter Pop-ups.**
- **Studio und die verpackten Ausgaben können die Sprache zur Laufzeit wechseln.** Vorher waren sie nur auf Englisch. Noch nicht auf jeder Plattform geprüft: Sagen Sie uns Bescheid, wenn die Sprache nicht wechselt.
- **Tablets im Hochformat** geben freie Rasterhöhe an die Zeichenfläche, und der Blattmodus startet bei 760 px oder weniger.
- **STRETCH mit einem kreuzenden Fenster und LIMITS** wurden bei Studio 0.8.0 gemeldet und waren im Web-Build von 0.8 schon richtig; das Installationsprogramm des Melders war älter. Studio 0.8.1 enthält sie.

### Noch nicht in dieser Version

- **0.8 und 0.8.1 sind nicht code-signiert.** Windows warnt möglicherweise (wählen Sie {{ui:Weitere Informationen}} und dann {{ui:Trotzdem ausführen}}); auf einem Mac klicken Sie CadCraft Studio mit der rechten Maustaste und wählen {{ui:Öffnen}}. Store-Ausgaben sind zurückgestellt, und der Build für iPad und iPhone wurde für 0.8.1 nicht neu erstellt.
- **Stiftskizzen und Fotos von Skizzen** wurden nur an erfundenen Fotos und mit einer Maus getestet, noch nicht mit einem echten Stift, einem Touchscreen oder einer Handskizze auf Papier.
- **Zeichnen ohne Sehen** wurde mit automatischen Prüfungen getestet, noch nicht mit einem Bildschirmleser oder einer blinden Testperson.
- **Das Teilen von Details** hatte keine Prüfung durch zwei Personen, und ein Team-Cloud-Plan-Ordner als Dokumente-Ordner ist nicht gebaut.
- **Zusammenführen** funktioniert für die DWG- und DXF-Dateien von CadCraft; für die Dateien der anderen Apps ist es nicht gebaut.
- **Rückgängig über Fenster hinweg:** CadCraft meldet jeden abgeschlossenen Schritt, aber Studio hat noch kein gemeinsames Rückgängig für alle Apps; jede App macht ihre eigenen Schritte rückgängig.
- **Die OLE-Objekte einer DWG** werden erhalten, aber nicht an ihrer Stelle gezeichnet.
- **Das Lesen von Plotstil-Tabellen (CTB-Dateien)** aus anderen Programmen ist gebaut, wurde aber noch nicht an einer Datei eines anderen Programms geprüft.
- **KI verbinden:** Die Ein-Klick-Verbindung in Studio, der gehostete Connector für KI im Browser, Ihr eigener API-Schlüssel in Studio und das veröffentlichte MCP-Paket werden in dieser Version nicht versprochen.

Zur Version davor siehe [Neuerungen in 0.7](topic:whats-new-0-7).
