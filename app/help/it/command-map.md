---
title: Mappa dei comandi: cosa digitare
summary: Ogni comando di CadCraft con le sue abbreviazioni, dalla A alla Z, ricavato dal programma stesso, e le abitudini di altri programmi di disegno che differiscono.
keywords: mappa dei comandi, comandi, alias, abbreviazioni, provenienza, elenco dei comandi, cosa digitare, cancella, rifila, equivalente, differenze
from: 3d72114f
---

CadCraft accetta i nomi dei comandi e le abbreviazioni che si conoscono da altri programmi di disegno: digitare `L` per una linea, `TR` per rifilare, `E` per cancellare. Quindi non c'è una tabella di corrispondenze da imparare per la maggior parte dei comandi: il nome che conosci è il nome qui. L'elenco sotto contiene ogni comando di CadCraft, ricavato dal programma stesso. {{key:Enter}} ripete l'ultimo comando; `HELP` nella riga di comando stampa lo stesso elenco.

Quelli che non coincidono, o non sono ancora realizzati:

- **Salva** scarica una copia nel browser ({{cmd:SAVE}}, {{cmd:SAVEAS}}); in CadCraft Studio scrive il file. Vedi [Provenienza da altro software di disegno](topic:coming-from).
- **PLOT** crea un PDF (anche PNG e SVG), con una tabella di stili di stampa; non c'è un gestore dell'impostazione pagina.
- **DIMSTYLE** e **PEDIT** sono realizzati; **PEDIT** non ha l'opzione Modifica vertice (lo fanno i grip).
- **TABLE** non è realizzato; {{cmd:XREF}}, {{cmd:SPLINE}} e {{cmd:WBLOCK}} lo sono.
- I comandi propri di una routine (AutoLISP `C:NOME`) compaiono dopo averla caricata con {{cmd:APPLOAD}}; non sono elencati qui.

## Tutti i comandi (457)

| Comando | Abbreviazioni | Cosa fa |
|---|---|---|
| `3DORBIT` | `3DO`, `ORBIT` | Ruota la vista 3D con il pulsante sinistro |
| `ACCESS` | `AX` | Attiva o disattiva il disegno senza vista: risultati letti dal lettore di schermo, un cursore da tastiera sul disegno, suoni di snap e comandi pronunciati. |
| `ALIASEDIT` |  | Modifica gli alias dei comandi in un unico file di testo (i familiari L, formato *LINE) |
| `ALIGN` | `AL` | Sposta e ruota gli oggetti in modo che i punti di origine cadano sui punti di destinazione (una, due o tre coppie), e li scala se vuoi |
| `ALIGNPANEL` | `ALP` | Apre il pannello Allinea e distribuisci |
| `ALIGNTO` |  | Allinea i bordi sinistro, centrale, destro, superiore, medio o inferiore degli oggetti selezionati, rispetto alla selezione, al primo o all'ultimo oggetto scelto, o a un punto |
| `ANNOALLVISIBLE` | `ANNOALL` | Mostra gli oggetti annotativi a ogni scala, o solo dove la scala della viewport (o del disegno) è nel loro elenco |
| `ANNOSCALE` | `CANNOSCALE` | Imposta la scala di annotazione del disegno: il testo e le quote annotativi vengono ridimensionati per stampare alla stessa dimensione |
| `APPLOAD` | `AP` | Carica applicazioni: routine LISP (.lsp) e i loro file di finestra di dialogo (.dcl); la Suite di avvio (AP) |
| `ARC` | `A` | Arco: 3 punti, Inizio/Centro/Fine, Inizio/Centro/Angolo, Inizio/Centro/Lunghezza, Inizio/Fine/Angolo, Inizio/Fine/Direzione, Inizio/Fine/Raggio, Centro/Inizio/Fine, Centro/Inizio/Angolo, Centro/Inizio/Lunghezza, Continua |
| `AREA` | `AA` | Area e perimetro per punti o di un oggetto; Aggiungi e Sottrai mantengono un totale parziale (AA) |
| `ARRAY` | `AR` | Copie in righe e colonne, o intorno a un centro (AR) |
| `ARRAYASSOCIATIVITY` |  | Imposta se i comandi ARRAY creano serie che restano modificabili (1) o copie semplici (0) |
| `ARRAYCLOSE` |  | Termina la modifica degli oggetti di origine di una serie |
| `ARRAYEDIT` |  | Modifica una serie creata con l'opzione Associativa: numeri, spaziature, oggetti di origine, un singolo elemento |
| `ARRAYPATH` |  | Copie di oggetti lungo una linea, un arco, una polilinea o un'altra curva |
| `ARRAYPOLAR` |  | Copie intorno a un punto centrale |
| `ARRAYRECT` |  | Copie in righe e colonne |
| `ASBUILT` | `ASB` | ASBUILT legge i punti come costruiti rilevati da una squadra (CSV / TXT, come scrive EXPORTPOINTS) e li confronta con i punti del disegno: entro o fuori tolleranza, non misurati, in più. Li contrassegna sul layer AS-BUILT e scarica un rapporto CSV. |
| `ATTDEF` | `ATT`, `DDATTDEF`, `-ATTDEF` | Definisce un attributo (un'etichetta per cui un blocco chiede un valore) da inserire in un blocco (ATT) |
| `ATTEDIT` | `ATE`, `-ATTEDIT` | Modifica i valori degli attributi di un riferimento a blocco nella riga di comando, uno dopo l'altro (Invio mantiene un valore) |
| `ATTSYNC` |  | Allinea i riferimenti di un blocco alle sue definizioni di attributo: quelli nuovi vengono aggiunti con i valori predefiniti, quelli rimossi vengono eliminati, posizioni e testi reimpostati; valori mantenuti |
| `AUDIT` |  | Controlla il disegno aperto per danni: numeri non finiti, oggetti senza dimensione, layer, blocchi, stili e tipi di linea mancanti, blocchi che contengono se stessi, id condivisi, quote e tratteggi danneggiati. Elenca ciò che trova per tipo e chiede prima di correggere; la correzione è un solo passo di annullamento. |
| `AUNITS` | `ANGUNITS` | Come vengono mostrati e digitati gli angoli: gradi decimali, gradi-primi-secondi o direzioni come N45°23'30"E (ANGUNITS) |
| `AUTOCOMPLETE` | `AUTOC` | Completamento automatico del disegno attivo o disattivo, oppure elenca ciò che i modelli del disegno suggeriscono ora. |
| `AUTOCONSTRAIN` |  | Aggiunge vincoli di coincidenza, orizzontali e verticali dove la geometria è già vicina |
| `AUTODIM` | `ADIM` | Quotatura per regole: dimensione complessiva, catene lungo i lati, aperture, diametri dei fori e interasse della griglia, senza ripetere ciò che è già quotato. |
| `AUTOSHEET` | `ASH` | Dispone le tavole da sola: sceglie carta e scale standard e colloca ogni vista con una didascalia e un cartiglio. |
| `BATTMAN` |  | Gestore degli attributi di blocco: ordine, etichette, richieste, valori predefiniti e modalità degli attributi di un blocco, poi aggiorna i suoi riferimenti |
| `BCLOSE` |  | Chiude l'editor di blocchi: salva il blocco o scarta le modifiche |
| `BCONSTRUCTION` | `BCONS` | Editor di blocchi: contrassegna gli oggetti come geometria di costruzione, oppure rendili di nuovo ordinari (BCONS) |
| `BCONVERT` |  | BCONVERT trova la geometria che si ripete e la trasforma in riferimenti a blocco. Seleziona gli oggetti che si ripetono: ogni altro insieme di oggetti nello spazio aperto che ha la stessa geometria, spostata e ruotata di un angolo qualsiasi, viene trovato e, con Specchiato o Scalato attivi, vengono trovati anche gli specchi e le copie a un'altra dimensione. Dai al nuovo blocco un nome e un punto base; la selezione e ogni copia diventano riferimenti ad esso, ciascuno con la propria rotazione e scala. Oppure scegli Blocco e nomina un blocco esistente per trovare copie sciolte dei suoi oggetti. Una copia deve avere lo stesso layer, colore, tipo di linea e spessore, a meno che Proprietà sia impostata su Ignora. Gli oggetti su layer bloccati restano invariati. Un solo passo di annullamento. |
| `BEDIT` | `BE` | Editor di blocchi: modifica gli oggetti e gli attributi di un blocco; BCLOSE salva (BE) |
| `BLEND` |  | BLEND: una spline tra le estremità di due curve aperte, scelte vicino alle estremità da unire. CONtinuity: Tangente segue entrambe le direzioni, Liscia segue anche come si curvano. |
| `BLOCK` | `B`, `BMAKE` | Crea un blocco da oggetti (diventano un unico riferimento) |
| `BLOCKREPLACE` |  | BLOCKREPLACE: ogni riferimento a un blocco diventa un riferimento a un altro, nello stesso punto con la stessa scala e rotazione. I valori degli attributi presenti in entrambi i blocchi vengono mantenuti. |
| `BLOCKSPALETTE` | `BLOCKSPAL` | BLOCKSPALETTE mostra il pannello Blocchi con il cursore nel suo filtro. Il pannello mostra un'immagine di ogni blocco (quelli inseriti più di recente per primi), come elenco o griglia; clic su un'immagine o trascinala sul disegno per inserire il blocco con INSERT. In Librerie aggiungi un file DWG o DXF tuo: i suoi blocchi sono elencati con le immagini e vengono copiati in questo disegno quando ne inserisci uno. In CadCraft Studio si può aggiungere anche una cartella di disegni, e file e cartelle vengono ricordati. |
| `BOMEDIT` | `BOMCOLUMNS` | Colonne, raggruppamento, ordinamento, titolo, totali e note di una tabella distinta base |
| `BOMEXPORT` |  | Salva una tabella distinta base come file .csv |
| `BOMTABLE` | `BOM` | Una tabella distinta base in tempo reale di una zona, o dell'intero disegno |
| `BOMUPDATE` |  | Aggiorna subito tutte le tabelle distinta base, anche quelle bloccate |
| `BOMZONE` | `BZONE` | Un'area con nome del disegno per la distinta base: due angoli, un poligono o il contorno di un oggetto chiuso |
| `BOUNDARY` | `BO`, `BPOLY` | BOUNDARY (BO): scegli un punto dentro un'area chiusa e ottieni una polilinea chiusa intorno ad essa. Gli archi restano archi. Isole contorna anche le aree al suo interno. |
| `BOX` |  | Un parallelepipedo: due angoli e un'altezza (3D) |
| `BPARAMETER` | `BPARAM` | Non ancora implementato: aggiunta di un parametro (come Visibilità) a un blocco. |
| `BPARAMS` | `BPM`, `BLOCKPARAMS` | Parametri di blocco: parametri con nome e formule, e più parametri di visibilità in un blocco. Funziona nell'editor di blocchi (assegna gli oggetti selezionati a uno stato) e su un riferimento selezionato (suoi valori e stati). |
| `BREAK` | `BR` | Interrompe una linea, un arco, un cerchio o una polilinea tra due punti (BR) |
| `BREAKATPOINT` |  | Divide una linea, un arco o una polilinea in due in un punto |
| `BREAKLINE` |  | Disegna una linea con un simbolo di interruzione; la sua dimensione e il prolungamento oltre le estremità vengono ricordati. |
| `BREPLACE` |  | BREPLACE sostituisce un blocco con un altro. Selezionati: scegli riferimenti a blocchi e nomina il blocco da usare. Tutti: nomina un blocco e la sua sostituzione, e ogni riferimento in ogni spazio e dentro altri blocchi cambia. Un riferimento mantiene posizione, scala, rotazione e layer, e i valori degli attributi presenti in entrambi i blocchi; i valori per cui il nuovo blocco non ha posto vengono scartati e segnalati. |
| `BSEARCH` |  | BSEARCH trova blocchi. Nome: parte del nome di un blocco, o uno schema con * e ?. Attributo: un valore (o TAG=valore) contenuto negli attributi di un riferimento. Geometria: seleziona oggetti o un riferimento a blocco, e vengono elencati i blocchi la cui forma è simile almeno all'85%, dal migliore; dimensione, rotazione e specularità non contano. I riferimenti trovati nello spazio aperto vengono selezionati, pronti per il comando successivo. |
| `BURST` |  | Esplode i riferimenti a blocchi e mantiene ciò che dicono i loro attributi: ogni valore diventa testo sul layer dell'attributo. |
| `BVHIDE` | `BVH` | Nell'editor di blocchi: nasconde oggetti nello stato di visibilità corrente. |
| `BVSHOW` | `BVSH` | Nell'editor di blocchi: mostra gli oggetti che lo stato di visibilità corrente nasconde (appaiono sbiaditi per essere scelti). |
| `BVSTATE` | `BVS` | Nell'editor di blocchi, su un blocco con stati di visibilità: passa a uno stato, oppure aggiungi, rinomina o elimina uno. |
| `CAL` |  | Calcola una lunghezza o un numero: + − * / e parentesi, come li digiti ovunque |
| `CENTERLINE` | `CL` | Linea di mezzeria tra due linee: a metà strada tra di esse, o lungo la bisettrice se si incontrano (CL) |
| `CENTERMARK` | `CM`, `DIMCENTER`, `DCE` | Segno di centro: una croce al centro di un cerchio o di un arco, con linee di centro che si prolungano un po' oltre (CM) |
| `CHAMFER` | `CHA` | Smussa l'angolo tra due linee (D due distanze, A lunghezza e angolo, P ogni angolo di una polilinea) |
| `CHSPACE` |  | CHSPACE: sposta oggetti tra un foglio e il modello attraverso una viewport. Vengono scalati e ruotati in modo da apparire uguali dall'altro lato. Su un foglio vanno al modello; mentre lavori attraverso una viewport (MSPACE) vanno al foglio. |
| `CIRCLE` | `C` | Centro e raggio, diametro, 2 o 3 punti |
| `CLASS` |  | Mette gli oggetti selezionati in una classe, oppure, senza selezione, imposta la classe attiva (? le elenca) |
| `CLASSES` | `CLS` | Il pannello Classi: le classi raggruppano oggetti su più layer; mostrale, nascondile e definiscine lo stile, e sovrascrivile per viewport (CLS) |
| `CLEANUP` |  | Trova estremità che quasi si toccano e linee quasi a livello, a piombo, parallele o squadrate; mostra ciascuna e ripara quelle che scegli. |
| `CLOSE` |  | Chiude il disegno aperto (chiede delle modifiche non salvate) |
| `COMMANDLINE` | `CMDLINE` | Aggancia o rendi mobile la riga di comando, falla di una sola riga, imposta le sue righe di cronologia o apri la cronologia (F2) |
| `COMPARESETTINGS` | `CMPSET` | Confronta stili di quotatura, stili di testo, layer, tavole o unità: due in questo disegno, o questo disegno con un altro aperto, e copia un valore da un lato all'altro. |
| `CONIC` | `CON` | Disegna un arco conico esatto (un pezzo di ellisse, parabola o iperbole) come un unico oggetto: inizio, fine, apice, poi rho o un punto sulla curva. Viene salvato come spline in DWG e DXF. |
| `CONSTRAINTBAR` | `CBAR` | Mostra o nasconde le barre dei vincoli (Mostra tutto / Nascondi tutto, o per oggetto) |
| `COPY` | `CO`, `CP` | Copia oggetti, tante volte quante clicchi |
| `COPYBASE` |  | Copia oggetti negli Appunti con un punto base che scegli |
| `COPYCLIP` |  | Copia oggetti negli Appunti (Ctrl+C); PASTECLIP li posiziona |
| `COUNT` | `BCOUNT` | Conta i riferimenti a blocchi: sceglierne uno seleziona e conta ogni riferimento del suo blocco |
| `COUNTTABLE` |  | Inserisce una tabella di conteggi di blocchi |
| `CREDITS` |  | Inserisce nel disegno i crediti della libreria come tabella. Eseguilo di nuovo per aggiornare la tabella con gli elementi presenti ora nel disegno. |
| `CURSORSIZE` |  | La dimensione del mirino: 100 lo porta da un bordo all'altro del disegno (Impostazioni › Cursore › Schermo intero) |
| `CUTCLIP` |  | Taglia oggetti negli Appunti (Ctrl+X): copia, poi cancella |
| `CYLINDER` | `CYL` | Un cilindro: centro, raggio e altezza (3D) |
| `DATAEXTRACTION` | `EATTEXT`, `DX` | Elenca blocchi, loro attributi e proprietà degli oggetti come tabella nel disegno o in un file CSV |
| `DATALINK` | `DL` | Una tabella da un file CSV che ricorda il file, così può essere riletto |
| `DATALINKUPDATE` | `DLU` | Rilegge il file di un collegamento dati e riempie di nuovo le sue tabelle |
| `DCALIGNED` | `DCALI` | Vincolo dimensionale: distanza reale tra punti, un punto e una linea, o due linee |
| `DCANGULAR` | `DCANG` | Vincolo dimensionale: angolo tra due linee, o di un arco |
| `DCCONVERT` |  | Trasforma le quote disegnate su geometria vincolabile in vincoli dimensionali |
| `DCDIAMETER` | `DCDIA` | Vincolo dimensionale: diametro di un cerchio o di un arco |
| `DCDISPLAY` |  | Mostra o nasconde i vincoli dimensionali nel disegno |
| `DCHORIZONTAL` | `DCHOR` | Vincolo dimensionale: distanza orizzontale |
| `DCLINEAR` | `DCLIN` | Vincolo dimensionale: distanza orizzontale o verticale, da dove lo posizioni |
| `DCRADIUS` | `DCRAD` | Vincolo dimensionale: raggio di un cerchio o di un arco |
| `DCVERTICAL` | `DCVER` | Vincolo dimensionale: distanza verticale |
| `DELBLOCKS` |  | Elimina blocchi: ogni riferimento (anche quelli annidati, su ogni tavola) e le definizioni |
| `DELCONSTRAINT` | `DELCON` | Rimuove ogni vincolo (geometrico e dimensionale) dagli oggetti selezionati |
| `DELOPENING` |  | Toglie una porta o una finestra da un muro. |
| `DESCRIBE` | `DESC` | Dice cosa contiene il disegno: quanti oggetti, di che tipo, di che dimensione, cosa è selezionato. |
| `DESELECT` | `AI_DESELECT`, `SELECTNONE` | Cancella la selezione (Esc) |
| `DETAILS` | `DET` | I dettagli propri del tuo studio, trovati per ciò che stai disegnando: trova, aggiungi un blocco, elenca, rimuovi, attiva o disattiva le proposte. |
| `DIAGRAM` | `TEXTDIAGRAM`, `T2D` | Disegna un diagramma da testo: un diagramma di flusso Mermaid, un diagramma a componenti PlantUML, D2, un elenco da-a o XML di draw.io, come blocchi e connettori modificabili |
| `DIMALIGNED` | `DAL`, `DIMALI` | Distanza reale tra due punti |
| `DIMANGULAR` | `DAN`, `DIMANG` | Angolo tra due linee, di un arco o per tre punti |
| `DIMARC` | `DAR` | Quota di lunghezza d'arco: la distanza lungo un arco, con il simbolo dell'arco (DAR) |
| `DIMASZ` |  | Impostazione quota: Dimensione freccia |
| `DIMBASELINE` | `DBA`, `DIMBASE` | Quote impilate da una linea di base |
| `DIMBREAK` | `DBREAK` | Interrompe le linee di quota e di riferimento dove incrociano altri oggetti (Auto), tra due punti (Manuale), oppure rimuove le interruzioni |
| `DIMCONSTRAINT` | `DCON` | Vincoli dimensionali: lineare, allineato, angolare, raggio, diametro, converti |
| `DIMCONTINUE` | `DCO`, `DIMCONT` | Una catena di quote, ciascuna dalla fine della precedente |
| `DIMDEC` |  | Impostazione quota: cifre decimali |
| `DIMDIAMETER` | `DDI`, `DIMDIA` | Diametro di un arco o di un cerchio |
| `DIMDISASSOCIATE` | `DDA`, `DIMDISASSOC` | Libera le quote dagli oggetti a cui sono legate (DDA) |
| `DIMEDIT` | `DED`, `DIMED` | Modifica il testo della quota (Home, Nuovo testo, Ruota) oppure inclina le linee di riferimento (Obliquo) |
| `DIMEXE` |  | Impostazione quota: Estensione oltre la linea di quota |
| `DIMEXO` |  | Impostazione quota: Scostamento dall'origine |
| `DIMFXL` |  | Impostazione quota: Lunghezza delle linee di riferimento a lunghezza fissa |
| `DIMFXLON` |  | Impostazione quota: Linee di riferimento a lunghezza fissa (0 disattivo, 1 attivo) |
| `DIMGAP` |  | Impostazione quota: Spazio attorno al testo |
| `DIMINSPECT` |  | Quota di ispezione: un riquadro attorno al valore con un'etichetta e la frequenza di controllo del pezzo |
| `DIMJOGGED` | `DJO`, `JOG` | Quota di raggio a spezzata: un raggio disegnato da un punto più vicino quando il centro è lontano (DJO) |
| `DIMJOGLINE` | `DJL` | Aggiunge un simbolo di spezzatura a una linea di quota lineare o allineata, per indicare che la distanza non è disegnata in scala (DJL) |
| `DIMLINEAR` | `DLI`, `DIMLIN` | Distanza orizzontale o verticale (R per qualsiasi angolo) |
| `DIMLUNIT` |  | Impostazione quota: formato delle lunghezze (1 scientifico, 2 decimale, 3 ingegneria, 4 architettonico, 5 frazionario) |
| `DIMORDINATE` | `DOR`, `DIMORD` | Quota di ordinata: la distanza X o Y di un punto dall'origine del SCU, su una linea di richiamo (DOR) |
| `DIMOVERRIDE` | `DOV`, `DIMOVER` | Sovrascrive le variabili di quota sulle quote selezionate senza cambiarne lo stile; Cancella riporta lo stile (DOV) |
| `DIMRADIUS` | `DRA`, `DIMRAD` | Raggio di un arco o di un cerchio |
| `DIMREASSOCIATE` | `DRE`, `DIMREASSOC` | Lega i punti di una quota a oggetti, così la segue e la rimisura quando si spostano (DRE) |
| `DIMSCALE` |  | Impostazione quota: Scala complessiva (dimensioni × questo valore) |
| `DIMSPACE` |  | Spaziatura uniforme tra quote parallele, misurata da una quota di base (0 le allinea, Auto è il doppio dell'altezza del testo) |
| `DIMSTYLE` | `DST`, `DDIM`, `D` | Crea, modifica, imposta come corrente, elimina, applica e confronta stili di quotatura con nome (la finestra di dialogo; -DIMSTYLE nella riga di comando) |
| `DIMTEDIT` | `DIMTED` | Sposta il testo della quota a sinistra, a destra o al centro della linea di quota, oppure lo ruota |
| `DIMTEXTUNIT` | `DTU` | Testo della quota in mm, cm, m o km, oppure nelle unità proprie del disegno: le quote selezionate, altrimenti quelle nuove (DTU) |
| `DIMTXT` |  | Impostazione quota: Altezza del testo |
| `DIST` | `DI` | Distanza e angolo tra due punti |
| `DISTRIBUTE` |  | Distribuisce uniformemente gli oggetti selezionati, da lato a lato o dall'alto in basso: passi uguali tra i centri, o spazi uguali; i due esterni restano |
| `DIVIDE` | `DIV` | DIVIDE (DIV): segni che dividono una linea, un arco, un cerchio, una polilinea, una spline o un'ellisse in parti uguali. Punti, oppure con Blocco un blocco a ogni segno. |
| `DOCUMENTS` | `DOCS` | Apre il pannello Documenti: controllo in uscita e in entrata dei disegni, revisioni, stati di rilascio e approvazione per una cartella di progetto |
| `DOOR` | `DR` | Inserisce una porta in un muro. Il lato su cui clicchi è quello verso cui si apre. |
| `DRAWORDER` |  | Cambia l'ordine di disegno: porta gli oggetti in primo piano, li manda sullo sfondo, o li mette sopra o sotto altri oggetti. |
| `DUPLICATE` | `DUP` | Una copia che si sposta con il puntatore: clic per posarla (Ctrl+D) |
| `DWGPROPS` | `DRAWINGPROPS` | Le proprietà del disegno: titolo, autore e il resto, e le tue coppie nome-valore |
| `DXFOUT` |  | Scarica il disegno come DXF R12 (Salva mantiene il suo formato) |
| `EATTEDIT` | `DDATTE` | Modifica gli attributi di un riferimento a blocco: valori, testo e proprietà, un attributo alla volta |
| `EDITFADE` |  | Mostra, attenua o nasconde il resto del disegno mentre lavori dentro una viewport di una tavola o modifichi un blocco sul posto. |
| `ELLIPSE` | `EL` | Estremi dell'asse e l'altro semiasse |
| `ERASE` | `E`, `DELETE` | Rimuove oggetti |
| `ETRANSMIT` | `ARCHIVE`, `ETR` | ETRANSMIT: impacchetta il disegno con ciò che usa in un unico zip. |
| `EXPLODE` | `X` | Scompone polilinee, blocchi e quote nelle loro parti |
| `EXPORT` | `EXP` | Salva una copia del disegno in un tipo di file che scrive un componente aggiuntivo |
| `EXPORT3D` | `3DEXPORT` | Esporta il modello 3D: GLB, OBJ o STL |
| `EXPORTPOINTS` | `EXPPTS` | Scrive punti, e i punti di inserimento dei blocchi con un attributo come descrizione, in un file CSV o TXT (PNEZD, PENZD o XYZ) per programmi BIM e di rilievo |
| `EXTEND` | `EX` | Allunga oggetti fino a incontrarne altri: clic vicino a un'estremità, trascina attraverso più oggetti, oppure Shift+clic per rifilare |
| `EXTRIM` |  | EXTRIM: scegli un bordo di taglio, poi un lato. Tutto ciò che attraversa il bordo viene rifilato da quel lato. I pezzi che sarebbero eliminati si mostrano mentre sposti il puntatore. |
| `EXTRUDE` | `EXT` | Estrude oggetti 2D chiusi in solidi (3D) |
| `FIELD` |  | Inserisce un campo in un testo, in una cella di tabella o in un attributo: una data, il nome del file, il numero della tavola, una proprietà del disegno, l'area o la lunghezza di un oggetto, oppure una formula |
| `FILL` |  | FILL attiva o disattiva i riempimenti per l'intero disegno. Disattivati, i tratteggi pieni e sfumati, le polilinee larghe, i solidi e le tracce appaiono come contorni. |
| `FILLET` | `F` | Arrotonda o squadra l'angolo tra due oggetti (R raggio, P ogni angolo di una polilinea, M più angoli) |
| `FILLMODE` |  | FILLMODE è l'impostazione del riempimento come numero: 1 riempimenti attivi, 0 disattivi. Uguale a FILL. |
| `FIND` |  | Trova e sostituisce parole nel testo, nei valori degli attributi e nel testo delle quote |
| `FLATTEN` |  | Imposta a 0 l'altezza (Z) e lo spessore degli oggetti selezionati, anche nei blocchi che usano. |
| `FLOOR` |  | Sceglie il piano su cui disegnare, ne aggiunge uno, oppure sposta o copia la selezione su di esso. |
| `FLOORLAYERS` |  | Trasforma i piani in layer chiamati Piano-Layer, per un file destinato a qualcuno senza piani. |
| `FLOORS` | `FLR` | Apre il pannello Piani: sovrappone i piani in un unico spazio modello. |
| `GCCOINCIDENT` |  | Vincolo: due punti si incontrano, oppure un punto resta su un oggetto |
| `GCCOLLINEAR` |  | Vincolo: due linee restano su un'unica retta |
| `GCCONCENTRIC` |  | Vincolo: due cerchi o due archi condividono un centro |
| `GCEQUAL` |  | Vincolo: due linee restano della stessa lunghezza, o due cerchi/archi dello stesso raggio |
| `GCFIX` |  | Vincolo: un punto o un intero oggetto resta dov'è |
| `GCHORIZONTAL` |  | Vincolo: una linea (o due punti) resta orizzontale |
| `GCPARALLEL` |  | Vincolo: due linee restano parallele |
| `GCPERPENDICULAR` |  | Vincolo: due linee restano ad angolo retto |
| `GCSYMMETRIC` |  | Vincolo: due punti, linee o cerchi si specchiano l'uno sull'altro rispetto a una linea |
| `GCTANGENT` |  | Vincolo: una linea e un cerchio o un arco (o due di essi) restano tangenti |
| `GCVERTICAL` |  | Vincolo: una linea (o due punti) resta verticale |
| `GDSIN` | `GDS` | Visualizza un layout IC (un file a flusso GDSII): ogni layer e tipo di dato come layer del disegno, piatto, in unità utente; solo per visualizzare e misurare (prova di laboratorio) |
| `GEOMCONSTRAINT` | `GCON` | Vincoli geometrici: orizzontale, verticale, parallelo, tangente, coincidente… |
| `GISIMPORT` | `GIS`, `SHPIN` | GISIMPORT: porta nel disegno un file shapefile o GeoJSON. |
| `GLBOUT` |  | Esporta il modello 3D come GLB (glTF) |
| `GRADIENT` | `GD` | Riempie un'area con una sfumatura di uno o due colori |
| `GRID` |  | Imposta la griglia: la distanza tra le linee, ogni N-esima linea come linea principale, ON o OFF, oppure Auto per seguire di nuovo lo zoom |
| `GRIDMOVE` | `GM` | Sposta una linea di griglia e ciò che vi è appeso: i muri si allungano, colonne, cerchietti ed etichette si spostano, le quote seguono. |
| `GROUP` | `G` | GROUP (G): dai agli oggetti selezionati un nome comune. Un clic su uno di essi seleziona poi tutti. Invio sul nome crea un gruppo senza nome. |
| `GROUPEDIT` |  | GROUPEDIT: modifica un gruppo. Scegli uno dei suoi oggetti o dagli il Nome, poi Aggiungi o Rimuovi oggetti, Rinomina, cambia la Descrizione, oppure indica se un clic lo seleziona interamente. |
| `HATCH` | `H`, `BH`, `BHATCH`, `-HATCH` | Riempie un'area con un riempimento pieno o un motivo: clic dentro di essa, oppure seleziona oggetti chiusi (H) |
| `HATCHEDIT` | `HE` | Modifica un tratteggio: motivo, scala, angolo, origine e il suo collegamento a un contorno. |
| `HATCHGENERATEBOUNDARY` | `HGB` | Ricrea le polilinee di contorno da un tratteggio, collegato o no |
| `HATCHLIB` | `HPAL`, `HATCHPALETTE` | HATCHLIB apre la libreria dei tratteggi: un'anteprima di ogni motivo (integrati, mattoni e legno a grandezza reale, file .pat, i tuoi, e quelli che questo disegno contiene). Scegline uno per i nuovi tratteggi o per quelli selezionati, carica o esporta file .pat, oppure modifica una copia nell'editor dei motivi con anteprima in tempo reale. |
| `HATCHTOBACK` |  | Manda ogni tratteggio dietro a tutto il resto. |
| `HELP` | `?` | Questo elenco |
| `HIDEOBJECTS` |  | Nasconde gli oggetti selezionati fino a UNISOLATEOBJECTS. Non viene salvato con il disegno. |
| `HISTORY` | `HIST` | HISTORY (HIST): le versioni di questo disegno — copie conservate su questo computer quando Studio lo salva, e le versioni del cloud — da aprire, ripristinare e confrontare, con le modifiche mostrate a colori. |
| `HTMLOUT` | `WEBPAGE` | Salva il disegno stampato come un'unica pagina web che si apre offline |
| `ID` |  | Coordinate di un punto |
| `IMAGE` | `IM` | Indica a CadCraft i file immagine usati da un disegno (un DWG memorizza solo dove si trovavano). |
| `IMAGEADJUST` | `IAD` | IMAGEADJUST (IAD): luminosità, contrasto, dissolvenza, saturazione e tonalità delle immagini selezionate; Reimposta riporta un valore, o tutti, all'immagine originale. |
| `IMAGEATTACH` | `IAT`, `IMAGEATT` | Inserisce un'immagine (PNG, JPEG, BMP, GIF o TIFF) da un file. |
| `IMAGECLIP` | `ICL` | Ritaglia un'immagine su un rettangolo o un poligono, oppure ne rimuove il ritaglio. |
| `IMPORT` | `IMP` | Importa in questo disegno un file di un tipo che un componente aggiuntivo legge |
| `INSERT` | `I`, `DDINSERT` | Inserisce un blocco (S scala, R ruota); F da un file DWG/DXF, L dalla libreria |
| `INTERSECT` | `IN` | Mantiene solo ciò che i solidi hanno in comune (3D), oppure l'area che le regioni 2D condividono |
| `ISODRAFT` |  | ISODRAFT: disegno isometrico attivo o disattivo, oppure direttamente sul piano Sinistro, Superiore o Destro. Mentre è attivo, Ortho e il tracciamento polare seguono i due assi del piano, la griglia è disegnata in isometria e ELLIPSE ha Isocerchio. |
| `ISOLATEOBJECTS` | `ISOLATE` | Mostra solo gli oggetti selezionati; tutto il resto in questo spazio è nascosto fino a UNISOLATEOBJECTS. Non viene salvato con il disegno. |
| `ISOPLANE` |  | ISOPLANE: scegli il piano isometrico su cui disegnare: Sinistro, Superiore o Destro. Invio passa al successivo, come fa F5 quando il disegno isometrico è attivo. |
| `JOIN` | `J` | Unisce linee, archi e polilinee che si incontrano testa a coda in un'unica polilinea; linee sulla stessa retta in una sola linea (J) |
| `KINDLAYER` | `LAYERBYKIND` | Scegli il layer su cui andranno le nuove quote, tratteggi, tabelle e altri tipi di oggetto (KINDLAYER) |
| `LASER` | `LASERCUT` | Apre il pannello Laser: invia i layer a un tagliatore o incisore laser (G-code GRBL) |
| `LASSOMODE` |  | Premi e trascina disegna un lazo (1) o un rettangolo (0) |
| `LAYDEL` |  | Elimina un layer e ogni oggetto che vi si trova (nel modello, sulle tavole e nei blocchi) |
| `LAYER` | `LA`, `DDLMODES`, `LAYERPALETTE`, `CLASSICLAYER` | Apre il gestore dei layer: ogni layer in un'unica tabella |
| `LAYERPANEL` |  | Mostra il pannello dei layer |
| `LAYERSTATE` | `LAS` | Stati dei layer: salva come sono impostati tutti i layer con un nome e riportali più tardi. LAYERSTATE apre la finestra di dialogo; -LAYERSTATE chiede nella riga di comando. |
| `LAYFRZ` |  | Congela il layer di ciascun oggetto scelto |
| `LAYGROUP` | `LG` | Raggruppa i layer in cartelle nel pannello Layer. |
| `LAYISO` |  | Isola i layer degli oggetti selezionati (tutti gli altri layer spenti) |
| `LAYLOCKFADE` |  | Imposta quanto sbiadiscono gli oggetti sui layer bloccati, e se un clic può selezionarli. |
| `LAYMCUR` |  | Rende corrente il layer dell'oggetto scelto |
| `LAYMRG` |  | Unisce layer: i loro oggetti passano a un layer di destinazione, e i layer uniti scompaiono |
| `LAYOFF` |  | Spegne il layer di ciascun oggetto scelto |
| `LAYON` |  | Accende tutti i layer |
| `LAYOUT` | `LO`, `NEWLAYOUT` | Una nuova tavola con un cartiglio e una viewport |
| `LAYTHW` |  | Scongela tutti i layer |
| `LAYUNISO` |  | Riaccende i layer che LAYISO aveva spento |
| `LAYWALK` |  | Scorre tra i layer del disegno, uno alla volta, in una piccola finestra; il disegno non cambia finché non lo chiedi |
| `LEGACYTEXT` | `TEXTTOUNICODE`, `VNTEXT` | Converte in Unicode il testo digitato con vecchi font vietnamiti (font TCVN3 / ABC come .VnTime, e VNI come VNI-Times). Questo testo è già mostrato come si legge; questo comando lo riscrive in modo definitivo, con un conteggio e un solo passo di annullamento. |
| `LENGTHEN` | `LEN` | Allunga o accorcia linee, archi e polilinee: di una quantità, di una percentuale, fino a un totale, oppure trascinando (LEN) |
| `LIBRARY` | `LIB` | Il pannello libreria: inserisci elementi, verifica gli aggiornamenti, crediti |
| `LIMITS` |  | Imposta i limiti del disegno: ON, OFF, oppure gli angoli in basso a sinistra e in alto a destra. Con i limiti ON, i punti esterni vengono rifiutati |
| `LINE` | `L` | Segmenti rettilinei, ciascuno un oggetto a sé |
| `LINETYPE` | `LT`, `CELTYPE` | Il tipo di linea che ricevono i nuovi oggetti (per layer, per blocco, oppure uno con nome) |
| `LINKVIEWS` | `SYNCVIEWS` | Sposta e ingrandisce insieme tutti i riquadri (divisione dello schermo), per confrontare due disegni o revisioni |
| `LISPEDIT` | `VLIDE` | LISPEDIT (o VLIDE) apre l'editor LISP: una finestra per scrivere, caricare e provare una routine. Carica nel disegno legge ogni forma, come fa caricare il file con APPLOAD, e crea i suoi comandi. Esegui selezione valuta le forme selezionate, oppure quella in cui si trova il cursore. La console mostra ciò che la routine ha stampato e ogni errore con la sua riga. La parentesi corrispondente viene segnata mentre digiti, e Invio rientra la nuova riga. Nuovo, Apri e Salva lavorano su un file .lsp. Gli elenchi accanto al testo mostrano le funzioni che la routine definisce, quelle che chiama e che questo LISP non ha ancora, e tutte quelle che possiede. La finestra non blocca il disegno, quindi una routine può chiedere dei punti; Stop o Esc termina una routine in esecuzione. |
| `LIST` | `LI`, `LS` | Descrive gli oggetti nella cronologia |
| `LTSCALE` | `LTS` | La scala dei tipi di linea del disegno (ogni tratto e ogni spazio viene moltiplicato per essa) |
| `LWDISPLAY` | `LWT` | Mostra o nasconde gli spessori di linea sullo schermo (il pulsante LWT nella barra di stato) |
| `LWEIGHT` | `LW`, `LINEWEIGHT` | Lo spessore di linea che ricevono i nuovi oggetti (per layer, per blocco, predefinito, o mm) |
| `MAKEVIEWPORT` | `MKVP` | Crea una viewport da un rettangolo nello spazio modello: scegli o disegna il rettangolo, scegli la tavola (o Nuova) e la scala, e la viewport mostra esattamente quella finestra a quella scala. Puoi anche fare clic destro su un rettangolo e scegliere Crea viewport. |
| `MAPLAYERS` | `ML`, `GEOMAP` | Layer cartografici sotto lo spazio modello: il sistema di coordinate del disegno, riquadri, WMS, WMTS, ArcGIS, immagini |
| `MARKMENU` |  | Apre il menu a segno, un anello di comandi al puntatore (anche Alt+M); attivato in Impostazioni |
| `MASSPROP` |  | MASSPROP: proprietà di sezione di regioni e oggetti chiusi: area, perimetro, baricentro, momenti e prodotto d'inerzia, raggi di inerzia e assi principali. Esatto per linee e archi. Può scrivere il rapporto in un file di testo. |
| `MATCHPROP` | `MA`, `PAINTER` | Copia proprietà: copia il layer, il colore e altro di un oggetto su altri (MA) |
| `MEASURE` | `ME` | MEASURE (ME): un segno ogni lunghezza data lungo una linea, un arco, un cerchio, una polilinea, una spline o un'ellisse, a partire dall'estremità più vicina al punto scelto. Punti, oppure con Blocco un blocco a ogni segno. |
| `MEASUREGEOM` | `MEA` | Misura una distanza, un raggio, un angolo o un'area (MEA) |
| `MINSERT` |  | MINSERT: inserisce un blocco in righe e colonne in una sola volta. Ognuno è un riferimento a sé, quindi puoi spostare o cancellare uno qualsiasi di essi. |
| `MIRROR` | `MI` | Specchia oggetti rispetto a una linea |
| `MLEADER` | `MLD`, `MLEAD` | Richiamo multiplo: una freccia, una linea di richiamo e una nota, come un unico oggetto (MLD) |
| `MLEADERALIGN` | `MLA` | Allinea i richiami multipli a uno di essi lungo una direzione, a passo uguale, oppure distribuiti tra due punti (MLA) |
| `MLEADERCOLLECT` | `MLC` | Raccoglie più richiami multipli in uno: i loro blocchi in riga o in colonna, oppure le loro note una sotto l'altra (MLC) |
| `MLEADEREDIT` | `MLE` | Aggiunge linee di richiamo a un richiamo multiplo o le rimuove; passa il suo contenuto tra testo e blocco (MLE) |
| `MLINE` |  | Disegna linee parallele insieme, unite agli angoli. |
| `MODELBG` | `MBG` | MODELBG imposta il colore dell'area di disegno nello spazio modello: segue il tema, bianco, grigio, nero o un colore tuo. Il mirino, i colori di selezione e i segni di snap cambiano per restare visibili. Le tavole mantengono il tema. La scelta resta in questo browser, non nel disegno. |
| `MOVE` | `M` | Sposta oggetti con un punto base e un secondo punto |
| `MSPACE` | `MS` | Lavora sul modello attraverso una viewport della tavola aperta (o con doppio clic dentro la viewport). |
| `MTEXT` | `MT`, `T` | Testo di paragrafo: trascina la sua larghezza, poi digita sul posto; Invio inizia un nuovo paragrafo (T) |
| `MVIEW` | `MV` | Una viewport sul modello, su un layout |
| `NAMEDVIEW` | `NV`, `VIEWS` | Viste con nome: salva la vista a schermo (o una finestra) con un nome e torna ad essa (NV) |
| `NCOPY` |  | Copia oggetti da un riferimento a blocco o da un disegno collegato nel disegno, senza esplodere il riferimento. |
| `NEARBY` |  | Dice cosa si trova vicino al cursore, il più vicino per primo, con la distanza e il lato. |
| `NEW` |  | Inizia un nuovo disegno |
| `OBJECTSCALE` | `OBJSCALE` | Scale di annotazione del testo e delle quote annotativi: aggiungi una scala, eliminane una, aggiungi la scala corrente, oppure elencale (ogni viewport le mostra alla dimensione per la propria scala) |
| `OBJOUT` |  | Esporta il modello 3D come OBJ |
| `OFFICESTANDARD` | `OFFSTD` | Lo standard dell'ufficio: altezze del testo su carta, layer, campi del cartiglio e modelli in un unico record. Mostra quello in vigore e da dove viene; Importa un record .json in questo disegno, aggiunge i layer dell'ufficio che mancano, elenca i campi del cartiglio. |
| `OFFSET` | `O` | Copie parallele a una distanza |
| `OFFSETGAPTYPE` |  | OFFSETGAPTYPE: come OFFSET chiude gli spazi agli angoli esterni di una polilinea. 0 prolunga i segmenti, 1 aggiunge un arco, 2 aggiunge un taglio rettilineo. Mantenuto per questa sessione. |
| `OLELIST` | `OLES` | Elenca gli oggetti OLE che un disegno contiene e inserisce una copia dell'immagine di uno di essi dove scegli |
| `OPEN` |  | Apre un DWG o un DXF da questo computer |
| `OPENIN3D` |  | Apre questo disegno nell'app di modellazione 3D, in una nuova scheda (non viene caricato nulla) |
| `OPENING` |  | Scegli una porta o una finestra di un muro: il muro e quell'apertura vengono selezionati, e Proprietà mostra l'apertura nella sua pagina. Anche fare clic su un'apertura fa lo stesso. |
| `OPENINGMODE` |  | Scegli cosa fanno porte e finestre di un muro quando lo allunghi: seguono il suo inizio, oppure restano dove sono, a meno che vengano scelte insieme al muro. |
| `OPTIONKEYS` | `OPTKEYS` | Dai alle opzioni dei comandi lettere proprie (ARRAY.PO, P), in un unico file di testo |
| `ORIGINMARK` | `OMK` | ORIGINMARK mostra o nasconde un piccolo segno sull'origine del disegno, il punto 0,0 del sistema di coordinate globale. È disattivato per impostazione predefinita. La scelta resta in questo browser. |
| `OSNAP` | `DDOSNAP`, `OSNAPSETTINGS`, `SHORTCUTMENU` | Apre il menu snap a oggetto: scegli quali snap sono attivi. Anche clic destro su Snap nella barra di stato. |
| `OVERKILL` |  | Elimina oggetti duplicati e unisce linee e archi sovrapposti o in fila, entro una tolleranza. |
| `PAGESETUP` | `PSETUP` | Impostazioni di pagina: impostazioni di stampa con nome (carta, cosa stampare, scala, scostamento, tabella degli stili di stampa, penna) conservate nel disegno. Creane, modificane, eliminane, impostane una come corrente per una tavola, copiale da un altro disegno, e aggiungi formati carta con margini |
| `PARAMETERS` | `PAR`, `PARAMETERSMANAGER`, `PARAM` | Il pannello Parametri: parametri utente e vincoli dimensionali in un'unica tabella |
| `PARTSLIST` | `PLIST` | Una tabella di elenco parti di ogni componente standard e profilo in acciaio inserito dalla Libreria |
| `PASTEAREA` | `PAREA` | Incolla un'area copiata in MarkupCraft (Copia area) alle sue dimensioni reali, come immagine. |
| `PASTEBLOCK` |  | PASTEBLOCK: incolla ciò che hai copiato come un unico blocco. Il blocco riceve un nome proprio; RENAME gli dà il tuo. |
| `PASTECLIP` |  | Incolla gli Appunti: il contenuto segue il cursore, clic dove va (Ctrl+V) |
| `PASTEORIG` |  | Incolla gli Appunti alle coordinate da cui sono stati copiati (Ctrl+Maiusc+V) |
| `PBEXPORT` | `PBX` | PBEXPORT: salva un blocco e i suoi parametri come file elemento della Libreria. |
| `PBLOCK` | `PARAMBLOCK`, `PBK` | PBLOCK: indica cosa fanno i parametri di un blocco. Aggiungi azioni (allunga, sposta, ruota, scala, specchia, serie, serie polare), grip, tabelle di dimensioni e i valori che un parametro assume. Crea prima i parametri con BPARAMS. |
| `PDF` |  | Dà a CadCraft i file PDF usati dai sottofondi del disegno |
| `PDFADJUST` |  | Dissolvenza, contrasto, monocromia o disattivazione di un sottofondo PDF |
| `PDFATTACH` | `PDFATT` | Collega una pagina PDF come sottofondo (PDFATTACH) |
| `PDFCLIP` |  | Ritaglia un sottofondo PDF su un rettangolo o un poligono |
| `PDFIMPORT` | `PDFIM` | Trasforma linee, riempimenti e testo di una pagina PDF in oggetti del disegno (PDFIMPORT) |
| `PDFLAYERS` |  | Accende o spegne i layer di un sottofondo PDF |
| `PEDIT` | `PE` | Modifica una polilinea: chiudi, apri, unisci, larghezza, adatta curva, spline, decurva, generazione del tipo di linea, inverti; linee, archi e spline possono diventare polilinee |
| `PENPRESSURE` |  | Se la pressione di un tratto di penna imposta lo spessore di linea di ciò che SKETCHFIX e SKETCHLIVE creano (attivo come predefinito). Mantenuto in questo browser. |
| `PHOTOSKETCH` | `PSK` | Trasforma una foto di uno schizzo a mano su carta in linee e archi in scala, raddrizzando la prospettiva e dando a ogni colore di penna il proprio layer. |
| `PICKSTYLE` |  | PICKSTYLE: se selezionare un oggetto di un gruppo seleziona l'intero gruppo (1, l'impostazione iniziale) o solo quell'oggetto (0). Mantenuto per questa sessione. |
| `PLAN` |  | Ruota la vista in modo che l'asse X del SCU (SCU corrente, un SCU salvato, o il Globale) sia orizzontale sullo schermo. Nulla nel disegno si sposta. |
| `PLINE` | `PL` | Una polilinea di segmenti rettilinei e ad arco |
| `PLINECONVERTMODE` |  | Come una spline diventa una polilinea in SPLINEDIT e PEDIT: 0 segmenti rettilinei brevi (indichi i segmenti per campata), 1 archi (indichi una tolleranza; molti meno segmenti) |
| `PLINECONVERTTOL` |  | La distanza massima tra una spline e gli archi che la sostituiscono quando PLINECONVERTMODE è 1 |
| `PLOT` | `PRINT`, `PUBLISH`, `EXPORTPDF` | Stampa in PDF: un layout, oppure il modello a una scala |
| `PLOTSTYLES` | `STYLESMANAGER`, `PSTABLES` | Tabelle degli stili di stampa: definisci come stampa ciascun colore (colore, nero, grigio, inchiostro, spessore di linea); conservate con il disegno (STYLESMANAGER) |
| `POINT` | `PO` | Oggetti punto |
| `POINTCLOUD` | `PC` | la nuvola di punti allegata: sezione, altezza, spessore, colore, dimensione, visibile, zoom, distacco |
| `POINTCLOUDATTACH` | `PCATTACH`, `POINTCLOUDATT` | allega una nuvola di punti (LAS, LAZ, XYZ, PTS) sotto il disegno |
| `POLARANG` |  | Il passo del tracciamento polare in gradi (90, 45, 30, 22.5, 15 …) |
| `POLYGON` | `POL` | Un poligono regolare |
| `PRESSPULL` |  | Spinge o tira una faccia di un solido (3D) |
| `PREVIEWFILE` | `PVF` | PREVIEWFILE: vedi le immagini di anteprima salvate nei file DWG e DXF, poi apri quello che vuoi. |
| `PROPERTIES` | `PR`, `PROPS`, `CH`, `MO`, `DDMODIFY` | Apre il pannello Proprietà (anche Ctrl+1, o doppio clic su un oggetto) |
| `PROPERTIESCLOSE` | `PRCLOSE` | Richiude il pannello Proprietà sul bordo della finestra |
| `PSPACE` | `PS` | Esce dalla viewport in cui stai lavorando e torna alla tavola (o con doppio clic fuori di essa). |
| `PUBLISH` | `-PUBLISH` | Stampa più tavole, o tutte, in un unico PDF (una pagina e un segnalibro per tavola) |
| `PURGE` | `PU` | Rimuove le definizioni di blocchi che nulla usa |
| `QDIM` |  | Quota rapida: quota più oggetti in una volta (continua, di base, sfalsata, ordinata, raggio o diametro) |
| `QPMODE` | `QP` | Proprietà rapide accanto al cursore attive o no |
| `QRCODE` |  | Inserisce un codice QR per un testo o un link come geometria normale che si stampa, si esporta e si incide. Seleziona un codice ed esegui di nuovo QRCODE per cambiarne il testo. |
| `QSELECT` | `QS` | Selezione rapida: ogni oggetto di un tipo il cui layer, colore, dimensione o nome corrisponde (QS) |
| `RASTERSNAP` |  | Attiva o disattiva lo snap alle linee delle tavole scansionate. |
| `RAY` |  | Semiretta: una linea di costruzione da un punto, senza fine in una direzione. |
| `RECOVER` |  | Apre un DXF o un DWG danneggiato: salta ciò che non può essere letto invece di rifiutare il file, dice cosa è stato saltato, poi controlla e ripara il disegno come fa AUDIT. |
| `RECTANG` | `REC`, `RECTANGLE` | Una polilinea chiusa da due angoli |
| `REDLINE` | `RDL` | Redline a revisione: leggi il pacchetto di redline scritto da MarkupCraft, accetta o rifiuta ogni modifica, applica una nuvola alle modifiche accettate con un registro di revisione, e salva il file delle risposte (RDL) |
| `REDO` |  | Ripristina ciò che è stato annullato |
| `REFCLOSE` |  | Termina la modifica di un blocco sul posto: salvalo, oppure scarta le modifiche |
| `REFEDIT` |  | Modifica un blocco sul posto, dove si trova un suo riferimento, con il resto del disegno attenuato, mostrato o nascosto come scegli; REFCLOSE lo salva |
| `REGAPP` |  | Registra un nome di applicazione così che i dati estesi possano essere agganciati sotto di esso. Invio da solo elenca i nomi registrati. |
| `REGEN` | `RE` | Ricostruisce ciò che è disegnato in questa scheda a partire dal disegno |
| `REGENALL` | `REA` | Ricostruisce ciò che è disegnato in ogni scheda, riquadro e disegno aperto |
| `REGION` | `REG` | REGION (REG): crea regioni piane da oggetti chiusi, o da linee, archi e polilinee che chiudono un anello testa a coda. UNION, SUBTRACT e INTERSECT combinano poi le regioni, e MASSPROP ne fornisce le proprietà di sezione. |
| `REGISTERSCANS` | `REGSCAN`, `SCANREG` | Registra più scansioni: le posiziona in un unico riquadro con coppie di punti scelti o coordinate di bersagli, le affina con ICP, esporta un unico file LAS o E57 |
| `REINIT` |  | Ricarica il file dei tuoi alias |
| `RENAME` | `-RENAME`, `REN` | Rinomina un layer o un blocco (ogni oggetto o riferimento lo segue) |
| `REVCLOUD` | `RC` | Nuvola di revisione: arrotonda un rettangolo, un poligono, un percorso a mano libera o un oggetto (RC) |
| `REVOLVE` | `REV` | Ruota oggetti 2D chiusi attorno a un asse in solidi (3D) |
| `ROTATE` | `RO` | Ruota oggetti attorno a un punto base |
| `SAMPLES` | `SAMPLE` | Apre uno dei disegni campione di CadCraft (un insieme architettonico, un as-built) per imparare |
| `SAVE` | `QSAVE` | Scarica il disegno nel suo formato (DWG o DXF) |
| `SAVEAS` |  | Scarica il disegno come DWG o DXF: scegli quale |
| `SAYSEL` |  | Dice cosa è selezionato, una frase per oggetto. |
| `SCALE` | `SC` | Scala oggetti attorno a un punto base |
| `SCALELISTEDIT` | `SCALELIST` | Aggiungi, modifica ed elimina le scale proprie del disegno; compaiono nelle liste di scale di viewport e di stampa e vengono salvate nel file (SCALELIST) |
| `SCANALIGN` | `SCL` | Allinea una tavola scansionata a due punti: la sposta, la ruota e, se scegli, la scala. |
| `SCANATTACH` | `SCA`, `SCANIMAGE` | Inserisce un disegno scansionato: un PNG, JPEG o TIFF (una pagina o tutte le pagine di un file multipagina) oppure una pagina PDF che è un'immagine. |
| `SCANCLEAN` | `SCC` | Rende una tavola scansionata in bianco e nero e rimuove i puntini. |
| `SCANCROP` | `SCR` | Ritaglia una tavola scansionata su una finestra. |
| `SCANDESKEW` | `SCD` | Trova l'angolo con cui giacciono le linee lunghe della tavola scansionata e la raddrizza quando accetti l'angolo. |
| `SCANERASE` | `SCE` | Cancella un'area di una tavola scansionata: un rettangolo, un poligono o un lazo. |
| `SCANINFO` | `SCI` | Mostra il file originale della tavola scansionata e i passaggi fatti da allora. |
| `SCANSCALE` | `SCS` | Scala una tavola scansionata: scegli due punti su di essa e digita la distanza reale tra loro. |
| `SCANTRACE` | `SCT` | Traccia una tavola scansionata in linee e archi su un nuovo layer, con una tolleranza che imposti. Testo e tratteggi restano raster. |
| `SELALL` |  | SELALL aggiunge ogni oggetto modificabile. |
| `SELARC` |  | SELARC aggiunge ogni arco. |
| `SELBLOCK` | `SELINSERT` | SELBLOCK aggiunge ogni riferimento a blocco. |
| `SELCIRCLE` |  | SELCIRCLE aggiunge ogni cerchio. |
| `SELCOLOR` | `SELCOLOUR` | SELCOLOR aggiunge ogni oggetto disegnato in un colore che digiti o scegli da un oggetto. |
| `SELCRV` | `SELCURVE` | SELCRV aggiunge ogni arco, cerchio, ellisse, polilinea e spline. |
| `SELDIM` |  | SELDIM aggiunge ogni quota. |
| `SELDUP` | `SELDUPLICATES` | SELDUP aggiunge le copie in più degli oggetti disegnati due o più volte (quelle che OVERKILL eliminerebbe); la prima di ciascuno resta fuori. |
| `SELECT` |  | Seleziona oggetti ora (per P, Precedente, nel comando successivo) |
| `SELECTALL` | `AI_SELALL` | Seleziona ogni oggetto modificabile in questa scheda (Ctrl+A) |
| `SELECTSIMILAR` | `SIM` | Seleziona ogni oggetto come quelli che scegli: stesso tipo, layer e colore (SIM) |
| `SELHATCH` |  | SELHATCH aggiunge ogni tratteggio. |
| `SELINVERT` |  | SELINVERT seleziona ciò che ora non è selezionato. |
| `SELLAST` |  | SELLAST aggiunge l'ultimo oggetto disegnato. |
| `SELLAYER` |  | SELLAYER aggiunge ogni oggetto su un layer che digiti o scegli da un oggetto. |
| `SELLINE` |  | SELLINE aggiunge alla selezione ogni linea modificabile. |
| `SELNONE` |  | SELNONE cancella la selezione. |
| `SELPOINT` |  | SELPOINT aggiunge ogni punto. |
| `SELPOLY` | `SELPOLYLINE` | SELPOLY aggiunge ogni polilinea. |
| `SELPREV` | `SELPREVIOUS` | SELPREV aggiunge gli oggetti della selezione precedente. |
| `SELTEXT` |  | SELTEXT aggiunge ogni testo e testo di paragrafo. |
| `SHAPEFILL` | `SFILL` | SHAPEFILL dà alle forme chiuse un riempimento proprio: pieno, un motivo di tratteggio, mattoni o legno a grandezza reale, oppure nessuno. Il riempimento è un tratteggio collegato alla sua forma, quindi selezionare la forma seleziona anche il riempimento, e spostare, allungare e cancellare la forma fa lo stesso sul riempimento. Un file lo conserva come polilinea e tratteggio collegato. RECTANG e PLINE hanno la stessa opzione Riempimento. |
| `SHEETSET` | `SSM`, `SHEETSETMANAGER` | Mostra il pannello Set di tavole: tavole di molti disegni, numerate, pubblicate come un unico PDF. |
| `SHORTCUTS` | `KEYS` | Assegna a qualsiasi comando un tasto proprio (Ctrl o Alt con una lettera, o un tasto funzione libero), conservato in questo browser o nell'app desktop. |
| `SHXFONTS` | `SHX` | Dà a CadCraft font SHX da una cartella o da file, così gli stili di testo che li nominano disegnano con essi (elenca, rimuovi, inverti) |
| `SKETCHFIX` | `SKF` | Disegna tratti a mano libera; ciascuno diventa una linea, un cerchio, un arco, un rettangolo o una polilinea pulita, squadrata e unita alle altre. |
| `SKETCHLIVE` | `SKL` | Schizza con una penna: ogni tratto diventa una linea, un cerchio, un arco o un rettangolo preciso mentre sollevi la penna, agganciato al disegno, con la sua dimensione da digitare sopra. |
| `SPLINE` | `SPL` | Disegna una spline attraverso dei punti (o con un poligono di controllo), oppure trasforma in spline una polilinea |
| `SPLINEDIT` | `SPE` | Modifica una spline: punti di adattamento, punti di controllo e pesi, apri o chiudi, inverti, oppure convertila in polilinea |
| `SPLIT` |  | Divide l'area di disegno in riquadri (come VPORTS sul modello; anche da una tavola) |
| `STEELMEMBER` | `SMEMBER` | Un elemento in acciaio in 3D da un profilo standard: due punti (una trave) oppure un punto base e un'altezza (Colonna) |
| `STLOUT` |  | Esporta il modello 3D come STL (millimetri) |
| `STRETCH` | `S` | Stira: trascina una finestra di intersezione sulle estremità per spostare; ciò che è dentro si sposta, il resto resta (S) |
| `STYLE` | `ST`, `TEXTSTYLE`, `DDSTYLE` | Stili di testo: il font, l'altezza, la larghezza e l'inclinazione che prende il nuovo testo (la finestra di dialogo; -STYLE nella riga di comando) |
| `SUBTRACT` | `SU` | Sottrae solidi da altri (3D), oppure regioni 2D da regioni |
| `SWBOUT` | `SWMACRO` | Scarica una macro per SolidWorks (.swb) che ricostruisce il modello come un unico schizzo vincolato |
| `SWEEP` |  | Fa scorrere oggetti 2D chiusi lungo un percorso (linea, polilinea, arco, cerchio) per creare solidi (3D) |
| `TABLE` | `TB` | Crea una tabella: righe e colonne, oppure da celle di un foglio di calcolo negli Appunti o da un file CSV |
| `TABLEDIT` | `TABLEEDIT`, `TABEDIT` | Modifica una tabella: digita in una cella, inserisci ed elimina righe e colonne, dimensioni, celle unite, allineamento |
| `TABLEEXPORT` |  | Salva ciò che una tabella mostra come file CSV |
| `TABLEPASTE` | `PASTETABLE` | Crea una tabella da celle di un foglio di calcolo negli Appunti |
| `TABLESTYLE` | `TS` | Stili di tabella: altezze del testo, allineamento, margine e bordi per le righe di titolo, intestazione e dati |
| `TAGS` |  | Etichette sui riferimenti a blocchi: definisci un'etichetta (tipo, valori ammessi, blocchi a cui si applica), impostala sui riferimenti selezionati, e elencali come tabella che puoi salvare come CSV |
| `TEXT` | `DT`, `DTEXT` | Testo su una riga; Invio inizia la riga successiva |
| `TEXTEDIT` | `ED`, `DDEDIT` | Modifica il testo sul posto: scegli un testo (o fai doppio clic su di esso) (ED) |
| `TEXTMASK` | `TMASK` | Mette una maschera di sfondo dietro i testi (lo sfondo del disegno o un colore), oppure la toglie. |
| `TEXTPATH` | `ARCTEXT`, `TEXTONPATH` | Imposta il testo lungo una linea, un arco, un cerchio, una polilinea, una spline o un'ellisse: lato, distanza, giustificazione (anche Adatta), spaziatura tra le lettere, inverti. Ogni lettera è un testo a riga singola normale, raggruppato. |
| `TEXTTOFRONT` |  | Porta tutti i testi, le quote e i richiami davanti a tutto il resto. |
| `TOOLBAR` |  | Sceglie cosa mostrano i pulsanti della barra degli strumenti: icone e testo, solo icone, oppure solo testo (Ctrl+F1) |
| `TOOLBARDOCK` | `TBDOCK` | Mette la barra degli strumenti in alto, in basso, a sinistra o a destra della finestra |
| `TOOLBARROWS` |  | Sceglie quante righe usa la barra degli strumenti: adatta al contenuto, 2 o 1 (Maiusc+Ctrl+F1) |
| `TOPAREA` |  | Rende standard o compatte le barre sopra il disegno |
| `TOUCHCROSSHAIR` | `TCX` | Mirino spostato per disegnare con un dito: un dito muove un mirino posto sopra e di lato, così il dito non copre il punto scelto. Sollevare il dito non sceglie nulla; il pulsante Clic o un tocco con un secondo dito sceglie al mirino, e tenere premuto Clic mentre ti muovi trascina. Una pressione prolungata o il pulsante Invio è Invio. Due dita spostano e ingrandiscono. Opzioni: ON, OFF, Auto (attivo solo dove un dito è l'unico puntatore), Distanza, Lato. |
| `TOUR` | `TUTORIAL` | Ripete la guida al primo disegno in sei passi |
| `TRIM` | `TR` | Taglia oggetti fino a dove altri li attraversano: clic su un pezzo, trascina attraverso più pezzi, oppure Shift+clic per estendere |
| `TRIMEXTENDMODE` |  | Come TRIM e EXTEND iniziano: 1 Rapido (ogni oggetto è un bordo di taglio o un limite), 0 Standard (prima scegli i bordi) |
| `TTR` |  | Un cerchio tangente a due oggetti, con un raggio che indichi tu (come CIRCLE T) |
| `TURNLEFT` |  | Ruota la vista di 90° a sinistra (antiorario): Z del SCU -90, e la vista segue. Nulla nel disegno si sposta. |
| `TURNRIGHT` |  | Ruota la vista di 90° a destra (orario): Z del SCU 90, e la vista segue. Nulla nel disegno si sposta. |
| `TURNWORLD` |  | Torna al globale: SCU Globale, e la vista torna orizzontale. |
| `TWEEN` | `TW` | Crea curve intermedie tra due curve: quante, abbinate per parametro o per lunghezza d'arco, eventualmente riadattate con meno punti di controllo. Le nuove curve sono spline. |
| `TXT2MTXT` | `T2M` | Unisce testi a una riga in un testo di paragrafo, dall'alto in basso. |
| `UCS` |  | Il tuo sistema di coordinate: un'origine e un asse X (origine, angolo Z, 3punti, OGgetto, Precedente, Globale, NOme). I punti digitati, ortho, il tracciamento polare, la griglia e il nuovo testo lo seguono; la vista ruota in modo che il suo asse X sia orizzontale. Nulla nel disegno si sposta. |
| `UNDO` | `U` | Annulla l'ultimo comando |
| `UNGROUP` |  | UNGROUP: separa i gruppi. Seleziona oggetti dei gruppi, oppure dai un Nome. Gli oggetti restano nel disegno. |
| `UNION` | `UNI` | Unisce solidi in uno (3D), oppure regioni 2D in un'unica regione |
| `UNISOLATEOBJECTS` | `UNISOLATE`, `UNHIDE` | Mostra di nuovo ogni oggetto nascosto da ISOLATEOBJECTS o HIDEOBJECTS. |
| `UNITS` | `UN`, `DDUNITS` | Come vengono mostrate e digitate le lunghezze: decimali, piedi e pollici, frazioni (UN) |
| `UPDATEFIELD` | `UPDATEFIELDS` | Ricalcola i campi e scegli quando si aggiornano da soli |
| `USDOUT` |  | Esporta il modello 3D come USD (testo .usda, binario .usdc o un pacchetto .usdz) |
| `VIEW` | `-VIEW`, `V` | Viste 3D standard, prospettiche o parallele (3D) |
| `VIEWBASE` | `FLATSHOT` | Inserisce una vista piatta 2D dei solidi 3D (fronte, alto, lato o isometrica, linee nascoste tratteggiate) su una tavola o nel modello |
| `VIEWLABEL` | `VL` | Un titolo di vista su una tavola che mostra il nome della vista della sua viewport, e cambia con essa. |
| `VOICE` |  | Attiva o disattiva i comandi vocali. Sono riconosciuti su questo computer. |
| `VPCLIP` |  | Ritaglia una viewport di tavola su un oggetto chiuso o un poligono disegnato; Canc la riporta a rettangolo |
| `VPLAYER` |  | Congela o scongela layer solo in alcune viewport (Congela, Scongela, Reimposta), e sceglie quali layer le nuove viewport iniziano congelati (Vpvisdflt). |
| `VPORTS` | `VIEWPORTS` | Divide l'area di disegno in riquadri, ciascuno con la propria vista (su una tavola: una viewport, come MVIEW) |
| `VPVIEW` |  | Imposta ciò che una viewport mostra: scegli una finestra sul modello |
| `VSCURRENT` | `VS`, `SHADEMODE` | Stile visivo della vista 3D: ombreggiato, bordi, linea nascosta, struttura metallica, raggi X |
| `WALL` | `WA` | Disegna muri 2D come una polilinea. Si uniscono e portano porte e finestre. |
| `WALLARC` | `WARC` | Disegna un arco di muri. I muri in pianta sono diritti, quindi l'arco è disegnato come brevi muri diritti (15 gradi ciascuno) che si uniscono. |
| `WALLDELSEG` |  | Elimina un pezzo di muro tra due punti. Ciò che resta rimane come uno o due muri. |
| `WALLDIM` |  | Digita un nuovo valore per una quota: il muro all'estremità lontana si sposta perpendicolare a sé stesso, il muro al primo estremo resta, e i muri uniti lo seguono. Quando un'estremità è su una porta o una finestra, quella porta o finestra scorre invece lungo il suo muro. |
| `WALLDISJOIN` |  | Scegli un muro vicino a un'estremità per vietare le unioni a quell'estremità: l'estremità è disegnata squadrata e niente la segue. Sceglilo di nuovo per consentirle. |
| `WALLGRID` |  | Blocca un muro a una linea di griglia: lungo di essa, oppure un'estremità su di essa. Sposta la linea con GRIDMOVE e il muro la segue. |
| `WALLHOLD` |  | Allinea e blocca: un muro mantiene il suo posto rispetto a un altro muro (sulla sua linea, oppure alla distanza che ha). Se uno si sposta, l'altro lo segue. |
| `WALLHOLDDIM` |  | Blocca la distanza tra due muri paralleli. Se uno si sposta, l'altro lo segue per mantenerla. |
| `WALLHOLDS` |  | Elenca i blocchi sui muri. |
| `WALLJOIN` | `WJ` | Unisce due muri: entrambi arrivano al punto in cui si incontrano le linee di mezzeria e formano un angolo, oppure uno termina sull'altro per fare una T. Clic su ogni muro sulla parte da mantenere. |
| `WALLJOINS` |  | Dà a ogni muro di un disegno più vecchio il suo id e memorizza le unioni tra loro. Accade anche alla prima modifica. |
| `WALLJOINSTYLE` |  | Clic su un angolo dove due muri si incontrano testa a coda per cambiarne il disegno: a spigolo, di testa, squadrato. T scambia quale muro attraversa. |
| `WALLOFFSET` | `WO` | Sposta un muro squadrato a sé stesso di una distanza (i muri uniti lo seguono), oppure crea una copia a quella distanza. |
| `WALLPICK` |  | Crea muri su una linea o una polilinea nel disegno, con le linee unite ad essa se rispondi Sì. |
| `WALLPOLY` | `WP` | Disegna muri intorno a un poligono regolare di 3-64 lati, come POLYGON. |
| `WALLRECT` | `WR` | Disegna quattro muri uniti da due angoli opposti, come RECTANG. |
| `WALLREJOIN` |  | Rende di nuovo un unico muro due parti di un muro. La prima mantiene il suo posto nel disegno. |
| `WALLROT` |  | Disegna quattro muri uniti come un rettangolo ruotato a qualsiasi angolo: il primo lato, poi quanto è lontano l'altro lato. |
| `WALLSPLIT` | `WS` | Divide un muro in due in un punto o dove incrocia un altro muro. Le parti restano unite, salvo che tu chieda un varco o estremità libere. Porte e finestre vanno con la loro parte. |
| `WALLSPLITGAP` |  | Divide un muro lasciando un varco: digita il varco, scegli il muro, poi il punto. Le parti hanno estremità libere e possono essere riunite. |
| `WALLSTRETCH` |  | Stira con una finestra: le estremità dei muri che vi cadono dentro si spostano, i muri interamente dentro si spostano per intero, e i muri che terminano sui loro lati scorrono con loro. |
| `WALLTAN` |  | Continua un muro con un arco che se ne stacca lungo il muro (disegnato come brevi muri diritti). |
| `WALLTRACE` |  | Crea muri intorno alla più piccola area chiusa di linee e muri attorno al punto che clicchi. |
| `WALLUNHOLD` |  | Toglie i blocchi da un muro (e i blocchi di altri muri verso di esso). |
| `WBLOCK` | `W`, `-WBLOCK` | Scrive un blocco, alcuni oggetti o l'intero disegno in un nuovo file DWG o DXF (W) |
| `WEDGE` | `WE` | Un cuneo: due angoli e un'altezza; scende dal primo angolo (3D) |
| `WHEREAMI` | `WHERE` | Dice dove si trova il cursore. |
| `WHOHAS` |  | Dice chi ha aperto un disegno. CadCraft Studio conserva un piccolo file di blocco accanto a ogni disegno aperto (Piano.dwg.cclock: chi, da quando, quale versione) e lo rimuove alla chiusura. Opzioni: Corrente (il disegno aperto), File (scegline uno), Cartella (ogni disegno aperto in una cartella), Percorso (digitalo), Nome (il nome visto dagli altri). Un blocco non aggiornato da cinque minuti è detto obsoleto. Non disponibile in un browser. |
| `WINDOW` | `WN` | Inserisce una finestra in un muro. |
| `XATTACH` | `XA` | Collega un altro DWG o DXF in questo disegno, mostrato in sola lettura (XREF li elenca e li ricarica) |
| `XCLIP` | `XC` | Ritaglia riferimenti a blocchi e disegni collegati su un rettangolo o un poligono, oppure ne rimuove il ritaglio. |
| `XDATA` |  | Aggiunge, sostituisce, cambia o rimuove i dati estesi di un'applicazione sugli oggetti selezionati. Gli elementi sono testo, numeri reali, interi, punti, nomi di layer, handle e parentesi di controllo. |
| `XDLIST` | `XDL` | Elenca i dati estesi degli oggetti selezionati, per nome di applicazione. |
| `XLINE` | `XL` | Linea di costruzione, senza fine in entrambe le direzioni: per due punti, orizzontale, verticale, ad angolo, bisettrice di un angolo, o sfalsata da una linea. |
| `XREF` | `XR`, `-XREF` | Disegni collegati (riferimenti esterni): elenca, collega, ricarica, lega, stacca |
| `ZOOM` | `Z` | Estensioni, oppure una finestra |
