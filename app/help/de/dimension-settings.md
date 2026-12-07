---
title: Bemaßungsmaße, Dezimalstellen und Maßstab festlegen
summary: Texthöhe, Pfeilgröße, Dezimalstellen und Gesamtmaßstab für neue Bemaßungen wählen, vorhandene ändern und verstehen, wie Bemaßungsstile in CadCraft funktionieren.
keywords: Bemaßungsstil, dimstyle, dimscale, dimtxt, dimasz, dimdec, dimgap, dimexe, dimexo, Gesamtmaßstab, Dezimalstellen, Pfeilgröße, Anmerkungsmaßstab, dimtextunit, Einheiten im Text, mm, cm, m, km, Millimeter, Meter, dimlfac, dimpost, millimeters, meters
from: 4bff20b9
---

## Was Sie lernen

Wie groß Bemaßungstext und Pfeile sind, wie Sie sie für eine Zeichnung setzen, die im Maßstab 1:50 oder 1:100 geplottet wird, und wie Sie Bemaßungen ändern, die Sie schon gemacht haben.

## Wie Bemaßungsmaße funktionieren

Jede Bemaßung trägt ihren eigenen Satz Maße: Texthöhe, Pfeilgröße, Dezimalstellen, den Abstand um den Text, wie weit Maßhilfslinien über die Maßlinie hinauslaufen und wie weit sie vom Objekt entfernt beginnen. Die Standardwerte liegen nah am üblichen ISO-Stil:

| Einstellung | Standard | Befehl |
|---|---|---|
| Texthöhe | 2.5 | {{cmd:DIMTXT}} |
| Pfeilgröße | 2.5 | {{cmd:DIMASZ}} |
| Dezimalstellen | 2 (nachgestellte Nullen entfallen) | {{cmd:DIMDEC}} |
| Abstand um den Text | 0.625 | {{cmd:DIMGAP}} |
| Verlängerung über die Maßlinie | 1.25 | {{cmd:DIMEXE}} |
| Abstand vom Objekt | 0.625 | {{cmd:DIMEXO}} |
| Maßhilfslinien mit fester Länge | aus, 1 | {{cmd:DIMFXLON}}, {{cmd:DIMFXL}} |
| Gesamtmaßstab | 1 | {{cmd:DIMSCALE}} |

**Maßhilfslinien mit fester Länge.** Eingeschaltet hat jede Maßhilfslinie dieselbe Länge, gezählt von der Maßlinie zurück zum Objekt, statt am Abstand zu beginnen. Der Teil über die Maßlinie ({{cmd:DIMEXE}}) wird hinzugefügt, die Länge wird mit dem Gesamtmaßstab multipliziert, und eine Linie läuft nie über das Objekt hinaus, zu dem sie gehört. Es gilt für lineare, ausgerichtete, Winkel- und Bogenlängenbemaßungen. Setzen Sie es in einem Bemaßungsstil (dem Abschnitt Linien von {{cmd:DIMSTYLE}}), für eine Bemaßung im Bereich {{ui:Eigenschaften}} ({{ui:Maßhilfslinien mit fester Länge}} und {{ui:Länge der Maßhilfslinie}}) oder für neue Bemaßungen mit {{cmd:DIMFXLON}} und {{cmd:DIMFXL}}. DWG-Dateien behalten es als die Bemaßungsstil-Variablen DIMFXLON und DIMFXL (und als Überschreibungen an einer Bemaßung); DXF-Dateien behalten sie auf dieselbe Weise. DWG 2000 und DXF R12 haben keinen Platz für diese zwei Einstellungen in einem Stilsatz, daher tragen dort die Bemaßungen, die den Stil verwenden, sie selbst.

Jedes Maß wird mit dem **Gesamtmaßstab** multipliziert. Legen Sie die Maße so fest, wie Sie sie auf dem Papier wollen (2.5 mm Text), und setzen Sie den Gesamtmaßstab auf den Plotmaßstab (50 für 1:50). Der Text ist dann 2.5 × 50 = 125 Zeicheneinheiten hoch und wird mit 2.5 mm geplottet.

:::note
Benannte Bemaßungsstile verwalten Sie mit {{cmd:DIMSTYLE}}: siehe den Abschnitt unten. Jede Bemaßung behält außerdem die Einstellungen, mit denen sie gemacht wurde, sodass Sie eine einzelne Bemaßung in {{ui:Eigenschaften}} noch allein ändern können.
:::

## Die Maße für neue Bemaßungen festlegen

Beide Wege unten ändern nur Bemaßungen, die Sie danach machen.

### Im Bereich Aktuelle Einstellungen

1. Drücken Sie {{key:Esc}}, damit nichts gewählt ist. Auf der Registerkarte {{ui:Modell}} zeigt der rechte Bereich {{ui:Aktuelle Einstellungen}}.
2. Scrollen Sie im Bereich nach unten zu {{ui:Neue Bemaßungen}}, vorbei an den Zeilen für Layer, Farbe, Einheiten und {{ui:Layer 0}} (auf einem kleinen Bildschirm beginnt er unterhalb des unteren Randes). Klicken Sie in {{ui:Gesamtmaßstab}}, geben Sie `50` ein und drücken Sie {{key:Enter}}.
3. Setzen Sie {{ui:Texthöhe}}, {{ui:Pfeilgröße}} und {{ui:Dezimalstellen}} genauso, wenn Sie andere Werte wollen.

Die Statusleiste bestätigt jeden, zum Beispiel „Gesamtmaßstab für neue Bemaßungen: 50“.

### In der Befehlszeile

1. Geben Sie `DIMSCALE` ein und drücken Sie {{key:Enter}}.
2. Bei `Neuen Wert für DIMSCALE eingeben <1>` geben Sie `50` ein und drücken {{key:Enter}}.

Der Verlauf bestätigt „DIMSCALE = 50. Neue Bemaßungen verwenden es; wählen Sie vorhandene aus, um deren zu ändern.“ {{cmd:DIMTXT}}, {{cmd:DIMASZ}}, {{cmd:DIMDEC}}, {{cmd:DIMGAP}}, {{cmd:DIMEXE}} und {{cmd:DIMEXO}} funktionieren genauso. Drücken Sie {{key:Enter}} bei der Abfrage, um den aktuellen Wert zu behalten.

### Fuß und Zoll in Bemaßungen

Neue Bemaßungen verwenden das Längenformat der Zeichnung: Setzen Sie es mit {{ui:Längenformat}} in {{ui:Aktuelle Einstellungen}} oder {{cmd:UNITS}} (siehe [Fuß und Zoll](topic:units-papers-scales#feet-and-inches-and-fractions)), und die nächste Bemaßung liest `12'-6 1/2"`. {{cmd:DIMLUNIT}} setzt nur das Format der Bemaßungen (2 dezimal, 3 Ingenieur, 4 Architektur, 5 Bruch). Für eine Bemaßung, die Sie schon gemacht haben, wählen Sie sie aus und wählen {{ui:Format}} in {{ui:Eigenschaften}}; bei einem Bruchformat nimmt ihr Feld {{ui:Bruch}} die Zweierpotenz (4 = 1/16).

## Bemaßungen in mm, cm, m oder km

Eine Bemaßung misst in Zeicheneinheiten. Sie kann diese Länge stattdessen in Millimetern, Zentimetern, Metern oder Kilometern schreiben, mit der Einheit hinter der Zahl: Eine 1250 mm breite Wand liest `1250 mm`, `125 cm`, `1.25 m` oder `0.00125 km`.

1. Setzen Sie zuerst die {{ui:Einheiten}} der Zeichnung in {{ui:Aktuelle Einstellungen}} (siehe [Einheiten, Papiergrößen und Maßstäbe](topic:units-papers-scales#drawing-units)), damit CadCraft weiß, was eine Zeicheneinheit ist. Eine Zeichnung ohne Einheiten wird als Millimeter gelesen, und {{cmd:DIMTEXTUNIT}} sagt das.
2. Für neue Bemaßungen: Drücken Sie {{key:Esc}}, damit nichts gewählt ist, und wählen Sie unter {{ui:Neue Bemaßungen}} {{ui:Einheiten im Text}}: {{ui:Zeichnungseinheiten}}, `mm`, `cm`, `m` oder `km`.
3. Für Bemaßungen, die Sie schon gemacht haben: Wählen Sie sie aus und wählen Sie in {{ui:Eigenschaften}} › {{ui:Primäreinheiten}} {{ui:Einheiten im Text}}.

Oder geben Sie {{cmd:DIMTEXTUNIT}} (`DTU`) ein und antworten Sie mit `D`, `MM`, `CM`, `M` oder `KM`: Mit gewählten Bemaßungen ändert es sie (ein Rückgängig-Schritt); ohne Auswahl setzt es neue Bemaßungen.

{{ui:Dezimalstellen}} ({{cmd:DIMDEC}}) bestimmt weiterhin, wie viele Dezimalstellen erscheinen: Bei Metern mit 3 Dezimalstellen liest 1234 mm `1.234 m`. Der Text wird als Dezimalzahl geschrieben. Auf einem Blatt messen Bemaßungen in der Papiereinheit des Blatts (Millimeter oder Zoll).

Eine gespeicherte DWG oder DXF behält die Wahl als Messmaßstab der Bemaßung (DIMLFAC) und ein Suffix (DIMPOST, ` m`), damit andere Programme denselben Text zeigen. Ändern Sie später die {{ui:Einheiten}} der Zeichnung, werden in mm, cm, m oder km geschriebene Bemaßungen neu angepasst, sodass sie weiter die richtige Länge angeben. {{ui:Von Hand gesetzt (Faktor oder Suffix)}} bedeutet, dass der {{ui:Messfaktor}} oder das Suffix der Bemaßung anders gesetzt wurde; wählen Sie eine Einheit, um sie zu ersetzen.

## Bemaßungen ändern, die Sie schon gemacht haben

1. Klicken Sie auf eine Bemaßung. Die Überschrift des rechten Bereichs lautet {{ui:Bemaßung}}.
2. Die Einstellungen stehen in Abschnitten; scrollen Sie im Bereich nach unten, um die späteren zu erreichen:
   - {{ui:Allgemein}}: {{ui:Bemaßungsstil}}
   - {{ui:Geometrie}}: {{ui:Art}} und {{ui:Messwert}} (nur lesbar)
   - {{ui:Text}}: {{ui:Textersetzung}} und {{ui:Texthöhe}}
   - {{ui:Linien und Pfeile}}: {{ui:Pfeilgröße}}
   - {{ui:Einpassen}}: {{ui:Gesamtmaßstab}}
   - {{ui:Primäreinheiten}}: {{ui:Dezimalstellen}}
3. Geben Sie einen neuen Wert ein und drücken Sie {{key:Enter}}.

Die Bemaßung wird sofort neu gezeichnet. Bei Winkelbemaßungen legt „Dezimalstellen (°)“ die Dezimalstellen des Winkels fest.

:::note
Sind mehrere Bemaßungen gewählt, zeigt der Bereich die Zeilen, die sie gemeinsam haben, und ein Wert, der sich zwischen ihnen unterscheidet, lautet {{ui:Verschieden}}. Ein Wert, den Sie eingeben, ändert jede gewählte Bemaßung in einem Schritt, sodass ein {{key:Mod+Z}} sie alle zurücksetzt.
:::

## Bemaßungen aus geöffneten Zeichnungen

Eine Bemaßung aus einer geöffneten DWG oder DXF wird genau so angezeigt, wie das andere Programm sie gezeichnet hat. Ihr Bereich sagt: „So angezeigt, wie das Programm, das sie erstellt hat, sie gezeichnet hat. Ändern Sie sie, und CadCraft zeichnet sie in seinem eigenen Stil neu.“ Sobald Sie einen Wert ändern, einen Griff verschieben oder die Bemaßung verschieben, zeichnet CadCraft sie mit eigenen Pfeilspitzen und eigener Schrift neu, unter Verwendung der Maße, die es aus der Datei gelesen hat.

Manche Bemaßungen lassen sich nur als gezeichnet lesen, nicht als bearbeitbare Bemaßungen; dann zeigt der Bereich „Gezeichnet aus“ und einen Blocknamen, und das Feld „Info zu dieser Datei“ zählt sie.

## Häufige Fehler

- **Das Ändern von DIMSCALE hat auf dem Bildschirm nichts verändert.** Die Einstellung gilt für neue Bemaßungen. Wählen Sie vorhandene aus und ändern Sie {{ui:Gesamtmaßstab}} im Bereich.
- **Dezimalstellen zeigen weniger Ziffern als eingestellt.** Nachgestellte Nullen entfallen: Bei 2 Dezimalstellen zeigt es `1250` und `1250.5`, nicht `1250.00`.
- **Text hat auf dem Papier im Ansichtsfenster die richtige Höhe, im Modellplot aber die falsche.** Der Gesamtmaßstab muss zu dem Maßstab passen, in dem Sie plotten. Plotten mit {{ui:An Papier anpassen}} ergibt einen krummen Maßstab; wählen Sie im Plot-Dialog einen Standardmaßstab.
- **Einheiten wie mm oder m im Text.** Wählen Sie {{ui:Einheiten im Text}} (siehe [Bemaßungen in mm, cm, m oder km](topic:dimension-settings#dimensions-in-mm-cm-m-or-km)). Für jedes andere Wort nach der Zahl tippen Sie es in eine Überschreibung ein: `<> TYP.`.

## Benannte Bemaßungsstile

Geben Sie `DIMSTYLE` (`D`) ein, um den {{ui:Bemaßungsstil-Manager}} zu öffnen. Er listet die Stile der Zeichnung, wie viele Bemaßungen jeden verwenden, und welcher aktuell ist. **Standard** ist immer da.

- {{ui:Aktuell setzen}}: Neue Bemaßungen verwenden die Einstellungen dieses Stils und tragen seinen Namen.
- {{ui:Neu…}}: ein neuer Stil, der als Kopie eines von Ihnen gewählten beginnt.
- {{ui:Ändern…}}: dieselben Felder wie im Bemaßungsabschnitt von {{ui:Eigenschaften}} (Linien und Pfeile, Text, Einpassen, Einheiten, Zweiteinheiten, Toleranzen). Drücken Sie {{ui:OK}}, und der Stil ändert sich **und jede Bemaßung, die ihn verwendet, ändert sich mit ihm**, Einstellung für Einstellung. Eine Einstellung, die Sie an einer einzelnen Bemaßung geändert haben, bleibt, wie sie ist, sofern der Stil diese Einstellung nicht ändert.
- {{ui:Umbenennen…}} und {{ui:Löschen}}: Standard kann nicht umbenannt oder gelöscht werden, ebenso wenig der aktuelle Stil oder einer, den Bemaßungen verwenden.
- {{ui:Vergleichen…}}: was sich zwischen zwei Stilen unterscheidet.
- {{ui:Auf Auswahl anwenden}}: Wählen Sie zuerst Bemaßungen; sie übernehmen die Einstellungen des Stils und seinen Namen.

`-DIMSTYLE` macht dasselbe in der Befehlszeile: `Wiederherstellen (R)`, `Speichern (S)` (die aktuellen Einstellungen, einschließlich dessen, was Sie mit {{cmd:DIMTXT}} und den anderen eingegeben haben, unter einem Namen), `Löschen (D)`, `Anwenden (A)`, `Vergleichen (C)`, `Umbenennen (N)` und `Auflisten (L)`.

Die Stile werden in einer DWG oder DXF gespeichert (in deren Bemaßungsstil-Tabelle) und aus den geöffneten Dateien gelesen. Der *aktuelle* Stil wird nicht gespeichert: Eine Zeichnung öffnet sich mit Standard als aktuellem Stil. Standard behält seine eigenen Einstellungen, während ein anderer Stil aktuell ist.

## Bemaßungstext und Maßhilfslinien ändern

{{cmd:DIMEDIT}} (`DED`) arbeitet mit den Bemaßungen, die Sie wählen: **Start** setzt den Text dorthin zurück, wohin der Stil ihn legt, **Neu** gibt anderen Text ein (`<>` steht für den Messwert), **Drehen** dreht den Text, **Schräg** neigt die Maßhilfslinien linearer und ausgerichteter Bemaßungen auf einen Winkel, den Sie eingeben (drücken Sie {{key:Enter}} für keinen). {{cmd:DIMTEDIT}} verschiebt den Text nach **Links**, **Rechts** oder **Mitte** der Maßlinie, oder dreht ihn (**Winkel**), oder schickt ihn nach **Start**. Der Text liegt immer auf der Maßlinie: Er lässt sich nicht an eine freie Stelle ziehen.
