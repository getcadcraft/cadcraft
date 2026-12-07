---
title: Bilder in einer Zeichnung
summary: Ein Bild als PNG, JPEG, BMP, GIF oder TIFF platzieren, auf ein Rechteck oder Polygon beschneiden, die Bilder zeigen, die eine DWG verwendet, und sie scharf plotten.
keywords: pastearea, parea, Bereich kopieren, kopierter Bereich, markupcraft, wirkliche Größe, Überlagerung, ole, ole2frame, eingebettetes Objekt, Bild einfügen, Screenshot einfügen, ctrl+v, Bild aus Zwischenablage, Screenshot, Bild, imageattach, iat, image, imageclip, beschneiden, png, jpeg, jpg, Logo, Foto, Pixel, imagedef, xref, plotten, pdf, Auflösung
from: d45e4b02
---

## Was Sie erstellen

Ein Firmenlogo, in ein Schriftfeld gesetzt, auf den gewünschten Teil beschnitten, und eine PDF, in der es mit seiner eigenen Auflösung gedruckt wird.

## Ein Bild platzieren

1. Geben Sie {{cmd:IMAGEATTACH}} (oder `IAT`) ein und drücken Sie {{key:Enter}}. Wählen Sie eine PNG- oder JPEG-Datei.
2. `Untere linke Ecke angeben`: klicken oder einen Punkt eingeben.
3. `Breite angeben`: die Breite in Zeicheneinheiten. {{key:Enter}} behält die angebotene Breite: eine Einheit je Pixel oder die Breite, die Sie diesem Bild beim letzten Mal gegeben haben (die Eingabeaufforderung sagt, welche).
4. `Drehwinkel angeben`: {{key:Enter}} für keinen.

Das Bild ist ein Objekt: Wählen Sie es über seinen Rahmen und verschieben, kopieren, drehen, skalieren oder löschen Sie es wie einen Block.

:::note
Die Bilddatei bleibt bei der Zeichnung, solange sie offen ist. Eine gespeicherte DWG nennt die Datei, wie andere Programme es tun; sie enthält die Pixel nicht. Bewahren Sie das Bild neben der Zeichnung auf.
:::

## Einen Screenshot oder ein kopiertes Bild einfügen

1. Kopieren Sie das Bild (einen Screenshot mit {{pick:windows=Windows-Taste+Umschalt+S|mac=Cmd+Ctrl+Shift+4|linux=Ihr Screenshot-Werkzeug}}
   oder Kopieren eines Bildes in einem anderen Programm oder einem Browser).
2. Zeigen Sie auf die Stelle der Zeichnung, wo es hinsoll, und drücken Sie {{key:Mod+V}}.

Die untere linke Ecke des Bildes landet am Zeiger (oder in der Mitte der Ansicht), 40 % so breit wie das, was Sie sehen; verschieben, skalieren und beschneiden Sie es wie jedes Bild. Sein Name ist der der Zeichnung mit `-picture-1.png` (dann `-2`, …), und der Verlauf sagt es. {{ui:Bearbeiten}} › {{ui:Mehr}} › {{ui:Bild einfügen}} tut dasselbe über das Menü (der Browser fragt vielleicht zuerst).

Eine DWG behält nur den Namen der Bilddatei; daher speichert das Speichern der Zeichnung das Bild außerdem als eigene Datei. Bewahren Sie beide im selben Ordner auf: Die Zeichnung zeigt das Bild von dort. Im Browser ist das ein zweiter Download, und der Verlauf sagt es. Liegen nur CadCraft-Objekte in der Zwischenablage, fügt {{key:Mod+V}} diese wie bisher ein.

## Einen in MarkupCraft kopierten Bereich einfügen

{{ui:Bereich kopieren}} in MarkupCraft kopiert einen Teil eines Blatts als Bild, das weiß, wie groß es ist. CadCraft fügt es in dieser Größe ein.

1. Kopieren Sie in MarkupCraft den Bereich (ein Rechteck, einen Kreis oder eine Freiform; {{ui:Als Überlagerung kopieren}}, wenn Sie Ihre Zeichnung durch ihn sehen wollen).
2. Drücken Sie in CadCraft {{key:Mod+V}}, oder geben Sie {{cmd:PASTEAREA}} (oder `PAREA`) ein, oder wählen Sie {{ui:Bearbeiten}} › {{ui:Mehr}} › {{ui:Kopierten Bereich einfügen}}.
3. `Untere linke Ecke des kopierten Bereichs angeben`: klicken oder einen Punkt eingeben. Ein Rahmen in der Größe des Bereichs folgt dem Zeiger.

So groß wird es:

- **Das Blatt hatte einen Zeichnungsmaßstab:** in seiner wirklichen Größe, in den Einheiten der Zeichnung (ein Detail 1:50 einer 2 m langen Treppe ist 2 m lang in einer Zeichnung in Metern, 78,74 in einer Zeichnung in Zoll). Es wird nichts weiter gefragt.
- **Das Blatt hatte keinen Maßstab:** CadCraft nennt seine Größe auf dem Papier und fragt nach einem Maßstab: Tippen Sie `100` für ein Blatt 1:100, drücken Sie {{key:Enter}} für die Papiergröße oder tippen Sie `P`, klicken Sie zwei Punkte auf dem eingefügten Bild an und tippen Sie, wie weit sie wirklich auseinanderliegen (wie es {{cmd:SCANSCALE}} tut). Die untere linke Ecke bleibt dort, wo Sie sie hingesetzt haben.

Eine Zeichnung ohne Einheiten nimmt Millimeter, wie eine PDF-Unterlage. Eine Überlagerung behält ihr Papier durchsichtig und beginnt so verblasst, wie sie kopiert wurde; außerhalb eines Kreises oder einer Freiform ist sie ebenfalls durchsichtig. Der eingefügte Bereich ist ein Bild wie jedes andere: verschieben, drehen, skalieren, beschneiden oder löschen Sie ihn, und das ganze Einfügen ist ein Rückgängig-Schritt. Als DWG gespeichert ist er ein IMAGE mit seinem Verblassen und seiner Transparenz.

{{key:Mod+V}} fügt den Bereich ein, wenn das Bild in der Zwischenablage das des Bereichs ist, oder wenn der Bereich nach allem kopiert wurde, was Sie in CadCraft kopiert haben (und in den letzten 6 Stunden). Andernfalls fügt es wie bisher ein. {{cmd:PASTEAREA}} fügt den zuletzt kopierten Bereich jederzeit ein.

## Die Bilder zeigen, die eine DWG verwendet

Eine DWG speichert nur, wo ihre Bilder auf dem Computer lagen, der sie gemacht hat; daher zeigt CadCraft jedes als Rahmen mit seinem Dateinamen, bis es die Datei hat.

Wenn Sie so eine Zeichnung öffnen, listet CadCraft die fehlenden Bilddateien mit Namen und fragt danach: {{ui:Dateien wählen}} (mehrere auf einmal) oder {{ui:Ordner wählen}}, der sie enthält (CadCraft sucht nach dem Dateinamen, auch in den Ordnern darin). {{ui:Nicht jetzt}} lässt die Rahmen; Sie können jederzeit erneut fragen:

1. Geben Sie {{cmd:IMAGE}} (oder `IM`) ein. Die Befehlszeile listet jede Bilddatei und ob sie angezeigt wird.
2. Wählen Sie `Dateien` oder `Ordner` und wählen Sie sie dann aus. Eine Datei, deren Name den von der Zeichnung genannten enthält, zählt ebenfalls, weil Exporte oft ein Projektpräfix hinzufügen.

Ein Bild im Format JPEG 2000, PCX, TGA, MrSID oder einem anderen Format, das CadCraft nicht liest, bleibt ein Rahmen, und die Liste sagt es: Speichern Sie es unter demselben Namen als PNG oder JPEG und geben Sie CadCraft diese Datei. In Studio wird eine Bilddatei neben der Zeichnung in einem Ordner, den Sie Studio bereits gegeben haben, von selbst gefunden.

In einer PDF, SVG oder PNG werden die Bilder an der Stelle gedruckt, an der sie auf dem Bildschirm liegen. Kann eine Bilddatei nicht als Bild gelesen werden, sagt die PDF es, nachdem sie erstellt wurde.

## Ein Bild beschneiden

1. Geben Sie {{cmd:IMAGECLIP}} (oder `ICL`) ein und wählen Sie das Bild.
2. Wählen Sie `R` und klicken Sie zwei Ecken, oder `P` und klicken Sie die Punkte eines Polygons, dann {{key:Enter}}. `D` entfernt den Beschnitt.

## Ein Bild anpassen

Wählen Sie ein oder mehrere Bilder und geben Sie {{cmd:IMAGEADJUST}} (oder `IAD`) ein. Wählen Sie **Helligkeit**, **Kontrast**, **Verblassen**, **Sättigung** oder **Farbton**, tippen Sie einen Wert und drücken Sie Enter; drücken Sie Enter auf einer leeren Zeile, um abzuschließen.

| Einstellung | Bereich | Unverändert |
|---|---|---|
| Helligkeit | 0 bis 100 | 50 |
| Kontrast | 0 bis 100 | 50 |
| Verblassen | 0 bis 100 | 0 |
| Sättigung | 0 bis 200 % | 100 |
| Farbton | -180 bis 180 Grad | 0 |

Ein Wert außerhalb seines Bereichs wird mit einer Zeile abgelehnt, die den Bereich nennt; nichts ändert sich. **Zurücksetzen** setzt eine Einstellung oder **Alle** das Bild auf den Zustand zurück, in dem es kam. Mehrere Bilder werden gemeinsam eingestellt. Jede Änderung ist ein Rückgängig-Schritt.

Helligkeit und Kontrast folgen der eigenen Kurve von CadCraft: Ein anderes Programm zeigt dieselben Zahlen vielleicht etwas heller oder dunkler. Eine DWG behält Helligkeit, Kontrast und Verblassen in den eigenen Feldern des Bildes; Sättigung und Farbton werden als eigene Daten von CadCraft gehalten, die andere Programme ignorieren. Eine Zeichnung ohne Anpassungen wird wie bisher gespeichert.

Sind ein oder mehrere Bilder gewählt, hat das Panel {{ui:Eigenschaften}} einen Teil **Bild anpassen**: fünf Zeilen, jede mit einem Schieberegler, einem eingetippten Wert und einem eigenen **Zurücksetzen**, und **Alle zurücksetzen**. Das Bild folgt dem Schieberegler, während Sie ziehen, und das ganze Ziehen ist ein Rückgängig-Schritt. Haben Bilder unterschiedliche Werte, zeigt die Zeile **Gemischt**, bis Sie sie setzen.

Ein Bild mit einer Anpassung wird in eine PDF so geplottet, wie Sie es auf dem Bildschirm sehen (es wird mit den geänderten Farben neu gespeichert); ein Bild ohne Anpassung wird genau wie bisher geplottet. Ein Bild mit einer Anpassung behält sie beim Beschneiden, Durchsichtigmachen oder Einfügen.

Nicht in DXF gespeichert: Eine DXF speichert ein Bild nur als seinen Rahmen, mit oder ohne Anpassungen. Nicht umgesetzt: das Anpassen dessen, was ein Blattansichtsfenster zeigt, Kurven und Tonwerte, Schärfen. PDF-Unterlagen behalten ihr eigenes Verblassen und ihren Kontrast.

## Bilder plotten

Bilder gehen als Bilder in die PDF, mit ihrer eigenen Auflösung und unter den Linien. Im Dialog {{ui:Plotten}} können {{ui:Bilder}} auf 600, 300 oder 150 dpi begrenzt werden, damit die Datei kleiner wird. Ein JPEG wird unverändert übernommen.

## Was wo gespeichert wird

| Format | Bilder |
|---|---|
| DWG (jede Version) | Als Bilder (IMAGE) mit ihrem Beschnitt |
| DXF | Als ihre Rahmen mit dem Dateinamen; das Speichern sagt es |

## Objekte aus anderen Programmen (OLE)

Eine Zeichnung kann Objekte enthalten, die ein anderes Programm erstellt hat, etwa ein Bild aus einem Malprogramm oder einen Tabellenbereich (OLE-Objekte). CadCraft führt sie nicht aus und bearbeitet sie nicht und kann keine neuen einfügen. Was es tut:

- **Auf dem Bildschirm und in der PDF** öffnet sich ein OLE-Objekt als Rahmen an der Stelle, die seine Daten angeben, in einer DXF und in einer DWG (auch innerhalb eines Blocks; auch Dateien von AutoCAD 2018). Hat das Objekt ein Bild von sich selbst gespeichert, wird dieses Bild im Rahmen gezeichnet. Ist das Bild eine Windows-Metadatei, die zeichnet (was Word-, Excel- und Visio-Objekte üblicherweise speichern), zeichnet CadCraft sie selbst: Linien, Formen, Füllungen, Text und die Bitmaps darin, auf dem Bildschirm, in der PDF und im SVG. Was es nicht zeichnen kann (Beschnitt, Farbverläufe, gemusterte Pinsel), wird weggelassen, und der Verlauf sagt, wie viele. Ein Objekt ohne Bild zeigt eine Beschriftung mit seiner Art, etwa „Microsoft Excel-Arbeitsblatt (OLE)“. Sie können den Rahmen wie einen Block verschieben, kopieren und löschen.
- **Speichern** mit {{cmd:SAVEAS}} als DWG oder DXF 2000 schreibt jedes Objekt als OLE-Objekt mit unveränderten Daten zurück (die neue Stelle des Rahmens wird darin geschrieben). Ein Objekt, dessen Daten nicht sagen, wo es sitzt, wird unverändert behalten und nicht gezeigt. Geben Sie {{cmd:OLELIST}} ein, um zu sehen, was die Objekte sind (Art, Größe, ob jedes ein Bild gespeichert hat), und um eine Kopie eines Bildes dorthin zu setzen, wo Sie wollen: **Platzieren** fragt nach der Nummer, der unteren linken Ecke und der Breite und zeichnet einen Rahmen mit dem Bild darin. Diese Kopie ist ein Rahmen, den Sie verschieben oder löschen können; das Objekt selbst bleibt in der Zeichnung und wird beim Speichern weiterhin zurückgeschrieben.
- Ein Objekt, das aus einer DXF kam, wird in einer DWG nur als Rahmen und Beschriftung gespeichert; der Verlauf sagt es. Speichern Sie als DXF 2000, um das Objekt selbst zu behalten.
- Eine Metadatei, die nur eine Bitmap enthält, zeigt diese Bitmap. Eine Metadatei, die gar nicht gelesen werden kann oder nichts zeichnet, das CadCraft zeigen kann, lässt den Rahmen und die Beschriftung.

## Häufige Fehler

| Sie sehen | Warum | Abhilfe |
|---|---|---|
| Ein Rahmen mit einem Dateinamen | CadCraft hat die Datei nicht | {{cmd:IMAGE}}, dann die Datei wählen |
| „Das ist kein Bild“ | Das gewählte Objekt ist kein Bild | Wählen Sie den Rahmen des Bildes |
