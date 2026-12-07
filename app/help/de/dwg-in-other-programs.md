---
title: CadCraft-DWG in anderen Programmen öffnen
summary: In welchen Programmen eine von CadCraft gespeicherte DWG bereits geöffnet wurde, was geprüft wird und was zu tun ist, wenn ein Programm sich beschwert.
keywords: dwg, in anderen Programmen öffnen, Kompatibilität, lässt sich öffnen, Audit, TrueView, andere CAD-Programme, dxf, prüfen, als DWG speichern
from: 52387fef
---

## Was CadCraft schreibt

{{ui:Speichern}} schreibt eine echte DWG in der Version, in der die Zeichnung kam, oder in der, die Sie unter {{ui:Speichern unter}} wählen: AutoCAD 2000, 2004, 2007, 2010, 2013 oder 2018. Nichts wird hinter Ihrem Rücken umgewandelt: Der Verlauf nennt alles, was auf dem Weg geändert wurde (zum Beispiel eine Echtfarbe, die in einer DWG 2000 als nächstliegende Standardfarbe geschrieben wird).

## Wo sie geöffnet wurde

Jede DWG, die CadCraft schreibt, wird in jeder Version von Programmen geöffnet, die nicht CadCraft sind, darunter der ODA File Converter (der die Datei prüft und nichts darin repariert). Deren Lesung wird mit der von CadCraft verglichen: Objekte, Layer, Blöcke und Attribute, Bemaßungen, Schraffuren, Blätter und ihre Ansichtsfenster. Jede DWG und DXF 2000 wird außerdem gegen die Regeln geprüft, denen die eigenen Dateien von AutoCAD folgen: die Nummern, die AutoCAD jeder Objektart gibt, die Tabellen und Wörterbücher, die es erwartet, sowie jedes Handle und jeder Besitzer.

Eine Person hat uns berichtet, dass AutoCAD 2024 eine hier erstellte DWG oder DXF nicht öffnen würde („Zeichnungsdatei ist nicht gültig“, „Ungültige oder unvollständige DXF“). Dieser Build ändert, was diese Dateien hatten, das AutoCAD-eigene Dateien nicht haben: die Bemaßungsstiltabelle der DXF 2000 und ihre Einträge für Plotstile sowie, in einer DWG ab 2004, die Nummerierung der Layouts und ihrer Platzhalter. Diese Dateien wurden bisher nicht in AutoCAD selbst geöffnet, daher können wir nicht zusagen, dass sie dort öffnen; wenn Sie AutoCAD haben, sagen Sie uns, was es meldet.

Das Öffnen der DWG-Dateien von CadCraft in AutoCAD und im kostenlosen DWG TrueView wird unter Windows geprüft, Objektart für Objektart (AUDIT, Layer, Blätter, Bemaßungen, Schraffuren, Attribute, dynamische Blöcke, beschnittene Referenzen, Bilder). Die Ergebnisse werden hier aufgeführt, sobald sie vorliegen.

## Wenn ein anderes Programm sich beschwert

1. Speichern Sie erneut als DXF ({{ui:Speichern unter}} › {{ui:DXF 2000}}) und öffnen Sie diese Datei: Die meisten Programme lesen DXF.
2. Speichern Sie die DWG in einer älteren Version (2013 oder 2010).
3. Teilen Sie es uns auf Discord mit, welches Programm und welche Version und was es gemeldet hat; die Datei hilft am meisten.
