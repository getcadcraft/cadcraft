---
title: Eine Zeichnung an einen Laser senden
summary: Das Laser-Panel öffnen, festlegen, was jeder Layer tut (schneiden, ritzen, gravieren, füllen, Bild), die Bewegungen des Kopfs in der Vorschau ansehen, G-Code im Laser-Modus für GRBL speichern oder aus dem Browser senden, nachdem der Auftrag umrahmt wurde.
keywords: Anlaufstrecke, Auslaufstrecke, Durchstich, Überschnitt, Perforation, Startpunkt, Schnittrichtung, Laser, Lasercutter, Laser-Gravur, GRBL, G-Code, gcode, gravieren, füllen, Dithering, Bildgravur, ritzen, schneiden, Web Serial, Auftrag umrahmen, Leistung, Geschwindigkeit, Durchgänge, LASER, LASERCUT, CNC
from: b2254f8d
---

Das Panel {{ui:Laser}} verwandelt die Layer einer Zeichnung in ein Programm für einen Laser, der GRBL ausführt (die meisten Hobby- und Kleinwerkstatt-Diodenlaser und CO2-Steuerungen). Geben Sie `LASER` (oder `LASERCUT`) ein und drücken Sie {{key:Enter}}, oder wählen Sie {{ui:Laser…}} im Menü {{ui:Mehr}} der Gruppe {{ui:Ansicht}}. In den Band-Stilen steht es im Menü {{ui:Datei}} und neben {{ui:Plotten}}. Das Panel öffnet sich über der Zeichnung und bleibt offen, während Sie zeichnen: Die Vorschau folgt jeder Änderung.

:::warning
Testen Sie jede Einstellung zuerst an Abfallmaterial, tragen Sie eine Schutzbrille, die zu Ihrem Laser passt, halten Sie den Deckel geschlossen, wo es einen gibt, und lassen Sie einen laufenden Laser nie allein. Die Zahlen, mit denen ein Layer startet, sind Platzhalter, keine Empfehlungen für ein Material.
:::

## Was gesendet wird

Das Panel liest das Modell (nicht die Blätter), auf Layern, die eingeschaltet und aufgetaut sind:

- Linien, Bögen, Kreise, Polylinien (Bogensegmente bleiben Bögen), Ellipsen und Splines. Eine Form, die dort endet, wo sie beginnt, gilt als geschlossen.
- Blöcke werden aufgelöst: Ein Objekt auf Layer 0 innerhalb eines Blocks geht mit dem Layer der Blockreferenz.
- Eine Schraffur sendet ihre Begrenzung, daher wird ein schraffiertes Logo auf einem Layer **Füllen** gefüllt.
- Ein Bild (`IMAGEATTACH`) wird auf einem Layer graviert, der auf **Bild gravieren** steht, wenn es gerade liegt (nicht gedreht oder schräg) und seine Datei in CadCraft geöffnet ist.
- Text, Bemaßungen, Führungslinien, Punkte und Konstruktionslinien werden nicht gesendet; das Panel sagt, wie viele es ausgelassen hat. Um Text zu brennen, zeichnen Sie die Buchstaben als Formen oder schraffieren Sie sie.

Größen gehen in Millimetern aus den Einheiten der Zeichnung (`UNITS`) hinaus: Eine Zeichnung in Zoll wird mit 25,4 multipliziert. Eine Zeichnung ohne eingestellte Einheiten wird als eine Einheit zu einem Millimeter gesendet. Setzen Sie das Häkchen bei {{ui:Nur die gewählten Objekte}}, um einen Teil der Zeichnung zu senden.

## Festlegen, was jeder Layer tut

Jeder Layer mit etwas darauf ist eine Zeile. {{ui:Tut}} stellt ihn auf **Schneiden**, **Ritzen**, **Linien gravieren**, **Formen füllen**, **Bild gravieren** oder **Nicht gesendet**, mit einem {{ui:Leistung %}}, einer {{ui:Geschwindigkeit mm/min}} und einer Anzahl {{ui:Durchgänge}}. Jede Änderung ist ein Rückgängig-Schritt und wird in der Zeichnung gespeichert: DWG (jede Version, die CadCraft speichert) und DXF behalten die Einstellungen, sodass die Zeichnung beim nächsten Mal mit ihnen öffnet. Andere Programme öffnen die Datei wie bisher; sie sehen einen ungenutzten Block namens CADCRAFT_LASER (dort zu bereinigen entfernt die Einstellungen).

- **Füllen** brennt das Innere geschlossener Formen in Linien, im Abstand {{ui:Linienabstand}}, unter einem {{ui:Winkel}}, in beide Richtungen oder eine, mit einer Überfahrt, damit der Kopf auf Geschwindigkeit ist, wenn der Laser angeht; Kreuzschraffur fügt einen zweiten Durchgang unter 90° hinzu. Eine Form mit einem Loch bleibt am Loch offen.
- **Bild gravieren** verwandelt ein Bild in Punkte (Floyd–Steinberg, Atkinson, geordnet oder einfaches Schwarzweiß mit einer Schwelle) oder mit *Graustufen* in eine variable Leistung.
- Reihenfolge: zuerst Bilder und Füllungen, dann Linien gravieren, dann Ritzungen, dann Schnitte, damit sich ein ausgeschnittenes Teil nicht bewegt, während es graviert wird. Innerhalb eines Layers laufen die Pfade **innen zuerst** (ein Loch vor der Platte, in der es liegt), immer zum nächsten.

## Was funktioniert hat behalten: meine Einstellungen

Wenn Sie Zahlen gefunden haben, die funktionieren, behalten Sie sie unter einem Namen. In der Zeile eines Layers fragt {{ui:Speichern unter…}} nach einem Namen und einer Notiz und behält den Modus, die Leistung, die Geschwindigkeit und die Durchgänge dieses Layers (bei Füll- und Bildlayern auch den Linienabstand, den Winkel, die Überfahrt und die Richtung). Die Liste {{ui:Meine Einstellungen}} in jeder Zeile bietet sie dann an; wenn Sie eine wählen, kopiert sie ihre Zahlen in diesen Layer, als ein Rückgängig-Schritt. Die Einträge, die zur Art des Layers passen, stehen zuerst.

- Die App liefert keine Werte mit: Die Liste gehört Ihnen und ist anfangs leer. Testen Sie an Abfallmaterial und notieren Sie, was funktioniert.
- {{ui:Meine Einstellungen…}} unter der Tabelle benennt einen Eintrag um, bearbeitet seine Notiz, löscht ihn und exportiert oder importiert die Liste als Datei. Beim Importieren eines Namens, der schon existiert, wird gefragt, ob beide behalten werden sollen (der neue erhält „(2)“) oder ob er ersetzt wird.
- Die Liste wird in diesem Browser gehalten, für jede Zeichnung und für CadCraft und PartCraft hier beide. Sie wird nicht in einer Zeichnung gespeichert: Eine Zeichnung behält ihre eigenen Layer-Nummern, damit sie auf einem anderen Computer gleich öffnet. Bringen Sie die Liste mit Export und Import auf einen anderen Computer.
- Noch nicht versucht: die Fenster von CadCraft Studio und ein echter Laser.

## Zahlen für ein neues Material finden: Testraster

Ein neues Blatt und keine Zahlen? Drücken Sie unter den Layern {{ui:Testraster…}}. Das Panel erstellt ein kleines beschriftetes Raster, das Sie auf Abfall brennen. Ihre Zeichnung und ihre Layer werden nicht berührt: Vorschau, {{ui:G-Code speichern…}}, {{ui:Auftrag umrahmen}} und {{ui:Auftrag senden}} arbeiten alle mit dem Raster, solange der Block offen ist, und {{ui:Testraster schließen}} holt den Auftrag Ihrer Zeichnung zurück. Senden bleibt aus, bis der Kopf dieses Raster umrahmt hat, wie bei jedem Auftrag. Die App liefert keine Materialwerte mit: Jeder Bereich beginnt leer, und Sie tippen ihn ein. Eine Leistung über 100 % oder mehr als 20 Zeilen oder Spalten wird begrenzt, und das Panel sagt es. Der Block zeigt die Größe, die das Raster auf dem Tisch einnimmt, und warnt, wenn es größer ist als der Tisch, den Sie unter {{ui:Maschine}} eingegeben haben.

- **Leistung und Geschwindigkeit**: Zeilen verändern die Leistung, Spalten die Geschwindigkeit (oder die Zahl der Durchgänge). Jedes Feld wird geschnitten, geritzt oder gefüllt, und die Zahlen neben den Zeilen und Spalten werden als Striche mit der Beschriftungsleistung und -geschwindigkeit gebrannt (sie beginnen beim niedrigsten Ihrer Bereiche). Sehen Sie sich das Raster an, wählen Sie das Feld, das funktioniert hat, und tippen Sie seine Zeile und Spalte in {{ui:Ein Feld als meine Einstellung speichern}}, um es unter Meine Einstellungen zu behalten.
- **Linienabstand**: gefüllte Felder bei einer Leistung und Geschwindigkeit, vom engsten bis zum weitesten Abstand. Wählen Sie den weitesten, der noch gleichmäßig füllt.
- **Schnittbreite (Kerf)**: ein Streifen mit Schlitzen gestufter Breite um eine Nennbreite und ein Streifen mit Laschen der Nennbreite, beide nummeriert. Schneiden Sie beide aus und finden Sie den Schlitz, in den eine Lasche genau passt: Die Schnittbreite ist ungefähr (Nennbreite − Breite dieses Schlitzes) ÷ 2 für diese Einstellungen. Das misst nur die Schnittbreite; es verschiebt keinen Pfad.
- **Fokus**: nummerierte parallele Linien bei einer Leistung und Geschwindigkeit. Der Kopf hält vor jeder Linie an (`M0`): Bewegen Sie ihn von Hand auf eine neue Höhe, setzen Sie an der Steuerung fort, und die dünnste, schärfste Linie zeigt den besten Fokus. Bei einer Maschine mit Z-Achse kann das Raster die Höhe stattdessen selbst schrittweise ändern (siehe [Eine Maschine mit Z-Achse](topic:laser-cutting#a-machine-with-a-z-axis)).

Noch nicht versucht: eine echte Maschine und die Fenster von CadCraft Studio.

## Einen QR-Code gravieren

Zeichnen Sie ihn mit {{cmd:QRCODE}} (siehe [QRCODE](topic:commands)), lassen Sie **Kontur** aus und stellen Sie den Layer des Codes im Panel {{ui:Laser}} auf **Formen füllen**: Die Vorschau zeigt die Zeilen des Codes, ein Linien-Durchgang je Zeile von Quadraten. Geben Sie dem Code eine Größe oder ein Modul, das Sie getestet haben: Ein kleiner Code lässt sich nach dem Brennen vielleicht nicht scannen, und das wurde hier nicht mit einem Telefon getestet. Legen Sie den Code auf einen eigenen Layer, damit die anderen Layer ihre Einstellungen behalten.

## Mehrere Arbeitsgänge auf einem Layer

Ein Layer kann mehr als einen Arbeitsgang auf seinen eigenen Formen ausführen, zum Beispiel ein Logo füllen und dann darum schneiden, ohne die Formen auf einen zweiten Layer zu kopieren. Drücken Sie unter einem Layer, der auf Schneiden, Ritzen, Linien gravieren oder Formen füllen steht, auf {{ui:Arbeitsgang hinzufügen}}: Eine eingerückte Zeile erscheint mit eigenen Feldern {{ui:Tut}}, {{ui:Leistung %}}, {{ui:Geschwindigkeit mm/min}} und {{ui:Durchgänge}}, den Einstellungen zu diesem Modus und einer eigenen Liste {{ui:Meine Einstellungen}}. Ein Layer kann bis zu drei zusätzliche Arbeitsgänge haben (insgesamt vier). Ein Layer, der auf {{ui:Nicht gesendet}} steht, oder ein Layer {{ui:Bild gravieren}}, kann keine zusätzlichen Arbeitsgänge haben: Stellen Sie einen solchen Layer auf einen dieser Modi um, werden seine zusätzlichen Arbeitsgänge entfernt, und das Panel sagt es; {{ui:Rückgängig}} bringt sie zurück.

- {{ui:Entfernen}} nimmt einen zusätzlichen Arbeitsgang weg. {{ui:Nach oben}} und {{ui:Nach unten}} tauschen einen Arbeitsgang mit seinem Nachbarn (der erste zusätzliche tauscht mit der eigenen Zeile des Layers).
- Die Vorschau zeichnet jeden Arbeitsgang, zum Beispiel die Füllungslinien und den Schnittumriss zusammen, und Zeit und Brennlänge addieren sich.
- Der gespeicherte G-Code hat für jeden eine Kommentarzeile, etwa `; Layer A, Arbeitsgang 2 von 2: Schnitt Leistung 80% Geschwindigkeit 300 x1`, und die Wörter S und F wechseln zwischen ihnen.
- Reihenfolge: Sofern Sie nicht {{ui:Diesen Layer zusammenhalten}} ankreuzen, laufen im ganzen Auftrag weiterhin zuerst die Füllungen, dann das Linienbrennen, dann die Ritzungen, dann die Schnitte, über alle Layer. Mit dem Häkchen laufen alle Arbeitsgänge dieses Layers nacheinander in der Reihenfolge der Zeilen, bevor der nächste Layer kommt; die Gruppe steht dort, wo ihr frühester Modus stünde.
- Anläufe und Enden (unten): Anlaufstrecken, Durchstich, Überschnitt und Perforation werden an jedem Schnitt- oder Ritzarbeitsgang festgelegt; ein Startpunkt oder eine Richtung, die Sie in der Vorschau wählen, gilt für jeden Schnitt- oder Ritzarbeitsgang dieses Layers.
- Ein Füll-Arbeitsgang braucht geschlossene Formen; offene Linien auf dem Layer bleiben den anderen Arbeitsgängen überlassen, und das Panel vermerkt es.

Noch nicht versucht: eine echte Maschine und die Fenster von CadCraft Studio. Nicht umgesetzt: zusätzliche Arbeitsgänge auf einem Bildlayer, ein Schnittbreiten-Versatz für jeden Arbeitsgang.

## Ein Bild nur innerhalb einer Form brennen

Ein Bildlayer kann mit Formen maskiert werden. Zeichnen Sie geschlossene Formen (etwa einen Kreis für einen Untersetzer) auf einem eigenen Layer. Wählen Sie in der Zeile des Bildes unter {{ui:Masken-Layer}} diesen Layer und dann {{ui:Innerhalb der Formen}} oder {{ui:Außerhalb der Formen}}. Nur der gewählte Teil wird gebrannt, und Vorschau, Zeit und der gespeicherte G-Code folgen ihm.

- Eine Form innerhalb einer anderen ist ein Loch, sodass zwei ineinanderliegende Kreise einen Ring ergeben.
- {{ui:Weiche Kante (mm)}} lässt das Brennen über diese Strecke auslaufen (0 bis 20 mm), statt an der Linie zu enden. Eine weiche Kante wird angewendet, bevor das Bild gerastert wird, sodass das Auslaufen als dünner werdende Punkte erscheint.
- Nur geschlossene Formen zählen. Offene Linien auf dem Masken-Layer werden ignoriert, und das Panel sagt, wie viele es sind. Hat der Masken-Layer keine geschlossene Form (oder ist er weg), wird das Bild ganz gebrannt, mit einem Hinweis.
- Der Masken-Layer wird nicht geschnitten, außer Sie geben ihm einen Arbeitsgang (zum Beispiel Schneiden), und dann wird er nach dem Gravieren des Bildes geschnitten.

Noch nicht versucht: eine echte Maschine und die Fenster von CadCraft Studio. Nicht umgesetzt: ein zweites Bild als Maske, die durchsichtigen Teile eines Bildes als Maske.

## Gravurtiefe in Stufen

Ein Graubild, bei dem Dunkel tief bedeutet (eine Münze, eine Karte, ein Gesicht), kann in Stufendurchgängen graviert werden, sodass die dunklen Teile öfter überfahren werden als die hellen. Geben Sie in der Zeile des Bildes unter {{ui:Tiefen-Durchgänge (0 = aus)}} die Anzahl der Stufen ein (2 bis 32). Acht Stufen ergeben acht Brennvorgänge, jeder kleiner als der vorige: Stufe 1 erfasst alles, was nicht weiß ist, und jede spätere Stufe nur den tieferen Teil der vorigen.

- {{ui:Tief wo}} wählt {{ui:Dunkel ist tief}} oder {{ui:Hell ist tief}}.
- {{ui:Leistung, erste Stufe %}} und {{ui:Leistung, letzte Stufe %}} geben die Leistung von Stufe 1 und der letzten Stufe, gleichmäßig dazwischen ansteigend. Gleiche Werte brennen jede Stufe mit derselben Leistung.
- {{ui:Pause zwischen Stufen (s)}} hält den Kopf bei ausgeschaltetem Laser so viele Sekunden zwischen den Stufen an (0 bis 600), etwa um von Hand nachzufokussieren.
- Mit eingeschalteten Tiefen-Durchgängen werden die Bildmethode und die Leistungsstufen nicht verwendet: Jede Stufe ist ein einfacher Brennvorgang. Die {{ui:Durchgänge}} des Layers wiederholen jede Stufe. Eine Maske auf dem Layer gilt für jede Stufe.
- {{ui:Stufe anzeigen}} zeigt alle Stufen übereinander oder nur eine. Der G-Code hat vor jeder Stufe einen Kommentar `; Tiefenstufe k von n`. Eine Stufe ohne etwas zu brennen wird übersprungen, und das Panel sagt es.

**Zum Ausprobieren:** Setzen Sie ein Bild (die Graurampe oder ein Foto) auf seinen eigenen Layer in die Zeichnung, öffnen Sie das Laser-Panel über {{ui:Ansicht}} › {{ui:Mehr}} › {{ui:Laser…}}, warten Sie, bis das Panel das Bild gelesen hat, stellen Sie den Layer auf {{ui:Bild gravieren}}, tippen Sie 4 unter {{ui:Tiefen-Durchgänge (0 = aus)}} und wählen Sie in {{ui:Stufe anzeigen}} Stufe 1, 2, 3 oder 4, um jeden kleineren Brennvorgang zu sehen. Setzen Sie die Tiefen-Durchgänge wieder auf 0, ergibt dies denselben G-Code wie zuvor. Die Tiefeneinstellungen werden mit der Zeichnung gespeichert, und Rückgängig nimmt sie zurück.

Die Zeit ist die Summe der Stufen und der Pausen. Das ist im Labor erprobt. Noch nicht versucht: eine echte Maschine, die Tiefe, die in einem Material erreicht wird, und die Fenster von CadCraft Studio. Nicht umgesetzt: selbständiges Nachfokussieren zwischen den Stufen, ein Tiefenbild aus einem 3D-Modell.

## Wo ein Schnitt beginnt und endet

Unter jedem Layer **Schneiden** oder **Ritzen** liegt eine Zeile {{ui:Anfang und Ende}}, zunächst leer:

- {{ui:Anlauf}} und {{ui:Auslauf}}: **Gerade** oder **Bogen**, mit einer Länge in mm. Eine Anlaufstrecke liegt auf der Abfallseite: außerhalb eines Teils, innerhalb eines Lochs, sodass die Durchstichmarkierung und die Endspitze auf dem Abfall liegen. Ein Bogen ist ein Viertelkreis, der sich glatt an den Umriss anschließt; eine gerade Anlaufstrecke trifft ihn unter 45°. Eine Anlaufstrecke, die eine andere Linie kreuzen oder in das Teil laufen würde (ein zu großer Bogen für ein kleines Loch), wird für diese Form weggelassen, und das Panel sagt, wie viele es sind.
- {{ui:Verzögerung Durchstich (s)}}: Der Kopf hält am Anfang jedes Pfads an, und der Laser bleibt so lange an. Dies wird wieder als `M3`, `G4 P` und das Modus-Wort geschrieben, weil im dynamischen Modus (`M4`) ein stehender Kopf mit Leistung null brennt. Sie addiert die Verzögerung zur Zeitschätzung für jeden Pfad.
- {{ui:Überschnitt (mm)}}: Der Pfad läuft um diese Strecke über seinen Anfang hinaus, bevor der Auslauf kommt, sodass die Verbindung durchbrannt wird.
- {{ui:Perforation: brennen (mm)}} und {{ui:auslassen (mm)}}: Die Linie wird über die erste Länge gebrannt, über die zweite ausgelassen (Laser aus) und so weiter; die letzte Spanne wird gekürzt. Es funktioniert bei offenen und geschlossenen Pfaden. Ein perforierter Umriss hat keine Anlaufstrecken und keinen Überschnitt.

Bei mehreren Durchgängen gelten die Anlaufstrecken und die Durchstich-Verzögerung nur für den ersten Durchgang; spätere Durchgänge beginnen am Umriss.

Um zu wählen, wo ein Umriss beginnt und in welche Richtung er läuft, klicken Sie ihn in der Vorschau mit der rechten Taste an: {{ui:Hier beginnen}}, {{ui:Im Uhrzeigersinn laufen}}, {{ui:Gegen den Uhrzeigersinn laufen}}, {{ui:Wie gezeichnet}} oder {{ui:Diese Form zurücksetzen}}. Ein kleiner violetter Punkt mit einem Pfeil zeigt jeden Start und seine Richtung; Anlaufstrecken werden in dunklerem Grau gezeichnet. {{ui:Alle Starts zurücksetzen}} löscht jede Wahl. Die Wahlen werden mit dem Auftrag gespeichert und über den nächstliegenden Umriss wiedergefunden: Ändern Sie die Zeichnung so, dass ein Start nicht mehr auf einer Form liegt, sagt das Panel, dass er weggelassen wurde. Ein langer Druck auf einem Touchscreen öffnet das Menü noch nicht.

Noch nicht versucht: eine echte Maschine, der Schnittbreiten-Versatz zusammen mit Anlaufstrecken (es gibt keinen Schnittbreiten-Versatz), Haltestege, Anlaufstrecken auf offenen Pfaden, die Fenster von CadCraft Studio und Touchscreens.

## Eine Maschine mit Z-Achse

Bewegt sich der Kopf Ihres Lasers per Motor auf und ab, setzen Sie das Häkchen bei {{ui:Diese Maschine hat eine Z-Achse}} unter {{ui:Maschine}}. Geben Sie den {{ui:Z-Vorschub (mm/min)}} und die {{ui:Niedrigste Z (mm)}} und {{ui:Höchste Z (mm)}} ein, die der Kopf erreichen darf. Dann erscheinen auf jedem Layer (und jedem zusätzlichen Arbeitsgang) zwei Felder:

- {{ui:Fokus-Versatz (mm)}}: die Z, auf der der Layer brennt, einmal, etwa um auf eine dicke Platte zu fokussieren, ohne Unterlagen.
- {{ui:Absenken (mm)}}: Der Kopf fährt um diesen Betrag vor jedem Durchgang nach dem ersten hinunter, sodass ein 6-mm-Sperrholzschnitt in drei Durchgängen mit einem Absenken von 2 auf Z 0, −2 und −4 brennt und der Strahl beim Vertiefen des Schnitts im Fokus bleibt. Unter dem Layer listet das Panel die Z jedes Durchgangs.

Z 0 ist dort, wo Sie den Werknullpunkt auf der Maschine setzen, und eine negative Z liegt tiefer. Die Datei setzt Z nie selbst auf null, und sie bewegt Z nur bei ausgeschaltetem Laser (der Steuerung wird zuerst `M5` gesagt, und der Vorschub des nächsten Brennvorgangs wird erneut geschrieben). Am Ende fährt der Kopf zurück auf Z 0 und dann auf X0 Y0. Würde ein Durchgang außerhalb der niedrigsten oder höchsten Z liegen, die Sie eingegeben haben, nennt das Panel den Layer und den Durchgang, und nichts wird gespeichert oder gesendet, bis Sie es ändern. Das Umrahmen bewegt nie Z.

Mit eingeschalteten Gravurstufen für ein Bild gilt das Absenken für die Durchgänge jeder Stufe. Im {{ui:Testraster…}} bietet das Fokusraster {{ui:Z selbst schrittweise ändern}} mit einem {{ui:Z-Schritt (mm)}}: Linie 1 brennt auf Z 0, Linie 2 um einen Schritt höher, und so weiter, ohne Pause. Probieren Sie es zuerst an Abfall aus. Im Labor erprobt, indem die Datei gelesen wurde; nicht an einer echten Maschine versucht.

## Ein Drehaufsatz

Ein Drehaufsatz dreht ein rundes Werkstück (einen Becher, eine Tasse, einen Stift) unter dem Laser. Er wird dort eingesteckt, wo ein Achsmotor war, daher zählt die Steuerung den Weg auf dieser Achse weiterhin, und die Datei muss mehr oder weniger davon verlangen. Setzen Sie unter {{ui:Maschine}} das Häkchen bei {{ui:Drehaufsatz (Rolle oder Spannfutter)}}, dann kommen die Größen in Ihrer Zeichnung als Größen auf der Oberfläche heraus: Ein Name, der 60 mm hoch gezeichnet ist, ist 60 mm hoch rund um den Becher, nicht gestaucht oder gedehnt.

- {{ui:Art des Aufsatzes}}: Eine {{ui:Rolle}} dreht das Werkstück durch Reibung, sodass sich das Werkstück so schnell bewegt wie die Oberfläche der Rolle, und der {{ui:Rollendurchmesser (mm)}} ist der entscheidende, egal was das Werkstück ist. Ein {{ui:Spannfutter}} hält das Werkstück selbst, daher zählt der {{ui:Werkstückdurchmesser (mm)}}.
- {{ui:Ersetzt Achse}}: die Achse, die der Aufsatz übernommen hat (meist Y). Nur diese Achse wird skaliert.
- {{ui:Millimeter pro Umdrehung (wie die Steuerung zählt)}}: der Weg, den die Steuerung auf dieser Achse für eine volle Umdrehung der Rolle (Rolle) oder des Spannfutters (Spannfutter) erhält. Um ihn zu finden, senden Sie eine kurze Testbewegung auf dieser Achse, notieren Sie, wie weit Sie sie gesendet haben und den Winkel, um den sich das Werkstück gedreht hat, tragen Sie beides in {{ui:Berechnen}} ein und drücken Sie die Schaltfläche: Der Wert wird eingetragen (100 mm gesendet, die 90° drehen, ergeben 400 mm pro Umdrehung).

Die Datei schreibt die Drehachse mal dem Skalierungsfaktor, und sie verlangsamt oder beschleunigt jede Bewegung, damit die Geschwindigkeit auf der Oberfläche die Geschwindigkeit bleibt, die Sie eingegeben haben. Der Kopf der Datei sagt, was verwendet wurde. Ein Testraster läuft durch denselben Schreiber, daher wird es ebenfalls skaliert. Das Panel zeigt den Faktor, die Richtung um das Werkstück und wie viele Millimeter und Grad der Auftrag abdeckt. Ist der Auftrag länger als der Weg um das Werkstück, warnt es (ein voller Streifen ist ein gewollter Auftrag, daher funktionieren Speichern und Senden weiterhin). Bei einer Rolle ist der Werkstückdurchmesser optional und dient nur dieser Prüfung.

Abtastlinien, die entlang der Drehachse laufen, würden den Aufsatz mit Abtastgeschwindigkeit hin und her schwingen lassen: Das Panel sagt es für einen Füll- oder Bildlayer; drehen Sie den Abtastwinkel um 90°. Die Bettlänge auf der Drehachse wird nicht geprüft.

Den Fokus auf einer runden Oberfläche einzustellen ist Ihre Aufgabe, ebenso die Prüfung der eigenen Einstellungen des Aufsatzes in der Steuerung. Probieren Sie alles zuerst an Abfall aus. Nicht versucht: ein echter Drehaufsatz und eine echte Maschine sowie die Fenster von CadCraft Studio. Nicht umgesetzt: die Ausgabe als Winkel auf einer A-Achse, Kegel und ein Drehaufsatz mit einem Plasmaschneider (das Häkchen wird dort nicht angeboten).

## Vorschau, dann speichern

Die Vorschau zeigt, was der Kopf tut: brennende Linien farbig, schnelle Bewegungen grau und ein grüner Kasten um alles, was brennt. Darunter stehen die Größe, die Länge des Brennens und eine Zeitschätzung (ohne Beschleunigung; eine echte Maschine braucht länger). {{ui:G-Code speichern…}} schreibt G-Code im GRBL-Laser-Modus: `$32=1`, `M4` (oder `M3`) mit S-Werten, `G0`- und `G1`-Bewegungen, am Ende `M5`. X0 Y0 ist die untere linke Ecke des Auftrags, sofern Sie nicht den Ursprung der Zeichnung wählen: Setzen Sie dort den Werknullpunkt Ihrer Maschine.

## Aus dem Browser senden

In Chrome und Edge fragt {{ui:Verbinden…}} nach dem USB-Anschluss des Lasers. Es verbindet oder sendet nichts, bis Sie eine Schaltfläche drücken. Drücken Sie zuerst {{ui:Auftrag umrahmen}}: Der Kopf fährt die Box des Auftrags mit ausgeschaltetem Laser ab (oder mit der niedrigen Leistung, die Sie für einen Zeiger eingestellt haben), damit Sie sehen, wo gebrannt wird. Erst dann wird {{ui:Auftrag senden}} eingeschaltet, und es schaltet sich wieder aus, wenn Sie etwas ändern. {{ui:Pause}} hält den Kopf an, {{ui:Stopp}} hält ihn ebenfalls an, setzt die Steuerung zurück (der Laser geht aus) und sendet `M5`. Wo Web Serial fehlt (Firefox, Safari und CadCraft Studio, das es noch nicht hat), bietet das Panel nur das Speichern: Speichern Sie den G-Code und senden Sie ihn mit dem eigenen Programm Ihres Lasers.

Ein Plasmaschneider braucht eine andere Datei (Brenner ein und aus, eine Durchstich-Pause, drei Höhen): siehe [Eine Zeichnung für einen Plasmaschneider speichern](topic:plasma-cutting).

## Noch nicht umgesetzt

Noch nicht umgesetzt: Formate anderer Steuerungen (Ruida, Marlin-Laser, Herstellerdateien), Haltestege, Anlaufstrecken auf offenen Pfaden, Schnittbreiten-Versatz (das Testraster misst die Schnittbreite, es verschiebt keine Pfade), Materialtabellen (die App liefert keine; halten Sie Ihre eigenen unter Meine Einstellungen), Ausgabe als Winkel auf einer A-Achse, Kegel, Kamera-Ausrichtung, Text als Umrisse.
