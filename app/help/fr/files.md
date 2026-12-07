---
title: Fichiers : ce qui s'ouvre, ce qui s'enregistre
summary: Les formats que CadCraft ouvre, enregistre et exporte, ce qui est conservé ou converti, et l'endroit où vont les fichiers.
keywords: xclip, clip, limite de découpage, xclip boundary, découper les références, bind clipped, dwg, dxf, pdf, r12, ouvrir, open, enregistrer, save, exporter, export, importer, import, formats, conversion, télécharger, download, saveas, dxfout, enregistrer sous, save as, enregistrement dwg, dwg save, format, qsave, xref, xattach, dessin lié, linked drawing, référence externe, external reference, lier, bind, recharger, reload, détacher, detach
from: 75c21326
---

## En bref

| Format | Ouvrir | Enregistrer | Remarques |
|---|---|---|---|
| DXF (texte ou binaire, toute version) | Oui | Oui, en DXF R12, ou en DXF 2000, 2004, 2007, 2010, 2013 ou 2018, texte ou binaire | Un DXF binaire s'ouvre comme un DXF texte et se réenregistre en binaire. Un DXF s'enregistre dans la version dans laquelle il a été ouvert. |
| DWG | Oui | Oui, en DWG (AutoCAD 2000, 2004, 2007, 2010, 2013 ou 2018) | Lu et écrit par la propre bibliothèque DWG de CadCraft (fichiers AutoCAD R13 à 2018). Votre DWG n'est jamais modifié. Les fichiers endommagés, ou les versions que le lecteur ne gère pas, sont refusés avec un message. |
| PDF | Fait entrer une page : comme sous-couche ou comme objets ([Sous-couches PDF](topic:pdf-underlay)) | Oui, par tracé | PDF vectoriel d'une feuille, ou du modèle à une échelle. |
| Page web (HTML) | Non | Oui, par tracé | Un fichier `.html` d'une feuille ou du modèle, qui s'ouvre hors connexion dans n'importe quel navigateur, avec panoramique, zoom, liste des calques et mesure de distance ([Tracer en PDF](topic:plot-pdf#save-as-a-web-page)). |

Chaque dessin que vous ouvrez (ou que vous commencez avec {{ui:Nouveau}}) reçoit son propre onglet au-dessus de la zone de dessin ; un nouveau dessin que personne n'a encore touché est utilisé à la place d'ajouter un onglet. Cliquez sur un onglet pour passer à un autre, sur son {{ui:×}} pour le fermer (CadCraft demande d'abord s'il y a des modifications non enregistrées), ou placez les dessins ouverts côte à côte : voir [Diviser l'écran](topic:split-screen).

## Ouvrir un dessin

- Appuyez sur {{key:Mod+O}}, cliquez sur {{ui:Ouvrir}}, ou saisissez `OPEN`, puis choisissez le fichier.
- Ou faites glisser un fichier `.dwg` ou `.dxf` dans la zone de dessin.

Le fichier est lu dans votre navigateur. Il n'est envoyé nulle part. L'historique indique combien d'objets et de calques sont entrés et combien de temps cela a pris, et la section {{ui:Dessin}} du panneau de gauche affiche le format, par exemple « DWG 2018 (AC1032) ».

Le lecteur DWG fait partie de CadCraft ; il est chargé avec le premier DWG que vous ouvrez après le chargement de la page (quelques centaines de Ko), de sorte qu'il n'y a aucun téléchargement séparé à attendre. Il lit le fichier en arrière-plan, de sorte que la page reste réactive pendant l'ouverture d'un gros DWG.

Un DXF est lu par morceaux d'environ 4 Mo, jamais comme un seul bloc de texte ; un DXF de plus de 512 Mo s'ouvre donc aussi. La limite est la mémoire de votre ordinateur : pendant l'ouverture d'un DXF, comptez environ 16 à 20 fois la taille du fichier (un DXF de 100 Mo comptant environ 690 000 objets a utilisé environ 1,5 Go lors de notre test).

### Ce qui entre

- Lignes, arcs, cercles, polylignes (avec des segments d'arc), ellipses, points, texte et texte multiligne, solides, hachures (les motifs standard dessinés avec leurs lignes, les autres en teinte pleine), références de blocs avec leurs attributs (valeurs modifiables ; voir [Attributs de bloc](topic:attributes)), cotes et présentations avec leurs fenêtres.
- Les splines entrent comme des splines (degré, points de contrôle, nœuds, poids, points d'ajustement) ; voir [Splines et polylignes](topic:splines).
- Les multiréférences avec une seule ligne de repère et du texte entrent comme multiréférences CadCraft modifiables (voir {{cmd:MLEADER}}). Les autres (avec un bloc, plusieurs lignes de repère ou des lignes courbes) sont dessinées comme l'autre logiciel les a dessinées et se déplacent d'un seul bloc ; l'historique indique combien.
- Les images s'affichent comme un cadre portant le nom de fichier de l'image, jusqu'à ce que vous indiquiez à CadCraft le fichier avec {{cmd:IMAGE}} : voir [Images dans un dessin](topic:pictures#show-the-pictures-a-dwg-uses). Les masquages s'affichent comme leur cadre, et ce qui se trouve dessous reste visible.
- Les tableaux d'un DWG entrent comme l'autre logiciel les a dessinés.
- Les faces 3D de l'espace objet entrent sur l'onglet {{ui:3D}}, et non comme objets 2D ; il en va de même pour celles qui se trouvent dans les blocs, une fois par référence de bloc dans le modèle. Dans un bloc et sur une feuille, elles sont aussi dessinées à plat, comme des contours. Voir [Modèle en 3D](topic:3d-solids).
- Les calques gardent leur couleur, leur état activé, gelé, verrouillé et leurs réglages de tracé. DEFPOINTS ne se trace jamais.
- Les cotes deviennent de vraies cotes CadCraft modifiables lorsque leurs points peuvent être lus. Elles sont d'abord affichées exactement comme l'autre logiciel les a dessinées ; dès que vous en modifiez une, CadCraft la redessine dans son propre style.
- Chaque présentation devient un onglet de feuille. Dans l'autre logiciel, chaque présentation possède une première fenêtre masquée qui est la feuille elle-même ; CadCraft ne la reprend pas.

### Ce qui n'entre pas encore

Tout ce que CadCraft ne peut pas dessiner est compté, et non deviné. La boîte « À propos de ce fichier » du panneau de gauche le signale sous « Pas encore affiché : », suivi de chaque type d'objet et de leur nombre. Les cas courants sont les tableaux dans un DXF, les maillages et les solides 3D à l'intérieur des blocs. Les solides 3D, régions et corps de l'espace objet s'affichent sur l'onglet 3D (voir [Modèle en 3D](topic:3d-solids#solids-from-other-programs)). Les fenêtres tournées dans le fichier s'affichent tournées, comme là-bas, et conservent leur rotation à l'enregistrement ; il en va de même pour le SCU courant, les SCU nommés et une vue tournée.

Le texte est dessiné dans une seule police de type Helvetica. Une étiquette qui tient sur une ligne dans la police plus étroite du logiciel d'origine peut passer sur deux lignes dans CadCraft.

## Enregistrer

{{ui:Fermer}} dans le groupe {{ui:Fichier}} (ou la commande {{cmd:CLOSE}}) ferme le dessin ouvert, en demandant d'abord s'il y a des modifications non enregistrées ; fermer le dernier dessin laisse un nouveau dessin vide.

Il existe trois façons d'enregistrer. Chacune télécharge une copie.

- **Enregistrer** : appuyez sur {{key:Mod+S}}, cliquez sur {{ui:Enregistrer}}, ou saisissez `SAVE` (aussi `QSAVE`). Il enregistre dans le format du dessin : DWG si vous avez ouvert un DWG, DXF si vous avez ouvert un DXF. Un DWG conserve la version dans laquelle il a été ouvert (un fichier 2018 s'enregistre en 2018). Un nouveau dessin utilise le format et la version DWG que vous avez choisis en dernier dans {{ui:Enregistrer sous}} dans ce navigateur ; si vous n'en avez jamais choisi, DWG au format AutoCAD 2000.
- **Enregistrer sous** : appuyez sur {{key:Mod+Shift+S}}, cliquez sur {{ui:Enregistrer sous}}, ou saisissez `SAVEAS`. La boîte {{ui:Enregistrer une copie sous}} propose {{ui:DWG}}, avec une liste {{ui:Version}} (AutoCAD 2018, 2013, 2010, 2007, 2004 ou 2000), {{ui:DXF R12}}, {{ui:DXF 2000}} (une liste {{ui:Version}} pour le texte et une pour le binaire : 2018, 2013, 2010, 2007, 2004 ou 2000) et la forme CBOR, chacun avec le nom de fichier qu'il donnera, le format et la version actuels du dessin étant déjà sélectionnés. Cliquez sur {{ui:Enregistrer}} pour télécharger, ou sur {{ui:Annuler}} (ou {{key:Esc}}) pour ne rien enregistrer ; l'historique indique alors « Non enregistré ». Votre choix reste : {{key:Mod+S}} l'utilise pour ce dessin à partir de là, et les nouveaux dessins de ce navigateur commencent avec lui.
- **DXFOUT** : saisissez `DXFOUT`. Il télécharge toujours une copie en DXF R12, et le prochain {{key:Mod+S}} enregistre encore dans le format propre au dessin.

**Quelle version DXF.** La version change ce que le fichier contient, et pas seulement son étiquette. À partir de 2004, une hachure en dégradé est un vrai dégradé et la transparence appartient au fichier (un fichier 2000 ne peut pas la porter, et l'enregistrement le signale). À partir de 2007, le texte est en UTF-8 : toutes les langues sont donc écrites telles quelles ; avant, les caractères hors de la page de codes du fichier sont écrits sous forme de séquences d'échappement `\U+`, que tous les logiciels lisent. Les fichiers plus récents portent aussi les réglages d'en-tête de leur version. Un DXF ouvert ici conserve ce que CadCraft ne dessine pas (voir ci-dessous), de sorte qu'une version plus ancienne que celle d'origine ne supprime que ce que cette version plus ancienne ne peut pas contenir.

**Conservé de l'ouverture à l'enregistrement.** Lorsque vous ouvrez un DXF, les objets dont CadCraft n'a pas l'usage restent avec le dessin et retournent dans le fichier lorsque vous l'enregistrez en DXF : entités de types qu'il ne dessine pas (tolérances, surfaces, hélices, lumières et autres), leurs dictionnaires d'extension, les enregistrements tels que XRECORD, les dictionnaires propres à l'autre logiciel, les classes, les fenêtres nommées, les types de ligne avec formes ou texte, les réglages d'en-tête et les tableaux qu'il ne connaît pas. Chacun conserve son descripteur et son propriétaire. Ils ne peuvent pas être sélectionnés ni modifiés ici. Si vous supprimez ce à quoi un objet conservé appartenait, il part avec lui, et un objet conservé qui exige une version plus récente que celle que vous enregistrez est omis ; l'enregistrement indique combien.

**Anciennes pages de codes.** Un DXF dans une ancienne page de codes (les pages DOS 437, 850, 852, 855, 857, 860, 861, 863, 864, 865, 866 et 869, les pages Windows 1250 à 1258, les pages cyrilliques, grecques, turques, baltes, thaïes, chinoises, japonaises et coréennes, ISO 8859 et Mac Roman) s'ouvre avec son texte juste. La page coréenne Johab n'est pas lue.

**La vue.** Un dessin enregistré ici s'ouvre sur la vue où vous l'avez laissé, dans CadCraft comme dans les autres logiciels : le fichier conserve le centre et la hauteur de la vue dans l'enregistrement de sa fenêtre active. La vue propre à chaque feuille est conservée à part de celle du modèle. {{ui:Paramètres}} › {{ui:Quand un dessin enregistré s'ouvre}} passe à {{ui:Zoomer sur tout le dessin}}. Un fichier dont la vue enregistrée ne montre pas son dessin s'ouvre toujours en zoomant sur tout le dessin.

Le navigateur télécharge `<nom du dessin>.dwg` ou `<nom du dessin>.dxf`. Chaque enregistrement est un **nouveau téléchargement** ; le fichier que vous avez ouvert n'est jamais écrasé ni modifié. L'historique le confirme, par exemple « Copie enregistrée sous Plan.dwg (DWG (AutoCAD 2018)). Votre original Plan.dxf est inchangé. » Pour un DXF, il indique « (DXF R12, s'ouvre dans n'importe quel logiciel de CAO) ». Les lignes sous celle-ci listent ce qui a changé en cours de route.

Lorsque CadCraft s'exécute dans l'application de bureau, l'enregistrement fonctionne comme dans les autres logiciels de bureau : {{key:Mod+S}} réécrit le dessin dans le fichier que vous avez ouvert, dans son propre format et sa version, et l'historique indique où il a été enregistré. {{ui:Enregistrer sous}} et les exports affichent la boîte d'enregistrement du système, et un fichier `.dwg`, `.dxf` ou `.ccsheets` sur lequel vous double-cliquez s'ouvre dans CadCraft.

Pour un PDF, faites un tracé (voir plus bas).

## Ce qu'un DWG conserve et modifie

CadCraft écrit le DWG lui-même, dans votre navigateur, avec la même bibliothèque DWG que celle qui le lit. Choisissez la version dans {{ui:Enregistrer sous}} : le format AutoCAD 2000 (version de fichier AC1015) s'ouvre dans le plus grand nombre de logiciels, y compris les anciens ; les formats plus récents (2004, AC1018, jusqu'à 2018, AC1032) conservent aussi les couleurs vraies. Rien n'est envoyé, et l'enregistrement d'un DWG fonctionne hors connexion.

Chaque version est vérifiée en relisant les fichiers enregistrés avec les lecteurs DWG de trois autres logiciels et avec CadCraft lui-même. Un DWG de CadCraft n'a pas encore été ouvert dans AutoCAD lui-même.

### Ce qu'un DWG conserve

- Lignes, arcs, cercles, ellipses, points et polylignes avec leurs segments d'arc.
- Texte sur une ligne avec son alignement et son facteur de largeur.
- Texte multiligne et texte à retour automatique, comme texte multiligne. L'autre logiciel le replie à partir de la même largeur.
- Couleurs des objets : par calque, par bloc, les 255 couleurs standard, et les couleurs vraies dans le format 2004 et plus récent.
- Calques avec leur couleur, leur type de ligne, leur épaisseur de trait et leurs réglages activé, gelé, verrouillé et tracé ; types de ligne propres aux objets, épaisseurs de trait et échelles de type de ligne, les motifs de types de ligne et l'échelle de type de ligne du dessin.
- Les unités du dessin et le format de longueur (décimal, pieds et pouces, fractions…).
- Blocs avec leur point de base et leurs définitions d'attributs, y compris les attributs invisibles, constants et préréglés.
- Références de blocs avec leur échelle, leur rotation et leurs valeurs d'attributs.
- Remplissages pleins, et hachures à motif avec leur motif, leur échelle et leur angle (les lignes propres au motif, de sorte que les autres logiciels dessinent les mêmes lignes que CadCraft).
- Cotes, en tant que vraies cotes : les autres logiciels les recalculent lorsqu'on les étire. Chacune conserve ses propres réglages (hauteur du texte, taille des flèches, décimales, format de longueur) et son texte, et porte la copie dessinée que possède chaque cote DWG.
- Présentations (dispositions) : chaque feuille avec son format de papier et ses unités, ce qui est dessiné dessus, et ses fenêtres avec leur vue et leur échelle.
- Vues nommées.
- Multiréférences, en tant que multiréférences.
- Noms de calques et de blocs tels que vous les avez saisis, en majuscules et minuscules. (DXF R12 les écrit en majuscules.)

### Ce qu'un DWG modifie

Chacune de ces modifications est listée dans l'historique après l'enregistrement, lorsqu'elle s'applique à votre dessin.

| Dans CadCraft | Dans le DWG enregistré |
|---|---|
| Couleurs vraies (choisies avec la pipette), dans le format 2000 | La couleur standard la plus proche : le format 2000 ne compte que les 255. Enregistrez en 2004 ou plus récent pour les conserver |
| Vues nommées d'une feuille | Vues de l'espace papier : un DWG ne dit pas de quelle feuille il s'agit ; à la réouverture par CadCraft, elles appartiennent donc à la première feuille |
| Texte multiligne avec un facteur de largeur | Largeur de lettre normale : dans un DWG, le facteur de largeur ne s'applique qu'au texte sur une ligne |
| Noms de calques ou de blocs contenant des caractères que le DWG n'accepte pas | Modifiés : un nom venant d'un dessin lié, comme `Base\|Murs`, devient `Base$0$Murs` (la façon dont la liaison d'un dessin lié le nomme), et les autres caractères deviennent `_` |

### Pourquoi R12, et ce qui se convertit

Lorsque vous enregistrez en DXF, CadCraft écrit du DXF R12, la version que tous les logiciels de CAO peuvent ouvrir. Elle est plus ancienne que certaines fonctions, de sorte que quelques éléments sont écrits sous une forme plus simple :

| Dans CadCraft | Dans le fichier R12 enregistré |
|---|---|
| Texte multiligne | Un objet texte par ligne |
| Ellipses | Polylignes qui suivent l'ellipse |
| Hachures (issues de fichiers ouverts) | Leurs contours seulement |
| Couleurs vraies (choisies avec la pipette) | La couleur standard la plus proche |
| Épaisseurs de trait, et échelles de type de ligne propres aux objets | Omises : R12 n'a ni l'une ni l'autre (les types de ligne sont conservés) |
| Noms de calques et de blocs | Écrits en majuscules ; les espaces et autres caractères deviennent `_`, et les noms sont coupés à 31 caractères (« Cartouche » devient `CARTOUCHE`) |
| Calques réglés pour ne pas être tracés | Les autres logiciels les tracent (CadCraft retient le réglage lorsque le dessin a une feuille) |
| Cotes | Vraies cotes avec leur propre bloc dessiné, de sorte que les autres logiciels les affichent comme vous les voyez |
| Multiréférences | Les lignes, la pointe de flèche et le texte qu'elles dessinent |
| Vues nommées | Conservées, avec des noms en majuscules ; les vues d'une feuille reviennent sur la première feuille |
| Plusieurs feuilles | La première feuille est l'espace papier que tous les logiciels affichent ; les autres sont conservées comme blocs nommés `CCLAYOUT_1`, `CCLAYOUT_2`… que CadCraft retransforme en feuilles à l'ouverture du fichier |

L'historique liste chacune de ces conversions qui s'est appliquée à votre dessin.

:::tip
Pour continuer à travailler sur un dessin pendant plusieurs jours, enregistrez-le en DXF et rouvrez ce DXF la prochaine fois. Tout ce que CadCraft peut dessiner survit à l'aller-retour, y compris les cotes, les blocs et toutes les feuilles.
:::

## Dessins liés (références externes)

{{cmd:XATTACH}} (`XA`, ou {{ui:Blocs}} › {{ui:Plus}} › {{ui:Lier un dessin (référence externe)}}) lie un autre DWG ou DXF : choisissez le fichier, puis cliquez à l'endroit où il doit aller ({{key:Enter}} le place en 0,0). Il entre comme un seul bloc nommé d'après le fichier, à la bonne échelle lorsque les deux dessins ont des unités différentes. Ses calques et blocs gardent leur nom, précédé du nom du lien : `Plan|Murs`, `Plan|Porte`. Ils ne se mélangent donc jamais aux vôtres : activez et désactivez, gelez ou verrouillez les calques liés comme les vôtres. Un lien est en lecture seule : modifiez l'autre dessin, puis rechargez-le. Ce que vous réglez sur les calques d'un lien (couleur, type de ligne, épaisseur, activé/désactivé, gelé, verrouillé, tracé) est conservé lorsque vous le rechargez, lorsque vous enregistrez le dessin en DWG tant que le lien est encore un lien, et lorsqu'un autre dessin lie celui-ci.

{{cmd:XREF}} (`XR`) : `?` liste les liens (chargés ou non, quel fichier, combien de références) ; `A` lie ; `R` recharge l'un d'eux depuis son fichier (choisissez de nouveau le fichier : le navigateur ne peut pas atteindre seul vos dossiers) ; `B` lie en dur (il devient des blocs et calques ordinaires nommés `Plan$0$Murs`) ; `D` détache (ses références et ses calques disparaissent). Chacune est une étape d'annulation.

{{cmd:XCLIP}} (`XC`) découpe les références de blocs et les liens : sélectionnez-les, `N` pour une nouvelle limite, puis `R` et deux coins, ou `P` et les points d'un polygone ({{key:Enter}} le ferme) ; `D` supprime le découpage. Seul ce qui se trouve à l'intérieur s'affiche et se trace, et le découpage suit la référence. DWG et DXF 2000 conservent les découpages ; DXF R12 enregistre la référence entière et le signale. Lorsque vous liez en dur un lien qui contient des références découpées, {{cmd:XREF}} `B` demande : `A` lie tout, `C` ne conserve que la partie découpée de chaque référence (les lignes et arcs sont coupés à la limite ; les textes et blocs imbriqués restent lorsque leur point d'insertion est à l'intérieur).

Un dessin que vous ouvrez peut lier des fichiers que CadCraft ne peut pas voir : il indique combien ne sont pas chargés. Utilisez {{cmd:XREF}}, `R`, puis choisissez chaque fichier pour les voir.

Lorsque vous enregistrez, un lien chargé est **lié en dur** dans le fichier (les autres logiciels voient des blocs et calques ordinaires nommés `Plan$0$…`), et l'historique le signale. Un lien non chargé reste un lien vers son fichier, en DWG comme en DXF.

## Ouvrir en 3D

{{ui:Vue}} › {{ui:Plus}} › {{ui:Ouvrir dans ModelCraft}} ({{cmd:OPENIN3D}}) ouvre le dessin dans l'application de modélisation 3D, dans un nouvel onglet, sous forme de DWG, sans le téléverser. Les modifications faites là-bas restent là-bas ; enregistrez-les là-bas. L'élément de menu n'apparaît que lorsque cette application peut recevoir un dessin transmis.

## Tracer un PDF

Appuyez sur {{key:Mod+P}}, cliquez sur {{ui:Tracer}}, ou saisissez `PLOT`. Le PDF est créé dans le navigateur et téléchargé, ou ouvert dans un nouvel onglet pour l'impression. Voir [Tracer en PDF](topic:plot-pdf).

## Où vont les fichiers

Chaque enregistrement et chaque tracé est un téléchargement ; les fichiers arrivent donc là où votre navigateur place les téléchargements, en général le dossier Téléchargements. Pour choisir un dossier à chaque fois, modifiez le réglage des téléchargements dans votre navigateur ; [Navigateurs et ordinateurs](common:browsers) indique où.

Rien de ce que vous ouvrez ou enregistrez n'est envoyé chez nous. Voir [Où vont vos fichiers](common:your-files).

## Fichiers de projet PLN et PLA

CadCraft ouvre les dessins DWG et DXF, pas les fichiers propres à Archicad (`.pln`, `.pla`, `.tpl`, `.bpn`). À l'ouverture de l'un d'eux, il indique de quoi il s'agit. Dans Archicad, enregistrez les vues ou présentations dont vous avez besoin en DWG et ouvrez-les ici, ou exportez le modèle en IFC et ouvrez-le dans BimCraft. Lorsque BimCraft peut reprendre le fichier, CadCraft propose {{ui:Ouvrir dans BimCraft}}.

## Si la page se ferme avant l'enregistrement

CadCraft conserve une copie de chaque dessin que vous modifiez, dans ce navigateur seulement, peu de temps après que vous avez cessé de modifier. Si l'onglet se ferme, si le navigateur s'arrête ou si l'ordinateur redémarre avant l'enregistrement, CadCraft demande **Récupérer votre travail ?** au prochain démarrage : {{ui:Récupérer}} rouvre le dessin, non enregistré, dans son propre onglet. Enregistrer le dessin supprime sa copie. Voir [Récupérer votre travail](common:recover).

## En ligne et hors connexion

Ouvrir, dessiner, enregistrer (DWG et DXF) et tracer se font tous sur votre ordinateur ; ils fonctionnent donc sans connexion une fois que CadCraft est chargé.

Pour utiliser CadCraft sans aucune connexion, cliquez sur {{ui:Enregistrer pour une utilisation hors connexion}} dans la barre en haut pendant que vous êtes en ligne. L'étiquette compte (« 40 sur 212 enregistrés ») et se termine par « Prêt hors connexion ». La copie enregistrée comprend le lecteur DWG, environ 5 Mo au total ; ainsi, **les fichiers DWG s'ouvrent aussi hors connexion** une fois la copie enregistrée. Cliquez de nouveau sur le bouton pour {{ui:Enregistrer de nouveau (obtenir la version la plus récente)}} ou {{ui:Supprimer la copie hors connexion}}. « Enregistrement impossible » signifie que certains fichiers n'ont pas été téléchargés : vérifiez la connexion et cliquez pour réessayer. « Hors connexion non disponible » signifie que cette fenêtre de navigateur ne peut pas conserver de copie (fenêtres privées et certains ordinateurs gérés).

Sans copie enregistrée, le lecteur DWG est chargé la première fois que vous ouvrez un DWG après le chargement de la page ; ouvrir un DWG hors connexion peut donc échouer. Les DXF n'en ont jamais besoin. Ne rechargez pas la page hors connexion, sauf si CadCraft est enregistré.

Voir [Travailler hors connexion](common:offline) pour le détail.

:::offline
Vous êtes hors connexion. Les dessins s'enregistrent en DWG ou en DXF et se tracent normalement, et les fichiers DXF s'ouvrent. Les fichiers DWG s'ouvrent si CadCraft affiche « Prêt hors connexion », ou si le lecteur DWG est déjà chargé dans cet onglet.
:::

## Contraintes dans les fichiers

Les contraintes et paramètres (voir [Contraindre un dessin](topic:constraints)) sont enregistrés en DWG comme en DXF. Chaque objet contraint porte une petite note de CadCraft (données étendues), et un bloc inutilisé nommé `CADCRAFT_PARAMETRIC` contient les contraintes et la table des paramètres. Les autres logiciels ouvrent le dessin normalement et ignorent les deux ; ils peuvent supprimer le bloc inutilisé lors d'un nettoyage. Les notes renvoient aux objets par leur propre clé, et non par les descripteurs du fichier ; un logiciel qui renumérote les descripteurs ne les casse donc pas. Lorsqu'un autre logiciel a supprimé ou modifié un objet contraint, CadCraft retire les contraintes qui le concernent à l'ouverture du fichier et indique combien. Un fichier sans elles s'ouvre sans contraintes.

Les données étendues qu'une routine ou un autre logiciel conserve sur un objet (texte, nombres, points, noms de calques, accolades de contrôle) sont conservées en DWG et en DXF, puis réécrites, avec les noms d'application que le fichier a enregistrés. {{cmd:XDLIST}} les affiche et {{cmd:XDATA}} les modifie. Les descripteurs contenus dans les données étendues ne sont pas conservés dans un fichier enregistré, car les descripteurs sont renumérotés.

Une esquisse exportée depuis un modeleur de pièces (`.json`) s'ouvre aussi : voir [Déplacer des esquisses vers d'autres modeleurs de pièces et depuis eux](topic:solidworks-sketches).

## Pas encore disponible

- Les multiréférences sous forme d'objets multiréférence dans un DXF enregistré (R12 n'en a pas : elles sont enregistrées sous forme de ce qu'elles dessinent).
- Les images dans un DXF enregistré (elles s'enregistrent sous forme de cadres ; le DWG les conserve comme images), et les masquages qui cachent ce qui se trouve dessous.
- L'enregistrement d'une version de DXF plus récente que 2000.
- L'enregistrement dans le cloud et la synchronisation entre ordinateurs.

Voir [Pas encore disponible](topic:not-built-yet) pour la liste complète.

## Empaqueter un dessin, importer des données SIG et aperçus enregistrés

{{cmd:ETRANSMIT}} regroupe le dessin ouvert avec les dessins qu'il lie, ses images, ses sous-couches PDF, ses polices et sa table de styles de tracé dans une seule archive zip, avec des chemins relatifs, pour envoyer un dossier. {{cmd:GISIMPORT}} importe un fichier shapefile ou GeoJSON sous forme de points, de polylignes et de polylignes fermées, avec les attributs sur les calques, dans les données étendues ou dans les attributs de bloc. L'enregistrement place une petite image d'aperçu dans les fichiers DWG (pas la version 2007) et dans les fichiers DXF 2000 et plus récents, et {{cmd:PREVIEWFILE}} affiche les images enregistrées dans les fichiers avant de les ouvrir ; Paramètres, Fichiers désactive l'image. Studio écrit aussi les fichiers de verrouillage `.dwl` et `.dwl2` que utilisent les autres logiciels DWG à côté d'un DWG qu'il ouvre, et vous indique lorsqu'un autre logiciel a le dessin ouvert ({{cmd:WHOHAS}}).
