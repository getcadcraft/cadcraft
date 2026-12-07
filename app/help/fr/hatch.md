---
title: Hachures et remplissage de zones
summary: Remplir une zone d'une couleur pleine ou d'un motif standard en cliquant à l'intérieur ou en désignant des formes fermées, régler l'échelle et l'angle du motif, et modifier une hachure ensuite.
keywords: hachure, hatch, bhatch, remplissage, solid fill, motif, pattern, ansi31, ansi37, brique, brick, terre, earth, filet, net, lignes de section, section lines, poché, island, contour, boundary, échelle, scale, angle
from: 2922c8d3
---

## Ce que vous allez créer

Une section de mur remplie du motif ANSI31, une colonne laissée vide à l'intérieur, et un remplissage plein dans la colonne.

## Hachurer en cliquant à l'intérieur d'une zone

1. Dessinez un rectangle (`REC`, `0,0`, `@2000,1200`) et un cercle à l'intérieur (`C`, `1000,600`, `300`). Cliquez sur {{ui:Étendue}}.
2. Cliquez sur {{ui:Hachure}} dans le groupe {{ui:Dessiner}}, ou saisissez `H` et appuyez sur {{key:Enter}}. L'historique indique le motif courant, par exemple `Current hatch: ANSI31, scale 1, angle 0°`.
3. Saisissez `P` et appuyez sur {{key:Enter}}, saisissez `ANSI31` et appuyez sur {{key:Enter}}.
4. Saisissez `SC` et appuyez sur {{key:Enter}}, saisissez `20` et appuyez sur {{key:Enter}}. Les tailles de motif sont sur papier : un dessin tracé au 1:20 demande l'échelle 20.
5. À `Pick internal point`, cliquez dans le rectangle, en dehors du cercle. La hachure s'affiche en aperçu.
6. Appuyez sur {{key:Enter}}. Le rectangle est hachuré ; le cercle à l'intérieur reste vide, car c'est un îlot.

Cliquez à l'intérieur de plusieurs zones avant d'appuyer sur {{key:Enter}} pour n'en faire qu'une seule hachure. `U` annule la dernière zone.

## Un remplissage plein

1. Saisissez `H` et appuyez sur {{key:Enter}}.
2. Saisissez `P`, appuyez sur {{key:Enter}}, saisissez `SOLID` et appuyez sur {{key:Enter}}.
3. Cliquez à l'intérieur du cercle, puis appuyez sur {{key:Enter}}.

## Hachurer des formes fermées que vous désignez

Au lieu de cliquer à l'intérieur, saisissez `S` (Sélectionner des objets) à `Pick internal point`, désignez des polylignes fermées, des cercles ou des ellipses fermées, puis appuyez sur {{key:Enter}}. Les formes situées à l'intérieur d'autres restent vides à leur tour (la forme extérieure est hachurée, la suivante reste vide, et ainsi de suite).

## Motifs

Saisissez `?` à la question du motif pour obtenir la liste. Les motifs standard sont ANSI31 à ANSI38, LINE, NET, NET3, DASH, SQUARE, BRICK, DOTS et EARTH, et SOLID. Dans un dessin en pouces (ou avec pieds et pouces comme format de longueur), ce sont les tailles en pouces des motifs qui sont utilisées, comme dans AutoCAD ; sinon, ce sont les tailles en millimètres.

**Motifs d'aménagement et de pavage.** Quatorze motifs de plus, dessinés pour les plans de site. Pour les couvre-sols : GRASS (petites touffes de brins), GRAVEL (cailloux épars), PLANTING (anneaux d'arbustes avec un repère de centre), MULCH (courts copeaux dans toutes les directions) et BARK (longues écailles). Pour les pavages et les murets : RUNBOND12 (appareil à joints décalés d'une demi-pierre), RUNBOND13 (joints décalés d'un tiers), STACKBOND (joints alignés), BASKETWEAVE, HERRINGBONE (à 90°), ASHLAR (assises de longueurs aléatoires), FLAGSTONE (pierres irrégulières), SETTS (petits pavés décalés) et HEXAGON. Les motifs « aléatoires » sont identiques à chaque fois que vous les dessinez, de sorte qu'un dessin ne change jamais d'une session à l'autre. Ce sont des lignes de motif comme les standard : ils se mettent à l'échelle et tournent comme eux, et sont enregistrés dans les fichiers DXF et DWG avec leurs propres lignes, comme les standard. Leur taille à l'échelle 1 est une taille sur papier, de quelques millimètres par pierre : réglez l'échelle sur la taille réelle, par exemple une échelle de 20 pour dessiner des briques de 6 mm en briques de 120 mm sur un dessin 1:1 en millimètres. Dans un dessin en pouces, les tailles sont les mêmes motifs, en pouces. {{cmd:HATCHLIB}} montre chacun avec une image.

{{ui:Angle}} (`A`) fait tourner tout le motif : ANSI31 à 90° penche dans l'autre sens.

**Fichiers de motifs.** Saisissez `F` (Fichier de motif) à `Pick internal point` et choisissez un fichier `.pat`. Les motifs qu'il contient rejoignent la liste ; s'il y en a plusieurs, on vous demande lequel utiliser. Un fichier sans motif que CadCraft sait lire le signale, et chaque motif ignoré est compté. Les tailles d'un fichier `.pat` n'ont pas d'unité propre : elles sont donc lues dans les unités du dessin. Seuls des fichiers écrits au format `.pat` habituel ont été essayés ; aucun n'a été produit par un autre logiciel.

**Choisir sur des images.** À `Pick internal point`, saisissez `LB` (LiBrary), ou cliquez dessus dans la ligne de commande : la bibliothèque de hachures s'ouvre avec une image de chaque motif. Choisissez-en un, fermez la bibliothèque, et continuez à désigner des zones.

**Taille réelle.** Les briques et le bois peuvent être dessinés à leur taille réelle au lieu d'une échelle. À la question du motif dans `HATCH`, saisissez `RS`, ou ouvrez {{cmd:HATCHLIB}}. La brique demande son appareil (boutisse, anglais, flamand ou empilé), la longueur de la brique et la hauteur d'assise avec un joint, puis la largeur du joint : 225 x 75 avec un joint de 10 pour commencer, puis vos propres valeurs. Le bois demande une liste : intervalle, planche, intervalle, planche (20, 50, 20, 100 pour commencer). Les tailles sont dans les unités du dessin et restent modifiables dans {{ui:Propriétés}}, sous Taille réelle. Ces tailles de départ ne sont pas une norme vérifiée.

**La bibliothèque.** {{cmd:HATCHLIB}} montre une image de chaque motif, permet de charger et d'exporter des fichiers `.pat`, et modifie une copie de n'importe quel motif ligne par ligne, avec un aperçu en direct.

## Modifier une hachure

Sélectionnez-la (cliquez sur l'une de ses lignes). Dans {{ui:Propriétés}} : {{ui:Motif}}, {{ui:Échelle du motif}} et {{ui:Angle du motif}}. Les hachures provenant de dessins ouverts affichent leur motif lorsqu'il s'agit de l'un des motifs standard ; les autres s'affichent comme une teinte claire de leur couleur.

## Voir les lignes sous un remplissage

{{cmd:FILL}} `OFF` (ou {{cmd:FILLMODE}} `0`) transforme chaque remplissage plein et dégradé du dessin en son contour, et une polyligne de largeur en ses arêtes. Utilisez-le pour voir les lignes sous un remplissage épais, ou pour économiser de l'encre sur un tracé de contrôle ; le tracé suit ce réglage. `FILL` `ON` rétablit les remplissages. Rien dans le dessin ne change, et le réglage est enregistré avec le fichier. <!-- ORS2.6 -->

## Erreurs fréquentes

- **« No closed boundary round that point. »** Il y a un trou dans le contour, ou une partie est hors écran : CadCraft ne regarde que ce qui est à l'écran. Fermez le trou (zoomez sur les angles), ou dézoomez.
- **« The pattern is too dense to draw at this scale. »** Les lignes seraient plus rapprochées que le dessin ne peut les montrer. Utilisez une échelle plus grande : essayez l'échelle de tracé (20 pour 1:20).
- **Le motif paraît énorme ou minuscule.** L'échelle s'exprime en unités de dessin par unité de motif ; voir l'étape 4 ci-dessus.
- **La hachure ne suit plus son contour.** Une hachure créée avec {{cmd:HATCH}} reste liée aux objets dont elle est issue : déplacez, tournez ou mettez à l'échelle le contour et la hachure suit ; remodelez-le avec une poignée et la hachure est recalculée. Le lien prend fin lorsque le contour ne se referme plus, lorsque vous remodelez la hachure elle-même à la main, ou lorsque vous l'ajustez, et la ligne de commande l'indique. Rien n'est perdu : hachurez de nouveau la zone pour la relier.

## Une hachure qui reste liée à son contour

Une hachure créée avec `HATCH` retient ce qui la délimite. Déplacez, tournez ou mettez à l'échelle le contour, et la hachure et son motif suivent. Faites glisser une poignée pour remodeler le contour, et la hachure est recalculée. Déplacez la hachure seule, et son contour suit aussi, comme une forme remplie dans un logiciel de dessin.

Le lien prend fin, et la ligne de commande l'indique, si le contour ne se referme plus ou si vous remodelez la hachure à la main. La hachure elle-même reste. Saisissez `AS` pendant la hachure pour créer des hachures indépendantes. Copiez une hachure avec son contour, et la copie a son propre lien.

`HATCHEDIT` (`HE`) modifie le motif, l'échelle, l'angle et l'origine d'une hachure, et la relie à un contour ou met fin au lien. Le lien est enregistré dans les fichiers DWG et DXF 2000. Un fichier DXF R12 n'a pas d'objet hachure, et les liens créés dans d'autres logiciels ne sont pas lus : utilisez `HATCHEDIT` et Relier pour ceux-là.

Une hachure qui n'a plus de contour (le contour a été effacé, ou le fichier est arrivé sans lui) peut le retrouver : `HATCHGENERATEBOUNDARY` (`HGB`) trace une polyligne fermée autour de chaque boucle de la hachure et, si vous répondez Oui, relie la hachure à elles.

**Poignées sur une hachure.** Sélectionnez une hachure : elle affiche une poignée sur chaque angle de son contour et une sur l'origine de son motif. Faites glisser un angle pour remodeler une hachure non liée. Sur une hachure liée, la poignée d'angle remodèle les objets qui la délimitent (une extrémité de ligne, un sommet de polyligne) et la hachure suit ; un angle qui n'est l'angle d'aucun objet de contour (un morceau de cercle) met fin au lien. Faites glisser la poignée d'origine pour faire glisser le motif. Une hachure à des centaines d'angles n'affiche que la poignée d'origine.

## Une forme avec son propre remplissage

{{cmd:SHAPEFILL}}, ou l'option Remplissage de {{cmd:RECTANG}} et {{cmd:PLINE}}, donne à une forme fermée son propre remplissage : une hachure liée à elle, que l'on ne peut pas dissocier par accident. Sélectionner l'une sélectionne les deux ; déplacer, étirer et effacer agissent sur les deux. C'est la même hachure liée que ci-dessus, de sorte que le fichier est une polyligne et une hachure que n'importe quel logiciel peut ouvrir.

## Un remplissage en dégradé

`GRADIENT` (`GD`) remplit une zone d'un dégradé au lieu d'un motif : les mêmes désignations que `HATCH`, après qu'il demande le type (linéaire, cylindrique, sphérique, hémisphérique, courbe, et chacun de ces types inversé), une couleur avec une teinte ou deux couleurs, l'angle, et centré ou non. Dans `HATCH`, l'option `G` fait la même chose. `HATCHEDIT` `G`, ou {{ui:Propriétés}} sous Dégradé, modifie un dégradé ou transforme n'importe quelle hachure en dégradé.

Un dégradé s'affiche à l'écran et dans les tracés. Enregistré en DWG 2004 ou plus récent, il est reconnu par les autres logiciels comme une vraie hachure en dégradé. Le DXF 2004 et plus récent le conserve aussi. Le DXF 2000 et le DWG 2000 n'ont pas de dégradé : CadCraft le conserve pour lui-même, et les autres logiciels voient un remplissage plein de la première couleur.

## Couper une hachure

`TRIM` coupe une hachure comme n'importe quel autre objet. Cliquez sur la hachure du côté de l'arête de coupe que vous voulez supprimer : les arêtes divisent la zone hachurée, et ce morceau disparaît. En mode Rapide, chaque objet est une arête de coupe ; choisissez d'abord les arêtes (option `T`) lorsqu'il y en a beaucoup. Une hachure coupée n'est plus liée à son contour, car elle ne le remplit plus.

### Découper une forme polygonale dans une hachure

1. Hachurez une zone.
2. Dessinez la forme de coupe comme une polyligne fermée : saisissez `PL`, cliquez sur les angles, puis saisissez `C` pour la fermer. Elle peut se trouver à l'intérieur de la hachure ou traverser son contour.
3. Saisissez `TR` et appuyez sur {{key:Enter}}.
4. Cliquez sur une ligne de hachure **à l'intérieur** du polygone pour retirer cette partie et laisser un trou. Cliquez sur une ligne de hachure **à l'extérieur** du polygone pour ne garder que ce qui est à l'intérieur.
5. Appuyez sur {{key:Enter}}. Vous pouvez ensuite effacer le polygone ; la hachure garde sa nouvelle forme.

Si d'autres lignes croisent la même zone et la coupent aussi, saisissez d'abord `T` et ne choisissez que le polygone comme arête de coupe.
