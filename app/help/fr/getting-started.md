---
title: Premiers pas avec CadCraft
summary: Ce que fait l'application de dessin CadCraft, où elle fonctionne, et votre premier dessin, d'un écran vide jusqu'à un fichier enregistré.
keywords: démarrer, start, premier dessin, first drawing, nouveau, new, ouvrir, open, enregistrer, save, enregistrer sous, save as, commencer, begin, tutoriel, tutorial, introduction, démarrage rapide, quick start
from: 2736cdc4
---

CadCraft est une application de dessin 2D. Vous dessinez et modifiez des lignes, des arcs, des polylignes, du texte, des cotes et des blocs, vous préparez des feuilles avec des cartouches et des fenêtres de présentation, et vous les tracez en PDF. Elle ouvre les dessins DWG et DXF et les enregistre en DWG ou en DXF.

Elle fonctionne dans votre navigateur web. Rien à installer : le site vous donne l'adresse, et toute l'application se charge dans la page. Vos dessins s'ouvrent depuis votre ordinateur et s'enregistrent à nouveau sur celui-ci. **Rien n'est envoyé.**

Si vous avez déjà dessiné, lisez [Venant d'un autre logiciel de dessin](topic:coming-from) après cette page. La plupart de vos habitudes se retrouvent, et les rares qui diffèrent y sont listées.

## Vous préférez être guidé ?

Saisissez `TOUR` (ou cliquez sur {{ui:Faire la visite}} sur la carte de démarrage, ou sur {{ui:Paramètres}} › {{ui:CadCraft}} › {{ui:Refaire la visite}}). Six courtes étapes dans une boîte au-dessus du dessin : dessiner une ligne et un cercle, les déplacer, les ajuster, effacer quelque chose et le coter. Chaque étape se termine quand vous la réalisez ; vous pouvez passer une étape ou toute la visite. Elle ne démarre toute seule que la première fois. La [fiche-mémo](topic:cheat-sheet) présente les 40 commandes que vous utiliserez le plus, et la [carte des commandes](topic:command-map) toutes les commandes.

## Ce qu'il vous faut

- Un navigateur récent (Chrome, Edge, Firefox ou Safari) sur un ordinateur Mac, Windows ou Linux. Voir [Navigateurs et plateformes](common:browsers).
- Une souris avec molette, c'est le plus confortable. Un pavé tactile fonctionne ; voir [Souris, pavé tactile et tactile](topic:mouse-trackpad-touch).
- Un clavier. CadCraft se pilote par des commandes saisies, comme la plupart des logiciels de dessin.

## L'idée en un paragraphe

Vous saisissez une commande (ou cliquez sur son bouton), et la ligne de commande en bas vous pose des questions une à une : « Specify first point », « Specify next point ». Vous répondez à chaque question en cliquant dans le dessin ou en saisissant une valeur, puis en appuyant sur {{key:Enter}}. {{key:Esc}} annule. C'est tout le fonctionnement ; le reste n'est que détail.

## Votre premier dessin

Vous allez dessiner un rectangle de 4000 sur 3000 à partir de lignes, placer un cercle au milieu, et enregistrer le fichier.

1. Ouvrez CadCraft. La ligne de commande en bas affiche `Command:`, et la zone de dessin affiche une courte carte « Start drawing ».
2. Saisissez `L` et appuyez sur {{key:Enter}}. Il n'est pas nécessaire de cliquer d'abord sur la ligne de commande : ce que vous saisissez va là.
3. L'invite devient `Specify first point:`. Saisissez `0,0` et appuyez sur {{key:Enter}}.
4. Saisissez `@4000,0` et appuyez sur {{key:Enter}}. Une ligne apparaît, qui va vers la droite. Le `@` signifie « à partir du dernier point ».
5. Saisissez `@0,3000` et appuyez sur {{key:Enter}}.
6. Saisissez `@-4000,0` et appuyez sur {{key:Enter}}.
7. Saisissez `C` et appuyez sur {{key:Enter}}. `C` est l'option Fermer : la dernière ligne revient au premier point, et la commande se termine.
8. Cliquez sur {{ui:Étendue}} dans le groupe Vue de la barre d'outils. Le rectangle remplit l'écran.

Vous voyez maintenant quatre lignes formant un rectangle, et l'historique au-dessus de la ligne de commande liste ce que vous avez saisi.

9. Saisissez `C` et appuyez sur {{key:Enter}} pour lancer la commande de cercle.
10. Saisissez `2000,1500` et appuyez sur {{key:Enter}} pour le centre.
11. Saisissez `500` et appuyez sur {{key:Enter}} pour le rayon.

Un cercle apparaît au milieu du rectangle.

12. Appuyez sur {{key:Mod+S}}, ou cliquez sur {{ui:Enregistrer}} dans le groupe Fichier.

Le navigateur télécharge `Drawing1.dwg` dans votre dossier de téléchargements habituel, et l'historique indique qu'il a enregistré une copie en DWG. Ce fichier se rouvre dans CadCraft, et dans la plupart des autres logiciels de CAO. (Si vous avez choisi le DXF dans {{ui:Enregistrer sous}} auparavant, dans ce navigateur, un nouveau dessin s'enregistre plutôt en `Drawing1.dxf`.)

:::tip
Appuyez sur {{key:Enter}} sur une ligne de commande vide pour répéter la dernière commande. Vous pouvez aussi utiliser Espace à la place de {{key:Enter}} : hors du texte, cela fait la même chose.
:::

## Ouvrir un dessin existant

1. Appuyez sur {{key:Mod+O}}, ou cliquez sur {{ui:Ouvrir}}.
2. Choisissez un fichier `.dwg` ou `.dxf` dans le sélecteur de fichiers.

Vous pouvez aussi glisser un fichier DWG ou DXF depuis {{pick:mac=Finder|windows=l'Explorateur de fichiers|linux=votre gestionnaire de fichiers}} et le déposer dans la zone de dessin. Le fichier est lu dans la page ; il ne quitte jamais votre ordinateur.

Voir [Fichiers : ce qui s'ouvre, ce qui s'enregistre](topic:files) pour ce qui est conservé et ce qui est converti.

## Enregistrer : à quoi s'attendre

Enregistrer dans un navigateur fonctionne différemment d'un logiciel de bureau :

- {{ui:Enregistrer}} télécharge toujours **une nouvelle copie**. Il n'écrase pas le fichier que vous avez ouvert. Si un fichier du même nom se trouve déjà dans votre dossier de téléchargements, le navigateur ajoute en général un numéro, comme `Drawing1 (1).dwg`.
- {{ui:Enregistrer}} utilise le format du dessin : DWG si vous avez ouvert un DWG, DXF si vous avez ouvert un DXF. Pour choisir, appuyez sur {{key:Mod+Shift+S}} ou cliquez sur {{ui:Enregistrer sous}}, puis choisissez {{ui:DWG}} (et sa version), {{ui:DXF R12}} ou {{ui:DXF 2000}} à {{ui:DXF 2018}}. Voir [Enregistrer](topic:files#saving).
- Le fichier que vous avez ouvert n'est jamais modifié.
- Ouvrir un autre fichier, ou {{ui:Nouveau}}, le place dans son propre onglet au-dessus du dessin : rien de ce qui est ouvert n'est fermé. Si vous fermez l'onglet d'un dessin, ou quittez la page, avec des modifications non enregistrées, CadCraft pose d'abord la question : {{ui:Enregistrer une copie d'abord}}, abandonner, ou {{ui:Annuler}}. Fermer l'onglet du navigateur affiche la question propre au navigateur, « Quitter le site ? ».

L'enregistrement dans le cloud n'est pas encore disponible. L'endroit où vos fichiers vont, et pourquoi ils restent privés, est expliqué dans [Vos fichiers et la confidentialité](common:your-files).

## Où aller ensuite

Appuyez sur {{key:F1}}, ou cliquez sur {{ui:Aide}} dans la barre en haut, pour ouvrir cette aide à côté du dessin à tout moment. Elle fonctionne sans connexion.

- [L'écran de CadCraft](topic:workspace) nomme chaque barre et chaque panneau.
- [Dessiner avec des coordonnées](topic:draw-with-coordinates) est la meilleure première démonstration.
- [Clavier et souris](topic:keyboard) liste toutes les touches.
- Saisissez `HELP` à la ligne de commande pour une liste de toutes les commandes, ou lisez la [Référence des commandes](topic:commands).
