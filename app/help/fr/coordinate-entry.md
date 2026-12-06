---
title: Saisie des coordonnées et des distances
summary: Toutes les façons de saisir un point, une distance, un angle ou un nombre à la ligne de commande de CadCraft, avec des exemples.
keywords: saisie dynamique, dynamic input, dyn, f12, tab, coordonnées, coordinates, absolues, absolute, relatives, relative, polaire, polar, @, distance directe, direct distance, angle, degrés, degrees, dernier point, last point, lastpoint, saisie des points, typing points, saisie, input, arithmétique, arithmetic, calcul, calculation, calculatrice, calculator, cal, plus, fraction, expression, expression
from: 22f6d5b0
---

## Points

Lorsque l'invite demande un point, saisissez l'une de ces formes et appuyez sur {{key:Enter}} :

| Vous saisissez | Signification | Exemple |
|---|---|---|
| `x,y` | Absolu : mesuré depuis l'origine 0,0 | `2500,1200` |
| `#x,y` | Également absolu (accepté par habitude) | `#2500,1200` |
| `@dx,dy` | Relatif : à droite et en haut à partir du dernier point | `@600,0` |
| `@d<a` | Polaire relatif : distance et angle à partir du dernier point | `@1500<45` |
| `d<a` | Polaire absolu : distance et angle à partir de l'origine | `3000<90` |
| un nombre seul | Distance directe : à cette distance du point de base, vers le réticule | `1200` |
| `*x,y`, `@*dx,dy` | Coordonnées universelles lorsqu'un SCU est défini | `*0,0` |

Lorsqu'un SCU est défini ({{cmd:UCS}}), `x,y`, `@dx,dy` et l'angle de `d<a` sont mesurés le long des axes du SCU. Voir [Tourner la vue et utiliser vos propres coordonnées](topic:ucs-and-turned-view).

Vous pouvez aussi cliquer dans le dessin : les accrochages aux objets et Ortho s'appliquent aux clics.

Règles :

- Une virgule sépare X de Y. Les décimales utilisent un point : `1250.75,300`.
- Les valeurs négatives vont à gauche et vers le bas : `@-600,0`.
- Ne saisissez pas d'espaces : {{key:Space}} valide la ligne, comme {{key:Enter}}.
- Les nombres peuvent utiliser des exposants : `1e3` vaut 1000.
- Aucune unité n'est saisie, et aucune notation pieds et pouces. Saisissez des nombres simples, dans les unités du dessin.

## Le dernier point

`@` compte à partir du **dernier point que vous avez donné à n'importe quelle invite de point**, dans n'importe quelle commande : un clic, un accrochage ou un point saisi. Il est mémorisé entre les commandes, de sorte que vous pouvez commencer une nouvelle ligne à `@0,500` de l'endroit où la précédente s'est terminée. Avant que vous ayez donné un point, `@` compte à partir de 0,0.

Quelques cas où cela compte :

- Dans {{cmd:COPY}}, après la première copie, le dernier point est celui de cette copie. `@600,0` deux fois place les copies à 600 et 1200 de l'original.
- Après avoir placé une cote, le dernier point est l'endroit où vous avez placé la ligne de cote, et non l'extrémité de la cote.

En cas de doute, utilisez un point absolu, un accrochage ou une distance directe.

## Saisie de distance directe

Un nombre seul est une distance à partir du **point de base** de la commande (le point d'où part l'élastique), vers le réticule :

1. Déplacez le réticule dans la direction voulue.
2. Saisissez la distance et appuyez sur {{key:Enter}}.

Avec {{ui:Ortho}} activé, la direction s'aligne à l'horizontale ou à la verticale, ce qui en fait la façon la plus rapide de dessiner des murs d'équerre. S'il n'y a pas de point de base, ou si le réticule se trouve exactement dessus, le nombre est refusé avec « Point or option keyword required. » (point ou mot-clé d'option requis).

## Angles

- En degrés, sous forme de nombre simple : `30`, `-45`, `112.5`.
- Mesurés dans le sens antihoraire à partir de la direction X positive (vers la droite) : 0 est à droite, 90 en haut, 180 à gauche, 270 ou -90 en bas.
- Lorsqu'un angle est demandé (rotation, angle de texte), vous pouvez aussi cliquer : l'angle est mesuré du point de base jusqu'au clic. Avant qu'un point de base existe, le premier clic le définit, et l'invite demande un second point.

## Distances

Lorsqu'une distance est demandée (rayon, décalage, hauteur de texte, facteur d'échelle) :

- saisissez un nombre positif (dans un dessin en pieds et pouces, aussi `12'6"` ou `6-1/2` : voir [Pieds et pouces](topic:units-papers-scales#feet-and-inches-and-fractions)), ou
- cliquez un point : la distance depuis le point de base de la commande jusqu'à ce point, ou
- cliquez deux points lorsqu'il n'y a pas de point de base : l'invite devient `Specify second point`.

« Requires a positive number or two points. » signifie que la valeur n'était pas un nombre, ou qu'elle était négative.

## Calcul dans une valeur saisie

Partout où une longueur, une coordonnée, un angle ou un nombre est saisi (la ligne de commande, la saisie dynamique, les zones des Propriétés et des boîtes de dialogue), vous pouvez saisir un calcul avec `+`, `-`, `*`, `/` et des parenthèses, au lieu de le faire d'abord :

| Saisissez | Donne |
|---|---|
| `4+7/16` | 4.4375 |
| `12'6"+3/4"` | 12'-6 3/4" (dans un dessin en pieds et pouces) |
| `(24'-0")/3` | 8'-0" |
| `2*450mm` | 900 mm, dans les unités du dessin (lorsque ses unités sont réglées) |
| `@4+7/16,0` | un point à 4.4375 à droite du dernier |
| `360/7` | un angle de 51.43 degrés |

- Un tiret écrit dans une longueur en fait toujours partie : `4-7/16` vaut 4 7/16 et `24'-6"` vaut 24 pieds 6 pouces. Pour soustraire après une marque de pied, terminez d'abord la longueur, `24'-0"-6"`, ou mettez le calcul entre parenthèses avec des espaces autour du tiret, `(24' - 6")` (à l'intérieur des parenthèses, un espace reste un espace ; ailleurs, il équivaut à {{key:Enter}}).
- Un nombre simple ajouté à une longueur est exprimé en unités du dessin ; multiplier ou diviser par un nombre met la longueur à l'échelle. Deux longueurs multipliées donnent une aire, donc `2'*3'` est refusé.
- `abs`, `round`, `ceil` et `floor` fonctionnent aussi : `round(10/3)`.
- Un calcul qui ne peut pas être lu est refusé, avec l'indication de l'endroit où il a échoué, par exemple « The calculation ends too soon (character 3): a value is missing. » (le calcul se termine trop tôt, caractère 3 : une valeur manque). Rien n'est jamais lu comme 0. {{cmd:CAL}} affiche la valeur d'un calcul.

## Saisie dynamique

{{ui:Dyn}} ({{key:F12}}, dans la barre d'état) place les valeurs à côté du réticule pendant qu'une commande demande un point.

- Sans point de base (le premier point d'une ligne), les deux champs sont **X** et **Y**.
- Ensuite, ce sont la **distance** et l'**angle** à partir du dernier point.

La saisie passe toujours par la ligne de commande ; le champ à côté du réticule l'affiche, et l'élastique la suit.

1. Saisissez une valeur : elle va dans le champ en surbrillance.
2. Appuyez sur {{key:Tab}} (ou saisissez une virgule après X). La valeur est verrouillée (affichée en gras) et le champ suivant est mis en surbrillance. Une distance verrouillée garde l'élastique à cette longueur pendant que vous visez à la souris.
3. Saisissez la seconde valeur, ou visez simplement, puis appuyez sur {{key:Enter}}. `50`, {{key:Tab}}, `90`, {{key:Enter}} trace 50 vers le haut à partir du dernier point.

Appuyer sur {{key:Enter}} après une seule valeur, sans {{key:Tab}}, fonctionne comme la saisie de distance directe. Les pieds et pouces fonctionnent aussi dans les champs (`12'6"`). Les invites de distance et d'angle (rayon d'un cercle, rotation) affichent elles aussi leur valeur à côté du réticule.

## Options et valeurs par défaut

- Les options apparaissent entre crochets. Saisissez les majuscules d'une option (`D` pour `[Diameter]`, `CL` pour `CLose`) et appuyez sur {{key:Enter}}. Les débuts plus longs du mot fonctionnent aussi (`DIA`).
- Une valeur par défaut apparaît entre chevrons, comme `<500>`. Appuyez sur {{key:Enter}}, ou faites un clic droit, pour l'utiliser.

## Une virgule décimale

Lorsque `2,5` doit signifier deux et demi, vous pouvez activer {{ui:Virgule décimale saisie}} dans {{ui:Paramètres}} (elle est désactivée au départ, et ne change que ce que vous saisissez : les scripts, LISP et fichiers de commandes utilisent toujours la forme avec point). Alors :

- À une invite de distance, de nombre ou d'angle, et dans une zone de curseur (saisie dynamique), la virgule est un séparateur décimal : `2,5` vaut 2.5, `22,5` vaut 22.5.
- À une invite de point, séparez x et y par un point-virgule : `2,5;3,5` est le point (2.5, 3.5), et `@1,5;2` se déplace de 1.5 à droite et de 2 vers le haut. `2,5<90` reste une distance et un angle (2.5 à 90 degrés).
- Dans les zones du curseur, appuyez sur {{key:Tab}} pour passer de la zone X à la zone Y (ou de la zone de distance à la zone d'angle) ; la virgule ne fait plus sauter à la zone suivante.
- Lorsque les zones du curseur sont désactivées (F12), une virgule seule sans point-virgule reste x,y : `10,20` est le point (10, 20). Lorsqu'elles sont activées, un `2,5` seul est la valeur de la zone où vous êtes ; saisissez donc les points sous la forme `2;3`.

## Autres dispositions de clavier et pavé numérique

Les noms de commandes, les noms courts et les lettres d'options sont en lettres latines. Avec une disposition grecque, cyrillique (russe, ukrainien, biélorusse, serbe, macédonien, bulgare), hébraïque, arabe, persane, thaïe ou coréenne active, vous n'avez pas besoin de changer de disposition : lorsque le mot saisi n'est pas une commande, un nom court ou une option tel qu'il est, CadCraft le lit d'après les touches pressées. La touche marquée `L` sur un clavier latin lance toujours `LINE`, et la touche `C` répond toujours `Close`, quelle que soit la lettre que la disposition y place. La liste des commandes correspondantes au-dessus de la ligne de commande suit la même règle. Le texte que vous saisissez là où une commande demande du texte (le contenu de {{cmd:TEXT}}, un nom) n'est jamais modifié.

Sur les dispositions dont la touche décimale du pavé numérique donne une virgule, cette touche saisit un point dans la ligne de commande et dans les zones de nombres, de sorte que `12.5` peut être saisi sur le pavé. La touche virgule du clavier principal sépare toujours `x,y`.

Les deux options peuvent être désactivées dans {{ui:Paramètres}} : {{ui:Commandes avec une disposition de clavier non latine}} et {{ui:Touche décimale du pavé numérique}}.

## L'affichage des coordonnées

La barre d'état affiche le X et le Y du réticule (dans le SCU lorsqu'il est défini), après les accrochages et Ortho. Lorsqu'une commande a un point de base, elle ajoute `Δ` avec la distance et l'angle à partir de ce point, par exemple `Δ 1500 < 30°` : les nombres que vous saisiriez sous la forme `@1500<30`.

Utilisez {{cmd:ID}} pour afficher les coordonnées d'un point, et {{cmd:DIST}} pour mesurer entre deux points.
