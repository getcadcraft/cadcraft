---
title: Blockattribute
summary: Die Werte ansehen und ändern, die eine Blockreferenz trägt, etwa eine Positionsnummer oder einen Hersteller, und sie beim Speichern einer Kopie behalten.
keywords: eattedit, attedit, ddatte, battman, attsync, refedit, refclose, Schriftfeld, direkt bearbeiten, Attributeditor, attdef, Attribut definieren, bedit, Blockeditor, bclose, Attribut, Attribute, attdef, attrib, Kennung, Positionsnummer, Wert, unsichtbar, konstant, Block, Eigenschaften, Liste, Gerätekennung
from: dad6d2e0
---

## Was Attribute sind

Ein Attribut ist ein benannter Wert, der mit einer Blockreferenz mitreist: die Positionsnummer einer Gerätekennung, der Name eines Raumschilds, die Brandschutzklasse einer Tür. Die Definition des Blocks legt fest, welche Attribute er hat (jedes hat eine **Kennung**, eine **Aufforderung**, einen **Standard** sowie Platz, Größe und Winkel für seinen Text). Jede Referenz auf den Block trägt ihre eigenen Werte.

Manche Attribute sind **unsichtbar**: Sie halten Daten, etwa einen Hersteller oder eine Modellnummer, werden aber nie gezeichnet. Manche sind **konstant**: für jede Referenz gleich, vom Block festgelegt.

## Woher Attribute kommen

- Blöcke in DWG- und DXF-Dateien, die Sie öffnen, behalten ihre Attribute, mit den Werten jeder Referenz.
- Blöcke, die Sie mit {{cmd:INSERT}} und der Option {{ui:Datei}} einfügen, behalten ihre. Siehe [Aus einer Datei oder der Bibliothek einfügen](topic:insert-from-file-and-library).
- Bibliothekselemente kommen als Blöcke mit Attributen: eine sichtbare Positionsnummer und die Daten des Elements, unsichtbar.
- Blöcke, die Sie selbst erstellen: Definieren Sie Attribute zuerst mit {{cmd:ATTDEF}} (unten) und wählen Sie sie dann zusammen mit den anderen Objekten aus, wenn Sie den Block erstellen.

## Attribute für eigene Blöcke definieren

1. Zeichnen Sie die Linien des Blocks, zum Beispiel ein Raumschild.
2. Wählen Sie {{ui:Blöcke}} › {{ui:Mehr}} › {{ui:Attribut definieren}}, oder geben Sie `ATT` ein und drücken Sie {{key:Enter}}.
3. Der Verlauf zeigt die Modi (`Invisible=No Constant=No Preset=No`). Geben Sie `I`, `C` oder `P` ein, um einen umzuschalten, und drücken Sie {{key:Enter}}, wenn sie stimmen. Unsichtbare Werte bleiben erhalten, werden aber nicht gezeichnet; ein konstanter hat in jeder Referenz denselben Wert; ein voreingestellter wird beim Einfügen des Blocks nicht abgefragt.
4. Geben Sie die Kennung ein (zum Beispiel `ROOM_NO`: Großbuchstaben, keine Leerzeichen), die Aufforderung (`Raumnummer`) und einen Standardwert (`101`).
5. Klicken Sie, wohin der Wert kommt, und geben Sie Höhe und Drehung an. Die Kennung wird auf der Zeichnung angezeigt.
6. Erstellen Sie den Block mit {{cmd:BLOCK}}, indem Sie die Linien und die Attributdefinitionen gemeinsam auswählen. Die Referenz, die sie ersetzt, erhält die Standardwerte; jedes neue {{cmd:INSERT}} fragt nach ihnen.

Eine ausgewählte Attributdefinition zeigt {{ui:Kennung}}, {{ui:Aufforderung}}, {{ui:Standard}} und die Modi in {{ui:Eigenschaften}}.

## Einen Block ändern: der Blockeditor

{{ui:Blöcke}} › {{ui:Mehr}} › {{ui:Block bearbeiten}} ({{cmd:BEDIT}}, `BE`) öffnet einen Block für sich: Geben Sie seinen Namen ein (oder wählen Sie zuerst eine Referenz). Eine Leiste oben zeigt, welchen Block Sie bearbeiten. Zeichnen, löschen und ändern Sie seine Objekte mit den üblichen Befehlen und fügen Sie Attributdefinitionen hinzu oder ändern sie. Klicken Sie dann auf {{ui:Block speichern}} (oder geben Sie {{cmd:BCLOSE}} und `S` ein): Jede Referenz zeigt die Änderung, und ein {{key:Mod+Z}} macht alles rückgängig. {{ui:Änderungen verwerfen}} ({{cmd:BCLOSE}}, `D`) lässt den Block, wie er war.

Wenn Sie Attributdefinitionen hinzugefügt, entfernt oder geändert haben, bringt das Speichern auch jede Referenz in Einklang: Eingegebene Werte bleiben erhalten, ein neues Attribut erhält seinen Standard, ein entferntes geht, und jedes Attribut kehrt an die Stelle zurück, die die Definition vorgibt. Der Verlauf sagt, wie viele Referenzen aktualisiert wurden.

## Einen Schriftfeld-Block an Ort und Stelle bearbeiten (REFEDIT)

Ein Schriftfeld auf einem Blatt steckt oft in einem Block. Um seine Linien oder Texte zu ändern, ohne das Blatt zu verlassen:

1. Wählen Sie das Schriftfeld, dann {{ui:Blöcke}} › {{ui:Mehr}} › {{ui:Direkt bearbeiten}} (oder geben Sie {{cmd:REFEDIT}} ein).
2. Sein Inhalt wird dort zu gewöhnlichen Objekten; alles andere lässt sich nicht ändern und wird verblasst, sofern Sie nicht entschieden haben, es anzuzeigen oder auszublenden ({{cmd:EDITFADE}}, oder die Schaltflächen in der Leiste).
3. Ändern, löschen oder zeichnen Sie: Neue Objekte werden Teil des Blocks.
4. Klicken Sie in der Leiste oben auf {{ui:Den Block speichern}} (oder geben Sie {{cmd:REFCLOSE}} und `S` ein). Jede Referenz zeigt die Änderung, und ein {{key:Mod+Z}} macht die ganze Bearbeitung rückgängig. {{ui:Verwerfen}} lässt den Block, wie er war.

Eine verknüpfte Zeichnung, ein dynamischer Block oder eine Referenz, die quer kleiner und nach oben größer skaliert ist, lässt sich nicht an Ort und Stelle bearbeiten: Verwenden Sie {{cmd:BEDIT}} (oder öffnen Sie die verknüpfte Zeichnung).

:::note
Speichern oder verwerfen Sie im Blockeditor, bevor Sie die Zeichnung speichern: Eine Datei, die gespeichert wird, während der Editor offen ist, hat den Block so, wie er vor der Bearbeitung war.
:::

## Werte beim Platzieren eines Blocks eintragen

1. `I` eingeben und {{key:Enter}} drücken, den Blocknamen eingeben und {{key:Enter}} drücken.
2. Klicken, wohin er kommt.
3. CadCraft fragt nach jedem Wert, zum Beispiel `Positionsnummer (ITEM) eingeben <>`. Den Wert eingeben und {{key:Enter}} drücken, oder {{key:Enter}} drücken, um den Standard zu behalten, der in spitzen Klammern steht.

Werte, die der Block als voreingestellt oder konstant markiert, werden nicht abgefragt. Sie erhalten ihren Standard.

## Werte ansehen und ändern

1. Klicken Sie auf eine Blockreferenz.
2. Im rechten Bereich unter {{ui:Attribute}} hat jede Kennung ihren Wert. Unsichtbare zeigen `verborgen`.
3. Klicken Sie auf einen Wert, geben Sie den neuen ein und drücken Sie {{key:Enter}}.

Die Zeichnung zeigt den neuen Wert sofort. Jede Änderung ist ein Schritt: {{key:Mod+Z}} macht sie rückgängig.

**Der Attributeditor.** Doppelklicken Sie auf eine Referenz mit Attributen (oder {{cmd:EATTEDIT}}): Das Dialogfeld {{ui:Attribute bearbeiten}} listet jede Kennung mit ihrer Aufforderung und ihrem Wert. Geben Sie neue Werte ein; klicken Sie auf eine Zeile, um {{ui:Höhe}}, {{ui:Drehung}}, {{ui:Breitenfaktor}}, {{ui:Ausrichtung}}, {{ui:Layer}}, {{ui:Farbe}} und {{ui:Unsichtbar}} dieses Attributs zu ändern, und zwar nur für diese Referenz. {{ui:Übernehmen}} lässt das Dialogfeld offen; {{ui:OK}} übernimmt und schließt es. Jedes {{ui:Übernehmen}} oder {{ui:OK}} ist ein Rückgängig-Schritt.

**In der Befehlszeile** fragt {{cmd:ATTEDIT}} jeden Wert nacheinander ab: einen neuen eingeben, oder {{key:Enter}} drücken, um ihn zu behalten.

## Die Attributdefinitionen ändern (BATTMAN, ATTSYNC)

{{ui:Blöcke}} › {{ui:Mehr}} › {{ui:Attribut-Manager}} ({{cmd:BATTMAN}}) listet die Attribute eines Blocks: Ändern Sie eine Kennung, Aufforderung oder einen Standard, setzen Sie {{ui:Unsichtbar}}, {{ui:Konstant}} oder {{ui:Voreingestellt}} an, und verschieben Sie sie nach oben oder unten (die Reihenfolge, in der Werte abgefragt werden). Mit angekreuztem {{ui:Die Referenzen aktualisieren (Werte behalten)}} bringt {{ui:Übernehmen}} auch jede Referenz in Einklang; eine umbenannte Kennung behält ihre Werte. Jedes {{ui:Übernehmen}} ist ein Rückgängig-Schritt.

{{cmd:ATTSYNC}} bringt Referenzen von Hand in Einklang mit den Definitionen ihres Blocks: `S` wählt eine Referenz, `N` nennt einen Block, `A` macht jeden Block. Werte bleiben erhalten.

Die Werte der eigenen Felder eines Bibliothekselements (seine ID, Version, Lizenz und Quellenangabe) werden angezeigt, aber nicht bearbeitet, damit die Prüfung auf Aktualisierungen weiter funktioniert. Seine Positionsnummer und Menge dürfen Sie ändern.

## Auflisten

Wählen Sie Referenzen aus und geben Sie `LI` ein (für {{cmd:LIST}}). Der Verlauf zeigt jedes Attribut als `TAG = Wert`, mit `(unsichtbar)` oder `(konstant)`, wo das zutrifft.

## Verschieben, drehen und zerlegen

- {{cmd:MOVE}}, {{cmd:ROTATE}}, {{cmd:SCALE}} und {{cmd:MIRROR}} behalten die Werte; der Text wandert mit dem Block und bleibt lesbar.
- {{cmd:EXPLODE}} macht die sichtbaren Attribute zu gewöhnlichem Text mit ihren Werten. Die unsichtbaren fallen weg.

## Speichern

Eine gespeicherte DWG und eine gespeicherte DXF behalten jedes Attribut: die Definitionen jedes Blocks (auch die unsichtbaren, konstanten und voreingestellten) und die Werte jeder Referenz. Andere CAD-Programme lesen sie als gewöhnliche Blockattribute.

In einer DXF R12 wird ein Wert, der länger als 255 Zeichen ist, auf 255 gekürzt, und der Verlauf meldet das.

## Häufige Fehler

- **Ein Wert erscheint nicht auf der Zeichnung.** Er ist unsichtbar oder leer. Unsichtbare Werte werden weiterhin im rechten Bereich angezeigt.
- **Der Wert, den ich eingegeben habe, ging in die Befehlszeile.** Klicken Sie zuerst in das Wertfeld im rechten Bereich.
