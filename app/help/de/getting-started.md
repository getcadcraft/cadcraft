---
title: Einstieg in CadCraft
summary: Was die Zeichen-App CadCraft tut, wo sie läuft und Ihre erste Zeichnung von einem leeren Bildschirm bis zu einer gespeicherten Datei.
keywords: Start, erste Zeichnung, neu, öffnen, speichern, speichern unter, beginnen, Anleitung, Einführung, Schnellstart
from: 2736cdc4
---

CadCraft ist eine 2D-Zeichen-App. Sie zeichnen und bearbeiten Linien, Bögen, Polylinien, Text, Bemaßungen und Blöcke, richten Blätter mit Schriftfeldern und Ansichtsfenstern ein und plotten sie als PDF. Es öffnet DWG- und DXF-Zeichnungen und speichert sie als DWG oder DXF.

Es läuft in Ihrem Webbrowser. Sie müssen nichts installieren: Die Seite gibt Ihnen die Adresse, und die ganze App lädt in die Seite. Ihre Zeichnungen werden von Ihrem eigenen Computer geöffnet und dorthin zurückgespeichert. **Nichts wird hochgeladen.**

Wenn Sie schon einmal gezeichnet haben, lesen Sie nach dieser Seite [Umstieg von anderer Zeichensoftware](topic:coming-from). Die meisten Gewohnheiten bleiben gleich, und die wenigen, die sich ändern, sind dort aufgeführt.

## Lieber geführt werden?

Geben Sie `TOUR` ein (oder klicken Sie auf der Startkarte auf {{ui:Rundgang starten}} oder auf {{ui:Einstellungen}} › {{ui:CadCraft}} › {{ui:Rundgang erneut starten}}). Sechs kurze Schritte in einem Kasten über der Zeichnung: eine Linie und einen Kreis zeichnen, verschieben, stutzen, etwas löschen und bemaßen. Jeder Schritt ist abgeschlossen, sobald Sie ihn ausführen, und Sie können einen Schritt oder den ganzen Rundgang überspringen. Er startet nur beim allerersten Mal von selbst. Der [Spickzettel](topic:cheat-sheet) enthält die 40 Befehle, die Sie am häufigsten brauchen, und die [Befehlskarte](topic:command-map) jeden Befehl, den es gibt.

## Was Sie brauchen

- Einen aktuellen Chrome, Edge, Firefox oder Safari auf einem Mac, Windows- oder Linux-Computer. Siehe [Browser und Plattformen](common:browsers).
- Eine Maus mit Rad ist am bequemsten. Ein Trackpad funktioniert; siehe [Maus, Trackpad und Touch](topic:mouse-trackpad-touch).
- Eine Tastatur. CadCraft wird über eingetippte Befehle gesteuert, wie die meisten Zeichenprogramme.

## Die Idee in einem Absatz

Sie geben einen Befehl ein (oder klicken seine Schaltfläche an), und die Befehlszeile unten stellt Ihnen nacheinander Fragen: „Ersten Punkt angeben“, „Nächsten Punkt angeben“. Sie beantworten jede Frage, indem Sie in die Zeichnung klicken oder einen Wert eingeben, und dann {{key:Enter}} drücken. {{key:Esc}} bricht ab. Das ist das ganze Bedienungsmodell; alles andere sind Einzelheiten.

## Ihre erste Zeichnung

Sie zeichnen ein Rechteck von 4000 mal 3000 aus Linien, setzen einen Kreis in die Mitte und speichern die Datei.

1. Öffnen Sie CadCraft. Die Befehlszeile unten zeigt `Befehl:`, und der Zeichenbereich zeigt eine kurze Karte „Zeichnen beginnen“.
2. Geben Sie `L` ein und drücken Sie {{key:Enter}}. Sie müssen nicht zuerst in die Befehlszeile klicken: Was Sie irgendwo tippen, landet dort.
3. Die Eingabeaufforderung ändert sich zu `Ersten Punkt angeben:`. Geben Sie `0,0` ein und drücken Sie {{key:Enter}}.
4. Geben Sie `@4000,0` ein und drücken Sie {{key:Enter}}. Eine Linie erscheint, nach rechts laufend. Das `@` bedeutet „vom letzten Punkt aus“.
5. Geben Sie `@0,3000` ein und drücken Sie {{key:Enter}}.
6. Geben Sie `@-4000,0` ein und drücken Sie {{key:Enter}}.
7. Geben Sie `C` ein und drücken Sie {{key:Enter}}. `C` ist die Option Schließen: Die letzte Linie geht zurück zum ersten Punkt, und der Befehl endet.
8. Klicken Sie in der Gruppe Ansicht der Symbolleiste auf {{ui:Alles}}. Das Rechteck füllt den Bildschirm.

Sie sollten jetzt vier Linien sehen, die ein Rechteck bilden, und der Verlauf über der Befehlszeile listet auf, was Sie eingegeben haben.

9. Geben Sie `C` ein und drücken Sie {{key:Enter}}, um den Kreisbefehl zu starten.
10. Geben Sie `2000,1500` ein und drücken Sie {{key:Enter}} für den Mittelpunkt.
11. Geben Sie `500` ein und drücken Sie {{key:Enter}} für den Radius.

Ein Kreis erscheint in der Mitte des Rechtecks.

12. Drücken Sie {{key:Mod+S}} oder klicken Sie in der Gruppe Datei auf {{ui:Speichern}}.

Der Browser lädt `Drawing1.dwg` in Ihren üblichen Downloads-Ordner herunter, und der Verlauf sagt, dass er eine Kopie als DWG gespeichert hat. Diese Datei öffnet sich wieder in CadCraft und in den meisten anderen CAD-Programmen. (Wenn Sie vorher in diesem Browser unter {{ui:Speichern unter}} DXF gewählt haben, speichert eine neue Zeichnung stattdessen als `Drawing1.dxf`.)

:::tip
Drücken Sie {{key:Enter}} auf einer leeren Befehlszeile, um den letzten Befehl zu wiederholen. Wenn Sie lieber {{key:Space}} statt {{key:Enter}} verwenden: Außerhalb von Text tut es dasselbe.
:::

## Eine vorhandene Zeichnung öffnen

1. Drücken Sie {{key:Mod+O}} oder klicken Sie auf {{ui:Öffnen}}.
2. Wählen Sie im Dateiauswahldialog eine Datei `.dwg` oder `.dxf`.

Sie können eine DWG- oder DXF-Datei auch aus {{pick:mac=Finder|windows=Explorer|linux=Ihrem Dateimanager}} ziehen und auf den Zeichenbereich ablegen. Die Datei wird in der Seite gelesen; sie verlässt nie Ihren Computer.

Siehe [Dateien: was sich öffnet, was sich speichert](topic:files) dafür, was erhalten bleibt und was umgewandelt wird.

## Speichern: was Sie erwarten können

Speichern im Browser funktioniert anders als in einem Desktop-Programm:

- {{ui:Speichern}} lädt **immer eine neue Kopie** herunter. Es überschreibt nicht die Datei, die Sie geöffnet haben. Liegt schon eine Datei mit demselben Namen im Downloads-Ordner, hängt der Browser meist eine Zahl an, etwa `Drawing1 (1).dwg`.
- {{ui:Speichern}} verwendet das Format der Zeichnung: DWG, wenn Sie eine DWG geöffnet haben, DXF, wenn Sie eine DXF geöffnet haben. Zum Wählen drücken Sie {{key:Mod+Shift+S}} oder klicken auf {{ui:Speichern unter}}, und wählen Sie dann {{ui:DWG}} (und ihre Version), {{ui:DXF R12}} oder {{ui:DXF 2000}} bis {{ui:DXF 2018}}. Siehe [Speichern](topic:files#saving).
- Die Datei, die Sie geöffnet haben, wird nie verändert.
- Das Öffnen einer anderen Datei oder {{ui:Neu}} stellt sie in einen eigenen Tab über der Zeichnung, sodass nichts, was offen ist, geschlossen wird. Wenn Sie den Tab einer Zeichnung schließen oder die Seite mit nicht gespeicherten Änderungen verlassen, fragt CadCraft zuerst: {{ui:Zuerst eine Kopie speichern}}, Verwerfen oder {{ui:Abbrechen}}. Das Schließen des Browser-Tabs zeigt dagegen die eigene Frage des Browsers „Seite verlassen?“.

Speichern in der Cloud ist noch nicht verfügbar. Wohin Ihre Dateien gehen und warum sie privat bleiben, wird unter [Ihre Dateien und Datenschutz](common:your-files) erklärt.

## Wohin als Nächstes

Drücken Sie {{key:F1}} oder klicken Sie in der Leiste oben auf {{ui:Hilfe}}, um diese Hilfe jederzeit neben der Zeichnung zu öffnen. Sie funktioniert ohne Verbindung.

- [Der CadCraft-Bildschirm](topic:workspace) benennt jede Leiste und jedes Panel.
- [Mit Koordinaten zeichnen](topic:draw-with-coordinates) ist die beste erste Anleitung.
- [Tastatur und Maus](topic:keyboard) listet jede Taste auf.
- Geben Sie `HELP` in der Befehlszeile ein für eine Liste jedes Befehls, oder lesen Sie die [Befehlsreferenz](topic:commands).
