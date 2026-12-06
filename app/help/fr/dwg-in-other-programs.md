---
title: Ouvrir un DWG de CadCraft dans d'autres logiciels
summary: Quels logiciels ont ouvert un DWG enregistré par CadCraft, ce qui est vérifié, et que faire lorsque l'un d'eux signale un problème.
keywords: dwg, open in other programs, ouvrir dans d'autres logiciels, compatibilité, compatibility, est-ce qu'il s'ouvre, does it open, audit, trueview, autres logiciels de CAO, other cad programs, dxf, vérifier, check, enregistrer en DWG, save as dwg
from: 52387fef
---

## Ce que CadCraft écrit

{{ui:Enregistrer}} écrit un vrai DWG, dans la version avec laquelle le dessin est arrivé ou celle que vous choisissez dans {{ui:Enregistrer sous}} : AutoCAD 2000, 2004, 2007, 2010, 2013 ou 2018. Rien n'est converti à votre insu : l'historique liste tout ce qui a changé en cours de route (par exemple, une couleur vraie écrite comme la couleur standard la plus proche dans un DWG 2000).

## Où il a été ouvert

Chaque DWG écrit par CadCraft est ouvert, dans toutes les versions, par des logiciels qui ne sont pas CadCraft, parmi lesquels l'ODA File Converter (qui vérifie le fichier et n'y répare rien). Leur lecture est comparée à celle de CadCraft : objets, calques, blocs et attributs, cotes, hachures, feuilles et leurs fenêtres. Chaque DWG et chaque DXF 2000 est aussi vérifié selon les règles que suivent les fichiers propres à AutoCAD : les numéros que donne AutoCAD à chaque type d'objet, les tables et dictionnaires attendus, chaque handle et chaque propriétaire.

Une personne nous a signalé qu'AutoCAD 2024 n'ouvrirait pas un DWG ou un DXF créé ici (« Drawing file is not valid », « Invalid or incomplete DXF »). Cette version modifie ce que ces fichiers contenaient et que les fichiers d'AutoCAD ne contiennent pas : la table de styles de cote DXF 2000 et ses entrées de styles de tracé, et, dans un DWG de 2004 ou plus récent, la numérotation des présentations et de leurs espaces réservés. Ces fichiers n'ont pas encore été ouverts dans AutoCAD lui-même ; nous ne pouvons donc pas garantir qu'ils s'y ouvrent. Si vous disposez d'AutoCAD, dites-nous ce qu'il affiche.

L'ouverture des fichiers DWG de CadCraft dans AutoCAD et dans le DWG TrueView gratuit est en cours de vérification sous Windows, type d'objet par type d'objet (AUDIT, calques, feuilles, cotes, hachures, attributs, blocs dynamiques, références découpées, images). Les résultats seront listés ici lorsqu'ils seront disponibles.

## Lorsqu'un autre logiciel signale un problème

1. Réenregistrez en DXF ({{ui:Enregistrer sous}} › {{ui:DXF 2000}}) et ouvrez ce fichier : la plupart des logiciels lisent le DXF.
2. Enregistrez le DWG dans une version plus ancienne (2013 ou 2010).
3. Signalez-le-nous sur Discord : quel logiciel et quelle version, et ce qu'il a affiché ; le fichier aide le plus.
