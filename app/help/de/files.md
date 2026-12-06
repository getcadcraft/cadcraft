---
title: Dateien: was sich öffnet, was sich speichert
summary: Die Formate, die CadCraft öffnet, speichert und exportiert, was erhalten bleibt oder umgewandelt wird und wohin die Dateien gehen.
keywords: xclip, clip, xclip-Begrenzung, beschnittene Referenz binden, dwg, dxf, pdf, r12, öffnen, speichern, exportieren, importieren, Formate, Umwandlung, Download, saveas, dxfout, speichern unter, DWG speichern, Format, qsave, Xref, xattach, verknüpfte Zeichnung, externe Referenz, binden, neu laden, lösen
from: 75c21326
---

## Auf einen Blick

| Format | Öffnen | Speichern | Hinweise |
|---|---|---|---|
| DXF (Text oder binär, jede Version) | Ja | Ja, als DXF R12 oder als DXF 2000, 2004, 2007, 2010, 2013 oder 2018, Text oder binär | Eine binäre DXF öffnet sich wie eine Textdatei und wird als Binärdatei zurückgespeichert. Eine DXF wird in der Version gespeichert, in der sie kam. |
| DWG | Ja | Ja, als DWG (AutoCAD 2000, 2004, 2007, 2010, 2013 oder 2018) | Gelesen und geschrieben von der eigenen DWG-Bibliothek von CadCraft (Dateien von AutoCAD R13 bis 2018). Ihre DWG wird nie verändert. Beschädigte Dateien oder Versionen, die der Leser nicht verarbeitet, werden mit einer Meldung abgelehnt. |
| PDF | Holt eine Seite herein: als Unterlage oder als Objekte ([PDF-Unterlagen](topic:pdf-underlay)) | Ja, durch Plotten | Vektor-PDF eines Blatts oder des Modells in einem Maßstab. |
| Webseite (HTML) | Nein | Ja, durch Plotten | Eine `.html`-Datei eines Blatts oder des Modells, die offline in jedem Browser öffnet, mit Verschieben, Zoomen, einer Layerliste und einer Abstandsmessung ([In PDF plotten](topic:plot-pdf#save-as-a-web-page)). |

Jede Zeichnung, die Sie öffnen (oder mit {{ui:Neu}} beginnen), bekommt einen eigenen Tab über dem Zeichenbereich; eine neue Zeichnung, die noch niemand berührt hat, wird stattdessen verwendet, statt einen Tab hinzuzufügen. Klicken Sie einen Tab an, um umzuschalten, auf sein {{ui:×}}, um ihn zu schließen (CadCraft fragt zuerst, wenn es nicht gespeicherte Änderungen gibt), oder ordnen Sie die offenen Zeichnungen nebeneinander an: siehe [Den Bildschirm teilen](topic:split-screen).

## Eine Zeichnung öffnen

- Drücken Sie {{key:Mod+O}}, klicken Sie auf {{ui:Öffnen}} oder geben Sie `OPEN` ein und wählen Sie dann die Datei.
- Oder ziehen Sie eine Datei `.dwg` oder `.dxf` auf den Zeichenbereich.

Die Datei wird im Browser gelesen. Sie wird nirgendwohin hochgeladen. Der Verlauf meldet, wie viele Objekte und Layer hereinkamen und wie lange es dauerte, und der Abschnitt {{ui:Zeichnung}} im linken Panel zeigt das Format, etwa „DWG 2018 (AC1032)“.

Der DWG-Leser ist Teil von CadCraft und wird mit der ersten DWG geladen, die Sie nach dem Laden der Seite öffnen (einige hundert KB), daher gibt es keinen separaten Download zu warten. Er liest die Datei im Hintergrund, sodass die Seite beim Öffnen einer großen DWG weiter reagiert.

Eine DXF wird in Stücken von etwa 4 MB gelesen, nie als ein Textblock, daher öffnet sich auch eine DXF über 512 MB. Begrenzt wird sie durch den Speicher Ihres Computers: Während eine DXF öffnet, rechnen Sie mit etwa dem 16- bis 20-Fachen der Dateigröße (eine 100-MB-DXF mit etwa 690.000 Objekten brauchte in unserem Test etwa 1,5 GB).

### Was hereinkommt

- Linien, Bögen, Kreise, Polylinien (mit Bogensegmenten), Ellipsen, Punkte, Text und mehrzeiligen Text, Volumenkörper, Schraffuren (die Standardmuster als ihre Linien gezeichnet, andere als eine flache Tönung), Blockreferenzen mit ihren Attributen (Werte, die Sie bearbeiten können; siehe [Blockattribute](topic:attributes)), Bemaßungen und Layouts mit ihren Ansichtsfenstern.
- Splines kommen als Splines herein (Grad, Kontrollpunkte, Knoten, Gewichte, Passpunkte); siehe [Splines und Polylinien](topic:splines).
- Mehrfachführungslinien mit einer Führungslinie und Text kommen als Mehrfachführungslinien von CadCraft herein, die Sie bearbeiten können (siehe {{cmd:MLEADER}}). Andere (mit einem Block, mehreren Führungslinien oder gekrümmten Linien) werden so gezeichnet, wie das andere Programm sie zeichnete, und bewegen sich als Ganzes; der Verlauf sagt, wie viele es sind.
- Bilder zeigen sich als Rahmen mit dem Dateinamen des Bildes, bis Sie CadCraft die Datei mit {{cmd:IMAGE}} geben: siehe [Bilder in einer Zeichnung](topic:pictures#show-the-pictures-a-dwg-uses). Ausblendungen zeigen sich als ihr Rahmen, und was darunter liegt, bleibt sichtbar.
- Tabellen in einer DWG kommen so herein, wie das andere Programm sie gezeichnet hat.
- 3D-Flächen im Modellbereich kommen auf dem Tab {{ui:3D}} herein, nicht als 2D-Objekte; ebenso die in Blöcken, einmal pro Blockreferenz im Modell. In einem Block und auf einem Blatt werden sie auch flach als Umrisse gezeichnet. Siehe [Im 3D-Modell](topic:3d-solids).
- Layer behalten ihre Farbe, ihre Ein-, Einfrier-, Sperr- und Plot-Einstellungen. DEFPOINTS wird nie geplottet.
- Bemaßungen werden zu echten, bearbeitbaren Bemaßungen von CadCraft, wo ihre Punkte gelesen werden können. Sie werden zuerst genau so gezeigt, wie das andere Programm sie gezeichnet hat; sobald Sie eine ändern, zeichnet CadCraft sie in seinem eigenen Stil neu.
- Jedes Layout wird ein Blatt-Tab. In dem anderen Programm hat jedes Layout ein verborgenes erstes Ansichtsfenster, das das Blatt selbst ist; CadCraft lässt das aus.

### Was noch nicht hereinkommt

Alles, was CadCraft nicht zeichnen kann, wird gezählt, nicht geraten. Das Kästchen „Über diese Datei“ im linken Panel listet es unter „Noch nicht angezeigt:“ mit jeder Objektart und Anzahl. Typische Fälle sind Tabellen in einer DXF, Netze und 3D-Volumenkörper in Blöcken. 3D-Volumenkörper, Regionen und Körper im Modellbereich zeigen sich auf dem 3D-Tab (siehe [Im 3D-Modell](topic:3d-solids#solids-from-other-programs)). Ansichtsfenster, die in der Datei verdreht sind, werden verdreht gezeigt, wie dort, und behalten beim Speichern ihre Drehung; ebenso das aktuelle BKS, die benannten BKS und eine gedrehte Ansicht.

Text wird in einer Schrift im Stil Helvetica gezeichnet. Eine Beschriftung, die in der schmaleren Schrift des ursprünglichen Programms in einer Zeile passt, kann in CadCraft auf zwei Zeilen umbrechen.

## Speichern

{{ui:Schließen}} in der Gruppe {{ui:Datei}} (oder der Befehl {{cmd:CLOSE}}) schließt die offene Zeichnung und fragt zuerst, wenn es nicht gespeicherte Änderungen gibt; das Schließen der letzten Zeichnung lässt eine neue, leere zurück.

Es gibt drei Wege zu speichern. Jeder lädt eine Kopie herunter.

- **Speichern**: Drücken Sie {{key:Mod+S}}, klicken Sie auf {{ui:Speichern}} oder geben Sie `SAVE` (auch `QSAVE`) ein. Es speichert im Format der Zeichnung: DWG, wenn Sie eine DWG geöffnet haben, DXF, wenn Sie eine DXF geöffnet haben. Eine DWG behält die Version, in der sie kam (eine Datei von 2018 wird als 2018 gespeichert). Eine neue Zeichnung verwendet das Format und die DWG-Version, die Sie zuletzt unter Speichern unter in diesem Browser gewählt haben; wenn Sie nie eine gewählt haben, DWG im Format AutoCAD 2000.
- **Speichern unter**: Drücken Sie {{key:Mod+Shift+S}}, klicken Sie auf {{ui:Speichern unter}} oder geben Sie `SAVEAS` ein. Der Dialog {{ui:Kopie speichern unter}} bietet {{ui:DWG}} mit einer Liste {{ui:Version}} (AutoCAD 2018, 2013, 2010, 2007, 2004 oder 2000), {{ui:DXF R12}}, {{ui:DXF 2000}} (eine Liste {{ui:Version}} für die Textform und eine für die Binärform: 2018, 2013, 2010, 2007, 2004 oder 2000) und die CBOR-Form, jeweils mit dem Dateinamen, den sie erhält, und dem aktuellen Format und der aktuellen Version der Zeichnung bereits gewählt. Klicken Sie auf {{ui:Speichern}}, um herunterzuladen, oder auf {{ui:Abbrechen}} (oder {{key:Esc}}), um nichts zu speichern; der Verlauf sagt dann „Nicht gespeichert.“. Was Sie wählen, bleibt: {{key:Mod+S}} verwendet es für diese Zeichnung von da an, und neue Zeichnungen in diesem Browser beginnen damit.
- **DXFOUT**: Geben Sie `DXFOUT` ein. Es lädt immer eine Kopie als DXF R12 herunter, und das nächste {{key:Mod+S}} speichert trotzdem im eigenen Format der Zeichnung.

**Welche DXF-Version.** Die Version ändert, was die Datei enthält, nicht nur ihre Bezeichnung. Ab 2004 ist eine Farbverlaufsschraffur ein echter Farbverlauf, und Transparenz gehört der Datei selbst (eine Datei von 2000 kann sie nicht tragen, und das Speichern sagt es). Ab 2007 ist der Text UTF-8, sodass jede Sprache so geschrieben wird, wie sie ist; davor werden Zeichen außerhalb der Codetabelle der Datei als `\U+`-Escapes geschrieben, die jedes Programm liest. Neuere Dateien tragen außerdem die Kopfeinstellungen ihrer Version. Eine hier geöffnete DXF behält, was CadCraft nicht zeichnet (siehe unten), daher verwirft eine ältere Version als die, in der sie kam, nur, was diese ältere Version nicht halten kann.

**Beim Öffnen behalten, beim Speichern zurück.** Wenn Sie eine DXF öffnen, bleiben die Objekte, die CadCraft nicht braucht, bei der Zeichnung und kommen beim Speichern als DXF wieder in die Datei: Objekte von Arten, die CadCraft nicht zeichnet (Toleranzen, Flächen, Schraubenlinien, Lichter und dergleichen), ihre Erweiterungswörterbücher, Datensätze wie XRECORD, die eigenen Wörterbücher des anderen Programms, Klassen, benannte Ansichtsfenster, Linientypen mit Formen oder Text, Kopfeinstellungen und Tabellen, die CadCraft nicht kennt. Jedes behält sein Handle und seinen Besitzer. Sie können hier nicht gewählt oder bearbeitet werden. Löschen Sie das, wozu ein behaltenes Objekt gehörte, geht es mit, und ein behaltenes Objekt, das eine neuere Version braucht als die, die Sie speichern, wird weggelassen; das Speichern sagt, wie viele.

**Alte Codetabellen.** Eine DXF in einer alten Codetabelle (die DOS-Tabellen 437, 850, 852, 855, 857, 860, 861, 863, 864, 865, 866 und 869, die Windows-Tabellen 1250 bis 1258, die kyrillischen, griechischen, türkischen, baltischen, thailändischen, chinesischen, japanischen und koreanischen Tabellen, ISO 8859 und Mac Roman) öffnet sich mit richtigem Text. Die koreanische Johab-Tabelle wird nicht gelesen.

**Die Ansicht.** Eine hier gespeicherte Zeichnung öffnet sich bei der Ansicht, bei der Sie sie verlassen haben, in CadCraft und in anderen Programmen: Die Datei behält Mitte und Höhe der Ansicht in ihrem Datensatz des aktiven Ansichtsfensters. Die eigene Ansicht jedes Blatts wird getrennt von der des Modells gehalten. {{ui:Einstellungen}} › {{ui:Wenn eine gespeicherte Zeichnung geöffnet wird}} schaltet auf {{ui:Auf die ganze Zeichnung zoomen}} um. Eine Datei, deren gespeicherte Ansicht ihre Zeichnung nicht zeigt, öffnet sich immer auf die ganze Zeichnung gezoomt.

Der Browser lädt `<Zeichnungsname>.dwg` oder `<Zeichnungsname>.dxf` herunter. Jedes Speichern ist ein **neuer Download**; die geöffnete Datei wird nie überschrieben oder verändert. Der Verlauf bestätigt es, zum Beispiel „Kopie als Plan.dwg gespeichert (DWG (AutoCAD 2018)). Ihr Original Plan.dxf ist unverändert.“ Bei einer DXF heißt es „(DXF R12, öffnet sich in jedem CAD-Programm)“. Die Zeilen darunter listen alles auf, was auf dem Weg geändert wurde.

Wenn CadCraft in der Desktop-App läuft, funktioniert das Speichern wie in anderen Desktop-Programmen: {{key:Mod+S}} schreibt die Zeichnung zurück in die geöffnete Datei, in ihrem eigenen Format und ihrer Version, und der Verlauf sagt, wo sie gespeichert wurde. {{ui:Speichern unter}} und die Exporte zeigen den Speichern-Dialog des Systems, und eine Datei `.dwg`, `.dxf` oder `.ccsheets`, die Sie doppelklicken, öffnet sich in CadCraft.

Für eine PDF plotten Sie stattdessen (siehe unten).

## Was eine DWG behält und ändert

CadCraft schreibt die DWG selbst, im Browser, mit derselben DWG-Bibliothek, mit der es sie liest. Wählen Sie die Version unter Speichern unter: Das Format AutoCAD 2000 (Dateiversion AC1015) öffnet sich in den meisten Programmen, auch alten; die neueren Formate (2004, AC1018, bis 2018, AC1032) behalten außerdem Echtfarben. Nichts wird hochgeladen, und das Speichern einer DWG funktioniert offline.

Jede Version wird geprüft, indem die gespeicherten Dateien mit den DWG-Lesern dreier anderer Programme und mit CadCraft selbst zurückgelesen werden. Eine von CadCraft gespeicherte DWG wurde noch nicht in AutoCAD selbst geöffnet.

### Was eine DWG behält

- Linien, Bögen, Kreise, Ellipsen, Punkte und Polylinien mit ihren Bogensegmenten.
- Einzeiligen Text mit seiner Ausrichtung und seinem Breitenfaktor.
- Mehrzeiligen und umbrochenen Text als mehrzeiligen Text. Das andere Programm bricht ihn mit derselben Breite erneut um.
- Objektfarben: nach Layer, nach Block, die 255 Standardfarben und Echtfarben im Format 2004 und neuer.
- Layer mit Farbe, Linientyp, Linienstärke und ihren Ein-, Einfrier-, Sperr- und Plot-Einstellungen; eigene Linientypen, Linienstärken und Linientypfaktoren der Objekte, die Muster der Linientypen und der Linientypfaktor der Zeichnung.
- Die Einheiten der Zeichnung und das Längenformat (Dezimal, Fuß und Zoll, Brüche …).
- Blöcke mit ihrem Basispunkt und ihren Attributdefinitionen, einschließlich unsichtbarer, konstanter und voreingestellter.
- Blockreferenzen mit ihrem Maßstab, ihrer Drehung und ihren Attributwerten.
- Volle Flächen und gemusterte Schraffuren mit ihrem Muster, ihrem Maßstab und Winkel (die eigenen Linien des Musters, sodass andere Programme dieselben Linien zeichnen wie CadCraft).
- Bemaßungen als echte Bemaßungen: Andere Programme messen sie neu, wenn sie gestreckt werden. Jede behält ihre eigenen Einstellungen (Texthöhe, Pfeilgröße, Dezimalstellen, Längenformat) und ihren Text und trägt die gezeichnete Kopie, die jede Bemaßung einer DWG hat.
- Blätter (Layouts): jedes Blatt mit seiner Papiergröße und seinen Einheiten, was darauf gezeichnet ist, und seinen Ansichtsfenstern mit ihrer Ansicht und ihrem Maßstab.
- Benannte Ansichten.
- Mehrfachführungslinien als Mehrfachführungslinien.
- Layer- und Blocknamen so, wie Sie sie getippt haben, in Groß- und Kleinschreibung. (DXF R12 schreibt sie in Großbuchstaben.)

### Was eine DWG ändert

Jedes davon wird nach dem Speichern im Verlauf aufgeführt, wenn es auf Ihre Zeichnung zutrifft.

| In CadCraft | In der gespeicherten DWG |
|---|---|
| Echtfarben (mit dem Farbwähler gewählt), im Format 2000 | Die nächstliegende Standardfarbe: Das Format 2000 hat nur die 255. Speichern Sie als 2004 oder neuer, um sie zu behalten |
| Benannte Ansichten eines Blatts | Ansichten im Papierbereich: Eine DWG sagt nicht, welches Blatt; daher gehören sie beim erneuten Öffnen in CadCraft zum ersten Blatt |
| Mehrzeiliger Text mit Breitenfaktor | Normale Buchstabenbreite: In einer DWG gilt der Breitenfaktor nur für einzeiligen Text |
| Layer- oder Blocknamen mit Zeichen, die DWG nicht erlaubt | Geändert: Ein Name aus einer verknüpften Zeichnung wie `Basis\|Wände` wird zu `Basis$0$Wände` (so benennt es das Binden einer verknüpften Zeichnung), und andere Zeichen werden zu `_` |

### Warum R12, und was umgewandelt wird

Wenn Sie als DXF speichern, schreibt CadCraft DXF R12, die Version, die jedes CAD-Programm öffnen kann. Sie ist älter als einige Funktionen, daher werden ein paar Dinge in einer einfacheren Form geschrieben:

| In CadCraft | In der gespeicherten R12-Datei |
|---|---|
| Mehrzeiliger Text | Ein Textobjekt je Zeile |
| Ellipsen | Polylinien, die der Ellipse folgen |
| Schraffuren (aus geöffneten Dateien) | Nur ihre Umrisse |
| Echtfarben (mit dem Farbwähler gewählt) | Die nächstliegende Standardfarbe |
| Linienstärken und eigene Linientypfaktoren der Objekte | Weggelassen: R12 hat beides nicht (Linientypen bleiben erhalten) |
| Layer- und Blocknamen | In Großbuchstaben geschrieben; Leerzeichen und andere Zeichen werden zu `_`, und Namen werden auf 31 Zeichen gekürzt („Titelblock“ wird zu `TITELBLOCK`) |
| Layer, die nicht geplottet werden sollen | Andere Programme plotten sie (CadCraft merkt sich die Einstellung, wenn die Zeichnung ein Blatt hat) |
| Bemaßungen | Echte Bemaßungen mit ihrem eigenen gezeichneten Block, sodass andere Programme sie so zeigen, wie Sie sie sehen |
| Mehrfachführungslinien | Die Linien, Pfeilspitze und Text, die sie zeichnen |
| Benannte Ansichten | Erhalten, mit Namen in Großbuchstaben; die Ansichten eines Blatts kommen auf dem ersten Blatt zurück |
| Mehrere Blätter | Das erste Blatt ist der Papierbereich, den jedes Programm zeigt; die anderen bleiben als Blöcke namens `CCLAYOUT_1`, `CCLAYOUT_2` … erhalten, die CadCraft beim Öffnen der Datei wieder in Blätter verwandelt |

Der Verlauf listet jeden dieser Punkte auf, der auf Ihre Zeichnung zutraf.

:::tip
Wenn Sie über mehrere Tage an einer Zeichnung arbeiten, speichern Sie als DXF und öffnen Sie diese DXF beim nächsten Mal. Alles, was CadCraft zeichnen kann, übersteht den Hin- und Rückweg, einschließlich Bemaßungen, Blöcke und alle Blätter.
:::

## Verknüpfte Zeichnungen (externe Referenzen)

{{cmd:XATTACH}} (`XA`, oder {{ui:Blöcke}} › {{ui:Mehr}} › {{ui:Zeichnung verknüpfen (Xref)}}) verknüpft eine weitere DWG oder DXF: Wählen Sie die Datei und klicken Sie dann, wohin sie kommt ({{key:Enter}} setzt sie auf 0,0). Sie kommt als ein Block herein, benannt nach der Datei, im richtigen Maßstab, wenn die beiden Zeichnungen unterschiedliche Einheiten haben. Ihre Layer und Blöcke behalten ihre Namen, mit dem Namen der Verknüpfung davor: `Plan|Wände`, `Plan|Tür`. So vermischen sie sich nie mit Ihren eigenen: Schalten Sie die verknüpften Layer ein und aus, frieren oder sperren Sie sie wie Ihre eigenen. Eine Verknüpfung ist nur lesbar: Ändern Sie die andere Zeichnung und laden Sie sie neu. Was Sie an den Layern einer Verknüpfung einstellen (Farbe, Linientyp, Linienstärke, Ein/Aus, Einfrieren, Sperren, Plotten), bleibt erhalten, wenn Sie sie neu laden, wenn Sie die Zeichnung als DWG speichern, während die Verknüpfung noch eine Verknüpfung ist, und wenn eine andere Zeichnung diese verknüpft.

{{cmd:XREF}} (`XR`): `?` listet die Verknüpfungen (geladen oder nicht, welche Datei, wie viele Referenzen), `A` verknüpft, `R` lädt eine aus ihrer Datei neu (wählen Sie die Datei erneut: Der Browser kann nicht von selbst auf Ihre Ordner zugreifen), `B` bindet eine (sie wird zu gewöhnlichen Blöcken und Layern namens `Plan$0$Wände`), `D` löst eine (ihre Referenzen und Layer gehen). Jeder ist ein Rückgängig-Schritt.

{{cmd:XCLIP}} (`XC`) beschneidet Blockreferenzen und Verknüpfungen: Wählen Sie sie, `N` für eine neue Begrenzung, dann `R` und zwei Ecken oder `P` und die Punkte eines Polygons ({{key:Enter}} schließt es); `D` entfernt den Beschnitt. Nur was innen liegt, wird gezeigt und geplottet, und der Beschnitt bewegt sich mit der Referenz. DWG und DXF 2000 behalten Beschnitte; DXF R12 speichert die Referenz ganz und sagt es. Wenn Sie eine Verknüpfung binden, die beschnittene Referenzen hat, fragt {{cmd:XREF}} `B`: `A` bindet alles, `C` behält nur den beschnittenen Teil jeder Referenz (Linien und Bögen werden an der Begrenzung geschnitten; Texte und verschachtelte Blöcke bleiben, wenn ihr Einfügepunkt innen liegt).

Eine Zeichnung, die Sie öffnen, kann Dateien verknüpfen, die CadCraft nicht finden kann: Es sagt, wie viele nicht geladen sind. Verwenden Sie {{cmd:XREF}}, `R` und wählen Sie jede Datei, um sie zu sehen.

Beim Speichern wird eine geladene Verknüpfung in die Datei **gebunden** (andere Programme sehen gewöhnliche Blöcke und Layer namens `Plan$0$…`), und der Verlauf sagt es. Eine nicht geladene Verknüpfung bleibt eine Verknüpfung zu ihrer Datei, in DWG und DXF.

## In 3D öffnen

{{ui:Ansicht}} › {{ui:Mehr}} › {{ui:In ModelCraft öffnen}} ({{cmd:OPENIN3D}}) öffnet die Zeichnung in der 3D-Modellierungs-App in einem neuen Tab, als DWG, ohne sie hochzuladen. Änderungen, die dort gemacht werden, bleiben dort; speichern Sie sie dort. Der Menüpunkt erscheint nur dort, wo diese App eine übergebene Zeichnung annehmen kann.

## Eine PDF plotten

Drücken Sie {{key:Mod+P}}, klicken Sie auf {{ui:Plotten}} oder geben Sie `PLOT` ein. Die PDF wird im Browser erstellt und heruntergeladen oder zum Drucken in einem neuen Tab geöffnet. Siehe [In PDF plotten](topic:plot-pdf).

## Wohin die Dateien gehen

Jedes Speichern und jeder Plot ist ein Download, daher landen die Dateien dort, wohin Ihr Browser Downloads legt: meist im Ordner Downloads. Um jedes Mal einen Ordner zu wählen, ändern Sie die Download-Einstellung Ihres Browsers; [Browser und Computer](common:browsers) zeigt, wo.

Nichts, was Sie öffnen oder speichern, wird an uns gesendet. Siehe [Wohin Ihre Dateien gehen](common:your-files).

## PLN- und PLA-Projektdateien

CadCraft öffnet DWG- und DXF-Zeichnungen, nicht die eigenen Dateien von Archicad (`.pln`, `.pla`, `.tpl`, `.bpn`). Beim Öffnen einer solchen Datei wird Ihnen gesagt, was sie ist. Speichern Sie in Archicad die Ansichten oder Layouts, die Sie brauchen, als DWG und öffnen Sie diese hier, oder exportieren Sie das Modell als IFC und öffnen Sie es in BimCraft. Wo BimCraft die Datei übernehmen kann, bietet CadCraft {{ui:In BimCraft öffnen}} an.

## Wenn die Seite schließt, bevor Sie speichern

CadCraft behält eine Kopie jeder Zeichnung, die Sie ändern, nur in diesem Browser, kurz nachdem Sie aufhören zu bearbeiten. Wenn der Tab schließt, der Browser anhält oder der Computer neu startet, bevor Sie speichern, fragt CadCraft beim nächsten Start **Ihre Arbeit wiederherstellen?**: {{ui:Wiederherstellen}} öffnet die Zeichnung wieder, nicht gespeichert, in ihrem eigenen Tab. Das Speichern der Zeichnung entfernt ihre Kopie. Siehe [Ihre Arbeit wiederherstellen](common:recover).

## Online und offline

Öffnen, Zeichnen, Speichern (DWG und DXF) und Plotten geschehen alle auf Ihrem Computer, sodass sie ohne Verbindung funktionieren, sobald CadCraft geladen ist.

Um CadCraft ganz ohne Verbindung zu nutzen, klicken Sie, während Sie online sind, auf {{ui:Für Offline speichern}} in der Leiste oben. Die Anzeige zählt hoch („40 von 212 gespeichert“) und endet bei „Offline bereit“. Die gespeicherte Kopie umfasst den DWG-Leser, insgesamt etwa 5 MB, daher **öffnen DWG-Dateien auch offline**, sobald sie gespeichert ist. Klicken Sie die Schaltfläche erneut für {{ui:Erneut speichern (neueste Version holen)}} oder {{ui:Offline-Kopie entfernen}}. „Konnte nicht gespeichert werden“ bedeutet, dass einige Dateien nicht heruntergeladen wurden: Prüfen Sie die Verbindung und klicken Sie erneut. „Offline nicht verfügbar“ bedeutet, dass dieses Browserfenster keine Kopie behalten kann (private Fenster und einige verwaltete Computer).

Ohne gespeicherte Kopie wird der DWG-Leser beim ersten Öffnen einer DWG nach dem Laden der Seite geladen, daher kann das Öffnen einer DWG offline fehlschlagen; DXF-Dateien brauchen ihn nie. Laden Sie die Seite offline nicht neu, solange CadCraft nicht gespeichert ist.

Siehe [Offline arbeiten](common:offline) für die Einzelheiten.

:::offline
Sie sind jetzt offline. Zeichnungen speichern als DWG oder DXF und plotten normal, und DXF-Dateien öffnen sich. DWG-Dateien öffnen sich, wenn CadCraft „Offline bereit“ anzeigt oder wenn der DWG-Leser in diesem Tab bereits geladen ist.
:::

## Zwangsbedingungen in Dateien

Zwangsbedingungen und Parameter (siehe [Eine Zeichnung mit Zwangsbedingungen versehen](topic:constraints)) werden in DWG und DXF gespeichert. Jedes mit einer Bedingung versehene Objekt trägt einen kleinen Vermerk von CadCraft (erweiterte Daten), und ein ungenutzter Block namens `CADCRAFT_PARAMETRIC` hält die Bedingungen und die Parametertabelle. Andere Programme öffnen die Zeichnung normal und ignorieren beides; sie löschen den ungenutzten Block vielleicht beim Bereinigen. Die Vermerke verweisen auf Objekte über deren eigenen Schlüssel, nicht über die Handles der Datei, daher bricht ein Programm, das Handles neu nummeriert, sie nicht. Hat ein anderes Programm ein mit Bedingungen versehenes Objekt gelöscht oder geändert, verwirft CadCraft beim Öffnen der Datei die Bedingungen darauf und sagt, wie viele. Eine Datei ohne sie öffnet sich ohne Bedingungen.

Erweiterte Daten, die eine Routine oder ein anderes Programm an einem Objekt hält (Text, Zahlen, Punkte, Layernamen, Steuerklammern), werden in DWG und DXF behalten und zurückgeschrieben, mit den Anwendungsnamen, die die Datei registriert hat. {{cmd:XDLIST}} zeigt sie, und {{cmd:XDATA}} ändert sie. Handles innerhalb erweiterter Daten bleiben in einer gespeicherten Datei nicht erhalten, weil Handles neu nummeriert werden.

Eine Skizze, die aus einem Teile-Modellierer exportiert wurde (`.json`), öffnet sich ebenfalls: siehe [Skizzen von und zu anderen Teilemodellierern verschieben](topic:solidworks-sketches).

## Noch nicht verfügbar

- Mehrfachführungslinien als Mehrfachführungslinien-Objekte in einer gespeicherten DXF (R12 kennt sie nicht: Sie werden als das gespeichert, was sie zeichnen).
- Bilder in einer gespeicherten DXF (sie werden als ihre Rahmen gespeichert; DWG behält sie als Bilder) und Ausblendungen, die darunter liegendes verbergen.
- Das Speichern einer neueren DXF-Version als 2000.
- Cloud-Speicherung und Synchronisierung zwischen Computern.

Siehe [Noch nicht umgesetzt](topic:not-built-yet) für die vollständige Liste.

## Zeichnung packen, GIS-Daten einbringen und gespeicherte Vorschauen

{{cmd:ETRANSMIT}} packt die offene Zeichnung mit den Zeichnungen, die sie verknüpft, ihren Bildern, PDF-Unterlagen, Schriften und der Plotstiltabelle in eine Zip-Datei mit relativen Pfaden, um einen Auftrag zu versenden. {{cmd:GISIMPORT}} bringt eine Shapefile- oder GeoJSON-Datei als Punkte, Polylinien und geschlossene Polylinien herein, mit den Attributen auf Layern, erweiterten Daten oder Blockattributen. Speichern legt in DWG-Dateien (nicht Version 2007) und DXF-Dateien ab 2000 ein kleines Vorschaubild ab, und {{cmd:PREVIEWFILE}} zeigt die Bilder, die in Dateien gespeichert sind, bevor Sie sie öffnen; Einstellungen, Dateien schaltet das Bild aus. Studio schreibt außerdem die Sperrdateien `.dwl` und `.dwl2`, die andere DWG-Programme verwenden, neben eine DWG, die es öffnet, und meldet, wenn ein anderes Programm die Zeichnung hat ({{cmd:WHOHAS}}).
