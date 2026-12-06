---
title: Venant d'un autre logiciel de dessin
summary: Comment les commandes, les touches et les habitudes familières correspondent à CadCraft, et les différences qui déroutent les dessinateurs expérimentés.
keywords: transition, switching, différences, differences, migrer, migrate, habitudes, habits, alias, aliases, saisie dynamique, dynamic input, pickfirst, pickadd, qsave, saveas, enregistrer sous, save as, mtext, ctb, repérage polaire, polar tracking, xref, raccourcis clavier, keyboard shortcuts, familier, familiar, copyclip, pasteclip, pasteorig, copybase, presse-papiers, clipboard
from: 3f3a60fc
---

Si vous avez utilisé AutoCAD, ou un logiciel construit sur le même modèle, presque tout ce que vous savez fonctionne ici : la ligne de commande, les alias comme `L`, `C`, `TR` et `O`, {{key:Enter}} ou Espace pour répéter, la sélection par fenêtre et par capture, les accrochages aux objets sur F3, Ortho sur F8, l'espace objet avec les présentations et les fenêtres de présentation. Cette page liste ce qui correspond directement, puis les différences qui piègent les gens. Lisez la seconde moitié même si vous survolez la première.

## Ce qui correspond directement

| Habitude | Dans CadCraft |
|---|---|
| `L`, `PL`, `C`, `A`, `REC`, `POL`, `EL`, `PO`, `T`, `DT` | Mêmes commandes, mêmes alias |
| `M`, `CO`, `RO`, `SC`, `MI`, `O`, `TR`, `EX`, `F`, `X`, `E` | Identique |
| `DLI`, `DAL`, `DAN`, `DRA`, `DDI`, `DCO`, `DBA` | Mêmes commandes de cotation |
| `DIMSCALE`, `DIMTXT`, `DIMASZ`, `DIMDEC`, `DIMGAP`, `DIMEXE`, `DIMEXO` saisies à la ligne de commande | Identique, pour les nouvelles cotes |
| `B` pour créer un bloc, `I` pour insérer, `PU` pour purger | Identique (la purge ne supprime que les blocs inutilisés) |
| `LAYOUT`, `MV`, `PLOT`, `DI`, `ID`, `LI`, `Z` puis `E` ou `W` | Identique |
| Saisir `_LINE` ou `-LAYER` depuis un script ou par habitude | Le `_`, le `-`, le `.` ou la `'` en tête sont ignorés |
| Entrée ou Espace sur une invite vide répète la dernière commande | Identique |
| Échap annule ; Échap à nouveau efface la sélection | Identique |
| `@dx,dy`, `@d<a`, angles saisis dans le sens antihoraire depuis l'est | Identique |
| Fenêtre de gauche à droite, capture de droite à gauche, clic-clic ; appuyez et glissez pour un lasso, Espace fait défiler fenêtre / capture / clôture (LASSOMODE) | Identique |
| Sélectionner d'abord, puis la commande (nom-verbe) | Identique ; une commande terminée efface la sélection |
| `ALL` et `L` à « Sélectionner des objets » | Identique |
| Maj+clic retire de la sélection | Identique. Les paramètres peuvent faire qu'un clic remplace la sélection à la place, comme le fait PICKADD 0 : voir [Paramètres de CadCraft](topic:settings) |
| Ctrl+C, Ctrl+X, Ctrl+V, Ctrl+Shift+V (COPYCLIP, CUTCLIP, PASTECLIP, PASTEORIG), COPYBASE | Mêmes commandes et mêmes touches ; le collage place la copie par son coin inférieur gauche, comme le fait PASTECLIP |
| F3 accrochage aux objets, F7 grille, F8 Ortho | Mêmes touches |
| Double-cliquer sur la molette pour zoomer sur l'étendue | Identique |
| Le texte en miroir reste lisible | Identique (comme avec MIRRTEXT 0) |
| Ctrl+Z, Ctrl+Y, Ctrl+S, Ctrl+O, Ctrl+P, Ctrl+A | Identique ; sur un Mac, Command fonctionne aussi |

La [référence des commandes](topic:commands) liste chaque commande et chaque alias.

:::tip
Si vous aimez le ruban d'AutoCAD, choisissez le style de menu {{ui:Dessin classique}} dans {{ui:Paramètres}} › {{ui:CadCraft}} › {{ui:Menus, touches et souris}} : les onglets Accueil, Insérer, Annoter, Paramétrique, Vue, Gestion et Sortie apparaissent au-dessus de la même ligne de commande, le bouton du milieu fait un panoramique, et un clic droit équivaut à Entrée. Voir [Menus, touches et souris](topic:menus-keys-and-mouse).
:::

La [carte des commandes](topic:command-map) liste chaque commande de CadCraft avec ses noms courts, et l'[aide-mémoire](topic:cheat-sheet) présente les 40 que vous utiliserez le plus (également en PDF d'une page).

## Différences qui piègent les gens

### Les points saisis sont absolus

Avec la saisie dynamique activée, l'autre logiciel traite un `100,0` saisi pour un second point comme relatif. **La ligne de commande de CadCraft ne le fait pas** : ici, `x,y` est toujours mesuré depuis l'origine. Avec {{ui:Dyn}} ({{key:F12}}) activé, utilisez plutôt ses champs : distance, {{key:Tab}}, angle. Utilisez `@100,0` pour « 100 à droite du dernier point », ou déplacez le réticule dans la bonne direction et saisissez un simple `100`.

### Maj ignore les accrochages ; elle n'active pas Ortho

Maintenir Maj en cliquant ignore les accrochages aux objets pour ce clic. Cela ne bascule pas Ortho temporairement. Utilisez F8 ou le bouton {{ui:Ortho}}.

### Le clic droit est toujours Entrée

Il n'existe pas de menu contextuel. Un clic droit dans le dessin équivaut à {{key:Enter}} : il termine une commande, achève une sélection, ou répète la dernière commande. Pendant un déplacement par poignée ou un cadre de sélection, il annule à la place. Glissez avec le bouton droit pour faire un panoramique.

### Pas de panoramique avec la barre d'espace

Espace équivaut à {{key:Enter}} ; maintenir Espace et glisser ne fait donc pas de panoramique. Faites un panoramique avec le bouton du milieu ou le bouton droit, ou zoomez arrière puis avant à un autre endroit avec la molette.

### Ajuster et Prolonger

Ajuster et Prolonger démarrent en mode Rapide : chaque objet visible est une arête de coupe ou une limite, la pièce située sous le pointeur indique ce qui va disparaître, un chemin tracé ajuste chaque morceau qu'il croise, et un objet que rien ne croise est effacé. {{key:Shift}} bascule entre ajuster et prolonger. `O` passe au mode Standard (choisissez d'abord les arêtes), `F` et `C` sont la clôture et la capture, `E` est EDGEMODE, `R` efface. Il n'existe pas d'option `P` (Projection) : CadCraft ajuste dans le plan du dessin.

### Raccord et chanfrein

{{cmd:FILLET}} et {{cmd:CHAMFER}} reprennent les options que vous connaissez : Annuler (U), Polyligne, Rayon (ou Distance, Angle et Méthode (E)), Ajuster (T) et Multiple, ainsi que {{key:Shift}}+clic pour un angle vif. Un raccord entre une polyligne et une ligne ajoute l'arc comme objet propre au lieu de le joindre à la polyligne, et les angles de polyligne voisins d'un segment d'arc sont laissés tels quels.

### Texte en paragraphe et texte sur une ligne

`T`, `MT` et `MTEXT` sont du texte en paragraphe saisi sur place, avec une largeur, un interligne et une justification ; `DT` et `DTEXT` sont du texte sur une ligne, comme vous les connaissez. Il n'existe ni styles de texte ni colonnes, et vous ne pouvez pas encore saisir de mise en forme dans le texte (gras, fractions empilées) ; une mise en forme qui provient d'un fichier est conservée, dessinée et enregistrée (voir [Ajouter du texte et des étiquettes](topic:text#formatting-inside-paragraph-text-from-other-programs)). Tout est dessiné dans une police de type Helvetica.

### Enregistrer signifie « télécharger une copie »

{{key:Mod+S}}, `SAVE` et `QSAVE` téléchargent une copie dans le format du dessin : un DWG ouvert s'enregistre en DWG, un DXF en DXF. Dans le navigateur, rien n'est écrasé sur place, et les fichiers ouverts ne sont jamais modifiés. Dans CadCraft Studio, {{key:Mod+S}} réécrit le fichier que vous avez ouvert.

`SAVEAS` ({{key:Mod+Shift+S}}) est une petite boîte de dialogue, et non un explorateur de fichiers : choisissez {{ui:DWG}} (avec sa {{ui:Version}}, AutoCAD 2000 à 2018), {{ui:DXF R12}} ou {{ui:DXF 2000}} (versions 2000 à 2018, texte ou binaire), puis cliquez sur {{ui:Enregistrer}}. Le navigateur décide où va le téléchargement. `DXFOUT` télécharge toujours un DXF R12.

Un DWG ouvert s'enregistre dans la version avec laquelle il est arrivé ; un nouveau dessin s'enregistre au format AutoCAD 2000, sauf si vous en choisissez un autre. Les feuilles, les cotes et les motifs de hachures sont conservés. Voir [Fichiers : ce qui s'ouvre, ce qui s'enregistre](topic:files#saving).

### Calques : plus simple

- Chaque modification de calque (activation, gel, verrouillage, couleur, tracé, type de ligne, épaisseur, calque courant) est une étape d'annulation.
- Désactivé et gelé ont le même effet dans CadCraft.
- Les calques qu'un dessin gèle dans une fenêtre de présentation restent gelés là-bas : à l'écran, dans les tracés, et lors de l'enregistrement en DWG ou en DXF.
- Une fenêtre de présentation qui affiche un calque avec sa propre couleur, son type de ligne, son épaisseur ou sa transparence continue de le faire à l'écran, dans les tracés et dans un DWG enregistré (le DXF conserve les réglages propres du calque ; l'enregistrement l'indique). Modifier ces réglages par fenêtre n'est pas encore disponible.
- Le gestionnaire {{cmd:LAYER}} liste chaque calque avec ses commutateurs, et {{cmd:LAYERSTATE}} enregistre et restaure les états de calques ; {{cmd:RENAME}}, {{cmd:LAYMRG}} et {{cmd:LAYDEL}} renomment, fusionnent et suppriment les calques. Les types de ligne et les épaisseurs se règlent dans le panneau de droite (voir [Épaisseurs de trait et types de ligne](topic:units-papers-scales#line-weights-and-linetypes)) ; {{cmd:LAYISO}}, {{cmd:LAYOFF}}, {{cmd:LAYFRZ}} et {{cmd:LAYMCUR}} fonctionnent en désignant des objets ; {{cmd:LAYWALK}} parcourt les calques un par un.
- L'enregistrement en DXF R12 écrit les noms de calques en majuscules. Un DWG les conserve tels que vous les avez saisis.

### Styles de cote

`DIMSTYLE` ouvre un gestionnaire pour les styles nommés (nouveau, modifier, définir l'actuel, comparer, appliquer). `DIMSCALE` et les autres réglages modifient toujours ce qu'utilisent les nouvelles cotes, et chaque cote conserve ses propres dimensions, que vous pouvez aussi modifier dans le panneau Propriétés. Le style courant n'est pas enregistré dans le fichier. Les cotes suivent le format de longueur du dessin (décimal, ou pieds et pouces avec {{cmd:UNITS}}), ou leur propre {{ui:Format}}. Voir [Régler la taille des cotes](topic:dimension-settings).

### Tracé plus simple

Les tables de styles de tracé fonctionnent par couleur, comme les fichiers CTB : Monochrome, Couleur et Niveaux de gris sont intégrés, vous pouvez en créer, et chaque feuille conserve sa table. La lecture des fichiers CTB repose sur la description publiée et n'a été essayée que sur des fichiers que nous avons faits ; les tables de styles de tracé nommées (STB) et les mises en page ne sont pas encore disponibles. Les lignes s'impriment à leur épaisseur, les autres à une largeur de plume unique. Les feuilles se tracent au 1:1 sur leur propre papier ; le modèle se trace à une échelle choisie, ou ajustée. Voir [Tracer en PDF](topic:plot-pdf).

### Travailler dans une fenêtre de présentation

Comme vous le connaissez : double-cliquez à l'intérieur d'une fenêtre de présentation (ou saisissez {{cmd:MSPACE}}) pour travailler sur le modèle à travers elle, et double-cliquez à l'extérieur (ou saisissez {{cmd:PSPACE}}) pour revenir à la feuille. À l'intérieur, le panoramique et le zoom modifient ce qu'affiche la fenêtre, sauf si son affichage est verrouillé ; sinon ils déplacent la feuille. Cliquer sur un onglet sous le dessin quitte aussi la fenêtre. Voir [Travailler sur le modèle à travers une fenêtre de présentation](topic:sheets-and-viewports#work-on-the-model-through-a-viewport).

### Repérage et saisie dynamique oui, accrochage à la grille pas encore

La grille sert seulement à regarder : les points ne s'accrochent pas à elle (il n'existe pas de mode d'accrochage F9). Le repérage polaire ({{key:F10}}, dont le pas se règle avec {{cmd:POLARANG}}) et le repérage des accrochages aux objets ({{key:F11}} : posez-vous sur un point d'accrochage pour l'acquérir) fonctionnent comme vous les connaissez ; voir [Accrocher aux objets](topic:object-snaps#polar-tracking). La saisie dynamique ({{key:F12}}) affiche la distance et l'angle (ou X et Y) à côté du réticule ; voir [Saisie des coordonnées et des distances](topic:coordinate-entry#dynamic-input).

### Pieds et pouces

Choisissez {{ui:Format de longueur}} {{ui:Architecturales}} ou {{ui:Ingénieur}} (ou saisissez {{cmd:UNITS}}), et saisissez les longueurs comme vous les connaissez : `12'6"`, `12'6-1/2"`. Utilisez un trait d'union, et non un espace, avant une fraction : {{key:Space}} équivaut à {{key:Enter}}. Réglez aussi {{ui:Unités}} sur {{ui:Pouces}}, pour que les feuilles et les tracés proposent des échelles architecturales. Le format est conservé dans les fichiers DWG et DXF enregistrés. Voir [Pieds et pouces](topic:units-papers-scales#feet-and-inches-and-fractions).

### Copier et coller reste dans CadCraft

{{key:Mod+C}}, {{key:Mod+X}} et {{key:Mod+V}} copient, coupent et collent des objets au sein d'un dessin, entre dessins et entre les onglets CadCraft du même navigateur. Le presse-papiers est celui de CadCraft : vous ne pouvez pas coller des objets CadCraft dans un autre logiciel, ni des objets d'un autre logiciel dans CadCraft. Coller depuis un dessin dont les unités diffèrent ne redimensionne pas : utilisez ensuite {{cmd:SCALE}}. {{key:Mod+D}} est un dupliquer qui suit le pointeur, un ajout propre à CadCraft. Voir [Copier, coller et dupliquer](topic:copy-paste).

### Raccourcis du navigateur inutilisables

Une page web ne peut pas recevoir {{key:Mod+N}}, {{key:Mod+W}} ou {{key:Mod+T}} du navigateur : ils ouvrent et ferment des fenêtres et des onglets. Utilisez le bouton {{ui:Nouveau}} ou saisissez `NEW`. Voir [Touches, souris et pavés tactiles](common:keys).

## Commandes que vous pourriez chercher et qui ne sont pas encore là

{{cmd:TABLE}} n'est pas disponible : la saisir affiche « Commande inconnue ». ({{cmd:PEDIT}}, {{cmd:SPLINE}}, {{cmd:SPLINEDIT}} et {{cmd:XREF}} sont disponibles.) [Pas encore disponible](topic:not-built-yet) liste ce qu'il faut faire à la place aujourd'hui.
