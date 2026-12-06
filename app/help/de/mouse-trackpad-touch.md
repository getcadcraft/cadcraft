---
title: Maus, Trackpad und Touch
summary: Wie Sie in CadCraft mit einer Maus mit Rad, einem Mac- oder PC-Trackpad oder einem Touchscreen zoomen, schwenken, mit der rechten Taste klicken und wählen, und was zwischen den Browsern abweicht.
keywords: Trackpad, Touchpad, Magic Mouse, Touch, Tablet, iPad, schwenken, zoomen, Zusammenziehen, Rechtsklick, Zwei-Finger, mittlere Taste, Browser, Chrome, Firefox, Safari, Edge
from: deb90d6e
---

CadCraft ist für eine Maus mit Rad entworfen. Alles funktioniert auch mit einem Trackpad, wenn man sich an ein paar Gewohnheiten gewöhnt. Touchscreens funktionieren zum Wählen, mit Einschränkungen.

## Maus mit Rad

- **Zoomen:** Drehen Sie das Rad. Die Zeichnung zoomt um das Fadenkreuz, zeigen Sie also auf das, was Sie sehen wollen.
- **Schwenken:** Halten Sie das Rad gedrückt und ziehen Sie, oder ziehen Sie mit der rechten Taste.
- **Alles zoomen:** Doppelklicken Sie auf das Rad oder klicken Sie auf {{ui:Alles}}.
- **Zurück zur vorigen Ansicht:** Klicken Sie in der Gruppe Ansicht auf {{ui:Vorherige}} oder geben Sie `Z`, {{key:Enter}}, `P`, {{key:Enter}} ein. Eine Reihe von Radschritten zählt als eine Ansicht, sodass ein {{ui:Vorherige}} sie rückgängig macht. Speichern Sie Ansichten, zu denen Sie zurückkehren, mit {{cmd:NAMEDVIEW}} (`NV`).
- **Eingabe:** Rechtsklick. Das optionale [Markierungsmenü](topic:marking-menu) ändert das nicht: Es öffnet sich mit {{key:Alt+M}} oder dem Befehl {{cmd:MARKMENU}}.

### Das Rad schwenkt, statt zu zoomen

Manche Mäuse scrollen weich: Das Rad sendet viele kleine Schritte, wie zwei Finger auf einem Trackpad. Das ist auf einem Mac häufig, bei einer Maus, deren eigene Software eine weiche Scroll-Einstellung hat, und bei einer Maus mit einer Touchfläche statt eines Rads. CadCraft kann ein solches Rad nicht von einem Trackpad unterscheiden, daher bewegt das Rad die Zeichnung nach oben und unten und zoomt nicht.

So bringen Sie das Zoomen zurück:

1. Öffnen Sie {{ui:Einstellungen}} ({{key:Mod+,}}).
2. Öffnen Sie unter {{ui:Global}} die {{ui:Eingabegeräte}}.
3. Setzen Sie auf der Karte {{ui:Trackpad}} das {{ui:Zwei-Finger-Scrollen}} auf {{ui:Zoomen}}.
4. Zoomt das Rad jetzt in die falsche Richtung, setzen Sie auf derselben Karte das Häkchen bei {{ui:Richtung umkehren}}.

Die Einstellung gilt für jede App. Ein Zwei-Finger-Scrollen auf dem Trackpad zoomt dann ebenfalls; ein Zusammenziehen zoomt wie bisher. Sie können auch das weiche Scrollen in der eigenen Software der Maus ausschalten, dann zoomt das Rad wieder in Schritten.

Das Halten des Rads und Ziehen schwenkt mit jeder der beiden Einstellungen. Tut es das nicht, prüfen Sie in der eigenen Software der Maus, ob die Radtaste auf einen Mittelklick gesetzt ist.

## Trackpad

:::mac
- **Schwenken:** Bewegen Sie zwei Finger auf dem Trackpad in eine beliebige Richtung: Die Zeichnung folgt Ihren Fingern. Sie können auch mit einem gehaltenen Zwei-Finger-Klick ziehen (ein Ziehen mit der rechten Taste).
- **Zoomen:** Ziehen Sie mit zwei Fingern zusammen. Das Zoomen folgt dem Fadenkreuz.
- **Rechtsklick (Enter):** Klicken Sie mit zwei Fingern. Schalten Sie in den **Systemeinstellungen** unter **Trackpad** „Sekundärklick“ ein, falls nichts passiert. Ein Klick mit der Control-Taste zählt in CadCraft eventuell als gewöhnlicher Klick statt als Rechtsklick, daher verwenden Sie den Zwei-Finger-Klick.
- **Zoomen auf einen Bereich:** Klicken Sie in der Gruppe Ansicht auf {{ui:Fenster}} und klicken Sie zwei Ecken an.
:::

:::windows linux
- **Schwenken:** Bewegen Sie zwei Finger auf dem Touchpad in eine beliebige Richtung: Die Zeichnung folgt Ihren Fingern. Sie können auch mit gehaltener rechter Taste ziehen.
- **Zoomen:** Ziehen Sie mit zwei Fingern zusammen. Das Zoomen folgt dem Fadenkreuz.
- **Rechtsklick (Enter):** Klicken Sie mit zwei Fingern oder klicken Sie die untere rechte Ecke des Touchpads, je nach Ihren Touchpad-Einstellungen.
- **Zoomen auf einen Bereich:** Klicken Sie in der Gruppe Ansicht auf {{ui:Fenster}} und klicken Sie zwei Ecken an.
:::

Halten von {{key:Space}} und Ziehen schwenkt in CadCraft **nicht**: {{key:Space}} ist Enter.

Ein Mausrad zoomt weiterhin, Schritt für Schritt. Ein Trackpad, das sein Scrollen in ganzen Schritten sendet, wie ein Rad es tut, zoomt mit einem Zwei-Finger-Scrollen statt zu schwenken: herauszoomen, auf den gewünschten Bereich zeigen und wieder hineinzoomen. Der 3D-Tab behält seine eigenen Trackpad-Bewegungen (siehe [Im 3D-Modell](topic:3d-solids#look-around)).

## Touchscreens und Tablets

CadCraft liest einen Finger als Mausklick:

- Ein Tippen wählt einen Punkt oder ein Objekt oder wählt aus.
- Ein Ziehen eines Fingers auf leerem Raum zieht ein Lasso (nach rechts zuerst ein Fenster, nach links zuerst ein Kreuzfenster; siehe [Lasso-Auswahl](topic:lasso-selection)).
- Bei {{cmd:TRIM}} und {{cmd:EXTEND}} stutzt oder dehnt das Ziehen eines Fingers durch Stücke alle, die es berührt.
- Das Ziehen eines Griffs eines gewählten Objekts verschiebt den Griff (Griffe und das Auswahlfeld sind für einen Finger größer).
- **Zusammenziehen** mit zwei Fingern zoomt um den Punkt zwischen ihnen; das Bewegen zweier Finger gemeinsam **schwenkt**. Ein zweiter Finger bricht ab, was der erste begonnen hat, sodass ein Zusammenziehen nie eine Spur hinterlässt.
- Ein **langer Druck** (etwa eine halbe Sekunde still halten) ist ein Rechtsklick: {{key:Enter}}. Er beendet einen Befehl, schließt eine Auswahl ab oder wiederholt den letzten Befehl.

Unter der Befehlszeile erscheint eine **Tastenreihe**: {{ui:Esc}}, Rückgängig, Wiederholen, die Zeichen, die eine Tablet-Tastatur verbirgt (`@` `,` `<` `'` `"` `-`), {{ui:Fang}}, {{ui:Ortho}}, eine Tastatur-Schaltfläche und ein großes {{ui:Enter}}. Tippen Sie auf die Tastatur-Schaltfläche (oder auf die Befehlszeile), um einen Befehl oder eine Zahl einzugeben.

Es gibt kein Schweben mit dem Zeiger, daher erscheinen Fangmarken nur dort, wo Ihr Finger ist.

:::touch
Sie verwenden einen Touchscreen. Für mehr als einen schnellen Blick machen eine angeschlossene Tastatur und eine Maus oder ein Trackpad CadCraft deutlich einfacher zu bedienen.
:::

## Browser

CadCraft funktioniert gleich in Chrome, Edge, Firefox und Safari, auf Mac, Windows und Linux. Die Unterschiede sind klein:

| Thema | Was Sie wissen sollten |
|---|---|
| Eine DWG öffnen | Große Zeichnungen brauchen in jedem Browser einige Sekunden zum Lesen; die Statuszeile zeigt währenddessen „Lese …“ |
| Downloads | Jeder Browser entscheidet, wohin Downloads gehen und ob er zuerst fragt; siehe [Browser und Computer](common:browsers) |
| Zum Drucken öffnen | Öffnet die PDF in einem neuen Tab. Blockiert der Browser Pop-ups, lädt CadCraft die PDF stattdessen herunter |
| F7 | Firefox bietet vielleicht die Caret-Navigation an; wählen Sie Nein |
| Verlassen mit nicht gespeicherten Änderungen | Jeder Browser zeigt seine eigene Frage „Seite verlassen?“, die CadCraft nicht ändern kann |

:::safari
In Safari kann eine PDF, die mit {{ui:Zum Drucken öffnen}} geöffnet wurde, im Tab angezeigt werden, ohne zu drucken: Verwenden Sie **Ablage**, dann **Drucken**.
:::

:::firefox
Firefox fragt vielleicht bei jedem Download, was zu tun ist. Wählen Sie, die Datei zu speichern, oder ändern Sie das einmal in den Einstellungen von Firefox unter Downloads.
:::
