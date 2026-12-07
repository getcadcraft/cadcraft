---
title: An Punkten auf Objekten einrasten
summary: Objektfang, Ortho und Raster verwenden, um mit der Maus genaue Endpunkte, Mittelpunkte, Zentren und Schnittpunkte zu wählen.
keywords: Objektfang, osnap, Endpunkt, Mittelpunkt, Zentrum, Schnittpunkt, Lot, Quadrant, nächster, Knoten, Einfügepunkt, Ortho, Raster, f3, f8, f7, Polarverfolgung, Polar, polarang, Objektfangverfolgung, otrack, Verfolgung, f10, f11
from: 165d035a
---

## Was Sie erstellen

Ein Rechteck mit seinen beiden Diagonalen, einen Kreis, dessen Mittelpunkt dort liegt, wo sie sich kreuzen, und eine Linie von der Mitte einer Seite genau auf den Kreis. Jeder Punkt wird mit der Maus gewählt, und jeder Punkt ist genau.

## Wie das Einrasten funktioniert

Während ein Befehl nach einem Punkt fragt, sucht CadCraft nach Fangpunkten innerhalb von etwa 10 Pixeln um das Fadenkreuz. Findet es einen, erscheinen eine Markierung und ein Name („Endpunkt“, „Schnittpunkt“), und ein Klick landet **genau** auf diesem Punkt, nicht dort, wo das Fadenkreuz ist.

Das Einrasten ist eingeschaltet, wenn {{ui:Fang}} in der Statusleiste gedrückt ist. {{key:F3}} schaltet es ein und aus.

Die Fänge, die Sie verwenden können, sind:

| Fang | Rastet ein auf |
|---|---|
| Endpunkt | Die Enden von Linien, Bögen und Polylinien-Segmenten |
| Mittelpunkt | Die Mitte von Linien, Bögen und Polylinien-Segmenten |
| Zentrum | Das Zentrum von Kreisen und Bögen sowie von Polylinien-Bogensegmenten |
| Quadrant | Die Punkte bei 0, 90, 180 und 270 Grad von Kreisen und Bögen |
| Schnittpunkt | Dort, wo sich zwei Objekte kreuzen |
| Lot | Der Punkt auf einem Objekt, der rechtwinklig zum letzten Punkt liegt (braucht einen Basispunkt) |
| Tangente | Der Punkt auf einem Kreis oder Bogen, an dem eine Linie vom letzten Punkt ihn gerade berührt. Gibt es noch keinen letzten Punkt (der erste Punkt einer Linie), sagt die Markierung „verschoben“: Der Berührungspunkt wird berechnet, sobald der nächste Punkt bekannt ist, sodass eine Linie von Tangente zu Tangente beide Kreise berührt |
| Nächster | Der nächste Punkt auf einem beliebigen Objekt |
| Knoten | Punktobjekte |
| Einfügepunkt | Der Einfügepunkt von Text und Blockreferenzen |

Alle sind standardmäßig eingeschaltet, außer Tangente und Nächster. Nächster gewinnt oft, wenn Sie etwas anderes wollen; schalten Sie Tangente ein, wenn Sie sie brauchen.

## Ihre Fänge wählen

1. Klicken Sie in der Statusleiste auf den kleinen Pfeil neben {{ui:Fang}}. Die Liste {{ui:Objektfang}} öffnet sich.
2. Haken Sie Fänge an oder ab. Die Änderungen gelten sofort.
3. Klicken Sie den Pfeil erneut an, um die Liste zu schließen.

CadCraft merkt sich Ihre Wahl und die Einstellungen {{ui:Raster}}, {{ui:Ortho}} und {{ui:Fang}} in diesem Browser.

## Schritte

1. Geben Sie `REC` ein und drücken Sie {{key:Enter}}.
2. Geben Sie `0,0` ein und drücken Sie {{key:Enter}}.
3. Geben Sie `@4000,3000` ein und drücken Sie {{key:Enter}}. Ein Rechteck erscheint.
4. Klicken Sie auf {{ui:Alles}}.
5. Geben Sie `L` ein und drücken Sie {{key:Enter}}.
6. Bewegen Sie das Fadenkreuz zur unteren linken Ecke. Die Markierung zeigt „Endpunkt“. Klicken Sie.
7. Bewegen Sie es zur oberen rechten Ecke, bis „Endpunkt“ erscheint. Klicken Sie.
8. Drücken Sie {{key:Enter}}, um die Linie zu beenden.
9. Drücken Sie erneut {{key:Enter}}, um {{cmd:LINE}} zu wiederholen, und zeichnen Sie die andere Diagonale auf dieselbe Weise von der unteren rechten zur oberen linken Ecke.
10. Geben Sie `C` ein und drücken Sie {{key:Enter}}, um einen Kreis zu beginnen.
11. Bewegen Sie das Fadenkreuz dorthin, wo sich die Diagonalen kreuzen. Die Markierung zeigt „Schnittpunkt“. Klicken Sie.
12. Geben Sie `800` ein und drücken Sie {{key:Enter}}.

Sie sehen einen Kreis, dessen Mittelpunkt genau auf dem Kreuzungspunkt liegt.

13. Geben Sie `L` ein und drücken Sie {{key:Enter}}.
14. Bewegen Sie sich zur Mitte der linken Seite des Rechtecks, bis „Mittelpunkt“ erscheint. Klicken Sie.
15. Bewegen Sie das Fadenkreuz auf den Kreis, auf seine linke Seite. Die Markierung zeigt „Lot“ oder „Quadrant“; hier ist es derselbe Punkt. Klicken Sie.
16. Drücken Sie {{key:Enter}}.

Die neue Linie läuft von der Mitte der linken Seite und hält genau am Kreis an.

## Einen Fang für einen Klick überspringen

Halten Sie beim Klicken {{key:Shift}} gedrückt. Objektfänge werden für diesen Klick ignoriert, und der Punkt landet genau dort, wo das Fadenkreuz ist (oder entlang der Ortho-Richtung, wenn Ortho eingeschaltet ist).

## Ortho

{{ui:Ortho}} ({{key:F8}}) hält den nächsten Punkt gerade waagerecht oder senkrecht zum Basispunkt. Es gilt für Klicks und für die direkte Abstandseingabe (eine nackte Zahl, die Sie an der Eingabeaufforderung tippen). Objektfänge gewinnen gegenüber Ortho: Zeigt sich eine Fangmarkierung, geht der Klick an den Fang.

## Polarverfolgung

{{ui:Polar}} ({{key:F10}}) ist Ortho für mehr Winkel. Hat ein Befehl einen Basispunkt (der letzte Punkt einer Linie, der Basispunkt eines Verschiebens), richtet sich der Zeiger aus, sobald er in die Nähe eines Strahls von ihm bei einem Vielfachen der Polarschrittweite kommt: Eine gepunktete Linie erscheint, und eine Beschriftung neben dem Fadenkreuz zeigt `Polar: 1200 < 30°`. Klicken Sie, um diesen Punkt zu verwenden, oder geben Sie einen Abstand ein: `1200` geht genau 1200 entlang des Strahls.

Die Schrittweite ist 90° bis Sie sie ändern: Geben Sie {{cmd:POLARANG}} ein, drücken Sie {{key:Enter}} und tippen Sie `30` (oder 45, 22.5, 15 …). Polar und Ortho schließen einander aus: Schalten Sie das eine ein, schaltet sich das andere aus.

## Objektfangverfolgung

{{ui:Verfolgen}} ({{key:F11}}) richtet den Zeiger an Fangpunkten aus, auf denen Sie verweilt haben, sodass Sie einen Punkt auf gleicher Höhe wie eine Ecke und oberhalb einer anderen wählen können, ohne Hilfslinien zu zeichnen.

1. Schalten Sie {{ui:Fang}} und {{ui:Verfolgen}} ein und starten Sie einen Befehl, der nach einem Punkt fragt (`L`).
2. Verweilen Sie mit dem Zeiger eine halbe Sekunde auf einem Fangpunkt, etwa einer Ecke, ohne zu klicken. Ein kleines Kreuz markiert ihn: Er ist erfasst. Verweilen Sie erneut darauf, um ihn wieder zu lösen.
3. Bewegen Sie den Zeiger direkt davon weg, waagerecht oder senkrecht. Eine gepunktete Linie folgt dem Zeiger, und die Beschriftung lautet `Verfolgen: 600 < 90°`. Klicken Sie oder geben Sie einen Abstand ein.
4. Erfassen Sie einen zweiten Punkt und bewegen Sie sich dorthin, wo sich die Senkrechte durch den einen und die Waagerechte durch den anderen schneiden: Der Zeiger rastet auf diesen Kreuzungspunkt ein (`Verfolgen: wo sich zwei Linien treffen`).

Ist {{ui:Polar}} ebenfalls eingeschaltet, verfolgen erfasste Punkte jeden Polarwinkel. Bis zu sieben Punkte werden gehalten, bis der Befehl endet. {{key:Shift}} schaltet die Verfolgung für einen Klick aus, wie die Fänge.

Eine Abstandseingabe, während der Zeiger auf einer Verfolgungslinie steht, läuft entlang dieser Linie ab dem erfassten Punkt, nicht ab dem letzten Punkt: Bei {{cmd:LINE}} verweilen Sie auf einer Ecke, bewegen Sie sich von ihr nach oben und tippen `25`, um die Linie 25 über der Ecke zu beginnen. Dasselbe gilt für den ersten Punkt eines Befehls (der Mittelpunkt eines Kreises, der Anfang einer Wand) und für jeden späteren Punkt.

## Ein Punkt in einem Abstand von einem anderen Punkt (Von)

Geben Sie `FROM` (oder `FRO`) an jeder Eingabeaufforderung ein, die einen Punkt verlangt, um ihn in einem festen Abstand von einem Punkt zu setzen, den Sie wählen, etwa den Mittelpunkt eines Kreises 300 entlang einer Linie von dort, wo sich zwei Linien treffen:

1. Starten Sie den Befehl, etwa `C` für einen Kreis, und geben Sie bei `Mittelpunkt des Kreises angeben` `FROM` ein.
2. Klicken Sie bei `Basispunkt (FROM)` den Punkt an, von dem aus gemessen wird. Fänge funktionieren hier, ebenso Fangwörter wie `INT` oder `END`.
3. Geben Sie bei `Versatz vom Basispunkt` `@300,0` ein (oder `300,0`: Der Versatz zählt immer vom Basispunkt), `@300<45`, oder zeigen Sie in die gewünschte Richtung und tippen Sie `300`. Bewegen Sie sich entlang einer Linie, wenn {{ui:Polar}} oder {{ui:Verfolgen}} eingeschaltet ist, folgt der Abstand dieser Linie.

Der Befehl läuft weiter, als hätten Sie diesen Punkt angeklickt. {{key:Enter}} bei einem der beiden Schritte verwirft Von und fragt den Punkt erneut.

## Raster

{{ui:Raster}} ({{key:F7}}) zeigt ein Gitter aus Linien hinter der Zeichnung, wobei jede fünfte Linie stärker ist; der Abstand ändert sich, wenn Sie zoomen. Es ist nur eine Hilfe, bis Sie {{ui:Rasterfang}} ({{key:F9}}) einschalten: Dann landen Klicks auf dem nächsten Rasterpunkt, sofern nicht ein Objektfang den Punkt vorher übernimmt.

## Funktionstasten auf Ihrem Computer

{{key:F9}} ist Rasterfang, {{key:F10}} ist Polar und {{key:F11}} ist Verfolgen.

:::mac
Auf einem Mac steuern F3, F7, F8 und F9 meist Mission Control und Medien. Halten Sie **fn** mit der Taste gedrückt oder schalten Sie die Standard-Funktionstasten ein, wie unter [Tasten, Mäuse und Trackpads](common:keys) beschrieben. Die Schaltflächen der Statusleiste funktionieren immer.
:::

:::firefox
In Firefox ist F7 auch die Taste für die Caret-Navigation. Fragt Firefox, ob die Caret-Navigation eingeschaltet werden soll, wählen Sie **Nein**. Verwenden Sie die Schaltfläche {{ui:Raster}}, wenn die Frage immer wieder kommt.
:::

:::touch
Auf einem Touchscreen gibt es kein Schweben, daher erscheint die Fangmarkierung nur dort, wo Ihr Finger berührt. Zoomen Sie nah heran für kleine Ziele oder geben Sie stattdessen Koordinaten ein.
:::

## Häufige Fehler

- **Der Klick landete am falschen Punkt.** Sehen Sie sich die Beschriftung der Markierung an, bevor Sie klicken: Endpunkt gewinnt gegen Mittelpunkt, wenn beide nah sind. Zoomen Sie hinein oder schalten Sie Fänge ab, die Sie nicht brauchen.
- **Keine Markierung erscheint.** {{ui:Fang}} ist aus, oder der gewünschte Fang ist abgehakt, oder das Objekt liegt auf einem Layer, der aus oder eingefroren ist.
- **Fänge greifen in einer vollen Zeichnung das Falsche.** Zoomen Sie hinein. Die Fangdistanz wird in Bildschirmpixeln gemessen, daher wird sie auf der Zeichnung kleiner, wenn Sie hineinzoomen.
- **Erwarten, dass Umschalt eine gerade Linie ergibt.** In CadCraft schaltet Umschalt die Fänge für einen Klick aus. Verwenden Sie {{ui:Ortho}} für gerade Linien.
- **Erwarten, dass Punkte auf Rasterpunkten landen.** Schalten Sie {{ui:Rasterfang}} ({{key:F9}}) ein oder geben Sie Koordinaten für runde Zahlen ein.
