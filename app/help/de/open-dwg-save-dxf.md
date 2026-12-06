---
title: Eine DWG öffnen, bearbeiten und eine Kopie speichern
summary: Eine Zeichnung öffnen, die Ihnen jemand geschickt hat, prüfen, was hereingekommen ist, eine Änderung machen und eine Kopie als DWG oder DXF zurückschicken.
keywords: dwg, dxf, öffnen, importieren, exportieren, speichern, r12, Hin- und Rückweg, Berater, xref, Zeichnung prüfen, saveas, speichern unter, DWG speichern, Format
from: 57ecac82
---

## Was Sie tun

Sie öffnen eine DWG von einem Berater, prüfen, was CadCraft anzeigen konnte und was nicht, fügen eine Notiz hinzu, plotten ein Blatt als PDF und speichern eine Kopie zum Zurückschicken als DWG oder DXF.

## Die Datei öffnen

1. Drücken Sie {{key:Mod+O}} oder klicken Sie auf {{ui:Öffnen}}.
2. Wählen Sie die Datei `.dwg`.

Die Statuszeile zeigt „Lese …“, während die Zeichnung gelesen wird. Ist sie fertig, füllt die Zeichnung den Bildschirm, und der Verlauf sagt zum Beispiel „plan.dwg geöffnet: 18.240 Objekte auf 64 Layern“, mit der Dauer.

:::offline
Sie sind offline. Zeigt die Schaltfläche {{ui:Für Offline speichern}} „Offline bereit“, öffnen sich DWG-Dateien normal. Wenn nicht und in diesem Tab noch keine DWG geöffnet wurde, kann das Öffnen einer DWG fehlschlagen, weil der DWG-Leser von CadCraft mit der ersten DWG geladen wird: Öffnen Sie stattdessen eine DXF oder speichern Sie CadCraft beim nächsten Mal, wenn Sie online sind, für die Offline-Nutzung. Siehe [Offline arbeiten](common:offline).
:::

## Prüfen, was hereingekommen ist

1. Sehen Sie sich den Abschnitt {{ui:Zeichnung}} im linken Panel an: Format und Version, Einheiten, Anzahl der Objekte und Layer sowie Blätter.
2. Lesen Sie das Kästchen „Über diese Datei“ darunter, falls vorhanden.

Das Kästchen listet:

- **Noch nicht angezeigt:** Objekte, die CadCraft noch nicht zeichnen kann, nach Art und Anzahl. Sie werden weggelassen, nicht geraten.
- **Layouts (Blätter) kamen herein:** Öffnen Sie sie mit den Tabs unter der Zeichnung.
- **Bemaßungen, die nur so gelesen werden konnten, wie sie gezeichnet sind.**

3. Klicken Sie sich durch die Tabs unter der Zeichnung, um jedes Blatt zu sehen.
4. Prüfen Sie {{ui:Einheiten}} in den {{ui:Aktuellen Einstellungen}} (nichts gewählt, Tab {{ui:Modell}}). Steht dort {{ui:Ohne Einheit}}, Sie wissen aber, dass die Zeichnung in Millimetern ist, setzen Sie es, damit die Maßstäbe von Blatt und Plot stimmen.

:::tip
Wenn Sie einen Teil der Zeichnung erwarten und ihn nicht sehen, prüfen Sie das Panel {{ui:Layer}}: Der Layer kann in der Datei aus oder eingefroren sein. Klicken Sie auf seinen Namen, um ihn aktuell zu machen; das schaltet ihn ein.
:::

## Ihre Änderung machen

1. Legen Sie einen Layer für Ihre Notizen an: Klicken Sie auf {{ui:Neuer Layer}}, tippen Sie `NOTIZEN` und drücken Sie {{key:Enter}}.
2. Geben Sie `DT` ein und drücken Sie {{key:Enter}}.
3. Klicken Sie dorthin, wo die Notiz hinkommt.
4. Geben Sie eine Texthöhe ein, die zur Zeichnung passt (siehe [Text und Beschriftungen hinzufügen](topic:text)), und drücken Sie {{key:Enter}}.
5. Drücken Sie {{key:Enter}}, um die Drehung bei 0 zu lassen.
6. Tippen Sie Ihre Notiz und drücken Sie {{key:Enter}}.
7. Drücken Sie erneut {{key:Enter}}, um abzuschließen.

Änderungen an importierten Bemaßungen sind in Ordnung: Sobald Sie eine ändern, zeichnet CadCraft sie in seinem eigenen Stil neu.

## Ein Blatt zur Prüfung plotten

1. Klicken Sie auf den Tab des Blatts.
2. Drücken Sie {{key:Mod+P}}.
3. Klicken Sie auf {{ui:PDF herunterladen}}.

Siehe [In PDF plotten](topic:plot-pdf).

## Eine Kopie speichern

1. Drücken Sie {{key:Mod+S}} oder klicken Sie auf {{ui:Speichern}}.

Sie haben eine DWG geöffnet, daher lädt der Browser `<Name>.dwg` herunter, in der Version, in der die DWG kam. Der Verlauf sagt zum Beispiel „Kopie als Plan.dwg gespeichert (DWG (AutoCAD 2018))“ und listet auf den Zeilen darunter alles auf, was auf dem Weg geändert wurde.

2. Lesen Sie diese Zeilen, bevor Sie die Datei schicken. [Was eine DWG behält und ändert](topic:files#what-a-dwg-keeps-and-changes) erklärt jede davon.

Ihre Original-DWG wird nie verändert. Jedes Speichern ist ein neuer Download.

## Als DWG oder DXF speichern

Um das Format selbst zu wählen:

1. Drücken Sie {{key:Mod+Shift+S}} oder klicken Sie auf {{ui:Speichern unter}}.

Der Dialog {{ui:Kopie speichern unter}} öffnet sich mit fünf Auswahlmöglichkeiten, jede mit dem Dateinamen, den sie erhält: {{ui:DWG}} mit seiner Liste {{ui:Version}}, {{ui:DXF R12}}, {{ui:DXF 2000}}, {{ui:DXF 2000 (binär)}} und {{ui:DXF 2000 (CBOR)}}. Das aktuelle Format und die Version der Zeichnung sind bereits gewählt.

2. Klicken Sie das gewünschte Format an. Wählen Sie bei DWG die Version, die das andere Büro verwendet, oder eine ältere: AutoCAD 2018, 2013, 2010, 2007, 2004 oder 2000.
3. Klicken Sie auf {{ui:Speichern}}.

In Chrome, Edge, Opera und Brave öffnet der Browser dann sein eigenes Fenster, in dem Sie den Dateinamen tippen und den Ordner wählen, und der Verlauf sagt „Gespeichert“ mit dem Namen. In anderen Browsern wie Firefox und Safari landet die Kopie in Ihrem Downloads-Ordner. Ab jetzt speichert {{key:Mod+S}} diese Zeichnung in diesem Format, und neue Zeichnungen beginnen in diesem Browser damit. {{ui:Abbrechen}} oder {{key:Esc}} speichert nichts, und der Verlauf sagt „Nicht gespeichert.“.

Welche Sie wählen:

- **DWG** behält am meisten: Blätter mit ihren Ansichtsfenstern, echte Bemaßungen, Schraffurmuster, Layer- und Blocknamen so, wie Sie sie getippt haben, und mehrzeiligen Text als mehrzeiligen Text. Das Format AutoCAD 2000 öffnet sich in den meisten Programmen; 2004 und neuer behalten außerdem Echtfarben.
- **DXF 2000** ist eine Textdatei, die fast alles behält, was eine DWG behält: jedes Blatt als Layout mit seinen Ansichtsfenstern, echte Bemaßungen, Schraffurmuster, Echtfarben, Linienstärken, Linientypen und Namen so, wie Sie sie getippt haben. Sie öffnet sich in AutoCAD 2000 und neuer und den meisten CAD-Programmen. Mehrfachführungslinien werden zu den Linien, Pfeilspitzen und Texten, die sie zeichnen. Eine DXF, die in Version 2000 oder neuer geöffnet wurde, wird als DXF 2000 gespeichert.
- **DXF 2000 (binär)** hält denselben Inhalt wie DXF 2000 in der binären Form des Formats: eine kleinere Datei, die jede Zahl genau behält. Binäre DXF-Dateien anderer Programme öffnen sich wie Textdateien, und eine aus einer binären DXF geöffnete Zeichnung wird wieder als Binärdatei gespeichert.
- **DXF 2000 (CBOR)** hält denselben Inhalt wie DXF 2000 in einer einzigen `.cbor`-Datei, einem standardisierten offenen Binärdatenformat, das die meisten Programmiersprachen mit einer Bibliothek lesen. Wählen Sie es, wenn ein Skript oder ein eigenes Werkzeug die Zeichnung lesen soll. CadCraft öffnet sie wieder mit {{ui:Öffnen}} wie jede Zeichnung, und eine aus einer `.cbor`-Datei geöffnete Zeichnung wird wieder als CBOR gespeichert. Andere CAD-Programme öffnen sie nicht, daher schicken Sie einem anderen Büro eine DWG oder DXF.
- **DXF R12** öffnet sich in fast jedem CAD-Programm. Sie behält das erste Blatt mit seinen Ansichtsfenstern und die anderen Blätter von CadCraft. Sie vereinfacht neuere Dinge wie mehrzeiligen Text und Schraffuren.

## Was das andere Büro sehen wird

In einer DWG:

- Linien, Bögen, Kreise, Ellipsen, Polylinien, Text, mehrzeiliger Text, Blöcke mit ihren Attributen, Volltonfüllungen, Schraffurmuster und Layer, so wie Sie sie sehen.
- Echte Bemaßungen: Das andere Programm misst sie neu, wenn sie gestreckt werden.
- Jedes Blatt mit seinem Papier und seinen Ansichtsfenstern.
- Mehrfachführungslinien als Mehrfachführungslinien. In der Version AutoCAD 2000 werden Echtfarben zur nächstliegenden Standardfarbe.

In einer DXF R12:

- Linien, Bögen, Kreise, Polylinien, Text, Blockreferenzen und Bemaßungen, so wie Sie sie sehen. Bemaßungen bleiben echte Bemaßungen.
- Layernamen in Großbuchstaben, mit Leerzeichen, die zu `_` werden.
- Das erste Blatt als Papierbereich der Zeichnung, mit seinen Ansichtsfenstern. Weitere Blätter kommen als Blöcke namens `CCLAYOUT_1` und so weiter an; wenn sie jedes Blatt als Layout brauchen, schicken Sie außerdem PDFs jedes Blatts.
- Mehrzeiliger Text als einzelne Zeilen, Ellipsen als Polylinien, Schraffuren als Umrisse.

In beiden Fällen ist alles, was beim Öffnen der DWG als „Noch nicht angezeigt“ aufgeführt war, **nicht** in der Kopie, es sei denn, der Verlauf sagt, dass es erhalten wurde: OLE-Objekte einer DWG und ihre 3D-Volumenkörper im Modellbereich werden beim Speichern als DWG wieder geschrieben. Sagen Sie es dem Empfänger und schicken Sie außerdem eine PDF.

## Häufige Fehler

- **„CadCraft öffnet DWG- und DXF-Zeichnungen.“** Die Datei hat eine andere Endung. Prüfen Sie, dass es eine `.dwg` oder `.dxf` ist.
- **„Diese Zeichnung konnte nicht gelesen werden.“** Die DWG ist beschädigt oder in einer Version, die der Leser nicht verarbeitet. Bitten Sie um eine DXF oder um die DWG in einer älteren Version.
- **„Diese CBOR-Zeichnung endet mitten in einem Wert.“** Die `.cbor`-Datei ist abgeschnitten oder beschädigt. Bitten Sie um die Datei erneut; RECOVER liest keine CBOR-Dateien.
- **„Diese binäre DXF endet mitten in einem Objekt.“** Die Datei ist abgeschnitten oder beschädigt. Geben Sie RECOVER ein, um zu öffnen, was sich lesen lässt, oder bitten Sie erneut um die Datei.
- **Die gespeicherte Datei heißt `Name (1).dwg` oder `Name (1).dxf`.** Das tut der Browser, wenn eine Datei mit demselben Namen schon im Ordner liegt.
- **Das andere Büro hat ein älteres Programm, das die DWG nicht öffnen kann.** Speichern Sie als DWG mit {{ui:Version}} {{ui:AutoCAD 2000}} oder als {{ui:DXF R12}}: Fast jedes CAD-Programm öffnet sie.
- **Teile der Zeichnung fehlen.** Verknüpfte Zeichnungen (Xrefs) werden erst geladen, wenn Sie ihre Dateien wählen ({{cmd:XREF}}, `R`), und Bilder zeigen sich als Rahmen mit ihren Dateinamen.
