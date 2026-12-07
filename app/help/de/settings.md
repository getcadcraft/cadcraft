---
title: Einstellungen von CadCraft
summary: Die Einstellungen der Zeichen-App: Cursorgröße, wo eine eingefügte Kopie am Cursor hängt, was ein Klick mit der Auswahl macht, wie viele Zeilen die Symbolleiste benutzt, wo die Befehlszeile sitzt und wie hoch sie ist, ein kompakter oberer Bereich und die Eckenanzeige.
keywords: Befehlszeile, schwebende Befehlszeile, schweben, andocken, eine Zeile, f2, Befehlsverlauf, commandline, cmdline, toparea, oberer Bereich, kompakt, cursorsize, Fadenkreuz Vollbild, Cursor Vollbild, randlos, Symbolleistenzeilen, Symbolleistenanzeige, strg f1, Einstellungen, Voreinstellungen, Optionen, Eckenanzeige, ViewCube, Achsensymbol, Cursor, Fadenkreuz, Auswahlfeld, Einfügepunkt, Basispunkt, Objekte anklicken, Auswahl, pickadd, Umschalt, zurücksetzen, Einstellungen durchsuchen, Einstellung finden
from: 7e967740
---

Öffnen Sie die {{ui:Einstellungen}} mit dem Zahnrad in der Leiste oder mit {{key:Mod+,}}. Der erste Tab, {{ui:CadCraft}}, enthält die Einstellungen, die zu dieser App gehören; {{ui:Allgemein}} enthält die, die jede App der Familie teilt (Design, Textgröße und Breiten der Panels, Aussehen und Reihenfolge der Symbolleiste). Die Einstellungen von CadCraft gibt es nur in der App: Sie ändern sie hier, und dieser Browser merkt sie sich. {{ui:Einstellungen von CadCraft zurücksetzen}} setzt jede davon auf den Anfang zurück.

## Cursor

**Klein**, **Mittel** (der Start), **Groß** oder **Vollbild**: die Größe des Fadenkreuzes und des Auswahlfelds in der Zeichnung. Ein größeres Auswahlfeld wählt Objekte auch aus etwas weiterer Entfernung, was auf einem Touchscreen oder bei einer sehr feinen Zeichnung hilft.

**Vollbild** lässt die beiden Linien des Fadenkreuzes über die ganze Zeichnung laufen, auch wenn kein Befehl läuft, damit Sie mit dem Auge prüfen können, ob zwei Dinge über die ganze Ansicht fluchten. Ist die Ansicht geteilt, bleiben die Linien im Teilfenster, in dem Sie arbeiten. Das entspricht {{cmd:CURSORSIZE}} 100 in AutoCAD: Geben Sie {{cmd:CURSORSIZE}} und 100 für Vollbild ein; eine kleinere Zahl wählt die nächste Größe (unter 5 Klein, 5 bis 9 Mittel, 10 bis 99 Groß).

## Einfügepunkt

Wo eine eingefügte Kopie nach {{key:Mod+V}} ({{cmd:PASTECLIP}}) am Cursor hängt, bis Sie klicken:

- **Untere linke Ecke** (der Start): die untere linke Ecke der Ausdehnung der kopierten Objekte, wie in AutoCAD.
- **Mitte**: die Mitte ihrer Ausdehnung. Praktisch, um ein Symbol nach Augenmaß zu setzen.

Eine Kopie, die mit `COPYBASE` gemacht wurde, hängt immer am Basispunkt, den Sie gewählt haben. {{ui:An gleicher Position einfügen}} ({{key:Mod+Shift+V}}) ignoriert diese Einstellung: Es behält die ursprünglichen Koordinaten. Siehe [Kopieren, Einfügen und Duplizieren](topic:copy-paste).

## Objekte anklicken

Was ein Klick in der Zeichnung mit der Auswahl macht, wenn kein Befehl läuft:

- **Ergänzt die Auswahl** (der Start): Jeder Klick oder jedes Fenster fügt Objekte hinzu; {{key:Shift}}+Klick oder ein {{key:Shift}}+Fenster nimmt sie heraus.
- **Ersetzt die Auswahl**: Ein Klick oder Fenster wählt nur, was es erfasst. {{key:Shift}}+Klick fügt ein Objekt hinzu oder nimmt ein bereits gewähltes heraus; ein {{key:Shift}}+Fenster fügt hinzu.

Bei einer Eingabeaufforderung `Objekte wählen:` innerhalb eines Befehls fügen Klicks immer hinzu (und {{key:Shift}} entfernt), was auch immer diese Einstellung sagt. Siehe [Objekte wählen](topic:select-objects).

## Klick auf eine leere Stelle

Was ein Klick dort macht, wo kein Objekt ist, wenn kein Befehl läuft. Auf beide Arten beginnt er ein Auswahlfenster (ein zweiter Klick beendet es).

- **Hebt die Auswahl auf** (der Start): Was gewählt war, wird losgelassen. Halten Sie {{key:Shift}} beim Klicken, um es zu behalten. Beendet der zweite Klick dann ein Fenster, kommt, was gewählt war, zurück, und das Fenster ergänzt es, sodass Sie mit mehreren Fenstern nacheinander wählen können.
- **Behält die Auswahl**: Die Auswahl bleibt, wie in anderen Zeichenprogrammen; das Fenster ergänzt sie. Drücken Sie {{key:Esc}}, um die Auswahl aufzuheben.

## Ziehen zum Wählen

Was Drücken und Ziehen auf einer leeren Stelle zeichnet:

- **Lasso** (der Start): eine Freihandkontur. Bewegen Sie zuerst nach rechts, wählt es, was ganz darin liegt; zuerst nach links, was es berührt; {{key:Space}} während des Ziehens wechselt zwischen Fenster, Kreuzen und Zaun.
- **Rechteck**: der Rahmen, wie ein Klick und ein zweiter Klick ihn zeichnen.

{{cmd:LASSOMODE}} `1` oder `0` setzt dasselbe. Siehe [Lasso-Auswahl](topic:lasso-selection).

## Ziehen zum Stutzen und Dehnen

Was Drücken auf einer leeren Stelle und Ziehen bei {{cmd:TRIM}} und {{cmd:EXTEND}} tut:

- **Ein Pfad** (der Start): ein Freihandpfad; jedes Stück, das er kreuzt, wird gestutzt (oder gedehnt).
- **Ein Fenster**: ein Rahmen; jedes Stück, das er berührt, wird gestutzt, wie es die Option `C` tut.

Siehe [Stutzen und Dehnen](topic:trim-and-extend).

## Position der Symbolleiste

{{ui:CadCraft}} › {{ui:Position der Symbolleiste}}: **Oben** (der Start, wie es immer war), **Unten**, **Links** oder **Rechts**. Links oder rechts stapeln sich die Werkzeuggruppen in einer Spalte, die scrollt, wenn sie höher ist als das Fenster, und die Schaltflächen brechen zu zwei oder drei pro Zeile um. Die Wahl wird mit Ihren Einstellungen gespeichert, und {{cmd:TOOLBARDOCK}} (`TBDOCK`) setzt sie über die Befehlszeile. {{ui:Allgemein}} › {{ui:Layout zurücksetzen}} setzt die Symbolleiste wieder oben.

Die Leisten der Menüstile sitzen in der Symbolleiste und wandern mit ihr, aber der Stil {{ui:Band}} ist dafür gemacht, oben oder unten zu verlaufen: An einer Seite bekommt er eine schmale Spalte, die scrollt. Auf einem Telefon bleibt die Symbolleiste dort, wo das Telefonlayout sie hinsetzt.

## Zeilen der Symbolleiste

Wie viele Zeilen die Werkzeuge oberhalb der Zeichnung benutzen, in der Symbolleiste von CadCraft und in den Stilen {{ui:Klassisch zeichnen}} und {{ui:Band}}:

- **Umbrechen, um zu passen** (der Start): Die Werkzeuge brechen auf die Breite des Fensters um.
- **2 Zeilen**: höchstens zwei Zeilen. Brechen die Werkzeuge bei dieser Breite auf zwei oder weniger Zeilen um, brechen sie einfach um; andernfalls stehen sie in zwei Zeilen, die seitlich scrollen.
- **1 Zeile**: eine Zeile, die seitlich scrollt, was der Zeichnung den meisten Platz lässt.

{{key:Shift+Ctrl+F1}} schaltet durch die drei, und {{cmd:TOOLBARROWS}} setzt eine. Was die Schaltflächen zeigen (Symbole und Text, nur Symbole oder nur Text), ist eine Einstellung von {{ui:Allgemein}} › {{ui:Symbolleiste}}; {{key:Ctrl+F1}} schaltet durch sie, und {{cmd:TOOLBAR}} setzt sie.

## Befehlszeile

Die Befehlszeile kann unten unter der Zeichnung angedockt bleiben, wie sie es immer war, oder darüber schweben, und sie kann so schmal sein wie eine Zeile.

- **Schwebend machen.** Ziehen Sie den Griff an ihrem linken Ende in die Zeichnung, oder wählen Sie {{ui:Über der Zeichnung schweben}} in ihrem Menü {{ui:Optionen der Befehlszeile}} (die drei Punkte an ihrem rechten Ende). Ziehen Sie den Griff erneut, um sie zu verschieben; ihr Platz bleibt erhalten, wenn sich die Fenstergröße ändert. Ziehen Sie ihre rechte Kante, um sie breiter oder schmaler zu machen. Legen Sie sie auf der Statusleiste ab oder wählen Sie {{ui:Unten andocken}}, um sie wieder anzudocken.
- **Dünner oder höher machen.** Ziehen Sie ihre obere Kante: Jeder Schritt ist eine Zeile des Verlaufs. Bis auf null Zeilen ist sie eine **einzeilige Befehlszeile**: nur die Eingabeaufforderung und was Sie tippen, und eine neue Meldung erscheint kurz darüber. Ein Doppelklick auf die obere Kante wechselt zwischen einer Zeile und der Höhe, die Sie vorher hatten.
- **Der Verlauf.** {{key:F2}} oder die Uhr-Schaltfläche auf der Befehlszeile ({{ui:Befehlsverlauf (F2)}}) öffnet den ganzen Verlauf über der Zeile (darunter, wenn die schwebende Zeile nahe am oberen Rand des Fensters liegt). Das Tippen geht weiterhin an die Befehlszeile; {{key:PageUp}} und {{key:PageDown}} scrollen den Verlauf, und {{key:Esc}}, {{key:F2}} oder ein Klick woanders schließt ihn. Eine eigene Taste auf F2 hat hier Vorrang.
- **Von der Tastatur.** Der Griff ist eine Schaltfläche: Ist er fokussiert, bewegen die Pfeiltasten eine schwebende Befehlszeile (mit {{key:Shift}} in größeren Schritten); {{key:Up}} macht eine angedockte schwebend, und {{key:Down}} am unteren Rand dockt sie an. Die obere Kante ist ein Trenner: {{key:Up}} und {{key:Down}} fügen eine Zeile hinzu oder nehmen eine weg, {{key:Home}} macht sie einzeilig, {{key:End}} die höchste. Bildschirmleser hören weiterhin jede Meldung, auch in der einzeiligen Befehlszeile.

{{ui:CadCraft}} › {{ui:Befehlszeile}} hat dieselben Wahlen: {{ui:Unten angedockt}} oder {{ui:Schwebend}}, {{ui:Angezeigte Verlaufszeilen}} (0 bis 12) und {{ui:Standardhöhe}}. {{cmd:COMMANDLINE}} (`CMDLINE`) setzt sie über die Befehlszeile. Platz und Höhe werden für CadCraft in diesem Browser zusammen mit dem übrigen Layout gehalten, sodass eine gespeicherte Arbeitsumgebung sie mitführt; {{ui:Allgemein}} › {{ui:Layout zurücksetzen}} dockt die Befehlszeile wieder auf ihrer Standardhöhe an. Auf einem Telefon bleibt die Befehlszeile angedockt mit einer Zeile Verlauf; die Verlaufsschaltfläche funktioniert dort ebenfalls.

{{ui:CadCraft}} › {{ui:Optionsbuchstaben}} behält die Buchstaben, die Sie für Befehlsoptionen gewählt haben: {{ui:Bearbeiten…}} öffnet die Datei, {{ui:Importieren…}} ersetzt sie durch eine Datei Ihrer Wahl, und {{ui:Exportieren}} speichert sie. Siehe [Befehlsoptionen eigene Buchstaben geben](topic:option-letters).

Ist das Fenster niedrig und die Layoutprüfung bietet ein knapperes Layout an, schaltet ihr {{ui:Ja}} die Befehlszeile ebenfalls auf eine Zeile, wenn die Zeichnung nach den Symbolleisten immer noch zu kurz ist.

## Layer nach Art

{{ui:Einstellungen}} › {{ui:Zeichnung}} › {{ui:Layer nach Art}}: der Layer, auf dem neue Bemaßungen, Schraffuren, Tabellen, Revisionswolken, Ansichtsfenster und andere Objektarten landen, unabhängig davon, welcher Layer aktuell ist. Es wird in der Zeichnung gehalten. Siehe [Ein Layer für jede Art von Objekt](topic:layers#a-layer-for-each-kind-of-object). {{cmd:KINDLAYER}} setzt es über die Befehlszeile.

## Oberer Bereich

{{ui:CadCraft}} › {{ui:Oberer Bereich}}: **Standard** (der Start) oder **Kompakt**. Kompakt hält die Leisten oberhalb der Zeichnung in jedem Menüstil klein: Die Gruppennamen und die Wörter unter den Symbolen entfallen (die Tooltips und Bildschirmleser haben sie weiterhin), und die Schaltflächen sind enger. Es arbeitet mit [Zeilen der Symbolleiste](topic:settings#toolbar-rows) zusammen: Kompakt und **1 Zeile** lassen der Zeichnung den meisten Platz. {{cmd:TOPAREA}} setzt es.

## Eckenanzeige

Was in der Ecke der Zeichnung sitzt:

- **Automatisch** (der Start): das Achsensymbol auf dem Tab {{ui:Modell}} und der ViewCube auf dem Tab {{ui:3D}}.
- **Achsensymbol**: die Markierung X und Y unten links auf dem Tab {{ui:Modell}}, und eine kleine Markierung X, Y und Z auf dem Tab {{ui:3D}}.
- **ViewCube**: ein Würfel oben rechts auf beiden Tabs. Auf dem Tab {{ui:Modell}} zeigt er die Zeichnung von oben, und ein Klick auf eine andere Fläche, Kante oder Ecke öffnet den Tab {{ui:3D}} mit Blick von dort. Auf dem 3D-Tab dreht er sich mit der Ansicht: Klicken Sie, um von einer Seite zu schauen, ziehen Sie, um zu kreisen, und das Haus bringt Sie zurück zur isometrischen Ansicht. Siehe [Im 3D-Modell](topic:3d-solids).
- **Keine**: nichts in der Ecke.

Blätter zeigen keines von beiden.

## Länge und Fläche der Auswahl

- **In der Statusleiste** (der Start): Sind Objekte gewählt, zeigt die Statusleiste ihre Gesamtlänge und die Gesamtfläche der geschlossenen. Siehe [Summen einer Auswahl](topic:properties-panel#totals-of-a-selection).
- **Ausgeblendet**: Die Statusleiste lässt sie weg. Die Eigenschaften zeigen sie für mehrere Objekte weiterhin.

## Raster, Ortho und Fänge

Diese stehen nicht im Dialog: Die Schaltflächen {{ui:Raster}}, {{ui:Ortho}} und {{ui:Fang}} in der Statusleiste (oder {{key:F7}}, {{key:F8}}, {{key:F3}}) und die Liste der Objektfänge daneben werden gemerkt, wie Sie sie verlassen. Siehe [An Punkten auf Objekten einrasten](topic:object-snaps).

## Einstellungen durchsuchen

Geben Sie in das Feld **Einstellungen durchsuchen** oben in den {{ui:Einstellungen}} ein (oder drücken Sie {{key:Ctrl+F}}, während die Einstellungen offen sind), um eine Einstellung zu finden, ohne zu wissen, in welchem Tab oder Abschnitt sie steht. Die Suche sieht auf den Namen der Einstellung, ihren Hilfetext und den Namen des Abschnitts, in dem sie liegt, in beiden Tabs. Jedes Wort, das Sie tippen, verengt die Liste; ein Abschnitt, dessen eigener Name passt, zeigt alles darin. Während Sie suchen, weicht die Liste der Abschnitte zurück, und jeder Treffer wird nacheinander gezeigt, wobei zusammengeklappte Teile mit einem Treffer geöffnet werden. Passt nichts, sagen die Einstellungen „Keine Einstellung passt“. Drücken Sie {{key:Esc}}, um das Feld zu leeren (erneut drücken, um die Einstellungen zu schließen), oder wählen Sie einen Tab, um zur normalen Ansicht zurückzukehren.
