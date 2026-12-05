# REVIEW — « Afrique mon Afrique », hommage à David Diop (9:16, 82,5 s)

Revue du film construit, avant diffusion. Ce fichier dit ce qui a été **mesuré**, ce qui a seulement été **regardé**,
ce qui a été corrigé, ce qui reste faible, et ce que Dr Sidibé doit valider lui-même.

## 1. Méthode

| Contrôle | Outil | Résultat |
| --- | --- | --- |
| Contrat HyperFrames (lint, exécution, mise en page, contraste, mouvement, audio) | `npx hyperframes check --json` | `ok: true`, 0 erreur, 0 avertissement ; contraste 2/2 ; 55 échantillons « craft » |
| Syntaxe de chaque scène et de chaque kit | `node --check` | 0 erreur |
| Chaque scène, image par image | `tools/bench.cjs` (3D seule) puis `hyperframes snapshot` (3D + textes) | 51 images relues sur planches-contact, plus 3 images de la signature |
| Coût de rendu par image | `tools/bench.cjs` | 250 à 1 060 ms selon la scène (budget visé : 750 ms) |
| Fichier livré | `ffprobe` + images extraites du MP4 | voir § 6 |

Mesuré : durée, format, cadence, contraste des textes DOM, absence d'erreur d'exécution, coût par image.
Regardé seulement (jugement de réalisateur, pas une mesure) : la lisibilité des gravures, la dignité des figures,
la justesse des raccords, le rythme.

Non fait : l'aperçu dans l'application HyperFrames avant le rendu ; un visionnage du film en mouvement par un tiers ;
l'écoute de la musique contre l'image (le mixage n'a pas été jugé à l'oreille).

## 2. Ce que la revue a trouvé et corrigé

| Scène | Défaut constaté | Correction |
| --- | --- | --- |
| s2 allée | images vides vers 10,8 – 11 s (la figure sortait du cadre, dépassement de la trajectoire) | caméra à segments linéaires adoucis (`kits/cam.js`), focale plus large, visée sur le buste |
| s3 fleuve | coulées invisibles (posées sur les crêtes des sillons, trop loin, noyées par le relief), puis roses et miroir | coulées au fond des sillons, plus proches, plus lentes ; grenat mat |
| s1, s4, s5, s9 | sols et murs « marbrés » de près (texture de latérite tourbillonnante) | matière de sol calme (`kits/soil.js`), joints de maçonnerie pour donner l'échelle |
| s4 mur | fer et empreintes illisibles au pied du mur | caméra plus proche et plus haute, fer agrandi, neuf empreintes qui marchent vers nous |
| s5 dos | figure coupée, dos « marbre blanc » en macro, corde à motif parasite | cadre large de profil, poussière sur le bronze, corde unie |
| s7 repousse | l'hélice autour de la cime se lisait comme un mur de feuilles plates ; croissance invisible | contre-plongée moyenne puis recul jusqu'au cadre d'affiche : la croissance se lit |
| s8 fruit | macro au vrai sommet de l'arbre encombrée de feuilles plates | décor dédié (rameau, trois fruits, feuilles posées à la main) devant l'arbre flou |
| s9 dédicace | tranche de dalle en bas du cadre, feuille sur le bord, tourbillon de sol autour de la plaque, ombres dures | dalle mince, origine de dorure déplacée, sol lointain abaissé, ombres portées coupées |
| s6 – s9 | écran d'erreur magenta (commentaire mal placé dans `_arbre.js`) | corrigé, puis contrôle de syntaxe systématique |

## 3. Ce qui reste faible (par ordre d'importance)

1. **La statuaire est stylisée, pas réaliste.** Guerriers et porteur se lisent comme une sculpture mémorielle abstraite
   (têtes ovoïdes, pas de mains). Ils ne tiennent qu'à contre-jour, de profil ou de loin : c'est ainsi qu'ils sont filmés.
   Un modelé de niveau « musée » demanderait des modèles sculptés à la main (Blender), hors de ce pipeline.
2. **s3, le fleuve** : pas de reflet de la grand-mère dans l'eau ; le vers à l'écran repose sur un voile gris au-dessus
   d'un ciel moyen. C'est le plan le moins abouti du film.
3. **s4, le mur** : un plan plat à maçonnerie répétée ; la chaîne au pied du mur est schématique.
4. **s7** : en plan moyen, les feuilles restent des cartes plates.
5. **Coût** : plusieurs images de l'arbre dépassent 750 ms (jusqu'à 1 060 ms). Sans effet sur le fichier, seulement sur la durée du rendu.

## 4. Écarts entre le film construit et `SPEC.md`

| Scène | Prévu | Construit | Raison |
| --- | --- | --- | --- |
| s3 | vasque (« le regard »), reflet, débordement en macro | grand-mère au bord de l'eau, puis cinq coulées grenat dans les sillons | la vasque et le reflet ne tenaient pas visuellement ; plan simplifié |
| s4 | quatre mots remplis de quatre matières (sang noir, sueur, rouille, fer) | quatre mots gravés, remplis par un front de couleur et des traînées | lisibilité sur téléphone ; les quatre matières se confondaient |
| s5 | porteur de trois quarts ; corde enroulée au repos à 42,5 s | porteur de profil, lointain, masse sombre sous le bloc ; **aucun fouet, aucune corde enroulée** | la figure ne tient pas de trois quarts ; le retrait du fouet est aussi le choix le plus sûr |
| s7 | hélice montante autour de l'arbre | contre-plongée puis recul | voir § 2 |
| s8 | fruit au sommet de l'arbre | rameau dédié devant l'arbre flou | voir § 2 |
| s9 | la feuille tombe sur une stèle | plaque de bronze posée au sol, parmi les fleurs | cadre plus simple, nom plus grand |
| Tous | aperçu dans l'application avant rendu | rendu direct | production sans arrêt demandée (« Continuer ») |

Inchangé : la liste blanche des textes à l'écran (§ 2 de `SPEC.md`), les durées, les raccords, la règle « rien de sculpté ne bouge ».

## 5. À valider par Dr Sidibé avant toute diffusion

| Moment | Ce qu'il faut regarder | Question |
| --- | --- | --- |
| 33,0 – 34,0 s | fer ouvert et empreintes de pas au pied du mur | l'image est-elle juste, ou de trop ? |
| 34,0 – 38,0 s | le porteur sous le bloc, « dis-moi Afrique » | la figure est-elle digne ? |
| 38,0 – 41,5 s | les sept sillons d'ocre sur le dos de bronze | sobre, ou trop littéral ? |
| 70,0 – 78,0 s | « Hommage · David Diop · 1927 – 1960 · Coups de pilon, 1956 · Présence Africaine » | la mention de l'éditeur vaut-elle autorisation ? Non : voir ci-dessous |

**Droits.** Le poème est protégé (David Diop est mort en 1960 ; l'œuvre est publiée par Présence Africaine). Le film
n'affiche que de courts extraits. Une lecture intégrale en voix off, ou une diffusion institutionnelle, demande l'accord
de l'éditeur. Ceci est une précaution d'usage, pas un avis juridique.

**Musique.** « Orange, un engagement » est provisoire : composée pour une autre campagne. À remplacer par un morceau
dédié avant diffusion publique.

## 6. Fichier livré

Renseigné après le rendu : voir la note de livraison (durée, dimensions, cadence, pistes, poids).
