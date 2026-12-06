---
title: Splines und Polylinien: SPLINE, SPLINEDIT, PEDIT
summary: Eine glatte Kurve durch Punkte oder aus einem Kontrollpolygon zeichnen, ihre Anpassungs- und Kontrollpunkte bearbeiten und Polylinien bearbeiten (verbinden, schließen, Breite, Anpassen, Spline, Glätten aufheben) oder einen Spline in eine Polylinie verwandeln.
keywords: Kegelschnitt, Kegelschnittbogen, Ellipsenbogen, Parabel, Hyperbel, rho, Zwischenkurve, Kurven dazwischen, plineconvertmode, Bögen, Doppelbogen, spline, splinedit, spl, spe, pedit, pe, Anpassungspunkte, Kontrollpunkte, Gewichte, nurbs, Polylinie bearbeiten, verbinden, Kurve anpassen, Glätten aufheben, in Polylinie umwandeln, Präzision, Tangente, Kurve, Anpassungstoleranz
from: f7c27175
---

## Was Sie erstellen

Eine Kurve durch fünf Punkte, dann dieselbe Kurve auf drei Arten bearbeitet, und eine Polylinie aus drei Linien.

## Eine Spline durch Punkte zeichnen

1. Geben Sie `SPL` ein und drücken Sie {{key:Enter}}.
2. Klicken Sie oder tippen Sie die Punkte, durch die die Kurve laufen soll: `0,0`, `100,80`, `200,-30`, `350,50`, `500,0`. Drücken Sie nach dem letzten {{key:Enter}}.
3. {{ui:Starttangente}}: Klicken Sie einen Punkt, in dessen Richtung die Kurve verlassen soll, oder drücken Sie {{key:Enter}}, damit CadCraft entscheidet. Tun Sie dasselbe für die Endtangente.

Die Kurve läuft durch jeden Punkt. Geben Sie `C` statt {{key:Enter}} ein, um sie zu schließen (die Kurve kehrt zum ersten Punkt zurück). {{key:U}} (`Rückgängig`) nimmt beim Zeichnen den letzten Punkt zurück.

### Eine aus einem Kontrollpolygon zeichnen

Geben Sie bei der ersten Eingabeaufforderung `M` ein, dann `C` (Kontrollscheitel) und einen Grad von 1 bis 5 (3 ist üblich). Jetzt sind die Punkte, die Sie wählen, die Ecken eines Polygons, das die Kurve zu sich zieht; die Kurve beginnt am ersten und endet am letzten. Ein geschlossenes läuft außen herum, ohne Ecke an der Verbindung.

### Eine Polylinie in eine Spline verwandeln

Geben Sie bei der ersten Eingabeaufforderung `O` (Objekt) ein und wählen Sie Polylinien oder Linien. Sie werden zu Splines durch ihre Scheitelpunkte; die Originale verschwinden.

## Eine Spline bearbeiten

Wählen Sie sie und geben Sie `SPE` ein (oder geben Sie `SPE` ein und klicken Sie sie an). Griffe zeigen die Anpassungspunkte (oder die Kontrollpunkte einer Spline, die keine hat): Ziehen Sie einen, um die Kurve umzuformen. An der Eingabeaufforderung:

- **Anpassungsdaten** (eine Spline, die durch Punkte gezeichnet wurde): `A` fügt einen Anpassungspunkt hinzu (klicken, wo), `D` löscht einen (nahe daran klicken), `M` verschiebt einen (nahe daran klicken, dann klicken Sie seinen neuen Ort), `T` setzt die Endtangenten, `P` löscht die Anpassungspunkte, sodass die Spline ab dann über ihre Kontrollpunkte bearbeitet wird.
- **Scheitelpunkt bearbeiten**: `A` fügt einen Kontrollpunkt hinzu, ohne die Kurve zu ändern, `M` verschiebt einen, `W` gibt einem ein **Gewicht** (über 1 zieht die Kurve näher an ihn, unter 1 lässt sie los).
- **Öffnen** oder **Schließen** sowie **Umkehren** (die Kurve läuft in die andere Richtung).
- **In Polylinie umwandeln** (`P`): Die Spline wird zu einer Polylinie; die Präzision ist, wie viele Segmente jede Spanne bekommt (10 ist üblich). Geben Sie bei dieser Eingabeaufforderung `A` ein (oder setzen Sie {{cmd:PLINECONVERTMODE}} auf 1), um stattdessen eine Polylinie aus **Bögen** zu erhalten: Sie geben eine Toleranz an, den größten Abstand von der Kurve, und die Bögen berühren einander tangential, mit weit weniger Segmenten als Linien. Sowohl {{cmd:SPLINEDIT}} als auch {{cmd:PEDIT}} tun das.

### Kegelschnittbögen und Kurven dazwischen

{{cmd:CONIC}} zeichnet ein exaktes Stück einer Ellipse, Parabel oder Hyperbel als eine Spline (Start, Ende, Scheitel, dann rho oder ein Punkt auf der Kurve); {{ui:Eigenschaften}} zeigt ihre Art und rho, und ihre Griffe verschieben die drei Punkte und rho. {{cmd:TWEEN}} erstellt eine Anzahl von Kurven zwischen zwei Kurven, die Sie wählen, abgeglichen nach Parameter oder nach Länge.
- **Rückgängig** nimmt die letzte Änderung zurück; **Beenden** endet.

{{ui:Eigenschaften}} zeigt den Grad einer Spline, wie viele Anpassungs- und Kontrollpunkte sie hat, ihre Länge, und lässt Sie sie öffnen oder schließen.

## Eine Polylinie bearbeiten

Wählen Sie eine Polylinie und geben Sie `PE` ein. Eine Linie, ein Bogen oder eine Spline, die Sie wählen, wird zuerst als Polylinie angeboten, in die sie umgewandelt werden kann (eine Spline fragt nach der Präzision).

- **Schließen** / **Öffnen** verbindet oder trennt die Enden.
- **Verbinden** fügt Linien, Bögen und Polylinien hinzu, deren Enden auf das Ende der Polylinie treffen. `Toleranzabstand` ist, wie weit auseinander die Enden sein dürfen und sich trotzdem verbinden (0 bedeutet, dass sie sich treffen müssen).
- **Breite** gibt der ganzen Polylinie eine Breite (0 entfernt sie).
- **Anpassen** ersetzt die Polylinie durch eine glatte Kurve, die durch ihre Scheitelpunkte läuft; **Spline** durch eine kubische B-Spline, die ihnen folgt (sie beginnt und endet am ersten und letzten Scheitelpunkt und bleibt nahe den anderen). Beide werden zu einer Polylinie aus kurzen Segmenten, und die ursprünglichen Ecken bleiben erhalten, sodass **Glätten aufheben** sie zurückbringt.
- **Linientyp erzeugen** sagt, ob ein gestrichelter Linientyp über die ganze Polylinie weiterläuft oder an jedem Scheitelpunkt neu beginnt.
- **Umkehren** ändert die Reihenfolge ihrer Scheitelpunkte. **Mehrere** (`M` bei der ersten Eingabeaufforderung) bearbeitet mehrere Polylinien mit denselben Optionen.

Das Bearbeiten der Scheitelpunkte einer Polylinie in den {{ui:Eigenschaften}} oder mit Griffen bleibt, wie es war: PEDIT hat keinen Scheitelpunkt-Editor.

## In Dateien

DWG und DXF 2000 behalten eine Spline als Spline: Grad, Kontrollpunkte, Knoten, Gewichte, Anpassungspunkte und Tangenten. Eine Spline, die Sie öffnen und nicht ändern, wird genau so zurückgeschrieben, wie sie kam. DXF R12 kennt keine Spline: Sie wird als Polylinie entlang der Kurve gespeichert, und der Verlauf sagt, wie viele.

Ein Kegelschnittbogen ist eine rationale Spline vom Grad 2 mit drei Kontrollpunkten, daher öffnen andere Programme ihn ebenfalls als Spline. Versetzen, Stutzen, Dehnen, Abrunden, Trennen und Verbinden funktionieren nicht an Splines. {{cmd:EXPLODE}} eine Spline oder {{cmd:PEDIT}} sie, um eine Polylinie zu erhalten, die diese Befehle nehmen.

## Häufige Fehler

- **Die Kurve schießt zwischen nahen Punkten über.** Eine Kurve durch Punkte biegt sich dort, wo die Punkte es tun. Verwenden Sie weniger Punkte oder ein Kontrollpolygon.
- **„Das ist keine Spline.“** SPLINEDIT nimmt nur Splines; {{cmd:PEDIT}} bearbeitet Polylinien.
- **Eine geschlossene angepasste Spline hat in einem anderen Programm eine leicht andere Form.** CadCraft schließt sie mit einer glatten Verbindung am ersten Punkt; ein anderes Programm schließt sie vielleicht mit einer periodischen Kurve. Eine geschlossene Spline mit Kontrollpunkten ist in beiden gleich.
