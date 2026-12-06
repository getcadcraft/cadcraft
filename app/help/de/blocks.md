---
title: Blöcke erstellen und einfügen
summary: Eine gezeichnete Tür in einen Block verwandeln, sie an anderen Positionen, Maßstäben und Winkeln erneut platzieren und ungenutzte Blöcke aufräumen.
keywords: block, bmake, insert, ddinsert, Symbol, bereinigen, purge, zerlegen, neu definieren, Basispunkt, Referenz, zählen, bcount, Liste, csv, Attribute, Datenextraktion
from: 485e52c9
---

## Was Sie erstellen

Ein Türsymbol, das zu einem Block namens `DOOR-900` wird, dann dreimal platziert: wie gezeichnet, um 90 Grad gedreht und gespiegelt.

Ein Block ist eine benannte Gruppe von Objekten. Sie zeichnen ihn einmal; jede Stelle, an der Sie ihn verwenden, ist eine **Blockreferenz**, die auf die eine Definition zurückverweist. Der Bereich {{ui:Blöcke}} im linken Bereich listet die Blöcke der Zeichnung und wie oft jeder verwendet wird.

## Die Tür zeichnen

1. `L` eingeben und {{key:Enter}} drücken.
2. `0,0` eingeben und {{key:Enter}} drücken.
3. `@0,900` eingeben und {{key:Enter}} drücken, dann noch einmal {{key:Enter}} drücken. Das ist das Türblatt.
4. `A` eingeben und {{key:Enter}} drücken.
5. `C` eingeben und {{key:Enter}} drücken, um zuerst den Mittelpunkt zu geben.
6. `0,0` eingeben und {{key:Enter}} drücken für den Mittelpunkt.
7. `900,0` eingeben und {{key:Enter}} drücken für den Startpunkt.
8. `0,900` eingeben und {{key:Enter}} drücken für den Endpunkt. Das ist der Schwenkbogen.
9. {{ui:Grenzen}} klicken.

Bögen verlaufen gegen den Uhrzeigersinn vom Startpunkt zum Endpunkt.

## Den Block erstellen

1. `B` eingeben und {{key:Enter}} drücken, oder {{ui:Erstellen}} in der Gruppe Blöcke klicken.
2. Bei `Blocknamen eingeben` `DOOR-900` eingeben und {{key:Enter}} drücken.
3. Bei `Einfügebasispunkt angeben` `0,0` eingeben und {{key:Enter}} drücken. Das ist das Scharnier: der Punkt, der dorthin kommt, wo Sie den Block platzieren.
4. Bei `Objekte wählen` ein Fenster um das Blatt und den Bogen ziehen.
5. {{key:Enter}} drücken.

Der Verlauf sagt `Block "DOOR-900" aus 2 Objekten erstellt, sie wurden durch eine Referenz darauf ersetzt.` Der Bereich {{ui:Blöcke}} listet DOOR-900 mit `1×` daneben: eine Referenz. Klicken Sie auf die Tür: Sie wird jetzt als ein Objekt gewählt, eine „Blockreferenz“.

:::tip
Sie können die Objekte zuerst wählen und dann `B` eingeben. CadCraft fragt trotzdem nach Name und Basispunkt und verwendet dann Ihre Auswahl.
:::

## Den Block einfügen

1. `I` eingeben und {{key:Enter}} drücken, oder neben DOOR-900 im Bereich {{ui:Blöcke}} auf {{ui:Einfügen}} klicken.
2. Bei `Blocknamen oder [Datei (F)/Bibliothek (L)] eingeben <DOOR-900>` {{key:Enter}} drücken. (Die Schaltfläche {{ui:Einfügen}} des Bereichs trägt den Namen für Sie ein.)
3. Die Tür folgt dem Fadenkreuz. Klicken Sie, wo das Scharnier hin soll.

Eine zweite Tür erscheint.

## Gedreht oder skaliert einfügen

1. `I` eingeben und {{key:Enter}} drücken, dann {{key:Enter}} drücken, um den Namen zu übernehmen.
2. Bei `Einfügepunkt angeben [Maßstab (S)/Drehen (R)]` `R` eingeben und {{key:Enter}} drücken.
3. `90` eingeben und {{key:Enter}} drücken. Die Vorschau dreht sich.
4. Klicken, um sie zu platzieren.

Geben Sie stattdessen `S` ein, um einen Skalierungsfaktor festzulegen; er gilt in beide Richtungen. Maßstab und Drehung werden für das nächste Einfügen behalten. Um eine Tür zu spiegeln, fügen Sie sie ein und verwenden dann {{cmd:MIRROR}} auf der Referenz.

## Eine platzierte Blockreferenz ändern

Wählen Sie eine Blockreferenz. Im rechten Bereich können Sie ihre {{ui:X}}, {{ui:Y}}, {{ui:Maßstab X}}, {{ui:Maßstab Y}} und {{ui:Drehung}} ändern. Ein negatives {{ui:Maßstab X}} spiegelt sie.

Um einen Block an Ort und Stelle zu bearbeiten, wobei der Rest der Zeichnung nach Ihrer Wahl verblasst, angezeigt oder ausgeblendet ist, siehe [Einen Schriftfeld-Block an Ort und Stelle bearbeiten](topic:attributes#edit-a-title-block-where-it-is-refedit) und [Den Rest des Blatts verblassen oder ausblenden](topic:sheets-and-viewports#fade-or-hide-the-rest-of-the-sheet).

## Einen Block neu definieren

Um alle Türen auf einmal zu ändern, erstellen Sie einen Block mit demselben Namen:

1. Zeichnen Sie die neue Version der Tür.
2. `B` eingeben und {{key:Enter}} drücken, und `DOOR-900` eingeben.
3. Bei `Block "DOOR-900" ist bereits vorhanden. Neu definieren?` `Y` (Ja) eingeben und {{key:Enter}} drücken.
4. Basispunkt angeben und die neuen Objekte wählen, wie vorher.

Jede Referenz auf DOOR-900 zeigt jetzt die neue Version.

Oder bearbeiten Sie den Block selbst: {{ui:Blöcke}} › {{ui:Mehr}} › {{ui:Block bearbeiten}} ({{cmd:BEDIT}}) öffnet ihn für sich, und {{ui:Block speichern}} setzt ihn zurück. Siehe [Einen Block ändern: der Blockeditor](topic:attributes#change-a-block-the-block-editor).

## Blöcke zählen und eine Liste exportieren

Geben Sie {{cmd:COUNT}} ein (oder {{ui:Blöcke}} › {{ui:Mehr}} › {{ui:Blöcke zählen}}), dann:

- eine Tür anklicken: jede Tür in diesem Raum wird gewählt, und der Verlauf sagt, wie viele es hier und in der ganzen Zeichnung gibt;
- oder {{key:Enter}} drücken: Der Verlauf listet jeden Block mit seiner Anzahl, die größte zuerst;
- oder `E` eingeben, dann `C` für eine CSV der Anzahlen (im Modell, auf Blättern, insgesamt) oder `A` für eine Zeile je Referenz mit ihrem Layer, ihrer Position, Drehung und jedem Attributwert – eine Liste, die Sie in einer Tabellenkalkulation öffnen können.

Unbenannte Blöcke (Bemaßungen, Tabellen) und Referenzen innerhalb anderer Blöcke werden nicht gezählt. Zellen, die wie eine Formel beginnen (`=`, `+`, `-`, `@`), bekommen ein vorangestelltes `'`, damit eine Tabellenkalkulation sie als Text zeigt.

## Wenn ein Klick eine ganze Zeichnung wählt

Eine Zeichnung, die als ein Block kam, etwa eine importierte DWG, wird als ein Objekt gewählt: Ein Klick irgendwo darauf wählt alles. Die Statuszeile sagt warum („Ein Block: seine Objekte werden als eins gewählt. Zerlegen (X) teilt ihn auf.“), und der rechte Bereich zeigt unter seiner Überschrift einen Hinweis: „Das ist ein Block (Name): mehrere Objekte, die als eins gewählt und verschoben werden. Zerlegen teilt ihn in seine einzelnen Objekte.“ mit einer Schaltfläche {{ui:Zerlegen}}. Drücken Sie sie oder geben Sie {{cmd:EXPLODE}} ein; ein Klick wählt dann ein Objekt. Das ist ein Rückgängig-Schritt.

Objekte in einer benannten Gruppe werden genauso zusammen gewählt. Die Statuszeile sagt, wie viele Objekte gewählt wurden und in welcher Gruppe („N Objekte gewählt, in Gruppe Name. UNGROUP löst sie auf.“), und der Hinweis im Bereich sagt „Diese Objekte sind in einer Gruppe (Name), daher wählt ein Klick alle.“ mit einer Schaltfläche {{ui:Gruppierung aufheben}}. {{ui:Gruppierung aufheben}} oder {{cmd:UNGROUP}} löst die Gruppe auf (ein Rückgängig-Schritt), und ein Klick wählt dann ein Objekt. {{cmd:EXPLODE}} auf gruppierte Objekte antwortet, dass sie in einer Gruppe sind, nicht in einem Block, und verweist auf {{cmd:UNGROUP}}; {{cmd:PICKSTYLE}} auf `0` lässt einen Klick ein Objekt wählen, ohne die Gruppe aufzulösen.

## Zerlegen und bereinigen

- {{cmd:EXPLODE}} (`X`) macht eine gewählte Blockreferenz wieder zu einzelnen Objekten. Die Definition bleibt.
- {{cmd:PURGE}} (`PU`) entfernt Blockdefinitionen, die nichts mehr verwenden. Der Verlauf sagt, wie viele entfernt wurden.

## Blocknamen

Ein Name darf bis zu 255 Zeichen lang sein und Leerzeichen enthalten, darf aber nicht mit einem Sternchen beginnen und keines der Zeichen `<` `>` `/` `\` `"` `:` `;` `?` `*` `|` `=` oder einen Backtick enthalten. Beim Speichern als DXF R12 werden Namen in Großbuchstaben geschrieben, andere Zeichen als Buchstaben, Ziffern, `$`, `_` und `-` werden zu `_`, und Namen werden auf 31 Zeichen gekürzt; der Verlauf sagt, wie viele sich geändert haben. Kurze Namen in Großbuchstaben, Ziffern und Bindestrichen wie `DOOR-900` bleiben unverändert. Eine gespeicherte DWG behält Namen so, wie Sie sie eingegeben haben, mit Groß- und Kleinschreibung; nur Zeichen, die DWG nicht erlaubt, ändern sich (ein `|` wird zu `$0$`, andere zu `_`).

## Einen Block oder Objekte in eine eigene Datei schreiben

Geben Sie `W` ein ({{cmd:WBLOCK}}) und wählen Sie **Objekte**, **Block** oder **Gesamte Zeichnung**. Das Ergebnis ist eine neue DWG oder DXF mit nur den Layern, Stilen und Blöcken, die sie verwendet, mit Ihrem Basispunkt als Ursprung. Bei Objekten können Sie sie behalten, in einen Block verwandeln oder aus dieser Zeichnung löschen.

## Ein QR-Code ist auch ein Block

{{cmd:QRCODE}} platziert einen QR-Code als Blockreferenz aus gefüllten Formen auf dem aktuellen Layer: Wählen Sie ihn und führen Sie `QRCODE` erneut aus, um seinen Text zu ändern, oder {{cmd:EXPLODE}} ihn zu einfachen Formen. Siehe [QRCODE](topic:commands).

## Häufige Fehler

- **Der Block landete weit vom Fadenkreuz.** Der Basispunkt lag nicht auf den Objekten. Erstellen Sie den Block erneut mit dem Basispunkt auf einer Ecke oder einem Scharnier.
- **„Keine Objekte gewählt; nichts erstellt.“** Sie haben {{key:Enter}} gedrückt, bevor Sie etwas gewählt haben.
- **„Diese Zeichnung hat noch keine Blöcke: F fügt einen aus einer Datei ein, L aus der Bibliothek (oder erstellen Sie einen mit BLOCK).“** Geben Sie `F` ein, um einen Block aus einer anderen Zeichnung zu holen, oder `L` für die Bibliothek. Siehe [Aus einer Datei oder der Bibliothek einfügen](topic:insert-from-file-and-library).
- **„Ein Ansichtsfenster kann nicht in einen Block.“** Lassen Sie Ansichtsfensterrahmen aus der Auswahl heraus.
