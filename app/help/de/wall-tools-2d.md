---
title: Wandformen, Schnitte, Versetzungen und Sperren für 2D-Wände
summary: Wände als Rechtecke, Polygone und Bögen zeichnen, sie teilen und wieder verbinden, um ein Maß verschieben und eine Wand an eine andere oder an eine Rasterlinie sperren. Dieselben Werkzeuge wie die Wände von BimCraft.
keywords: wand, wände, wandwerkzeuge, wandschaltflächen, WALLRECT, WALLROT, WALLPOLY, WALLARC, WALLTAN, WALLPICK, WALLTRACE, WALLSPLIT, WALLSPLITGAP, WALLDISJOIN, WALLJOINSTYLE, verbindungsstil, gehrung, stumpf, rechtwinklig abschneiden, vorhängeschloss, griff, endpunkt ziehen, drehen, WALLDELSEG, WALLREJOIN, WALLJOIN, WJ, zwei Wände verbinden, Wände bis zur Verbindung verlängern, WALLDIM, WALLOFFSET, WALLSTRETCH, WALLHOLD, WALLHOLDDIM, WALLGRID, WALLUNHOLD, WALLHOLDS, WALLJOINS, verbinden, verbindung verbieten, sperren, rasterlinie, teilen, lücke, versetzen, bezugslinie, gehrung
from: ea4be29a
---

Diese Werkzeuge arbeiten mit den 2D-Wänden aus `WALL` (siehe „Intelligente 2D-Wände, Türen und Fenster zeichnen“). Sie verwenden dieselben Regeln wie die Wandwerkzeuge in BimCraft, sodass sich eine Wand in beiden gleich verhält.

## Wo die Werkzeuge sind

- In der Symbolleiste hat die Gruppe {{ui:Wände}} {{ui:Wand}}, {{ui:Rechteck}}, {{ui:Teilen}} und {{ui:Versetzen}}. Ihr Menü {{ui:Mehr}} enthält alle anderen Wandwerkzeuge, jedes mit seinem Symbol.
- In den Menüband-Stilen hat der Tab {{ui:Wände}} die Bereiche {{ui:Wände zeichnen}}, {{ui:Schneiden}}, {{ui:Festlegen und ändern}}, {{ui:Halten}} und {{ui:Verbinden}}.
- In einem Blatt zeigen die Werkzeugzeilen und der Werkzeugkasten dieselbe Gruppe {{ui:Wände}}.
- Sie können auch jeden unten genannten Befehl eintippen.

## Verbindungen werden gespeichert

Wenn ein Wandende auf einer anderen Wand liegt, speichert CadCraft diese Verbindung bei beiden Wänden. Sie wird nicht mehr aus der Lage der Enden neu berechnet. Also gilt:

- Wände, die mit einer verschobenen Wand verbunden sind, folgen ihr und bleiben verbunden. Ihre Enden gleiten auf ihren eigenen Linien, sodass sich nichts dreht.
- Ziehen Sie ein Ende einer Wand an seinem Griff, behält die dort verbundene Wand ebenfalls ihre Richtung. Ihr Ende gleitet auf der eigenen Linie, bis es die gezogene Wand trifft, sodass das gezogene Ende auf dieser Linie landet, nicht immer unter dem Zeiger. Die Vorschau zeigt wo. Eine Wand, die in die gezogene Wand stößt, folgt auf ihrer eigenen Linie. Ziehen Sie das Ende gerade entlang der Wand, ändert sich ihre Länge, und die dort verbundene Wand bewegt sich mit.
- `ROTATE` auf einer verbundenen Wand funktioniert genauso: Die Enden ihrer Nachbarn gleiten auf ihren eigenen Linien zur gedrehten Wand.
- Um eine Ecke zu verschieben, wählen Sie beide Wände, die dort zusammentreffen, und ziehen Sie den Griff an der Ecke. Beide Wände bleiben an der Ecke, und beide drehen sich. Weiter entfernte Wände bleiben, wie sie waren.
- Halten Sie {{key:Alt}}, wenn Sie den neuen Ort des Griffs anklicken, um die Verbindungen absichtlich zu lösen: Die Wand geht dorthin, wo Sie sie hinlegen, und nichts folgt.
- Würde ein Ziehen eine verbundene Wand durch ihr eigenes fernes Ende drehen, wird es abgelehnt, und nichts ändert sich.
- Eine Wand, die Sie mit {{ui:Verbindungen verbieten}} (`D` in `WALL`) zeichnen oder in den Eigenschaften ausschalten ({{ui:Verbindung am Anfang verbieten}}, {{ui:Verbindung am Ende verbieten}}), bleibt an diesem Ende frei, auch wenn sie eine andere Wand berührt, bis Sie es wieder erlauben.
- `WALLDISJOIN` ({{ui:Verbindung verbieten}} in der Gruppe {{ui:Wände}}) tut dasselbe mit einem Klick: Klicken Sie eine Wand nahe einem Ende an, um Verbindungen an diesem Ende zu verbieten, und klicken Sie erneut, um sie zu erlauben.
- Eine ältere Zeichnung hat noch keine gespeicherten Verbindungen. Die erste Änderung, die Sie machen, findet sie einmal anhand der Lage der Wände vor der Änderung und speichert sie. `WALLJOINS` tut das sofort.
- DWG- und DXF-Dateien tragen die Verbindungen in jeder Wand. CadCraft liest sie so wieder, wie sie gespeichert wurden. Ein Programm ohne erweiterte Daten zeigt die Wände als einfache Blöcke und verwirft die Verbindungen; eine Verbindung, deren Wände in einem anderen Programm verschoben wurden, wird verworfen, sobald Sie eine der beiden Wände das nächste Mal ändern.

## Verbindungsstil einer Ecke

Eine Ecke, an der sich zwei Wände Ende an Ende treffen, wird als Gehrung gezeichnet, wenn Sie nichts anderes wählen.

- `WALLJOINSTYLE` ({{ui:Verbindungsstil}} in der Gruppe {{ui:Wände}}): Klicken Sie die Ecke an. Jeder Klick geht zum nächsten Stil: {{ui:Gehrung}}, {{ui:Stumpf}}, {{ui:Rechtwinklig abschneiden}}, dann wieder {{ui:Gehrung}}. Tippen Sie `T`, um zu wechseln, welche der beiden Wände an der zuletzt angeklickten Ecke durchläuft. Drücken Sie {{key:Enter}}, um abzuschließen. Ein Lauf des Befehls ist ein Rückgängig-Schritt.
- {{ui:Stumpf}}: Eine Wand läuft bis zur fernen Seite der anderen durch, und die andere endet an deren Seite. {{ui:Rechtwinklig abschneiden}}: dasselbe, aber die Wand, die durchläuft, endet rechtwinklig zu sich selbst. Bei einem rechten Winkel sehen beide gleich aus.
- In den Eigenschaften einer Wand: {{ui:Verbindungsstil am Anfang}}, {{ui:Verbindungsstil am Ende}} sowie {{ui:Läuft am Anfang durch}}, {{ui:Läuft am Ende durch}}.
- Der Stil wird mit beiden Wänden gespeichert und reist in DWG- und DXF-Dateien mit. Eine Kopie einer Wand beginnt ohne ihn.
- Eine T-Verbindung hat keinen Stil zur Wahl: Die Wand, auf deren Seite getroffen wird, läuft durch. Eine Ecke, an der drei oder mehr Wände zusammentreffen, bleibt eine Gehrung. Das gilt auch für eine sehr spitze Ecke (unter etwa 30 Grad) und für zwei Wände in einer Linie.

## Wandformen zeichnen

Jede davon macht die Wände in einem Rückgängig-Schritt, mit verbundenen Ecken. In `WALL` setzt `O` einen Platzierungsversatz (wie weit links von Ihren Klicks die Wand liegt), und `D` schaltet das Verbinden für die danach gezeichneten Wände aus.

- `WALLRECT` (`WR`): zwei gegenüberliegende Ecken, wie `RECTANG`. Seine Option `3P` (3 Punkte) ist `WALLROT`.
- `WALLROT`: die erste Seite, dann wie weit die andere Seite hinausläuft, für ein Rechteck in beliebigem Winkel.
- `WALLPOLY` (`WP`): die Anzahl der Seiten (3 bis 64), den Mittelpunkt, `I` für eingeschrieben oder `C` für umschrieben, dann den Radius, wie bei `POLYGON`: Klicken Sie ihn an oder tippen Sie ihn (ein getippter Radius zeigt in Richtung des Zeigers oder entlang X, wenn der Zeiger noch auf dem Mittelpunkt steht).
- `WALLARC` (`WARC`): Mittelpunkt, Anfang, Ende. `D` dreht den Bogen in die andere Richtung.
- `WALLTAN`: Klicken Sie nahe dem Ende einer Wand, dann das Ende des Bogens, der entlang dieser Wand abgeht.
- `WALLPICK`: Klicken Sie eine Linie oder Polylinie an und sagen Sie, ob die daran verbundenen Linien ebenfalls übernommen werden sollen.
- `WALLTRACE`: Klicken Sie innerhalb eines geschlossenen Bereichs aus Linien und Wänden, um um die kleinste Fläche Wände zu legen.

Grundrisswände sind gerade, deshalb wird ein Bogen als kurze gerade Wände von je 15 Grad gezeichnet. Sie verbinden sich wie jede andere Ecke.

## Wände schneiden

- `WALLSPLIT` (`WS`): Klicken Sie die Wand an, dann den Punkt. `C` schneidet dort, wo eine andere Wand sie kreuzt, `G` lässt eine Lücke zwischen den Teilen, `F` macht die Schnittenden frei statt verbunden. Der erste Teil behält den Platz der Wand in der Zeichnung, und Türen und Fenster gehen mit ihrem Teil mit. Ein Schnitt durch eine Tür oder ein Fenster wird abgelehnt.
- `WALLSPLITGAP` ({{ui:Mit Lücke teilen}}): dasselbe Teilen, aber es fragt zuerst nach der Lücke.
- `WALLDELSEG`: Klicken Sie die Wand an, dann die beiden Enden des Stücks, das gelöscht werden soll.
- `WALLREJOIN`: Klicken Sie zwei Teile einer Wand an, um sie wieder zu einer zu machen.

## Zwei Wände verbinden

- `WALLJOIN` (`WJ`, {{ui:Wände verbinden}}): Klicken Sie zwei Wände an, jeweils an dem Teil, den Sie behalten wollen. Beide Wände laufen bis zu dem Punkt, an dem sich ihre Mittellinien treffen, und bilden eine Ecke, wie FILLET mit Radius 0 es für Linien tut. Liegt dieser Punkt deutlich innerhalb einer Wand, endet die andere Wand dort und bildet ein T. Sich kreuzende Wände werden bis zur Ecke zurückgeschnitten. Eine „Verbindung verbieten“ an einem Ende, das sich bewegt, wird aufgehoben. Türen und Fenster bleiben, wo sie sind; würde eines nicht mehr in seine Wand passen, wird die Verbindung abgelehnt.

## Wände um ein Maß verschieben

- `WALLDIM` ({{ui:Nach Maß bearbeiten}}): Klicken Sie eine lineare oder ausgerichtete Bemaßung an, die von einer Wand zu einer anderen verläuft, und tippen Sie dann den neuen Wert. Die Wand am fernen Ende verschiebt sich rechtwinklig zu sich selbst, die Wand am ersten Ende bleibt, und die daran verbundenen Wände folgen. Der ferne Punkt der Bemaßung wandert mit seiner Wand, sodass die Bemaßung den Wert zeigt, den Sie getippt haben. Liegt ein Ende der Bemaßung auf einer Tür oder einem Fenster (einem Pfosten, seiner Mitte oder dem Ende eines offenen Türflügels), gleitet diese Tür oder dieses Fenster um die Differenz entlang ihrer Wand, und die Wand am anderen Ende bleibt. Messen Sie von der Tür oder dem Fenster zu einer Wand, um es genau zu platzieren.
- `WALLOFFSET` (`WO`): Klicken Sie eine Wand an, dann die Seite, auf die sie verschoben werden soll (`D` tippt einen Abstand, `C` macht stattdessen eine Kopie).
- `WALLSTRETCH`: ein Fenster um die Wandenden, dann ein Basispunkt und ein zweiter Punkt.
- In den Eigenschaften hält eine getippte {{ui:Länge}} den Anfang und nimmt die am fernen Ende verbundene Wand mit. Eine neue {{ui:Dicke}} wächst weg von der {{ui:Bezugslinie}}, die Sie gewählt haben (die linke Seite, die rechte Seite oder die Mitte).

## Bemaßen zwischen Wandmittellinien

Die Mittellinie einer Wand wird nicht gezeichnet, aber der Objektfang findet sie. Ist der Objektfang eingeschaltet ({{key:F3}}), bewegen Sie den Zeiger über die Mitte der Wanddicke: Die Markierung liest `Wandmitte: Endpunkt` oder `Wandmitte: Mittelpunkt`, und die Mittellinie erscheint als gestrichelte Linie, solange die Markierung darauf steht. Mit eingeschaltetem {{ui:Senkrecht}} oder {{ui:Nächster}} in der Liste des Objektfangs funktionieren diese auch auf der Mittellinie.

1. Starten Sie `DIMLINEAR` (oder `DIMALIGNED`).
2. Klicken Sie die erste Wand dort an, wo die Markierung `Wandmitte: Mittelpunkt` oder `Wandmitte: Endpunkt` liest.
3. Klicken Sie die zweite Wand ebenso an, dann dort, wo die Maßlinie hinkommt.
4. Um den Abstand zu ändern, starten Sie `WALLDIM`, klicken Sie die Bemaßung an und tippen Sie den neuen Wert. Die zweite Wand bewegt sich.

Der Fang an der Mittellinie funktioniert in jedem Befehl, der einen Punkt verlangt.

## Wände sperren

Eine Sperre bleibt bei der Wand in der Datei. Verschieben Sie eine gesperrte Wand, folgt die andere. Ändert eine Änderung beide Wände unterschiedlich, wird sie abgelehnt, und nichts ändert sich.

- `WALLHOLD`: sperrt eine Wand an eine andere Wand. `A` verschiebt sie zuerst auf die Linie der anderen Wand, `K` behält den Abstand, den sie hat.
- `WALLHOLDDIM`: sperrt den Abstand zwischen zwei parallelen Wänden.
- `WALLGRID`: sperrt eine Wand an eine Rasterlinie (eine Linie auf einem Raster-Layer mit ihrer Beschriftung als Text an einem Ende), entweder entlang ihr oder mit einem Ende darauf. Eine entlang der Linie gesperrte Wand behält ihren Abstand zu ihr. Verschieben Sie die Rasterlinie mit `GRIDMOVE`, und die Wand folgt ganz, mit ihren verbundenen Wänden. Eine Wand, die entlang einer Rasterlinie liegt, bewegt sich auch ohne Sperre ganz mit ihr, und eine Wand, die nur auf der Linie endet, wird durch dieses Ende gestreckt.
- `WALLHOLDS` listet die Sperren auf. `WALLUNHOLD` nimmt die Sperren einer Wand ab.
- Jede Sperre zeigt ein kleines Vorhängeschloss im Grundriss: neben der Mitte der gesperrten Wand oder neben dem Ende, das an einer Rasterlinie gesperrt ist. Klicken Sie ein Vorhängeschloss an, um diese Sperre aufzuheben.

## Was hier noch fehlt

Sperren verwenden die Mittellinien der Wände. Wände haben hier keine Layer, daher gibt es keine Layer-Priorität an einer Verbindung, und die Wände sind nicht gekrümmt (siehe Bögen oben). Niemand hat diese Werkzeuge an einer großen Zeichnung ausprobiert, und sie wurden nicht in einem anderen CAD-Programm geprüft.
