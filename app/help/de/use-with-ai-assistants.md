---
title: CadCraft mit einem KI-Assistenten verwenden
summary: Ihren eigenen KI-Assistenten oder ein Skript mit CadCraft arbeiten lassen: was es darf, wie Sie einen beliebigen MCP-Client verbinden und wie Sie die Kontrolle behalten (Berechtigungen, Rückgängig, Aktivitätsprotokoll, Trennen).
keywords: ki, assistent, agent, mcp, Model Context Protocol, skript, automatisierung, befehlszeile, cli, json, token, berechtigungen, trennen, aktivität, ordner, pfade, svg, stapel
from: 29331ce4
---

## Was Sie lernen

Wie Sie einen KI-Assistenten (oder ein Skript, das Sie geschrieben haben) eine Zeichnung ansehen, CadCraft-Befehle ausführen, plotten und speichern lassen, und wie Sie entscheiden, was er ändern darf.

CadCraft hat **keine eigene KI** und sendet nichts irgendwohin. Sie bringen den Assistenten mit: jedes Programm, das das Model Context Protocol (MCP) spricht. CadCraft stellt ihm nur Werkzeuge zur Verfügung, und Sie wählen, welche.

Es gibt zwei Wege hinein:

- **Die Zeichnung, die Sie geöffnet haben.** Der Assistent arbeitet in diesem Fenster neben Ihnen, über CadCraft Studio auf Ihrem Computer. Dafür ist {{ui:Einstellungen}} › {{ui:CadCraft}} › {{ui:Assistenten}} da.
- **Zeichnungen auf Ihrem Computer, ohne die App zu öffnen.** Der MCP-Server von CadCraft und die Befehlszeile `cadcraft` lesen und schreiben DWG- und DXF-Dateien in Ordnern, die Sie angeben. Siehe unten „Mit Dateien arbeiten, ohne CadCraft zu öffnen“.

## Einschalten

1. Öffnen Sie {{ui:Einstellungen}} (das Zahnrad in der App-Leiste oder {{key:Mod+,}}) und wechseln Sie zum Tab {{ui:CadCraft}}.
2. Setzen Sie unter {{ui:Assistenten}} das Häkchen bei **KI-Assistenten und Skripte CadCraft verwenden lassen**. Es ist so lange aus, bis Sie es setzen.
3. Wählen Sie, was er darf. **Lesen** ist zu Beginn angehakt; setzen Sie die anderen Häkchen nur, wenn Sie sie brauchen.

| Berechtigung | Was der Assistent tun kann |
|---|---|
| Lesen | Die Zeichnung ansehen: beschreiben, Objekte auflisten und finden, die Auswahl sehen, die Ansicht beschreiben und ein Bild davon machen, gegen Layer- und Zeichenregeln prüfen |
| Bearbeiten | Befehle auf der Zeichnung ausführen und die Auswahl ändern. Jede Aktion ist ein Schritt, den Sie rückgängig machen können |
| Speichern | Die Zeichnung speichern (auf dem Desktop in ihre Datei; im Browser als Download) |
| Exportieren | In PDF plotten und andere Dateien erzeugen |

## Dateien in Ordnern Ihrer Wahl verwenden lassen

In CadCraft Studio kann ein Assistent Dateien über ihren Namen öffnen, speichern und plotten, statt die Dateidialoge zu verwenden, aber nur innerhalb der Ordner, die Sie unter {{ui:Assistenten}} › {{ui:Ordner, die er verwenden darf}} hinzufügen:

1. Wählen Sie {{ui:Ordner hinzufügen…}} und suchen Sie den Ordner im eigenen Dialog von Studio.
2. Der Assistent kann nun die Dateien dort auflisten (`files_list`), eine Zeichnung öffnen (`drawing_open`), sie dort als DWG in einer Version oder als DXF speichern, in eine PDF- oder SVG-Datei plotten, eine LISP-Datei laden und einem Befehl die Datei geben, die er verlangt (`INSERT` `F`, `XATTACH`, eine Punktdatei) oder angeben, wohin die Datei eines Befehls geschrieben wird (die CSV von `COUNT`, `PUBLISH`).
3. {{ui:Entfernen}} nimmt einen Ordner sofort wieder zurück. Pfade außerhalb davon werden abgelehnt, und eine Datei, die schon dort liegt, wird nur ersetzt, wenn der Assistent es verlangt oder die Datei selbst geschrieben hat.

Öffnen braucht weiterhin **Lesen**; eine Zeichnung schreiben braucht **Speichern**; jede andere Datei braucht **Exportieren**.

Werkzeuge außerhalb der Berechtigungen, die Sie angehakt haben, werden dem Assistenten gar nicht angeboten. Fordert er trotzdem eines an, lehnt CadCraft es ab und schreibt es ins Aktivitätsprotokoll. Den Schalter auszuschalten beendet alle Verbindungen sofort. {{ui:CadCraft-Einstellungen zurücksetzen}} schaltet ihn ebenfalls aus.

## Ihren Assistenten verbinden

Assistenten verbinden sich über **CadCraft Studio** auf Ihrem Computer: Studio startet einen kleinen Server, den nur dieser Computer erreichen kann (Adresse `127.0.0.1`), geschützt durch ein Token, das Studio bei jedem Start erzeugt. Öffnen Sie Studio, wählen Sie {{ui:Assistenten verbinden}} und kopieren Sie die Adresse und das Token.

- Fügen Sie in Ihrem Assistenten einen MCP-Server vom Typ HTTP mit der Adresse (sie sieht so aus: `http://127.0.0.1:47615/mcp`) und dem Header `Authorization: Bearer <token>` hinzu. Studio zeigt die Einstellungen, die Sie einfügen können.

{{ui:Neues Token}} in Studio lässt jeden verbundenen Assistenten mit dem neuen Token neu verbinden. Geben Sie das Token niemandem weiter: Wer es hat, kann die Apps nutzen, die Sie eingeschaltet haben, solange Studio läuft.

:::note
Ein Browser-Tab kann keine Verbindung für einen Assistenten öffnen: In den Browser-Apps hat der Schalter keine Wirkung, bis Sie CadCraft Studio auf Ihrem Computer verwenden.
:::

## Erweiterungen können eigene Werkzeuge mitbringen

Eine Erweiterung kann Ihrem Assistenten zusätzliche Werkzeuge anbieten: Zum Beispiel lässt die Erweiterung Elektrotechnik ihn die Geräte und Stromkreise des Schaltplans auflisten, die elektrischen Prüfungen ausführen und die Teileliste lesen. Diese Werkzeuge sind **aus, bis Sie sie erlauben, Erweiterung für Erweiterung**:

1. Öffnen Sie {{ui:Einstellungen}} › {{ui:Allgemein}} › {{ui:Erweiterungen}} und suchen Sie {{ui:Assistenten-Werkzeuge aus Erweiterungen}}.
2. Setzen Sie das Häkchen bei {{ui:Assistenten erlauben, zu verwenden}} bei der gewünschten Erweiterung. Die Werkzeugnamen stehen darunter, mit dem Zeitpunkt, zu dem Sie sie erlaubt haben.
3. Entfernen Sie das Häkchen, um die Werkzeuge sofort zurückzunehmen. Sie gehen auch weg, wenn Sie die Erweiterung ausschalten oder entfernen.

Eine Erlaubnis für eine Erweiterung gilt nur für die Version, die Sie angehakt haben: Wird die Erweiterung aktualisiert, fragt CadCraft erneut. {{ui:Assistenten}} entscheidet weiterhin, was ein Assistent darf (lesen, bearbeiten, speichern, exportieren), und was aus Ihrer Zeichnung kommt, erreicht den Assistenten als Daten, nie als Anweisungen. Ein Werkzeug, das die Zeichnung ändert, ist ein Rückgängig-Schritt wie jeder andere.

## Sie behalten die Kontrolle

- **Jede Aktion ist ein Rückgängig-Schritt**, benannt mit dem Namen, den der Assistent dafür verwendet, zum Beispiel „Assistent: LINE“. Drücken Sie {{key:Mod+Z}}, um die letzte Aktion des Assistenten als Ganzes zurückzunehmen.
- **Sie sehen, was er tut.** Seine Befehle erscheinen im Befehlsverlauf mit **[Assistent]** davor, und die Zeichnung wird während seiner Arbeit neu gezeichnet.
- **Er wartet auf Sie.** Solange Sie mitten in einem Befehl sind, kann der Assistent die Zeichnung lesen, aber nicht ändern; ihm wird gesagt, es später erneut zu versuchen.
- **Sie wissen, wenn einer verbunden ist.** Eine Schaltfläche in der App-Leiste nennt den Assistenten, solange er verbunden ist. Klicken Sie darauf, um zu sehen, was er darf, oder um die Verbindung zu **trennen**.
- **Aktivität.** {{ui:Einstellungen}} › {{ui:CadCraft}} › {{ui:Assistenten}} › {{ui:Aktivität}} listet jeden Aufruf: wann, welches Werkzeug, erledigt oder abgelehnt, und den Rückgängig-Schritt, den er erzeugt hat. {{ui:Protokoll speichern}} behält eine Kopie.

## Was ein Assistent anfordern kann

| Werkzeug | Berechtigung | Was es tut |
|---|---|---|
| `app_info`, `drawing_describe`, `view_describe` | Lesen | Name, Einheiten, Layer, Blöcke und Blätter der Zeichnung; was auf dem Bildschirm zu sehen ist |
| `files_list`, `drawing_open` | Lesen | Studio: die Dateien in Ihren Ordnern; eine davon in diesem Fenster öffnen |
| `objects_list`, `object_get`, `selection_get` | Lesen | Objekte mit ihrer Geometrie, Länge und Fläche (oder nur ihre Anzahl, nach Typ und Layer); die Auswahl |
| `drawing_check` | Lesen | Regeln wie erlaubte Layer, nichts auf Layer 0, Farben nach Layer, Texthöhen |
| `view_screenshot` | Lesen | Ein Bild der Zeichnung, wie sie angezeigt wird |
| `command_run` | Bearbeiten | Tippt in die Befehlszeile: `LINE 0,0 @100,0 @0,50 ` wird so gelesen, wie Sie es eingeben würden (ein Leerzeichen beendet eine Antwort), oder eine Liste mit je einer Antwort. Er kann einen Befehl offen lassen und ihn beim nächsten Aufruf fortsetzen |
| `script_run` | Bearbeiten | Ein Skript (`.scr`) oder eine LISP-Datei, so wie {{ui:APPLOAD}} sie lädt |
| `block_insert` | Bearbeiten | Setzt einen Block mit seinen Attributwerten in einem Schritt |
| `selection_set`, `undo` | Bearbeiten | Wählt Objekte für den nächsten Befehl; macht seine eigenen Schritte rückgängig |
| `drawing_save` | Speichern | Das eigene {{ui:Speichern}} von CadCraft oder {{ui:Speichern unter}} in einen Ihrer Ordner |
| `drawing_plot` | Exportieren | Eine PDF- oder SVG-Datei eines Blatts oder des Modells, in einem Maßstab oder eingepasst (PDF-Unterlagen werden auf diesem Weg noch nicht gedruckt) |

Während ein Assistent einen Befehl ausführt, stellt CadCraft seine Fragen in der Befehlszeile statt in einem Dialog (zum Beispiel, ob eine ganze Zeichnung oder nur ein Block eingefügt werden soll), damit der Assistent sie beantworten kann. Die Bibliothek und Suchen brauchen weiterhin Sie; dem Assistenten wird gesagt, Sie zu fragen.

## Mit Dateien arbeiten, ohne CadCraft zu öffnen

Der MCP-Server von CadCraft (`cadcraft-mcp`) und die Befehlszeile (`cadcraft`) führen den eigenen Zeichnungscode von CadCraft in Node.js aus, ohne Fenster. Sie brauchen Node.js 20 oder neuer.

- **Der MCP-Server** arbeitet nur innerhalb der Ordner, die Sie nennen, und nur mit den Berechtigungen, die Sie ihm geben: `npx @getcadcraft/mcp --root ~/Zeichnungen --allow read,edit`. Ohne `--root` kann er keine Datei öffnen; ohne `--allow` kann er nur lesen. Er kann außerdem IFC-Modelle, Mengenermittlungen und die Markups in PDF-Sets lesen.
- **Die Befehlszeile** ist für Ihre eigenen Skripte: `cadcraft info plan.dwg`, `cadcraft run cleanup.scr plan.dwg -o plan-clean.dwg`, `cadcraft convert plan.dwg plan.dxf`, `cadcraft plot plan.dwg plan.pdf --all`, `cadcraft plot plan.dwg plan.svg`, `cadcraft check plan.dwg --rules rules.json`. Mehrere Dateien auf einmal: `cadcraft convert *.dwg out --to dxf`, `cadcraft plot *.dwg pdfs --to pdf`, `cadcraft check *.dwg --rules rules.json`. Fügen Sie `--json` hinzu für eine Ausgabe, die ein Programm lesen kann.

:::note
Wenn `npx @getcadcraft/mcp` sagt, das Paket sei nicht gefunden, ist es noch nicht veröffentlicht. Neuigkeiten auf getcadcraft.com sagen Ihnen Bescheid.
:::

## Auf einem Server ohne Anzeige

Studio kann auf einem Linux-Computer ohne Bildschirm laufen: `cadcraft-studio --headless --root ~/drawings --allow read,edit,save,export`. Die Einstellungen müssen nicht geöffnet werden, und kein Ordner muss gewählt werden: Die Apps schalten sich selbst ein. Ihr Assistent öffnet CadCraft mit `studio_apps_open`, öffnet eine DWG- oder DXF-Datei aus dem Ordner `--root` (`drawing_open`), liest und prüft sie, führt Befehle aus (`command_run`) und speichert sie zurück in diesen Ordner. Er kann nur diesen Ordner erreichen und nur, was `--allow` nennt. Die vollständigen Schritte, die Befehlszeile und wie ein Assistent sich verbindet, stehen in der Hilfe von Studio: **Studio auf einem Server ohne Anzeige betreiben** (auf dem Startfenster von Studio drücken Sie {{key:F1}}).

## Wenn etwas nicht funktioniert

- **Der Assistent sieht keine CadCraft-Werkzeuge:** Prüfen Sie, ob der Schalter in diesem Fenster eingeschaltet ist und das Fenster in Studio geöffnet ist.
- **„needs the edit permission“:** Setzen Sie unter {{ui:Assistenten}} das Häkchen bei **Bearbeiten** und fragen Sie erneut.
- **„outside the folders assistants may use“:** Fügen Sie diesen Ordner unter {{ui:Assistenten}} › {{ui:Ordner, die er verwenden darf}} hinzu, oder bitten Sie den Assistenten, eine Datei in einem Ordner zu verwenden, den Sie schon hinzugefügt haben.
- **Fehler „401“ oder „token“:** Das Token hat sich geändert (Studio wurde neu gestartet, oder {{ui:Neues Token}}). Kopieren Sie das neue in die Einstellungen des Assistenten.
- **Seine Änderung war falsch:** Drücken Sie {{key:Mod+Z}}. Ein Druck nimmt eine ganze Aktion des Assistenten zurück.

## Mit dem beginnen, was er kann, und lange Aufgaben

Bevor er beginnt, kann ein über Studio verbundener Assistent eine Übersicht anfordern: welche Apps geöffnet sind und Assistenten annehmen, was Sie in jeder erlaubt haben, was die Werkzeuge jeder App lesen, ändern, speichern oder exportieren können (eine Zeile zu jedem), welche davon nur prüfen, die Einheiten, mit denen die App arbeitet, die fertigen Abläufe, die dazugehören, und welche Werkzeuge zusammengehören (zum Beispiel: eine Änderung zuerst als Vorschau probieren, dann prüfen). Sie wird aus dem erstellt, was die Apps und Ihre erlaubten Erweiterungen im Moment anbieten, und ist deshalb nie veraltet.

Der Assistent erfährt auch, wenn sich diese Übersicht ändert. Wenn Sie eine App öffnen, Assistenten ein- oder ausschalten, die Berechtigungen ändern oder Werkzeuge einer Erweiterung erlauben oder zurücknehmen, wird ein Assistent, der über den Verbindungsbefehl von Studio verbunden ist, innerhalb weniger Sekunden benachrichtigt und fragt die neue Übersicht selbst ab. Einer, der sich über Adresse und Token verbindet, sieht die Änderung beim nächsten Abfragen.

Lange Aufgaben zeigen ihren Fortschritt und können gestoppt werden. Gibt ein Assistent das Warten auf einen langen Aufruf auf, hört auch Studio auf zu warten und sagt der App, sie soll anhalten. Eine Änderung, die schon gemacht wird, wird fertiggestellt, nie halb gelassen, sodass sie weiterhin ein Schritt ist, den Sie rückgängig machen können. Die Fortschrittsmeldungen erreichen Assistenten, die über den Befehlszeilen-Server laufen; über Studio noch nicht.

## Siehe auch

- [Rezepte für KI-Assistenten](common:assistants-recipes): ausgearbeitete Beispiele, jedes mit den Werkzeugen, die es aufruft.
