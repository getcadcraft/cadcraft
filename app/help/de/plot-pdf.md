---
title: In PDF plotten
summary: Eine PDF eines Blatts in voller Größe erstellen oder des Modells in einem Maßstab oder auf das Papier eingepasst, sie aus dem Browser oder aus Studio drucken, als PNG oder SVG speichern oder als eine Webseite.
keywords: pagesetup, psetup, benannter Plotstil, stb, Seiteneinrichtungs-Manager, plotten, drucken, Drucker, Kopien, png, svg, Bild, pdf, veröffentlichen, exportpdf, Papier, Maßstab, einfarbig, Graustufen, Schwarzweiß, Linienstärke, Stift, Seiteneinrichtung, Plotfenster, Plotstil, Plotstil-Tabelle, ctb, farbabhängig, Rasterung, plotstyles, stylesmanager
from: 34b35d99
---

## Was Sie erstellen

Eine PDF eines Blatts in voller Größe, dann eine schnelle PDF des Modells im Maßstab 1:100 und einen Ausdruck.

Die PDF wird im Browser erstellt; nichts wird hochgeladen. Es ist eine Vektor-PDF: Linien bleiben bei jedem Zoom scharf, und Text lässt sich durchsuchen.

## Ein Blatt plotten

1. Klicken Sie unter der Zeichnung auf den Tab des Blatts.
2. Drücken Sie {{key:Mod+P}}, klicken Sie auf {{ui:Plotten}} oder geben Sie `PLOT` ein und drücken Sie {{key:Enter}}.

Der Dialog {{ui:In PDF plotten}} öffnet sich. Er sagt, welches Blatt er plottet und auf welches Papier, „in voller Größe … wie Sie es sehen“. Die Vorschau rechts zeigt das Blatt.

3. Wählen Sie unter {{ui:Plotstil}} {{ui:Einfarbig (schwarz)}} für schwarze Linien, {{ui:Farbig (wie gezeichnet)}}, um die Farben zu behalten, {{ui:Graustufen}} oder eine eigene Tabelle (siehe [Plotstil-Tabellen](topic:plot-pdf#plot-style-tables)). Das Blatt behält diese Wahl: Sie wird mit der Zeichnung gespeichert.
4. Wählen Sie unter {{ui:Linienstärke}} eine Stiftbreite von 0,13 mm bis 0,70 mm. Linien mit der Standard-Linienstärke werden in dieser Breite gedruckt; Linien mit eigener Linienstärke (Layer oder Objekt oder der Stift ihrer Farbe in der Tabelle) in dieser.
5. Klicken Sie auf {{ui:PDF herunterladen}}.

Der Browser lädt eine PDF herunter, die nach der Zeichnung und dem Blatt benannt ist, zum Beispiel `Drawing1-A-101 Plan.pdf`. Der Verlauf meldet ihre Größe in Byte und ihr Papierformat in Millimetern.

Ein Blatt wird immer im Maßstab 1:1 auf seinem eigenen Papier geplottet. Um das Papier zu ändern, ändern Sie es am Blatt selbst (siehe [Ein Blatt einrichten](topic:sheets-and-viewports)). Layer, die nicht plotten sollen, bleiben weg, ebenso die Rahmen der Ansichtsfenster.

## Alle Blätter in einer PDF

Bei zwei oder mehr Blättern hat der Dialog {{ui:In PDF plotten}} {{ui:Alle Blätter in einer PDF}}; oder geben Sie {{cmd:PUBLISH}} ein. {{key:Enter}} nimmt jedes Blatt; `S` (Einige) fragt nach ihren Namen, durch Kommas getrennt. Eine PDF wird heruntergeladen, mit einer Seite je Blatt in der Reihenfolge der Tabs, jede in ihrer eigenen Papiergröße, und einem Lesezeichen je Blatt mit seinem Namen. Jedes Blatt wird mit seiner eigenen Plotstil-Tabelle geplottet; hat eines keine gewählt, verwendet es diejenige, die Sie im Dialog zuletzt gewählt haben, und die Stiftbreite, die Sie zuletzt gewählt haben.

## Was die PDF enthält

Eine geplottete PDF ist mehr als Linien:

- **Text ist Text.** Jeder Text wird als echter Text geschrieben, sodass Sie ihn durchsuchen und kopieren können. Nennt ein Textstil eine Schrift, die eine TrueType-Datei ist (zum Beispiel `arial.ttf`), und kann der Computer sie herausgeben, wird der Text in dieser Schrift geschrieben, und die PDF enthält eine kleine Kopie davon mit nur den verwendeten Buchstaben. Der Verlauf sagt, welche Schriften eingebettet wurden. Im Browser fragt der Browser beim ersten Mal, wenn ein Textstil eine Schrift nennt, die CadCraft nicht selbst mitbringt, vielleicht, ob CadCraft die Schriften Ihres Computers sehen darf; sagen Sie Nein, wird dieser Text in der Standardschrift gedruckt. In CadCraft Studio gibt es keine Frage: Es liest die auf Ihrem Computer installierten TrueType-Schriften (die Systemschriftordner und Ihren eigenen Schriftordner, sonst nichts), daher wird ein Textstil, der Arial, Segoe UI oder eine andere installierte TrueType-Schrift nennt, eingebettet. Eine Schrift, die der Computer nicht hat, eine OpenType-Schrift mit PostScript-Umrissen und eine Schrift, deren Lizenz das Einbetten nicht erlaubt, werden nicht eingebettet: Dieser Text wird in der Standardschrift gedruckt, und der Verlauf nennt die Schrift und ihren Textstil.
- **Layer.** Verwendet der Plot zwei oder mehr Zeichnungslayer, wird jeder einzelne zu einem Layer in der PDF (eine Zeichnung mit einem einzigen Layer hat nichts umzuschalten und bekommt daher keinen). Im Layer-Panel eines PDF-Betrachters blenden Sie einen Layer mit dem Ausschalten aus und mit dem Einschalten wieder ein. Layer, die nicht plotten sollen, sind nicht in der Datei. Der Verlauf sagt, wie viele Layer die PDF hat.
- **Wiederholte Blöcke werden einmal geschrieben.** Wird ein Block oft platziert, enthält die PDF eine Zeichnung davon und setzt sie jedes Mal erneut, sodass die Datei kleiner ist und schneller öffnet. Ein Block, der ungleichmäßig gestreckt ist, gefüllte Formen oder eine Schraffur enthält oder Text enthält und gespiegelt ist, wird wie bisher vollständig gezeichnet; ebenso Attributwerte, die sich je Block unterscheiden. Der Verlauf sagt, wie viele Einfügungen gemeinsam genutzt wurden.

## Das Modell plotten

1. Klicken Sie auf den Tab {{ui:Modell}}.
2. Drücken Sie {{key:Mod+P}}.

Der Dialog sagt, dass er das Modell auf ein Blatt Papier plottet, und zeigt weitere Einstellungen:

3. Wählen Sie unter {{ui:Bereich}}, was geplottet wird:
   - {{ui:Alles (Ausdehnung)}}: die ganze Zeichnung.
   - {{ui:Was auf dem Bildschirm ist}}: der Bereich, den Sie jetzt in der Zeichnung sehen.
   - {{ui:Ein Fenster…}}: dann klicken Sie {{ui:Wählen}}, klicken zwei Ecken in der Zeichnung an, und der Dialog kommt zurück.
4. Wählen Sie unter {{ui:Papier}} eine Größe: ISO A4 bis A0, Letter, Legal, Tabloid und ANSI C und D oder ARCH C, D und E.
5. Wählen Sie unter {{ui:Ausrichtung}} {{ui:Querformat}} oder {{ui:Hochformat}}.
6. Wählen Sie unter {{ui:Maßstab}} {{ui:Auf Papier einpassen}} oder einen Maßstab wie `1:100`.

Unter den Einstellungen meldet eine Zeile den Maßstab und wie groß der Bereich auf dem Papier wird. Ist er größer als das Papier, sagt sie es: Die Ränder werden abgeschnitten. Wählen Sie einen kleineren Maßstab, ein größeres Papier oder {{ui:Auf Papier einpassen}}.

7. Klicken Sie auf {{ui:PDF herunterladen}}.

Ein Modellplot lässt einen Rand von 5 mm rundum, weil die meisten Drucker nicht bis an den Rand drucken können. {{ui:Auf Papier einpassen}} ergibt einen krummen Maßstab (der Verlauf und die Infozeile sagen „(eingepasst)“); wählen Sie einen Standardmaßstab, wenn die Zeichnung wahr messen muss.

:::note
Maßstäbe rechnen in wirklichen Einheiten. Damit 1:100 stimmt, setzen Sie {{ui:Einheiten}} in den {{ui:Aktuellen Einstellungen}} auf das, was eine Zeicheneinheit ist. Eine Zeichnung ohne Einheiten wird als Millimeter angenommen.
:::

### In Zoll gezeichnet, und der Plot wird winzig

Ein Rechteck 36 × 24 auf ARCH-D-Papier im Maßstab 1:1 sollte das Blatt füllen, doch der Dialog sagt „Der Bereich wird 36 × 24 mm“. Die Zahlen in der Zeichnung sagen nicht, ob sie Millimeter oder Zoll sind: Das tut die Einstellung {{ui:Einheiten}} der Zeichnung, und eine Zeichnung mit {{ui:Millimeter}} oder {{ui:Ohne Einheit}} wird unabhängig vom Papier in Millimetern geplottet. Zeigen Sie Längen als `3'-0"` (das Längenformat {{ui:Architektur}}), ändert das nur, wie sie geschrieben werden; es ändert nicht die Einheiten.

1. Klicken Sie auf den Tab {{ui:Modell}} und drücken Sie {{key:Esc}}, damit nichts gewählt ist.
2. Setzen Sie in den {{ui:Aktuellen Einstellungen}} die {{ui:Einheiten}} auf {{ui:Zoll}} (oder {{ui:Fuß}}, wenn eine Einheit ein Fuß ist).
3. Öffnen Sie {{ui:In PDF plotten}} erneut: Bei {{ui:Maßstab}} 1:1 wird der Bereich nun 914,4 × 609,6 mm (36 × 24 in) und füllt das Blatt ARCH D. Der Dialog gibt die Größe in Millimetern; 25,4 mm sind 1 Zoll.

Das Setzen der {{ui:Einheiten}} ändert keine Geometrie. Der Dialog sagt das auch, wenn der Bereich nur ein kleiner Teil des Papiers ist, und nennt die Einheiten, die er liest.

## Plotstil-Tabellen

Eine Plotstil-Tabelle legt fest, wie jede der 255 Standard-Zeichnungsfarben gedruckt wird, so wie eine farbabhängige Plotstil-Tabelle (CTB) es in anderen CAD-Programmen tut. Drei sind eingebaut:

| Tabelle | Druckt |
|---|---|
| {{ui:Farbig (wie gezeichnet)}} | Jedes Objekt in seiner eigenen Farbe. |
| {{ui:Einfarbig (schwarz)}} | Jede Farbe schwarz: die übliche Wahl für Zeichnungen. |
| {{ui:Graustufen}} | Jede Farbe als ihr Grau, sodass die Farben auf einem Schwarzweißdrucker auseinanderbleiben. |

Um eine eigene zu machen, zum Beispiel rote Linien dick und schwarze, alles andere dünn:

1. Klicken Sie im Dialog {{ui:In PDF plotten}} auf {{ui:Tabellen bearbeiten…}} (oder geben Sie {{cmd:PLOTSTYLES}} ein).
2. Klicken Sie auf {{ui:Neu}} und tippen Sie einen Namen wie `Büro` in {{ui:Name}}. Um stattdessen von einer eingebauten Tabelle auszugehen, wählen Sie sie unter {{ui:Tabelle}} und klicken Sie auf {{ui:Kopieren}}.
3. Klicken Sie eine Farbe im Raster an. {{key:Shift}}+Klick wählt einen Bereich von Farben, {{key:Mod}}+Klick fügt eine weitere hinzu, und {{ui:Alle Farben wählen}} nimmt alle.
4. Legen Sie fest, wie die gewählten Farben gedruckt werden:
   - {{ui:Druckt in}}: {{ui:Eigene Farbe}}, {{ui:Schwarz}} oder {{ui:Andere Farbe…}}.
   - {{ui:Als Grau}}: die Farbe als ihr Grau.
   - {{ui:Tinte (%)}}: 100 ist volle Tinte, 50 ist halb zu Weiß (Rasterung), für Hintergrundlinien.
   - {{ui:Linienstärke}}: {{ui:Eigene Linienstärke}} behält die Linienstärke des Objekts oder Layers; ein Wert druckt jede Linie dieser Farbe in dieser Breite.
   - {{ui:Linientyp}}: Druckt jede Linie dieser Farbe mit einem anderen Linientyp (zum Beispiel alles Rote gestrichelt); {{ui:Linientyp des Objekts verwenden}} lässt sie.
   - {{ui:Linienende}} und {{ui:Linienverbindung}}: stumpfe, eckige oder runde Enden und Gehrung, Fase oder runde Ecken (rund, wie bisher, wenn Sie nichts setzen).
   - {{ui:Füllstil}}: Eine Volltonfüllung dieser Farbe wird als Schraffurlinien gedruckt (waagerechte oder senkrechte Balken, Schrägen, Kreuzschraffur, Rauten, quadratische Punkte) statt als Tinte, für Drucker und Pläne, bei denen flache Tinte zu schwer wäre.
   Die Tabelle selbst hat zwei weitere Einstellungen: {{ui:Linienstärken}}, die Breiten, die sie kennt (eine gedruckte Linie geht auf die nächste davon), und {{ui:Linientyp-Maßstab}}, ein Faktor auf die Striche jedes Linientyps, der keine ISO-Norm ist.
5. Klicken Sie auf {{ui:Fertig}}. Die Tabelle wird in der Zeichnung gehalten, und das Blatt (oder das Modell) plottet nun damit. {{ui:Abbrechen}} verwirft die Änderungen.

Eine Farbe mit eigenem Stift zeigt einen Punkt in ihrer Ecke, und ein Punkt unten, wenn sie eine Linienstärke setzt. Ein Objekt mit Echtfarbe (nicht eine der 255) verwendet den Stift der nächstliegenden Standardfarbe.

Die Zeichnung behält ihre Tabellen und die Wahl jedes Blatts, wenn Sie als DWG (2000 bis 2018) oder DXF (R12 oder 2000) speichern, und öffnet sie damit wieder. Andere Programme sehen den Namen in der Seiteneinrichtung jedes Blatts (`office.ctb`), nicht die Tabelle selbst. Eine Zeichnung aus einem anderen Programm, deren Seiteneinrichtung eine Tabelle wie `monochrome.ctb` nennt, wird mit der eingebauten Tabelle dieses Namens geplottet; für jeden anderen Namen sagt der Dialog, dass die Zeichnung ihn nicht hat, und plottet die Farben der Zeichnung, bis Sie eine Tabelle wählen oder eine mit diesem Namen machen.

### Benannte Plotstile

Eine benannte Tabelle ist eine Liste von Stilen mit Namen statt 255 Farben: {{ui:Neue benannte Tabelle}} unter {{ui:Plotstil-Tabellen}}. Tippen Sie einen Namen, klicken Sie auf {{ui:Stil hinzufügen}} und legen Sie fest, wie dieser Stil gedruckt wird (Farbe, Grau, Tinte, Linienstärke, Linientyp). {{ui:Normal}} ist das eigene Aussehen des Objekts und bleibt. Dann:

- Wählen Sie unter {{ui:Plotstil}} die benannte Tabelle für das Blatt oder das Modell.
- Im Dialog {{ui:Layer}} erscheint eine Spalte {{ui:Plotstil}}, während eine benannte Tabelle verwendet wird: Wählen Sie für jeden Layer einen Stil.
- Im rechten Panel bietet {{ui:Plotstil}} eines Objekts die Stile der Tabelle an; {{ui:Nach Layer}} verwendet den seines Layers.
- {{cmd:PLOT}} und {{cmd:PUBLISH}} drucken jedes Objekt mit seinem Stil. Linienenden, Verbindungen und Füllstile gehören zu den Farbtabellen.
- {{ui:Plotter-Datei exportieren}} schreibt eine `.stb`-Datei (benannt) oder `.ctb`-Datei (Farbe); {{ui:Importieren…}} liest eine. DWG- und DXF-Dateien behalten die Tabelle, die Stilnamen der Layer und der Objekte und sagen, dass die Zeichnung nach benannten Stilen plottet. Die Dateien werden aus der veröffentlichten Beschreibung erstellt und **wurden noch nicht gegen die eines anderen Programms geprüft**: Probieren Sie eine aus und sagen Sie uns Bescheid.

### Nur die verwendeten Farben

Eine Tabelle listet 255 Farben. Setzen Sie in {{ui:Plotstil-Tabellen}} das Häkchen bei {{ui:Nur Farben, die diese Zeichnung verwendet}}, um nur die Farben zu zeigen, in denen Objekte, Layer und die in der Zeichnung platzierten Blöcke geplottet werden. Alle 255 bleiben in der Tabelle und in der Datei.

Um eine Tabelle in einer anderen Zeichnung zu verwenden, klicken Sie in {{ui:Plotstil-Tabellen}} auf {{ui:Exportieren}} (es speichert `office.plotstyle.json`), dann {{ui:Importieren…}} in der anderen Zeichnung. {{ui:Importieren…}} nimmt auch eine `.ctb`-Datei aus einem anderen Programm: Sie wird aus der veröffentlichten Beschreibung des Formats gelesen und **noch nicht an einer echten Datei geprüft**. Die Farbe, das Raster und die Linienstärke jeder Farbe werden gelesen; Graustufen, Stiftnummern, Linientypen, Linienenden und -verbindungen sowie Füllstile nicht; eine benannte Tabelle (`.stb`) wird als benannte Tabelle gelesen. Vergleichen Sie den ersten Plot mit dem, was Sie erwarten, und schicken Sie uns die Datei, wenn sie falsch ist.

## Seiteneinrichtungen

Eine Seiteneinrichtung ist eine benannte Gruppe der Wahlen in diesem Dialog: Papier, Ausrichtung, was geplottet wird, Maßstab, Versatz, Plotstil-Tabelle und Linienstärke. Sie wird in der Zeichnung gehalten, und jedes Blatt (und das Modell) hat seine eigene aktuelle.

1. Stellen Sie im Dialog {{ui:In PDF plotten}} ein, was Sie wollen, tippen Sie einen Namen unter {{ui:Speichern unter}} und klicken Sie auf {{ui:Als Neue speichern}}. {{ui:Aktualisieren}} schreibt die Wahlen des Dialogs in die Einrichtung, die unter {{ui:Seiteneinrichtung}} gewählt ist.
2. Das nächste Mal wählen Sie die Einrichtung unter {{ui:Seiteneinrichtung}}: Papier, Ausrichtung, Bereich, Maßstab, Versatz und Plotstil-Tabelle sind ausgefüllt. Die Vorschau rechts zeigt das Ergebnis, sobald Sie etwas ändern.
3. {{ui:Verwalten…}} (oder {{cmd:PAGESETUP}}) öffnet den Manager, um Einrichtungen zu erstellen, zu ändern, zu löschen und zu kopieren und eigene Papiergrößen mit Rändern hinzuzufügen. {{ui:Plot zentrieren}} ausgeschaltet lässt Sie einen Versatz in Millimetern von der Mitte des bedruckbaren Bereichs angeben.

DWG- und DXF-2000-Dateien behalten die Einrichtungen für andere Programme, als Plot-Einstellungen jedes Blatts und als benannte Seiteneinrichtungen. Siehe {{cmd:PAGESETUP}}.

## Drucken

**Im Browser** klicken Sie auf {{ui:Drucken…}}. CadCraft erstellt die PDF und öffnet dafür den eigenen Druckdialog des Browsers. Wählen Sie dort „Tatsächliche Größe“ oder 100 % (nicht „Anpassen“), um den Maßstab zu behalten. Druckt der Browser nicht von der Seite aus, öffnet sich die PDF stattdessen in einem neuen Tab: Drucken Sie sie von dort mit {{key:Mod+P}}.

Sie können auch auf {{ui:Zum Drucken öffnen}} klicken: Die PDF öffnet sich in einem neuen Browser-Tab, und Sie drucken sie von dort.

:::safari
Safari zeigt die PDF vielleicht und wartet, bis Sie **Ablage** und dann **Drucken** verwenden.
:::

Blockiert Ihr Browser den neuen Tab, lädt CadCraft die PDF stattdessen herunter und sagt es im Verlauf. Erlauben Sie Pop-ups für die Seite, damit sie das nächste Mal in einem Tab öffnet.

**In CadCraft Studio** listet der Dialog {{ui:In PDF plotten}} die Drucker des Computers. Wählen Sie den {{ui:Drucker}}, das {{ui:Papier im Drucker}} und die Anzahl der {{ui:Kopien}}, dann klicken Sie auf {{ui:Drucken…}}. {{ui:Wie der Plot}} wählt das Papier des Druckers, das die Größe des Blatts hat (A3 für ein Blatt A3); hat der Drucker keines, nimmt es sein eigenes Papier und passt das Blatt darauf ein. Unter Windows wird das Blatt als Bild mit 300 dpi gesendet, weil Windows eine PDF ohne PDF-Programm nicht drucken kann; unter Linux und macOS geht die PDF selbst an den Druckdienst des Systems. Nichts verlässt den Computer.

## Bild- und SVG-Dateien

{{ui:PNG herunterladen}} speichert das geplottete Blatt als Bild mit 300 dpi (nur gesenkt, wenn ein sehr großes Blatt größer wäre, als der Browser erstellen kann; der Verlauf sagt es). {{ui:SVG herunterladen}} speichert es als skalierbare Zeichnung in Millimetern mit den Linien und dem Text des Plots. Beide kommen aus demselben Plot wie die PDF, mit demselben Plotstil, derselben Linienstärke und demselben Bereich. In der Zeichnung platzierte Bilder sind nur in der PDF; der Verlauf sagt, wie viele weggelassen wurden.

## Als Webseite speichern

{{ui:Webseite herunterladen}} (oder der Befehl `HTMLOUT`, der diesen Dialog öffnet) speichert das geplottete Blatt als eine einzige `.html`-Datei. Schicken Sie sie jemandem, der kein CAD-Programm hat: Sie öffnet sich in jedem Browser, offline, und lädt nichts nach. Die Datei enthält die Zeichnung als Bild aus Linien, den Text, einen Betrachter und den Dateinamen der Zeichnung; sie enthält nichts über Sie oder Ihren Computer.

Auf der Seite: Ziehen (oder ein Finger) schwenkt, das Rad oder zwei Finger zoomen am Zeiger, {{ui:Einpassen}} zeigt das ganze Blatt wieder. Linien behalten ihre Bildschirmbreite, wenn Sie zoomen. Die Liste der Layer hat ein Häkchen für jeden, und {{ui:Alle}} und {{ui:Keine}}. {{ui:Messen}} liest den Abstand zwischen zwei Klicks, mit den beiden Anteilen quer und nach oben, in den Einheiten der Zeichnung; es rastet auf das nächste Ende, die nächste Ecke oder den nächsten Mittelpunkt innerhalb von 10 Pixeln ein, und Esc beendet es. Tasten: `+` und `-` zoomen, `0` passt ein, die Pfeiltasten schwenken. Eine Zeile am Fuß der Seite nennt den Namen der Zeichnung, das Datum, die Einheiten und den Maßstab.

- Sie stammt aus demselben Plot wie die PDF, mit demselben Plotstil, derselben Linienstärke und demselben Bereich. Von einem Blatt aus verwenden Entfernungen den Maßstab des ersten Ansichtsfensters (die Seite sagt es, wenn die Ansichtsfenster abweichen).
- In der Zeichnung platzierte Bilder sind weggelassen; die Seite und der Verlauf sagen, wie viele. Die PDF enthält sie.
- Das Messen rastet auf höchstens 200.000 Punkte ein; hat eine Zeichnung mehr, sagen die Seite und der Verlauf es. Sehr große Zeichnungen ergeben eine große Datei und eine langsame Seite.
- Nicht auf der Seite: 3D, Bearbeiten, mehrere Blätter in einer Datei.

## In voller Größe über mehrere Seiten drucken

Ein Teil, das länger ist als Ihr Papier, kann trotzdem eine Schablone in voller Größe sein. Wählen Sie einen Maßstab (zum Beispiel 1:1), dann erscheint darunter das Häkchen {{ui:Über Seiten kacheln}}; es ist nicht da für {{ui:Auf Papier einpassen}} oder ein Blatt (Layout). Die Infozeile liest dann zum Beispiel „4 × 2 = 8 Seiten von ISO A4“, und die Vorschau zeichnet das Seitenraster über die ganze Zeichnung mit dem Namen jeder Seite (A1 ist oben links, A2 die nächste rechts davon, B1 die erste darunter).

1. Setzen Sie das Häkchen bei {{ui:Über Seiten kacheln}}. {{ui:Überlappung (mm)}} ist, wie viel benachbarte Seiten gemeinsam haben (standardmäßig 10). Setzen Sie das Häkchen bei {{ui:Leere Seiten weglassen}}, um Seiten ohne etwas darauf zu überspringen (ein L-förmiges Teil hat eine); sie sind in der Vorschau schraffiert.
2. {{ui:PDF herunterladen}} schreibt eine PDF mit einer Seite für jede Kachel. Jede Seite hat gestrichelte Beschnittlinien, ein Passkreuz in einem kleinen Kreis, wo sich die Beschnittlinien treffen (dasselbe Kreuz ist auf beiden Nachbarn gedruckt, innerhalb der Überlappung), ihren Namen und „Seite k von n“ im Rand. Seite 1 hat außerdem ein 100-mm-Lineal und eine kleine Karte der Seiten.
3. **Mit 100 % drucken, nicht auf die Seite einpassen.** Messen Sie das Lineal auf Seite 1: Es muss 100 mm sein. Ist es nicht so, hat der Drucker die Seite skaliert.
4. Schneiden Sie entlang der Beschnittlinien, legen Sie die Kreuze aufeinander und kleben Sie die Seiten zusammen.

- Die Seiten haben rundum einen Rand von 10 mm für die Markierungen und Beschriftungen. Die Seitenzahl ist auf 200 begrenzt: Wählen Sie ein größeres Papier oder einen kleineren Maßstab, wenn das Fenster es verlangt.
- Gekachelte Plots gibt es nur als PDF: PNG, SVG und die Webseite werden nicht angeboten, solange das Häkchen gesetzt ist. {{ui:Über Seiten kacheln}}, die Überlappung und die Wahl leerer Seiten werden mit den anderen gemerkt, und eine Seiteneinrichtung behält sie mit ihrem Maßstab.
- Bilder und Punktwolken werden nicht gekachelt: Eine Seite mit einem davon ist nie leer.

## Bilder

Bilder drucken mit ihrer eigenen Auflösung, unter den Linien. {{ui:Bilder}} im Dialog begrenzt sie auf 600, 300 oder 150 dpi für eine kleinere Datei. Linien, Text und Schraffuren bleiben immer scharf (Vektor), und Transparenz bleibt Transparenz. Siehe [Bilder in einer Zeichnung](topic:pictures).

## Einstellungen, die gemerkt werden

Der Dialog merkt sich Ihr letztes Papier, Ihre letzte Ausrichtung, den letzten Maßstab und die letzte Linienstärke in diesem Browser. Die Plotstil-Tabelle wird mit jedem Blatt in der Zeichnung gehalten; ein Blatt ohne gewählte beginnt mit der, die Sie zuletzt gewählt haben. Ein gewähltes Fenster bleibt, bis Sie die Seite neu laden; danach beginnt der Dialog bei {{ui:Alles (Ausdehnung)}}.

## Häufige Fehler

- **Die PDF ist leer oder die Schaltflächen sind grau.** Es gibt nichts zu plotten (ein leeres Modell), oder {{ui:Ein Fenster…}} ist gewählt und noch kein Fenster gewählt („Wählen Sie das Fenster zum Plotten.“).
- **Text zeigt „?“ in der PDF.** Text auf Polnisch, Tschechisch, Kyrillisch, Griechisch und den anderen Schriften Europas wird als er selbst gedruckt: Die PDF enthält dann die Buchstaben, die sie braucht (aus der Schrift Liberation Sans, die die Breiten von Helvetica hat), und der Text lässt sich weiterhin auswählen und durchsuchen. Chinesischer, japanischer und koreanischer Text wird ebenfalls als er selbst gedruckt: Hat eine Zeichnung ihn, holt der Plot eine größere Schrift (etwa 10 MB, einmal), und die PDF enthält nur die verwendeten Zeichen; deshalb braucht er beim ersten Mal eine Verbindung (nicht in einer Offline-Kopie, die vorher gespeichert wurde). Hebräisch wird aus derselben eingebetteten Schrift wie lateinischer Text gedruckt, und arabischer, persischer und urdu-Text lässt den Plot eine weitere Schrift holen (unter 1 MB, einmal); Zeilen von rechts nach links werden geordnet und ihre Buchstaben verbunden (siehe [Text](topic:text)). Seltene Ideogramme außerhalb dieser Schriften und Schriftsysteme mit komplexem Formen wie Hindi werden als „?“ gedruckt, und der Verlauf zählt sie.
- **Alle Linien sind gleich dick.** Ihre Linienstärke ist die Standardstärke: Geben Sie Layern oder Objekten eine {{ui:Linienstärke}} im rechten Panel (siehe [Linienstärken und Linientypen](topic:units-papers-scales#line-weights-and-linetypes)), oder setzen Sie Linienstärken je Farbe in einer [Plotstil-Tabelle](topic:plot-pdf#plot-style-tables).
- **„(nicht in dieser Zeichnung)“ neben dem Plotstil.** Die Zeichnung stammt aus einem anderen Programm und nennt eine Tabelle, die sie nicht enthält. Wählen Sie eine der Tabellen oder machen Sie eine mit diesem Namen.
- **Konstruktionslinien wurden gedruckt.** Setzen Sie ihren Layer so, dass er nicht plottet: Klicken Sie im Panel {{ui:Layer}} auf seine Druckerschaltfläche.
- **Der Ausdruck hat die falsche Größe.** Der Drucker hat ihn skaliert. Drucken Sie in tatsächlicher Größe.
- **{{key:Mod+P}} öffnete den Druckdialog des Browsers.** Der Cursor war in einem Feld im rechten Panel, oder ein anderer Dialog war offen. Drücken Sie {{key:Enter}} oder {{key:Esc}}, um das Feld zu verlassen, und versuchen Sie es erneut, oder klicken Sie auf {{ui:Plotten}}.
- **{{key:Mod+P}} tat nichts.** Ein Befehl läuft. Drücken Sie zuerst {{key:Esc}}.
