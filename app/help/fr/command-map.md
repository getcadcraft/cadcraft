---
title: Carte des commandes : que saisir
summary: Chaque commande de CadCraft avec ses noms courts, de A à Z, générée à partir du programme lui-même, et les habitudes des autres logiciels de dessin qui diffèrent.
keywords: carte des commandes, command map, commandes, commands, alias, noms courts, short names, venant d'un autre logiciel, coming from, liste des commandes, command list, que saisir, what to type, effacer, erase, ajuster, trim, équivalent, equivalent, différences, differences
from: 3d72114f
---

CadCraft reprend les noms de commandes et les noms courts que l'on connaît d'autres logiciels de dessin : saisissez `L` pour une ligne, `TR` pour ajuster, `E` pour effacer. Il n'y a donc pas de table de correspondance à apprendre pour la plupart d'entre elles : le nom que vous connaissez est ici le même nom. La liste ci-dessous contient chaque commande de CadCraft, générée à partir du programme lui-même. {{key:Enter}} répète la dernière commande ; `HELP` dans la ligne de commande affiche la même liste.

Les quelques commandes qui ne sont pas identiques, ou pas encore disponibles :

- **Enregistrer** télécharge une copie dans le navigateur ({{cmd:SAVE}}, {{cmd:SAVEAS}}) ; dans CadCraft Studio, il écrit le fichier. Voir [Venant d'un autre logiciel de dessin](topic:coming-from).
- **PLOT** crée un PDF (également PNG et SVG), avec une table de styles de tracé ; il n'existe pas de gestionnaire de mise en page.
- **DIMSTYLE** et **PEDIT** sont disponibles ; **PEDIT** n'a pas d'option de modification de sommet (ce sont les poignées qui s'en chargent).
- **TABLE** n'est pas disponible ; {{cmd:XREF}}, {{cmd:SPLINE}} et {{cmd:WBLOCK}} le sont.
- Les commandes propres à une routine (AutoLISP `C:NAME`) apparaissent après que vous l'avez chargée avec {{cmd:APPLOAD}} ; elles ne sont pas listées ici.

## Toutes les commandes (457)

| Commande | Noms courts | Ce qu'elle fait |
|---|---|---|
| `3DORBIT` | `3DO`, `ORBIT` | Fait tourner la vue 3D avec le bouton gauche |
| `ACCESS` | `AX` | Active ou désactive le dessin sans la vue : résultats énoncés par votre lecteur d'écran, curseur clavier sur le dessin, sons d'accrochage et commandes vocales. |
| `ALIASEDIT` |  | Modifie les alias de commandes dans un seul fichier texte (le format familier L, *LINE) |
| `ALIGN` | `AL` | Déplace et tourne les objets pour que des points source tombent sur des points de destination (une, deux ou trois paires), et les met à l'échelle si vous le voulez |
| `ALIGNPANEL` | `ALP` | Ouvre le panneau Aligner et répartir |
| `ALIGNTO` |  | Aligne les bords gauche, centre, droit, haut, milieu ou bas des objets sélectionnés, sur la sélection, le premier ou le dernier objet désigné, ou un point |
| `ANNOALLVISIBLE` | `ANNOALL` | Affiche les objets annotatifs à toutes les échelles, ou seulement là où l'échelle de la fenêtre (ou du dessin) figure dans leur liste |
| `ANNOSCALE` | `CANNOSCALE` | Règle l'échelle d'annotation du dessin : le texte et les cotes annotatifs sont redimensionnés pour s'imprimer à la même taille |
| `APPLOAD` | `AP` | Charge des applications : routines LISP (.lsp) et leurs fichiers de boîte de dialogue (.dcl) ; le Startup Suite (AP) |
| `ARC` | `A` | Arc : 3 points, Début/Centre/Fin, Début/Centre/Angle, Début/Centre/Longueur, Début/Fin/Angle, Début/Fin/Direction, Début/Fin/Rayon, Centre/Début/Fin, Centre/Début/Angle, Centre/Début/Longueur, Continuer |
| `AREA` | `AA` | Aire et périmètre par des points ou d'un objet ; Ajouter et Soustraire conservent un total cumulé (AA) |
| `ARRAY` | `AR` | Copies en lignes et en colonnes, ou autour d'un centre (AR) |
| `ARRAYASSOCIATIVITY` |  | Définit si les commandes ARRAY créent des réseaux restant modifiables (1) ou des copies simples (0) |
| `ARRAYCLOSE` |  | Termine la modification des objets source d'un réseau |
| `ARRAYEDIT` |  | Modifie un réseau créé avec l'option Associatif : nombres, espacements, objets source, un seul élément |
| `ARRAYPATH` |  | Copies d'objets le long d'une ligne, d'un arc, d'une polyligne ou d'une autre courbe |
| `ARRAYPOLAR` |  | Copies autour d'un point central |
| `ARRAYRECT` |  | Copies en lignes et en colonnes |
| `ASBUILT` | `ASB` | ASBUILT lit les points tels que construits que l'équipe a mesurés (CSV / TXT, comme les écrit EXPORTPOINTS) et les compare aux points du dessin : dans la tolérance ou hors tolérance, non mesurés, en trop. Les marque sur le calque AS-BUILT et télécharge un rapport CSV. |
| `ATTDEF` | `ATT`, `DDATTDEF`, `-ATTDEF` | Définit un attribut (une étiquette pour laquelle un bloc demande une valeur) à placer dans un bloc (ATT) |
| `ATTEDIT` | `ATE`, `-ATTEDIT` | Modifie les valeurs d'attributs d'une référence de bloc à la ligne de commande, l'une après l'autre (Entrée conserve une valeur) |
| `ATTSYNC` |  | Remet les références d'un bloc en accord avec leurs définitions d'attributs : les nouvelles sont ajoutées avec leurs valeurs par défaut, les supprimées sont retirées, positions et textes réinitialisés ; valeurs conservées |
| `AUDIT` |  | Vérifie le dessin ouvert pour détecter les dommages : nombres non finis, objets sans taille, calques, blocs, styles et types de ligne manquants, blocs qui se contiennent eux-mêmes, identifiants partagés, cotes et hachures cassées. Liste ce qu'il trouve par type et demande avant de corriger ; la correction est une étape d'annulation. |
| `AUNITS` | `ANGUNITS` | Affichage et saisie des angles : degrés décimaux, degrés-minutes-secondes, ou relèvements comme N45°23'30"E (ANGUNITS) |
| `AUTOCOMPLETE` | `AUTOC` | Saisie automatique du dessin activée ou désactivée, ou liste des suggestions que donnent les motifs du dessin. |
| `AUTOCONSTRAIN` |  | Ajoute des contraintes de coïncidence, horizontales et verticales là où la géométrie est déjà proche |
| `AUTODIM` | `ADIM` | Cotation selon des règles : encombrement, chaînes le long des côtés, ouvertures, diamètres de trous et espacement de trame, sans recoter ce qui l'est déjà. |
| `AUTOSHEET` | `ASH` | Met en page les feuilles automatiquement : choisit le papier et les échelles normalisées, et place chaque vue avec une légende et un cartouche. |
| `BATTMAN` |  | Gestionnaire d'attributs de bloc : ordre, étiquettes, invites, valeurs par défaut et modes des attributs d'un bloc, puis mise à jour de ses références |
| `BCLOSE` |  | Ferme l'éditeur de blocs : enregistre le bloc ou abandonne les modifications |
| `BCONSTRUCTION` | `BCONS` | Éditeur de blocs : marque des objets comme géométrie de construction, ou les rend à nouveau ordinaires (BCONS) |
| `BCONVERT` |  | BCONVERT trouve une géométrie qui se répète et la transforme en références de bloc. Sélectionnez les objets qui se répètent : chaque autre ensemble d'objets de l'espace ouvert qui a la même géométrie, déplacée et tournée selon n'importe quel angle, est trouvé ; avec Symétrique et Mis à l'échelle activés, les images en miroir et les copies à une autre taille sont aussi trouvées. Donnez au nouveau bloc un nom et un point de base ; la sélection et chaque copie deviennent des références à lui, chacune avec sa propre rotation et son échelle. Ou choisissez Bloc et nommez un bloc existant pour trouver des copies isolées de ses objets. Une copie doit avoir le même calque, la même couleur, le même type de ligne et la même épaisseur, sauf si Propriétés est réglé sur Ignorer. Les objets sur des calques verrouillés sont laissés intacts. Une étape d'annulation. |
| `BEDIT` | `BE` | Éditeur de blocs : modifie les objets et les attributs d'un bloc ; BCLOSE enregistre (BE) |
| `BLEND` |  | BLEND : une spline entre les extrémités de deux courbes ouvertes, désignées près des extrémités à joindre. CONtinuity : Tangent suit les deux directions, Smooth suit aussi leur courbure. |
| `BLOCK` | `B`, `BMAKE` | Crée un bloc à partir d'objets (ils deviennent une seule référence) |
| `BLOCKREPLACE` |  | BLOCKREPLACE : chaque référence à un bloc devient une référence à un autre, au même endroit, avec la même échelle et la même rotation. Les valeurs des attributs communs aux deux blocs sont conservées. |
| `BLOCKSPALETTE` | `BLOCKSPAL` | BLOCKSPALETTE affiche le panneau Blocs avec le curseur dans son filtre. Le panneau montre une image de chaque bloc (les plus récemment placés en premier), en liste ou en grille ; cliquez sur une image, ou faites-la glisser sur le dessin, pour placer le bloc avec INSERT. Sous Bibliothèques, ajoutez un fichier DWG ou DXF de votre cru : ses blocs sont listés avec leurs images et sont copiés dans ce dessin lorsque vous en placez un. Dans CadCraft Studio, un dossier de dessins peut aussi être ajouté, et fichiers et dossiers sont mémorisés. |
| `BOMEDIT` | `BOMCOLUMNS` | Colonnes, regroupement, tri, titre, totaux et remarques d'un tableau de nomenclature |
| `BOMEXPORT` |  | Enregistre un tableau de nomenclature dans un fichier .csv |
| `BOMTABLE` | `BOM` | Un tableau de nomenclature dynamique d'une zone, ou de tout le dessin |
| `BOMUPDATE` |  | Met à jour tous les tableaux de nomenclature maintenant, y compris les figés |
| `BOMZONE` | `BZONE` | Une zone nommée du dessin pour une nomenclature : deux coins, un polygone, ou le contour d'un objet fermé |
| `BOUNDARY` | `BO`, `BPOLY` | BOUNDARY (BO) : désignez un point à l'intérieur d'une zone fermée et obtenez une polyligne fermée autour d'elle. Les arcs restent des arcs. Îlots contourne aussi les zones qu'elle contient. |
| `BOX` |  | Un pavé : deux coins et une hauteur (3D) |
| `BPARAMETER` | `BPARAM` | Pas encore disponible : ajout d'un paramètre (comme Visibilité) à un bloc. |
| `BPARAMS` | `BPM`, `BLOCKPARAMS` | Paramètres de bloc : paramètres nommés avec des formules, et plusieurs paramètres de visibilité dans un même bloc. Fonctionne dans l'éditeur de blocs (affecter les objets sélectionnés à un état) et sur une référence sélectionnée (ses propres valeurs et états). |
| `BREAK` | `BR` | Coupe une ligne, un arc, un cercle ou une polyligne entre deux points (BR) |
| `BREAKATPOINT` |  | Sépare une ligne, un arc ou une polyligne en deux à un point |
| `BREAKLINE` |  | Dessine une ligne avec un symbole de rupture ; sa taille et le prolongement au-delà des extrémités sont mémorisés. |
| `BREPLACE` |  | BREPLACE remplace un bloc par un autre. Sélectionnés : désignez des références de bloc et nommez le bloc à utiliser à la place. Tous : nommez un bloc et son remplaçant, et chaque référence dans chaque espace et à l'intérieur d'autres blocs est modifiée. Une référence garde sa place, son échelle, sa rotation et son calque, ainsi que les valeurs des attributs communs aux deux blocs ; les valeurs sans emplacement dans le nouveau bloc sont supprimées et signalées. |
| `BSEARCH` |  | BSEARCH trouve des blocs. Nom : une partie du nom de bloc, ou un motif avec * et ?. Attribut : une valeur (ou TAG=valeur) portée par les attributs d'une référence. Géométrie : sélectionnez des objets ou une référence de bloc, et les blocs dont la forme est semblable à au moins 85 % sont listés, le meilleur d'abord ; la taille, la rotation et la symétrie ne comptent pas. Les références trouvées dans l'espace ouvert sont sélectionnées, prêtes pour la commande suivante. |
| `BURST` |  | Décompose les références de bloc et conserve ce que disent leurs attributs : chaque valeur devient du texte sur le calque de l'attribut. |
| `BVHIDE` | `BVH` | Dans l'éditeur de blocs : masque des objets dans l'état de visibilité courant. |
| `BVSHOW` | `BVSH` | Dans l'éditeur de blocs : affiche les objets que l'état de visibilité courant masque (ils apparaissent estompés pour être désignés). |
| `BVSTATE` | `BVS` | Dans l'éditeur de blocs, sur un bloc ayant des états de visibilité : passe à un état, ou en ajoute, renomme ou supprime un. |
| `CAL` |  | Calcule une longueur ou un nombre : + − * / et parenthèses, saisis n'importe où |
| `CENTERLINE` | `CL` | Ligne d'axe entre deux lignes : à mi-chemin entre elles, ou le long de la bissectrice lorsqu'elles se rencontrent (CL) |
| `CENTERMARK` | `CM`, `DIMCENTER`, `DCE` | Repère de centre : une croix au centre d'un cercle ou d'un arc, avec des lignes d'axe jusqu'au-delà de celui-ci (CM) |
| `CHAMFER` | `CHA` | Biseaute l'angle entre deux lignes (D deux distances, A longueur et angle, P chaque angle d'une polyligne) |
| `CHSPACE` |  | CHSPACE : déplace des objets entre une feuille et le modèle à travers une fenêtre de présentation. Ils sont mis à l'échelle et tournés pour paraître identiques depuis l'autre côté. Sur une feuille, ils vont au modèle ; lorsque vous travaillez à travers une fenêtre (MSPACE), ils viennent sur la feuille. |
| `CIRCLE` | `C` | Centre et rayon, diamètre, 2 ou 3 points |
| `CLASS` |  | Place les objets sélectionnés dans une classe, ou, sans sélection, règle la classe active (? les liste) |
| `CLASSES` | `CLS` | Le panneau Classes : les classes trient les objets à travers les calques ; affichez, masquez et stylez-les, et modifiez-les par fenêtre (CLS) |
| `CLEANUP` |  | Trouve les extrémités presque jointes et les lignes presque à niveau, d'aplomb, parallèles ou d'équerre ; montre chacune et répare celles que vous choisissez. |
| `CLOSE` |  | Ferme le dessin ouvert (demande pour les modifications non enregistrées) |
| `COMMANDLINE` | `CMDLINE` | Accroche ou détache la ligne de commande, la met sur une seule ligne, règle ses lignes d'historique, ou ouvre l'historique (F2) |
| `COMPARESETTINGS` | `CMPSET` | Compare des styles de cote, des styles de texte, des calques, des feuilles ou des unités : deux dans ce dessin, ou ce dessin avec un autre ouvert, et copie une valeur de l'un à l'autre. |
| `CONIC` | `CON` | Dessine un arc conique exact (un morceau d'ellipse, de parabole ou d'hyperbole) comme un seul objet : début, fin, sommet, puis rho ou un point de la courbe. Il est enregistré comme une spline en DWG et en DXF. |
| `CONSTRAINTBAR` | `CBAR` | Affiche ou masque les barres de contraintes (Tout afficher / Tout masquer, ou par objet) |
| `COPY` | `CO`, `CP` | Copie des objets, autant de fois que vous cliquez |
| `COPYBASE` |  | Copie des objets dans le presse-papiers avec un point de base que vous choisissez |
| `COPYCLIP` |  | Copie des objets dans le presse-papiers (Ctrl+C) ; PASTECLIP les place |
| `COUNT` | `BCOUNT` | Compte les références de bloc : désignez-en une pour sélectionner et compter chaque référence de son bloc |
| `COUNTTABLE` |  | Place un tableau de comptes de blocs |
| `CREDITS` |  | Place les crédits de la bibliothèque dans le dessin sous forme de tableau. Relancez-la pour mettre le tableau à jour à partir des éléments du dessin actuel. |
| `CURSORSIZE` |  | La taille du réticule : 100 le fait traverser le dessin d'un bord à l'autre (Paramètres › Curseur › Plein écran) |
| `CUTCLIP` |  | Coupe des objets dans le presse-papiers (Ctrl+X) : copie, puis efface |
| `CYLINDER` | `CYL` | Un cylindre : centre, rayon et hauteur (3D) |
| `DATAEXTRACTION` | `EATTEXT`, `DX` | Liste les blocs, leurs attributs et les propriétés des objets sous forme de tableau dans le dessin ou dans un fichier CSV |
| `DATALINK` | `DL` | Un tableau à partir d'un fichier CSV qui retient le fichier, afin qu'il puisse être relu |
| `DATALINKUPDATE` | `DLU` | Relit le fichier d'un lien de données et remplit à nouveau ses tableaux |
| `DCALIGNED` | `DCALI` | Contrainte dimensionnelle : distance réelle entre des points, un point et une ligne, ou deux lignes |
| `DCANGULAR` | `DCANG` | Contrainte dimensionnelle : angle entre deux lignes, ou d'un arc |
| `DCCONVERT` |  | Transforme les cotes tracées sur une géométrie contraignable en contraintes dimensionnelles |
| `DCDIAMETER` | `DCDIA` | Contrainte dimensionnelle : diamètre d'un cercle ou d'un arc |
| `DCDISPLAY` |  | Affiche ou masque les contraintes dimensionnelles sur le dessin |
| `DCHORIZONTAL` | `DCHOR` | Contrainte dimensionnelle : distance horizontale |
| `DCLINEAR` | `DCLIN` | Contrainte dimensionnelle : distance horizontale ou verticale, à partir de l'endroit où vous la placez |
| `DCRADIUS` | `DCRAD` | Contrainte dimensionnelle : rayon d'un cercle ou d'un arc |
| `DCVERTICAL` | `DCVER` | Contrainte dimensionnelle : distance verticale |
| `DELBLOCKS` |  | Supprime des blocs : chaque référence (les imbriquées aussi, sur chaque feuille) et les définitions |
| `DELCONSTRAINT` | `DELCON` | Supprime toutes les contraintes (géométriques et dimensionnelles) des objets que vous sélectionnez |
| `DELOPENING` |  | Retire une porte ou une fenêtre d'un mur. |
| `DESCRIBE` | `DESC` | Indique ce que contient le dessin : combien d'objets, de quel type, de quelle taille, et ce qui est sélectionné. |
| `DESELECT` | `AI_DESELECT`, `SELECTNONE` | Efface la sélection (Échap) |
| `DETAILS` | `DET` | Les détails propres à votre cabinet, trouvés pour ce que vous dessinez : rechercher, ajouter un bloc, lister, retirer, activer ou désactiver les propositions. |
| `DIAGRAM` | `TEXTDIAGRAM`, `T2D` | Dessine un diagramme à partir de texte : un organigramme Mermaid, un diagramme de composants PlantUML, D2, une liste de-à ou du XML draw.io, sous forme de blocs et de connecteurs modifiables |
| `DIMALIGNED` | `DAL`, `DIMALI` | Distance réelle entre deux points |
| `DIMANGULAR` | `DAN`, `DIMANG` | Angle entre deux lignes, d'un arc, ou par trois points |
| `DIMARC` | `DAR` | Cote de longueur d'arc : la distance le long d'un arc, avec le symbole d'arc (DAR) |
| `DIMASZ` |  | Réglage de cote : taille de flèche |
| `DIMBASELINE` | `DBA`, `DIMBASE` | Cotes empilées à partir d'une même ligne de base |
| `DIMBREAK` | `DBREAK` | Coupe les lignes de cote et d'attache là où elles croisent d'autres objets (Auto), entre deux points (Manuel), ou supprime les coupures |
| `DIMCONSTRAINT` | `DCON` | Contraintes dimensionnelles : linéaire, alignée, angulaire, rayon, diamètre, convertir |
| `DIMCONTINUE` | `DCO`, `DIMCONT` | Une chaîne de cotes, chacune à partir de la fin de la précédente |
| `DIMDEC` |  | Réglage de cote : nombre de décimales |
| `DIMDIAMETER` | `DDI`, `DIMDIA` | Diamètre d'un arc ou d'un cercle |
| `DIMDISASSOCIATE` | `DDA`, `DIMDISASSOC` | Libère les cotes des objets auxquels elles sont liées (DDA) |
| `DIMEDIT` | `DED`, `DIMED` | Modifie le texte de cote (Accueil, Nouveau texte, Rotation) ou incline les lignes d'attache (Oblique) |
| `DIMEXE` |  | Réglage de cote : prolongement au-delà de la ligne de cote |
| `DIMEXO` |  | Réglage de cote : décalage par rapport à l'origine |
| `DIMFXL` |  | Réglage de cote : longueur des lignes d'attache à longueur fixe |
| `DIMFXLON` |  | Réglage de cote : lignes d'attache à longueur fixe (0 désactivé, 1 activé) |
| `DIMGAP` |  | Réglage de cote : espace autour du texte |
| `DIMINSPECT` |  | Cote d'inspection : un cadre autour de la valeur, avec un repère et la fréquence de contrôle de la pièce |
| `DIMJOGGED` | `DJO`, `JOG` | Cote de rayon brisé : un rayon tracé depuis un point plus proche lorsque le centre est loin (DJO) |
| `DIMJOGLINE` | `DJL` | Ajoute un symbole de rupture à la ligne d'une cote linéaire ou alignée, pour montrer que la distance n'est pas tracée à l'échelle (DJL) |
| `DIMLINEAR` | `DLI`, `DIMLIN` | Distance horizontale ou verticale (R pour un angle quelconque) |
| `DIMLUNIT` |  | Réglage de cote : format de longueur (1 scientifique, 2 décimal, 3 ingénieur, 4 architectural, 5 fractionnaire) |
| `DIMORDINATE` | `DOR`, `DIMORD` | Cote de coordonnée : la distance X ou Y d'un point par rapport à l'origine du SCU, sur un repère (DOR) |
| `DIMOVERRIDE` | `DOV`, `DIMOVER` | Remplace des variables de cote sur les cotes sélectionnées sans changer leur style ; Effacer remet le style (DOV) |
| `DIMRADIUS` | `DRA`, `DIMRAD` | Rayon d'un arc ou d'un cercle |
| `DIMREASSOCIATE` | `DRE`, `DIMREASSOC` | Lie les points d'une cote à des objets, afin qu'elle les suive et se remesure lorsqu'ils bougent (DRE) |
| `DIMSCALE` |  | Réglage de cote : échelle globale (tailles × cette valeur) |
| `DIMSPACE` |  | Espacement régulier entre des cotes parallèles, mesuré à partir d'une cote de base (0 les aligne, Auto vaut deux fois la hauteur du texte) |
| `DIMSTYLE` | `DST`, `DDIM`, `D` | Crée, modifie, définit comme courant, supprime, applique et compare des styles de cote nommés (la boîte de dialogue ; -DIMSTYLE à la ligne de commande) |
| `DIMTEDIT` | `DIMTED` | Déplace le texte de cote à gauche, à droite ou au centre de la ligne de cote, ou le tourne |
| `DIMTEXTUNIT` | `DTU` | Texte de cote en mm, cm, m ou km, ou dans les unités propres du dessin : les cotes sélectionnées, sinon les nouvelles (DTU) |
| `DIMTXT` |  | Réglage de cote : hauteur du texte |
| `DIST` | `DI` | Distance et angle entre deux points |
| `DISTRIBUTE` |  | Répartit les objets sélectionnés uniformément, côte à côte ou de haut en bas : pas égaux entre les centres, ou espaces égaux ; les deux extrêmes restent en place |
| `DIVIDE` | `DIV` | DIVIDE (DIV) : repères qui coupent une ligne, un arc, un cercle, une polyligne, une spline ou une ellipse en parties égales. Des points, ou avec Bloc, un bloc à chaque repère. |
| `DOCUMENTS` | `DOCS` | Ouvre le panneau Documents : sortie et entrée des dessins, révisions, états de diffusion et approbation pour un dossier de projet |
| `DOOR` | `DR` | Place une porte dans un mur. Le côté sur lequel vous cliquez est celui vers lequel elle s'ouvre. |
| `DRAWORDER` |  | Modifie l'ordre de tracé : amène les objets au premier plan, les envoie à l'arrière, ou les place au-dessus ou au-dessous d'autres objets. |
| `DUPLICATE` | `DUP` | Une copie qui suit le pointeur : cliquez pour la poser (Ctrl+D) |
| `DWGPROPS` | `DRAWINGPROPS` | Les propriétés du dessin : titre, auteur et le reste, ainsi que vos propres couples nom et valeur |
| `DXFOUT` |  | Télécharge le dessin en DXF R12 (Enregistrer conserve son propre format) |
| `EATTEDIT` | `DDATTE` | Modifie les attributs d'une référence de bloc : valeurs, textes et propriétés, un attribut à la fois |
| `EDITFADE` |  | Affiche, estompe ou masque le reste du dessin pendant que vous travaillez dans une fenêtre de feuille ou modifiez un bloc sur place. |
| `ELLIPSE` | `EL` | Extrémités de l'axe, puis l'autre demi-axe |
| `ERASE` | `E`, `DELETE` | Supprime des objets |
| `ETRANSMIT` | `ARCHIVE`, `ETR` | ETRANSMIT : rassemble le dessin avec ce qu'il utilise dans un seul zip. |
| `EXPLODE` | `X` | Décompose les polylignes, les blocs et les cotes en leurs parties |
| `EXPORT` | `EXP` | Enregistre une copie du dessin dans un type de fichier qu'un module complémentaire écrit |
| `EXPORT3D` | `3DEXPORT` | Exporte le modèle 3D : GLB, OBJ ou STL |
| `EXPORTPOINTS` | `EXPPTS` | Écrit les points, et les points d'insertion des blocs avec un attribut comme description, dans un fichier CSV ou TXT (PNEZD, PENZD ou XYZ) pour les logiciels BIM et de topographie |
| `EXTEND` | `EX` | Allonge des objets pour en rejoindre d'autres : cliquez près d'une extrémité, glissez à travers plusieurs, ou Maj+clic pour ajuster |
| `EXTRIM` |  | EXTRIM : désignez une arête de coupe, puis un côté. Tout ce qui croise l'arête est ajusté de ce côté. Les morceaux qui disparaîtraient s'affichent lorsque vous déplacez le pointeur. |
| `EXTRUDE` | `EXT` | Extrude des objets 2D fermés en solides (3D) |
| `FIELD` |  | Place un champ dans un texte, une cellule de tableau ou un attribut : une date, le nom du fichier, le numéro de feuille, une propriété du dessin, la surface ou la longueur d'un objet, ou une formule |
| `FILL` |  | FILL active ou désactive les remplissages pour tout le dessin. Désactivés, les hachures pleines et en dégradé, les polylignes larges, les solides et les traces s'affichent en contour. |
| `FILLET` | `F` | Arrondit ou carre l'angle entre deux objets (R rayon, P chaque angle d'une polyligne, M plusieurs) |
| `FILLMODE` |  | FILLMODE est le réglage de remplissage sous forme de nombre : 1 remplissages activés, 0 désactivés. Identique à FILL. |
| `FIND` |  | Recherche et remplace des mots dans le texte, les valeurs d'attributs et le texte des cotes |
| `FLATTEN` |  | Règle la hauteur (Z) et l'épaisseur des objets sélectionnés à 0, y compris dans les blocs qu'ils utilisent. |
| `FLOOR` |  | Choisit l'étage sur lequel dessiner, en ajoute un, ou déplace ou copie la sélection vers lui. |
| `FLOORLAYERS` |  | Transforme les étages en calques nommés Floor-Layer, pour un fichier destiné à quelqu'un sans étages. |
| `FLOORS` | `FLR` | Ouvre le panneau Étages : empile des étages dans un même espace objet. |
| `GCCOINCIDENT` |  | Contrainte : deux points se rejoignent, ou un point reste sur un objet |
| `GCCOLLINEAR` |  | Contrainte : deux lignes restent sur une même droite |
| `GCCONCENTRIC` |  | Contrainte : deux cercles ou arcs partagent un centre |
| `GCEQUAL` |  | Contrainte : deux lignes gardent la même longueur, ou deux cercles/arcs le même rayon |
| `GCFIX` |  | Contrainte : un point ou un objet entier reste en place |
| `GCHORIZONTAL` |  | Contrainte : une ligne (ou deux points) reste horizontale |
| `GCPARALLEL` |  | Contrainte : deux lignes restent parallèles |
| `GCPERPENDICULAR` |  | Contrainte : deux lignes restent à angle droit |
| `GCSYMMETRIC` |  | Contrainte : deux points, lignes ou cercles se reflètent de part et d'autre d'une ligne |
| `GCTANGENT` |  | Contrainte : une ligne et un cercle ou un arc (ou deux d'entre eux) restent tangents |
| `GCVERTICAL` |  | Contrainte : une ligne (ou deux points) reste verticale |
| `GDSIN` | `GDS` | Affiche une disposition de circuit intégré (un fichier de flux GDSII) : chaque couche et type de données comme calque de dessin, à plat, en unités utilisateur ; pour voir et mesurer seulement (essai de laboratoire) |
| `GEOMCONSTRAINT` | `GCON` | Contraintes géométriques : horizontale, verticale, parallèle, tangente, coïncidente… |
| `GISIMPORT` | `GIS`, `SHPIN` | GISIMPORT : importe un fichier shapefile ou GeoJSON dans le dessin. |
| `GLBOUT` |  | Exporte le modèle 3D en GLB (glTF) |
| `GRADIENT` | `GD` | Remplit une zone d'un dégradé d'une ou de deux couleurs |
| `GRID` |  | Règle la grille : la distance entre les lignes, chaque Nième ligne en ligne principale, ON ou OFF, ou Auto pour suivre à nouveau le zoom |
| `GRIDMOVE` | `GM` | Déplace une ligne de trame et entraîne ce qui y est accroché : les murs s'étirent, les colonnes, bulles et étiquettes se déplacent, les cotes suivent. |
| `GROUP` | `G` | GROUP (G) : donne aux objets sélectionnés un nom qu'ils partagent. Un clic sur l'un d'eux les sélectionne tous. Entrée au nom crée un groupe sans nom. |
| `GROUPEDIT` |  | GROUPEDIT : modifie un groupe. Désignez l'un de ses objets ou donnez son Nom, puis Ajouter ou Retirer des objets, RENommer, modifier sa Description, ou indiquer si un clic le sélectionne en entier. |
| `HATCH` | `H`, `BH`, `BHATCH`, `-HATCH` | Remplit une zone d'une hachure pleine ou d'un motif : cliquez à l'intérieur, ou sélectionnez des objets fermés (H) |
| `HATCHEDIT` | `HE` | Modifie une hachure : motif, échelle, angle, origine, et son lien à un contour. |
| `HATCHGENERATEBOUNDARY` | `HGB` | Recrée les polylignes de contour à partir d'une hachure, liées à elle ou non |
| `HATCHLIB` | `HPAL`, `HATCHPALETTE` | HATCHLIB ouvre la bibliothèque de hachures : un aperçu de chaque motif (intégrés, briques et bois à taille réelle, fichiers .pat, les vôtres, et ceux que porte ce dessin). Choisissez-en un pour les nouvelles hachures ou pour les hachures sélectionnées, chargez ou exportez des fichiers .pat, ou modifiez une copie dans l'éditeur de motifs avec un aperçu en direct. |
| `HATCHTOBACK` |  | Envoie chaque hachure derrière tout le reste. |
| `HELP` | `?` | Cette liste |
| `HIDEOBJECTS` |  | Masque les objets sélectionnés jusqu'à UNISOLATEOBJECTS. Non enregistré avec le dessin. |
| `HISTORY` | `HIST` | HISTORY (HIST) : les versions de ce dessin (copies conservées sur cet ordinateur lorsque Studio l'enregistre, et versions du cloud) à ouvrir, restaurer et comparer, avec les modifications affichées en couleur. |
| `HTMLOUT` | `WEBPAGE` | Enregistre le dessin tracé comme une seule page web qui s'ouvre hors ligne |
| `ID` |  | Coordonnées d'un point |
| `IMAGE` | `IM` | Indique à CadCraft les fichiers image qu'utilise un dessin (un DWG ne garde que leur emplacement). |
| `IMAGEADJUST` | `IAD` | IMAGEADJUST (IAD) : luminosité, contraste, atténuation, saturation et teinte des images sélectionnées ; Réinitialiser remet une valeur, ou toutes, comme l'image d'origine. |
| `IMAGEATTACH` | `IAT`, `IMAGEATT` | Place une image (PNG, JPEG, BMP, GIF ou TIFF) depuis un fichier. |
| `IMAGECLIP` | `ICL` | Découpe une image dans un rectangle ou un polygone, ou retire son découpage. |
| `IMPORT` | `IMP` | Importe dans ce dessin un fichier d'un type qu'un module complémentaire lit |
| `INSERT` | `I`, `DDINSERT` | Place un bloc (S échelle, R rotation) ; F depuis un fichier DWG/DXF, L depuis la bibliothèque |
| `INTERSECT` | `IN` | Ne garde que ce que les solides ont en commun (3D), ou la zone que partagent les régions 2D |
| `ISODRAFT` |  | ISODRAFT : dessin isométrique activé ou désactivé, ou directement sur le plan Gauche, Dessus ou Droite. Tant qu'il est actif, Ortho et le repérage polaire suivent les deux axes du plan, la grille est dessinée en isométrie, et ELLIPSE propose Isocercle. |
| `ISOLATEOBJECTS` | `ISOLATE` | Affiche seulement les objets sélectionnés ; tout le reste de cet espace est masqué jusqu'à UNISOLATEOBJECTS. Non enregistré avec le dessin. |
| `ISOPLANE` |  | ISOPLANE : choisissez le plan isométrique où dessiner : Gauche, Dessus ou Droite. Entrée passe au suivant, comme F5 le fait pendant le dessin isométrique. |
| `JOIN` | `J` | Joint des lignes, arcs et polylignes qui se touchent bout à bout en une seule polyligne ; des lignes sur une même droite en une seule ligne (J) |
| `KINDLAYER` | `LAYERBYKIND` | Choisit le calque sur lequel vont les nouvelles cotes, hachures, tableaux et autres types d'objets (KINDLAYER) |
| `LASER` | `LASERCUT` | Ouvre le panneau Laser : envoie des calques à une découpeuse ou une graveuse laser (G-code GRBL) |
| `LASSOMODE` |  | Appuyer et glisser trace un lasso (1) ou un rectangle (0) |
| `LAYDEL` |  | Supprime un calque et chaque objet qui s'y trouve (dans le modèle, sur les feuilles et dans les blocs) |
| `LAYER` | `LA`, `DDLMODES`, `LAYERPALETTE`, `CLASSICLAYER` | Ouvre le gestionnaire de calques : chaque calque dans un seul tableau |
| `LAYERPANEL` |  | Affiche le panneau des calques |
| `LAYERSTATE` | `LAS` | États de calques : enregistrez le réglage de chaque calque sous un nom et restaurez-le plus tard. LAYERSTATE ouvre la boîte de dialogue ; -LAYERSTATE pose la question à la ligne de commande. |
| `LAYFRZ` |  | Gèle le calque de chaque objet désigné |
| `LAYGROUP` | `LG` | Regroupe des calques en dossiers dans le panneau Calques. |
| `LAYISO` |  | Isole les calques des objets sélectionnés (tous les autres calques désactivés) |
| `LAYLOCKFADE` |  | Règle le degré d'estompage des objets sur des calques verrouillés, et si un clic peut les sélectionner. |
| `LAYMCUR` |  | Rend courant le calque de l'objet désigné |
| `LAYMRG` |  | Fusionne des calques : leurs objets passent sur un calque cible, et les calques fusionnés disparaissent |
| `LAYOFF` |  | Désactive le calque de chaque objet désigné |
| `LAYON` |  | Active tous les calques |
| `LAYOUT` | `LO`, `NEWLAYOUT` | Une nouvelle feuille avec un cartouche et une fenêtre de présentation |
| `LAYTHW` |  | Dégèle tous les calques |
| `LAYUNISO` |  | Réactive les calques que LAYISO a désactivés |
| `LAYWALK` |  | Parcourt les calques du dessin, un à la fois, dans une petite fenêtre ; le dessin n'est pas modifié sauf si vous le demandez |
| `LEGACYTEXT` | `TEXTTOUNICODE`, `VNTEXT` | Convertit en Unicode le texte saisi avec d'anciennes polices vietnamiennes (polices TCVN3 / ABC comme .VnTime, et polices VNI comme VNI-Times). Ce texte est déjà affiché tel qu'il se lit ; cette commande le réécrit de façon définitive, avec un compte et une étape d'annulation. |
| `LENGTHEN` | `LEN` | Allonge ou raccourcit des lignes, arcs et polylignes : d'une valeur, d'un pourcentage, jusqu'à une longueur totale, ou en faisant glisser (LEN) |
| `LIBRARY` | `LIB` | Le panneau Bibliothèque : placer des éléments, vérifier les mises à jour, crédits |
| `LIMITS` |  | Règle les limites du dessin : ON, OFF, ou les coins inférieur gauche et supérieur droit. Limites activées, les points situés hors de celles-ci sont refusés |
| `LINE` | `L` | Segments droits, chacun étant un objet distinct |
| `LINETYPE` | `LT`, `CELTYPE` | Le type de ligne qu'obtiennent les nouveaux objets (par calque, par bloc, ou un type nommé) |
| `LINKVIEWS` | `SYNCVIEWS` | Déplace et zoome toutes les fenêtres ensemble (écran partagé), pour comparer deux dessins ou révisions |
| `LISPEDIT` | `VLIDE` | LISPEDIT (ou VLIDE) ouvre l'éditeur LISP : une fenêtre pour écrire, charger et essayer une routine. Charger dans le dessin lit chaque forme, comme le fait APPLOAD avec le fichier, et crée ses commandes. Exécuter la sélection évalue les formes sélectionnées, ou la forme où se trouve le curseur. La console montre ce qu'a affiché la routine et chaque erreur avec sa ligne. La parenthèse correspondante est marquée pendant la saisie, et Entrée met en retrait la nouvelle ligne. Nouveau, Ouvrir et Enregistrer fonctionnent sur un fichier .lsp. Les listes à côté du texte montrent les fonctions que définit la routine, celles qu'elle appelle et que ce LISP n'a pas encore, et toutes celles qu'il possède. La fenêtre ne bloque pas le dessin : une routine peut donc demander des points ; Arrêter ou Échap met fin à une routine en cours. |
| `LIST` | `LI`, `LS` | Décrit les objets dans l'historique |
| `LTSCALE` | `LTS` | L'échelle des types de ligne du dessin (chaque tiret et chaque espace est multiplié par elle) |
| `LWDISPLAY` | `LWT` | Affiche ou masque les épaisseurs de trait à l'écran (le bouton LWT de la barre d'état) |
| `LWEIGHT` | `LW`, `LINEWEIGHT` | L'épaisseur de trait qu'obtiennent les nouveaux objets (par calque, par bloc, par défaut, ou en mm) |
| `MAKEVIEWPORT` | `MKVP` | Crée une fenêtre de présentation à partir d'un rectangle de l'espace objet : désignez ou dessinez le rectangle, choisissez la feuille (ou Nouvelle) et l'échelle ; la fenêtre montre exactement cette zone à cette échelle. Vous pouvez aussi faire un clic droit sur un rectangle et choisir Créer une fenêtre de présentation. |
| `MAPLAYERS` | `ML`, `GEOMAP` | Couches cartographiques sous l'espace objet : le système de coordonnées du dessin, les tuiles, WMS, WMTS, ArcGIS, images |
| `MARKMENU` |  | Ouvre le menu radial, un anneau de commandes au pointeur (aussi Alt+M) ; activé dans les Paramètres |
| `MASSPROP` |  | MASSPROP : propriétés de section des régions et des objets fermés : aire, périmètre, centroïde, moments et produit d'inertie, rayons de giration et axes principaux. Exact pour les lignes et les arcs. Il peut écrire le rapport dans un fichier texte. |
| `MATCHPROP` | `MA`, `PAINTER` | Reproduire les propriétés : copie le calque, la couleur et plus encore d'un objet sur d'autres (MA) |
| `MEASURE` | `ME` | MEASURE (ME) : un repère à chaque longueur donnée le long d'une ligne, d'un arc, d'un cercle, d'une polyligne, d'une spline ou d'une ellipse, en partant de l'extrémité la plus proche de votre désignation. Des points, ou avec Bloc, un bloc à chaque repère. |
| `MEASUREGEOM` | `MEA` | Mesure une distance, un rayon, un angle ou une aire (MEA) |
| `MINSERT` |  | MINSERT : place un bloc en lignes et en colonnes d'un seul geste. Chacun est une référence distincte, vous pouvez donc déplacer ou effacer chacune d'elles. |
| `MIRROR` | `MI` | Met des objets en symétrie par rapport à une ligne |
| `MLEADER` | `MLD`, `MLEAD` | Repère multiple : une flèche, un repère et une note, en un seul objet (MLD) |
| `MLEADERALIGN` | `MLA` | Aligne des repères multiples sur l'un d'eux dans une direction, à espacement égal, ou répartis entre deux points (MLA) |
| `MLEADERCOLLECT` | `MLC` | Rassemble plusieurs repères multiples en un seul : leurs blocs en ligne ou en colonne, ou leurs notes l'une sous l'autre (MLC) |
| `MLEADEREDIT` | `MLE` | Ajoute des lignes de repère à un repère multiple ou en retire ; bascule son contenu entre texte et bloc (MLE) |
| `MLINE` |  | Dessine des lignes parallèles reliées aux angles. |
| `MODELBG` | `MBG` | MODELBG règle la couleur de la zone de dessin dans l'espace objet : suivre le thème, blanc, gris, noir ou une couleur personnelle. Le réticule, les couleurs de sélection et les marques d'accrochage changent pour rester visibles. Les feuilles gardent le thème. Le choix est conservé dans ce navigateur, et non dans le dessin. |
| `MOVE` | `M` | Déplace des objets par un point de base et un second point |
| `MSPACE` | `MS` | Travaille sur le modèle à travers une fenêtre de présentation de la feuille ouverte (ou double-clic à l'intérieur de la fenêtre). |
| `MTEXT` | `MT`, `T` | Texte en paragraphe : faites glisser sa largeur, puis saisissez sur place ; Entrée commence un nouveau paragraphe (T) |
| `MVIEW` | `MV` | Une fenêtre de présentation sur le modèle, sur une présentation |
| `NAMEDVIEW` | `NV`, `VIEWS` | Vues nommées : enregistrez la vue à l'écran (ou une fenêtre) sous un nom et revenez-y (NV) |
| `NCOPY` |  | Copie des objets depuis une référence de bloc ou un dessin lié vers le dessin, sans le décomposer. |
| `NEARBY` |  | Indique ce qui se trouve près du curseur, le plus proche d'abord, avec la distance et le côté. |
| `NEW` |  | Commence un nouveau dessin |
| `OBJECTSCALE` | `OBJSCALE` | Échelles d'annotation du texte et des cotes annotatifs : ajoute une échelle, en supprime une, ajoute l'échelle courante, ou les liste (chaque fenêtre les affiche à la taille qui correspond à sa propre échelle) |
| `OBJOUT` |  | Exporte le modèle 3D en OBJ |
| `OFFICESTANDARD` | `OFFSTD` | Le standard du bureau : hauteurs de texte sur papier, calques, champs du cartouche et modèles dans un seul enregistrement. Affiche celui en vigueur et son origine ; importez un enregistrement .json dans ce dessin, ajoutez les calques du bureau qui manquent au dessin, listez les champs du cartouche. |
| `OFFSET` | `O` | Copies parallèles à une distance |
| `OFFSETGAPTYPE` |  | OFFSETGAPTYPE : la façon dont OFFSET ferme les écarts aux angles extérieurs d'une polyligne. 0 prolonge les segments, 1 ajoute un arc, 2 ajoute une coupe droite. Conservé pour cette session. |
| `OLELIST` | `OLES` | Liste les objets OLE qu'un dessin contient et place une copie de l'image de l'un d'eux à l'endroit de votre choix |
| `OPEN` |  | Ouvre un DWG ou un DXF depuis cet ordinateur |
| `OPENIN3D` |  | Ouvre ce dessin dans l'application de modélisation 3D, dans un nouvel onglet (rien n'est envoyé) |
| `OPENING` |  | Désignez une porte ou une fenêtre d'un mur : le mur et cette ouverture sont sélectionnés, et Propriétés affiche l'ouverture sur sa propre page. Cliquer sur une ouverture fait de même. |
| `OPENINGMODE` |  | Choisissez ce que font les portes et fenêtres d'un mur lorsque vous l'étirez : suivre son début, ou rester en place à moins d'être désignées avec le mur. |
| `OPTIONKEYS` | `OPTKEYS` | Donne aux options de commande leurs propres lettres (ARRAY.PO, P), dans un seul fichier texte |
| `ORIGINMARK` | `OMK` | ORIGINMARK affiche ou masque un petit repère sur l'origine du dessin, le point 0,0 du système de coordonnées universel. Désactivé par défaut. Le choix est conservé dans ce navigateur. |
| `OSNAP` | `DDOSNAP`, `OSNAPSETTINGS`, `SHORTCUTMENU` | Ouvre le menu d'accrochage aux objets : choisissez les accrochages actifs. Aussi un clic droit sur Accrochage dans la barre d'état. |
| `OVERKILL` |  | Supprime les objets en double et fusionne les lignes et arcs qui se chevauchent ou se touchent bout à bout, dans une tolérance. |
| `PAGESETUP` | `PSETUP` | Mises en page : réglages d'impression nommés (papier, ce qu'il faut tracer, échelle, décalage, table de styles de tracé, stylo) conservés dans le dessin. Créer, modifier, supprimer, en définir un comme courant pour une feuille, les copier depuis un autre dessin, et ajouter des formats de papier avec des marges |
| `PARAMETERS` | `PAR`, `PARAMETERSMANAGER`, `PARAM` | Le panneau Paramètres : paramètres utilisateur et contraintes dimensionnelles dans un seul tableau |
| `PARTSLIST` | `PLIST` | Un tableau de liste de pièces de chaque pièce normalisée et section d'acier placée depuis la Bibliothèque |
| `PASTEAREA` | `PAREA` | Colle une zone copiée dans MarkupCraft (Copier la zone) à sa taille réelle, comme une image. |
| `PASTEBLOCK` |  | PASTEBLOCK : colle ce que vous avez copié comme un seul bloc. Le bloc reçoit un nom propre ; RENAME vous permet de lui en donner un. |
| `PASTECLIP` |  | Colle le presse-papiers : il suit le curseur, cliquez où il doit aller (Ctrl+V) |
| `PASTEORIG` |  | Colle le presse-papiers aux coordonnées depuis lesquelles il a été copié (Ctrl+Maj+V) |
| `PBEXPORT` | `PBX` | PBEXPORT : enregistre un bloc et ses paramètres dans un fichier d'élément de bibliothèque. |
| `PBLOCK` | `PARAMBLOCK`, `PBK` | PBLOCK : indique ce que font les paramètres d'un bloc. Ajoutez des actions (étirer, déplacer, tourner, mettre à l'échelle, symétrie, réseau, réseau polaire), des poignées, des tableaux de tailles et les valeurs qu'un paramètre prend. Créez d'abord les paramètres avec BPARAMS. |
| `PDF` |  | Donne à CadCraft les fichiers PDF utilisés en sous-couche par le dessin |
| `PDFADJUST` |  | Atténue, contraste, monochrome ou désactive une sous-couche PDF |
| `PDFATTACH` | `PDFATT` | Attache une page PDF comme sous-couche (PDFATTACH) |
| `PDFCLIP` |  | Découpe une sous-couche PDF dans un rectangle ou un polygone |
| `PDFIMPORT` | `PDFIM` | Transforme les lignes, remplissages et textes d'une page PDF en objets de dessin (PDFIMPORT) |
| `PDFLAYERS` |  | Active ou désactive les calques d'une sous-couche PDF |
| `PEDIT` | `PE` | Modifie une polyligne : fermer, ouvrir, joindre, largeur, courbe ajustée, courbe spline, décurver, génération de type de ligne, inverser ; les lignes, arcs et splines peuvent être transformés en polylignes |
| `PENPRESSURE` |  | Indique si la pression d'un trait de stylet règle l'épaisseur de ce que SKETCHFIX et SKETCHLIVE produisent (activé par défaut). Conservé dans ce navigateur. |
| `PHOTOSKETCH` | `PSK` | Transforme une photo d'un croquis à main levée sur papier en lignes et arcs à une échelle, en redressant la perspective et en donnant à chaque couleur de stylo son propre calque. |
| `PICKSTYLE` |  | PICKSTYLE : indique si la sélection d'un objet d'un groupe sélectionne tout le groupe (1, réglage de départ) ou seulement cet objet (0). Conservé pour cette session. |
| `PLAN` |  | Tourne la vue pour que l'axe X du SCU (SCU courant, un SCU enregistré, ou le monde) soit à niveau à l'écran. Rien dans le dessin ne bouge. |
| `PLINE` | `PL` | Une polyligne de segments droits et d'arcs |
| `PLINECONVERTMODE` |  | Comment une spline devient une polyligne dans SPLINEDIT et PEDIT : 0 segments droits courts (vous donnez les segments par travée), 1 arcs (vous donnez une tolérance ; beaucoup moins de segments) |
| `PLINECONVERTTOL` |  | La plus grande distance entre une spline et les arcs qui la remplacent lorsque PLINECONVERTMODE vaut 1 |
| `PLOT` | `PRINT`, `PUBLISH`, `EXPORTPDF` | Tracer en PDF : une présentation, ou le modèle à une échelle |
| `PLOTSTYLES` | `STYLESMANAGER`, `PSTABLES` | Tables de styles de tracé : définissent la couleur d'impression de chaque couleur (couleur, noir, gris, encre, épaisseur) ; conservées avec le dessin (STYLESMANAGER) |
| `POINT` | `PO` | Objets point |
| `POINTCLOUD` | `PC` | le nuage de points attaché : coupe, hauteur, épaisseur, couleur, taille, visible, zoom, détacher |
| `POINTCLOUDATTACH` | `PCATTACH`, `POINTCLOUDATT` | attache un nuage de points (LAS, LAZ, XYZ, PTS) sous le dessin |
| `POLARANG` |  | Le pas du repérage polaire en degrés (90, 45, 30, 22.5, 15 …) |
| `POLYGON` | `POL` | Un polygone régulier |
| `PRESSPULL` |  | Pousse ou tire une face d'un solide (3D) |
| `PREVIEWFILE` | `PVF` | PREVIEWFILE : voir les images d'aperçu enregistrées dans les fichiers DWG et DXF, puis en ouvrir une. |
| `PROPERTIES` | `PR`, `PROPS`, `CH`, `MO`, `DDMODIFY` | Ouvre le panneau Propriétés (aussi Ctrl+1, ou double-clic sur un objet) |
| `PROPERTIESCLOSE` | `PRCLOSE` | Replie le panneau Propriétés vers le bord de la fenêtre |
| `PSPACE` | `PS` | Quitte la fenêtre de présentation où vous travaillez et revient à la feuille (ou double-clic à l'extérieur). |
| `PUBLISH` | `-PUBLISH` | Trace plusieurs feuilles ou toutes les feuilles dans un seul PDF (une page et un signet par feuille) |
| `PURGE` | `PU` | Supprime les définitions de blocs que rien n'utilise |
| `QDIM` |  | Cote rapide : cote plusieurs objets d'un coup (continue, base, décalée, coordonnée, rayon ou diamètre) |
| `QPMODE` | `QP` | Propriétés rapides au curseur, activées ou désactivées |
| `QRCODE` |  | Place un QR code pour un texte ou un lien, sous forme de géométrie ordinaire qui se trace, s'exporte et se grave. Sélectionnez un code et relancez QRCODE pour modifier son texte. |
| `QSELECT` | `QS` | Sélection rapide : chaque objet d'un type dont le calque, la couleur, la taille ou le nom correspond (QS) |
| `RASTERSNAP` |  | Active ou désactive l'accrochage aux lignes des feuilles numérisées. |
| `RAY` |  | Demi-droite : une ligne de construction partant d'un point, infinie dans un seul sens. |
| `RECOVER` |  | Ouvre un DXF ou un DWG endommagé : ignore ce qui ne peut pas être lu au lieu de refuser le fichier, indique ce qui a été ignoré, puis vérifie et répare le dessin comme le fait AUDIT. |
| `RECTANG` | `REC`, `RECTANGLE` | Une polyligne fermée à partir de deux coins |
| `REDLINE` | `RDL` | Corrections en révision : lit un paquet de corrections MarkupCraft, accepte ou refuse chaque modification, entoure de nuages les modifications acceptées avec un journal de révision, et enregistre le fichier de réponses (RDL) |
| `REDO` |  | Rétablit ce qui a été annulé |
| `REFCLOSE` |  | Termine la modification d'un bloc sur place : l'enregistre, ou abandonne les modifications |
| `REFEDIT` |  | Modifie un bloc sur place, à l'endroit où se trouve une de ses références, le reste du dessin étant estompé, affiché ou masqué selon votre choix ; REFCLOSE l'enregistre |
| `REGAPP` |  | Enregistre un nom d'application pour que des données étendues puissent y être rattachées. Entrée seule liste les noms enregistrés. |
| `REGEN` | `RE` | Reconstruit ce qui est dessiné dans cet onglet à partir du dessin |
| `REGENALL` | `REA` | Reconstruit ce qui est dessiné dans chaque onglet, fenêtre et dessin ouvert |
| `REGION` | `REG` | REGION (REG) : crée des zones planes (régions) à partir d'objets fermés, ou de lignes, arcs et polylignes qui forment une boucle bout à bout. UNION, SUBTRACT et INTERSECT combinent ensuite les régions, et MASSPROP en donne les propriétés de section. |
| `REGISTERSCANS` | `REGSCAN`, `SCANREG` | Recale plusieurs scans : les place dans un même cadre par des paires de points ou des cibles désignées, affine avec ICP, exporte un seul LAS ou E57 |
| `REINIT` |  | Recharge votre fichier d'alias |
| `RENAME` | `-RENAME`, `REN` | Renomme un calque ou un bloc (chaque objet ou référence suit) |
| `REVCLOUD` | `RC` | Nuage de révision : entoure un rectangle, un polygone, un tracé à main levée ou un objet (RC) |
| `REVOLVE` | `REV` | Fait tourner des objets 2D fermés autour d'un axe pour en faire des solides (3D) |
| `ROTATE` | `RO` | Fait pivoter des objets autour d'un point de base |
| `SAMPLES` | `SAMPLE` | Ouvre l'un des dessins d'exemple de CadCraft (un ensemble architectural, un relevé) pour apprendre |
| `SAVE` | `QSAVE` | Télécharge le dessin dans son format (DWG ou DXF) |
| `SAVEAS` |  | Télécharge le dessin en DWG ou en DXF : vous choisissez |
| `SAYSEL` |  | Énonce ce qui est sélectionné, une phrase par objet. |
| `SCALE` | `SC` | Met des objets à l'échelle autour d'un point de base |
| `SCALELISTEDIT` | `SCALELIST` | Ajoute, modifie et supprime les échelles propres au dessin ; elles apparaissent dans les listes d'échelles de fenêtre et de tracé et sont enregistrées dans le fichier (SCALELIST) |
| `SCANALIGN` | `SCL` | Aligne une feuille numérisée sur deux points : déplace, tourne et, si vous le choisissez, met à l'échelle. |
| `SCANATTACH` | `SCA`, `SCANIMAGE` | Insère un dessin numérisé : un PNG, JPEG ou TIFF (une page ou toutes les pages d'un fichier multipage) ou une page PDF qui est une image. |
| `SCANCLEAN` | `SCC` | Rend une feuille numérisée noir et blanc et supprime les taches. |
| `SCANCROP` | `SCR` | Recadre une feuille numérisée dans une fenêtre. |
| `SCANDESKEW` | `SCD` | Trouve l'angle des longues lignes d'une feuille numérisée et redresse la feuille une fois l'angle accepté. |
| `SCANERASE` | `SCE` | Efface une zone d'une feuille numérisée : un rectangle, un polygone ou un lasso. |
| `SCANINFO` | `SCI` | Affiche le fichier d'origine d'une feuille numérisée et les étapes effectuées depuis. |
| `SCANSCALE` | `SCS` | Met une feuille numérisée à l'échelle : désignez deux points dessus et saisissez la distance réelle entre eux. |
| `SCANTRACE` | `SCT` | Transforme une feuille numérisée en lignes et arcs sur un nouveau calque, à une tolérance que vous réglez. Le texte et les hachures restent en matriciel. |
| `SELALL` |  | SELALL ajoute chaque objet que vous pouvez modifier. |
| `SELARC` |  | SELARC ajoute chaque arc. |
| `SELBLOCK` | `SELINSERT` | SELBLOCK ajoute chaque référence de bloc. |
| `SELCIRCLE` |  | SELCIRCLE ajoute chaque cercle. |
| `SELCOLOR` | `SELCOLOUR` | SELCOLOR ajoute chaque objet dessiné dans une couleur que vous saisissez ou choisissez sur un objet. |
| `SELCRV` | `SELCURVE` | SELCRV ajoute chaque arc, cercle, ellipse, polyligne et spline. |
| `SELDIM` |  | SELDIM ajoute chaque cote. |
| `SELDUP` | `SELDUPLICATES` | SELDUP ajoute les copies en trop d'objets dessinés deux fois ou plus (celles qu'OVERKILL supprimerait) ; la première de chaque reste hors de la sélection. |
| `SELECT` |  | Sélectionne des objets maintenant (pour P, Précédent, dans la commande suivante) |
| `SELECTALL` | `AI_SELALL` | Sélectionne chaque objet modifiable de cet onglet (Ctrl+A) |
| `SELECTSIMILAR` | `SIM` | Sélectionne chaque objet semblable à ceux que vous désignez : même type, même calque et même couleur (SIM) |
| `SELHATCH` |  | SELHATCH ajoute chaque hachure. |
| `SELINVERT` |  | SELINVERT sélectionne ce qui n'est pas sélectionné actuellement. |
| `SELLAST` |  | SELLAST ajoute le dernier objet dessiné. |
| `SELLAYER` |  | SELLAYER ajoute chaque objet d'un calque que vous saisissez ou désignez sur un objet. |
| `SELLINE` |  | SELLINE ajoute à la sélection chaque ligne modifiable. |
| `SELNONE` |  | SELNONE efface la sélection. |
| `SELPOINT` |  | SELPOINT ajoute chaque point. |
| `SELPOLY` | `SELPOLYLINE` | SELPOLY ajoute chaque polyligne. |
| `SELPREV` | `SELPREVIOUS` | SELPREV ajoute les objets de la sélection précédente. |
| `SELTEXT` |  | SELTEXT ajoute chaque texte et texte en paragraphe. |
| `SHAPEFILL` | `SFILL` | SHAPEFILL donne aux formes fermées un remplissage propre : plein, un motif de hachure, brique ou bois à taille réelle, ou aucun. Le remplissage est une hachure liée à sa forme : sélectionner la forme sélectionne le remplissage, et déplacer, étirer ou effacer la forme fait de même avec le remplissage. Un fichier le conserve sous forme de polyligne et de hachure liée. RECTANG et PLINE ont la même option Remplissage. |
| `SHEETSET` | `SSM`, `SHEETSETMANAGER` | Affiche le panneau Jeu de feuilles : des feuilles de nombreux dessins, numérotées, publiées en un seul PDF. |
| `SHORTCUTS` | `KEYS` | Donne à n'importe quelle commande une touche qui vous est propre (Ctrl ou Alt avec une lettre, ou une touche de fonction libre), conservée dans ce navigateur ou cette application de bureau. |
| `SHXFONTS` | `SHX` | Donne à CadCraft des polices SHX depuis un dossier ou des fichiers, afin que les styles de texte qui les nomment les utilisent (liste, retrait, inversion) |
| `SKETCHFIX` | `SKF` | Dessine des traits à main levée ; chacun devient une ligne, un cercle, un arc, un rectangle ou une polyligne nets, équerrés et joints aux autres. |
| `SKETCHLIVE` | `SKL` | Esquisse au stylet : chaque trait devient une ligne, un cercle, un arc ou un rectangle précis dès que vous levez le stylet, accroché au dessin, avec sa taille à saisir par-dessus. |
| `SPLINE` | `SPL` | Dessine une spline par des points (ou avec un polygone de contrôle), ou transforme une polyligne en spline |
| `SPLINEDIT` | `SPE` | Modifie une spline : points d'ajustement, points de contrôle et poids, ouvre ou ferme, inverse, ou convertit en polyligne |
| `SPLIT` |  | Divise la zone de dessin en volets (comme VPORTS sur le modèle ; depuis une feuille aussi) |
| `STEELMEMBER` | `SMEMBER` | Un élément d'acier en 3D à partir d'une section normalisée : deux points (une poutre) ou un point de base et une hauteur (Colonne) |
| `STLOUT` |  | Exporte le modèle 3D en STL (millimètres) |
| `STRETCH` | `S` | Étirer : faites glisser une fenêtre de capture sur les extrémités pour les déplacer ; ce qui est à l'intérieur se déplace, le reste reste en place (S) |
| `STYLE` | `ST`, `TEXTSTYLE`, `DDSTYLE` | Styles de texte : la police, la hauteur, la largeur et l'inclinaison que prend le nouveau texte (la boîte de dialogue ; -STYLE à la ligne de commande) |
| `SUBTRACT` | `SU` | Retire des solides d'autres solides (3D), ou des régions 2D d'autres régions |
| `SWBOUT` | `SWMACRO` | Télécharge une macro pour SolidWorks (.swb) qui reconstruit le modèle comme une seule esquisse contrainte |
| `SWEEP` |  | Fait balayer des objets 2D fermés le long d'un tracé (ligne, polyligne, arc, cercle) pour en faire des solides (3D) |
| `TABLE` | `TB` | Crée un tableau : lignes et colonnes, ou à partir de cellules de tableur du presse-papiers ou d'un fichier CSV |
| `TABLEDIT` | `TABLEEDIT`, `TABEDIT` | Modifie un tableau : saisie dans une cellule, insertion et suppression de lignes et de colonnes, tailles, cellules fusionnées, alignement |
| `TABLEEXPORT` |  | Enregistre ce qu'affiche un tableau dans un fichier CSV |
| `TABLEPASTE` | `PASTETABLE` | Crée un tableau à partir de cellules de tableur du presse-papiers |
| `TABLESTYLE` | `TS` | Styles de tableau : hauteurs de texte, alignement, marge et bordures pour les lignes de titre, d'en-tête et de données |
| `TAGS` |  | Étiquettes sur les références de bloc : définit une étiquette (type, valeurs admises, blocs concernés), la règle sur les références sélectionnées, et les liste dans une nomenclature que vous pouvez enregistrer en CSV |
| `TEXT` | `DT`, `DTEXT` | Texte sur une ligne ; Entrée commence la ligne suivante |
| `TEXTEDIT` | `ED`, `DDEDIT` | Modifie le texte sur place : désignez un texte (ou double-cliquez dessus) (ED) |
| `TEXTMASK` | `TMASK` | Place un masque de fond derrière les textes (le fond du dessin ou une couleur), ou le retire. |
| `TEXTPATH` | `ARCTEXT`, `TEXTONPATH` | Place le texte le long d'une ligne, d'un arc, d'un cercle, d'une polyligne, d'une spline ou d'une ellipse : côté, espace, justification (y compris Ajuster), espacement des lettres, inversion. Chaque lettre est un texte sur une ligne ordinaire, groupé. |
| `TEXTTOFRONT` |  | Met tous les textes, cotes et repères devant tout le reste. |
| `TOOLBAR` |  | Choisit ce qu'affichent les boutons de la barre d'outils : icônes et texte, seulement les icônes, ou seulement le texte (Ctrl+F1) |
| `TOOLBARDOCK` | `TBDOCK` | Place la barre d'outils en haut, en bas, à gauche ou à droite de la fenêtre |
| `TOOLBARROWS` |  | Choisit le nombre de lignes de la barre d'outils : s'adapter, 2, ou 1 (Maj+Ctrl+F1) |
| `TOPAREA` |  | Rend les barres au-dessus du dessin standard ou compactes |
| `TOUCHCROSSHAIR` | `TCX` | Réticule décalé pour dessiner au doigt : un doigt déplace un réticule placé au-dessus et à côté de lui, pour que le doigt ne cache pas le point. Lever le doigt ne désigne rien ; le bouton Clic, ou une pression avec un second doigt, désigne au réticule, et maintenir Clic en déplaçant fait glisser. Un appui long ou le bouton Entrée valent Entrée. Deux doigts font un panoramique et un zoom. Options : ON, OFF, Auto (activé seulement lorsqu'un doigt est le seul pointeur), Distance, Côté. |
| `TOUR` | `TUTORIAL` | Refait la visite du premier dessin en six étapes |
| `TRIM` | `TR` | Coupe les objets jusqu'à l'endroit où d'autres les croisent : cliquez sur un morceau, glissez à travers plusieurs, ou Maj+clic pour prolonger |
| `TRIMEXTENDMODE` |  | Comment AJUSTER et PROLONGER démarrent : 1 Rapide (chaque objet est une arête de coupe ou une limite), 0 Standard (vous choisissez d'abord les arêtes) |
| `TTR` |  | Un cercle tangent à deux objets, avec un rayon que vous donnez (identique à CIRCLE T). |
| `TURNLEFT` |  | Tourne la vue de 90° à gauche (sens antihoraire) : SCU Z -90, et la vue suit. Rien dans le dessin ne bouge. |
| `TURNRIGHT` |  | Tourne la vue de 90° à droite (sens horaire) : SCU Z 90, et la vue suit. Rien dans le dessin ne bouge. |
| `TURNWORLD` |  | Retour au monde : SCU Monde, et la vue est de nouveau à niveau. |
| `TWEEN` | `TW` | Crée des courbes intermédiaires entre deux courbes : combien, appariées par paramètre ou par longueur d'arc, ajustées à nouveau avec moins de points de contrôle si vous le souhaitez. Les nouvelles courbes sont des splines. |
| `TXT2MTXT` | `T2M` | Joint des textes sur une ligne en un seul texte en paragraphe, de haut en bas. |
| `UCS` |  | Votre propre système de coordonnées : une origine et un axe X (origine, angle Z, 3point, OBject, Previous, World, NAmed). Les points saisis, Ortho, le repérage polaire, la grille et le nouveau texte le suivent ; la vue tourne pour que son axe X soit à niveau. Rien dans le dessin ne bouge. |
| `UNDO` | `U` | Annule la dernière commande |
| `UNGROUP` |  | UNGROUP : démonte des groupes. Sélectionnez des objets des groupes, ou donnez un Nom. Les objets restent dans le dessin. |
| `UNION` | `UNI` | Réunit des solides en un seul (3D), ou des régions 2D en une seule région |
| `UNISOLATEOBJECTS` | `UNISOLATE`, `UNHIDE` | Affiche de nouveau chaque objet masqué par ISOLATEOBJECTS ou HIDEOBJECTS. |
| `UNITS` | `UN`, `DDUNITS` | Comment les longueurs sont affichées et saisies : décimales, pieds et pouces, fractions (UN) |
| `UPDATEFIELD` | `UPDATEFIELDS` | Recalcule les champs, et choisit quand ils se mettent à jour d'eux-mêmes |
| `USDOUT` |  | Exporte le modèle 3D en USD (texte .usda, binaire .usdc ou paquet .usdz) |
| `VIEW` | `-VIEW`, `V` | Vues 3D standard, en perspective ou parallèles (3D) |
| `VIEWBASE` | `FLATSHOT` | Place une vue 2D plane des solides 3D (face, dessus, côté ou isométrie, lignes cachées en pointillés) sur une feuille ou dans le modèle |
| `VIEWLABEL` | `VL` | Un titre de vue sur une feuille qui affiche le nom de la vue de sa fenêtre, et change avec elle. |
| `VOICE` |  | Active ou désactive les commandes vocales. Elles sont reconnues sur cet ordinateur. |
| `VPCLIP` |  | Découpe une fenêtre de feuille dans un objet fermé ou un polygone dessiné ; Supprimer en fait de nouveau un rectangle |
| `VPLAYER` |  | Gèle ou dégèle des calques dans certaines fenêtres seulement (Geler, Dégeler, Réinitialiser), et choisit les calques dont les nouvelles fenêtres commencent gelées (Vpvisdflt) |
| `VPORTS` | `VIEWPORTS` | Divise la zone de dessin en volets, chacun avec sa propre vue (sur une feuille : une fenêtre de présentation, comme MVIEW) |
| `VPVIEW` |  | Règle ce qu'affiche une fenêtre de présentation : désignez une fenêtre sur le modèle |
| `VSCURRENT` | `VS`, `SHADEMODE` | Style visuel de la vue 3D : ombré, arêtes, ligne cachée, fil de fer, rayons X |
| `WALL` | `WA` | Dessine des murs 2D comme une polyligne. Ils se joignent et portent les portes et fenêtres. |
| `WALLARC` | `WARC` | Dessine un arc de murs. Les murs en plan sont droits, donc l'arc est dessiné comme de courts murs droits (15 degrés chacun) qui se joignent. |
| `WALLDELSEG` |  | Supprime un morceau de mur entre deux points. Ce qui reste forme un ou deux murs. |
| `WALLDIM` |  | Saisissez une nouvelle valeur pour une cote : le mur à son extrémité éloignée se déplace d'équerre sur lui-même, le mur à la première extrémité reste, et les murs qui y sont joints suivent. Lorsqu'une extrémité se trouve sur une porte ou une fenêtre, celle-ci glisse le long de son mur à la place. |
| `WALLDISJOIN` |  | Désignez un mur près d'une extrémité pour interdire les jonctions à cette extrémité : elle est dessinée d'équerre et rien ne la suit. Désignez-la à nouveau pour les autoriser. |
| `WALLGRID` |  | Verrouille un mur sur une ligne de trame : le long de celle-ci, ou une extrémité dessus. Déplacez la ligne avec GRIDMOVE et le mur suit. |
| `WALLHOLD` |  | Aligne et verrouille : un mur garde sa place par rapport à un autre mur (sur sa ligne, ou à la distance qu'il a). Si l'un bouge, l'autre suit. |
| `WALLHOLDDIM` |  | Verrouille la distance entre deux murs parallèles. Si l'un bouge, l'autre suit pour la conserver. |
| `WALLHOLDS` |  | Liste les verrous des murs. |
| `WALLJOIN` | `WJ` | Joint deux murs : les deux vont jusqu'à l'endroit où leurs axes se rencontrent et forment un angle, ou l'un se termine sur l'autre pour former un T. Désignez chaque mur sur la partie à conserver. |
| `WALLJOINS` |  | Donne à chaque mur d'un dessin ancien son identifiant et enregistre les jonctions entre eux. Cela se produit aussi à la première modification que vous faites. |
| `WALLJOINSTYLE` |  | Cliquez sur un angle où deux murs se rencontrent bout à bout pour modifier son tracé : onglet, plate, couper d'équerre. T change le mur qui traverse. |
| `WALLOFFSET` | `WO` | Déplace un mur d'équerre sur lui-même d'une distance (les murs qui lui sont joints suivent), ou en fait une copie à cette distance. |
| `WALLPICK` |  | Crée des murs sur une ligne ou une polyligne du dessin, avec les lignes qui lui sont jointes si vous répondez Oui. |
| `WALLPOLY` | `WP` | Dessine des murs autour d'un polygone régulier de 3 à 64 côtés, comme POLYGON. |
| `WALLRECT` | `WR` | Dessine quatre murs joints à partir de deux coins opposés, comme RECTANG. |
| `WALLREJOIN` |  | Refait d'un seul mur deux parties d'un mur. La première garde sa place dans le dessin. |
| `WALLROT` |  | Dessine quatre murs joints sous forme de rectangle tourné selon n'importe quel angle : le premier côté, puis jusqu'où il s'étend. |
| `WALLSPLIT` | `WS` | Coupe un mur en deux à un point, ou là où un autre mur le croise. Les morceaux restent joints, sauf si vous demandez un écart ou des extrémités libres. Portes et fenêtres suivent leur morceau. |
| `WALLSPLITGAP` |  | Coupe un mur en laissant un écart : saisissez l'écart, désignez le mur, puis le point. Les morceaux gardent des extrémités libres et peuvent être rejoints. |
| `WALLSTRETCH` |  | Étire avec une fenêtre : les extrémités de murs qui s'y trouvent se déplacent, les murs entièrement dedans se déplacent en bloc, et les murs qui butent sur leurs côtés glissent avec eux. |
| `WALLTAN` |  | Prolonge un mur par un arc qui le quitte le long du mur (dessiné comme de courts murs droits). |
| `WALLTRACE` |  | Crée des murs autour de la plus petite zone fermée de lignes et de murs qui entoure le point que vous désignez. |
| `WALLUNHOLD` |  | Retire les verrous d'un mur (et les verrous des autres murs qui lui sont liés). |
| `WBLOCK` | `W`, `-WBLOCK` | Écrit un bloc, quelques objets ou tout le dessin dans un nouveau fichier DWG ou DXF (W) |
| `WEDGE` | `WE` | Un biseau : deux coins et une hauteur ; il descend à partir du premier coin (3D) |
| `WHEREAMI` | `WHERE` | Indique où se trouve le curseur. |
| `WHOHAS` |  | Indique qui a un dessin ouvert. CadCraft Studio conserve un petit fichier de verrouillage à côté de chaque dessin ouvert (Plan.dwg.cclock : qui, depuis quand, quelle version) et le retire à la fermeture. Options : Courant (le dessin ouvert), Fichier (en choisir un), Dossier (chaque dessin d'un dossier ouvert quelque part ; cela permet aussi à Studio de garder des fichiers de verrouillage dans ce dossier), Chemin (en saisir un), Nom (le nom que voient les autres). Un verrou non rafraîchi depuis cinq minutes est dit périmé. Non disponible dans un navigateur. |
| `WINDOW` | `WN` | Place une fenêtre dans un mur. |
| `XATTACH` | `XA` | Lie un autre DWG ou DXF à ce dessin, affiché en lecture seule (XREF les liste et les recharge) |
| `XCLIP` | `XC` | Découpe des références de bloc et des dessins liés dans un rectangle ou un polygone, ou retire le découpage. |
| `XDATA` |  | Ajoute, remplace, modifie ou retire les données étendues d'une application sur les objets sélectionnés. Les éléments sont du texte, des réels, des entiers, des points, des noms de calques, des poignées et des accolades de contrôle. |
| `XDLIST` | `XDL` | Liste les données étendues des objets sélectionnés, par nom d'application. |
| `XLINE` | `XL` | Ligne de construction, infinie dans les deux sens : par deux points, horizontale, verticale, à un angle, bissectrice d'un angle, ou décalée d'une ligne. |
| `XREF` | `XR`, `-XREF` | Dessins liés (références externes) : lister, attacher, recharger, lier, détacher |
| `ZOOM` | `Z` | Étendue, ou une fenêtre |
