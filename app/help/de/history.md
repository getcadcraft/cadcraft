---
title: Verlauf: Versionen und was sich geändert hat
summary: Die Versionen einer Zeichnung sehen (Kopien, die Studio beim Speichern behält, und die der Cloud), eine benennen, eine öffnen oder wiederherstellen und zwei vergleichen, wobei die Änderungen farbig angezeigt werden.
keywords: Version benennen, benannte Version, Meilenstein, Version umbenennen, Verlauf, Versionen, Versionsverlauf, wiederherstellen, vorherige Version, Speichern rückgängig machen, vergleichen, Zeichnungen vergleichen, dwgcompare, Änderungen, hinzugefügt, entfernt, geändert, Momentaufnahme, Sicherung, Cloud-Versionen
from: e5912483
---

## Was Sie erstellen

Einen Blick auf eine frühere Version einer Zeichnung und eine Liste, was sich von jetzt unterscheidet: was hinzugefügt, was entfernt und was geändert wurde, farbig auf der Zeichnung markiert.

## Den Verlauf öffnen

Geben Sie `HISTORY` (oder `HIST`) ein und drücken Sie {{key:Enter}}, oder wählen Sie {{ui:Verlauf…}} im Menü {{ui:Mehr}} der Gruppe {{ui:Ansicht}}. Das Panel öffnet sich neben der Zeichnung und bleibt offen, während Sie arbeiten, sodass Sie die Zeichnung mit den Farben darauf verschieben und zoomen können.

Der Verlauf funktioniert in CadCraft Studio. Im Browser sagt das Panel nur das.

## Woher die Versionen kommen

- **Auf diesem Computer.** Jedes Mal, wenn Sie in Studio eine Zeichnung aus einer Datei öffnen, und jedes Mal, wenn Sie sie speichern, behält Studio eine Kopie der Datei in seinem eigenen Speicher auf diesem Computer. Die erste Kopie ist {{ui:Wie geöffnet}}: die Datei, wie sie vor Ihrem ersten Speichern darüber war. Studio behält die neuesten 25 Kopien jeder Zeichnung, und die ältesten gehen zuerst, wenn alle Kopien zusammen 400 MB überschreiten. Ein Speichern, das nichts ändert, behält nichts. Nichts wird hochgeladen.
- **In der Cloud.** Wenn Sie in Studio eine Zeichnung aus Ihren Cloud-Dateien öffnen, listet das Panel außerdem {{ui:In der Cloud}}: jede Version, die die Cloud hält, mit ihrer Nummer, wer sie gespeichert hat und der Notiz. Das Panel liest sie nur. CadCraft sendet seine eigenen Speicherungen noch nicht in die Cloud, daher sind dies die Versionen, die von anderen Geräten und vom Web gespeichert wurden. Melden Sie sich in Studio erneut an, wenn es sagt, dass die Anmeldung abgelaufen ist.

Eine Zeichnung, die Sie noch nicht gespeichert haben, hat keine Kopien: Speichern Sie sie zuerst.

## Eine Version benennen

Eine Version, die Sie benennen, finden, vergleichen und später anhand ihres Namens wiederherstellen können.

- Um die Zeichnung so, wie sie jetzt ist, zu benennen, geben Sie in {{ui:Diese Zeichnung in ihrem jetzigen Stand benennen}} einen Namen ein (zum Beispiel „Zur Genehmigung eingereicht“) und klicken Sie auf {{ui:Mit diesem Namen behalten}}. Ist die Zeichnung dieselbe wie die neueste Kopie, bekommt diese Kopie den Namen; haben Sie sie seitdem geändert, behält Studio eine neue Kopie mit dem Namen. Dafür braucht es eine Zeichnung, die in Studio eine Datei hat: Speichern Sie sie zuerst.
- Um eine Version in der Liste zu benennen, klicken Sie darauf {{ui:Benennen}}, tippen den Namen und klicken auf {{ui:Namen speichern}}. {{ui:Umbenennen}} ändert einen Namen; {{ui:Namen entfernen}} nimmt ihn weg. Das Entfernen eines Namens entfernt nie die Version: Sie bleibt im Verlauf wie jede andere.
- Ein Name erscheint anstelle von „Hier gespeichert“ und unter {{ui:Vergleichen mit}}, sodass Sie zwei benannte Versionen vergleichen können: Wählen Sie eine unter {{ui:Vergleichen mit}} und klicken Sie dann auf {{ui:Vergleichen}} bei der anderen. {{ui:Nur benannte Versionen anzeigen}} blendet den Rest der Liste aus.
- Studio verwirft die ältesten unbenannten Kopien, wenn die Grenzen von 25 Kopien und 400 MB überschritten werden, aber nie eine benannte Kopie wegen dieser Grenzen. Eine Kopie, die ihren Namen verliert, liegt danach wieder innerhalb der Grenzen.
- Namen dürfen höchstens 80 Zeichen lang sein, in einer Zeile.
- Auch die Versionen der Cloud können benannt werden. Die Cloud speichert den Namen neben der Version, sodass jeder Computer und jedes Teammitglied, das die Zeichnung sehen kann, ihn sieht. Benennen braucht die Berechtigung, die Zeichnung zu ändern: Wer sie nur ansehen kann, sieht die Namen, kann sie aber nicht setzen. Ist die Cloud nicht erreichbar, wenn Sie eine benennen, wartet der Name auf diesem Computer, die Zeile sagt es, und der Verlauf sendet ihn das nächste Mal, wenn er online geöffnet wird.

## Eine Version öffnen oder wiederherstellen

- {{ui:Öffnen}} stellt diese Version in einen eigenen Tab. Ihre Zeichnung wird nicht berührt.
- {{ui:Wiederherstellen}} ersetzt diese Zeichnung durch diese Version. Es fragt zuerst. Studio behält vorher eine Kopie der Zeichnung, wie sie jetzt ist, im Verlauf (markiert {{ui:Vor einer Wiederherstellung}}), und nichts wird in die Datei geschrieben, bis Sie speichern. Eine Wiederherstellung lässt sich nicht mit {{key:Mod+Z}} rückgängig machen; verwenden Sie dafür diese Kopie.

## Vergleichen

1. Klicken Sie bei einer Version auf {{ui:Vergleichen}}. Sie wird mit {{ui:Die Zeichnung, wie sie jetzt ist}} verglichen; wollen Sie sie stattdessen mit einer anderen Version vergleichen, wählen Sie diese zuerst unter {{ui:Vergleichen mit}}.
2. Lesen Sie das Ergebnis unter der Liste: wie viele Objekte hinzugefügt, entfernt und geändert wurden, und eine Liste davon. Klicken Sie einen Eintrag der Liste an, um die Ansicht dorthin zu bewegen.
3. Auf der Zeichnung:
   - **grüne** Objekte wurden hinzugefügt,
   - **rote** Objekte wurden entfernt (sie sind nur in der älteren Version),
   - **orange** Objekte wurden geändert: Die neue Form ist voll, die alte gestrichelt.
4. {{ui:Auf der Zeichnung anzeigen}} schaltet die Farben ein und aus; {{ui:Farben entfernen}} nimmt das Ergebnis weg. Das Schließen des Panels entfernt sie ebenfalls.

Die Liste sagt bei einem geänderten Objekt, was sich geändert hat: sein Text, dass es verschoben wurde, seine Form, sein Layer, seine Farbe, sein Linientyp oder seine Linienstärke. Jedes Blatt wird für sich verglichen; die Farben zeigen sich auf dem Blatt, das offen ist.

:::note
Eine Zeichnung hat keine dauerhafte Nummer für jedes Objekt, daher ordnet CadCraft Objekte nach dem zu, was sie sind: Dasselbe Objekt auf beiden Seiten ist unverändert; ein Objekt desselben Typs und Layers, das innerhalb seiner eigenen Größe eines alten liegt, ist dasselbe Objekt, geändert; was übrig bleibt, ist hinzugefügt oder entfernt. Ein Objekt, das weit von seiner früheren Stelle verschoben wurde, erscheint an einer Stelle als entfernt und an der anderen als hinzugefügt. Eine Blockreferenz zählt den Inhalt ihres Blocks.
:::

## Häufige Fehler

- **„Noch keine Kopien.“** Studio behält bei jedem Öffnen und Speichern einer Zeichnung, die eine Datei auf diesem Computer hat, eine Kopie. Eine Zeichnung, die aus einem Browser-Tab geöffnet oder nie gespeichert wurde, hat keine.
- **Die Cloud-Liste fehlt.** Sie erscheint für eine Zeichnung, die in Studio aus der Cloud geöffnet wurde; eine Datei, die von der Festplatte geöffnet wurde, ist keine Cloud-Zeichnung.
- **Alles sieht geändert aus.** Zwei Versionen, die von verschiedenen Programmen gespeichert wurden, schreiben dieselbe Zeichnung auf unterschiedliche Weise (Namen anonymer Blöcke, Rundung). Vergleichen Sie Versionen, die von CadCraft gespeichert wurden.
