---
title: Menüs, Tasten und Maus
summary: Einen Menüstil wählen, der zu Ihrer bisherigen Arbeitsweise passt, jedem Befehl eine eigene Taste oder eine Taste geben, die einen Befehl eingibt, Befehle zwischen Band-Tabs verschieben und festlegen, was das Rad und die Maustasten tun.
keywords: Menüstil, Menüs, Band, Symbolleiste, Befehlszeile, Tastenkürzel, Hotkeys, Tasten, anpassen, neu belegen, Kurzbefehle, Textkürzel, Maus, Rad, umkehren, Zoomrichtung, mittlere Taste, rechte Taste, Schwenken, exportieren, importieren, wechseln, vertraut, klassisch Zeichnen
from: c3b3c4e0
---

Die Befehle von CadCraft sind gleich, auf welchem Weg Sie sie erreichen, und die Befehlszeile ist immer da mit ihren Aliassen (`L`, `C`, `TR` …). Ein **Menüstil** entscheidet nur, wo die Schaltflächen auf dem Bildschirm sitzen, wie sie dort heißen und mit welchen Tasten sie laufen. Wählen Sie einen in {{ui:Einstellungen}} ({{key:Mod+,}}) › {{ui:CadCraft}} › {{ui:Menüs, Tasten und Maus}}; die Änderung wirkt sofort, und dieser Browser merkt sie sich.

## Die drei Stile

| Stil | Was Sie bekommen |
|---|---|
| {{ui:CadCraft}} | Die eigene Symbolleiste von CadCraft: Datei, Bearbeiten, Ansicht, Zeichnen, Ändern, Wände, Beschriften, Parametrisch, Blöcke und Blätter, jeweils mit einem Menü {{ui:Mehr}}. Der Start. |
| {{ui:Klassisch zeichnen}} | Ein Band, so angeordnet, wie klassische 2D-Zeichenprogramme ihres anordnen: ein Menü {{ui:Datei}} und Schnellschaltflächen, dann die Tabs {{ui:Start}} (Zeichnen, Ändern, Beschriftung, Layer, Block, Eigenschaften, Hilfsmittel, Zwischenablage), {{ui:Einfügen}}, {{ui:Beschriften}}, {{ui:Parametrisch}}, {{ui:Ansicht}}, {{ui:Verwalten}}, {{ui:Ausgabe}} und {{ui:3D}}. Befehle geben Sie wie immer ein. Die mittlere Taste schwenkt; ein Rechtsklick ist {{key:Enter}}, und Ziehen mit der rechten Taste tut nichts. |
| {{ui:Band}} | Ein Band mit schlichten Aufgaben-Tabs: {{ui:Zeichnen}}, {{ui:Ändern}}, {{ui:Beschriften}}, {{ui:Parametrisch}}, {{ui:Blöcke}}, {{ui:Blätter}}, {{ui:Ansicht}}, {{ui:3D}} und {{ui:Hilfsmittel}}, mit einem Menü {{ui:Datei}} und Schnellschaltflächen rechts. Die mittlere und die rechte Taste schwenken, wie im eigenen Stil von CadCraft. |

Jeder Stil behält die Tasten von CadCraft: {{key:Mod+Z}}, {{key:Mod+Y}}, {{key:Mod+S}}, {{key:Mod+Shift+S}}, {{key:Mod+O}}, {{key:Mod+P}}, {{key:Mod+C}}, {{key:Mod+X}}, {{key:Mod+V}}, {{key:Mod+D}}, {{key:Mod+A}} sowie {{key:F3}}, {{key:F7}}, {{key:F8}}, {{key:F10}}, {{key:F11}} und {{key:F12}} für die Zeichenhilfen. Buchstaben sind nie Tasten: CadCraft tippt sie in die Befehlszeile.

Die Bänder enthalten auch die Werkzeuge des Panels Layer und die Zeichenhilfen der Statusleiste. Der Tab {{ui:3D}} füllt sich, sobald der 3D-Tab unter der Zeichnung geöffnet wurde; wählen Sie auf dem Tab Modell ein 3D-Werkzeug, öffnet sich zuerst der 3D-Tab, und wählen Sie auf dem 3D-Tab ein 2D-Werkzeug, geht es zuerst zurück zum Tab Modell.

:::tip
Eine Taste, die zum eigenen Layout von CadCraft gehört, Ihr Stil aber einem anderen Befehl gegeben hat, tut nichts, und die Statusleiste sagt, wohin ihr Befehl gewandert ist („In Meine Tasten ist Ortho auf Strg+Alt+O“). {{key:Delete}}, {{key:Esc}}, {{key:Enter}}, {{key:Tab}}, {{key:Space}} und die Pfeile behalten immer ihre Bedeutung. Während ein Befehl läuft oder Buchstaben in der Befehlszeile getippt werden, gehören die Tasten der Befehlszeile.
:::

## Ihren eigenen Stil machen

1. Wählen Sie den Stil, der Ihrem Wunsch am nächsten kommt, und klicken Sie dann auf {{ui:Anpassen…}}.
2. Suchen Sie unter {{ui:Tasten und Menüs}} einen Befehl (das Suchfeld hilft). {{ui:Taste hinzufügen}} und drücken Sie die Taste. Klicken Sie auf eine Taste, um sie zu entfernen.
3. Bei einem Band verschiebt {{ui:Wo er sitzt}} den Befehl auf einen anderen Tab und ein anderes Panel, in das Menü {{ui:Datei}} oder zu {{ui:Nur Tasten}}.
4. Unter {{ui:Maus}} legen Sie das Rad und die Tasten fest, die die Zeichnung schwenken.
5. Geben Sie ihm einen Namen und klicken Sie auf {{ui:Speichern}}.

Einen eingebauten Stil zu speichern macht Ihre eigene Kopie („Mein klassisch zeichnen“); der eingebaute ändert sich nie. Eine Taste, die zwei Befehlen gegeben wurde, wird rot angezeigt und muss behoben werden, bevor Sie speichern können.

## Tasten, die einen Befehl eingeben

{{cmd:SHORTCUTS}} (Ansicht › Mehr › {{ui:Tastenkürzel…}}) gibt einer Taste eine ganze Befehlszeile, etwa {{key:Ctrl+Alt+L}} für `LINE` oder {{key:F9}} für `ZOOM E`. Diese Tasten gehören zum verwendeten Stil: Beim ersten Öffnen dieser Version werden die Tasten, die Sie in einer älteren Version gemacht haben, einmalig in Ihren eigenen Stil „Meine CadCraft-Tasten“ übernommen und funktionieren wie bisher. Exportieren Sie den Stil, nehmen Sie sie mit.

## Maus

- **Mausrad**: {{ui:Nach oben scrollen zoomt hinein}} (der Start) oder {{ui:Nach oben scrollen zoomt heraus}}, und wie schnell. Ein Trackpad-Zusammenziehen zoomt immer in die Richtung, in die sich Ihre Finger bewegen.
- **Zeichnung schwenken mit**: der mittleren Taste, der rechten Taste oder beiden. Ein Rechtsklick ohne Ziehen ist immer {{key:Enter}}. Die linke Taste wählt und zeichnet in CadCraft immer, daher ändert das Ankreuzen dort nichts.
- **Ziehen in den 3D-Ansichten**: Der 3D-Tab behält in jedem Stil seine eigenen Schaltflächen (links kreist, mittlere und rechte schwenken).

## Mitnehmen

{{ui:Exportieren}} speichert den verwendeten Stil als kleine Datei `.ccinput.json`; {{ui:Importieren…}} fügt eine hinzu, von einem anderen Computer oder einem Kollegen. Eine importierte Datei kann nur auf die eigenen Befehle von CadCraft zeigen: Alles andere darin wird ausgelassen und in der Statusleiste gezählt. {{ui:Diesen Stil löschen}} entfernt einen Ihrer eigenen.

:::note
Diese Einstellungen bleiben in diesem Browser. {{ui:Diesen Stil in jeder App verwenden}} unter den Stilkarten lässt jede App in ihrem passenden Stil öffnen (ihre eigene Symbolleiste, ein Band oder Klassisch zeichnen), mit den Änderungen, die Sie in jeder App gemacht haben. CadCraft hat keinen Menüleisten-Stil: Wird für jede App die Menüleiste einer anderen App gewählt, behält CadCraft seine eigene Symbolleiste.
:::

Siehe auch: [Tastatur und Maus](topic:keyboard) · [Einstellungen von CadCraft](topic:settings) · [Umstieg von anderer Zeichensoftware](topic:coming-from) · [Befehlsaliasse](topic:command-aliases)
