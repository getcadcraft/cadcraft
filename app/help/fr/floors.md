---
title: Empiler des étages dans un même dessin
summary: Dessiner le premier étage au-dessus du rez-de-chaussée, aux mêmes coordonnées, et désactiver chaque étage, sans références externes.
keywords: étage, floor, floors, FLOORS, FLR, FLOOR, FLOORLAYERS, niveau, storey, level, empiler, stack, calque de conception, design layer, espace objet, model space, sous-couche, underlay, xref
from: 0568acf9
---

Les étages vous permettent d'empiler des plans dans un même espace objet. Chaque étage a ses propres objets, et les calques fonctionnent sur tous les étages. Un mur sur `P-Walls` peut se trouver sur n'importe quel étage.

## Démarrer

Saisissez `FLOORS` (`FLR`), ou choisissez {{ui:Étages…}} dans le menu {{ui:Plus}} du groupe {{ui:Vue}}, ou cliquez sur le titre {{ui:Floors}} dans le panneau de gauche, puis choisissez {{ui:Commencer avec des étages}}. Ce que vous avez dessiné jusqu'ici passe au rez-de-chaussée.

## Dessiner sur un étage

Le panneau Étages se trouve dans le panneau de gauche, sous Calques, et la barre d'état indique l'étage sur lequel vous dessinez : cliquez sur ce nom pour mettre le panneau au premier plan. Chaque étage est une ligne, comme un calque, avec trois états :

- **Activé** est l'étage sur lequel vous dessinez. Les nouveaux objets y vont. Un seul étage est activé à la fois.
- **Transparent** affiche l'étage estompé sous celui-ci. Vous pouvez vous y accrocher, de sorte que le premier étage s'aligne sur le rez-de-chaussée, mais vous ne pouvez pas le modifier tant que vous ne l'avez pas activé.
- **Désactivé** masque l'étage.

Cliquez sur un bouton d'état d'une ligne pour le régler. L'étage sur lequel vous dessinez ne peut pas être rendu transparent ni désactivé : activez d'abord un autre étage. Faites glisser la poignée d'une ligne pour placer l'étage ailleurs dans la liste (ou appuyez sur {{key:Alt}} avec {{key:Up}} ou {{key:Down}} sur la poignée), et cliquez sur le nom d'un étage pour le renommer. Les murs ne se joignent qu'aux murs de leur propre étage.

Pour démarrer un étage à partir de celui du dessous, sélectionnez ce que vous voulez, ouvrez {{ui:Altitude, déplacer et copier, envoyer le fichier}} dans le panneau, choisissez l'étage et appuyez sur {{ui:Copier ici}}.

## Mettre des étages sur des feuilles

Sélectionnez une fenêtre de présentation sur une feuille et choisissez son étage sous {{ui:Étage affiché}} dans Propriétés. Une fenêtre sans étage choisi affiche tous les étages activés.

## Envoyer le fichier à quelqu'un d'autre

Les autres logiciels de CAO ne connaissent pas les étages : ils affichent donc tous les étages ensemble. Avant d'envoyer un fichier, ouvrez {{ui:Altitude, déplacer et copier, envoyer le fichier}} dans le panneau et choisissez {{ui:Transformer les étages en calques}}, ou saisissez `FLOORLAYERS`. Chaque objet passe sur un calque nommé d'après son étage, comme `Ground floor-P-Walls`, afin que chaque étage puisse toujours être désactivé. {{key:Mod+Z}} annule. CadCraft conserve les étages dans le fichier DWG ou DXF qu'il enregistre.
