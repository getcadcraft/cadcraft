---
title: Blattsätze
summary: Blätter aus vielen Zeichnungen in einer nummerierten Liste zusammenführen, ihre Schriftfelder aus dem Satz füllen, den ganzen Satz als eine PDF veröffentlichen und den Satz als Zip archivieren.
keywords: Blattsatz, Blattsatz-Manager, ssm, sheetset, ccsheets, dst, Blattliste, Blattverzeichnis, Schriftfeld, Felder, veröffentlichen, umnummerieren, archivieren, etransmit, Transmittal, Untersätze, Deckblatt, Zeichnungsliste
from: 1223e30b
---

## Was Sie lernen

Wie Sie Blätter (Layouts) aus mehreren Zeichnungsdateien in einem **Blattsatz** sammeln, nummerieren und betiteln, ihre Schriftfelder von ihm ausfüllen lassen, den ganzen Satz als eine PDF veröffentlichen und alles in eine Zip-Datei zum Versenden packen.

Ein Blattsatz lebt in einer eigenen kleinen Datei, `<Name>.ccsheets`, im Ordner, der die Zeichnungen enthält. Die Satzdatei listet die Blätter mit Pfaden von diesem Ordner aus, sodass Sie den ganzen Ordner verschieben oder kopieren können.

:::note
Um einen Ordner zu lesen und zu beschreiben, brauchen Sie Chrome oder Edge (sie können einer Seite erlauben, in einem Ordner Ihrer Wahl zu arbeiten) oder die Desktop-App. Andere Browser öffnen einen Satz nur lesend: Sie können ihn ansehen und veröffentlichen, und die Satzdatei wird heruntergeladen statt gespeichert.
:::

## Einen Satz beginnen

1. Suchen Sie den Abschnitt {{ui:Blattsatz}} im linken Panel und öffnen Sie dessen Menü {{ui:Satz}}. Die Eingabe von {{cmd:SHEETSET}} (oder `SSM`) bringt Sie ebenfalls dorthin.
2. Wählen Sie {{ui:Neuer Satz…}}. Geben Sie dem Satz einen Namen und, falls gewünscht, den Projektnamen und die Projektnummer.
3. Wählen Sie den Ordner, der die Zeichnungen enthält. Die Satzdatei wird dort gespeichert.

Um einen Satz später zu öffnen, wählen Sie {{ui:Satz öffnen…}} und denselben Ordner. Enthält der Ordner mehr als einen Satz, fragt CadCraft, welcher.

## Blätter hinzufügen

1. Wählen Sie {{ui:Blätter aus einer Zeichnung hinzufügen…}} und wählen Sie eine der Zeichnungen im Ordner.
2. CadCraft liest diese Zeichnung im Hintergrund (sie öffnet sich nicht auf dem Bildschirm) und listet ihre Blätter auf. Haken Sie die gewünschten an und klicken Sie auf {{ui:OK}}.
3. Wählen Sie ein Blatt und drücken Sie {{key:F2}} (oder {{ui:Umbenennen und umnummerieren…}}), um ihm eine Nummer und einen Titel zu geben, etwa `A-101` und `Grundriss`.

{{ui:Neues Blatt aus Vorlage…}} erstellt eine neue Zeichnung aus dem Blatt einer anderen Zeichnung (ihrem Schriftfeld und ihren Ansichtsfenstern), benannt nach dem neuen Blatt, und fügt es hinzu. Der Satz merkt sich die Zeichnung, die Sie als Vorlage verwendet haben.

## Den Satz ordnen

- **Untersätze** gruppieren Blätter, etwa Architektur › Pläne: Wählen Sie, wohin es gehört, und wählen Sie {{ui:Neuer Untersatz…}}.
- **Reihenfolge**: Ziehen Sie ein Blatt an eine andere Stelle der Liste oder auf einen Untersatz, um es dorthin zu verschieben. Mit der Tastatur wählen Sie es und drücken {{key:Alt+Up}} oder {{key:Alt+Down}}.
- **Ein Blatt öffnen**: Doppelklicken Sie es (oder drücken Sie {{key:Enter}}). Seine Zeichnung öffnet sich in einem eigenen Tab, auf diesem Blatt.
- **Entfernen**: Wählen Sie es und drücken Sie {{key:Delete}}. Die Zeichnung selbst wird nicht verändert.
- **Rückgängig**: {{ui:Satzänderung rückgängig}} und {{ui:Satzänderung wiederholen}} gehen Schritt für Schritt durch Ihre Änderungen am Satz.
- **Umnummerieren**: {{ui:Blätter umnummerieren…}} nummeriert jedes Blatt oder die Blätter eines Untersatzes in der Reihenfolge der Liste: ein Präfix, ein Start und eine Schrittweite (`A-` und `101` ergeben A-101, A-102 …).

Jede Änderung wird sofort in der Satzdatei gespeichert.

## Blätter aus ihren Feldern nummerieren

Statt Blätter von Hand zu nummerieren, lassen Sie eine Regel jede Nummer aus den Feldern des Blatts bauen, sodass ein Blatt, das auf eine andere Ebene oder Disziplin wandert, seine neue Nummer von selbst bekommt.

1. Geben Sie jedem Blatt seine Felder: Wählen Sie es, klicken Sie auf {{ui:Umbenennen…}} und schreiben Sie unter {{ui:Felder dieses Blatts}} eines pro Zeile, zum Beispiel `DISZIPLIN = A` und `EBENE = 1`. Ein Feld, das der ganze Satz teilt (etwa `DISZIPLIN = A`), kann stattdessen in die {{ui:Eigenschaften…}} des Satzes.
2. Öffnen Sie das Menü des Panels und klicken Sie auf {{ui:Nummerierungsregel…}}.
3. Schreiben Sie die Regel, zum Beispiel `{DISZIPLIN}-{EBENE}{SEQ:2}`. `{SEQ}` zählt hoch unter den Blättern, deren andere Felder gleich lauten, sodass Ebene 1 A-101, A-102 erhält und Ebene 2 wieder bei A-201 beginnt. `{SEQ:2}` schreibt sie mit zwei Ziffern; `{SUBSET}` ist der Name des Untersatzes, in dem ein Blatt liegt.
4. Wählen Sie, was passiert, wenn sich ein Feld ändert: {{ui:Blätter umnummerieren}} hält die Nummern nach jeder Änderung der Regel nach; die andere Wahl nummeriert sie einmal, jetzt.

Die Regel wird in der Satzdatei gespeichert. Während sie von selbst umnummeriert, ändern Sie die Felder eines Blatts statt seiner Nummer.

## Schriftfelder aus dem Satz füllen

Ein Schriftfeld bekommt seinen Text aus dem Satz, wenn seine Attribute mit dem Namen eines Feldes markiert sind:

| Markierung | Was sie zeigt |
|---|---|
| `SHEETNUMBER` (oder `SHEET_NO`, `DWG_NO`) | Die Nummer des Blatts |
| `SHEETTITLE` (oder `TITLE`, `SHEET_TITLE`) | Der Titel des Blatts |
| `SHEETDESC` | Die Beschreibung des Blatts |
| `PROJECTNAME` (oder `PROJECT`) | Der Projektname |
| `PROJECTNUMBER` (oder `PROJECT_NO`, `JOB_NO`) | Die Projektnummer |
| `SHEETSETNAME` | Der Name des Satzes |
| `SHEETINDEX`, `SHEETCOUNT` | „3 von 12“ und 12 |
| Ihre eigenen, etwa `CLIENT` | Was Sie dafür in {{ui:Satzfelder…}} geschrieben haben |

{{ui:Satzfelder…}} enthält den Projektnamen und die Projektnummer sowie Ihre eigenen Felder, eines pro Zeile als `NAME = Wert`.

{{ui:Zeichnungen aktualisieren}} schreibt die Nummern, Titel und Felder in die Schriftfelder jeder Zeichnung im Satz und benennt den Layout-Tab jedes Blatts um, wie es der Satz vorgibt (standardmäßig Nummer und Titel, etwa `A-101 Grundriss`; {{ui:Satzfelder…}} › {{ui:Namen der Layout-Tabs}} ändert das). Jede Zeichnung wird an Ort und Stelle gespeichert, in ihrem eigenen Format und ihrer Version. Nachdem Sie Blätter umnummeriert oder umbenannt haben, führen Sie es erneut aus, und Tabs und Schriftfelder folgen.

## Ein Blattverzeichnis auf dem Deckblatt

Wählen Sie das Deckblatt in der Liste und wählen Sie {{ui:Blattverzeichnis auf dieses Blatt setzen}}. Eine Tabelle aller Blätter (Nummer und Titel, unter ihrem Untersatz) wird in die obere linke Ecke des Blatts gesetzt. {{ui:Zeichnungen aktualisieren}} und {{ui:Als PDF veröffentlichen}} halten sie aktuell. Es ist ein einziger Block, `CC_SHEETLIST`: Verschieben Sie ihn wie jede Blockreferenz.

## Mehrere Blätter auf einmal ändern

Klicken Sie ein Blatt an, dann **Umschalt+Klick** auf ein anderes, um jedes Blatt dazwischen zu nehmen (in der Reihenfolge, die der Baum zeigt), oder **Strg+Klick** (Cmd+Klick auf einem Mac), um eines hinzuzufügen oder wegzunehmen. Mit der Tastatur erweitert **Umschalt+Pfeil** die Auswahl, **Strg+A** nimmt alle Blätter des Untersatzes, in dem Sie sind, und **Esc** geht zurück zu dem einen Blatt. Umschalt+Klick auf einen Untersatz wählt seine Blätter. Der Fuß des Panels sagt, wie viele gewählt sind, etwa „12 gewählt“.

Sind mehrere Blätter gewählt, arbeitet das Menü auf allen als ein Schritt, den Sie rückgängig machen können:

- {{ui:Umbenennen und umnummerieren…}} (oder F2, oder Enter) öffnet ein Fenster für alle, überschrieben mit „12 Blätter“. Ein Feld, das auf jedem Blatt denselben Wert hat, zeigt ihn; ein Feld, das sich unterscheidet, zeigt *Verschieden* und wird nur geändert, wenn Sie darin tippen. Titel, Beschreibung, Revision, Ausgabedatum, gezeichnet von, geprüft von und Ihre eigenen Felder lassen sich ändern; Nummer, Datei und Layout nicht, weil jedes Blatt seine eigenen hat. Um jedem Blatt ein eigenes Feld zu geben, schreiben Sie `PHASE = Ausschreibung` in die Liste; um es allen wegzunehmen, schreiben Sie `PHASE =` ohne etwas dahinter.
- {{ui:Blätter umnummerieren…}} bietet *Die gewählten Blätter*: Sie werden in der Reihenfolge des Baums nummeriert. Ist eine Nummer schon von einem Blatt außerhalb der Auswahl benutzt, ändert sich nichts, und der Verlauf nennt dieses Blatt.
- {{ui:Gewählte Blätter in einen Untersatz verschieben…}} und {{ui:Entfernen}} verschieben oder entfernen sie gemeinsam. Entfernen lässt die Zeichnungen unberührt.
- {{ui:Nur die gewählten Blätter veröffentlichen}} erstellt eine PDF mit nur diesen Seiten.

Ein Schriftfeld zeigt die Felder über Attribute, die mit `CHECKEDBY` (auch `CHECKED_BY`), `DRAWNBY`, `REVISION` und `DATE` markiert sind; {{ui:Zeichnungen aktualisieren}} schreibt sie hinein.

## Den Satz veröffentlichen

{{ui:Als PDF veröffentlichen}} erstellt eine PDF mit einer Seite je Blatt, in der Reihenfolge des Satzes, jede in der eigenen Papiergröße des Blatts, mit einem Lesezeichen je Blatt („A-101 — Grundriss“). Ist ein Untersatz gewählt, fragt CadCraft, ob nur er veröffentlicht werden soll. Die Schriftfelder in der PDF werden aus dem Satz gefüllt, schon bevor Sie die Zeichnungen aktualisieren; die Zeichnungen selbst werden durch das Veröffentlichen nicht verändert. Die PDF wird heruntergeladen.

{{ui:Als DWG veröffentlichen…}} schreibt jedes Blatt als eigene DWG (DWG 2018): das Modell und dieses eine Blatt, mit seinem aus dem Satz gefüllten Schriftfeld, benannt nach seiner Nummer und seinem Titel (`A-101 Ebene 1 Grundriss.dwg`). Wählen Sie {{ui:DWG}} oder {{ui:DWG + PDF}} für die PDF des Satzes daneben. Eine `publish.json` listet jede Datei mit Größe und SHA-256 auf. Ist der Ordner des Satzes beschreibbar (CadCraft Studio oder ein Ordner, den Sie im Browser gewählt haben), kommen die Dateien in einen Ordner `<Satzname> - veröffentlicht`; andernfalls werden sie als eine Zip-Datei heruntergeladen. Die [Klassenüberschreibungen](topic:viewport-overrides) der Ansichtsfenster kommen in jeder DWG mit.

## Den Satz archivieren

{{ui:Als Zip archivieren}} packt die Satzdatei, jede Zeichnung, die er verwendet, und was diese Zeichnungen verknüpfen (verknüpfte Zeichnungen und deren wiederum, und Bilder), wobei ihre Ordner erhalten bleiben, sowie eine `Transmittal.txt`, die jede Datei auflistet. Eine Verknüpfung, die nicht im Ordner des Satzes liegt, wird dort als fehlend aufgeführt. Verknüpfungen werden über ihren Pfad von der Zeichnung aus gefunden, dann über ihren Dateinamen irgendwo im Ordner.

## Die Satzdatei

Die Datei `.ccsheets` ist JSON, das Sie in jedem Texteditor lesen können:

```
{
  "format": "cadcraft-sheetset", "version": 1,
  "name": "Riverside Clinic",
  "properties": { "PROJECTNAME": "Riverside Clinic", "PROJECTNUMBER": "2026-014" },
  "layoutNames": "number-title",
  "sheets": [],
  "subsets": [ { "id": "plans", "name": "Plans", "sheets": [
    { "id": "p1", "file": "plans/Level 1.dwg", "layout": "A-101 Level 1 floor plan", "number": "A-101", "title": "Level 1 floor plan" }
  ] } ]
}
```

Pfade sind relativ zum Ordner des Satzes, mit `/` zwischen den Ordnern. CadCraft prüft die Datei beim Öffnen: Ein absoluter Pfad, ein Blatt ohne Datei oder Layout oder Text, der nicht reiner Text ist, wird weggelassen, und der Verlauf sagt es.

## Fehlersuche

| Was Sie sehen | Warum | Was zu tun ist |
|---|---|---|
| „Dieser Ordner ist hier nur lesbar“ | Der Browser kann in den Ordner nicht schreiben | Verwenden Sie Chrome oder Edge oder die Desktop-App; in der Zwischenzeit behält {{ui:Satzdatei herunterladen}} Ihre Änderungen |
| Ein Blatt fehlt in der PDF: „hat kein Layout namens …“ | Das Layout des Blatts wurde in seiner Zeichnung umbenannt oder entfernt | Öffnen Sie die Zeichnung und prüfen Sie ihre Tabs; entfernen Sie das Blatt und fügen Sie es erneut hinzu |
| Ein Schriftfeld bleibt leer | Seine Attribute haben andere Markierungen | Benennen Sie die Attributmarkierungen in die oben genannten Feldnamen um (BEDIT) |
| „hat schon ein Layout namens … daher wurde dieser Tab nicht umbenannt“ | Zwei Blätter einer Zeichnung würden denselben Tab-Namen bekommen | Geben Sie einem von beiden eine andere Nummer oder einen anderen Titel |
