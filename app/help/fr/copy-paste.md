---
title: Copier, coller et dupliquer
summary: Copier des objets dans le presse-papiers de CadCraft (et sous forme d'image pour les autres logiciels), les coller à l'endroit où vous cliquez ou sur place, les dupliquer avec le pointeur, et rapporter du travail depuis un autre dessin ou un autre onglet.
keywords: copier, copy, couper, cut, coller, paste, coller sur place, paste in place, dupliquer, duplicate, presse-papiers, clipboard, copyclip, cutclip, pasteclip, pasteorig, copybase, ctrl c, ctrl v, ctrl x, ctrl d, entre dessins, between drawings, autre onglet, another tab, point de base, base point
from: f648df5f
---

## Ce que vous allez apprendre

Comment copier des objets dans le presse-papiers et les coller à l'endroit où vous cliquez, les coller à leurs propres coordonnées, les dupliquer avec le pointeur, les couper, et les transporter dans un autre dessin. Tout cela se trouve aussi dans le groupe {{ui:Édition}} de la barre d'outils : {{ui:Copier}}, {{ui:Coller}} et le menu {{ui:Plus}}.

## Copier et coller à l'endroit où vous cliquez

1. Sélectionnez les objets : cliquez dessus, ou faites glisser une fenêtre.
2. Appuyez sur {{key:Mod+C}}, ou cliquez sur {{ui:Copier}} dans le groupe {{ui:Édition}}. La ligne de commande indique combien d'objets ont été copiés. Ils restent sélectionnés.
3. Appuyez sur {{key:Mod+V}}, ou cliquez sur {{ui:Coller}}. La copie apparaît sous le curseur, suspendue par le coin inférieur gauche des objets copiés.
4. Cliquez à l'endroit où ce coin doit aller, ou saisissez un point, tel que `2000,500`, puis appuyez sur {{key:Enter}}. Les accrochages aux objets et Ortho fonctionnent comme d'habitude.

Les objets collés sont sélectionnés, de sorte que vous pouvez les déplacer ou les modifier tout de suite. Un seul {{key:Mod+Z}} annule le collage entier.

:::tip
Vous voulez que la copie soit suspendue à un point de votre choix, comme le coin d'un mur ? Saisissez `COPYBASE`, cliquez sur le point de base, sélectionnez les objets et appuyez sur {{key:Enter}}. Le collage place alors ce point là où vous cliquez. Pour suspendre chaque copie par son centre plutôt que par son coin inférieur gauche, modifiez {{ui:Point de collage}} dans les [paramètres de CadCraft](topic:settings).
:::

## Coller sur place

Appuyez sur {{key:Mod+Shift+V}}, ou choisissez {{ui:Coller sur place}} dans le menu {{ui:Plus}}. La copie est placée exactement aux coordonnées depuis lesquelles elle a été copiée, sans clic. Utilisez-le pour transporter des objets dans un autre dessin au même endroit, ou d'une feuille vers une autre feuille.

## Dupliquer et déplacer

1. Sélectionnez les objets.
2. Appuyez sur {{key:Mod+D}}, ou choisissez {{ui:Dupliquer et déplacer}} dans le menu {{ui:Plus}}.
3. Une copie se pose sur l'original et suit le pointeur. Cliquez à l'endroit voulu. Vous pouvez aussi saisir un déplacement, comme `@0,-600`, ou une distance vers le curseur.

{{key:Esc}} avant le clic ne laisse rien derrière. Le duplicata est une étape d'annulation et ne touche pas au presse-papiers.

## Couper

Appuyez sur {{key:Mod+X}}, ou choisissez {{ui:Couper}} dans le menu {{ui:Plus}}. Les objets vont dans le presse-papiers et sont effacés du dessin, en une seule étape d'annulation. Recollez-les avec {{key:Mod+V}} ou {{key:Mod+Shift+V}}.

## Entre dessins et onglets

Le presse-papiers conserve sa copie lorsque vous ouvrez un autre dessin, et il est partagé par tous les onglets CadCraft de ce navigateur. Copiez dans un onglet, puis appuyez sur {{key:Mod+V}} dans un autre.

- Les blocs utilisés par les objets les accompagnent. Si le dessin dans lequel vous collez possède déjà un bloc du même nom, sa propre définition est utilisée, comme le fait AutoCAD.
- Les calques utilisés par les objets sont ajoutés, avec la couleur et les réglages qu'ils avaient.
- La copie n'est pas remise à l'échelle lorsque les deux dessins utilisent des unités différentes : CadCraft le signale, et vous pouvez utiliser {{cmd:SCALE}} ensuite.
- Les fenêtres de présentation restent sur leur feuille ; elles sont laissées de côté dans une copie.

## Vers d'autres logiciels

Chaque copie et chaque coupe place aussi une image vectorielle (SVG) et une image (PNG) des objets dans le presse-papiers du système, à côté des données propres à CadCraft. Collez dans un logiciel de bureautique, de dessin ou d'illustration, et vous obtenez le dessin tel qu'il se présente : lignes dans leurs couleurs et épaisseurs, tirets, traits de hachures, remplissages pleins et texte, dans l'ordre de tracé du dessin. L'image est faite comme un tracé l'est, donc les calques désactivés ou réglés pour ne pas s'afficher sont laissés de côté, et avec {{cmd:FILL}} désactivé, les remplissages sont des contours. Elle prend au plus 20 000 objets (la ligne de commande indique combien elle en a laissés de côté) ; les images et les pages PDF de la copie n'y figurent pas. Coller dans CadCraft donne toujours les objets, et non l'image. <!-- ORS2.5 -->

:::note
Ce que le presse-papiers du système accepte dépend du navigateur. CadCraft lui demande quels formats il accepte parmi PNG, SVG et texte, et écrit ceux-là ; s'il refuse l'image, la ligne de commande l'indique et la copie propre à CadCraft fonctionne comme avant. Le navigateur peut vous demander votre autorisation la première fois. Dans CadCraft Studio, le même appel va à la vue web de Studio, qui peut accepter moins de types qu'un navigateur (PNG est le plus souvent accepté) ; cela n'a pas été vérifié sur tous les systèmes. Pour coller dans CadCraft une image provenant d'un autre logiciel, copiez une image et utilisez {{ui:Coller une image}} ; les objets d'un autre logiciel arrivent en enregistrant au format DWG ou DXF. Une copie très volumineuse peut être trop grosse pour être partagée entre onglets ; la ligne de commande indique alors que seul cet onglet peut la coller.
:::

## Erreurs fréquentes

- **{{key:Mod+V}} a collé du texte dans la ligne de commande.** Vous aviez saisi quelque chose là-bas, donc les touches agissaient sur le texte. Appuyez sur {{key:Esc}} pour l'effacer, puis appuyez de nouveau sur {{key:Mod+V}}.
- **Rien ne s'est passé, et la barre d'état demande de terminer la commande en cours.** Une autre commande est en cours. Appuyez d'abord sur {{key:Esc}}.
- **Le collage est tombé loin.** Il est suspendu par le coin inférieur gauche de ce que vous avez copié, qui peut être un objet lointain sélectionné par erreur. Utilisez {{ui:Coller sur place}}, ou copiez avec `COPYBASE`.
- **« Nothing pasted » avec une raison.** Ce qu'un autre onglet a laissé dans le presse-papiers n'a pas pu être lu (il était endommagé, ou modifié à la main). Copiez de nouveau les objets.

Voir la liste complète des touches dans [Clavier et souris](topic:keyboard), et chaque invite dans la [Référence des commandes](topic:commands#clipboard).
