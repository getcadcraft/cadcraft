---
title: Attributs de bloc
summary: Voir et modifier les valeurs portées par une référence de bloc, comme un numéro d'élément ou un fabricant, et les conserver lorsque vous enregistrez une copie.
keywords: eattedit, attedit, ddatte, battman, attsync, refedit, refclose, cartouche, title block, modifier sur place, edit in place, éditeur d'attributs, attribute editor, attdef, définir un attribut, define attribute, bedit, éditeur de blocs, block editor, bclose, attribut, attributs, attribute, attributes, attdef, attrib, étiquette, tag, numéro d'élément, item number, valeur, value, invisible, constant, bloc, block, propriétés, properties, liste, list, étiquette d'équipement, equipment tag
from: dad6d2e0
---

## Ce que sont les attributs

Un attribut est une valeur nommée qui accompagne une référence de bloc : le numéro d'élément d'une étiquette d'équipement, le nom d'une pièce, la résistance au feu d'une porte. La définition du bloc indique les attributs qu'il possède (chacun a une **étiquette**, une **invite**, une **valeur par défaut** et un emplacement, une taille et un angle pour son texte). Chaque référence au bloc porte ses propres valeurs.

Certains attributs sont **invisibles** : ils contiennent des données, comme un fabricant ou un numéro de modèle, mais ne sont jamais dessinés. D'autres sont **constants** : ils sont identiques pour chaque référence, fixés par le bloc.

## D'où viennent les attributs

- Les blocs des fichiers DWG et DXF que vous ouvrez conservent leurs attributs, avec les valeurs de chaque référence.
- Les blocs que vous importez avec {{cmd:INSERT}} et l'option {{ui:Fichier}} conservent les leurs. Voir [Insérer depuis un fichier ou la bibliothèque](topic:insert-from-file-and-library).
- Les éléments de bibliothèque arrivent comme des blocs avec attributs : un numéro d'élément visible, et les données de l'élément, invisibles.

- Les blocs que vous créez vous-même : définissez d'abord les attributs avec {{cmd:ATTDEF}} (ci-dessous), puis sélectionnez-les avec les autres objets lorsque vous créez le bloc.

## Définir des attributs pour vos propres blocs

1. Dessinez les lignes du bloc, par exemple une étiquette de pièce.
2. Choisissez {{ui:Blocs}} › {{ui:Plus}} › {{ui:Définir un attribut}}, ou saisissez `ATT` et appuyez sur {{key:Enter}}.
3. L'historique affiche les modes (`Invisible=No Constant=No Preset=No`). Saisissez `I`, `C` ou `P` pour en changer un, et appuyez sur {{key:Enter}} lorsqu'ils sont corrects. Les valeurs invisibles sont conservées mais ne sont pas dessinées ; une valeur constante a la même valeur dans chaque référence ; une valeur prédéfinie n'est pas demandée lorsque vous insérez le bloc.
4. Saisissez l'étiquette (par exemple `ROOM_NO` : en majuscules, sans espaces), l'invite (`Room number`) et une valeur par défaut (`101`).
5. Cliquez à l'endroit où va la valeur, puis indiquez la hauteur et la rotation. L'étiquette apparaît sur le dessin.
6. Créez le bloc avec {{cmd:BLOCK}}, en sélectionnant ensemble les lignes et les définitions d'attributs. La référence qui les remplace reçoit les valeurs par défaut ; chaque nouvelle {{cmd:INSERT}} les demande.

Une définition d'attribut sélectionnée affiche son {{ui:Étiquette}}, son {{ui:Invite}}, sa {{ui:Valeur par défaut}} et ses modes dans {{ui:Propriétés}}.

## Modifier un bloc : l'éditeur de blocs

{{ui:Blocs}} › {{ui:Plus}} › {{ui:Modifier le bloc}} ({{cmd:BEDIT}}, `BE`) ouvre un bloc à part : saisissez son nom (ou sélectionnez d'abord une référence). Une barre en haut indique le bloc que vous modifiez. Dessinez, effacez et modifiez ses objets avec les commandes habituelles, et ajoutez ou modifiez les définitions d'attributs. Cliquez ensuite sur {{ui:Enregistrer le bloc}} (ou saisissez {{cmd:BCLOSE}} puis `S`) : chaque référence affiche la modification, et un seul {{key:Mod+Z}} annule le tout. {{ui:Abandonner les modifications}} (`BCLOSE`, `D`) laisse le bloc tel qu'il était.

Lorsque vous avez ajouté, retiré ou modifié des définitions d'attributs, l'enregistrement met aussi toutes les références en accord : les valeurs que vous avez saisies sont conservées, un nouvel attribut reçoit sa valeur par défaut, un attribut retiré disparaît, et chaque attribut revient à l'endroit où la définition le place. L'historique indique combien de références ont été mises à jour.

## Modifier un cartouche sur place (REFEDIT)

Un cartouche sur une feuille se trouve souvent à l'intérieur d'un bloc. Pour en modifier les lignes ou les textes sans quitter la feuille :

1. Sélectionnez le cartouche, puis {{ui:Blocs}} › {{ui:Plus}} › {{ui:Modifier sur place}} (ou saisissez {{cmd:REFEDIT}}).
2. Son contenu devient des objets ordinaires à leur place ; le reste ne peut pas être modifié et est estompé, sauf si vous choisissez de l'afficher ou de le masquer ({{cmd:EDITFADE}}, ou les boutons de la barre).
3. Modifiez, effacez ou dessinez : les nouveaux objets font partie du bloc.
4. Cliquez sur {{ui:Enregistrer le bloc}} dans la barre en haut (ou saisissez {{cmd:REFCLOSE}} puis `S`). Chaque référence affiche la modification, et un seul {{key:Mod+Z}} annule toute la modification. {{ui:Abandonner}} laisse le bloc tel qu'il était.

Un dessin lié, un bloc dynamique, ou une référence mise à l'échelle différemment en largeur et en hauteur ne peuvent pas être modifiés sur place : utilisez {{cmd:BEDIT}} (ou ouvrez le dessin lié).

:::note
Enregistrez ou abandonnez dans l'éditeur de blocs avant d'enregistrer le dessin : un fichier enregistré pendant que l'éditeur est ouvert contient le bloc tel qu'il était avant.
:::

## Renseigner les valeurs lors de la mise en place d'un bloc

1. Saisissez `I` et appuyez sur {{key:Enter}}, saisissez le nom du bloc et appuyez sur {{key:Enter}}.
2. Cliquez à l'endroit voulu.
3. CadCraft demande chaque valeur, par exemple `Enter Item number (ITEM) <>`. Saisissez la valeur et appuyez sur {{key:Enter}}, ou appuyez sur {{key:Enter}} pour garder la valeur par défaut affichée entre chevrons.

Les valeurs que le bloc marque comme prédéfinies, ainsi que les valeurs constantes, ne sont pas demandées. Elles prennent leur valeur par défaut.

## Voir et modifier les valeurs

1. Cliquez sur une référence de bloc.
2. Dans le panneau de droite, sous {{ui:Attributs}}, chaque étiquette a sa valeur. Les attributs invisibles affichent `hidden`.
3. Cliquez sur une valeur, saisissez la nouvelle et appuyez sur {{key:Enter}}.

Le dessin affiche tout de suite la nouvelle valeur. Chaque modification est une étape : {{key:Mod+Z}} l'annule.

**L'éditeur d'attributs.** Double-cliquez sur une référence avec attributs (ou utilisez {{cmd:EATTEDIT}}) : la boîte de dialogue {{ui:Modifier les attributs}} liste chaque étiquette avec son invite et sa valeur. Saisissez de nouvelles valeurs ; cliquez sur une ligne pour modifier la {{ui:Hauteur}}, la {{ui:Rotation}}, le {{ui:Facteur de largeur}}, la {{ui:Justification}}, le {{ui:Calque}}, la {{ui:Couleur}} et l'indicateur {{ui:Invisible}} de cet attribut, pour cette référence seulement. {{ui:Appliquer}} garde la boîte ouverte ; {{ui:OK}} applique et ferme. Chaque {{ui:Appliquer}} ou {{ui:OK}} est une étape d'annulation.

**En ligne de commande**, {{cmd:ATTEDIT}} demande chaque valeur à son tour : saisissez-en une nouvelle, ou appuyez sur {{key:Enter}} pour la garder.

## Modifier les définitions d'attributs (BATTMAN, ATTSYNC)

{{ui:Blocs}} › {{ui:Plus}} › {{ui:Gestionnaire d'attributs}} ({{cmd:BATTMAN}}) liste les attributs d'un bloc : modifiez une étiquette, une invite ou une valeur par défaut, cochez {{ui:Invisible}}, {{ui:Constant}} ou {{ui:Prédéfini}}, et déplacez-les vers le haut ou vers le bas (c'est l'ordre dans lequel les valeurs sont demandées). Avec {{ui:Mettre à jour les références (valeurs gardées)}} coché, {{ui:Appliquer}} met aussi chaque référence en accord ; une étiquette renommée conserve ses valeurs. Chaque {{ui:Appliquer}} est une étape d'annulation.

{{cmd:ATTSYNC}} remet les références en accord avec les définitions de leur bloc, à la main : `S` désigne une référence, `N` nomme un bloc, `A` traite tous les blocs. Les valeurs sont conservées.

Les valeurs des champs propres à un élément de bibliothèque (son identifiant, sa version, sa licence et son attribution) sont affichées mais ne sont pas modifiables, afin que la vérification des mises à jour continue de fonctionner. Son numéro d'élément et sa quantité restent à votre charge.

## Les lister

Sélectionnez des références et saisissez `LI` (pour {{cmd:LIST}}). L'historique affiche chaque attribut sous la forme `TAG = value`, avec `(invisible)` ou `(constant)` lorsque c'est le cas.

## Déplacer, tourner et éclater

- {{cmd:MOVE}}, {{cmd:ROTATE}}, {{cmd:SCALE}} et {{cmd:MIRROR}} conservent les valeurs ; le texte suit le bloc et reste lisible.
- {{cmd:EXPLODE}} transforme les attributs visibles en texte ordinaire, avec leurs valeurs. Les attributs invisibles sont supprimés.

## Enregistrement

Un DWG et un DXF enregistrés conservent chaque attribut : les définitions de chaque bloc (y compris les définitions invisibles, constantes et prédéfinies) et les valeurs de chaque référence. Les autres logiciels de CAO les lisent comme des attributs de bloc ordinaires.

Dans un DXF R12, une valeur de plus de 255 caractères est tronquée à 255, et l'historique l'indique.

## Erreurs fréquentes

- **Une valeur n'apparaît pas sur le dessin.** Elle est invisible, ou elle est vide. Les valeurs invisibles restent affichées dans le panneau de droite.
- **La valeur que j'ai saisie est allée dans la ligne de commande.** Cliquez d'abord dans la zone de valeur du panneau de droite.
