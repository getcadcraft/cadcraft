---
title: Einen Plan bemaßen
summary: Lineare, ausgerichtete, Winkel-, Radius- und Durchmesserbemaßungen hinzufügen, mit Weiterführender Bemaßung und Basislinie aneinanderreihen und den Text überschreiben.
keywords: Bemaßung, dim, dimlinear, dli, dimaligned, dimangular, dimradius, dimdiameter, dimcontinue, dimbaseline, Kette, Reihe, beschriften, Bemaßungswerkzeug, finden, Symbolleiste, messen, mm, cm, m, km, Einheiten, Textgriff, Bemaßungstext verschieben, dimtedit, Winkeltext, Text innerhalb Bogen
from: 7468323b
---

## Was Sie erstellen

Einen bemaßten Raum: Gesamtbreite und -höhe, eine Reihe von Bemaßungen entlang einer Wand, eine schräge Wand, eine gebogene Ecke und einen Winkel.

Lesen Sie vorher [Bemaßungsmaße festlegen](topic:dimension-settings), wenn Ihre Zeichnung groß ist: Der Bemaßungstext ist standardmäßig 2.5 Zeicheneinheiten hoch, was in einer in Millimetern gemessenen Zeichnung winzig ist. Für die folgenden Schritte geben Sie zuerst `DIMSCALE` ein, drücken {{key:Enter}}, geben `50` ein und drücken {{key:Enter}}.

## Wo die Bemaßungswerkzeuge sind

Mit dem Menüstil CadCraft (dem, mit dem CadCraft startet) liegen die Bemaßungswerkzeuge in der Symbolleiste über der Zeichnung, in der Gruppe {{ui:Beschriften}}: {{ui:Linear}}, {{ui:Ausgerichtet}}, {{ui:Winkel}}, {{ui:Radius}} und {{ui:Durchmesser}}. Das Menü {{ui:Mehr}} der Gruppe enthält {{ui:Weiterführende Bemaßung}} und {{ui:Basislinienbemaßung}}. Halten Sie den Zeiger über eine Schaltfläche, um zu sehen, was sie tut.

- Mit dem Menüstil {{ui:Klassisches Zeichnen}} oder {{ui:Menüband}} öffnen Sie die Registerkarte {{ui:Beschriften}}: Die Werkzeuge liegen in deren Bereich {{ui:Bemaßungen}}. {{ui:Klassisches Zeichnen}} hat {{ui:Linear}} außerdem auf der Registerkarte {{ui:Start}}, unter {{ui:Beschriftung}}. Siehe [Menüs, Tasten und Maus](topic:menus-keys-and-mouse).
- Oder geben Sie den Befehl in der Befehlszeile unter der Zeichnung ein und drücken Sie {{key:Enter}}: `DLI` (linear), `DAL` (ausgerichtet), `DAN` (Winkel), `DRA` (Radius), `DDI` (Durchmesser), `DCO` (weiterführend), `DBA` (Basislinie).
- Auf einem schmalen Bildschirm ist die Symbolleiste einzeilig: Wischen Sie seitlich, um {{ui:Beschriften}} zu erreichen.

Um Längen in Millimetern, Zentimetern, Metern oder Kilometern anzuzeigen, siehe [Bemaßungen in mm, cm, m oder km](topic:dimension-settings#dimensions-in-mm-cm-m-or-km).

## Etwas zum Bemaßen zeichnen

1. `PL` eingeben und {{key:Enter}} drücken.
2. `0,0` eingeben und {{key:Enter}} drücken.
3. `@6000,0` eingeben und {{key:Enter}} drücken.
4. `@1500<60` eingeben und {{key:Enter}} drücken.
5. `@0,2700` eingeben und {{key:Enter}} drücken.
6. `@-6750,0` eingeben und {{key:Enter}} drücken.
7. `C` eingeben und {{key:Enter}} drücken. Der Umriss schließt sich.
8. `C` eingeben und {{key:Enter}} drücken, um einen Kreis zu beginnen.
9. Im Raum klicken, abseits der Wände, für den Mittelpunkt.
10. `600` eingeben und {{key:Enter}} drücken. Das ist eine Stütze.
11. {{ui:Grenzen}} klicken.

## Linear: waagerecht oder senkrecht

1. `DLI` eingeben und {{key:Enter}} drücken.
2. Bei `Ersten Maßhilfslinien-Ursprung angeben` am unteren linken Eck einrasten (Endpunkt) und klicken.
3. Bei `Zweiten Maßhilfslinien-Ursprung angeben` am unteren rechten Eck einrasten und klicken.
4. Das Fadenkreuz unter den Raum bewegen. Die Bemaßung folgt, waagerecht.
5. Klicken, um die Maßlinie zu platzieren.

Der Verlauf sagt `Bemaßungstext = 6000`.

Wo Sie die Linie platzieren, entscheidet die Richtung: unterhalb oder oberhalb ergibt eine waagerechte Bemaßung, links oder rechts eine senkrechte. Um es zu erzwingen, geben Sie `H` (waagerecht), `V` (senkrecht) oder `R` (gedreht, dann einen Winkel) ein, bevor Sie platzieren.

:::tip
Drücken Sie bei der ersten Abfrage {{key:Enter}}, statt einen Punkt zu wählen, und klicken Sie dann eine Linie, einen Bogen, einen Kreis oder ein Polyliniensegment an. CadCraft nimmt beide Enden für Sie.
:::

## Weiterführend: eine Reihe von Bemaßungen

{{cmd:DIMCONTINUE}} ({{ui:Beschriften}} › {{ui:Mehr}} › {{ui:Weiterführende Bemaßung}}, oder `DCO`) setzt von der letzten linearen oder ausgerichteten Bemaßung fort, die Sie gemacht haben, wobei jede neue dort beginnt, wo die letzte endete.

1. `DLI` eingeben und {{key:Enter}} drücken.
2. `0,0` eingeben und {{key:Enter}} drücken für den ersten Ursprung.
3. `2000,0` eingeben und {{key:Enter}} drücken für den zweiten Ursprung.
4. Unterhalb des Raums klicken, um sie zu platzieren.
5. `DCO` eingeben und {{key:Enter}} drücken.
6. `4500,0` eingeben und {{key:Enter}} drücken. Eine zweite Bemaßung folgt auf die erste, auf derselben Linie.
7. Am unteren rechten Eck einrasten und klicken. Eine dritte schließt die Reihe ab.
8. {{key:Enter}} drücken, um den Befehl zu beenden.

:::note
Hier sind die Punkte absichtlich als absolute Koordinaten eingegeben. Ein `@`-Punkt zählt ab dem letzten Punkt, den Sie gegeben haben, und der letzte Punkt ist dort, wo Sie die vorige Maßlinie platziert haben, nicht das Ende der Bemaßung. Absolute Punkte, Fänge oder eine nackte Entfernung bei eingeschaltetem {{ui:Ortho}} sind in einer Bemaßungsreihe sicherer.
:::

Geben Sie `U` ein und drücken Sie {{key:Enter}}, um die letzte Bemaßung der Reihe zurückzunehmen, ohne den Befehl zu verlassen.

## Basislinie: Bemaßungen von einer Linie gestapelt

{{cmd:DIMBASELINE}} ({{ui:Beschriften}} › {{ui:Mehr}} › {{ui:Basislinienbemaßung}}, oder `DBA`) misst jede neue Bemaßung vom ersten Ursprung der letzten und staffelt jede einen Schritt weiter nach außen.

1. `DLI` eingeben und {{key:Enter}} drücken.
2. Am unteren linken Eck einrasten und klicken.
3. Am oberen linken Eck einrasten und klicken.
4. Das Fadenkreuz links vom Raum bewegen und klicken. Eine senkrechte Bemaßung erscheint.
5. `DBA` eingeben und {{key:Enter}} drücken.
6. Am oberen Ende der 60-Grad-Wand einrasten (Endpunkt) und klicken. Eine zweite senkrechte Bemaßung erscheint, einen Schritt weiter außen als die erste.
7. {{key:Enter}} drücken, um zu beenden.

## Ausgerichtet: wahre Länge einer schrägen Linie

1. `DAL` eingeben und {{key:Enter}} drücken.
2. {{key:Enter}} drücken, um ein Objekt zu wählen.
3. Die 60-Grad-Wand anklicken.
4. Nach außen bewegen und klicken, um zu platzieren.

Der Text lautet 1500: die wahre Länge, entlang der Wand gemessen.

## Radius und Durchmesser

1. `DRA` eingeben und {{key:Enter}} drücken.
2. Den Kreis der Stütze anklicken.
3. Das Fadenkreuz bewegen. Die Führungslinie zeigt vom Mittelpunkt zum Fadenkreuz.
4. Klicken, um den Text zu platzieren.

Der Text lautet `R600`. {{cmd:DIMDIAMETER}} (`DDI`) macht dasselbe mit einem ⌀-Zeichen und dem Durchmesser.

## Winkel

Die Wände sind hier eine Polylinie, daher messen Sie die Ecke über ihren Scheitelpunkt. (Zwischen zwei getrennten Linien können Sie stattdessen die Linien anklicken.)

1. `DAN` eingeben und {{key:Enter}} drücken.
2. Bei `Bogen, Kreis oder Linie wählen oder Enter für einen Scheitelpunkt` {{key:Enter}} drücken.
3. Bei `Winkelscheitelpunkt angeben` am unteren rechten Eck einrasten und klicken.
4. Bei `Ersten Winkelendpunkt angeben` am unteren linken Eck einrasten und klicken.
5. Bei `Zweiten Winkelendpunkt angeben` am oberen Ende der 60-Grad-Wand einrasten und klicken.
6. Das Fadenkreuz innerhalb des Raums nahe der Ecke bewegen und klicken.

Der Text lautet `120°`, der Innenwinkel der Ecke. Auf der anderen Seite der Ecke platziert, misst die Bemaßung stattdessen den Winkel auf dieser Seite. Klicken Sie bei der ersten Abfrage einen Bogen an, um den Winkel zu bemaßen, den er umspannt, oder zwei Linien, um den Winkel zwischen ihnen zu bemaßen.

Der Winkel sitzt auf der Mitte des Bogens, der um ihn herum unterbrochen ist; ist der Bogen zu kurz dafür, steht der Text außerhalb. Um es zu wählen, klicken Sie die Bemaßung an und setzen in {{ui:Eigenschaften}} › {{ui:Text}} den {{ui:Winkeltext}} auf {{ui:Auf dem Bogen}}, {{ui:Außerhalb des Bogens}} oder {{ui:Innerhalb des Bogens}}. Dieselbe Einstellung steht in einem Bemaßungsstil ({{cmd:DIMSTYLE}}, {{ui:Ändern…}}).

## Den Text mit seinem Griff verschieben

Jede Bemaßung hat einen Griff in der Mitte ihres Textes, zusätzlich zu den Griffen auf ihren Punkten.

1. Klicken Sie die Bemaßung an. Blaue Griffe erscheinen auf ihren Punkten und einer auf dem Text.
2. Klicken Sie den Griff am Text.
3. Klicken Sie, wohin der Text soll. Fänge und Ortho gelten.

Der Text bleibt, wo Sie ihn hingelegt haben, und die Bemaßung misst weiter: Ihre Linien und der Bogen werden darunter ganz gezeichnet. Bei einer linearen oder ausgerichteten Bemaßung sitzt der Griff, der die Maßlinie verschiebt, am Ende der Linie; bei einer Winkelbemaßung sitzt er entlang des Bogens, nahe seinem ersten Ende.

Um den Text dorthin zurückzusetzen, wohin der Stil ihn legt, geben Sie {{cmd:DIMTEDIT}} ein, wählen die Bemaßung und antworten mit `H` (Start). Eine DWG- oder DXF-Datei behält die Position: Der Text ist dort in anderen Programmen, und CadCraft findet ihn beim Öffnen der Datei wieder.

## Den Text ändern

Um eigenen Text zu schreiben, geben Sie `T` ein und drücken {{key:Enter}}, bevor Sie die Bemaßung platzieren, und tippen dann den Text. In Ihrem Text steht `<>` für den gemessenen Wert: `<> TYP.` ergibt `6000 TYP.`. Drücken Sie {{key:Enter}} auf einer leeren Zeile, um den gemessenen Wert zu behalten.

Um eine vorhandene Bemaßung zu ändern:

1. Klicken Sie sie an.
2. Im rechten Bereich tippen Sie in {{ui:Text}}. Lassen Sie das Feld leer für den gemessenen Wert.
3. Drücken Sie {{key:Enter}}.

## Bemaßungen folgen der Geometrie

Eine Bemaßung merkt sich ihre Punkte. Ziehen Sie einen ihrer Griffe, oder verschieben, drehen oder skalieren Sie sie zusammen mit den Objekten, die sie misst, und sie misst neu. Strecken Sie die Geometrie, ohne die Bemaßung zu verschieben, folgt die Bemaßung nicht: Sie behält ihre eigenen Punkte.

## Häufige Fehler

- **Text und Pfeile sind winzig oder riesig.** Setzen Sie den Gesamtmaßstab: siehe [Bemaßungsmaße festlegen](topic:dimension-settings).
- **„Wählen Sie einen Punkt innerhalb des Winkels, den Sie messen wollen.“** Der Punkt, den Sie für eine Winkelbemaßung angeklickt haben, liegt auf einem der Schenkel. Verschieben Sie ihn in den Winkel.
- **Weiterführend begann bei der falschen Bemaßung.** Es setzt immer von der letzten linearen oder ausgerichteten Bemaßung fort, die in dieser Sitzung gemacht wurde. Machen (oder erneut machen) Sie zuerst die, von der fortgesetzt werden soll.
- **Die Bemaßung kam senkrecht heraus.** Sie haben sie seitlich platziert. Geben Sie `H` ein, bevor Sie platzieren.
- **Fuß und Zoll.** Setzen Sie zuerst das Längenformat der Zeichnung auf {{ui:Architektur}} oder das {{ui:Format}} einer Bemaßung in {{ui:Eigenschaften}}: siehe [Fuß und Zoll in Bemaßungen](topic:dimension-settings#feet-and-inches-in-dimensions).
- **Die Zahlen sind nicht in der Einheit, die Sie wollen.** Wählen Sie {{ui:Einheiten im Text}}: siehe [Bemaßungen in mm, cm, m oder km](topic:dimension-settings#dimensions-in-mm-cm-m-or-km).
