---
title: Kopieren, Einfügen und Duplizieren
summary: Objekte in die Zwischenablage von CadCraft kopieren (und als Bild für andere Programme), dort einfügen, wo Sie klicken, oder an Ort und Stelle; mit dem Zeiger duplizieren und Arbeit aus einer anderen Zeichnung oder einem anderen Tab übernehmen.
keywords: kopieren, ausschneiden, einfügen, an gleicher Position einfügen, duplizieren, Zwischenablage, copyclip, cutclip, pasteclip, pasteorig, copybase, Ctrl C, Ctrl V, Ctrl X, Ctrl D, zwischen Zeichnungen, anderer Tab, Basispunkt
from: f648df5f
---

## Was Sie lernen

Wie Sie Objekte in die Zwischenablage kopieren, dort einfügen, wo Sie klicken, an ihren eigenen Koordinaten einfügen, mit dem Zeiger duplizieren, ausschneiden und in eine andere Zeichnung übernehmen. Alles hier steht auch in der Symbolleiste in der Gruppe {{ui:Bearbeiten}}: {{ui:Kopieren}}, {{ui:Einfügen}} und das Menü {{ui:Mehr}}.

## Kopieren und dort einfügen, wo Sie klicken

1. Wählen Sie die Objekte: Klicken Sie sie an oder ziehen Sie ein Fenster.
2. Drücken Sie {{key:Mod+C}} oder klicken Sie auf {{ui:Kopieren}} in der Gruppe {{ui:Bearbeiten}}. Die Befehlszeile sagt, wie viele Objekte kopiert wurden. Sie bleiben gewählt.
3. Drücken Sie {{key:Mod+V}} oder klicken Sie auf {{ui:Einfügen}}. Die Kopie erscheint am Cursor und hängt an der unteren linken Ecke der kopierten Objekte.
4. Klicken Sie, wo diese Ecke hin soll, oder geben Sie einen Punkt wie `2000,500` ein und drücken Sie {{key:Enter}}. Objektfang und Ortho funktionieren wie gewohnt.

Die eingefügten Objekte sind gewählt, damit Sie sie sofort verschieben oder ändern können. Ein {{key:Mod+Z}} nimmt das ganze Einfügen zurück.

:::tip
Soll die Kopie an einem Punkt hängen, den Sie wählen, etwa der Ecke einer Wand? Geben Sie `COPYBASE` ein, klicken Sie den Basispunkt, wählen Sie die Objekte und drücken Sie {{key:Enter}}. Einfügen setzt diesen Punkt dann dorthin, wo Sie klicken. Damit jede Kopie an ihrer Mitte statt an der unteren linken Ecke hängt, ändern Sie {{ui:Einfügepunkt}} in [CadCraft-Einstellungen](topic:settings).
:::

## An gleicher Position einfügen

Drücken Sie {{key:Mod+Shift+V}} oder wählen Sie {{ui:An gleicher Position einfügen}} im Menü {{ui:Mehr}}. Die Kopie wird genau an den Koordinaten eingefügt, von denen sie kopiert wurde, ohne Klick. Verwenden Sie das, um Objekte an dieselbe Stelle in eine andere Zeichnung zu übernehmen oder von einem Blatt in ein anderes Blatt.

## Duplizieren und verschieben

1. Wählen Sie die Objekte.
2. Drücken Sie {{key:Mod+D}} oder wählen Sie {{ui:Duplizieren und verschieben}} im Menü {{ui:Mehr}}.
3. Eine Kopie liegt auf dem Original und wandert mit dem Zeiger. Klicken Sie, wohin sie soll. Sie können auch eine Verschiebung eingeben, etwa `@0,-600`, oder eine Entfernung zum Cursor hin.

{{key:Esc}} vor dem Klick lässt nichts zurück. Das Duplikat ist ein Rückgängig-Schritt und berührt die Zwischenablage nicht.

## Ausschneiden

Drücken Sie {{key:Mod+X}} oder wählen Sie {{ui:Ausschneiden}} im Menü {{ui:Mehr}}. Die Objekte gehen in die Zwischenablage und werden aus der Zeichnung gelöscht, in einem Rückgängig-Schritt. Fügen Sie sie mit {{key:Mod+V}} oder {{key:Mod+Shift+V}} wieder ein.

## Zwischen Zeichnungen und Tabs

Die Zwischenablage behält ihre Kopie, wenn Sie eine andere Zeichnung öffnen, und sie wird von allen CadCraft-Tabs in diesem Browser geteilt. Kopieren Sie in einem Tab und drücken Sie dann {{key:Mod+V}} in einem anderen.

- Blöcke, die die Objekte verwenden, kommen mit. Hat die Zeichnung, in die Sie einfügen, schon einen Block gleichen Namens, wird ihre eigene Definition verwendet, wie bei AutoCAD.
- Layer, die die Objekte verwenden, werden mit Farbe und Einstellungen hinzugefügt, die sie hatten.
- Die Kopie wird nicht neu skaliert, wenn die beiden Zeichnungen unterschiedliche Einheiten haben: CadCraft sagt das, und Sie können danach {{cmd:SCALE}} verwenden.
- Ansichtsfenster bleiben auf ihrem Blatt; sie werden aus einer Kopie ausgelassen.

## In andere Programme

Jede Kopie und jedes Ausschneiden legt außerdem ein Vektorbild (SVG) und ein Bild (PNG) der Objekte in die Systemzwischenablage, neben die eigenen Daten von CadCraft. Fügen Sie in einem Büro-, Zeichen- oder Illustrationsprogramm ein, und Sie erhalten die Zeichnung so, wie sie aussieht: Linien in ihren Farben und Breiten, Strichelungen, Schraffurlinien, Vollflächen und Text, mit der Zeichnungsreihenfolge. Das Bild wird wie ein Plot erzeugt, daher werden Layer, die aus sind oder nicht gezeigt werden sollen, ausgelassen, und mit ausgeschaltetem {{cmd:FILL}} sind Füllungen Umrisse. Es nimmt höchstens 20,000 Objekte (die Befehlszeile sagt, wie viele es ausgelassen hat); Bilder und PDF-Seiten in der Kopie sind nicht enthalten. Das Einfügen zurück in CadCraft liefert weiterhin die Objekte, nicht das Bild.

:::note
Was die Systemzwischenablage aufnimmt, hängt vom Browser ab. CadCraft fragt sie, welche von PNG, SVG und Text sie annimmt, und schreibt diese; lehnt sie das Bild ab, sagt die Befehlszeile es, und die eigene Kopie von CadCraft funktioniert wie bisher. Der Browser fragt Sie beim ersten Mal womöglich um Erlaubnis. In CadCraft Studio geht derselbe Aufruf an die eigene Webansicht von Studio, die weniger Typen annehmen kann als ein Browser (PNG wird am häufigsten angenommen); auf jedem System wurde es nicht geprüft. Um aus einem anderen Programm in CadCraft einzufügen, kopieren Sie ein Bild und verwenden {{ui:Ein Bild einfügen}}; Objekte aus einem anderen Programm kommen durch Speichern als DWG oder DXF herein. Eine sehr große Kopie passt womöglich nicht zum Teilen zwischen Tabs; die Befehlszeile sagt dann, dass nur dieser Tab sie einfügen kann.
:::

## Häufige Fehler

- **{{key:Mod+V}} hat Text in die Befehlszeile eingefügt.** Sie hatten dort schon etwas getippt, daher wirkten die Tasten auf den Text. Drücken Sie {{key:Esc}}, um ihn zu leeren, und dann {{key:Mod+V}} erneut.
- **Nichts passierte, und die Statusleiste sagt, den aktuellen Befehl abzuschließen.** Ein anderer Befehl läuft. Drücken Sie zuerst {{key:Esc}}.
- **Das Einfügen landete weit weg.** Es hängt an der unteren linken Ecke dessen, was Sie kopiert haben; das kann ein entferntes Objekt sein, das Sie versehentlich gewählt haben. Verwenden Sie {{ui:An gleicher Position einfügen}}, oder kopieren Sie mit `COPYBASE`.
- **„Nichts eingefügt“ mit einem Grund.** Was ein anderer Tab in der Zwischenablage hinterlassen hat, ließ sich nicht lesen (es war beschädigt oder von Hand geändert). Kopieren Sie die Objekte erneut.

Siehe die vollständige Liste der Tasten in [Tastatur und Maus](topic:keyboard) und jede Eingabeaufforderung in der [Befehlsreferenz](topic:commands#clipboard).
