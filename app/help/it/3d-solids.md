---
title: Modellazione in 3D
summary: Vedi il disegno in 3D nella scheda 3D e crea semplici solidi: estrudi (con angolo di sformo o lungo un percorso), ruota, spingi e tira le facce, crea scatole, cilindri e cunei, unisci, sottrai e interseca, poi sposta, copia, ruota ed elimina, e inserisci sulla tavola viste piane 2D di essi.
keywords: 3d, tre d, solido, solidi, 3dsolid, regione, corpo, acis, sat, sab, solidi da altri programmi, apri disegno 3d, estrudi, ext, rivoluzione, rev, sweep, sformo, percorso, presspull, spingi e tira, push pull, scatola, cilindro, cyl, cuneo, 3dorbit, orbita, vista, vscurrent, stile visivo, ombreggiato, linea nascosta, wireframe, raggi x, xray, iso, prospettiva, parallela, glb, gltf, obj, stl, export3d, stlout, objout, glbout, 3dface, cubo di navigazione, unione, uni, sottrai, su, interseca, in, booleana, combina, unisci solidi, viewbase, flatshot, vista piana, vista 2d, vista del disegno, vista frontale, vista dall'alto, vista laterale, linee nascoste
from: b76c5443
---

## Cosa si realizza

Un perimetro di stanza 1000 × 600 estruso in un blocco alto 400, una faccia tirata verso l'alto e un cilindro accanto, poi il modello salvato con il disegno ed esportato per un visualizzatore 3D o una stampante.

La scheda {{ui:3D}} si trova accanto a {{ui:Modello}} sotto il disegno. Mostra il disegno dello spazio modello disteso a terra con i colori dei suoi layer (i layer spenti o congelati restano nascosti) e i solidi creati. La prima volta che si apre, la vista 3D si carica; poi cambia subito.

## Estrudere una forma

1. Nella scheda {{ui:Modello}}, digitare `REC` e premere {{key:Enter}}. Digitare `0,0`, {{key:Enter}}, `@1000,600`, {{key:Enter}}.
2. Fare clic sulla scheda {{ui:3D}}. La barra degli strumenti mostra il gruppo {{ui:3D}} al posto dei gruppi del disegno.
3. Fare clic su {{ui:Estrudi}} (oppure digitare {{cmd:EXTRUDE}}, `EXT`). Fare clic all'interno del rettangolo, poi premere {{key:Enter}}.
4. Digitare `400` e premere {{key:Enter}}. La cronologia riporta "Estruso 1 solido, alto 400" con il suo volume.

Le polilinee chiuse (archi compresi), i rettangoli, i poligoni, i cerchi e le ellissi si estrudono; linee e polilinee aperte no, e la cronologia ne spiega il motivo. È anche possibile selezionare prima le forme nella scheda {{ui:Modello}} e digitare `EXTRUDE` lì. Invece di digitare l'altezza, si può indicarla con il mouse: il contorno segue il cursore verso l'alto e verso il basso. Un'altezza negativa scende. Digitare `D` alla richiesta dell'altezza per eliminare le forme 2D dopo l'estrusione (`D` di nuovo le mantiene).

Alla richiesta dell'altezza, `T` (Angolo di sformo) chiede un angolo in gradi: i lati si inclinano di quell'angolo, quindi la parte superiore è più piccola (un angolo negativo la rende più grande); un angolo troppo ripido per la forma viene rifiutato. `P` (Percorso) fa scorrere le forme lungo un percorso invece (vedi sotto).

## Rivoluzione e sweep

- {{cmd:REVOLVE}} (`REV`, oppure {{ui:Altro}} › {{ui:Rivoluzione attorno a un asse}}): selezionare forme chiuse, premere {{key:Enter}}, poi fare clic sui due estremi dell'asse (oppure digitare `X` o `Y` per l'asse del disegno passante per 0,0), quindi digitare un angolo oppure premere {{key:Enter}} per un giro completo. La forma ruota attorno all'asse e si alza dal terreno: disegnare metà del contorno di un vaso accanto a una linea, poi ruotarlo attorno alla linea. La forma può toccare l'asse ma non attraversarlo. Un giro completo ha 48 passi.
- {{cmd:SWEEP}} (oppure {{ui:Altro}} › {{ui:Sweep lungo un percorso}}, oppure `P` alla richiesta dell'altezza di EXTRUDE): selezionare forme chiuse (il profilo), premere {{key:Enter}}, poi fare clic sul percorso: una linea, una polilinea, un arco, un cerchio o un'ellisse. Il profilo si alza attraverso il percorso, con il suo centro su di esso, e scorre lungo il percorso; gli angoli sono a spigolo, e un percorso chiuso produce un anello. Un piccolo rettangolo fatto scorrere lungo il perimetro di una stanza crea uno zoccolino; un cerchio lungo una polilinea crea un tubo.

## Spingere e tirare una faccia

1. Fare clic su {{ui:Spinge o tira}} (oppure digitare {{cmd:PRESSPULL}}).
2. Fare clic sulla faccia superiore del blocco.
3. Digitare `100` e premere {{key:Enter}}, oppure spostare il cursore e fare clic. Il blocco è alto 500.

## Scatole, cilindri e cunei

- {{cmd:BOX}}: fare clic oppure digitare due angoli, poi un'altezza.
- {{cmd:CYLINDER}} (`CYL`): il centro, il raggio, poi un'altezza. I cilindri e i cerchi estrusi hanno 48 lati, ombreggiati in modo liscio.
- {{cmd:WEDGE}} (`WE`): due angoli e un'altezza. È alto per intero nel primo angolo e scende fino a zero nell'altro.

Nella scheda 3D un clic cade sulla faccia o sullo spigolo sotto il cursore, altrimenti sul terreno, quindi una scatola può poggiare su un altro solido.

## Spostare, copiare, ruotare ed eliminare solidi

Nella scheda 3D, un clic seleziona un solido; trascinare da sinistra a destra per una finestra, da destra a sinistra per un'intersezione. Poi:

- {{cmd:MOVE}}: fare clic su un punto base e sulla destinazione, oppure digitare `<100,0,0>` (o `@100,0`) per una distanza lungo X, Y e Z.
- {{cmd:COPY}}: lo stesso, lasciando l'originale.
- {{cmd:ROTATE}}: digitare un angolo (ruota attorno al centro della selezione, intorno a Z), oppure fare clic sul centro, su un punto di partenza e indicare l'angolo.
- {{cmd:ERASE}} oppure {{key:Delete}}.

## Unire, sottrarre e intersecare solidi

Aprire {{ui:Altro}} nella barra degli strumenti 3D, oppure digitare il comando:

- {{cmd:UNION}} (`UNI`): selezionare i solidi, premere {{key:Enter}}: diventano un solo solido.
- {{cmd:SUBTRACT}} (`SU`): selezionare i solidi da conservare e premere {{key:Enter}}, poi quelli da togliere e premere {{key:Enter}}. Un foro attraverso un blocco: disegnare un cilindro che lo attraversi, poi sottrarre il cilindro.
- {{cmd:INTERSECT}} (`IN`): selezionare i solidi, premere {{key:Enter}}: resta solo ciò che hanno tutti in comune.

La cronologia riporta il volume del risultato. Ogni operazione è un passo di annullamento. La prima che si esegue carica il motore booleano 3D (circa 0.5 MB; incluso in {{ui:Salva per l'uso offline}}). Si possono combinare solo solidi chiusi: un solido con spigoli aperti (da facce 3D sciolte di un altro programma) viene rifiutato, con il motivo. Il risultato è un solo solido; le facce curve restano formate da facce piane, come lo era il cilindro.

Fare doppio clic su un solido per modificarne facce e spigoli separatamente; {{key:Esc}} lo chiude di nuovo. Ogni modifica 3D è un passo di annullamento nella stessa cronologia del disegno: {{key:Mod+Z}} annulla l'ultima operazione eseguita su una delle due schede.

## Viste piane su una tavola

1. Aprire una scheda tavola (oppure restare su {{ui:Modello}}), poi digitare {{cmd:VIEWBASE}} (oppure `FLATSHOT`).
2. Scegliere la vista: {{key:Enter}} per la vista frontale, oppure `T` (Alto), `R` (Destra), `L` (Sinistra), `BA` (Posteriore), `BO` (Sotto), `I` (Isometrica).
3. {{key:Enter}} mostra le linee nascoste, tratteggiate; `H` le esclude.
4. {{key:Enter}} accetta la scala suggerita da CadCraft: su una tavola, la scala standard più grande (per esempio 1:20) con cui la vista entra in meno della metà del foglio. Oppure digitarne una: `1:50`, `2:1`.
5. Fare clic, o digitare, dove va il centro della vista.

La vista è un unico riferimento a blocco, `VIEW-FRONT-1` e così via: gli spigoli visibili sul layer VIEW-VISIBLE (0.5 mm), quelli nascosti su VIEW-HIDDEN (tratteggiati, 0.25 mm). Si spostano, si quotano e si stampano come qualsiasi altro disegno. È un'immagine dei solidi al momento in cui è stata creata: dopo averli modificati, eliminare la vista ed eseguire di nuovo {{cmd:VIEWBASE}}. Per altre viste, eseguirlo una volta per ogni vista.

## Guardarsi intorno

Trascinare con la rotellina per orbitare, {{key:Shift}} + trascinamento della rotellina oppure il pulsante destro per fare pan, e ruotare la rotellina per zoomare sul cursore. Sul trackpad, due dita orbitano e un pizzico zooma. Un clic destro senza trascinare equivale a {{key:Enter}}, come nelle altre schede. `3DORBIT` permette al pulsante sinistro di orbitare fino a premere {{key:Enter}} o {{key:Esc}}.

- {{ui:Viste}} (oppure {{cmd:VIEW}}): Isometrica, Alto, Sotto, Frontale, Posteriore, Sinistra, Destra, Prospettiva o Parallela, e Zoom su tutto.
- {{ui:Stile}} (oppure {{cmd:VSCURRENT}}, `VS`): Ombreggiato, Ombreggiato con spigoli, Linea nascosta, Wireframe o Raggi X.

I punti su cui si fa clic si agganciano ai solidi (angoli, spigoli, facce) e al disegno 2D sul terreno: gli estremi e i punti medi delle sue linee e dei suoi archi, e i punti lungo di essi. Le linee 2D non vengono mai selezionate nella scheda 3D. Quando un comando chiede oggetti 2D (EXTRUDE, REVOLVE, SWEEP), un clic ne sceglie uno, un trascinamento da sinistra a destra prende ciò che è interamente contenuto nella finestra, e uno da destra a sinistra prende ciò che essa attraversa, come nella scheda {{ui:Modello}}.

Un cubo di navigazione si trova in alto a destra della scheda 3D: fare clic su una faccia, uno spigolo o un angolo per guardare da lì, trascinarlo per orbitare, e il pulsante a forma di casa riporta alla vista isometrica. Questo è {{ui:Automatica}}, l'inizio di {{ui:Indicatore d'angolo}} in [Impostazioni di CadCraft](topic:settings). Impostato su {{ui:Cubo di navigazione}}, anche la scheda {{ui:Modello}} mostra un cubo, che guarda dall'alto; facendo clic su un altro lato si apre la scheda 3D guardando da lì. Impostato su {{ui:Icona degli assi}}, entrambe le schede mostrano invece il marcatore degli assi.

## Solidi da altri programmi

Un disegno proveniente da un altro programma può contenere solidi 3D, regioni e corpi (3DSOLID, REGION, BODY: l'altro programma conserva la loro forma come dati ACIS). CadCraft mostra quelli dello spazio modello nella scheda 3D, con il colore del loro layer e con i propri spigoli, la prima volta che si apre la scheda; la riga di comando indica poi quanti ne sono stati disegnati.

- Si vedono così come sono: non si possono selezionare, spostare né modificare. I layer spenti o congelati li nascondono.
- Salvando in DWG, ciascuno viene riscritto invariato, in qualsiasi versione DWG, così l'altro programma li riottiene. I file DXF non li conservano: CadCraft li scrive solo in DWG e lo segnala quando si salva in DXF.
- Disegnati: facce piane, e facce su cilindri, coni, sfere, tori e semplici superfici spline, con spigoli diritti, circolari e spline. Una faccia su qualunque altro tipo di superficie, o una che CadCraft non riesce a disporre, non viene indovinata: viene omessa ed elencata, per esempio "Non ancora disegnato (solidi 3D): 2 facce su spline-surface (sweepsur), una superficie non ancora disegnata."
- I solidi dentro i blocchi non vengono ancora mostrati; "Informazioni su questo file" li conta.

Le facce curve vengono disegnate come piccoli pezzi piatti, quindi un solido curvo può apparire un po' sfaccettato da vicino; si sceglie quanto fine sotto.

### Come vengono disegnate le facce curve

Le facce curve vengono disegnate come piccoli pezzi piatti. La scelta è {{ui:Facce curve di solidi da altri programmi}} in [Impostazioni di CadCraft](topic:settings): **Grossolana** (15° tra i pezzi, meno triangoli, un disegno più leggero), **Normale** (7.5°, come prima), **Fine** (3.75°, più arrotondato, più pesante) oppure **Personalizzato**, dove si impostano tre limiti e vince il più fine su ciascuna faccia:

- l'angolo tra pezzi vicini, in gradi;
- la distanza dalla faccia reale, nelle unità del file (0 significa nessun limite): un piccolo tondo riceve pochi pezzi sotto questo limite e molti sotto il limite dell'angolo;
- lo spigolo più lungo di un pezzo, nelle unità del file (0 significa nessun limite).

Le facce piane non cambiano mai. Le facce vicine si incontrano sempre senza spazi, a ogni impostazione.

Quando si apre un disegno con tali solidi, le opzioni di apertura pongono la stessa domanda e indicano circa quanti triangoli comporta la scelta. Nella scheda 3D, {{ui:Disegna di nuovo i solidi}} la cambia senza riaprire il disegno e mostra i triangoli prima e dopo. Le linee della pianta, le viste a linee nascoste sulle tavole e gli STL, OBJ e GLB che si esportano dal gruppo 3D usano la stessa scelta (anche i solidi da altri programmi sono in quei file). Se una scelta molto fine superasse 2 milioni di triangoli per un solido, CadCraft scrive "Limite raggiunto", indica l'impostazione usata al suo posto e non omette alcuna faccia.

La scelta si conserva nelle impostazioni di questa app, non nel disegno; una scelta più fine rende il disegno più pesante, più lento da aprire, disegnare ed esportare. Non è offerta per STEP né per altri formati 3D, e non si imposta solido per solido.

## Salvare ed esportare

Salvando si conserva il modello 3D, in DWG e in DXF. Ogni faccia viene inserita come faccia 3D sul layer `CC-3D`, così gli altri programmi mostrano i solidi, e CadCraft conserva nel file una propria copia esatta, che rilegge quando si riapre il disegno, con la vista 3D com'era (camera, proiezione e stile visivo). Le facce 3D create da altri programmi entrano nella scheda 3D come facce sciolte, raggruppate in un unico gruppo. Una faccia 3D dentro un blocco entra una volta per ogni riferimento a quel blocco nel modello, posizionata e ruotata come il riferimento; nel blocco stesso, e su una tavola, una faccia 3D viene disegnata piatta, come il proprio contorno.

{{ui:Esporta}} nel gruppo 3D scarica i soli solidi: GLB per visualizzatori e web ({{cmd:GLBOUT}}), OBJ ({{cmd:OBJOUT}}) oppure STL per la stampa 3D, in millimetri ({{cmd:STLOUT}}). {{cmd:EXPORT3D}} chiede quale.

:::note
Il modello 3D è in scala reale. Un disegno senza unità conta come millimetri, quindi `1000` è un metro. Se in seguito si cambiano le unità del disegno (Proprietà, senza nulla selezionato), i solidi vengono ridimensionati insieme ad esse per restare sul disegno, e la cronologia lo segnala. Un {{key:Mod+Z}} annulla insieme il cambio di unità e il ridimensionamento.
:::
