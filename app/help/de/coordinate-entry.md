---
title: Koordinaten- und Abstandseingabe
summary: Jede Art, einen Punkt, einen Abstand, einen Winkel oder eine Zahl in der Befehlszeile von CadCraft einzugeben, mit Beispielen.
keywords: dynamische Eingabe, dyn, f12, tab, Koordinaten, absolut, relativ, polar, @, direkte Entfernung, Winkel, Grad, letzter Punkt, lastpoint, Punkte eingeben, Eingabe, Arithmetik, Berechnung, Rechner, cal, plus, Bruch, Ausdruck
from: 22f6d5b0
---

## Punkte

Wenn die Eingabeaufforderung einen Punkt verlangt, geben Sie eine dieser Formen ein und drücken Sie {{key:Enter}}:

| Sie geben ein | Bedeutung | Beispiel |
|---|---|---|
| `x,y` | Absolut: gemessen vom Ursprung 0,0 | `2500,1200` |
| `#x,y` | Ebenfalls absolut (aus Gewohnheit akzeptiert) | `#2500,1200` |
| `@dx,dy` | Relativ: nach rechts und oben vom letzten Punkt | `@600,0` |
| `@d<a` | Relativ polar: Abstand und Winkel vom letzten Punkt | `@1500<45` |
| `d<a` | Absolut polar: Abstand und Winkel vom Ursprung | `3000<90` |
| eine einzelne Zahl | Direkter Abstand: so weit vom Basispunkt, zum Fadenkreuz hin | `1200` |
| `*x,y`, `@*dx,dy` | Weltkoordinaten, während ein BKS gesetzt ist | `*0,0` |

Mit gesetztem BKS ({{cmd:UCS}}) werden `x,y`, `@dx,dy` und der Winkel in `d<a` entlang der BKS-Achsen gemessen. Siehe [Die Ansicht drehen und eigene Koordinaten verwenden](topic:ucs-and-turned-view).

Oder klicken Sie in die Zeichnung; Objektfang und Ortho gelten für Klicks.

Regeln:

- Ein Komma trennt X von Y. Dezimalstellen werden mit Punkt geschrieben: `1250.75,300`.
- Negative Werte gehen nach links und unten: `@-600,0`.
- Geben Sie keine Leerzeichen ein: {{key:Space}} sendet die Zeile, wie {{key:Enter}}.
- Zahlen dürfen Exponenten haben: `1e3` ist 1000.
- Geben Sie keine Einheiten ein und keine Fuß-und-Zoll-Schreibweise. Geben Sie einfache Zahlen in Zeicheneinheiten ein.

## Der letzte Punkt

`@` zählt ab dem **letzten Punkt, den Sie bei einer Punktabfrage gegeben haben**, in jedem Befehl: ein Klick, ein Fang oder ein eingegebener Punkt. Er bleibt zwischen Befehlen erhalten, sodass Sie eine neue Linie `@0,500` von dem Punkt beginnen können, an dem die letzte endete. Bevor Sie einen Punkt gegeben haben, zählt `@` ab 0,0.

Einige Stellen, an denen das wichtig ist:

- Bei {{cmd:COPY}} ist der letzte Punkt nach der ersten Kopie der Punkt dieser Kopie. `@600,0` zweimal platziert Kopien 600 und 1200 vom Original entfernt.
- Nachdem Sie eine Bemaßung platziert haben, ist der letzte Punkt dort, wo Sie die Maßlinie platziert haben, nicht das Ende der Bemaßung.

Im Zweifel verwenden Sie einen absoluten Punkt, einen Fang oder eine direkte Entfernung.

## Direkte Entfernungseingabe

Eine nackte Zahl ist ein Abstand vom **Basispunkt** des Befehls (dem Punkt, von dem das Gummiband ausgeht) zum Fadenkreuz hin:

1. Bewegen Sie das Fadenkreuz in die gewünschte Richtung.
2. Geben Sie den Abstand ein und drücken Sie {{key:Enter}}.

Mit eingeschaltetem {{ui:Ortho}} rastet die Richtung auf geradeaus waagerecht oder senkrecht ein, was dies zur schnellsten Art macht, rechtwinklige Wände zu zeichnen. Gibt es keinen Basispunkt, oder liegt das Fadenkreuz genau darauf, wird die Zahl mit „Punkt oder Option als Schlüsselwort erforderlich“ abgelehnt.

## Winkel

- In Grad, als einfache Zahl: `30`, `-45`, `112.5`.
- Gemessen gegen den Uhrzeigersinn ab der positiven X-Richtung (nach rechts zeigend): 0 ist rechts, 90 oben, 180 links, 270 oder -90 unten.
- Wo ein Winkel verlangt wird (Drehung, Textwinkel), können Sie auch klicken: Der Winkel wird vom Basispunkt zum Klick gemessen. Bevor ein Basispunkt besteht, setzt der erste Klick ihn, und die Eingabeaufforderung verlangt einen zweiten Punkt.

## Abstände

Wo ein Abstand verlangt wird (Radius, Versatz, Texthöhe, Skalierungsfaktor):

- geben Sie eine positive Zahl ein (in einer Zeichnung mit Fuß und Zoll auch `12'6"` oder `6-1/2`: siehe [Fuß und Zoll](topic:units-papers-scales#feet-and-inches-and-fractions)), oder
- klicken Sie einen Punkt: den Abstand vom Basispunkt des Befehls zu ihm, oder
- klicken Sie zwei Punkte, wenn es keinen Basispunkt gibt: Die Eingabe wechselt zu `Zweiten Punkt angeben`.

„Erfordert eine positive Zahl oder zwei Punkte.“ bedeutet, der Wert war keine Zahl oder war negativ.

## Rechnen in einem eingegebenen Wert

Überall, wo eine Länge, eine Koordinate, ein Winkel oder eine Zahl eingegeben wird (die Befehlszeile, dynamische Eingabe, Felder der Eigenschaften und Dialogfelder), können Sie eine Rechnung mit `+`, `-`, `*`, `/` und Klammern eingeben, statt sie vorher auszurechnen:

| Eingeben | Ergibt |
|---|---|
| `4+7/16` | 4.4375 |
| `12'6"+3/4"` | 12'-6 3/4" (in einer Zeichnung mit Fuß und Zoll) |
| `(24'-0")/3` | 8'-0" |
| `2*450mm` | 900 mm, in den Einheiten der Zeichnung (wenn deren Einheiten gesetzt sind) |
| `@4+7/16,0` | ein Punkt 4.4375 rechts vom letzten |
| `360/7` | ein Winkel von 51.43 Grad |

- Ein Minus, das in eine Länge geschrieben wird, gehört weiterhin dazu: `4-7/16` ist 4 7/16, und `24'-6"` ist 24 Fuß 6 Zoll. Um nach einer Fußmarke abzuziehen, beenden Sie die Länge zuerst, `24'-0"-6"`, oder setzen die Rechnung in Klammern mit Leerzeichen um das Minus, `(24' - 6")` (in Klammern ist ein Leerzeichen ein Leerzeichen; sonst drückt es {{key:Enter}}).
- Eine einfache Zahl, die zu einer Länge addiert wird, gilt in Zeicheneinheiten; Multiplizieren oder Dividieren mit einer Zahl skaliert die Länge. Zwei Längen miteinander multipliziert ergeben eine Fläche, daher wird `2'*3'` abgelehnt.
- `abs`, `round`, `ceil` und `floor` funktionieren auch: `round(10/3)`.
- Eine Rechnung, die nicht gelesen werden kann, wird mit Angabe abgelehnt, wo sie schiefging, zum Beispiel „Die Rechnung endet zu früh (Zeichen 3): ein Wert fehlt.“ Nichts wird je als 0 gelesen. {{cmd:CAL}} gibt den Wert einer Rechnung aus.

## Dynamische Eingabe

{{ui:Dyn}} ({{key:F12}}, in der Statusleiste) setzt die Werte neben das Fadenkreuz, während ein Befehl einen Punkt verlangt.

- Ohne Basispunkt (der erste Punkt einer Linie) sind die beiden Felder **X** und **Y**.
- Danach sind es der **Abstand** und der **Winkel** vom letzten Punkt.

Die Eingabe geht weiterhin in die Befehlszeile; das Feld neben dem Fadenkreuz zeigt sie, und das Gummiband folgt ihr.

1. Geben Sie einen Wert ein: Er geht in das markierte Feld.
2. Drücken Sie {{key:Tab}} (oder setzen Sie nach X ein Komma). Der Wert ist gesperrt (fett angezeigt), und das nächste Feld ist markiert. Ein gesperrter Abstand hält das Gummiband so lang, während Sie mit der Maus zielen.
3. Geben Sie den zweiten Wert ein oder zielen Sie nur, und drücken Sie {{key:Enter}}. `50`, {{key:Tab}}, `90`, {{key:Enter}} zeichnet 50 gerade nach oben vom letzten Punkt.

{{key:Enter}} nach einem Wert ohne {{key:Tab}} funktioniert wie direkte Entfernungseingabe. Fuß und Zoll funktionieren auch in den Feldern (`12'6"`). Abstands- und Winkelabfragen (der Radius eines Kreises, eine Drehung) zeigen ihren Wert ebenfalls neben dem Fadenkreuz.

## Optionen und Standardwerte

- Optionen stehen in eckigen Klammern. Geben Sie die Großbuchstaben einer Option ein (`D` für `[Durchmesser]`, `CL` für `[Schließen]`) und drücken Sie {{key:Enter}}. Längere Wortanfänge funktionieren auch (`DIA`).
- Ein Standard steht in spitzen Klammern, wie `<500>`. Drücken Sie {{key:Enter}} oder klicken Sie mit der rechten Taste, um ihn zu verwenden.

## Ein Dezimalkomma

Wo `2,5` zweieinhalb bedeutet, können Sie {{ui:Eingegebenes Dezimalkomma}} in {{ui:Einstellungen}} einschalten (zu Beginn ist es aus, und es ändert nur, was Sie eingeben: Skripte, LISP und Befehlsdateien verwenden immer die Punktform). Dann:

- Bei einer Abstands-, Zahl- oder Winkelabfrage und in einem Cursor-Feld (dynamische Eingabe) ist das Komma ein Dezimalzeichen: `2,5` ist 2.5, `22,5` ist 22.5.
- Bei einer Punktabfrage trennen Sie x und y mit einem Semikolon: `2,5;3,5` ist der Punkt (2.5, 3.5), und `@1,5;2` bewegt 1.5 nach rechts und 2 nach oben. `2,5<90` bleibt ein Abstand und ein Winkel (2.5 bei 90 Grad).
- In den Cursor-Feldern drücken Sie {{key:Tab}}, um vom X-Feld zum Y-Feld zu gehen (oder vom Abstandsfeld zum Winkelfeld); das Komma springt nicht mehr zum nächsten Feld.
- Mit ausgeschalteten Cursor-Feldern (F12) ist ein einzelnes Komma ohne Semikolon weiterhin x,y: `10,20` ist der Punkt (10, 20). Mit eingeschalteten ist ein einzelnes `2,5` der Wert für das Feld, in dem Sie sind, daher geben Sie Punkte als `2;3` ein.

## Andere Tastaturlayouts und der Ziffernblock

Befehlsnamen, Kurznamen und Optionsbuchstaben sind lateinische Buchstaben. Mit einem griechischen, kyrillischen (Russisch, Ukrainisch, Belarussisch, Serbisch, Mazedonisch, Bulgarisch), hebräischen, arabischen, persischen, thailändischen oder koreanischen Layout aktiv müssen Sie das Layout nicht wechseln: Wenn das eingegebene Wort so, wie es steht, kein Befehl, Kurzname oder keine Option ist, liest CadCraft es nach den gedrückten Tasten. Die Taste mit `L` auf einer lateinischen Tastatur startet weiterhin `LINE`, und die Taste `C` antwortet weiterhin auf `Schließen`, welcher Buchstabe das Layout darauf auch setzt. Die Liste passender Befehle über der Befehlszeile folgt derselben Regel. Text, den Sie dort eingeben, wo ein Befehl Text verlangt (der Inhalt von {{cmd:TEXT}}, ein Name), wird nie verändert.

Auf Layouts, deren Ziffernblock-Dezimaltaste ein Komma gibt, tippt diese Taste in der Befehlszeile und in Zahlfeldern einen Punkt, sodass `12.5` auf dem Ziffernblock eingegeben werden kann. Die Kommataste der Haupttastatur trennt weiterhin `x,y`.

Beides lässt sich in {{ui:Einstellungen}} ausschalten: {{ui:Befehle bei nicht lateinischem Tastaturlayout}} und {{ui:Dezimaltaste des Ziffernblocks}}.

## Die Koordinatenanzeige

Die Statusleiste zeigt X und Y des Fadenkreuzes (im BKS, wenn eines gesetzt ist), nach Fängen und Ortho. Während ein Befehl einen Basispunkt hat, ergänzt sie `Δ` mit dem Abstand und Winkel von diesem Punkt, zum Beispiel `Δ 1500 < 30°`: die Zahlen, die Sie als `@1500<30` eingeben würden.

Verwenden Sie {{cmd:ID}}, um die Koordinaten eines Punkts auszugeben, und {{cmd:DIST}}, um zwischen zwei Punkten zu messen.
