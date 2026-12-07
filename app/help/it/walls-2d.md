---
title: Disegnare muri, porte e finestre intelligenti in 2D
summary: Disegnare i muri come una polilinea, unirli in modo pulito e inserire porte e finestre, ciascuna con il proprio disegno. Tutto in 2D, senza modello 3D.
keywords: muro, muri, WALL, WA, porta, DOOR, DR, finestra, WINDOW, WN, DELOPENING, OPENING, OPENINGMODE, porta a scomparsa, telaio, montante, sopraluce, davanzale, battente, muro intelligente, pianta, cerniera, apertura
from: 507597c4
---

I muri qui sono oggetti di disegno 2D. Non creano un modello 3D, quindi una pianta resta leggera come un disegno a linee. Per un modello di edificio, usare BimCraft.

## Disegnare i muri

Digitare `WALL` (`WA`), oppure scegliere {{ui:Wall}} nel menu {{ui:More}} del gruppo {{ui:Draw}}, quindi fare clic sui punti come si farebbe per una polilinea. Premere {{key:Enter}} per terminare, oppure digitare `C` per chiudere il perimetro.

- `T` imposta lo spessore.
- `J` stabilisce cosa seguono i clic: l'asse del muro, oppure la sua faccia sinistra o destra.
- `F` imposta il riempimento: nessuno, pieno o tratteggio.

Il muro in fase di disegno mostra la sua lunghezza accanto a sé, nell'anteprima. Quando si sposta un muro con {{cmd:MOVE}}, l'anteprima mostra la distanza libera fino al muro più vicino parallelo a esso; digitare una distanza (per esempio `500`) per spostarsi di quanto indicato nella direzione in cui si trova il puntatore.

Gli angoli si uniscono da soli a spigolo. Un muro che termina entro lo spessore di un altro muro si unisce a T pulita, e i muri che si incrociano restano aperti l'uno verso l'altro. Le unioni sono salvate con i muri. Per rettangoli, poligoni, archi, divisioni, blocchi e il resto, vedere «Forme, tagli, offset e blocchi dei muri 2D».

## Aggiungere porte e finestre

Digitare `DOOR` (`DR`) oppure `WINDOW` (`WN`) e fare clic su un muro. Una porta si apre verso il lato del muro su cui si fa clic. `W` imposta la larghezza, `Y` il tipo e `H` il lato della cerniera. Continuare a fare clic per inserirne altre, e premere {{key:Enter}} per terminare. Le porte possono essere singole, doppie, scorrevoli, a scomparsa o un semplice vano. Le finestre possono essere fisse, a battente o scorrevoli. L'anta di una porta a scomparsa scorre dentro il muro: la tasca è disegnata come un riquadro tratteggiato all'interno del muro e l'anta è piena. Serve spazio nel muro pari alla larghezza della porta, dal lato della cerniera.

## Modificarle

Selezionare un muro per vederne i grip:

- I grip alle estremità allungano il muro. I muri uniti seguono.
- Il grip centrale sposta il muro.
- Un grip su un'apertura la fa scorrere lungo il muro. Scegliere un'apertura (vedi sopra) per vedere solo i suoi grip.
- Le frecce invertono la cerniera e il verso di apertura di una porta.

Proprietà mostra spessore, riempimento e unioni del muro, e una riga che indica quante porte e finestre contiene. `DELOPENING` elimina l'apertura più vicina al punto in cui si fa clic.

## Selezionare una porta o una finestra da sola

Fare clic su una porta o una finestra (stipiti, anta, linea di apertura o davanzale), oppure digitare `OPENING` e fare clic su di essa. Il muro resta selezionato, l'apertura è scelta e Proprietà passa a una pagina dedicata solo a quell'apertura. Fare clic sulla parte piena del muro per tornare alla pagina del muro.

La pagina dell'apertura contiene il suo disegno:

- **Tipo**, **Larghezza** e **Posizione lungo il muro**.
- **Larghezza telaio** e **Profondità telaio**. Un telaio è disegnato come un riquadro su ciascun lato dell'apertura, e l'anta si adatta alla luce netta tra essi. Una profondità di 0 indica l'intero muro.
- **Spessore anta** (porte e finestre a battente). 0 disegna l'anta come una linea.
- **Verso** (da quale estremità è incernierata l'anta), **Lato di apertura**, **Angolo di apertura** in gradi, e **Apertura disegnata come**: un arco, un arco tratteggiato, una linea tratteggiata dalla punta dell'anta chiusa a quella aperta, oppure nessuna.
- Per una porta a scomparsa, se l'anta è fatta scorrere dentro la tasca.
- Per le finestre, **Montanti trasversali** (da 0 a 20, equidistanti), **Sopraluce** (una linea tratteggiata attraverso l'apertura, perché sta sopra il taglio) e **Sporgenza del davanzale** (un davanzale che sporge dal filo del muro sul lato di apertura).
- **Rimuovi questa apertura**.

Con un'apertura selezionata, si vedono i grip alle estremità del muro e quelli dell'apertura (scorrimento lungo il muro, inversione di cerniera e apertura). Tutto è salvato con il muro.

## Allungare un muro

Per impostazione predefinita, le porte e le finestre di un muro mantengono la distanza dall'inizio del muro, quindi lo seguono quando si trascina l'estremità iniziale. Digitare `OPENINGMODE` e scegliere `Stay` perché mantengano la posizione nel disegno: quando si allunga un muro o si digita una nuova lunghezza, le aperture restano dove sono (e restano dentro il muro se questo si accorcia). Un'apertura selezionata insieme al muro si sposta con esso. Spostare, ruotare o scalare un intero muro porta sempre con sé le sue aperture.

`MOVE`, `ROTATE`, `MIRROR`, `SCALE`, `COPY` e `ERASE` funzionano come di consueto. Porte e finestre seguono il loro muro, i muri uniti mantengono le loro unioni, e un solo Annulla riporta tutto indietro.

## In altri programmi

Ogni muro è salvato come un blocco normale, quindi gli altri programmi CAD lo mostrano correttamente e possono spostarlo, ma non possono modificarlo come muro. Le parti tratteggiate (tasca, sopraluce, apertura tratteggiata) sono disegnate con il tipo di linea tratteggiata standard. Le impostazioni di telaio, anta, montante e davanzale sono conservate con il muro per CadCraft. `EXPLODE` trasforma un muro in semplici linee e archi, e così non è più un muro.
