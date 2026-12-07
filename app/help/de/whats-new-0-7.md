---
title: Neuerungen in 0.7 (früher)
summary: PDF-Unterlagen und PDF-Import, gescannte Zeichnungen mit automatischer Nachzeichnung, echte Splines mit SPLINE, SPLINEDIT und PEDIT, ein Maßstil-Manager, Text, der seine Formatierung behält, WBLOCK und eigene Maßstäbe, 3D-Volumenkörper aus anderen Programmen, das Registrieren von Scans, ein Laser-Panel, USD-Export, Verlauf und Drucken in CadCraft Studio, eine geführte erste Zeichnung, die Symbolleiste an jeder Seite oder in weniger Zeilen und mehr für KI-Assistenten.
keywords: neuerungen 0.7, früheres Release, Versionshinweise, Änderungsprotokoll, Änderungen, 0.7, Version, neue Funktionen, pdf, pdfattach, pdfimport, unterlage, scan, scanattach, scantrace, nachzeichnen, raster, rastersnap, spline, splinedit, pedit, dimstyle, dimedit, dimtedit, mtext, formatierung, wblock, scalelistedit, maßstabsliste, acis, 3d-volumenkörper, registerscans, scans registrieren, icp, e57, las, laser, grbl, g-code, usd, usdout, verlauf, versionen, vergleichen, drucken, drucker, png, svg, plotstil, linientyp, tour, spickzettel, befehlsübersicht, position der symbolleiste, zeilen der symbolleiste, toolbardock, regen, regenall, trackpad, wischen, codepage, kyrillisch, koreanisch, chinesisch, japanisch, elektrotechnik, rcd, p&id, pid, acad.lsp, acaddoc.lsp, support-ordner, assistenten, mcp, einheiten, portugiesisch
from: 1d6cefd0
---

Das hat sich in CadCraft 0.7 gegenüber 0.6 geändert. Vieles davon wurde auf Discord gewünscht. Die Liste ist nach Bereichen gruppiert, das Wichtigste zuerst.

## Neu

### PDFs und gescannte Zeichnungen

- **Eine PDF-Seite unter die Zeichnung legen.** {{cmd:PDFATTACH}} (`PDFATT`) setzt eine Seite in ihrer wahren Größe oder einem Maßstab, den Sie tippen. Sie können an ihren Linien fangen, sie verblassen lassen, sie schwarzweiß machen ({{cmd:PDFADJUST}}), sie beschneiden ({{cmd:PDFCLIP}}) und die eigenen Layer der PDF schalten ({{cmd:PDFLAYERS}}). Sie wird als Linien, Füllungen und Text geplottet, und eine DWG oder DXF 2000 behält sie als Verknüpfung zur Datei. Wenn Sie eine PDF mit {{ui:Öffnen}} öffnen, fragt CadCraft, ob sie angehängt oder importiert werden soll. Siehe [PDF-Unterlagen und PDF-Import](topic:pdf-underlay).
- **Eine PDF-Seite in Zeichenobjekte verwandeln.** {{cmd:PDFIMPORT}} (`PDFIM`) macht Linien, Polylinien, Kreise, Bögen, Volllinien-Schraffuren und Text auf Layern, die nach der PDF benannt sind, in wahrer Größe, einem getippten Maßstab oder skaliert aus zwei Punkten und einer wirklichen Strecke, in einem Rückgängig-Schritt. Siehe [Eine Seite importieren](topic:pdf-underlay#import-a-page).
- **Gescannte Zeichnungen.** {{cmd:SCANATTACH}} holt ein PNG, JPEG oder TIFF (eine Seite oder alle) oder eine PDF-Seite, die ein Bild ist. Dann skalieren Sie es aus zwei Punkten ({{cmd:SCANSCALE}}), richten es aus ({{cmd:SCANALIGN}}), richten es aus seinen eigenen langen Linien gerade ({{cmd:SCANDESKEW}}), machen es schwarzweiß und entfernen Flecken ({{cmd:SCANCLEAN}}), schneiden es zu und löschen Teile davon. Jeder Schritt ist ein Rückgängig-Schritt, und die Originaldatei bleibt erhalten. Siehe [Gescannte Zeichnungen und die Nachzeichnung](topic:scanned-drawings).
- **Einen Scan in Linien und Bögen nachzeichnen.** {{cmd:SCANTRACE}} zeichnet die Linien des Scans als Linien und Bögen auf einen neuen Layer, SCAN-TRACE, mit einer Toleranz, die Sie festlegen, und lässt Text und Schraffuren, wie sie sind. Der Bericht sagt, was erzeugt und was gelassen wurde; er ist keine Behauptung, dass das Ergebnis richtig ist: Prüfen Sie es anhand der Vorlage. {{cmd:RASTERSNAP}} lässt den Objektfang die Enden, Ecken und Kreuzungen des Scans finden. Nichts wird irgendwohin gesendet, und kein trainiertes Modell wird verwendet. Siehe [Die Nachzeichnung](topic:scanned-drawings#the-trace).

### Zeichnen und Bearbeiten

- **Echte Splines.** {{cmd:SPLINE}} (`SPL`) zeichnet eine Kurve durch Punkte oder aus Kontrollpunkten (Grad 1 bis 5), mit Endtangenten; {{cmd:SPLINEDIT}} (`SPE`) verschiebt, fügt hinzu und löscht Anpassungs- oder Kontrollpunkte, setzt Gewichte, öffnet, schließt, kehrt um oder verwandelt eine Spline in eine Polylinie. Splines aus DWG- und DXF-Dateien öffnen sich als Splines, und DWG und DXF 2000 speichern sie als Splines. Siehe [Splines und Polylinien](topic:splines).
- **PEDIT.** {{cmd:PEDIT}} (`PE`) schließt und öffnet Polylinien, verbindet Linien und Bögen mit ihnen, setzt eine einzige Breite, passt eine Kurve durch die Scheitelpunkte oder eine Spline entlang ihnen an und nimmt sie mit Glätten aufheben zurück, kehrt um und bearbeitet mehrere auf einmal. Siehe [Eine Polylinie bearbeiten](topic:splines#edit-a-polyline).
- **WBLOCK.** {{cmd:WBLOCK}} (`W`) schreibt einen Block, einige Objekte oder die ganze Zeichnung in eine neue DWG oder DXF, die nur die Layer, Stile und Blöcke enthält, die sie verwenden. Siehe [Einen Block oder Objekte in eine eigene Datei schreiben](topic:blocks#write-a-block-or-objects-to-a-file-of-their-own).
- **REGEN und REGENALL.** {{cmd:REGEN}} (`RE`) zeichnet den Tab, auf dem Sie sind, aus der Zeichnung neu, {{cmd:REGENALL}} (`REA`) jeden Tab, jedes Teilfenster und jede offene Zeichnung. Siehe [REGEN und REGENALL](topic:commands#regen-and-regenall).

### Text und Bemaßungen

- **Text behält seine Formatierung.** Absatztext aus anderen Programmen behält seine Farben je Wort, fett und kursiv, Unterstreichung, gestapelte Brüche und Höhen: Sie werden auf dem Bildschirm und in PDFs gezeichnet, bleiben erhalten, wenn Sie die Wörter ändern, und werden zurückgespeichert. Siehe [Formatierung in Absatztext aus anderen Programmen](topic:text#formatting-inside-paragraph-text-from-other-programs).
- **Ein Maßstil-Manager.** {{cmd:DIMSTYLE}} (`D`) erstellt, ändert, vergleicht und wendet benannte Bemaßungsstile an; das Ändern eines Stils ändert jede Bemaßung, die ihn verwendet. {{cmd:DIMEDIT}} (`DED`) setzt Text zurück, tippt neuen Text, dreht ihn oder neigt die Maßhilfslinien; {{cmd:DIMTEDIT}} verschiebt den Text nach links, rechts oder in die Mitte. Siehe [Benannte Bemaßungsstile](topic:dimension-settings#named-dimension-styles).
- **Eigene Maßstäbe.** {{cmd:SCALELISTEDIT}} (`SCALELIST`) fügt Maßstäbe wie 1:75 zu den Listen der Ansichtsfenster- und Plotmaßstäbe hinzu; sie werden in der Zeichnung gespeichert (DWG und DXF 2000), und eine Zeichnung aus einem anderen Programm bringt ihre eigene Liste mit. Siehe [Maßstäbe](topic:units-papers-scales#scales).
- **Text in anderen Schriftsystemen.** DXF-Dateien in kyrillischer, koreanischer, chinesischer, japanischer oder vietnamesischer Codepage öffnen sich jetzt mit ihrem Text, und chinesischer, japanischer und koreanischer Text wird in PDFs gedruckt (der Plot holt beim ersten Bedarf eine größere Schrift). Siehe [Schrift](topic:text#font).

### Plotten und Drucken

- **Mehr in Plotstil-Tabellen.** Für jede Farbe kann eine Tabelle jetzt auch einen Linientyp, das Linienende und die Linienverbindung festlegen sowie einen Füllstil, der volle Füllungen als Schraffurlinien druckt; die Tabelle hat ihre eigene Liste von Linienstärken und einen Linientyp-Maßstab. Siehe [Plotstil-Tabellen](topic:plot-pdf#plot-style-tables).
- **Drucken sowie PNG- und SVG-Dateien.** Der Dialog Plotten hat {{ui:Drucken…}}, {{ui:PNG herunterladen}} (300 dpi) und {{ui:SVG herunterladen}}. In CadCraft Studio listet er die Drucker des Computers, ihr Papier und die Anzahl der Kopien. Siehe [Drucken](topic:plot-pdf#print) und [Bild- und SVG-Dateien](topic:plot-pdf#picture-and-svg-files).

### 3D und Punktwolken

- **3D-Volumenkörper aus anderen Programmen.** Volumenkörper, Regionen und Körper im Modellbereich einer Zeichnung werden auf dem 3D-Tab angezeigt, nur lesbar, und das Speichern als DWG schreibt sie unverändert zurück. Flächen auf Oberflächen, die CadCraft noch nicht zeichnet, werden aufgelistet, nicht geraten. Siehe [Volumenkörper aus anderen Programmen](topic:3d-solids#solids-from-other-programs).
- **Mehrere Scans registrieren.** {{cmd:REGISTERSCANS}} (`REGSCAN`) setzt Scans, die von verschiedenen Standorten aufgenommen wurden, in einen gemeinsamen Rahmen, über Punktpaare oder getippte Zielkoordinaten, verfeinert sie mit ICP, speichert die Registrierung als kleine Projektdatei und schreibt die registrierte Wolke als eine LAS- oder E57-Datei. Siehe [Mehrere Scans zu einem registrieren](topic:register-scans).
- **USD-Export.** {{cmd:USDOUT}} oder {{cmd:EXPORT3D}} › {{ui:USD}} schreibt die Volumenkörper des 3D-Tabs als `.usda`, `.usdc` oder `.usdz`. Siehe [Das 3D-Modell als USD exportieren](topic:usd).
- **Berechnungen auf dem 3D-Tab.** Wo die Werkzeuge des 3D-Tabs eine Strecke verlangen, können Sie eine Berechnung eintippen, wie in der Befehlszeile. Siehe [Rechnen in einem getippten Wert](topic:coordinate-entry#arithmetic-in-a-typed-value).

### Herstellen

- **Eine Zeichnung an einen Laser schicken.** {{cmd:LASER}} oder {{ui:Ansicht}} › {{ui:Mehr}} › {{ui:Laser…}} öffnet ein Panel über der Zeichnung: Jeder Layer schneidet, ritzt, graviert Linien, füllt Formen, graviert ein Bild oder wird nicht gesendet, mit seiner Leistung, Geschwindigkeit und Durchgängen. Die Vorschau folgt Ihren Änderungen, {{ui:G-Code speichern…}} schreibt GRBL-G-Code für den Lasermodus, und in Chrome oder Edge kann das Panel den Auftrag umrahmen und über USB senden. Die Einstellungen werden in der Zeichnung gespeichert (DWG und DXF). Siehe [Eine Zeichnung an einen Laser senden](topic:laser-cutting).
- **Installationssymbole für Gebäude in der Erweiterung Elektrotechnik.** Daten-, Telefon- und TV-Dosen, Schlüssel- und Zeitschalter, ein Thermostat, Notausgangsschild, Melder, Druckknopfmelder und Signalgeber, ein Lüfter, Warmwasserbereiter, Herd, Ladepunkt für Elektrofahrzeuge, Energiezähler und Unterverteilung sowie RCD- und RCBO-Symbole. Ein Stromkreis kann einen RCD tragen, der Verteilerplan hat eine RCD-Spalte, und die Prüfungen benennen Steckdosenstromkreise ohne RCD von 30 mA oder weniger. Es ist eine Planungshilfe, keine Normprüfung.
- **Eine Erweiterung für R&I-Fließbilder.** R&I zeichnet Prozessdiagramme: Symbole mit Anschlusspunkten, Prozess- und Signalleitungen, Kennzeichen, Leitungsnummern, Listen für Leitungen, Apparate, Instrumente und Armaturen (CSV oder eine Arbeitsmappe) sowie Prüfungen. Sie wird mit CadCraft mitgeliefert und ist ausgeschaltet, bis Sie sie unter {{ui:Einstellungen}} › {{ui:Allgemein}} › {{ui:Erweiterungen}} einschalten. Sie ist eine Zeichenhilfe, keine technische Freigabe, und ihre Wörter sind vorerst nur auf Englisch.

### Erste Schritte und Bildschirm

- **Eine geführte erste Zeichnung.** {{cmd:TOUR}} (oder {{ui:Rundgang starten}} auf der Startkarte) führt Sie in sechs Schritten durch die echte Zeichnung: eine Linie, ein Kreis, ein Verschieben, ein Stutzen, ein Löschen und eine Bemaßung. Sie startet von selbst, wenn CadCraft zum ersten Mal ohne Inhalt öffnet. Siehe [Lieber geführt?](topic:getting-started#prefer-to-be-guided)
- **Ein Spickzettel und eine Befehlsübersicht.** Der [Spickzettel](topic:cheat-sheet) hat die 40 häufigsten Befehle auf einer Seite, auch als PDF zum Ausdrucken, und die [Befehlsübersicht](topic:command-map) listet die Befehle mit ihren Kurzformen von A bis Z.
- **Die Symbolleiste an jeder Seite.** {{ui:Einstellungen}} › {{ui:CadCraft}} › {{ui:Position der Symbolleiste}}: oben (wie bisher), unten, links oder rechts, oder tippen Sie {{cmd:TOOLBARDOCK}}. Siehe [Position der Symbolleiste](topic:settings#toolbar-position).
- **Zeilen der Symbolleiste.** {{ui:Einstellungen}} › {{ui:CadCraft}} › {{ui:Zeilen der Symbolleiste}}: umbrechen, um zu passen, 2 Zeilen oder 1 Zeile, für die Symbolleiste von CadCraft und die Stile Zeichnen klassisch und Menüband. {{key:Shift+Ctrl+F1}} schaltet sie durch, {{key:Ctrl+F1}} durch das, was die Schaltflächen zeigen, und {{cmd:TOOLBARROWS}} und {{cmd:TOOLBAR}} setzen sie. Der Starthinweis hat eine Schaltfläche zum Schließen. Dank an GJoe2, der dies als Pull Request eingereicht hat. Siehe [Zeilen der Symbolleiste](topic:settings#toolbar-rows).

### In CadCraft Studio

- **Verlauf.** {{cmd:HISTORY}} (`HIST`) oder {{ui:Ansicht}} › {{ui:Mehr}} › {{ui:Verlauf…}}: die Kopien, die Studio behält, wenn Sie eine Zeichnung öffnen und speichern, und die Cloud-Versionen der Zeichnung, wenn Sie sie aus der Cloud geöffnet haben. Öffnen oder wiederherstellen Sie eine oder vergleichen Sie zwei, wobei hinzugefügt, entfernt und geändert farbig gezeigt wird. Siehe [Verlauf](topic:history).
- **acad.lsp und acaddoc.lsp.** Wählen Sie einen Support-Ordner in {{cmd:APPLOAD}}: Diese beiden Dateien werden geladen, wenn CadCraft startet (acaddoc.lsp erneut für jeden neuen Zeichnungs-Tab), und `S::STARTUP` läuft danach. Siehe [Anwendungen laden](topic:load-applications#load-acadlsp-and-acaddoclsp-from-a-support-folder-studio).
- **Das Dialogfeld Plotten in eigenem Fenster.** Eine Schaltfläche in seiner Titelleiste verschiebt es in ein Fenster, das Sie auf einen anderen Monitor legen können. Siehe [Einen Dialog verschieben](common:arrange-panels#move-a-dialog).

### Für KI-Assistenten

- **Dateien über ihren Namen, in Ordnern Ihrer Wahl.** In CadCraft Studio kann ein Assistent Dateien über ihren Namen öffnen, speichern und plotten und einem Befehl die Datei geben, die er verlangt (INSERT aus einer Datei, der Export von COUNT, SAVEAS, PLOT), aber nur innerhalb der Ordner, die Sie unter {{ui:Einstellungen}} › {{ui:CadCraft}} › {{ui:Assistenten}} › {{ui:Ordner, die er verwenden darf}} hinzufügen. Siehe [Dateien in Ordnern Ihrer Wahl verwenden lassen](topic:use-with-ai-assistants#let-it-use-files-in-folders-you-choose).
- **Weniger Aufrufe.** Ein Assistent kann eine ganze Befehlszeile in einem Zug tippen, einen Befehl zwischen seinen Aufrufen offen halten, Objekte nach Typ und Layer zählen, ohne sie aufzulisten, und einen Block mit seinen Attributwerten in einem Schritt setzen.
- **Ohne Fenster.** Die Befehlszeile `cadcraft` schreibt SVG-Plots und konvertiert, plottet, prüft oder beschreibt viele Dateien auf einmal. Das MCP-Paket ist noch nicht veröffentlicht. Siehe [Mit Dateien arbeiten, ohne CadCraft zu öffnen](topic:use-with-ai-assistants#work-on-files-without-opening-cadcraft).

## Geändert

- **Ein Trackpad verschiebt.** Bewegen Sie zwei Finger auf einem Trackpad, und die 2D-Ansicht folgt ihnen; Auseinander- und Zusammenziehen sowie das Mausrad zoomen. Siehe [Maus, Trackpad und Touch](topic:mouse-trackpad-touch).
- **OLE-Objekte bleiben erhalten.** Eingebettete Objekte einer DXF erscheinen als ihr Bild oder als beschriftete Umrandung und werden von DXF 2000 zurückgeschrieben. Die einer DWG bleiben erhalten und werden beim Speichern als DWG zurückgeschrieben, aber noch nicht angezeigt. Früher gingen sie beim Speichern verloren. Siehe [Objekte aus anderen Programmen (OLE)](topic:pictures#objects-from-other-programs-ole).
- **Die Einheiten einer neuen Zeichnung** folgen der Einheit, die Sie unter {{ui:Einstellungen}} › {{ui:Allgemein}} › {{ui:Einheiten}} markieren.

## Behoben

- Blätter, die leer öffneten oder ein Ansichtsfenster verloren und statt dessen das ganze Modell zeigten, öffnen sich jetzt mit ihren echten Ansichtsfenstern. Ein Blatt ohne Verbindung zu seinem Inhalt bleibt erhalten, und der Bericht beim Öffnen sagt es.
- DXF-Dateien in älteren Codepages zeigten verstümmelten kyrillischen und koreanischen Text. Sie werden jetzt richtig gelesen.
- Absatztext aus anderen Programmen verlor seine Formatierung beim Öffnen und wurde ungeformt zurückgespeichert.

## In jeder App

- **Einheiten.** {{ui:Einstellungen}} › {{ui:Allgemein}} › {{ui:Einheiten}} hat je eine Liste für Länge, Fläche, Volumen, Winkel und Steigung mit den genauen Größen, die die Definitionen der Einheiten geben (das US-Survey-Fuß ist eine eigene Einheit). Schalten Sie Einheiten aus, die Sie nie verwenden, und sie verschwinden aus den Listen; markieren Sie eine, und neue Arbeit beginnt darin. Eine Datei behält immer ihre eigene Einheit. In CadCraft setzt die Markierung die Einheiten einer neuen Zeichnung, wenn es eine Einheit ist, die eine Zeichnung tragen kann; das eigene Feld {{ui:Einheiten}} von CadCraft folgt den Schaltern noch nicht. Hat eine Zeichnung einmal Einheiten, kann eine Länge, die Sie tippen, jede Einheitenmarke tragen. Siehe [Einheiten, getippte Werte und die Einheitenlisten](common:unit-lists).
- **Ein dichteres Layout und Panels, die sich aufräumen.** {{ui:Einstellungen}} › {{ui:Allgemein}} › {{ui:Layoutdichte}} › {{ui:Kompakt}} passt mehr auf den Bildschirm (Touchscreens und Telefone behalten ihre großen Schaltflächen). Jedes Seitenpanel hat eine schmale Titelleiste: Ziehen Sie sie, um das Panel anzudocken oder schweben zu lassen, legen Sie es auf die Leiste eines anderen Panels, um einen Rahmen als Tabs zu teilen, heften Sie es an, damit es zum Rand gleitet, oder verstecken Sie es und holen Sie es vom Rand zurück. Siehe [Panels anordnen](common:arrange-panels#make-the-layout-denser).
- **Dialoge lassen sich verschieben.** Ziehen Sie einen Dialog an seiner Titelleiste aus dem Weg der Zeichnung; er kommt dorthin zurück, wo Sie ihn gelassen haben. Ein Doppelklick auf die Titelleiste zentriert ihn wieder. Siehe [Einen Dialog verschieben](common:arrange-panels#move-a-dialog).
- **Rezepte für KI-Assistenten.** Zehn ausgearbeitete Anfragen für Ihren eigenen Assistenten (eine Zeichnung aufräumen, eine Reihe plotten, Zeichnungen prüfen, einem Modell Fragen stellen, eine Mengenermittlung summieren, eine Teilvariante ausprobieren …), jede mit den Werkzeugen, die sie aufruft, und den nötigen Berechtigungen, und jede von unseren Tests wiederholt. Die Apps enthalten keine KI. Siehe [Rezepte für KI-Assistenten](common:assistants-recipes).
- **Sprachen.** **Português (Portugal)** ist neu unter {{ui:Einstellungen}} › {{ui:Allgemein}} › {{ui:Sprache}}. Sie, **Português (Brasil)**, **Español (México)** und **Bahasa Indonesia** haben jetzt jedes Wort der Apps, als Entwürfe, die noch kein Muttersprachler geprüft hat. Die Hilfethemen sind auf Englisch.
- **CadCraft Studio** sagt, warum eine Update-Prüfung fehlschlug (noch keine Datei für Ihr System, kein Netzwerk, eine ungültige Signatur), statt nur „Fertig“ zu sagen, und bringt eine Karte „Was ist neu“, die Sie geschlossen haben, nicht zurück, bis eine neuere Version erscheint.

## Noch nicht in dieser Version

- **0.7 ist nicht code-signiert.** Die Signierung und das Microsoft-Store-Paket wurden auf 0.8 verschoben, weil die Zertifikatsprüfung noch nicht durch ist. Prüfen Sie die SHA-256-Summe neben jeder Datei auf getcadcraft.com/download. Unter Windows wählen Sie bei einer Warnung von SmartScreen {{ui:Weitere Informationen}} und dann {{ui:Trotzdem ausführen}}. Auf einem Mac klicken Sie beim ersten Mal CadCraft Studio mit der rechten Maustaste und wählen {{ui:Öffnen}}. CadCraft Studio ist noch nicht in einem App-Store, und es gibt noch keine Version für iPad oder iPhone.
- Der Winkel- und Steigungsliste in {{ui:Einheiten}} werden gespeichert, aber noch kein Feld liest sie.
- Die OLE-Objekte einer DWG bleiben erhalten, werden aber nicht angezeigt, und Metafile-Bilder innerhalb von OLE-Objekten werden nicht gezeichnet.
- Das Lesen von Plotstil-Tabellen (CTB-Dateien) aus anderen Programmen wartet auf eine Beispieldatei.
- Ältere asiatische Texte, die als `\M+`-Codes geschrieben sind, werden gelesen, sind aber noch nicht an einer Datei eines anderen Programms geprüft.
- PDF-Unterlagen: Bilder innerhalb der Seite werden auf dem Bildschirm gezeigt, aber nicht geplottet, ein Plot eines Assistenten lässt die Unterlagen weg, und wie andere Programme den gespeicherten Ausschnitt und Maßstab lesen, ist in ihnen nicht geprüft.
- Verlauf: CadCraft sendet seine Speicherungen noch nicht in die Cloud, daher sind die Cloud-Versionen die, die von anderen Geräten und dem Web gespeichert wurden. Der Verlauf gibt es nur in CadCraft Studio.
- Ob Studio den Support-Ordner acad.lsp nach einem Neustart behält, ist noch nicht geprüft; fragt es danach, wählen Sie den Ordner in APPLOAD erneut.
- Das Laser-Panel wurde noch nicht an einem echten Laser ausprobiert: Testen Sie jede Einstellung an Abfallmaterial. CadCraft Studio hat kein Web Serial, daher speichert das Panel in Studio nur G-Code.
- Das Registrieren von Scans wurde an erfundenen Scans getestet, noch nicht an einem echten Satz eines Scanners.
- Zwei-Finger-Verschieben wurde mit simulierten Trackpad-Ereignissen getestet, noch nicht an einem echten Trackpad.
- {{cmd:PEDIT}} hat keine Option Scheitelpunkt bearbeiten (verwenden Sie Griffe oder die Eigenschaften). Versetzen, Stutzen, Dehnen, Abrunden, Trennen und Verbinden nehmen noch keine Splines; die Höhe (Z) einer Spline wird nicht erhalten.
- Neuer Absatztext kann noch keine Formatierungscodes bekommen, und SVG-Plots zeigen formatierten Text in einer Farbe.
- Die Option „Ganze Zeichnung“ von WBLOCK schreibt nur das Modell, nicht die Blätter. Der aktuelle Bemaßungsstil wird nicht in der Datei gespeichert: Eine Zeichnung öffnet sich mit Standard als aktuell.
- Die Menüband-Stile haben noch keine Listen für Layer, Farbe oder Linientyp: Verwenden Sie das Panel {{ui:Layer}} und {{ui:Eigenschaften}}.
- Punktwolken werden noch nicht in der Zeichnung gespeichert oder geplottet, und E57-Dateien öffnen sich mit bis zu 6 Millionen Punkten und 512 MB.
- Die von CadCraft gespeicherten DWG-Dateien wurden noch nicht in AutoCAD selbst geprüft.

Alles Übrige steht unter [Noch nicht gebaut](topic:not-built-yet).
