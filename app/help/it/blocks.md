---
title: Creare e inserire blocchi
summary: Trasforma una porta disegnata in un blocco, inseriscila di nuovo in altre posizioni, scale e angoli, e ripulisci i blocchi inutilizzati.
keywords: blocco, bmake, insert, ddinsert, simbolo, purge, explode, ridefinisci, punto base, riferimento, conteggio, bcount, abaco, csv, attributi, estrazione dati
from: 485e52c9
---

## Cosa si realizza

Un simbolo di porta reso un blocco chiamato `DOOR-900`, poi inserito tre volte: come disegnato, ruotato di 90 gradi e specchiato.

Un blocco è un gruppo di oggetti con un nome. Lo si disegna una volta; ogni posto in cui lo si usa è un **riferimento a blocco** che punta all'unica definizione. La sezione {{ui:Blocchi}} nel pannello sinistro elenca i blocchi del disegno e quante volte ciascuno è usato.

## Disegnare la porta

1. Digitare `L` e premere {{key:Enter}}.
2. Digitare `0,0` e premere {{key:Enter}}.
3. Digitare `@0,900` e premere {{key:Enter}}, poi premere di nuovo {{key:Enter}}. Questa è l'anta della porta.
4. Digitare `A` e premere {{key:Enter}}.
5. Digitare `C` e premere {{key:Enter}} per indicare prima il centro.
6. Digitare `0,0` e premere {{key:Enter}} per il centro.
7. Digitare `900,0` e premere {{key:Enter}} per il punto iniziale.
8. Digitare `0,900` e premere {{key:Enter}} per il punto finale. Questo è l'arco di apertura.
9. Fare clic su {{ui:Estensione}}.

Gli archi vanno in senso antiorario dal punto iniziale al punto finale.

## Creare il blocco

1. Digitare `B` e premere {{key:Enter}}, oppure fare clic su {{ui:Crea}} nel gruppo Blocchi.
2. Alla richiesta `Specificare nome blocco`, digitare `DOOR-900` e premere {{key:Enter}}.
3. Alla richiesta `Specificare il punto base di inserimento`, digitare `0,0` e premere {{key:Enter}}. È il cardine: il punto che si posa dove si colloca il blocco.
4. Alla richiesta `Selezionare oggetti`, trascinare una finestra attorno all'anta e all'arco.
5. Premere {{key:Enter}}.

La cronologia riporta `Blocco "DOOR-900" creato da 2 oggetti, sostituiti da un unico riferimento.` Il pannello {{ui:Blocchi}} elenca DOOR-900 con `1×` accanto: un riferimento. Fare clic sulla porta: ora si seleziona come un solo oggetto, un "Riferimento a blocco".

:::tip
È possibile selezionare prima gli oggetti e poi digitare `B`. CadCraft chiede comunque il nome e il punto base, poi usa la selezione.
:::

## Inserire il blocco

1. Digitare `I` e premere {{key:Enter}}, oppure fare clic su {{ui:Inserisci}} accanto a DOOR-900 nel pannello {{ui:Blocchi}}.
2. Alla richiesta `Specificare nome blocco o [File/Libreria] <DOOR-900>`, premere {{key:Enter}}. (Il pulsante {{ui:Inserisci}} del pannello compila il nome per l'utente.)
3. La porta segue il mirino. Fare clic dove deve andare il cardine.

Compare una seconda porta.

## Inserire ruotato o scalato

1. Digitare `I` e premere {{key:Enter}}, poi premere {{key:Enter}} per accettare il nome.
2. Alla richiesta `Specificare il punto di inserimento [Scala/Ruota (R)]`, digitare `R` e premere {{key:Enter}}.
3. Digitare `90` e premere {{key:Enter}}. L'anteprima ruota.
4. Fare clic per collocarlo.

Digitare `S` invece per impostare un fattore di scala; vale per entrambe le direzioni. Scala e rotazione vengono ricordate per il prossimo inserimento. Per specchiare una porta, inserirla e poi usare {{cmd:MIRROR}} sul riferimento.

## Modificare un blocco inserito

Selezionare un riferimento a blocco. Nel pannello destro si possono cambiare {{ui:X}}, {{ui:Y}}, {{ui:Scala X}}, {{ui:Scala Y}} e {{ui:Rotazione}}. Una {{ui:Scala X}} negativa lo ribalta.

Per modificare un blocco dove si trova, con il resto del disegno attenuato, mostrato o nascosto a scelta, vedere [Modificare un cartiglio dove si trova](topic:attributes#edit-a-title-block-where-it-is-refedit) e [Attenuare o nascondere il resto della tavola](topic:sheets-and-viewports#fade-or-hide-the-rest-of-the-sheet).

## Ridefinire un blocco

Per cambiare tutte le porte in una volta, creare un blocco con lo stesso nome:

1. Disegnare la nuova versione della porta.
2. Digitare `B` e premere {{key:Enter}}, e digitare `DOOR-900`.
3. Alla richiesta `Il blocco "DOOR-900" esiste già. Ridefinirlo?`, digitare `Y` e premere {{key:Enter}}.
4. Indicare il punto base e selezionare i nuovi oggetti, come prima.

Ogni riferimento a DOOR-900 ora mostra la nuova versione.

Oppure modificare il blocco stesso: {{ui:Blocchi}} › {{ui:Altro}} › {{ui:Modifica blocco}} ({{cmd:BEDIT}}) lo apre da solo, e {{ui:Salva blocco}} lo riporta indietro. Vedi [Attributi dei blocchi](topic:attributes#change-a-block-the-block-editor).

## Contare i blocchi ed esportare un abaco

Digitare {{cmd:COUNT}} (oppure {{ui:Blocchi}} › {{ui:Altro}} › {{ui:Conta blocchi}}), poi:

- fare clic su una porta: tutte le porte di questo spazio vengono selezionate, e la cronologia dice quante ce ne sono qui e in tutto il disegno;
- oppure premere {{key:Enter}}: la cronologia elenca ogni blocco con il suo conteggio, prima i più frequenti;
- oppure digitare `E`, poi `C` per un CSV dei conteggi (nel modello, sulle tavole, in totale) oppure `A` per una riga per riferimento con il suo layer, la posizione, la rotazione e ogni valore di attributo: un abaco che si può aprire in un foglio di calcolo.

I blocchi senza nome (quote, tabelle) e i riferimenti dentro altri blocchi non vengono contati. Le celle che iniziano come una formula (`=`, `+`, `-`, `@`) ricevono un `'` iniziale, così il foglio di calcolo le mostra come testo.

## Quando un clic seleziona un intero disegno

Un disegno entrato come un unico blocco, per esempio un DWG importato, si seleziona come un solo oggetto: un clic in un punto qualsiasi lo prende per intero. La riga di stato spiega perché ("Un blocco: i suoi oggetti si selezionano come uno. Scomponi (X) lo separa."), e il pannello destro mostra una nota sotto la sua intestazione: "Questo è un blocco (nome): più oggetti che si selezionano e si spostano come uno. Scomponi lo separa nei suoi oggetti singoli." con un pulsante {{ui:Scomponi}}. Premerlo, oppure digitare {{cmd:EXPLODE}}, e un clic sceglie poi un oggetto. È un passo di annullamento.

Gli oggetti in un gruppo con nome si selezionano insieme nello stesso modo. La riga di stato indica quanti oggetti sono stati scelti e in quale gruppo ("N oggetti selezionati, nel gruppo nome. UNGROUP lo scompone."), e la nota del pannello dice "Questi oggetti sono in un gruppo (nome), quindi un clic li seleziona tutti." con un pulsante {{ui:Scomponi gruppo}}. {{ui:Scomponi gruppo}} o {{cmd:UNGROUP}} scompone il gruppo (un passo di annullamento) e un clic sceglie poi un oggetto. {{cmd:EXPLODE}} su oggetti raggruppati risponde che sono in un gruppo, non in un blocco, e rimanda a {{cmd:UNGROUP}}; {{cmd:PICKSTYLE}} impostato su `0` permette a un clic di scegliere un oggetto senza scomporre il gruppo.

## Scomporre ed eliminare i blocchi inutilizzati

- {{cmd:EXPLODE}} (`X`) riporta un riferimento a blocco selezionato in oggetti separati. La definizione resta.
- {{cmd:PURGE}} (`PU`) rimuove le definizioni di blocchi che nulla usa più. La cronologia indica quante ne ha rimosse.

## Nomi dei blocchi

Un nome può arrivare a 255 caratteri e può contenere spazi, ma non può iniziare con un asterisco, né contenere `<` `>` `/` `\` `"` `:` `;` `?` `*` `|` `=` o un apice inverso. Quando si salva in DXF R12, i nomi vengono scritti in maiuscolo, i caratteri diversi da lettere, cifre, `$`, `_` e `-` diventano `_`, e i nomi vengono troncati a 31 caratteri; la cronologia indica quanti sono cambiati. I nomi brevi in maiuscolo, con cifre e trattini, come `DOOR-900`, restano invariati. Un DWG salvato conserva i nomi come sono stati digitati, maiuscole e minuscole; cambiano solo i caratteri che il DWG non ammette (un `|` diventa `$0$`, gli altri diventano `_`).

## Scrivere un blocco o degli oggetti in un file a sé

Digitare `W` ({{cmd:WBLOCK}}) e scegliere **Oggetti**, **Blocco** oppure **Intero disegno**. Il risultato è un nuovo DWG o DXF che contiene solo i layer, gli stili e i blocchi che usa, con il proprio punto base come origine. Per gli oggetti, si possono conservarli, trasformarli in un blocco oppure eliminarli da questo disegno.

## Anche un codice QR è un blocco

{{cmd:QRCODE}} inserisce un codice QR come riferimento a blocco di forme piene sul layer corrente: selezionarlo ed eseguire di nuovo `QRCODE` per cambiarne il testo, oppure {{cmd:EXPLODE}} per ridurlo a forme semplici. Vedi [QRCODE](topic:commands).

## Errori comuni

- **Il blocco è finito lontano dal mirino.** Il punto base non era sugli oggetti. Ricreare il blocco con il punto base su un angolo o un cardine.
- **"Nessun oggetto selezionato; nulla creato."** Si è premuto {{key:Enter}} prima di selezionare qualcosa.
- **"Questo disegno non ha ancora blocchi: F inserisce un blocco da un file, L dalla libreria (oppure creane uno con BLOCK)."** Digitare `F` per portare un blocco da un altro disegno, oppure `L` per la libreria. Vedi [Inserire da un file o dalla libreria](topic:insert-from-file-and-library).
- **"Un viewport non può andare in un blocco."** Escludere i riquadri dei viewport dalla selezione.
