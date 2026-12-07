---
title: Den Bildschirm teilen
summary: Die Zeichnung in zwei, drei oder vier Teilfenstern mit eigenem Zoom zeigen, ein Blatt neben das Modell stellen und mehrere Zeichnungen nebeneinander öffnen.
keywords: teilen, Bildschirm teilen, Teilfenster, vports, Ansichtsfenster, gekachelt, nebeneinander, untereinander, zwei Zeichnungen, Tabs, Dokument-Tabs, vergleichen, Trenner, Modell und Blatt, mehrere Zeichnungen, offene Zeichnungen
from: c9e02a5a
---

## Was Sie lernen

Wie Sie eine Zeichnung in mehreren Teilfenstern gleichzeitig ansehen, jedes mit eigenem Zoom, und wie Sie mehrere Zeichnungen öffnen und nebeneinander sehen.

## Eine Zeichnung in Teilfenster teilen

1. Öffnen Sie eine Zeichnung oder zeichnen Sie ein paar Linien und Kreise.
2. Öffnen Sie {{ui:Ansicht}} › {{ui:Mehr}} und wählen Sie {{ui:Nebeneinander teilen}} (oder geben Sie {{cmd:VPORTS}} ein, dann `2`, dann {{key:Enter}}).

Der Zeichenbereich teilt sich in zwei Teilfenster, die beide dieselbe Ansicht zeigen. Das aktive Teilfenster hat einen blauen Rahmen und bekommt das Fadenkreuz.

3. Klicken Sie in das andere Teilfenster. Es wird aktiv. (Dieser erste Klick wechselt nur das Teilfenster; klicken Sie erneut, um zu wählen.)
4. Zoomen Sie mit dem Rad. Nur dieses Teilfenster zoomt.
5. Ziehen Sie die Linie zwischen den Teilfenstern, um eines breiter zu machen. {{key:Home}} auf einem fokussierten Trenner setzt ihn wieder in die Mitte.

{{cmd:VPORTS}} nimmt außerdem `3` (zwei Teilfenster auf einer Seite und ein großes auf der anderen: `L` oder `R`), `4`, und `SI`, um wieder ein Teilfenster zu haben. Die Ansicht des aktiven Teilfensters füllt dann den Bereich. Auf einem Blatt fügt {{cmd:VPORTS}} stattdessen dem Blatt ein Ansichtsfenster hinzu (wie in AutoCAD); geben Sie dort {{cmd:SPLIT}} ein oder verwenden Sie das Menü Ansicht.

## Aus einem Teilfenster in ein anderes zeichnen

1. Teilen Sie nebeneinander und zoomen Sie jedes Teilfenster auf eine andere Ecke der Zeichnung.
2. Geben Sie `L` ein und drücken Sie {{key:Enter}}, und klicken Sie den ersten Punkt im linken Teilfenster an.
3. Klicken Sie einmal im rechten Teilfenster, um es aktiv zu machen, dann klicken Sie dort den zweiten Punkt an.

Die Linie verläuft zwischen den beiden Stellen. Ein Befehl läuft weiter, während Sie die Teilfenster wechseln, und das Gummiband erscheint in jedem Teilfenster.

## Das Modell neben einem Blatt

1. Teilen Sie nebeneinander.
2. Klicken Sie in das rechte Teilfenster, dann klicken Sie auf den Tab eines Blatts unter der Zeichnung.

Das rechte Teilfenster zeigt das Blatt; das linke zeigt weiterhin das Modell. Jedes Teilfenster behält seinen eigenen Raum, sodass Sie am Modell zeichnen und zusehen können, wie das Ansichtsfenster des Blatts folgt.

## Mehrere Zeichnungen in einem Fenster

1. Öffnen Sie eine Zeichnung. Dann öffnen Sie eine weitere (oder drücken Sie {{ui:Neu}}).

Jede Zeichnung öffnet sich in einem eigenen Tab über dem Zeichenbereich. Klicken Sie einen Tab an, um umzuschalten; die Befehlszeile, die Panels und das Rückgängig folgen der Zeichnung, zu der Sie wechseln. {{key:Mod+C}} in einer Zeichnung und {{key:Mod+V}} in einer anderen kopiert Objekte zwischen ihnen.

2. Klicken Sie auf {{ui:Offene Zeichnungen nebeneinander kacheln}} (das Teilungssymbol am Ende der Tabs) oder auf das Symbol untereinander daneben.

Jedes Teilfenster zeigt nun eine der offenen Zeichnungen, bis zu vier. Klicken Sie ein Teilfenster an, um in dieser Zeichnung zu arbeiten.

3. Klicken Sie auf das {{ui:×}} an einem Tab, um diese Zeichnung zu schließen. Hat sie nicht gespeicherte Änderungen, fragt CadCraft zuerst.

:::tip
Öffnen Sie eine Zeichnung, während das Fenster nur eine neue, unberührte Zeichnung enthält, nutzt das den Tab, statt einen hinzuzufügen.
:::

## Gemeinsam schwenken und zoomen

Um zwei Überarbeitungen zu vergleichen, kacheln Sie sie nebeneinander und klicken Sie dann auf {{ui:Ansichten der Teilfenster koppeln}} (das Kettensymbol am Ende der Tabs), oder wählen Sie es in {{ui:Ansicht}} › {{ui:Mehr}}, oder geben Sie {{cmd:LINKVIEWS}} und `ON` ein. Jetzt bringt ein Schwenken oder Zoomen in einem Teilfenster jedes Teilfenster, das das Modell zeigt (oder jedes, das ein Blatt zeigt), an dieselbe Stelle, sodass die beiden Zeichnungen ausgerichtet bleiben. {{cmd:LINKVIEWS}} `OFF` lässt jedes Teilfenster wieder für sich bewegen.

## Vier Teilfenster aus dem Stil Mehrfachansicht

Der Oberflächenstil {{ui:Mehrfachansicht}} öffnet die Zeichnung für Sie in vier Teilfenstern: {{ui:Einstellungen}} › {{ui:Allgemein}} › {{ui:Oberflächenstil}} › {{ui:Stil wählen}} › {{ui:Mehrfachansicht}}. Er entspricht {{cmd:VPORTS}} `4`, daher hat jedes Teilfenster sein eigenes Schwenken und Zoomen, und es gibt keinen ViewCube. Wählen Sie einen anderen Stil, um zu einem Teilfenster zurückzukehren. Die anderen Apps haben diesen Stil ebenfalls; siehe {{ui:Vier Ansichten gleichzeitig (Mehrfachansicht)}} in der Hilfe jeder App.

## Häufige Fehler

- **Mein Klick hat nichts getan.** Er hat dieses Teilfenster aktiv gemacht. Klicken Sie erneut, um zu wählen oder zu zeichnen.
- **Das Rad hat das falsche Teilfenster gezoomt.** Das Rad zoomt das Teilfenster unter dem Zeiger und macht es aktiv.
- **Die Teilfenster sind wieder eins geworden.** Beim Öffnen einer Zeichnung erscheint sie so, wie sie gespeichert wurde; eine ohne Teilfenster gespeicherte Zeichnung öffnet sich in einem.
- **Beim Verlassen der Seite warnt es vor nicht gespeicherten Änderungen, die ich nicht sehe.** Ein anderer Tab enthält eine Zeichnung mit Änderungen. Wechseln Sie dorthin und speichern Sie, oder verlassen Sie ohne Speichern.
