---
title: Coter un plan
summary: Ajouter des cotes linéaires, alignées, angulaires, de rayon et de diamètre, les enchaîner avec Continuer et Ligne de base, et remplacer le texte.
keywords: cote, dimension, dim, dimlinear, dli, dimaligned, dimangular, dimradius, dimdiameter, dimcontinue, dimbaseline, chaîne, chain, string, annoter, annotate, outil de cote, dimension tool, où, where, trouver, find, barre d'outils, toolbar, mesurer, measure, mm, cm, m, km, unités, units, poignée de texte, text grip, déplacer le texte de cote, move dimension text, dimtedit, texte angulaire, angular text, texte dans un arc, text inside arc
from: 7468323b
---

## Ce que vous allez créer

Une pièce cotée : largeur et hauteur totales, une chaîne de cotes le long d'un mur, un mur incliné, un angle arrondi et un angle.

Avant de commencer, lisez [Régler la taille des cotes](topic:dimension-settings) si votre dessin est grand : le texte des cotes mesure 2.5 unités de dessin de haut par défaut, ce qui est minuscule dans un dessin mesuré en millimètres. Pour les étapes ci-dessous, saisissez d'abord `DIMSCALE`, appuyez sur {{key:Enter}}, saisissez `50` et appuyez sur {{key:Enter}}.

## Où se trouvent les outils de cotation

Avec le style de menu CadCraft (celui avec lequel CadCraft démarre), les outils de cotation se trouvent dans la barre d'outils au-dessus du dessin, dans le groupe {{ui:Annoter}} : {{ui:Linéaire}}, {{ui:Alignée}}, {{ui:Angle}}, {{ui:Rayon}} et {{ui:Diamètre}}. Le menu {{ui:Plus}} du groupe propose {{ui:Cote en chaîne}} et {{ui:Cote de base}}. Placez le pointeur sur un bouton pour voir ce qu'il fait.

- Avec le style de menu {{ui:Dessin classique}} ou {{ui:Ruban}}, ouvrez l'onglet {{ui:Annoter}} : les outils se trouvent dans son panneau {{ui:Cotes}}. {{ui:Dessin classique}} propose aussi {{ui:Linéaire}} dans l'onglet {{ui:Accueil}}, sous {{ui:Annotation}}. Voir [Menus, touches et souris](topic:menus-keys-and-mouse).
- Ou saisissez la commande dans la ligne de commande sous le dessin, puis appuyez sur {{key:Enter}} : `DLI` (linéaire), `DAL` (alignée), `DAN` (angulaire), `DRA` (rayon), `DDI` (diamètre), `DCO` (continuer), `DBA` (ligne de base).
- Sur un écran étroit, la barre d'outils tient sur une seule ligne : balayez-la latéralement pour atteindre {{ui:Annoter}}.

Pour afficher les longueurs en millimètres, centimètres, mètres ou kilomètres, voir [Cotes en mm, cm, m ou km](topic:dimension-settings#dimensions-in-mm-cm-m-or-km).

## Dessiner quelque chose à coter

1. Saisissez `PL` et appuyez sur {{key:Enter}}.
2. Saisissez `0,0` et appuyez sur {{key:Enter}}.
3. Saisissez `@6000,0` et appuyez sur {{key:Enter}}.
4. Saisissez `@1500<60` et appuyez sur {{key:Enter}}.
5. Saisissez `@0,2700` et appuyez sur {{key:Enter}}.
6. Saisissez `@-6750,0` et appuyez sur {{key:Enter}}.
7. Saisissez `C` et appuyez sur {{key:Enter}}. Le contour se ferme.
8. Saisissez `C` et appuyez sur {{key:Enter}} pour lancer un cercle.
9. Cliquez à l'intérieur de la pièce, loin des murs, pour le centre.
10. Saisissez `600` et appuyez sur {{key:Enter}}. C'est un poteau.
11. Cliquez sur {{ui:Étendue}}.

## Linéaire : horizontale ou verticale

1. Saisissez `DLI` et appuyez sur {{key:Enter}}.
2. À `Specify first extension line origin`, accrochez-vous au coin inférieur gauche (Extrémité) et cliquez.
3. À `Specify second extension line origin`, accrochez-vous au coin inférieur droit et cliquez.
4. Déplacez le réticule sous la pièce. La cote suit, horizontale.
5. Cliquez pour placer la ligne de cote.

L'historique indique `Dimension text = 6000`.

L'endroit où vous placez la ligne détermine la direction : au-dessous ou au-dessus donne une cote horizontale, à gauche ou à droite donne une cote verticale. Pour l'imposer, saisissez `H` (horizontale), `V` (verticale) ou `R` (inclinée, puis un angle) avant de la placer.

:::tip
Appuyez sur {{key:Enter}} à la première invite au lieu de désigner un point, puis cliquez sur une ligne, un arc, un cercle ou un segment de polyligne. CadCraft prend les deux extrémités pour vous.
:::

## Continuer : une chaîne de cotes

{{cmd:DIMCONTINUE}} ({{ui:Annoter}} › {{ui:Plus}} › {{ui:Cote en chaîne}}, ou `DCO`) continue à partir de la dernière cote linéaire ou alignée que vous avez créée ; chaque nouvelle cote commence là où la précédente s'est terminée.

1. Saisissez `DLI` et appuyez sur {{key:Enter}}.
2. Saisissez `0,0` et appuyez sur {{key:Enter}} pour la première origine.
3. Saisissez `2000,0` et appuyez sur {{key:Enter}} pour la seconde origine.
4. Cliquez sous la pièce pour la placer.
5. Saisissez `DCO` et appuyez sur {{key:Enter}}.
6. Saisissez `4500,0` et appuyez sur {{key:Enter}}. Une seconde cote suit la première, sur la même ligne.
7. Accrochez-vous au coin inférieur droit et cliquez. Une troisième cote complète la chaîne.
8. Appuyez sur {{key:Enter}} pour terminer la commande.

:::note
Ici, les points sont saisis en coordonnées absolues volontairement. Un point `@` compte à partir du dernier point donné, et ce dernier point est l'endroit où vous avez placé la cote précédente, et non l'extrémité de la cote. Les points absolus, les accrochages, ou une simple distance avec {{ui:Ortho}} activé, sont plus sûrs dans une chaîne de cotes.
:::

Saisissez `U` et appuyez sur {{key:Enter}} pour annuler la dernière cote de la chaîne sans quitter la commande.

## Ligne de base : cotes empilées depuis une même ligne

{{cmd:DIMBASELINE}} ({{ui:Annoter}} › {{ui:Plus}} › {{ui:Cote de base}}, ou `DBA`) mesure chaque nouvelle cote à partir de la première origine de la dernière, et l'empile un cran plus loin.

1. Saisissez `DLI` et appuyez sur {{key:Enter}}.
2. Accrochez-vous au coin inférieur gauche et cliquez.
3. Accrochez-vous au coin supérieur gauche et cliquez.
4. Déplacez le réticule à gauche de la pièce et cliquez. Une cote verticale apparaît.
5. Saisissez `DBA` et appuyez sur {{key:Enter}}.
6. Accrochez-vous à l'extrémité haute du mur à 60 degrés (Extrémité) et cliquez. Une seconde cote verticale apparaît, un cran plus loin que la première.
7. Appuyez sur {{key:Enter}} pour terminer.

## Alignée : longueur réelle d'une ligne inclinée

1. Saisissez `DAL` et appuyez sur {{key:Enter}}.
2. Appuyez sur {{key:Enter}} pour sélectionner un objet.
3. Cliquez sur le mur à 60 degrés.
4. Éloignez-vous et cliquez pour placer.

Le texte indique 1500 : la longueur réelle, mesurée le long du mur.

## Rayon et diamètre

1. Saisissez `DRA` et appuyez sur {{key:Enter}}.
2. Cliquez sur le cercle du poteau.
3. Déplacez le réticule. La ligne de repère part du centre vers le réticule.
4. Cliquez pour placer le texte.

Le texte indique `R600`. {{cmd:DIMDIAMETER}} (`DDI`) fait de même avec un signe ⌀ et le diamètre.

## Angulaire

Ici, les murs forment une seule polyligne : on mesure donc l'angle par son sommet. (Entre deux lignes séparées, vous pouvez cliquer sur les lignes.)

1. Saisissez `DAN` et appuyez sur {{key:Enter}}.
2. À `Select arc, circle or line, or Enter for a vertex`, appuyez sur {{key:Enter}}.
3. À `Specify angle vertex`, accrochez-vous au coin inférieur droit et cliquez.
4. À `Specify first angle endpoint`, accrochez-vous au coin inférieur gauche et cliquez.
5. À `Specify second angle endpoint`, accrochez-vous à l'extrémité haute du mur à 60 degrés et cliquez.
6. Déplacez le réticule à l'intérieur de la pièce, près du coin, et cliquez.

Le texte indique `120°`, l'angle intérieur du coin. Placée de l'autre côté du coin, la cote mesure l'angle de ce côté. Cliquez sur un arc à la première invite pour coter l'angle qu'il couvre, ou sur deux lignes pour coter l'angle qui les sépare.

L'angle se place au milieu de l'arc, qui est coupé autour de lui ; lorsque l'arc est trop court, le texte passe à l'extérieur. Pour choisir, cliquez sur la cote et, dans {{ui:Propriétés}} › {{ui:Texte}}, réglez {{ui:Texte angulaire}} sur {{ui:Sur l'arc}}, {{ui:À l'extérieur de l'arc}} ou {{ui:À l'intérieur de l'arc}}. Le même réglage se trouve dans un style de cote ({{cmd:DIMSTYLE}}, {{ui:Modifier…}}).

## Déplacer le texte avec sa poignée

Chaque cote possède une poignée au milieu de son texte, en plus des poignées sur ses points.

1. Cliquez sur la cote. Des poignées bleues apparaissent sur ses points, et une sur son texte.
2. Cliquez sur la poignée du texte.
3. Cliquez à l'endroit où le texte doit aller. Les accrochages et Ortho s'appliquent.

Le texte reste où vous l'avez placé, et la cote continue de mesurer : ses lignes et son arc sont dessinés en entier sous lui. Sur une cote linéaire ou alignée, la poignée qui déplace la ligne de cote se trouve à l'extrémité de la ligne ; sur une cote angulaire, elle se trouve le long de l'arc, près de sa première extrémité.

Pour remettre le texte là où le style le place, saisissez {{cmd:DIMTEDIT}}, sélectionnez la cote et répondez `H` (Accueil). Un fichier DWG ou DXF conserve cet emplacement : le texte y est à sa place dans les autres logiciels, et CadCraft le retrouve à l'ouverture du fichier.

## Modifier le texte

Pour écrire votre propre texte, saisissez `T` et appuyez sur {{key:Enter}} avant de placer la cote, puis saisissez le texte. Dans votre texte, `<>` représente la valeur mesurée : `<> TYP.` donne `6000 TYP.`. Appuyez sur {{key:Enter}} sur une ligne vide pour garder la valeur mesurée.

Pour modifier une cote existante :

1. Cliquez dessus.
2. Dans le panneau de droite, saisissez dans {{ui:Texte}}. Laissez vide pour la valeur mesurée.
3. Appuyez sur {{key:Enter}}.

## Les cotes suivent la géométrie

Une cote retient ses points. Faites glisser l'une de ses poignées, ou déplacez, tournez ou mettez à l'échelle la cote avec les objets qu'elle mesure, et elle se remesure. Si vous étirez la géométrie sans déplacer la cote, la cote ne suit pas : elle conserve ses propres points.

## Erreurs fréquentes

- **Le texte et les flèches sont microscopiques ou énormes.** Réglez l'échelle globale : voir [Régler la taille des cotes](topic:dimension-settings).
- **« Pick a point inside the angle you want to measure. »** Le point que vous avez cliqué pour une cote angulaire se trouve sur l'un des côtés. Déplacez-le à l'intérieur de l'angle à coter.
- **Continuer est parti de la mauvaise cote.** Elle continue toujours à partir de la dernière cote linéaire ou alignée créée dans cette session. Créez d'abord (ou recréez) celle à partir de laquelle continuer.
- **La cote est sortie verticale.** Vous l'avez placée sur le côté. Saisissez `H` avant de la placer.
- **Pieds et pouces.** Réglez d'abord le format de longueur du dessin sur {{ui:Architecturales}}, ou le {{ui:Format}} d'une cote dans {{ui:Propriétés}} : voir [Pieds et pouces dans les cotes](topic:dimension-settings#feet-and-inches-in-dimensions).
- **Les nombres ne sont pas dans l'unité voulue.** Choisissez {{ui:Unités dans le texte}} : voir [Cotes en mm, cm, m ou km](topic:dimension-settings#dimensions-in-mm-cm-m-or-km).
