---
title: Créer et insérer des blocs
summary: Transformer une porte dessinée en bloc, la placer de nouveau à d'autres positions, échelles et angles, et nettoyer les blocs inutilisés.
keywords: bloc, block, bmake, insert, insérer, ddinsert, symbole, symbol, purge, purger, explode, décomposer, redefine, redéfinir, point de base, base point, référence, reference, count, compter, bcount, nomenclature, schedule, csv, attributs, attributes, extraction de données, data extraction
from: 485e52c9
---

## Ce que vous allez créer

Un symbole de porte transformé en bloc nommé `DOOR-900`, puis placé trois fois : tel quel, tourné de 90 degrés, et en symétrie.

Un bloc est un groupe nommé d'objets. Vous le dessinez une fois ; chaque endroit où vous l'utilisez est une **référence de bloc** qui pointe vers l'unique définition. La section {{ui:Blocs}} du panneau de gauche liste les blocs du dessin et le nombre d'utilisations de chacun.

## Dessiner la porte

1. Saisissez `L` et appuyez sur {{key:Enter}}.
2. Saisissez `0,0` et appuyez sur {{key:Enter}}.
3. Saisissez `@0,900` et appuyez sur {{key:Enter}}, puis appuyez à nouveau sur {{key:Enter}}. C'est le vantail de la porte.
4. Saisissez `A` et appuyez sur {{key:Enter}}.
5. Saisissez `C` et appuyez sur {{key:Enter}} pour donner d'abord le centre.
6. Saisissez `0,0` et appuyez sur {{key:Enter}} pour le centre.
7. Saisissez `900,0` et appuyez sur {{key:Enter}} pour le point de départ.
8. Saisissez `0,900` et appuyez sur {{key:Enter}} pour le point d'arrivée. C'est le débattement.
9. Cliquez sur {{ui:Étendue}}.

Les arcs vont dans le sens antihoraire, du point de départ au point d'arrivée.

## Créer le bloc

1. Saisissez `B` et appuyez sur {{key:Enter}}, ou cliquez sur {{ui:Créer}} dans le groupe Blocs.
2. À `Enter block name`, saisissez `DOOR-900` et appuyez sur {{key:Enter}}.
3. À `Specify insertion base point`, saisissez `0,0` et appuyez sur {{key:Enter}}. C'est la charnière : le point qui se pose à l'endroit où vous placez le bloc.
4. À `Select objects`, faites glisser une fenêtre autour du vantail et de l'arc.
5. Appuyez sur {{key:Enter}}.

L'historique affiche `Block "DOOR-900" made from 2 objects, and they were replaced by one reference to it.` Le panneau {{ui:Blocs}} liste DOOR-900 avec `1×` à côté : une seule référence. Cliquez sur la porte : elle se sélectionne maintenant comme un seul objet, une « Référence de bloc ».

:::tip
Vous pouvez sélectionner d'abord les objets, puis saisir `B`. CadCraft demande quand même le nom et le point de base, puis utilise votre sélection.
:::

## Insérer le bloc

1. Saisissez `I` et appuyez sur {{key:Enter}}, ou cliquez sur {{ui:Insérer}} à côté de DOOR-900 dans le panneau {{ui:Blocs}}.
2. À `Enter block name or [File/Library] <DOOR-900>`, appuyez sur {{key:Enter}}. (Le bouton {{ui:Insérer}} du panneau renseigne le nom pour vous.)
3. La porte suit le réticule. Cliquez à l'endroit où doit se trouver la charnière.

Une seconde porte apparaît.

## Insérer tourné ou mis à l'échelle

1. Saisissez `I` et appuyez sur {{key:Enter}}, puis appuyez sur {{key:Enter}} pour accepter le nom.
2. À `Specify insertion point [Scale/Rotate]`, saisissez `R` et appuyez sur {{key:Enter}}.
3. Saisissez `90` et appuyez sur {{key:Enter}}. L'aperçu tourne.
4. Cliquez pour la placer.

Saisissez `S` à la place pour régler un facteur d'échelle ; il s'applique aux deux directions. L'échelle et la rotation sont mémorisées pour la prochaine insertion. Pour mettre une porte en symétrie, insérez-la, puis utilisez {{cmd:MIRROR}} sur la référence.

## Modifier un bloc placé

Sélectionnez une référence de bloc. Dans le panneau de droite, vous pouvez modifier son {{ui:X}}, son {{ui:Y}}, son {{ui:Scale X}}, son {{ui:Scale Y}} et sa {{ui:Rotation}}. Un {{ui:Scale X}} négatif le retourne.

Pour modifier un bloc à l'endroit où il se trouve, le reste du dessin étant estompé, affiché ou masqué selon votre choix, voir [Modifier un cartouche sur place](topic:attributes#edit-a-title-block-where-it-is-refedit) et [Estomper ou masquer le reste de la feuille](topic:sheets-and-viewports#fade-or-hide-the-rest-of-the-sheet).

## Redéfinir un bloc

Pour modifier toutes les portes d'un coup, créez un bloc du même nom :

1. Dessinez la nouvelle version de la porte.
2. Saisissez `B` et appuyez sur {{key:Enter}}, puis saisissez `DOOR-900`.
3. À `Block "DOOR-900" already exists. Redefine it?`, saisissez `Y` et appuyez sur {{key:Enter}}.
4. Donnez le point de base et sélectionnez les nouveaux objets, comme précédemment.

Chaque référence à DOOR-900 affiche maintenant la nouvelle version.

Ou modifiez le bloc lui-même : {{ui:Blocs}} › {{ui:Plus}} › {{ui:Modifier le bloc}} ({{cmd:BEDIT}}) l'ouvre à part, et {{ui:Enregistrer le bloc}} le remet en place. Voir [Attributs de bloc](topic:attributes#change-a-block-the-block-editor).

## Compter les blocs et exporter une nomenclature

Saisissez {{cmd:COUNT}} (ou {{ui:Blocs}} › {{ui:Plus}} › {{ui:Compter les blocs}}), puis :

- cliquez sur une porte : chaque porte de cet espace est sélectionnée, et l'historique indique combien il y en a ici et dans tout le dessin ;
- ou appuyez sur {{key:Enter}} : l'historique liste chaque bloc avec son nombre, le plus fréquent en premier ;
- ou saisissez `E`, puis `C` pour un CSV des comptes (dans le modèle, sur les feuilles, au total), ou `A` pour une ligne par référence avec son calque, sa position, sa rotation et chaque valeur d'attribut : une nomenclature que vous pouvez ouvrir dans un tableur.

Les blocs sans nom (cotes, tableaux) et les références situées à l'intérieur d'autres blocs ne sont pas comptés. Les cellules qui commencent comme une formule (`=`, `+`, `-`, `@`) reçoivent une `'` en tête, afin qu'un tableur les affiche comme du texte.

## Quand un clic sélectionne tout un dessin

Un dessin arrivé comme un seul bloc, comme un DWG importé, se sélectionne comme un seul objet : un clic n'importe où dessus prend tout. La ligne d'état indique pourquoi (« Un bloc : ses objets se sélectionnent comme un seul. Décomposer (X) le sépare. »), et le panneau de droite affiche une note sous son titre : « Ceci est un bloc (nom) : plusieurs objets qui se sélectionnent et se déplacent ensemble. Décomposer le sépare en objets distincts. », avec un bouton {{ui:Décomposer}}. Appuyez dessus, ou saisissez {{cmd:EXPLODE}}, et un clic désigne alors un objet. C'est une étape d'annulation.

Les objets d'un groupe nommé se sélectionnent de la même façon. La ligne d'état indique combien d'objets ont été pris et dans quel groupe (« N objets sélectionnés, dans le groupe nom. UNGROUP le démonte. »), et la note du panneau dit « Ces objets sont dans un groupe (nom), donc un clic les sélectionne tous. », avec un bouton {{ui:Dégrouper}}. {{ui:Dégrouper}} ou {{cmd:UNGROUP}} démonte le groupe (une étape d'annulation), et un clic désigne alors un objet. {{cmd:EXPLODE}} sur des objets groupés répond qu'ils sont dans un groupe et non dans un bloc, et renvoie vers {{cmd:UNGROUP}} ; {{cmd:PICKSTYLE}} réglé sur `0` permet à un clic de désigner un seul objet sans démonter le groupe.

## Décomposer et purger

- {{cmd:EXPLODE}} (`X`) transforme une référence de bloc sélectionnée en objets séparés. La définition reste.
- {{cmd:PURGE}} (`PU`) supprime les définitions de blocs que plus rien n'utilise. L'historique indique combien il en a supprimé.

## Noms de blocs

Un nom peut comporter jusqu'à 255 caractères et contenir des espaces, mais il ne peut pas commencer par un astérisque, ni contenir `<` `>` `/` `\` `"` `:` `;` `?` `*` `|` `=` ou un accent grave. Lorsque vous enregistrez en DXF R12, les noms sont écrits en majuscules, les caractères autres que les lettres, les chiffres, `$`, `_` et `-` deviennent `_`, et les noms sont tronqués à 31 caractères ; l'historique indique combien ont changé. Les noms courts en majuscules, chiffres et tirets, comme `DOOR-900`, restent inchangés. Un DWG enregistré conserve les noms tels que vous les avez saisis, en majuscules et minuscules ; seuls les caractères que DWG n'admet pas changent (un `|` devient `$0$`, les autres deviennent `_`).

## Écrire un bloc ou des objets dans un fichier à part

Saisissez `W` ({{cmd:WBLOCK}}) et choisissez **Objets**, **Bloc** ou **Tout le dessin**. Le résultat est un nouveau DWG ou DXF ne contenant que les calques, styles et blocs utilisés, avec votre point de base comme origine. Pour des objets, vous pouvez les conserver, les transformer en bloc, ou les supprimer de ce dessin.

## Un QR code est aussi un bloc

{{cmd:QRCODE}} place un QR code sous forme de référence de bloc, faite de formes pleines, sur le calque courant : sélectionnez-le et relancez `QRCODE` pour modifier son texte, ou utilisez {{cmd:EXPLODE}} pour le transformer en formes simples. Voir [QRCODE](topic:commands).

## Erreurs fréquentes

- **Le bloc est tombé loin du réticule.** Le point de base n'était pas sur les objets. Recréez le bloc, avec le point de base sur un coin ou une charnière.
- **« No objects selected; nothing made. »** Vous avez appuyé sur {{key:Enter}} avant de sélectionner quoi que ce soit. Sélectionnez d'abord les objets, puis relancez la commande.
- **« This drawing has no blocks yet: F inserts one from a file, L from the library (or make one with BLOCK). »** Saisissez `F` pour importer un bloc depuis un autre dessin, ou `L` pour la bibliothèque. Voir [Insérer depuis un fichier ou la bibliothèque](topic:insert-from-file-and-library).
- **« A viewport cannot go in a block. »** Retirez les cadres des fenêtres de présentation de la sélection.
