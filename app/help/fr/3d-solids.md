---
title: Modéliser en 3D
summary: Voir le dessin en 3D sur l'onglet 3D et créer des solides simples : extrusion (avec une conicité ou le long d'un tracé), révolution, pousser et tirer des faces, pavés, cylindres et biseaux, réunir, soustraire et intersecter des solides, puis les déplacer, les copier, les faire pivoter et les effacer, et placer sur une feuille des vues 2D planes de ces solides.
keywords: 3d, trois d, solide, solides, 3dsolid, région, corps, acis, sat, sab, solides provenant d'autres logiciels, ouvrir un dessin 3D, extrusion, extrude, ext, révolution, revolve, rev, balayage, sweep, conicité, taper, tracé, path, presspull, pousser tirer, press pull, push pull, pavé, box, cylindre, cylinder, cyl, biseau, wedge, 3dorbit, orbite, orbit, vue, vscurrent, style visuel, ombré, lignes cachées, hidden line, fil de fer, wireframe, rayons x, x-ray, xray, iso, perspective, parallèle, glb, gltf, obj, stl, export3d, stlout, objout, glbout, 3dface, cube de vue, view cube, union, uni, soustraire, subtract, su, intersection, intersect, in, booléen, boolean, combiner, joindre des solides, viewbase, flatshot, vue à plat, flat view, vue 2D, 2d view, vue de dessin, drawing view, vue de face, front view, vue de dessus, top view, vue de côté, side view, lignes cachées
from: b76c5443
---

## Ce que vous allez créer

Une emprise de pièce de 1000 × 600 extrudée en un bloc de 400 de haut, une face tirée vers le haut et un cylindre à côté, puis le modèle enregistré avec le dessin et exporté pour une visionneuse 3D ou une imprimante.

L'onglet {{ui:3D}} est placé à côté de l'onglet {{ui:Modèle}} sous le dessin. Il affiche le dessin de l'espace objet posé au sol dans les couleurs de ses calques (les calques désactivés ou gelés restent masqués), ainsi que les solides que vous créez. À la première ouverture, la vue 3D se charge ; ensuite, elle s'affiche immédiatement.

## Extruder une forme

1. Sur l'onglet {{ui:Modèle}}, saisissez `REC` et appuyez sur {{key:Enter}}. Saisissez `0,0`, {{key:Enter}}, `@1000,600`, {{key:Enter}}.
2. Cliquez sur l'onglet {{ui:3D}}. La barre d'outils affiche le groupe {{ui:3D}} à la place des groupes de dessin.
3. Cliquez sur {{ui:Extrusion}} (ou saisissez {{cmd:EXTRUDE}}, `EXT`). Cliquez à l'intérieur du rectangle, puis appuyez sur {{key:Enter}}.
4. Saisissez `400` et appuyez sur {{key:Enter}}. L'historique indique « Extrusion : 1 solide, 400 de haut » avec son volume.

Les polylignes fermées (arcs compris), les rectangles, les polygones, les cercles et les ellipses s'extrudent ; les lignes et les polylignes ouvertes ne s'extrudent pas, et l'historique en indique la raison. Vous pouvez aussi sélectionner d'abord les formes dans l'onglet {{ui:Modèle}} et saisir `EXTRUDE` à cet endroit. Au lieu de saisir la hauteur, vous pouvez la désigner à la souris : le contour suit le curseur vers le haut et vers le bas. Une hauteur négative descend. Saisissez `D` à l'invite de hauteur pour supprimer les formes 2D après l'extrusion (`D` à nouveau les conserve).

À l'invite de hauteur, `T` (Angle de conicité) demande un angle en degrés : les côtés s'inclinent de cet angle, de sorte que le dessus est plus petit (un angle négatif le rend plus grand). Un angle trop raide pour la forme est refusé. `P` (Tracé) fait balayer les formes le long d'un tracé (voir ci-dessous).

## Révolution et balayage

- {{cmd:REVOLVE}} (`REV`, ou {{ui:Plus}} › {{ui:Révolution autour d'un axe}}) : sélectionnez des formes fermées, appuyez sur {{key:Enter}}, puis cliquez sur les deux extrémités de l'axe (ou saisissez `X` ou `Y` pour l'axe du dessin passant par 0,0), puis saisissez un angle, ou appuyez sur {{key:Enter}} pour un tour complet. La forme tourne autour de l'axe et se dresse hors du sol : dessinez le contour d'une moitié de vase à côté d'une ligne, puis faites-le tourner autour de cette ligne. La forme peut toucher l'axe, mais elle ne doit pas le traverser. Un tour complet compte 48 pas.
- {{cmd:SWEEP}} (ou {{ui:Plus}} › {{ui:Balayage le long d'un tracé}}, ou `P` à l'invite de hauteur de EXTRUDE) : sélectionnez des formes fermées (le profil), appuyez sur {{key:Enter}}, puis cliquez sur le tracé : une ligne, une polyligne, un arc, un cercle ou une ellipse. Le profil se dresse en travers du tracé, son milieu posé dessus, et le suit. Les angles sont coupés en onglet, et un tracé fermé donne un anneau. Un petit rectangle balayé le long du contour d'une pièce fait une plinthe ; un cercle le long d'une polyligne fait un tuyau.

## Pousser et tirer une face

1. Cliquez sur {{ui:Pousser/tirer}} (ou saisissez {{cmd:PRESSPULL}}).
2. Cliquez sur la face supérieure du bloc.
3. Saisissez `100` et appuyez sur {{key:Enter}}, ou déplacez le curseur et cliquez. Le bloc fait alors 500 de haut.

## Pavés, cylindres et biseaux

- {{cmd:BOX}} : cliquez ou saisissez deux coins, puis une hauteur.
- {{cmd:CYLINDER}} (`CYL`) : le centre, le rayon, puis une hauteur. Les cylindres et les cercles extrudés ont 48 côtés, à ombrage lissé.
- {{cmd:WEDGE}} (`WE`) : deux coins et une hauteur. La hauteur est pleine au premier coin, et descend jusqu'à zéro à l'autre.

Sur l'onglet 3D, un clic se pose sur la face ou l'arête située sous le curseur, sinon sur le sol : un pavé peut donc reposer sur un autre solide.

## Déplacer, copier, faire pivoter et effacer des solides

Sur l'onglet 3D, un clic sélectionne un solide ; glissez de gauche à droite pour une fenêtre, de droite à gauche pour une capture. Puis :

- {{cmd:MOVE}} : cliquez un point de base, puis l'endroit où il doit aller, ou saisissez `<100,0,0>` (ou `@100,0`) pour une distance le long de X, Y et Z.
- {{cmd:COPY}} : identique, en laissant l'original en place.
- {{cmd:ROTATE}} : saisissez un angle (il tourne autour du milieu de la sélection, autour de Z), ou cliquez le centre, un point de départ et l'angle.
- {{cmd:ERASE}} ou {{key:Delete}}.

## Réunir, soustraire et intersecter des solides

Ouvrez {{ui:Plus}} dans la barre d'outils 3D, ou saisissez la commande :

- {{cmd:UNION}} (`UNI`) : sélectionnez les solides, puis appuyez sur {{key:Enter}} : ils ne forment plus qu'un seul solide.
- {{cmd:SUBTRACT}} (`SU`) : sélectionnez les solides à conserver et appuyez sur {{key:Enter}}, puis ceux à retirer et appuyez sur {{key:Enter}}. Un trou traversant dans un bloc : dessinez un cylindre qui le traverse, puis soustrayez le cylindre.
- {{cmd:INTERSECT}} (`IN`) : sélectionnez les solides et appuyez sur {{key:Enter}} : seule la partie commune à tous est conservée.

L'historique indique le volume du résultat. Chacune de ces opérations est une étape d'annulation. La première que vous lancez charge le moteur booléen 3D (environ 0,5 Mo ; inclus dans {{ui:Enregistrer pour le hors ligne}}). Seuls les solides fermés peuvent être combinés : un solide à arêtes ouvertes (provenant de faces 3D isolées d'un autre logiciel) est refusé, avec la raison. Le résultat est un solide unique ; les faces courbes restent faites de facettes planes, comme l'était le cylindre.

Double-cliquez sur un solide pour modifier ses faces et ses arêtes séparément ; {{key:Esc}} referme ce mode. Chaque modification 3D est une étape d'annulation, dans le même historique que le dessin : {{key:Mod+Z}} annule la dernière action effectuée sur l'un ou l'autre onglet.

## Vues planes sur une feuille

1. Ouvrez un onglet de feuille (ou restez sur {{ui:Modèle}}), puis saisissez {{cmd:VIEWBASE}} (ou `FLATSHOT`).
2. Choisissez la vue : {{key:Enter}} pour la face avant, ou `T` (dessus), `R` (droite), `L` (gauche), `BA` (arrière), `BO` (dessous), `I` (isométrique).
3. {{key:Enter}} affiche les lignes cachées, en pointillés ; `H` les omet.
4. {{key:Enter}} prend l'échelle que suggère CadCraft : sur une feuille, la plus grande échelle normalisée (comme 1:20) à laquelle la vue tient dans moins de la moitié du papier. Ou saisissez-en une : `1:50`, `2:1`.
5. Cliquez, ou saisissez, l'endroit où doit aller le centre de la vue.

La vue est une seule référence de bloc, `VIEW-FRONT-1` et ainsi de suite : les arêtes visibles sont sur le calque VIEW-VISIBLE (0.5 mm), les arêtes cachées sur VIEW-HIDDEN (en pointillés, 0.25 mm). Déplacez-la, cotez-la et tracez-la comme n'importe quel autre dessin. C'est une image des solides au moment où vous l'avez créée : après les avoir modifiés, effacez la vue et relancez {{cmd:VIEWBASE}}. Pour d'autres vues, lancez la commande une fois par vue.

## Regarder autour

Faites glisser avec la molette pour tourner autour de l'objet, {{key:Shift}} + glisser avec la molette, ou le bouton droit, pour faire un panoramique, et tournez la molette pour zoomer au niveau du curseur. Sur un pavé tactile, deux doigts font tourner la vue et un pincement zoome. Un clic droit sans glisser équivaut à {{key:Enter}}, comme sur les autres onglets. `3DORBIT` permet au bouton gauche de faire tourner la vue jusqu'à ce que vous appuyiez sur {{key:Enter}} ou {{key:Esc}}.

- {{ui:Vues}} (ou {{cmd:VIEW}}) : Iso, Dessus, Dessous, Avant, Arrière, Gauche, Droite, Perspective ou Parallèle, et Zoom sur tout.
- {{ui:Style}} (ou {{cmd:VSCURRENT}}, `VS`) : Ombré, Ombré avec arêtes, Ligne cachée, Fil de fer ou Rayons X.

Les points sur lesquels vous cliquez s'accrochent aux solides (coins, arêtes, faces) et au dessin 2D posé au sol : extrémités et milieux de ses lignes et de ses arcs, et points le long de ceux-ci. Les lignes 2D ne sont jamais sélectionnées sur l'onglet 3D. Lorsqu'une commande demande des objets 2D (EXTRUDE, REVOLVE, SWEEP), un clic en désigne un, une fenêtre de gauche à droite prend ce qui se trouve entièrement à l'intérieur, et une fenêtre de droite à gauche prend ce qu'elle croise, comme sur l'onglet {{ui:Modèle}}.

Un cube de vue se trouve en haut à droite de l'onglet 3D : cliquez sur une face, une arête ou un coin pour regarder depuis cet endroit, faites-le glisser pour faire tourner la vue, et le bouton maison ramène à la vue isométrique. C'est le réglage {{ui:Automatique}} de {{ui:Indicateur d'angle}} dans les [paramètres de CadCraft](topic:settings). Réglé sur {{ui:Cube de vue}}, l'onglet {{ui:Modèle}} affiche aussi un cube, regardant depuis le dessus ; un clic sur tout autre côté ouvre l'onglet 3D en regardant depuis ce côté. Réglé sur {{ui:Icône des axes}}, les deux onglets affichent à la place le repère des axes.

## Solides provenant d'autres logiciels

Un dessin provenant d'un autre logiciel peut contenir des solides 3D, des régions et des corps (3DSOLID, REGION, BODY : l'autre logiciel conserve leur forme sous forme de données ACIS). CadCraft affiche ceux qui se trouvent dans l'espace objet sur l'onglet 3D, dans la couleur de leur calque et avec leurs propres arêtes, la première fois que vous ouvrez l'onglet ; la ligne de commande indique alors combien ont été dessinés.

- Ils s'affichent tels quels : vous ne pouvez pas les sélectionner, les déplacer ni les modifier. Les calques désactivés ou gelés les masquent.
- L'enregistrement en DWG réécrit chacun sans modification, dans n'importe quelle version de DWG, afin que l'autre logiciel les retrouve. Les fichiers DXF ne les conservent pas : CadCraft les écrit uniquement dans le DWG, et le signale lorsque vous enregistrez en DXF.
- Dessinés : les faces planes, ainsi que les faces sur des cylindres, des cônes, des sphères, des tores et des surfaces spline simples, avec des arêtes droites, arrondies et spline. Une face sur tout autre type de surface, ou une face que CadCraft ne peut pas mettre en forme, n'est pas devinée : elle est omise et listée, par exemple « Pas encore dessiné (solides 3D) : 2 faces sur spline-surface (sweepsur), une surface pas encore dessinée. »
- Les solides situés dans des blocs ne sont pas encore affichés ; « À propos de ce fichier » les compte.

Les faces courbes sont tracées sous forme de petits morceaux plans ; un solide courbe peut donc paraître un peu facetté de près. Vous choisissez la finesse ci-dessous.

### Finesse de tracé des faces courbes

Les faces courbes sont tracées sous forme de petits morceaux plans. Le choix se fait dans {{ui:Faces courbes des solides d'autres logiciels}} dans les [paramètres de CadCraft](topic:settings) : **Grossier** (15° entre les morceaux, moins de triangles, un dessin plus léger), **Normal** (7.5°, comme auparavant), **Fin** (3.75°, plus rond, plus lourd) ou **Personnalisé**, où vous réglez trois limites, et c'est la plus fine qui l'emporte sur chaque face :

- l'angle entre les morceaux voisins, en degrés ;
- la distance à la face réelle, dans les unités du fichier (0 signifie sans limite) : un petit arrondi reçoit peu de morceaux sous cette limite, et beaucoup sous la limite d'angle ;
- l'arête la plus longue d'un morceau, dans les unités du fichier (0 signifie sans limite).

Les faces planes ne changent jamais. Les faces voisines se rejoignent toujours sans interstice, quel que soit le réglage.

Lorsqu'un dessin contenant de tels solides s'ouvre, les options d'ouverture posent la même question et indiquent le nombre approximatif de triangles que donne le choix. Sur l'onglet 3D, {{ui:Redessiner les solides}} modifie ce réglage sans rouvrir le fichier et affiche les triangles avant et après. Les lignes de plan, les vues à lignes cachées sur une feuille, et les fichiers STL, OBJ et GLB que vous exportez du groupe 3D utilisent le même choix (les solides provenant d'autres logiciels figurent aussi dans ces fichiers). Si un réglage très fin dépasse 2 millions de triangles pour un seul solide, CadCraft affiche « Limite atteinte », indique le réglage utilisé à la place et ne laisse aucune face de côté.

Le choix est conservé dans les paramètres de cette application, et non dans le dessin ; un réglage plus fin donne un dessin plus lourd, plus lent à ouvrir, à dessiner et à exporter. Il n'est pas proposé pour le STEP ni pour d'autres formats 3D, et il ne se règle pas solide par solide.

## Enregistrer et exporter

L'enregistrement conserve le modèle 3D, en DWG et en DXF. Chaque face est écrite comme une face 3D sur le calque `CC-3D`, afin que les autres logiciels affichent les solides ; CadCraft conserve dans le fichier sa propre copie exacte, qu'il relit lorsque vous rouvrez le dessin, avec la vue 3D telle qu'elle était (caméra, projection et style visuel). Les faces 3D produites par d'autres logiciels arrivent sur l'onglet 3D comme des faces isolées, regroupées en un seul ensemble. Une face 3D située dans un bloc arrive une fois pour chaque référence à ce bloc dans le modèle, placée et tournée comme la référence ; dans le bloc lui-même, et sur une feuille, une face 3D est tracée à plat, selon son contour.

{{ui:Exporter}} dans le groupe 3D télécharge les solides seuls : GLB pour les visionneuses et le web ({{cmd:GLBOUT}}), OBJ ({{cmd:OBJOUT}}) ou STL pour l'impression 3D, en millimètres ({{cmd:STLOUT}}). {{cmd:EXPORT3D}} demande lequel.

:::note
Le modèle 3D est à taille réelle. Un dessin sans unités compte en millimètres, donc `1000` représente un mètre. Si vous changez plus tard les unités du dessin (Propriétés, sans rien sélectionner), les solides sont mis à l'échelle avec elles pour rester sur le dessin, et l'historique l'indique. Un seul {{key:Mod+Z}} annule à la fois le changement d'unités et la mise à l'échelle.
:::
