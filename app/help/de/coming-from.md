---
title: Umstieg von anderer CAD-Software
summary: Wie vertraute Befehle, Tasten und Gewohnheiten auf CadCraft abgebildet werden und welche Unterschiede erfahrene Zeichner stolpern lassen.
keywords: Umstieg, Unterschiede, migrieren, Gewohnheiten, Aliasse, dynamische Eingabe, pickfirst, pickadd, qsave, saveas, speichern unter, mtext, ctb, Polarspur, xref, Tastenkürzel, vertraut, copyclip, pasteclip, pasteorig, copybase, Zwischenablage
from: 3f3a60fc
---

Wenn Sie AutoCAD oder ein Programm mit demselben Modell kennen, funktioniert das meiste hier auch: die Befehlszeile, Aliasse wie `L`, `C`, `TR` und `O`, Enter oder Leertaste zum Wiederholen, Fenster- und Kreuzauswahl, Objektfang auf F3, Ortho auf F8, der Modellbereich mit Layouts und Ansichtsfenstern. Diese Seite listet auf, was direkt übernommen wird, und dann die Unterschiede, die Leute stolpern lassen. Lesen Sie die zweite Hälfte auch dann, wenn Sie die erste nur überfliegen.

## Was direkt übernommen wird

| Gewohnheit | In CadCraft |
|---|---|
| `L`, `PL`, `C`, `A`, `REC`, `POL`, `EL`, `PO`, `T`, `DT` | Gleiche Befehle, gleiche Aliasse |
| `M`, `CO`, `RO`, `SC`, `MI`, `O`, `TR`, `EX`, `F`, `X`, `E` | Gleich |
| `DLI`, `DAL`, `DAN`, `DRA`, `DDI`, `DCO`, `DBA` | Gleiche Bemaßungsbefehle |
| `DIMSCALE`, `DIMTXT`, `DIMASZ`, `DIMDEC`, `DIMGAP`, `DIMEXE`, `DIMEXO` in der Befehlszeile eingegeben | Gleich, für neue Bemaßungen |
| `B` zum Erstellen eines Blocks, `I` zum Einfügen, `PU` zum Bereinigen | Gleich (Bereinigen entfernt nur ungenutzte Blöcke) |
| `LAYOUT`, `MV`, `PLOT`, `DI`, `ID`, `LI`, `Z` dann `E` oder `W` | Gleich |
| `_LINE` oder `-LAYER` aus einem Skript oder einer Gewohnheit eingeben | Das führende `_`, `-`, `.` oder `'` wird ignoriert |
| Enter oder Leertaste bei einer leeren Eingabe | Wiederholt den letzten Befehl, gleich |
| Esc bricht ab; Esc noch einmal hebt die Auswahl auf | Gleich |
| `@dx,dy`, `@d<a`, eingegebene Winkel gegen den Uhrzeigersinn ab Osten | Gleich |
| Fenster von links nach rechts, Kreuzen von rechts nach links, Klick-Klick; Drücken und Ziehen für ein Lasso, Leertaste wechselt zwischen Fenster / Kreuzen / Zaun (LASSOMODE) | Gleich |
| Erst wählen, dann den Befehl (Substantiv-Verb) | Gleich; ein beendeter Befehl hebt die Auswahl auf |
| `ALL` und `L` bei Objekte wählen | Gleich |
| Shift+Klick entfernt aus der Auswahl | Gleich. Einstellungen können einen Klick stattdessen die Auswahl ersetzen lassen, wie PICKADD 0: siehe [CadCraft-Einstellungen](topic:settings) |
| Ctrl+C, Ctrl+X, Ctrl+V, Ctrl+Shift+V (COPYCLIP, CUTCLIP, PASTECLIP, PASTEORIG), COPYBASE | Gleiche Befehle und Tasten; Einfügen platziert die Kopie an ihrer unteren linken Ecke, wie PASTECLIP es tut |
| F3 Objektfang, F7 Raster, F8 Ortho | Gleiche Tasten |
| Doppelklick aufs Mausrad zum Zoomen auf Grenzen | Gleich |
| Gespiegelter Text bleibt lesbar | Gleich (wie bei MIRRTEXT 0) |
| Ctrl+Z, Ctrl+Y, Ctrl+S, Ctrl+O, Ctrl+P, Ctrl+A | Gleich; auf einem Mac funktioniert auch Cmd |

Die [Befehlsreferenz](topic:commands) listet jeden Befehl und jeden Alias.

:::tip
Wenn Ihnen das Menüband von AutoCAD gefällt, wählen Sie den Menüstil {{ui:Klassisches Zeichnen}} in {{ui:Einstellungen}} › {{ui:CadCraft}} › {{ui:Menüs, Tasten und Maus}}: die Registerkarten Start, Einfügen, Beschriften, Parametrisch, Ansicht, Verwalten und Ausgabe über derselben Befehlszeile; die mittlere Taste schwenkt, und ein Rechtsklick ist Enter. Siehe [Menüs, Tasten und Maus](topic:menus-keys-and-mouse).
:::

Die [Befehlskarte](topic:command-map) listet jeden Befehl von CadCraft mit seinen Kurznamen, und der [Spickzettel](topic:cheat-sheet) die 40, die Sie am häufigsten brauchen (auch als einseitiges PDF).

## Unterschiede, die Leute stolpern lassen

### Eingegebene Punkte sind absolut

Mit eingeschalteter dynamischer Eingabe behandelt das andere Programm ein eingegebenes `100,0` als zweiten Punkt als relativ. **Die Befehlszeile von CadCraft tut das nicht:** dort wird `x,y` immer vom Ursprung aus gemessen. Mit {{ui:DYN}} ({{key:F12}}) eingeschaltet verwenden Sie stattdessen dessen Felder: Abstand, {{key:Tab}}, Winkel. Verwenden Sie `@100,0` für „100 rechts vom letzten Punkt“, oder bewegen Sie das Fadenkreuz in die richtige Richtung und geben eine nackte `100` ein.

### Umschalt überspringt Fänge; er schaltet nicht Ortho ein

Halten Sie beim Klicken Shift, werden Objektfänge für diesen Klick ignoriert. Es schaltet Ortho nicht vorübergehend um. Verwenden Sie F8 oder die Schaltfläche {{ui:Ortho}}.

### Rechtsklick ist immer Enter

Es gibt kein Rechtsklickmenü. Ein Rechtsklick in der Zeichnung ist Enter: Er beendet einen Befehl, schließt eine Auswahl ab oder wiederholt den letzten Befehl. Während eines Griffverschiebens oder eines Auswahlfensters bricht er stattdessen ab. Ziehen Sie mit der rechten Taste, um zu verschieben (Pan).

### Keine Leertaste zum Schwenken

Die Leertaste ist Enter, daher schwenkt das Halten der Leertaste mit Ziehen nicht. Verschieben (Pan) Sie mit der mittleren oder rechten Taste, oder zoomen Sie mit dem Mausrad heraus und wieder hinein an einer anderen Stelle.

### Stutzen und Dehnen

Stutzen und Dehnen beginnen im Schnellmodus: Jedes sichtbare Objekt ist eine Schneidekante oder Begrenzung, das Stück unter dem Zeiger zeigt, was entfernt wird, ein gezogener Pfad stutzt jedes Stück, das er kreuzt, und ein Objekt, das nichts kreuzt, wird gelöscht. {{key:Shift}} wechselt zwischen Stutzen und Dehnen. `O` wechselt in den Standardmodus (zuerst die Kanten wählen), `F` und `C` sind Zaun und Kreuzen, `E` ist EDGEMODE, `R` löscht. Es gibt keine Option `P` (Projizieren): CadCraft stutzt in der Ebene der Zeichnung.

### Abrunden und Fasen

{{cmd:FILLET}} und {{cmd:CHAMFER}} nehmen die Optionen, die Sie kennen: Rückgängig (U), Polylinie, Radius (oder Abstand (D), Winkel (A) und Methode (E)), Stutzen (T) und Mehrfach, und {{key:Shift}}+Klick für eine scharfe Ecke. Eine Verrundung zwischen einer Polylinie und einer Linie fügt den Bogen als eigenes Objekt hinzu, statt ihn zur Polylinie zu verbinden, und Polylinienecken neben einem Bogensegment bleiben, wie sie sind.

### Absatztext und einzeiliger Text

`T`, `MT` und `MTEXT` sind Absatztext, direkt an der Stelle eingegeben, mit Breite, Zeilenabstand und Ausrichtung; `DT` und `DTEXT` sind einzeiliger Text, wie Sie ihn kennen. Es gibt keine Textstile oder Spalten, und Sie können noch keine Formatierung im Text eingeben (fett, gestapelte Brüche). Formatierung, die aus einer Datei kommt, bleibt erhalten, wird gezeichnet und gespeichert (siehe [Text und Beschriftungen hinzufügen](topic:text#formatting-inside-paragraph-text-from-other-programs)). Alles wird in einer Helvetica-ähnlichen Schrift gezeichnet.

### Speichern heißt „Kopie herunterladen“

{{key:Mod+S}}, `SAVE` und `QSAVE` laden eine Kopie im Format der Zeichnung herunter: eine DWG, die Sie geöffnet haben, wird als DWG gespeichert, eine DXF als DXF. Im Browser wird nichts an Ort und Stelle überschrieben, und geöffnete Dateien werden nie verändert. In CadCraft Studio schreibt {{key:Mod+S}} zurück in die Datei, die Sie geöffnet haben.

`SAVEAS` ({{key:Mod+Shift+S}}) ist ein kleines Dialogfeld, kein Dateibrowser: Wählen Sie {{ui:DWG}} (mit seiner {{ui:Version}}, AutoCAD 2000 bis 2018), {{ui:DXF R12}} oder {{ui:DXF 2000}} (Versionen 2000 bis 2018, Text oder binär) und klicken Sie auf {{ui:Speichern}}. Der Browser entscheidet, wohin der Download geht. `DXFOUT` lädt immer DXF R12 herunter.

Eine geöffnete DWG wird in der Version gespeichert, in der sie kam; eine neue Zeichnung wird im AutoCAD-2000-Format gespeichert, sofern Sie nichts anderes wählen. Blätter, Bemaßungen und Schraffurmuster bleiben erhalten. Siehe [Dateien: was sich öffnen und speichern lässt](topic:files#saving).

### Layer: einfacher

- Jede Layeränderung (ein, frieren, sperren, Farbe, Plotten, Linientyp, Linienstärke, aktueller Layer) ist ein Rückgängig-Schritt.
- Aus und Frieren haben in CadCraft dieselbe Wirkung.
- Layer, die eine Zeichnung in einem Ansichtsfenster friert, bleiben dort gefroren: auf dem Bildschirm, in Plots und beim Speichern als DWG oder DXF.
- Ein Ansichtsfenster, das einen Layer in seiner eigenen Farbe, seinem Linientyp, seiner Linienstärke oder Transparenz zeigt, behält das auf dem Bildschirm, in Plots und in einer gespeicherten DWG bei (DXF behält die eigenen Einstellungen des Layers; das Speichern sagt es). Das pro Ansichtsfenster zu ändern ist noch nicht umgesetzt.
- Der Layer-Manager {{cmd:LAYER}} listet jeden Layer mit seinen Schaltern, und {{cmd:LAYERSTATE}} speichert und stellt Layerzustände wieder her; {{cmd:RENAME}}, {{cmd:LAYMRG}} und {{cmd:LAYDEL}} benennen Layer um, führen sie zusammen und löschen sie. Linientypen und Linienstärken werden im rechten Bereich eingestellt (siehe [Linienstärken und Linientypen](topic:units-papers-scales#line-weights-and-linetypes)); {{cmd:LAYISO}}, {{cmd:LAYOFF}}, {{cmd:LAYFRZ}} und {{cmd:LAYMCUR}} arbeiten durch Anklicken; {{cmd:LAYWALK}} geht die Layer einzeln durch.
- Beim Speichern als DXF R12 werden Layernamen in Großbuchstaben geschrieben. Eine DWG behält sie, wie Sie sie eingegeben haben.

### Bemaßungsstile

`DIMSTYLE` öffnet einen Manager für benannte Stile (neu, ändern, aktuell setzen, vergleichen, anwenden). `DIMSCALE` und die anderen Einstellungen ändern weiterhin, was neue Bemaßungen verwenden, und jede Bemaßung behält ihre eigenen Maße, die Sie auch im Bereich {{ui:Eigenschaften}} ändern können. Der aktuelle Stil wird nicht in der Datei gespeichert. Bemaßungen folgen dem Längenformat der Zeichnung (dezimal, oder Fuß und Zoll mit {{cmd:UNITS}}) oder ihrem eigenen {{ui:Format}}. Siehe [Bemaßungsmaße festlegen](topic:dimension-settings).

### Plotten ist einfacher

Plotstiltabellen arbeiten nach Farbe, wie CTB-Dateien: Monochrom, Farbe und Graustufen sind eingebaut, Sie können eigene machen, und jedes Blatt behält seine Tabelle. Das Lesen von CTB-Dateien beruht auf der veröffentlichten Beschreibung und wurde nur an Dateien getestet, die wir selbst erstellt haben; benannte Plotstiltabellen (STB) und Seiteneinrichtungen sind noch nicht umgesetzt. Linien werden mit ihrer Linienstärke gedruckt, die anderen mit einer einheitlichen Stiftbreite. Blätter werden 1:1 auf ihrem eigenen Papier geplottet; das Modell wird in einem gewählten oder eingepassten Maßstab geplottet. Siehe [In PDF plotten](topic:plot-pdf).

### Im Ansichtsfenster arbeiten

Wie Sie es kennen: Doppelklicken Sie innerhalb eines Ansichtsfensters (oder geben Sie {{cmd:MSPACE}} ein), um das Modell durch es hindurch zu bearbeiten, und doppelklicken Sie außerhalb (oder {{cmd:PSPACE}}), um zurück zum Blatt zu gehen. Innerhalb verändern Verschieben und Zoomen, was das Ansichtsfenster zeigt, sofern seine Anzeige nicht gesperrt ist; dann verschieben sie das Blatt. Ein Klick auf einen Tab unter der Zeichnung verlässt ebenfalls das Ansichtsfenster. Siehe [Im Modell durch ein Ansichtsfenster arbeiten](topic:sheets-and-viewports#work-on-the-model-through-a-viewport).

### Verfolgung und dynamische Eingabe ja, Rasterfang noch nicht

Das Raster dient nur zur Ansicht; Punkte rasten nicht darauf ein (es gibt keinen Fangmodus F9). Polare Spur ({{key:F10}}, Schritt mit {{cmd:POLARANG}} eingestellt) und Objektfangverfolgung ({{key:F11}}: auf einem Fangpunkt verweilen, um ihn aufzunehmen) funktionieren wie gewohnt; siehe [An Objekten einrasten](topic:object-snaps#polar-tracking). Dynamische Eingabe ({{key:F12}}) zeigt Abstand und Winkel (oder X und Y) beim Fadenkreuz; siehe [Koordinaten- und Abstandseingabe](topic:coordinate-entry#dynamic-input).

### Fuß und Zoll

Wählen Sie {{ui:Längenformat}} {{ui:Architektur}} oder {{ui:Ingenieur}} (oder geben Sie {{cmd:UNITS}} ein) und geben Sie Längen ein, wie Sie es kennen: `12'6"`, `12'6-1/2"`. Verwenden Sie vor einem Bruch einen Bindestrich, kein Leerzeichen: {{key:Space}} ist {{key:Enter}}. Setzen Sie auch {{ui:Einheiten}} auf {{ui:Zoll}}, damit Blätter und Plots architektonische Maßstäbe anbieten. Das Format bleibt in gespeicherten DWG- und DXF-Dateien erhalten. Siehe [Fuß und Zoll](topic:units-papers-scales#feet-and-inches-and-fractions).

### Kopieren und Einfügen bleibt in CadCraft

{{key:Mod+C}}, {{key:Mod+X}} und {{key:Mod+V}} kopieren, schneiden und fügen Objekte innerhalb einer Zeichnung, zwischen Zeichnungen und zwischen CadCraft-Tabs im selben Browser ein. Die Zwischenablage gehört CadCraft: Sie können CadCraft-Objekte nicht in ein anderes Programm einfügen, und auch nicht Objekte aus einem anderen Programm in CadCraft. Einfügen aus einer Zeichnung in anderen Einheiten skaliert nicht neu: verwenden Sie danach {{cmd:SCALE}}. {{key:Mod+D}} ist ein Duplizieren, das mit dem Zeiger wandert, eine Ergänzung von CadCraft. Siehe [Kopieren, Einfügen und Duplizieren](topic:copy-paste).

### Browser-Tasten, die Sie nicht nutzen können

Eine Webseite kann {{key:Mod+N}}, {{key:Mod+W}} oder {{key:Mod+T}} nicht vom Browser übernehmen: Diese öffnen und schließen Fenster und Tabs. Verwenden Sie die Schaltfläche {{ui:Neu}} oder geben Sie `NEW` ein. Siehe [Tasten, Maus und Trackpads](common:keys).

## Befehle, die Sie vielleicht suchen, die es hier noch nicht gibt

{{cmd:TABLE}} ist noch nicht umgesetzt. Eingeben meldet „Unbekannter Befehl“. ({{cmd:PEDIT}}, {{cmd:SPLINE}}, {{cmd:SPLINEDIT}} und {{cmd:XREF}} sind umgesetzt.) [Noch nicht umgesetzt](topic:not-built-yet) listet auf, was Sie stattdessen heute tun können.
