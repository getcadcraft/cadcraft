---
title: Einheiten, Papierformate und Maßstäbe
summary: Was Zeicheneinheiten in CadCraft bedeuten, die Papierformate für Blätter und Plots, alle Standardmaßstäbe und wie Text- und Bemaßungsgrößen mit dem Plotmaßstab zusammenhängen.
keywords: Einheiten, Millimeter, Zoll, Fuß, Fuß und Zoll, Architektur, Technik, Bruch, Brüche, lunits, Längenformat, Genauigkeit, Meter, Papierformat, A3, A1, ARCH D, ANSI, Tabloid, Letter, Maßstab, 1:100, 1/4 Zoll, Architekturmaßstab, technischer Maßstab, insunits
from: 89adeaee
---

## Zeicheneinheiten

Sie zeichnen in voller Größe, in Zeicheneinheiten. Wofür eine Einheit steht, bestimmt die Einstellung **Einheiten** der Zeichnung:

1. Drücken Sie auf dem Tab {{ui:Modell}} {{key:Esc}}, damit nichts gewählt ist.
2. Wählen Sie in den {{ui:Aktuellen Einstellungen}} unter {{ui:Einheiten}}: {{ui:Ohne Einheit}}, {{ui:Millimeter}}, {{ui:Zentimeter}}, {{ui:Meter}}, {{ui:Zoll}} oder {{ui:Fuß}}.

Bemaßungen können ihre Längen unabhängig von der Zeicheneinheit in Millimetern, Zentimetern, Metern oder Kilometern schreiben: siehe [Bemaßungen in mm, cm, m oder km](topic:dimension-settings#dimensions-in-mm-cm-m-or-km).

Das Ändern der Einheiten verändert keine Größe. Es ändert, wie Maßstäbe auf Blättern und in Plots gelesen werden und welche Maßstäbe angeboten werden. Eine aus einer DWG oder DXF geöffnete Zeichnung behält die in der Datei gespeicherten Einheiten; der Abschnitt {{ui:Zeichnung}} im linken Panel zeigt sie.

Eine Zeichnung mit {{ui:Ohne Einheit}} wird so behandelt, als wäre sie in der Einheit des Papiers: Millimeter auf ISO-Papier, Zoll auf US-Papier.

## Fuß und Zoll, und Brüche

Wie Längen **geschrieben und eingegeben** werden, ist eine eigene Einstellung, das Längenformat. Es ändert keine Geometrie, nur wie Zahlen aussehen und was Sie eingeben können.

1. Drücken Sie auf dem Tab {{ui:Modell}} {{key:Esc}}, damit nichts gewählt ist.
2. Wählen Sie in den {{ui:Aktuellen Einstellungen}} unter {{ui:Längenformat}}: {{ui:Dezimal}} (`150.5`), {{ui:Architektur}} (`12'-6 1/2"`), {{ui:Technisch}} (`12'-6.5"`), {{ui:Bruch}} (`150 1/2`) oder {{ui:Wissenschaftlich}} (`1.505E+02`).
3. Wählen Sie {{ui:Genauigkeit}}: Dezimalstellen oder der kleinste Bruch (1/16 ist für Architektur die übliche Wahl).

Oder geben Sie {{cmd:UNITS}} (`UN`) ein und beantworten Sie seine zwei Fragen.

Bei {{ui:Architektur}} oder {{ui:Technisch}} ist eine Zeicheneinheit ein Zoll, wie in AutoCAD: Setzen Sie {{ui:Einheiten}} ebenfalls auf {{ui:Zoll}}. Sie können dann Längen in Fuß und Zoll überall eingeben, wo eine Länge verlangt wird, und in den Feldern der {{ui:Eigenschaften}}:

| Sie tippen | Bedeutet |
|---|---|
| `12'6"` oder `12'-6"` | 12 Fuß 6 Zoll (150) |
| `12'6-1/2"`, `12'6 1/2"`, `4 1/2"` | 12 Fuß 6½ Zoll, 4½ Zoll. In einer Zeichnung {{ui:Architektur}} oder {{ui:Bruch}} wartet ein {{key:Space}} direkt nach einer ganzen Zahl bei einer Längen- oder Punkteingabe auf den Bruch: Tippen Sie `1/2`, dann {{key:Space}} oder {{key:Enter}}. {{key:Space}} direkt nach der Zahl sendet die ganze Zahl, wie bisher. Die Schreibweise mit Bindestrich `4-1/2"` funktioniert in jedem Format. |
| `12'` | 12 Fuß |
| `6"` oder `6` | 6 Zoll: Eine nackte Zahl ist Zoll |
| `1/2`, `6-1/2` | Brüche funktionieren in jedem Format |

Punkte nehmen dieselben Längen: `@12'6",0` oder `@10'<90`. Winkel bleiben in Grad.

Das Format erscheint im Verlauf ({{cmd:DIST}}, {{cmd:ID}}, {{cmd:LIST}}, {{cmd:AREA}}: Flächen als Quadratzoll und Quadratfuß), in den {{ui:Eigenschaften}}, in den Koordinaten der Statusleiste und in **neuen Bemaßungen**. Blätter behalten ihre Papiereinheiten (Millimeter oder Zoll) als Dezimalzahlen.

:::note
Das Längenformat wird in DWG- und DXF-Dateien gespeichert, und jede Bemaßung behält ihr eigenes: Eine gespeicherte Zeichnung öffnet sich wieder so, wie Sie sie verlassen haben.
:::

## Papierformate

Blätter und Modellplots verwenden diese Formate, in beiden Ausrichtungen:

| Papier | Größe | Einheit auf dem Blatt |
|---|---|---|
| ISO A4 | 297 × 210 mm | Millimeter |
| ISO A3 | 420 × 297 mm | Millimeter |
| ISO A2 | 594 × 420 mm | Millimeter |
| ISO A1 | 841 × 594 mm | Millimeter |
| ISO A0 | 1189 × 841 mm | Millimeter |
| Letter | 11 × 8,5 in | Zoll |
| Legal | 14 × 8,5 in | Zoll |
| Tabloid / ANSI B | 17 × 11 in | Zoll |
| ANSI C | 22 × 17 in | Zoll |
| ANSI D | 34 × 22 in | Zoll |
| ARCH C | 24 × 18 in | Zoll |
| ARCH D | 36 × 24 in | Zoll |
| ARCH E | 48 × 36 in | Zoll |

Neue Blätter beginnen bei metrischen und Zeichnungen ohne Einheit mit ISO A3, bei Zeichnungen in Zoll oder Fuß mit Tabloid. Modellplots beginnen ebenso mit ISO A4 oder Letter und merken sich danach Ihre letzte Wahl. Blätter aus geöffneten Dateien behalten ihre eigene Größe, die als „Benutzerdefiniert“ angezeigt wird, wenn sie keines dieser Formate ist.

## Maßstäbe

Ein Maßstab `1:n` bedeutet, dass eine Einheit auf dem Papier n derselben Einheit im Modell zeigt, daher zeigt 1:100 1 m Gebäude als 10 mm Papier. CadCraft rechnet das aus den Zeicheneinheiten und der Einheit des Papiers.

**Metrische Maßstäbe**, für jede Zeichnung angeboten: 10:1, 5:1, 2:1, 1:1, 1:2, 1:5, 1:10, 1:20, 1:25, 1:50, 1:100, 1:200, 1:250, 1:500, 1:1000, 1:1250, 1:2000, 1:2500, 1:5000, 1:10000.

**Architekturmaßstäbe**, angeboten, wenn die Einheiten Zoll oder Fuß sind: 3" = 1'-0", 1-1/2" = 1'-0", 1" = 1'-0", 3/4" = 1'-0", 1/2" = 1'-0", 3/8" = 1'-0", 1/4" = 1'-0", 3/16" = 1'-0", 1/8" = 1'-0", 3/32" = 1'-0", 1/16" = 1'-0".

**Technische Maßstäbe**, angeboten, wenn die Einheiten Zoll oder Fuß sind: 1" = 10', 1" = 20', 1" = 30', 1" = 40', 1" = 50', 1" = 100'.

**Eigene Maßstäbe.** Geben Sie `SCALELISTEDIT` (oder `SCALELIST`) ein, um einen eigenen Maßstab hinzuzufügen, etwa 1:75 oder einen Lagemaßstab von 2 Papier : 300 Zeichnung. `Add` (Hinzufügen) fragt nach einem Namen, dann den Papiereinheiten und den Zeicheneinheiten (ein Name wie `1:75` bietet seine eigenen Zahlen an; drücken Sie {{key:Enter}}, um sie zu übernehmen). `Edit` (Bearbeiten), `Delete` (Löschen), `List` (Liste) und `Reset` (Zurücksetzen) arbeiten auf derselben Liste; `Reset` geht zurück zur Standardliste. Ihre Maßstäbe erscheinen nach den Standardmaßstäben in der Liste der Ansichtsfenster-Maßstäbe in den Eigenschaften und im Dialog {{ui:In PDF plotten}}; ein Ansichtsfenster in diesem Maßstab wird mit seinem Namen angezeigt, und sie werden in der Zeichnung (DWG und DXF 2000) als Maßstabsliste der Zeichnung gespeichert. Eine aus einem anderen Programm geöffnete Zeichnung bringt ihre Liste mit; Maßstäbe, die einem Standardmaßstab entsprechen, werden nicht doppelt gezeigt.

Wird ein Ansichtsfenster mit {{ui:Ganzes Modell zeigen}} oder {{ui:Fenster im Modell wählen…}} ausgerichtet, wählt CadCraft den größten Standardmaßstab, der passt. {{ui:Ganzes Modell einpassen}} setzt stattdessen einen genauen Maßstab, der als einfaches Verhältnis gelesen wird.

## Größen auf Papier und im Modell

Text- und Bemaßungsgrößen sind in den Einheiten des Raums, in dem Sie zeichnen.

| Sie wollen auf dem Papier | Auf einem Blatt gezeichnet | Im Modell gezeichnet bei 1:50 (mm-Zeichnung) | Im Modell gezeichnet bei 1/4" = 1'-0" (Zoll-Zeichnung) |
|---|---|---|---|
| 2,5 mm Text | 2,5 | 125 | — |
| 3/32" Text | 0,09375 | — | 4,5 |

Für Bemaßungen halten Sie die Größen als Papiergrößen und setzen den Gesamtmaßstab ({{cmd:DIMSCALE}}) auf den Plotmaßstab: 50 für 1:50, 48 für 1/4" = 1'-0". Siehe [Bemaßungsmaße festlegen](topic:dimension-settings).

## Nach Maßstab anmerken

Zeichnen Sie das Modell in voller Größe und lassen Sie CadCraft die Rechnungen oben für Sie machen.

1. Wählen Sie den Text oder die Bemaßungen, die ihre Größe auf dem Papier behalten sollen. Setzen Sie in den Eigenschaften das Häkchen bei {{ui:Anmerkend}}. {{ui:Größe auf dem Papier}} zeigt dann zum Beispiel `2,5 mm bei 1:50`.
2. Geben Sie {{cmd:ANNOSCALE}} und den Maßstab ein, in dem die Zeichnung gedruckt wird, etwa `1:100`.

Jeder anmerkende Text und jede anmerkende Bemaßung wird so skaliert, dass sie im neuen Maßstab in derselben Größe gedruckt wird: 2,5 mm Text ist 125 hoch in einer Millimeter-Zeichnung bei 1:50 und 250 hoch bei 1:100. Die Breite eines Absatzes ändert sich mit; Text, Pfeile und Abstände einer Bemaßung ändern sich zusammen (ihr Gesamtmaßstab). Es ist ein Rückgängig-Schritt, und Objekte, die nicht anmerkend sind, werden nie verändert.

Die Einstellung wird in DWG und DXF gespeichert: Andere Programme lesen die Kennzeichnung als anmerkend, und CadCraft behält außerdem den Maßstab, für den jedes Objekt bemessen ist.

Legt Ihr Büro Papierhöhen im Zusatzmodul Default Policies fest (Einstellungen › Allgemein › Default Policies › Anmerkungsgrößen auf dem Papier), setzt {{cmd:ANNOSCALE}} außerdem die Höhe, mit der neuer Text beginnt, auf die Höhe des Büros für Notizen in diesem Maßstab. Siehe [Default Policies](topic:default-policies).

### Ein Objekt in mehreren Maßstäben

Ein Blatt zeigt oft denselben Grundriss in 1:100 und einen Teil davon in 1:50. Geben Sie den Notizen und Bemaßungen beide Maßstäbe, und jedes Ansichtsfenster zeigt sie in ihrer Papiergröße:

1. Wählen Sie den anmerkenden Text und die Bemaßungen und geben Sie `OBJECTSCALE` ein.
2. Wählen Sie `Add` (Hinzufügen) und tippen Sie den Maßstab, zum Beispiel `1:50`. (`Current scale` fügt den Anmerkungsmaßstab der Zeichnung hinzu; `List` zeigt, was jedes Objekt behält; `Delete` nimmt einen weg.)

Ein Ansichtsfenster, dessen Maßstab in der Liste eines Objekts steht, zeigt es in der Größe für diesen Maßstab: 2,5 mm Text wird durch ein Ansichtsfenster 1:100 250 hoch gezeichnet und durch eines 1:50 125 hoch, auf dem Bildschirm und im Plot. Das Objekt bleibt, wo es ist; nur seine Größe unterscheidet sich. In einem Ansichtsfenster mit einem Maßstab, der nicht in der Liste des Objekts steht, wird das Objekt in der Größe gezeigt, die es hat, bis Sie `ANNOALLVISIBLE` eingeben und `OFF` wählen: Dann wird es dort weggelassen. {{cmd:ANNOSCALE}} ändert die Größe der Objekte, die den neuen Maßstab auflisten, und lässt die anderen, wie sie sind.

Die Listen werden in DWG und DXF als eigene Daten von CadCraft gespeichert. Ein anderes Programm sieht jedes Objekt als anmerkend, in dem einen Maßstab, für den es bemessen ist. Der Schalter ANNOALLVISIBLE wird nicht in der Datei gehalten.

## Linienstärken und Linientypen

Eine Ebene oder ein Objekt kann eine **Linienstärke** (0,05 bis 2,11 mm) und einen **Linientyp** haben (gestrichelt, verdeckt, Mittellinie, Phantom, Punkt …). Setzen Sie sie im rechten Panel: Ohne Auswahl sind {{ui:Linientyp}} und {{ui:Linienstärke}} unter {{ui:Aktuelle Einstellungen}} das, was neue Objekte bekommen ({{ui:Nach Layer}}, um ihrem Layer zu folgen), und die beiden unter {{ui:Layer …}} sind die eigenen des aktuellen Layers. Bei gewählten Objekten ändern dieselben zwei Zeilen und {{ui:Linientyp-Maßstab}} diese Objekte. Die Befehle sind {{cmd:LINETYPE}} (`LT`), {{cmd:LWEIGHT}} (`LW`) und {{cmd:LTSCALE}} (`LTS`).

Linientypen werden auf dem Bildschirm und in Plots gezeigt. Ihre Striche sind in Zeicheneinheiten: Eine metrische Zeichnung verwendet die ISO-Größen (DASHED: 12,7 mm Striche), eine Zeichnung in Zoll die Zoll-Größen (0,5"). Erscheinen die Striche zu klein oder zu groß, ändern Sie den {{ui:Linientyp-Maßstab}} der Zeichnung (LTSCALE): Jeder Strich und jede Lücke wird damit multipliziert; der eigene Maßstab eines Objekts multipliziert ihn erneut. Ein Muster, das zu fein ist, um es überhaupt zu sehen, wird als durchgezogene Linie gezeichnet.

Linienstärken werden in Plots gedruckt, in mm auf dem Papier, unabhängig vom Maßstab. Linien mit der Linienstärke {{ui:Standard}} verwenden die Stiftbreite, die im Dialog {{ui:In PDF plotten}} gewählt wurde (0,13 bis 0,70 mm; anfangs 0,25 mm); eine Linienstärke von 0 druckt als die dünnste Linie. Auf dem Bildschirm ist jede Linie einen Pixel breit, bis Sie in der Statusleiste {{ui:LWT}} drücken (oder {{cmd:LWDISPLAY}} eingeben): Dann zeichnet eine Linienstärke über 0,25 mm breiter (0,5 mm = 2 Pixel) im Modell, und auf einem Blatt in ihrer wahren Breite auf dem Papier. Die Wahl wird in diesem Browser gehalten.

## Die Büronorm

Ein Büro kann seine Papiertexthöhen, Layer, Felder des Schriftfelds und Vorlagen in einem Datensatz halten, der Büronorm. CadCraft liest sie in dieser Reihenfolge: der eigene Datensatz der Zeichnung (gesetzt mit {{cmd:OFFICESTANDARD}} › `Import`, in der Datei gehalten), die gemeinsame Norm Ihres Teams, dann Ihre Default Policies. Anmerkender Text und anmerkende Bemaßungen nehmen ihre Papierhöhe daraus im Anmerkungsmaßstab. Eine leere Norm ändert nichts. {{cmd:OFFICESTANDARD}} › `Layers` fügt die Büro-Layer hinzu, die einer Zeichnung fehlen.
