---
title: Intelligente 2D-Wände, Türen und Fenster zeichnen
summary: Wände wie eine Polylinie zeichnen, sauber verbinden und Türen und Fenster einsetzen, jedes mit eigener Ausführung. Alles in 2D, ohne 3D-Modell.
keywords: wand, wände, WALL, WA, tür, DOOR, DR, fenster, WINDOW, WN, DELOPENING, OPENING, OPENINGMODE, schiebetür, Taschentür, rahmen, pfosten, kämpfer, brüstung, schwenken, scharnier, intelligente wand, grundriss, anschlag, öffnung
from: 507597c4
---

Wände hier sind 2D-Zeichenobjekte. Sie erzeugen kein 3D-Modell, sodass ein Grundriss so leicht bleibt wie eine Strichzeichnung. Für ein Gebäudemodell verwenden Sie BimCraft.

## Wände zeichnen

Geben Sie `WALL` (`WA`) ein oder wählen Sie {{ui:Wand}} im Menü {{ui:Mehr}} der Gruppe {{ui:Zeichnen}}, dann klicken Sie Punkte wie bei einer Polylinie. Drücken Sie {{key:Enter}}, um abzuschließen, oder tippen Sie `C`, um den Raum zu schließen.

- `T` setzt die Dicke.
- `J` legt fest, wonach Ihre Klicks sich richten: die Mitte der Wand oder ihre linke oder rechte Seite.
- `F` setzt die Füllung: keine, voll oder Schraffur.

Die Wand, die Sie zeichnen, zeigt ihre eigene Länge in der Vorschau daneben. Wenn Sie eine Wand mit {{cmd:MOVE}} verschieben, zeigt die Vorschau den lichten Abstand zur nächsten Wand, die parallel dazu verläuft; tippen Sie einen Abstand (zum Beispiel `500`), um so weit in Richtung des Zeigers zu verschieben.

Ecken werden von selbst auf Gehrung gesetzt. Eine Wand, die innerhalb der Dicke einer anderen Wand endet, verbindet sich mit ihr als sauberes T, und sich kreuzende Wände öffnen sich ineinander. Die Verbindungen werden mit den Wänden gespeichert. Zu Rechtecken, Polygonen, Bögen, Teilen, Sperren und dem Rest siehe „Wandformen, Schnitte, Versetzungen und Sperren für 2D-Wände“.

## Türen und Fenster einsetzen

Geben Sie `DOOR` (`DR`) oder `WINDOW` (`WN`) ein und klicken Sie auf eine Wand. Eine Tür schwenkt zur Seite der Wand, die Sie anklicken. `W` setzt die Breite, `Y` die Art und `H` die Seite des Scharniers. Klicken Sie weiter, um mehr zu setzen, und drücken Sie {{key:Enter}}, um abzuschließen. Türen können einflügelig, zweiflügelig, Schiebetür, Taschentür oder eine offene Durchgang sein. Fenster können feststehend, Drehflügel oder Schiebefenster sein. Der Flügel einer Taschentür gleitet in die Wand: Die Tasche wird als gestricheltes Kästchen innerhalb der Wand gezeichnet, und der Flügel ist voll. Sie braucht Platz in der Wand in der Länge der Tür, auf der Scharnierseite.

## Sie ändern

Wählen Sie eine Wand, um ihre Griffe zu sehen:

- Die Endgriffe strecken die Wand. Die daran verbundenen Wände folgen.
- Der mittlere Griff verschiebt die Wand.
- Ein Griff an einer Öffnung schiebt sie entlang der Wand. Wählen Sie eine Öffnung (siehe oben), um nur ihre Griffe zu sehen.
- Die Pfeile kehren das Scharnier und den Schwenk einer Tür um.

Die Eigenschaften zeigen Dicke, Füllung und Verbindungen der Wand sowie eine Zeile, die sagt, wie viele Türen und Fenster sie hat. `DELOPENING` entfernt die Öffnung, die dem Ort Ihres Klicks am nächsten ist.

## Eine Tür oder ein Fenster einzeln wählen

Klicken Sie eine Tür oder ein Fenster an (seine Pfosten, den Flügel, die Schwenklinie oder die Brüstung), oder tippen Sie `OPENING` und klicken Sie darauf. Die Wand bleibt gewählt, die Öffnung ist ausgewählt, und die Eigenschaften wechseln zu einer Seite nur für diese Öffnung. Klicken Sie den massiven Teil der Wand an, um zur Seite der Wand zurückzukehren.

Die Seite der Öffnung enthält ihre Ausführung:

- **Art**, **Breite** und **Position entlang der Wand**.
- **Rahmenbreite** und **Rahmentiefe**. Ein Rahmen wird als Kasten an jeder Seite der Öffnung gezeichnet, und der Flügel passt in die lichte Breite zwischen ihnen. Eine Tiefe von 0 bedeutet die ganze Wand.
- **Flügeldicke** (Türen und Drehfenster). 0 zeichnet den Flügel als eine Linie.
- **Anschlag** (an welchem Ende der Flügel angeschlagen ist), **Schwenkseite**, **Öffnungswinkel** in Grad und **Schwenk gezeichnet als**: ein Bogen, ein gestrichelter Bogen, eine gestrichelte Linie von der Spitze des geschlossenen zur offenen Flügel oder keiner.
- Bei einer Taschentür, ob der Flügel in die Tasche geschoben ist.
- Bei Fenstern **Sprossen quer** (0 bis 20, gleichmäßig verteilt), **Oberlicht** (eine gestrichelte Linie quer über die Öffnung, weil sie oberhalb des Schnitts liegt) und **Brüstungsüberstand** (eine Brüstung, die auf der Schwenkseite aus der Wandfläche hervorsteht).
- **Diese Öffnung entfernen**.

Ist eine Öffnung gewählt, werden die Endgriffe der Wand und die Griffe dieser Öffnung (entlang der Wand schieben, Scharnier und Schwenk drehen) gezeigt. Alles wird mit der Wand gespeichert.

## Eine Wand strecken

Standardmäßig behalten die Türen und Fenster einer Wand ihren Abstand zum Anfang der Wand, sodass sie mitgehen, wenn Sie das Anfangsende ziehen. Geben Sie `OPENINGMODE` ein und wählen Sie `Stay`, damit sie stattdessen ihren Platz in der Zeichnung behalten: Wenn Sie eine Wand strecken oder eine neue Länge eintippen, bleiben ihre Öffnungen, wo sie sind (und werden innerhalb der Wand gehalten, falls sie kürzer wird). Eine Öffnung, die Sie zusammen mit der Wand gewählt haben, wandert mit der Wand. Eine ganze Wand zu verschieben, zu drehen oder zu skalieren nimmt ihre Öffnungen immer mit.

`MOVE`, `ROTATE`, `MIRROR`, `SCALE`, `COPY` und `ERASE` funktionieren wie gewohnt. Türen und Fenster gehen mit ihrer Wand, verbundene Wände behalten ihre Verbindungen, und ein Rückgängig nimmt alles zurück.

## In anderen Programmen

Jede Wand wird als gewöhnlicher Block gespeichert, sodass andere CAD-Programme sie richtig anzeigen und verschieben können, aber nicht als Wand bearbeiten. Die gestrichelten Teile (Tasche, Oberlicht, gestrichelter Schwenk) werden mit dem Standard-Linientyp für gestrichelt gezeichnet. Die Einstellungen für Rahmen, Flügel, Pfosten und Brüstung werden mit der Wand für CadCraft gespeichert. `EXPLODE` macht aus einer Wand einfache Linien und Bögen, und sie ist keine Wand mehr.
