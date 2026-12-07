---
title: Parametrische Blöcke
summary: Blöcke, deren Form ihren Werten folgt. Einen aus der Bibliothek setzen, seine Griffe ziehen oder Maße in den Eigenschaften eintippen, aus seiner Größentabelle wählen und eigene erstellen.
keywords: parametrischer block, parametrische blöcke, dynamischer block, flexibler block, strecken, griff, größentabelle, nachschlagen, blocktabelle, spiegeln, array, sichtbarkeit, parameter, pblock, pbexport, bparams, bibliothek
from: f1aa65f7
---

Ein parametrischer Block ist ein einziger Block, der viele Größen haben kann. Ein Tisch, der 1500 oder 2400 breit ist, eine Tür mit jeder Flügelgröße, die auf jeden Winkel schwenkt, eine Parkreihe mit 6 oder 40 Stellplätzen: Jedes davon ist ein einzelner Block, und jede Referenz, die Sie setzen, behält ihre eigenen Werte.

## Einen setzen

1. Klicken Sie {{ui:Bibliothek}} in der Gruppe Blöcke an oder tippen Sie `LIBRARY` und drücken Sie {{key:Enter}}.
2. Klicken Sie den Tab {{ui:Parametrisch}} an. Er listet die parametrischen Blöcke auf.
3. Klicken Sie {{ui:Setzen}} bei einem Block an und klicken Sie dann, wo er hinkommt.

Die Blöcke stammen aus der Bibliothek. Ohne Verbindung zeigt der Tab den Grundbestand, der mit dieser Ausgabe mitgeliefert wird.

## Einen gesetzten Block ändern

Klicken Sie den Block an, um ihn zu wählen. Seine eigenen Griffe erscheinen neben dem quadratischen Griff, der ihn verschiebt.

| Griff | Was er tut |
|---|---|
| Pfeil | Klicken Sie ihn an und dann, wohin er soll. Die Größe folgt, gebunden an die Schritte und Grenzen, die der Block erlaubt. |
| Rund | Klicken Sie ihn an und dann eine Richtung. Der Winkel folgt. |
| Doppelpfeil | Klicken Sie ihn an, um den Block zu spiegeln (Scharnierseite, links oder rechts). |
| Abwärtsdreieck | Klicken Sie ihn an für eine Liste: eine Größentabelle, die Werte, die eine Größe annehmen darf, oder die Zustände des Blocks. |

Dieselben Werte stehen in {{ui:Eigenschaften}} unter {{ui:Benutzerdefiniert}}. Tippen Sie eine Zahl oder eine Formel wie `Width / 2`. Ein Wert, den der Block nicht erlaubt, wird abgelehnt, und die Meldung sagt, was er verlangt. Ein Wert, der mit „(berechnet)“ markiert ist, kommt aus den anderen; Sie können ihm trotzdem Ihren eigenen Wert geben.

Jede Änderung ist ein Rückgängig-Schritt.

:::note
Ein aus der Bibliothek gesetzter Block wird in Millimetern gezeichnet, unabhängig von den Einheiten der Zeichnung, daher lesen sich seine Werte in Millimetern. In einer Zeichnung in Zoll ist der Block trotzdem die richtige Größe.
:::

## Größentabellen

Manche Blöcke tragen eine Größentabelle: ein Sechskantkopf nach Gewindegröße, ein Stahlprofil nach seinem Namen, ein Bett nach Matratzengröße. Die Wahl einer Zeile setzt mehrere Werte auf einmal. Ändern Sie danach einen Wert von Hand, zeigt die Tabelle {{ui:Benutzerdefiniert}}.

## Einen eigenen erstellen

1. Erstellen Sie einen Block ({{cmd:BLOCK}}) und öffnen Sie ihn im Blockeditor ({{cmd:BEDIT}}).
2. Tippen Sie {{cmd:BPARAMS}} und fügen Sie die Parameter hinzu: einen Namen, einen Typ und einen Startwert. Schreiben Sie unter {{ui:Werte, die er annimmt}} `300..2400 step 50` für einen Bereich oder `6, 8, 10` für eine Liste.
3. Tippen Sie {{cmd:PBLOCK}} und sagen Sie, was die Parameter bewirken. Jede Antwort, die einen Abstand, einen Winkel oder eine Anzahl verlangt, nimmt eine Formel.

| Aktion | Was sie tut |
|---|---|
| Strecken | Die Punkte innerhalb eines Rahmens, den Sie wählen, verschieben sich um einen Abstand, wie es {{cmd:STRETCH}} tut. Verwenden Sie `Width - 900`, wenn der Block 900 breit gezeichnet ist. |
| Verschieben, Drehen, Skalieren | Die Objekte verschieben, drehen oder skalieren sich ganz. |
| Spiegeln | Die Objekte klappen über eine Linie, solange ein Ja-/Nein-Parameter eingeschaltet ist. |
| Array, Polar | Die Objekte wiederholen sich eine Anzahl Male, in einer Reihe oder rund um einen Mittelpunkt. |
| Griff | Ein Griff am gesetzten Block: linear, Winkel, Spiegeln oder Liste. Seine Position sind zwei Formeln, daher folgt er dem Block. |
| Tabelle | Eine Größentabelle: die Parameter, die sie setzt, dann Zeile für Zeile als `name = value, value`. |

4. Speichern Sie den Blockeditor. Setzen Sie den Block und probieren Sie seine Griffe aus.

Die Aktionen laufen in der aufgelisteten Reihenfolge. {{cmd:BPARAMS}} listet sie unter {{ui:Was die Parameter bewirken}} auf, wo sich jede entfernen lässt.

## Einen teilen

{{cmd:PBEXPORT}} schreibt den Block als Bibliotheksdatei. Öffnen Sie diese Datei über {{ui:Bibliothek}} › {{ui:Dateien…}}, um sie in einer anderen Zeichnung zu setzen. Die Zeichnung muss beim Exportieren in Millimetern sein.

Er fragt nach einem Namen, einer Art, einer Bibliothekskategorie, einer IFC-Klasse (wie andere Software ihn liest, zum Beispiel IfcAnnotation für ein reines Zeichnungssymbol) und einem Satz dazu. Drücken Sie {{key:Enter}}, um die Antwort in eckigen Klammern zu übernehmen. Der Basispunkt des Blocks wird zum Einfügepunkt des Elements, und Text behält seine Ausrichtung.

Ein Bibliothekselement enthält Linien, Bögen, Kreise, Ellipsen, Polylinien, Volllinien-Schraffuren, Text und Punkte. Eine Spline wird als die Polylinie geschrieben, die CadCraft für sie zeichnet. Mehrzeiliger Text kommt in CadCraft als ein Text zurück, wenn das Element gesetzt wird, sodass eine darin geschriebene Größe weiter den Werten folgt; BimCraft zeichnet seine Linien an denselben Stellen, und Programme, die parametrische Blöcke nicht lesen, zeigen sie als je einen Text pro Zeile. Eine Muster-Schraffur wird weggelassen, und Polylinienbreiten werden als dünne Linien gezeichnet: PBEXPORT sagt, wie viele.

Um einen parametrischen Block ohne Datei in einer anderen Zeichnung zu verwenden, kopieren Sie ihn und fügen Sie ihn dort ein: Er behält seine Parameter, seine Griffe und die Werte, die Sie gesetzt haben.

## In der Datei

DWG und DXF behalten die Parameter, die Aktionen, die Griffe, die Größentabellen und die eigenen Werte jeder Referenz in den eigenen Datensätzen von CadCraft. Öffnen Sie die Datei erneut in CadCraft, und jeder Block ist so, wie Sie ihn hinterlassen haben.

:::warning
Ein anderes Programm liest diese Datensätze nicht. Es zeigt jede Referenz so, wie der Block zuerst gezeichnet wurde, nicht in der Größe, die Sie gesetzt haben. Bevor Sie eine Zeichnung an jemanden senden, der ein anderes Programm verwendet, wählen Sie die parametrischen Blöcke und {{cmd:EXPLODE}} sie, oder senden Sie ein PDF.
:::

## Noch nicht vorhanden

- Die Positionsnummer eines Bibliotheksblocks bleibt dort, wo der Block zuerst gezeichnet wurde; sie folgt keinem Strecken.
- Eine Größe, die im Block geschrieben steht (eine Beschriftung), folgt den Werten; eine Bemaßung im Block tut es nicht.
- In BimCraft werden die Größen im Tab Bibliothek gesetzt, bevor der Block gesetzt wird; dort gibt es keine Griffe.
- Blöcke aus den eigenen dynamischen Blöcken eines anderen Programms behalten nur ihre Sichtbarkeitszustände. Siehe [Dynamische Blöcke](topic:dynamic-blocks).
