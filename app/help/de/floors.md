---
title: Stockwerke in einer Zeichnung übereinander legen
summary: Zeichnen Sie das erste Obergeschoss über das Erdgeschoss mit denselben Koordinaten und schalten Sie jedes Stockwerk einzeln aus, ganz ohne Xrefs.
keywords: Stockwerk, Stockwerke, FLOORS, FLR, FLOOR, FLOORLAYERS, Geschoss, Ebene, stapeln, Entwurfslayer, Modellbereich, Unterlage, Xref
from: 0568acf9
---

Stockwerke erlauben es, Grundrisse im selben Modellbereich zu stapeln. Jedes Stockwerk hat seine eigenen Objekte, und die Layer funktionieren über alle hinweg weiter. Eine Wand auf `P-Wände` kann auf jedem Stockwerk liegen.

## Starten

Geben Sie `FLOORS` (`FLR`) ein oder wählen Sie {{ui:Stockwerke…}} im Menü {{ui:Mehr}} der Gruppe {{ui:Ansicht}} oder klicken Sie auf die Überschrift {{ui:Stockwerke}} im linken Panel und wählen Sie dann {{ui:Mit Stockwerken beginnen}}. Was Sie bisher gezeichnet haben, kommt ins Erdgeschoss.

## Auf einem Stockwerk zeichnen

Das Panel Stockwerke steht im linken Panel unter den Layern, und die Statusleiste nennt das Stockwerk, auf dem Sie zeichnen: Klicken Sie auf diesen Namen, um das Panel nach vorn zu holen. Jedes Stockwerk ist eine Zeile wie ein Layer, mit drei Zuständen:

- **Ein** ist das Stockwerk, auf dem Sie zeichnen. Neue Objekte landen darauf. Nur ein Stockwerk ist zur Zeit ein.
- **Durchsichtig** zeigt das Stockwerk darunter verblasst. Sie können daran einrasten, sodass das erste Stockwerk mit dem Erdgeschoss fluchtet, aber Sie können es nicht ändern, bis Sie es einschalten.
- **Aus** blendet das Stockwerk aus.

Klicken Sie auf eine Zustandsschaltfläche in einer Zeile, um sie zu setzen. Das Stockwerk, auf dem Sie zeichnen, kann nicht durchsichtig oder ausgeschaltet werden: Schalten Sie zuerst ein anderes Stockwerk ein. Ziehen Sie den Griff einer Zeile, um das Stockwerk an eine andere Stelle der Liste zu setzen (oder drücken Sie {{key:Alt}} mit {{key:Up}} oder {{key:Down}} auf dem Griff), und klicken Sie auf den Namen eines Stockwerks, um es umzubenennen. Wände verbinden sich nur mit Wänden auf ihrem eigenen Stockwerk.

Um ein Stockwerk aus dem darunter zu beginnen, wählen Sie, was Sie möchten, öffnen Sie im Panel {{ui:Höhe, Verschieben und Kopieren, Datei weitergeben}}, wählen Sie das Stockwerk und drücken Sie {{ui:Dort kopieren}}.

## Stockwerke auf Blättern

Wählen Sie auf einem Blatt ein Ansichtsfenster und wählen Sie unter {{ui:Angezeigtes Stockwerk}} in den Eigenschaften sein Stockwerk. Ein Ansichtsfenster ohne gewähltes Stockwerk zeigt alle eingeschalteten Stockwerke.

## Die Datei an andere senden

Andere CAD-Programme kennen keine Stockwerke, daher zeigen sie alle Stockwerke zusammen. Bevor Sie eine Datei senden, öffnen Sie im Panel {{ui:Höhe, Verschieben und Kopieren, Datei weitergeben}} und wählen Sie {{ui:Stockwerke in Layer umwandeln}}, oder geben Sie `FLOORLAYERS` ein. Jedes Objekt wandert auf einen Layer, der nach seinem Stockwerk benannt ist, etwa `Erdgeschoss-P-Wände`, sodass Sie jedes Stockwerk weiterhin ausschalten können. Rückgängig nimmt es zurück. CadCraft behält die Stockwerke in der DWG- oder DXF-Datei, die es speichert.
