---
title: Historique : versions et modifications
summary: Voir les versions d'un dessin (copies que Studio conserve à l'enregistrement, et celles du cloud), donner un nom à une version, l'ouvrir ou la restaurer, et comparer deux versions avec les modifications affichées en couleur.
keywords: nommer une version, named version, jalon, milestone, renommer une version, rename version, historique, history, versions, historique des versions, version history, restaurer, restore, version précédente, previous version, annuler un enregistrement, undo a save, comparer, compare, comparer des dessins, compare drawings, dwgcompare, modifications, changes, ajouté, added, supprimé, removed, modifié, changed, instantané, snapshot, sauvegarde, backup, versions du cloud, cloud versions
from: e5912483
---

## Ce que vous allez faire

Consulter une version antérieure d'un dessin, et obtenir la liste de ce qui diffère de maintenant : ce qui a été ajouté, supprimé et modifié, marqué en couleur sur le dessin.

## Ouvrir l'historique

Saisissez `HISTORY` (ou `HIST`) et appuyez sur {{key:Enter}}, ou choisissez {{ui:Historique…}} dans le menu {{ui:Plus}} du groupe {{ui:Vue}}. Le panneau s'ouvre à côté du dessin et reste ouvert pendant que vous travaillez, de sorte que vous pouvez faire un panoramique et un zoom sur le dessin avec les couleurs qui y figurent.

L'historique fonctionne dans CadCraft Studio. Dans un navigateur, le panneau le signale simplement.

## D'où viennent les versions

- **Sur cet ordinateur.** Chaque fois que vous ouvrez un dessin depuis un fichier dans Studio, et chaque fois que vous l'enregistrez, Studio conserve une copie du fichier dans son propre stockage sur cet ordinateur. La première copie est {{ui:À l'ouverture}} : le fichier tel qu'il était avant votre premier enregistrement par-dessus. Studio conserve les 25 copies les plus récentes de chaque dessin, et les plus anciennes partent les premières lorsque l'ensemble des copies dépasse 400 Mo. Un enregistrement qui ne change rien ne conserve rien. Rien n'est envoyé.
- **Dans le cloud.** Lorsque vous ouvrez un dessin depuis vos fichiers du cloud dans Studio, le panneau liste aussi {{ui:Dans le cloud}} : chaque version que le cloud détient, avec son numéro, la personne qui l'a enregistrée et la note. Le panneau ne fait que les lire. CadCraft n'envoie pas encore ses propres enregistrements vers le cloud : il s'agit donc des versions enregistrées depuis d'autres appareils et depuis le web. Reconnectez-vous dans Studio s'il indique que la session a expiré.

Un dessin que vous n'avez pas encore enregistré n'a pas de copies : enregistrez-le d'abord.

## Donner un nom à une version

Une version nommée se retrouve, se compare et se restaure ensuite par son nom.

- Pour nommer le dessin tel qu'il est maintenant, saisissez un nom dans {{ui:Nommer ce dessin tel qu'il est maintenant}} (par exemple, Émis pour permis) et cliquez sur {{ui:Conserver avec ce nom}}. Si le dessin est identique à la copie la plus récente, cette copie reçoit le nom ; si vous l'avez modifié depuis, Studio conserve une nouvelle copie portant le nom. Cela nécessite un dessin qui a un fichier dans Studio : enregistrez-le d'abord.
- Pour nommer une version de la liste, cliquez sur {{ui:Nommer}} à côté d'elle, saisissez le nom et cliquez sur {{ui:Enregistrer le nom}}. {{ui:Renommer}} change un nom ; {{ui:Retirer le nom}} l'enlève. Retirer un nom ne supprime jamais la version : elle reste dans l'historique comme les autres.
- Un nom s'affiche à la place de « Enregistré ici », et dans {{ui:Comparer avec}}, de sorte que vous pouvez comparer deux versions nommées : choisissez-en une dans {{ui:Comparer avec}}, puis cliquez sur {{ui:Comparer}} sur l'autre. {{ui:Afficher uniquement les versions nommées}} masque le reste de la liste.
- Studio supprime les copies anonymes les plus anciennes au-delà des limites de 25 copies et de 400 Mo, mais il ne supprime jamais une copie nommée pour ces limites. Une copie qui perd son nom repasse sous les limites.
- Les noms comportent au plus 80 caractères, sur une seule ligne.
- Les versions du cloud peuvent aussi être nommées. Le cloud conserve le nom à côté de la version, de sorte que chaque ordinateur et chaque membre de l'équipe qui peut voir le dessin le voit. Nommer exige le droit de modifier le dessin : une personne qui ne peut que le consulter voit les noms mais ne peut pas en mettre. Si le cloud est injoignable lorsque vous nommez une version, le nom attend sur cet ordinateur, la ligne l'indique, et l'historique l'envoie à la prochaine ouverture en ligne.

## Ouvrir ou restaurer une version

- {{ui:Ouvrir}} place cette version dans son propre onglet. Votre dessin n'est pas touché.
- {{ui:Restaurer}} remplace ce dessin par cette version. Il demande d'abord confirmation. Studio conserve une copie du dessin tel qu'il est maintenant dans l'historique (marquée {{ui:Avant une restauration}}) avant de le faire, et rien n'est écrit dans le fichier tant que vous ne l'avez pas enregistré. Une restauration ne peut pas être annulée avec {{key:Mod+Z}} ; utilisez cette copie.

## Comparer

1. Cliquez sur {{ui:Comparer}} sur une version. Elle est comparée à {{ui:Le dessin tel qu'il est maintenant}} ; pour la comparer à une autre version, choisissez d'abord celle-ci dans {{ui:Comparer avec}}.
2. Lisez le résultat sous la liste : combien d'objets ont été ajoutés, supprimés et modifiés, et la liste de ceux-ci. Cliquez sur un élément de la liste pour déplacer la vue vers lui.
3. Sur le dessin :
   - les objets en **vert** ont été ajoutés,
   - les objets en **rouge** ont été supprimés (ils n'existent que dans la version la plus ancienne),
   - les objets en **orange** ont été modifiés : la nouvelle forme est pleine et l'ancienne en pointillés.
4. {{ui:Afficher sur le dessin}} active et désactive les couleurs ; {{ui:Effacer les couleurs}} retire le résultat. Fermer le panneau les efface aussi.

La liste indique ce qui a changé dans un objet modifié : son texte, qu'il a été déplacé, sa forme, son calque, sa couleur, son type de ligne ou son épaisseur. Chaque feuille est comparée séparément ; les couleurs s'affichent sur la feuille ouverte.

:::note
Un dessin n'a pas de numéro durable pour chaque objet ; CadCraft fait donc correspondre les objets selon ce qu'ils sont : le même objet des deux côtés est inchangé ; un objet du même type et du même calque qui se trouve à moins de sa propre taille d'un ancien objet est le même objet, modifié ; ce qui reste est ajouté ou supprimé. Un objet déplacé loin de sa position d'origine apparaît comme supprimé à un endroit et ajouté à l'autre. Une référence de bloc compte le contenu de son bloc.
:::

## Erreurs fréquentes

- **« No copies yet. »** Studio conserve une copie à chaque ouverture et à chaque enregistrement d'un dessin qui a un fichier sur cet ordinateur. Un dessin ouvert depuis un onglet de navigateur, ou jamais enregistré, n'en a aucune.
- **La liste du cloud manque.** Elle apparaît pour un dessin ouvert depuis le cloud dans Studio ; un fichier ouvert depuis le disque n'est pas un dessin du cloud.
- **Tout semble modifié.** Deux versions enregistrées par des logiciels différents écrivent le même dessin de manière différente (noms de blocs anonymes, arrondis). Comparez des versions enregistrées par CadCraft.
