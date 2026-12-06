---
title: Régler la taille des cotes, les décimales et l'échelle
summary: Choisir la hauteur du texte, la taille des flèches, les décimales et l'échelle globale des nouvelles cotes, modifier les cotes existantes, et comprendre le fonctionnement des styles de cote dans CadCraft.
keywords: style de cote, dimension style, dimstyle, dimscale, dimtxt, dimasz, dimdec, dimgap, dimexe, dimexo, échelle globale, overall scale, décimales, decimals, taille de flèche, arrow size, échelle d'annotation, annotation scale, dimtextunit, unités dans le texte, units in the text, mm, cm, m, km, millimètres, millimeters, mètres, meters, dimlfac, dimpost
from: 4bff20b9
---

## Ce que vous allez apprendre

Quelle taille ont le texte et les flèches des cotes, comment les régler pour un dessin tracé au 1:50 ou au 1:100, et comment modifier les cotes que vous avez déjà créées.

## Fonctionnement des tailles de cotes

Chaque cote porte son propre jeu de dimensions : hauteur du texte, taille des flèches, décimales, espace autour du texte, prolongement des lignes d'attache au-delà de la ligne de cote, et distance à laquelle elles commencent par rapport à l'objet. Les valeurs par défaut sont proches du style ISO courant :

| Réglage | Valeur par défaut | Commande |
|---|---|---|
| Hauteur du texte | 2.5 | {{cmd:DIMTXT}} |
| Taille de flèche | 2.5 | {{cmd:DIMASZ}} |
| Décimales | 2 (zéros de fin supprimés) | {{cmd:DIMDEC}} |
| Espace autour du texte | 0.625 | {{cmd:DIMGAP}} |
| Prolongement au-delà de la ligne de cote | 1.25 | {{cmd:DIMEXE}} |
| Décalage par rapport à l'objet | 0.625 | {{cmd:DIMEXO}} |
| Lignes d'attache à longueur fixe | désactivé, 1 | {{cmd:DIMFXLON}}, {{cmd:DIMFXL}} |
| Échelle globale | 1 | {{cmd:DIMSCALE}} |

**Lignes d'attache à longueur fixe.** Activées, chaque ligne d'attache a la même longueur, comptée depuis la ligne de cote en remontant vers l'objet, au lieu de commencer au décalage. La partie qui dépasse la ligne de cote ({{cmd:DIMEXE}}) s'y ajoute, la longueur est multipliée par l'échelle globale, et une ligne ne dépasse jamais l'objet auquel elle appartient. Cela s'applique aux cotes linéaires, alignées, angulaires et aux cotes de longueur d'arc. Réglez-les dans un style de cote (la section Lignes de {{cmd:DIMSTYLE}}), pour une seule cote dans {{ui:Propriétés}} ({{ui:Lignes d'attache à longueur fixe}} et {{ui:Longueur des lignes d'attache}}), ou pour les nouvelles cotes avec {{cmd:DIMFXLON}} et {{cmd:DIMFXL}}. Les fichiers DWG les conservent sous forme de variables de style de cote DIMFXLON et DIMFXL (et de surcharges sur une cote) ; les fichiers DXF les conservent de la même façon. Les DWG 2000 et les DXF R12 n'ont pas de place pour ces deux réglages dans un enregistrement de style ; là, les cotes qui utilisent le style les portent elles-mêmes.

Chaque taille est multipliée par l'**échelle globale**. Réglez les tailles comme vous les voulez sur papier (texte de 2.5 mm), et réglez l'échelle globale sur l'échelle de tracé (50 pour 1:50). Le texte mesure alors 2.5 × 50 = 125 unités de dessin de haut, et il s'imprime à 2.5 mm.

:::note
Les styles de cote nommés se gèrent avec {{cmd:DIMSTYLE}} : voir la section ci-dessous. Chaque cote conserve aussi les réglages avec lesquels elle a été créée, de sorte que vous pouvez toujours modifier une seule cote dans {{ui:Propriétés}}.
:::

## Régler les tailles des nouvelles cotes

Les deux méthodes ci-dessous ne modifient que les cotes que vous créerez ensuite.

### Dans le panneau Réglages actuels

1. Appuyez sur {{key:Esc}} pour que rien ne soit sélectionné. Sur l'onglet {{ui:Modèle}}, le panneau de droite affiche {{ui:Réglages actuels}}.
2. Faites défiler le panneau jusqu'à {{ui:Nouvelles cotes}}, après les lignes de calque, de couleur, d'unités et {{ui:Calque 0}} (sur un petit écran, il commence sous le bord inférieur). Cliquez dans {{ui:Échelle globale}}, saisissez `50` et appuyez sur {{key:Enter}}.
3. Réglez {{ui:Hauteur du texte}}, {{ui:Taille de flèche}} et {{ui:Décimales}} de la même façon si vous voulez d'autres valeurs.

La barre d'état confirme chacun, par exemple « Échelle globale pour les nouvelles cotes : 50 ».

### À la ligne de commande

1. Saisissez `DIMSCALE` et appuyez sur {{key:Enter}}.
2. À `Enter new value for DIMSCALE <1>`, saisissez `50` et appuyez sur {{key:Enter}}.

L'historique confirme « DIMSCALE = 50. Les nouvelles cotes l'utilisent ; sélectionnez les existantes pour modifier les leurs. » {{cmd:DIMTXT}}, {{cmd:DIMASZ}}, {{cmd:DIMDEC}}, {{cmd:DIMGAP}}, {{cmd:DIMEXE}} et {{cmd:DIMEXO}} fonctionnent de la même façon. Appuyez sur {{key:Enter}} à l'invite pour garder la valeur actuelle.

### Pieds et pouces dans les cotes

Les nouvelles cotes utilisent le format de longueur du dessin : réglez-le avec {{ui:Format de longueur}} dans {{ui:Réglages actuels}} ou avec {{cmd:UNITS}} (voir [Pieds et pouces](topic:units-papers-scales#feet-and-inches-and-fractions)), et la cote suivante affiche `12'-6 1/2"`. {{cmd:DIMLUNIT}} règle seulement le format des cotes (2 décimal, 3 ingénieur, 4 architectural, 5 fractionnaire). Pour une cote déjà créée, sélectionnez-la et choisissez {{ui:Format}} dans {{ui:Propriétés}} ; avec un format fractionnaire, sa zone {{ui:Fraction}} prend la puissance de deux (4 = 1/16).

## Cotes en mm, cm, m ou km

Une cote mesure en unités de dessin. Elle peut écrire cette longueur en millimètres, centimètres, mètres ou kilomètres, avec l'unité après le nombre : un mur de 1250 mm s'affiche `1250 mm`, `125 cm`, `1.25 m` ou `0.00125 km`.

1. Réglez d'abord les {{ui:Unités}} du dessin dans {{ui:Réglages actuels}} (voir [Unités, formats de papier et échelles](topic:units-papers-scales#drawing-units)), afin que CadCraft sache ce que vaut une unité de dessin. Un dessin sans unités est lu en millimètres, et {{cmd:DIMTEXTUNIT}} l'indique.
2. Pour les nouvelles cotes : appuyez sur {{key:Esc}} pour que rien ne soit sélectionné, puis, sous {{ui:Nouvelles cotes}}, choisissez {{ui:Unités dans le texte}} : {{ui:Unités du dessin}}, `mm`, `cm`, `m` ou `km`.
3. Pour les cotes déjà créées : sélectionnez-les, puis dans {{ui:Propriétés}} › {{ui:Unités principales}}, choisissez {{ui:Unités dans le texte}}.

Ou saisissez {{cmd:DIMTEXTUNIT}} (`DTU`) et répondez `D`, `MM`, `CM`, `M` ou `KM` : avec des cotes sélectionnées, elle les modifie (une étape d'annulation) ; sans sélection, elle règle les nouvelles cotes.

{{ui:Décimales}} ({{cmd:DIMDEC}}) règle toujours le nombre de décimales affichées : avec des mètres et 3 décimales, 1234 mm s'affiche `1.234 m`. Le texte est écrit comme un nombre décimal. Sur une feuille, les cotes se mesurent dans l'unité de papier de la feuille (millimètres ou pouces).

Un DWG ou un DXF enregistré conserve le choix sous forme d'échelle de mesure de la cote (DIMLFAC) et d'un suffixe (DIMPOST, ` m`), afin que les autres logiciels affichent le même texte. Si vous modifiez ensuite les {{ui:Unités}} du dessin, les cotes écrites en mm, cm, m ou km sont recalculées, de sorte qu'elles continuent d'indiquer la bonne longueur. {{ui:Réglé à la main (échelle ou suffixe)}} signifie que l'{{ui:Échelle de mesure}} ou le suffixe de la cote a été réglé autrement ; choisissez une unité pour les remplacer.

## Modifier des cotes déjà créées

1. Cliquez sur une cote. Le titre du panneau de droite indique {{ui:Cote}}.
2. Les réglages sont répartis en sections ; faites défiler le panneau pour atteindre les suivantes :
   - {{ui:Général}} : {{ui:Style de cote}}
   - {{ui:Géométrie}} : {{ui:Type}} et {{ui:Mesure}} (lecture seule)
   - {{ui:Texte}} : {{ui:Texte de remplacement}} et {{ui:Hauteur du texte}}
   - {{ui:Lignes et flèches}} : {{ui:Taille de flèche}}
   - Ajustement : {{ui:Échelle globale}}
   - {{ui:Unités principales}} : {{ui:Décimales}}
3. Saisissez une nouvelle valeur et appuyez sur {{key:Enter}}.

La cote se redessine immédiatement. Pour les cotes angulaires, {{ui:Décimales (°)}} règle les décimales de l'angle.

:::note
Avec plusieurs cotes sélectionnées, le panneau affiche les lignes qu'elles ont en commun ; une valeur qui diffère entre elles s'affiche {{ui:Variable}}. Une valeur que vous saisissez modifie chaque cote sélectionnée en une seule étape : un seul {{key:Mod+Z}} les remet toutes en place.
:::

## Cotes provenant de dessins ouverts

Une cote provenant d'un DWG ou d'un DXF ouvert est affichée exactement comme l'autre logiciel l'a dessinée. Son panneau indique « Shown as the program that made it drew it. Change it and CadCraft draws it again in its own style. » (affichée comme le logiciel qui l'a créée l'a dessinée ; si vous la modifiez, CadCraft la redessine dans son propre style). Dès que vous modifiez une valeur, déplacez une poignée ou la cote elle-même, CadCraft la redessine avec ses propres flèches et sa propre police, en utilisant les tailles qu'il a lues dans le fichier.

Certaines cotes ne peuvent être lues que telles qu'elles ont été dessinées, sans être des cotes modifiables ; le panneau affiche alors « Drawn from » (dessinée à partir de) et un nom de bloc, et la boîte « À propos de ce fichier » les compte.

## Erreurs fréquentes

- **Modifier DIMSCALE n'a rien changé à l'écran.** Le réglage vaut pour les nouvelles cotes. Sélectionnez les cotes existantes et modifiez {{ui:Échelle globale}} dans le panneau.
- **Les décimales affichent moins de chiffres que prévu.** Les zéros de fin sont supprimés : avec 2 décimales, on voit `1250` et `1250.5`, et non `1250.00`.
- **Le texte a la bonne hauteur sur le papier dans une fenêtre, mais pas dans un tracé du modèle.** L'échelle globale doit correspondre à l'échelle de tracé. Tracer à {{ui:Ajuster au papier}} donne une échelle inhabituelle ; choisissez une échelle normalisée dans la boîte de tracé.
- **Des unités telles que mm ou m dans le texte.** Choisissez {{ui:Unités dans le texte}} (voir [Cotes en mm, cm, m ou km](topic:dimension-settings#dimensions-in-mm-cm-m-or-km)). Pour tout autre mot après le nombre, saisissez-le dans une surcharge : `<> TYP.`.

## Styles de cote nommés

Saisissez `DIMSTYLE` (`D`) pour ouvrir le {{ui:Gestionnaire de styles de cote}}. Il liste les styles du dessin, le nombre de cotes qui utilisent chacun, et celui qui est courant. **Standard** est toujours présent.

- {{ui:Définir l'actuel}} : les nouvelles cotes utilisent les réglages de ce style et portent son nom.
- {{ui:Nouveau…}} : un nouveau style, qui commence comme une copie de celui que vous choisissez.
- {{ui:Modifier…}} : les mêmes champs que la section cote de {{ui:Propriétés}} (lignes et flèches, texte, ajustement, unités, unités secondaires, tolérances). Appuyez sur {{ui:OK}} : le style change, **et chaque cote qui l'utilise change avec lui**, réglage par réglage. Un réglage que vous avez modifié sur une seule cote reste tel quel, sauf si le style modifie ce réglage.
- {{ui:Renommer…}} et {{ui:Supprimer}} : Standard ne peut être ni renommé ni supprimé, pas plus que le style courant ou un style utilisé par des cotes.
- {{ui:Comparer…}} : ce qui diffère entre deux styles.
- {{ui:Appliquer à la sélection}} : sélectionnez d'abord les cotes ; elles prennent les réglages du style et son nom.

`-DIMSTYLE` fait la même chose à la ligne de commande : `Restore`, `Save` (les réglages courants, y compris ce que vous avez saisi avec {{cmd:DIMTXT}} et les autres, sous un nom), `Delete`, `Apply`, `Compare`, `reName`, `List`.

Les styles sont enregistrés dans un DWG ou un DXF (sa table de styles de cote) et lus depuis les fichiers que vous ouvrez. Le style *courant* n'est pas enregistré : un dessin s'ouvre avec Standard courant. Standard conserve ses propres réglages lorsqu'un autre style est courant.

## Modifier le texte et les lignes d'attache des cotes

{{cmd:DIMEDIT}} (`DED`) agit sur les cotes que vous sélectionnez : **Accueil** remet le texte là où le style le place, **Nouveau** saisit un autre texte (`<>` représente la mesure), **Rotation** tourne le texte, **Oblique** incline les lignes d'attache des cotes linéaires et alignées selon un angle que vous saisissez (appuyez sur {{key:Enter}} pour aucun). {{cmd:DIMTEDIT}} déplace le texte à **Gauche**, **Droite** ou au **Centre** de la ligne de cote, ou le tourne (**Angle**), ou le renvoie à l'**Accueil**. Le texte se trouve toujours sur la ligne de cote : il ne peut pas être glissé à une position libre.
