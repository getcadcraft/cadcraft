---
title: Attributi dei blocchi
summary: Vedi e modifica i valori che porta un riferimento a blocco, come un numero elemento o un costruttore, e conservali quando salvi una copia.
keywords: eattedit, attedit, ddatte, battman, attsync, refedit, refclose, cartiglio, modifica sul posto, editor attributi, attdef, definisci attributo, bedit, editor blocchi, bclose, attributo, attributi, attdef, attrib, etichetta, numero elemento, valore, invisibile, costante, blocco, proprietà, elenco, etichetta apparecchiatura
from: dad6d2e0
---

## Cosa sono gli attributi

Un attributo è un valore con nome che viaggia con un riferimento a blocco: il numero elemento dell'etichetta di un'apparecchiatura, il nome dell'etichetta di una stanza, la classe di resistenza al fuoco di una porta. La definizione del blocco stabilisce quali attributi possiede (ciascuno ha un'**etichetta**, una **richiesta**, un **predefinito** e una posizione, dimensione e angolo per il suo testo). Ogni riferimento al blocco porta i propri valori.

Alcuni attributi sono **invisibili**: contengono dati, come un costruttore o un numero di modello, ma non vengono mai disegnati. Alcuni sono **costanti**: uguali per ogni riferimento, fissati dal blocco.

## Da dove provengono gli attributi

- I blocchi nei file DWG e DXF che si aprono conservano i propri attributi, con i valori di ciascun riferimento.
- I blocchi importati con {{cmd:INSERT}} e con l'opzione {{ui:File}} conservano i loro. Vedi [Inserire da un file o dalla libreria](topic:insert-from-file-and-library).
- Gli elementi della libreria entrano come blocchi con attributi: un numero elemento visibile e i dati dell'elemento, invisibili.
- Blocchi creati direttamente: definire prima gli attributi con {{cmd:ATTDEF}} (sotto), poi selezionarli insieme agli altri oggetti quando si crea il blocco.

## Definire gli attributi per i propri blocchi

1. Disegnare le linee del blocco, per esempio un'etichetta di stanza.
2. Scegliere {{ui:Blocchi}} › {{ui:Altro}} › {{ui:Definisci attributo}}, oppure digitare `ATT` e premere {{key:Enter}}.
3. La cronologia mostra le modalità (`Invisibile=No Costante=No Preimpostato=No`). Digitare `I`, `C` o `P` per attivarne una, e premere {{key:Enter}} quando sono corrette. I valori invisibili vengono conservati ma non disegnati; uno costante ha lo stesso valore in ogni riferimento; uno preimpostato non viene chiesto quando si inserisce il blocco.
4. Digitare l'etichetta (per esempio `ROOM_NO`: maiuscole, senza spazi), la richiesta (`Numero stanza`) e un valore predefinito (`101`).
5. Fare clic dove va il valore, e indicare altezza e rotazione. L'etichetta compare sul disegno.
6. Creare il blocco con {{cmd:BLOCK}}, selezionando insieme le linee e le definizioni di attributo. Il riferimento che le sostituisce riceve i valori predefiniti; ogni nuovo {{cmd:INSERT}} li chiede.

Una definizione di attributo selezionata mostra {{ui:Etichetta}}, {{ui:Richiesta}}, {{ui:Predefinito}} e le modalità in {{ui:Proprietà}}.

## Modificare un blocco: l'editor di blocchi

{{ui:Blocchi}} › {{ui:Altro}} › {{ui:Modifica blocco}} ({{cmd:BEDIT}}, `BE`) apre un blocco da solo: digitare il suo nome (oppure selezionare prima un riferimento). Una barra in alto indica quale blocco si sta modificando. Disegnare, cancellare e modificare i suoi oggetti con i comandi soliti, e aggiungere o cambiare le definizioni di attributo. Poi fare clic su {{ui:Salva blocco}} (oppure digitare {{cmd:BCLOSE}} e `S`): ogni riferimento mostra la modifica, e un {{key:Mod+Z}} le annulla tutte. {{ui:Scarta modifiche}} (`BCLOSE`, `D`) lascia il blocco com'era.

Quando si aggiungono, rimuovono o modificano definizioni di attributo, il salvataggio allinea anche ogni riferimento: i valori digitati vengono conservati, un nuovo attributo riceve il suo valore predefinito, uno rimosso scompare, e ciascun attributo torna dove lo pone la definizione. La cronologia indica quanti riferimenti sono stati aggiornati.

## Modificare un cartiglio dove si trova (REFEDIT)

Un cartiglio su una tavola spesso si trova dentro un blocco. Per cambiarne linee o testi senza lasciare la tavola:

1. Selezionare il cartiglio, poi {{ui:Blocchi}} › {{ui:Altro}} › {{ui:Modifica sul posto}} (oppure digitare {{cmd:REFEDIT}}).
2. Il suo contenuto diventa oggetti normali nel punto in cui si trova; tutto il resto non può essere modificato e appare attenuato, a meno che si scelga di mostrarlo o nasconderlo ({{cmd:EDITFADE}}, oppure i pulsanti della barra).
3. Modificare, cancellare o disegnare: i nuovi oggetti diventano parte del blocco.
4. Fare clic su {{ui:Salva il blocco}} nella barra in alto (oppure digitare {{cmd:REFCLOSE}} e `S`). Ogni riferimento mostra la modifica, e un {{key:Mod+Z}} annulla l'intera modifica. {{ui:Scarta}} lascia il blocco com'era.

Un disegno collegato, un blocco dinamico o un riferimento scalato in modo diverso in orizzontale e in verticale non possono essere modificati sul posto: usare {{cmd:BEDIT}} (oppure aprire il disegno collegato).

:::note
Salvare o scartare nell'editor di blocchi prima di salvare il disegno: un file salvato mentre l'editor è aperto contiene il blocco com'era prima.
:::

## Compilare i valori quando si inserisce un blocco

1. Digitare `I` e premere {{key:Enter}}, digitare il nome del blocco e premere {{key:Enter}}.
2. Fare clic dove va.
3. CadCraft chiede ogni valore, per esempio `Inserire Numero elemento (ITEM) <>`. Digitare il valore e premere {{key:Enter}}, oppure premere {{key:Enter}} per mantenere il predefinito mostrato tra parentesi angolari.

I valori che il blocco contrassegna come preimpostati, e quelli costanti, non vengono chiesti. Prendono il loro valore predefinito.

## Vedere e modificare i valori

1. Fare clic su un riferimento a blocco.
2. Nel pannello destro, sotto {{ui:Attributi}}, ogni etichetta ha il proprio valore. Quelli invisibili riportano `nascosto`.
3. Fare clic su un valore, digitare quello nuovo e premere {{key:Enter}}.

Il disegno mostra subito il nuovo valore. Ogni modifica è un passo: {{key:Mod+Z}} la annulla.

**L'editor degli attributi.** Fare doppio clic su un riferimento con attributi (oppure usare {{cmd:EATTEDIT}}): la finestra di dialogo {{ui:Modifica attributi}} elenca ogni etichetta con la sua richiesta e il suo valore. Digitare i nuovi valori; fare clic su una riga per cambiare, solo per questo riferimento, {{ui:Altezza}}, {{ui:Rotazione}}, {{ui:Fattore di larghezza}}, {{ui:Allineamento}}, {{ui:Layer}}, {{ui:Colore}} e {{ui:Invisibile}} di quell'attributo. {{ui:Applica}} mantiene aperta la finestra; {{ui:OK}} applica e chiude. Ogni {{ui:Applica}} o {{ui:OK}} è un passo di annullamento.

**Sulla riga di comando**, {{cmd:ATTEDIT}} chiede ogni valore a turno: digitarne uno nuovo, oppure premere {{key:Enter}} per conservarlo.

## Modificare le definizioni degli attributi (BATTMAN, ATTSYNC)

{{ui:Blocchi}} › {{ui:Altro}} › {{ui:Gestore attributi}} ({{cmd:BATTMAN}}) elenca gli attributi di un blocco: cambiare un'etichetta, una richiesta o un predefinito, spuntare {{ui:Invisibile}}, {{ui:Costante}} o {{ui:Preimpostato}}, e spostarli su o giù (l'ordine in cui vengono chiesti i valori). Con {{ui:Aggiorna i riferimenti (valori mantenuti)}} spuntato, {{ui:Applica}} allinea anche ogni riferimento; un'etichetta rinominata conserva i propri valori. Ogni {{ui:Applica}} è un passo di annullamento.

{{cmd:ATTSYNC}} allinea a mano i riferimenti alle definizioni del loro blocco: `S` sceglie un riferimento, `N` indica un blocco, `A` vale per tutti i blocchi. I valori vengono conservati.

I valori dei campi propri di un elemento della libreria (il suo id, la versione, la licenza e l'attribuzione) sono mostrati ma non modificabili, così che il controllo degli aggiornamenti continui a funzionare. Il suo numero elemento e la quantità si possono modificare.

## Elencarli

Selezionare i riferimenti e digitare `LI` (per {{cmd:LIST}}). La cronologia mostra ogni attributo come `ETICHETTA = valore`, con `(invisibile)` o `(costante)` dove serve.

## Spostare, ruotare e scomporre

- {{cmd:MOVE}}, {{cmd:ROTATE}}, {{cmd:SCALE}} e {{cmd:MIRROR}} conservano i valori; il testo si sposta con il blocco e resta leggibile.
- {{cmd:EXPLODE}} trasforma gli attributi visibili in testo semplice con i loro valori. Quelli invisibili vengono eliminati.

## Salvataggio

Un DWG salvato e un DXF salvato conservano entrambi ogni attributo: le definizioni di ogni blocco (anche quelle invisibili, costanti e preimpostate) e i valori di ogni riferimento. Gli altri programmi CAD li leggono come normali attributi di blocco.

In un DXF R12, un valore più lungo di 255 caratteri viene troncato a 255, e la cronologia lo segnala.

## Errori comuni

- **Un valore non compare sul disegno.** È invisibile, oppure è vuoto. I valori invisibili restano visibili nel pannello destro.
- **Il valore digitato è finito sulla riga di comando.** Fare prima clic nella casella del valore nel pannello destro.
