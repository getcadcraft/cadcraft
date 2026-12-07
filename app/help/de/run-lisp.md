---
title: LISP-Routinen ausführen
summary: Was das LISP von CadCraft ausführt (Funktionen, Eingabeaufforderungen, Befehle, Objekte, Dialoge, vla-Objekte), wie Sie LISP in die Befehlszeile tippen und was noch fehlt.
keywords: lisp, Routine, lsp, dcl, Dialog, Befehl, defun, entget, ssget, vla, vlax, vl, getpoint, Fehler, Kompatibilität, was funktioniert
from: 5b604f8f
---

## Was Sie lernen

Was Sie erwarten können, wenn Sie eine LISP-Routine laden, die für ein anderes CAD-Programm geschrieben wurde: welche Teile in CadCraft laufen und was noch fehlt.

CadCraft hat sein eigenes LISP. Es wurde nach der öffentlichen AutoLISP-Referenz geschrieben, nicht nach dem Programm eines anderen, daher laufen die meisten für AutoCAD geschriebenen Routinen unverändert. Wo etwas fehlt, nennt die Befehlszeile die Funktion, sodass Sie eine Lücke in CadCraft von einem Fehler in der Routine unterscheiden können.

## LISP in die Befehlszeile tippen

Tippen Sie einen Ausdruck, der mit `(` beginnt, und drücken Sie {{key:Enter}}: `(+ 1 2)` gibt `3` aus. `!name` gibt den Wert einer Variablen aus. Ein Ausdruck, der noch nicht geschlossen ist, wartet auf die nächste Zeile.

An einer Eingabeaufforderung beantwortet ein Ausdruck sie: Tippen Sie bei „Radius angeben“ `(* 2 12.5)` für 25.

## Was läuft

- **Die Sprache:** `defun` (mit lokalen Variablen nach `/`), `setq`, `lambda`, `if`, `cond`, `while`, `repeat`, `foreach`, `progn`, `and`, `or`, `quote`, `apply`, `mapcar`, `eval`, `read`, `load` und `*error*` (ein lokales `*error*` funktioniert). Namen unterscheiden nicht zwischen Groß- und Kleinschreibung; ganze Zahlen und Gleitkommazahlen unterscheiden sich, wie Sie erwarten (`(/ 7 2)` ist 3).
- **Eingebaute Funktionen:** Mathematik, Listen (`car`, `cdr` und ihre Familie, `assoc`, `nth`, `member`, `subst`, `append` …), Zeichenketten (`strcat`, `substr`, `strcase`, `wcmatch` …), Umwandlungen (`rtos`, `atof`, `itoa`, `angtos`, `distof`, `cvunit`), Geometrie (`polar`, `distance`, `angle`, `inters`) und Dateien (`open`, `read-line`, `write-line`, `close`, `findfile`).
- **Befehle:** `(defun c:NAME …)` erstellt einen Befehl. `(command …)` und `(command-s …)` steuern die eigenen Befehle von CadCraft, mit `pause` für Ihre Antwort.
- **Eingabeaufforderungen:** `getpoint`, `getcorner`, `getdist`, `getangle`, `getreal`, `getint`, `getstring`, `getkword` mit `initget`-Schlüsselwörtern, `entsel`, `nentsel` und `ssget` (`W`, `C`, `F`, `WP`, `CP`, `P`, `L`, `X`, mit Filterlisten und `-4`-Tests).
- **Objekte als Listen:** `entget`, `entmod`, `entmake` (auch Blöcke), `entdel`, `entlast`, `entnext` (die Attribute einer Blockreferenz folgen danach als ATTRIBs, dann ein SEQEND, sodass Attributroutinen funktionieren), `handent`, Auswahlsätze, `tblsearch` und `tblnext`, `layoutlist`, `regapp`, `getvar` und `setvar` für die Einstellungen, die CadCraft hat.
- **Dialoge:** `.dcl`-Dateien mit `load_dialog`, `new_dialog`, `action_tile`, `set_tile`, `get_tile`, `start_list`, `start_dialog`, `done_dialog`. Schaltflächen, Eingabefelder, Listenfelder, Auswahllisten, Umschalter, Optionsfelder, Zeilen, Spalten und Rahmen werden alle angezeigt. Eine Routine, die ihren Dialog in eine temporäre Datei schreibt, funktioniert ebenfalls.
- **Objekte:** `vl-load-com` (es tut nichts; nichts muss geladen werden), die `vl-`-Listen- und Zeichenkettenfunktionen, `vl-catch-all-apply` sowie `vla-get-…`- / `vla-put-…`-Eigenschaften, `vla-…`-Methoden und `vlax-for` über die Sammlungen Blöcke, Layer und Layouts, den Modellbereich und Blockdefinitionen, mit Varianten und sicheren Feldern.

## Erweiterte Daten

Eine Routine kann eigene Daten an einem Objekt halten, unter ihrem Anwendungsnamen, so wie es die Routinen anderer Programme tun. Dieselben Daten listet {{cmd:XDLIST}} auf, und {{cmd:XDATA}} ändert sie.

- `(regapp "MEINEAPP")` registriert den Namen (es gibt den Namen zurück, oder `nil`, wenn er schon registriert war oder kein brauchbarer Name ist). `(tblsearch "APPID" "MEINEAPP")` sagt, ob ein Name registriert ist.
- `(entget en '("MEINEAPP"))` gibt die Liste des Objekts mit einer Gruppe `-3` zurück, die die Einträge dieser Anwendung enthält: `(-3 ("MEINEAPP" (1000 . "Text") (1040 . 2.5) (1070 . 7) (1010 1.0 2.0 3.0)))`. Die Anwendungsliste kann mehrere Namen und Platzhalter enthalten (`"MEIN*"`, `"*"`). Ohne die Liste gibt es keine Gruppe `-3`, wie bisher.
- `(entmod …)` und `(entmake …)` schreiben eine Gruppe `-3`: Jede Anwendung darin ersetzt ihre eigenen Daten, nicht genannte Anwendungen bleiben, wie sie sind, und eine Anwendung ohne Einträge, `("MEINEAPP")`, entfernt ihre Daten. Eine Anwendung, die nicht registriert ist, Einträge, die nicht zu ihrem Code passen (eine ganze Zahl über 32767, ein Handle, das nicht hexadezimal ist, unausgeglichene `1002`-Klammern), Daten über der Grenze sowie die eigenen Namen von CadCraft und des anderen Programms (CADCRAFT…, ACAD) werden abgelehnt: Die Funktion gibt `nil` zurück, und das Objekt bleibt unverändert.
- `(xdroom en)` gibt an, wie viele Byte erweiterter Daten das Objekt noch aufnehmen kann (16.384 insgesamt). `(xdsize list)` gibt an, wie viele Byte eine Liste belegt, mit oder ohne den Anwendungsnamen davor.
- Die Codes der Einträge sind 1000 Text, 1002 eine Klammer (`"{"` oder `"}"`), 1003 ein Layername, 1005 ein Handle, 1010 bis 1013 ein Punkt, 1040 bis 1042 eine reelle Zahl, 1070 eine ganze Zahl und 1071 eine lange ganze Zahl. Ein Handle bleibt erhalten, solange die Zeichnung offen ist, nicht in einer gespeicherten Datei (Handles werden neu nummeriert): Speichern Sie einen Namen oder einen Schlüssel, wenn die Routine ein Objekt wiederfinden muss.

Die Daten werden mit der Zeichnung in DWG und DXF gespeichert.

## Geprüfte Routinen

Die Tests von CadCraft laufen mit einer Gruppe von Routinen, die für diese Prüfungen geschrieben wurden (Auswahlfilter, Eingabeaufforderungen, Befehle, Objekte, Fehlerbehandlung), und einer beliebten Routine, nach der Leute ausdrücklich gefragt haben: Lee Macs DelBlocks, nach Namen über seinen Dialog und durch Wählen eines Blocks. CadCraft hat außerdem sein eigenes {{cmd:DELBLOCKS}}, daher brauchen Sie dafür keine Routine.

## Beispielroutinen

Routinen zum Laden, Lesen und Ändern, jede mit einem Bild dessen, was sie tut: [github.com/getcadcraft/examples](https://github.com/getcadcraft/examples). BOXAREA zeichnet ein Rechteck und gibt seine Fläche aus, NTAG setzt nummerierte Markierungen, LAYSPLIT verschiebt jedes Objekt auf einen Layer, der nach seiner Art benannt ist, und TIDY bringt eine Zeichnung in Einklang mit einem Büro-Standard. Sie stehen unter Apache-2.0: Kopieren Sie sie in Ihre eigenen Routinen.

## Noch nicht umgesetzt

- `grread` (die Maus selbst verfolgen), Reaktoren (`vlr-…`), Kurvenfunktionen (`vlax-curve-…`), Wörterbücher (`dictsearch`, `dictadd`) und die Funktionen `acet-…` der Express Tools.
- Bilder und Dias in Dialogen werden als leere Rahmen angezeigt.
- Ein anderes Programm ausführen, die Windows-Registrierung und Dateien außerhalb der von Ihnen geladenen: Eine Routine kann eigene temporäre Dateien schreiben und lesen, die bis zum Schließen der Seite bleiben.

Erreicht eine Routine eine dieser Stellen, zeigt die Befehlszeile „keine Funktionsdefinition“ und den Namen und sagt, dass CadCraft ihn noch nicht hat.

## Fehler, die Sie vermeiden sollten

- **Ein Befehl mit demselben Namen wie einer von CadCraft.** Der eigene Befehl von CadCraft bleibt. Führen Sie den der Routine in der Befehlszeile als `(c:NAME)` aus.
- **LISP ausführen, dem Sie nicht trauen.** Eine Routine kann alles in der Zeichnung ändern, aber nichts außerhalb: Sie kann nicht auf Ihre Dateien, andere Seiten oder andere Apps zugreifen.
