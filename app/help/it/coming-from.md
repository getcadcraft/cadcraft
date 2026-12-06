---
title: Provenienti da altri programmi di disegno
summary: Come i comandi, i tasti e le abitudini conosciuti corrispondono a CadCraft, e le differenze che mettono in difficoltà i disegnatori esperti.
keywords: passaggio, differenze, migrazione, abitudini, alias, input dinamico, pickfirst, pickadd, qsave, saveas, salva con nome, mtext, ctb, tracciamento polare, xref, scorciatoie da tastiera, familiare, copyclip, pasteclip, pasteorig, copybase, appunti
from: 3f3a60fc
---

Se si è usato AutoCAD, o un programma costruito sullo stesso modello, quasi tutto ciò che si conosce funziona qui: la riga di comando, alias come `L`, `C`, `TR` e `O`, Invio o Space per ripetere, la selezione a finestra e a intersezione, lo snap a oggetto su F3, Ortho su F8, lo spazio modello con layout e viewport. Questa pagina elenca ciò che corrisponde direttamente, poi le differenze che sorprendono. Leggere la seconda metà anche se si scorre la prima.

## Ciò che corrisponde direttamente

| Abitudine | In CadCraft |
|---|---|
| `L`, `PL`, `C`, `A`, `REC`, `POL`, `EL`, `PO`, `T`, `DT` | Stessi comandi, stessi alias |
| `M`, `CO`, `RO`, `SC`, `MI`, `O`, `TR`, `EX`, `F`, `X`, `E` | Uguale |
| `DLI`, `DAL`, `DAN`, `DRA`, `DDI`, `DCO`, `DBA` | Stessi comandi di quotatura |
| `DIMSCALE`, `DIMTXT`, `DIMASZ`, `DIMDEC`, `DIMGAP`, `DIMEXE`, `DIMEXO` digitati sulla riga di comando | Uguale, per le nuove quote |
| `B` per creare un blocco, `I` per inserire, `PU` per eliminare | Uguale (purge rimuove solo i blocchi inutilizzati) |
| `LAYOUT`, `MV`, `PLOT`, `DI`, `ID`, `LI`, `Z` poi `E` o `W` | Uguale |
| Digitare `_LINE` o `-LAYER` da uno script o per abitudine | Il `_`, `-`, `.` o `'` iniziale viene ignorato |
| Invio o Space su una richiesta vuota ripete l'ultimo comando | Uguale |
| Esc annulla; Esc di nuovo cancella la selezione | Uguale |
| `@dx,dy`, `@d<a`, angoli digitati in senso antiorario da est | Uguale |
| Finestra da sinistra a destra, intersezione da destra a sinistra, clic-clic; premere e trascinare per un lazo, Space cicla tra finestra, intersezione e recinto (LASSOMODE) | Uguale |
| Selezionare prima, poi il comando (nome-verbo) | Uguale; un comando concluso cancella la selezione |
| `ALL` e `L` a Seleziona oggetti | Uguale |
| Shift+clic rimuove dalla selezione | Uguale. Le impostazioni possono far sostituire la selezione con un clic, come fa PICKADD 0: vedi [Impostazioni di CadCraft](topic:settings) |
| Ctrl+C, Ctrl+X, Ctrl+V, Ctrl+Shift+V (COPYCLIP, CUTCLIP, PASTECLIP, PASTEORIG), COPYBASE | Stessi comandi e tasti; incollando, la copia si posiziona dal suo angolo in basso a sinistra, come fa PASTECLIP |
| F3 snap a oggetto, F7 griglia, F8 Ortho | Stessi tasti |
| Doppio clic sulla rotellina per zoom su estensione | Uguale |
| Il testo specchiato resta leggibile | Uguale (come con MIRRTEXT 0) |
| Ctrl+Z, Ctrl+Y, Ctrl+S, Ctrl+O, Ctrl+P, Ctrl+A | Uguale; su Mac funziona anche Command |

Il [Riferimento dei comandi](topic:commands) elenca ogni comando e alias.

:::tip
Se si preferisce la barra multifunzione di AutoCAD, scegliere lo stile di menu {{ui:Disegno classico}} in {{ui:Impostazioni}} › {{ui:CadCraft}} › {{ui:Menu, tasti e mouse}}: schede Home, Inserisci, Annotazioni, Parametrico, Vista, Gestisci e Uscita sopra la stessa riga di comando, e il pulsante centrale fa pan mentre il clic destro è Invio. Vedi [Menu, tasti e mouse](topic:menus-keys-and-mouse).
:::

La [mappa dei comandi](topic:command-map) elenca ogni comando di CadCraft con i nomi brevi, e la [scheda di riepilogo](topic:cheat-sheet) i 40 più usati (anche come PDF di una pagina).

## Differenze che colgono di sorpresa

### Le coordinate digitate sono assolute

Con l'input dinamico attivo, l'altro programma tratta un `100,0` digitato per un secondo punto come relativo. **La riga di comando di CadCraft non lo fa:** lì `x,y` è sempre misurato dall'origine. Con {{ui:Dinam.}} ({{key:F12}}) attivo, usare invece i suoi campi: distanza, {{key:Tab}}, angolo. Usare `@100,0` per "100 a destra dell'ultimo punto", oppure spostare il mirino nel verso giusto e digitare un semplice `100`.

### Shift salta gli snap; non attiva Ortho

Tenendo premuto Shift mentre si fa clic si ignorano gli snap a oggetto per quel clic. Non attiva temporaneamente Ortho. Usare F8 oppure il pulsante {{ui:Ortho}}.

### Il clic destro è sempre Invio

Non c'è un menu del clic destro. Un clic destro nel disegno è Invio: conclude un comando, termina una selezione o ripete l'ultimo comando. Durante uno spostamento con grip o un riquadro di selezione, annulla. Trascinare con il pulsante destro per fare pan.

### Niente pan con la barra spaziatrice

Space è Invio, quindi tenere premuto Space e trascinare non fa pan. Fare pan con il pulsante centrale o destro, oppure ridurre e poi ingrandire di nuovo in un altro punto con la rotellina.

### Rifila ed Estendi

Rifila ed Estendi partono in modalità Rapida: ogni oggetto visibile è un bordo di taglio o un limite, il pezzo sotto il puntatore mostra cosa verrà eliminato, un percorso trascinato rifila ogni pezzo che attraversa, e un oggetto che nulla attraversa viene cancellato. {{key:Shift}} alterna tra rifila ed estendi. `O` passa alla modalità Standard (prima si scelgono i bordi), `F` e `C` sono recinto e intersezione, `E` è EDGEMODE, `R` cancella. Non esiste un'opzione `P` (Proietta): CadCraft rifila nel piano del disegno.

### Raccordo e smusso

{{cmd:FILLET}} e {{cmd:CHAMFER}} accettano le opzioni che si conoscono: Annulla (U), Polilinea, Raggio (oppure Distanza, Angolo e Metodo (E)), Rifila (T) e Multiplo, e {{key:Shift}}+clic per uno spigolo vivo. Un raccordo tra una polilinea e una linea aggiunge l'arco come oggetto proprio invece di unirlo alla polilinea, e gli spigoli di polilinea accanto a un segmento ad arco restano come sono.

### Testo a paragrafo e testo su una riga

`T`, `MT` e `MTEXT` sono testo a paragrafo digitato sul posto, con larghezza, interlinea e allineamento; `DT` e `DTEXT` sono testo su una riga, come lo si conosce. Non ci sono stili di testo né colonne, e per ora non si può digitare formattazione nel testo (grassetto, frazioni sovrapposte); la formattazione che arriva in un file viene conservata, disegnata e salvata (vedi [Aggiungere testo ed etichette](topic:text#formatting-inside-paragraph-text-from-other-programs)). Tutto viene disegnato con un carattere in stile Helvetica.

### Salva significa "scarica una copia"

{{key:Mod+S}}, `SAVE` e `QSAVE` scaricano una copia nel formato del disegno: un DWG aperto si salva come DWG, un DXF come DXF. Nel browser non si sovrascrive nulla sul posto, e i file aperti non vengono mai modificati. In CadCraft Studio, {{key:Mod+S}} riscrive il file aperto.

`SAVEAS` ({{key:Mod+Shift+S}}) è una piccola finestra di dialogo, non un esploratore di file: scegliere {{ui:DWG}} (con la sua {{ui:Versione}}, da AutoCAD 2000 a 2018), {{ui:DXF R12}} oppure {{ui:DXF 2000}} (versioni da 2000 a 2018, testo o binario) e fare clic su {{ui:Salva}}. Il browser decide dove va il download. `DXFOUT` scarica sempre DXF R12.

Un DWG aperto si salva nella versione in cui è arrivato; un nuovo disegno si salva nel formato AutoCAD 2000 a meno che non se ne scelga un altro. Tavole, quote e motivi di tratteggio vengono conservati. Vedi [File: cosa si apre, cosa si salva](topic:files#saving).

### Layer: più semplici

- Ogni modifica di layer (acceso, congela, blocca, colore, stampa, tipo di linea, spessore di linea, layer corrente) è un passo di annullamento.
- Spento e congelato hanno lo stesso effetto in CadCraft.
- I layer che un disegno congela in un viewport restano congelati lì: a schermo, nelle stampe e quando si salva come DWG o DXF.
- Un viewport che mostra un layer con colore, tipo di linea, spessore di linea o trasparenza propri continua a farlo a schermo, nelle stampe e in un DWG salvato (DXF conserva le impostazioni proprie del layer; il salvataggio lo segnala). Cambiare queste impostazioni per viewport non è ancora implementato.
- Il gestore {{cmd:LAYER}} elenca ogni layer con i suoi interruttori, e {{cmd:LAYERSTATE}} salva e ripristina gli stati dei layer; {{cmd:RENAME}}, {{cmd:LAYMRG}} e {{cmd:LAYDEL}} rinominano, uniscono ed eliminano i layer. Tipi di linea e spessori si impostano nel pannello destro (vedi [Spessori di linea e tipi di linea](topic:units-papers-scales#line-weights-and-linetypes)); {{cmd:LAYISO}}, {{cmd:LAYOFF}}, {{cmd:LAYFRZ}} e {{cmd:LAYMCUR}} lavorano scegliendo un oggetto; {{cmd:LAYWALK}} scorre i layer uno alla volta.
- Salvando in DXF R12 i nomi dei layer vengono scritti in maiuscolo. Un DWG li conserva come sono stati digitati.

### Stili di quotatura

`DIMSTYLE` apre un gestore per stili con nome (nuovo, modifica, imposta corrente, confronta, applica). `DIMSCALE` e le altre impostazioni cambiano ancora ciò che usano le nuove quote, e ogni quota conserva le proprie dimensioni, modificabili anche nel pannello Proprietà. Lo stile corrente non viene salvato nel file. Le quote seguono il formato delle lunghezze del disegno (decimale, oppure piedi e pollici con {{cmd:UNITS}}), oppure il proprio {{ui:Formato}}. Vedi [Impostare le dimensioni delle quote](topic:dimension-settings).

### La stampa è più semplice

Le tabelle degli stili di stampa funzionano per colore, come i file CTB: Monocromatico, Colore e Scala di grigi sono integrati, si può crearne di propri, e ogni tavola conserva la sua tabella. La lettura dei file CTB è costruita sulla descrizione pubblicata ed è stata provata solo su file creati da noi; le tabelle con nome (STB) e le impostazioni di pagina non sono ancora implementate. Le linee si stampano con il loro spessore, le altre con una sola larghezza di penna. Le tavole si stampano in scala 1:1 sulla propria carta; il modello si stampa a una scala scelta o adattata. Vedi [Stampare in PDF](topic:plot-pdf).

### Lavorare dentro un viewport

Come si conosce: fare doppio clic dentro un viewport (oppure digitare {{cmd:MSPACE}}) per lavorare sul modello attraverso di esso, e doppio clic fuori (oppure {{cmd:PSPACE}}) per tornare alla tavola. Dentro, pan e zoom cambiano ciò che mostra il viewport, a meno che la sua visualizzazione non sia bloccata; in tal caso spostano la tavola. Fare clic su una scheda sotto il disegno esce anche dal viewport. Vedi [Lavorare sul modello attraverso un viewport](topic:sheets-and-viewports#work-on-the-model-through-a-viewport).

### Tracciamento e input dinamico sì, snap alla griglia non ancora

La griglia serve solo per guardare; i punti non vi si agganciano (non c'è una modalità di snap F9). Il tracciamento polare ({{key:F10}}, passo impostato con {{cmd:POLARANG}}) e il tracciamento da snap a oggetto ({{key:F11}}: fermarsi su un punto di snap per acquisirlo) funzionano come si conosce; vedi [Agganciare agli oggetti](topic:object-snaps#polar-tracking). L'input dinamico ({{key:F12}}) mostra distanza e angolo (o X e Y) accanto al mirino; vedi [Immissione di coordinate e distanze](topic:coordinate-entry#dynamic-input).

### Piedi e pollici

Scegliere {{ui:Formato delle lunghezze}} {{ui:Architettura}} o {{ui:Ingegneria}} (oppure digitare {{cmd:UNITS}}), e digitare le lunghezze come si conosce: `12'6"`, `12'6-1/2"`. Usare un trattino, non uno spazio, prima di una frazione: {{key:Space}} è {{key:Enter}}. Impostare anche {{ui:Unità}} su {{ui:Pollici}}, così le tavole e le stampe offrono scale architettoniche. Il formato viene conservato nei file DWG e DXF salvati. Vedi [Piedi e pollici](topic:units-papers-scales#feet-and-inches-and-fractions).

### Copia e incolla restano dentro CadCraft

{{key:Mod+C}}, {{key:Mod+X}} e {{key:Mod+V}} copiano, tagliano e incollano oggetti all'interno di un disegno, tra disegni e tra le schede di CadCraft nello stesso browser. Gli appunti sono quelli di CadCraft: non si possono incollare oggetti di CadCraft in un altro programma, né oggetti di un altro programma in CadCraft. Incollando da un disegno con unità diverse non si riscala: usare {{cmd:SCALE}} dopo. {{key:Mod+D}} è un duplica che si sposta con il puntatore, un'aggiunta di CadCraft. Vedi [Copia, incolla e duplica](topic:copy-paste).

### Tasti del browser che non si possono usare

Una pagina web non può usare {{key:Mod+N}}, {{key:Mod+W}} o {{key:Mod+T}} del browser: aprono e chiudono finestre e schede. Usare il pulsante {{ui:Nuovo}} oppure digitare `NEW`. Vedi [Tasti, mouse e trackpad](common:keys).

## Comandi che si potrebbero cercare ma non ci sono ancora

{{cmd:TABLE}} non è ancora implementato: digitandolo appare "Comando sconosciuto". ({{cmd:PEDIT}}, {{cmd:SPLINE}}, {{cmd:SPLINEDIT}} e {{cmd:XREF}} sono implementati.) [Non ancora implementato](topic:not-built-yet) elenca cosa fare oggi al loro posto.
