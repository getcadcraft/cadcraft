---
title: Clavier et souris
summary: Chaque touche, action de souris et touche de la ligne de commande de l'application de dessin CadCraft, telles que le code les traite.
keywords: clavier, keyboard, raccourcis, shortcuts, touches, keys, souris, mouse, molette, wheel, panoramique, pan, zoom, clic droit, right click, bouton du milieu, middle button, f3, f7, f8, ctrl, touche commande, command key, raccourcis clavier, hotkeys, copier, copy, couper, cut, coller, paste, dupliquer, duplicate, presse-papiers, clipboard, tout sélectionner, select all
from: 42bc8877
---

Les raccourcis sont présentés pour votre ordinateur. Sur un Mac, chaque raccourci {{key:Mod}} ci-dessous utilise la touche Commande, et la touche Contrôle fonctionne aussi. La manière dont les touches sont écrites, et l'usage des touches de fonction sur un Mac, se trouvent dans [Touches, souris et pavés tactiles](common:keys).

## Saisir des commandes

| Touche | Ce qu'elle fait |
|---|---|
| Toute lettre, tout chiffre ou symbole | Va à la ligne de commande, où que se trouve le pointeur, sauf si une zone d'un panneau a le curseur |
| {{key:Enter}} | Envoie ce que vous avez saisi. Sur une invite vide : répète la dernière commande, termine une commande, achève une sélection, ou valide la valeur par défaut `<…>` |
| {{key:Space}} | Identique à {{key:Enter}}, sauf lorsque CadCraft demande du texte (texte, noms de blocs, texte de cote) : il saisit alors un espace |
| {{key:Esc}} | Annule la commande. Sans commande en cours : annule un déplacement par poignée ou un cadre de sélection, puis efface la sélection |
| {{key:Tab}} | Valide la commande suggérée affichée à droite de la ligne de commande. Sans rien saisi et avec le pointeur sur des objets qui se chevauchent : met en surbrillance le suivant (cliquez pour le désigner) |
| {{key:Up}} {{key:Down}} | Parcourt les lignes que vous avez saisies auparavant (les 100 dernières) |

## Dessiner et modifier

| Touche | Ce qu'elle fait |
|---|---|
| {{key:Mod+Z}} | Annule la dernière commande |
| {{key:Alt+M}} | Ouvre le [menu radial](topic:marking-menu), si vous l'avez activé dans les Paramètres |
| {{key:Mod+Y}} ou {{key:Mod+Shift+Z}} | Rétablit |
| {{key:Mod+A}} | Sélectionne chaque objet modifiable de l'onglet ouvert ({{cmd:SELECTALL}}). Si vous avez saisi quelque chose à la ligne de commande, c'est ce texte qui est sélectionné |
| {{key:Delete}} | Efface les objets sélectionnés ({{cmd:ERASE}}), sauf si vous avez saisi quelque chose à la ligne de commande |
| {{key:Backspace}} | Efface les objets sélectionnés lorsque la ligne de commande n'a pas le curseur ; dans la ligne de commande, supprime ce que vous avez saisi |
| {{key:Esc}} | Sans commande en cours : efface la sélection ({{cmd:DESELECT}}) |
| {{key:Mod+S}} | Enregistre une copie dans le format du dessin (DWG ou DXF) |
| {{key:Mod+Shift+S}} | Enregistrer sous : choisissez DWG ou DXF, puis enregistrez une copie |
| {{key:Mod+O}} | Ouvre un DWG ou un DXF |
| {{key:Mod+P}} | Tracer en PDF |

Annuler, rétablir, tout sélectionner et tracer ne font rien pendant qu'une commande est en cours : appuyez d'abord sur {{key:Esc}}.

## Copier, couper et coller

| Touche | Ce qu'elle fait |
|---|---|
| {{key:Mod+C}} | Copie la sélection dans le presse-papiers ({{cmd:COPYCLIP}}). Rien de sélectionné : CadCraft demande des objets |
| {{key:Mod+X}} | Couper : copie la sélection, puis l'efface ({{cmd:CUTCLIP}}) |
| {{key:Mod+V}} | Coller : la copie suit le curseur ; cliquez, ou saisissez un point, pour la poser ({{cmd:PASTECLIP}}) |
| {{key:Mod+Shift+V}} | Coller sur place : aux coordonnées depuis lesquelles elle a été copiée ({{cmd:PASTEORIG}}) |
| {{key:Mod+D}} | Dupliquer : une copie de la sélection suit le pointeur ; cliquez pour la poser, {{key:Esc}} ne laisse rien ({{cmd:DUPLICATE}}) |

Les mêmes actions se trouvent dans le groupe {{ui:Édition}} de la barre d'outils ({{ui:Copier}}, {{ui:Coller}}) et dans son menu {{ui:Plus}}. Pendant qu'une autre commande est en cours, terminez-la ou appuyez d'abord sur {{key:Esc}} ; appuyer de nouveau sur {{key:Mod+V}} ou {{key:Mod+D}} pendant qu'une copie suit le curseur recommence. Lorsque vous avez saisi quelque chose à la ligne de commande, ou qu'une commande demande du texte, ces touches copient, coupent et collent ce texte à la place. Voir [Copier, coller et dupliquer](topic:copy-paste).

## Bascules

| Touche | Bascule | Bouton de la barre d'état |
|---|---|---|
| {{key:F3}} | Accrochages aux objets activés ou désactivés | {{ui:Accrochage}} |
| {{key:F7}} | Grille activée ou désactivée | {{ui:Grille}} |
| {{key:F8}} | Ortho activé ou désactivé | {{ui:Ortho}} |
| {{key:F10}} | Repérage polaire activé ou désactivé | {{ui:Polaire}} |
| {{key:F11}} | Repérage des accrochages aux objets activé ou désactivé | {{ui:Repérage}} |
| {{key:F12}} | Saisie dynamique activée ou désactivée | {{ui:Dyn}} |

:::mac
Sur un Mac, F3, F7 et F8 sont en général les touches de Mission Control et des médias. Maintenez **fn** avec elles, ou activez les touches de fonction standard dans les Réglages système, comme décrit dans [Touches, souris et pavés tactiles](common:keys). Les boutons de la barre d'état fonctionnent toujours.
:::

:::firefox
Dans Firefox, F7 peut aussi proposer d'activer la navigation par curseur. Choisissez **Non**, et utilisez le bouton {{ui:Grille}} si la question revient.
:::

## Aide

| Touche | Ce qu'elle fait |
|---|---|
| {{key:F1}} | Ouvre ou ferme cette aide, à côté du dessin. Elle fonctionne même pendant qu'une commande est en cours, et n'atteint jamais la ligne de commande. |
| {{key:Esc}} | Le curseur étant dans le panneau d'aide : efface la recherche, ou ferme le panneau |

Le bouton {{ui:Aide}} de la barre en haut fait la même chose que {{key:F1}}. Pendant que vous saisissez dans la zone de recherche de l'aide, rien n'atteint la ligne de commande. Cliquez sur le dessin pour rendre les touches à CadCraft ; le panneau reste ouvert à côté.

:::mac
Sur un clavier Mac, maintenez **fn** et appuyez sur F1, ou cliquez sur {{ui:Aide}}.
:::

## Écran

| Touche | Ce qu'elle fait |
|---|---|
| {{key:Ctrl+Shift+F}} | Fait passer de l'affichage normal au plein écran, puis au plein écran avec les barres masquées. Cela utilise la touche Contrôle sur tous les ordinateurs, Mac compris. |
| {{key:Left}} {{key:Right}} | Lorsqu'un onglet sous le dessin a le focus : l'onglet précédent ou suivant |

En plein écran, le navigateur peut utiliser le premier {{key:Esc}} pour quitter le plein écran. Appuyez de nouveau sur {{key:Esc}} pour annuler une commande.

## Boîtes de dialogue

| Touche | Ce qu'elle fait |
|---|---|
| {{key:Esc}} | Ferme la boîte de dialogue ({{ui:Tracer en PDF}}, ou une question telle que « Modifications non enregistrées », où elle signifie {{ui:Annuler}}) |
| {{key:Tab}} | Passe d'un réglage à un bouton de la boîte de dialogue |

Pendant qu'une boîte de dialogue est ouverte, les touches du dessin sont désactivées.

## Zones des panneaux

Dans une zone du panneau de droite ou de gauche :

| Touche | Ce qu'elle fait |
|---|---|
| {{key:Enter}} | Applique la valeur et quitte la zone |
| {{key:Esc}} | Remet l'ancienne valeur et quitte la zone |
| {{key:Tab}} | Applique et passe à la zone suivante |

Lorsqu'une zone a le curseur, les lettres s'écrivent dans cette zone, et non dans la ligne de commande.

## Souris

| Action | Ce qu'elle fait |
|---|---|
| Clic | Désigne un point lorsqu'une commande en demande un ; désigne un objet lorsqu'elle demande des objets ; sinon sélectionne un objet ou une poignée |
| Maj+clic | Retire un objet sélectionné de la sélection (avec {{ui:Objets par clic}} réglé sur {{ui:Remplace la sélection}} dans [Paramètres](topic:settings) : l'ajoute). Lorsqu'on désigne un point : ignore les accrochages aux objets pour ce clic |
| Clic dans le vide, puis un second clic | Un cadre de sélection : de gauche à droite c'est une fenêtre, de droite à gauche une capture |
| Glisser dans le vide | Un lasso : vers la droite d'abord c'est une fenêtre, vers la gauche une capture ; {{key:Space}} pendant le glissement fait défiler fenêtre, capture et clôture ; {{key:Esc}} l'abandonne (LASSOMODE 0, ou Paramètres, le remet en rectangle) |
| Glisser à travers des morceaux dans AJUSTER ou PROLONGER | Ajuste (ou prolonge) chaque morceau que le chemin traverse ; maintenez {{key:Shift}} pour l'autre |
| Glisser une poignée | Déplace la poignée (ou cliquez sur la poignée, puis cliquez là où elle doit aller) |
| Double-clic sur un texte | Le sélectionne et place le curseur dans sa zone {{ui:Texte}} du panneau de droite |
| Clic droit | Entrée. Pendant un déplacement par poignée ou un cadre de sélection : l'annule |
| Glisser avec le bouton droit | Panoramique |
| Molette | Zoom avant et arrière autour du réticule |
| Glisser avec la molette (bouton du milieu) | Panoramique |
| Double-clic sur la molette | Zoom sur tout le dessin (étendue) |
| Déposer un DWG ou un DXF sur le dessin | L'ouvre |

Sur un pavé tactile ou un écran tactile, voir [Souris, pavé tactile et tactile](topic:mouse-trackpad-touch).

## Touches que le navigateur conserve

{{key:Mod+N}}, {{key:Mod+W}} et {{key:Mod+T}} appartiennent toujours au navigateur. CadCraft ne les utilise pas : utilisez {{ui:Nouveau}} ou saisissez `NEW` pour un nouveau dessin. Le presse-papiers de CadCraft est le sien : {{key:Mod+C}} et {{key:Mod+V}} copient des objets entre les dessins et les onglets de CadCraft, et non vers les autres logiciels ou depuis eux.

:::mac
Si {{key:Mod+Y}} ouvre l'historique de votre navigateur au lieu de rétablir, utilisez {{key:Mod+Shift+Z}} ou le bouton {{ui:Rétablir}}.
:::

## Où se trouve Déplacer

Déplacer est la commande `MOVE` (touche {{key:M}}) : désignez les objets, puis un point de base et un second point ou une distance saisie. `ALIGN` et `DISTRIBUTE` existent aussi. BimCraft utilise les mêmes noms pour les mêmes tâches sur les éléments de bâtiment, mais son {{key:M}} est Mesurer : son Déplacer est {{key:Shift+M}}.
