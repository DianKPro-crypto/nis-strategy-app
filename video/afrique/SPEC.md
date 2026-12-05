# SPEC — « Afrique mon Afrique », hommage à David Diop (piste A : LE MÉMORIAL)

Cahier de réalisation. Tout adjectif est un nombre. En cas de doute entre ce fichier et un traitement antérieur, ce fichier gagne.

```text
GOAL    Le spectateur traverse la mémoire, la blessure puis la réponse du poème, et garde une image : après 58 s où rien
        de façonné n'a bougé, l'arbre repousse ; une feuille d'or tombe et dore le nom « David Diop ».
OUTPUT  HyperFrames, 1080 x 1920 (9:16), 24 i/s, H.264 + AAC. Durée 83,75 s (<= 90 s : Statut WhatsApp).
TIME    78 s de film 3D (1872 images) + 1,25 s de noir (30 images) + 4,5 s d'outro Dian K Pro (108 images) = 2010 images.
        Musique « Orange, un engagement » 79,6 s, fondu de sortie 1,5 s. Repères (s -> image) :
        4 -> 96 · 14 -> 336 · 18 -> 432 · 24 -> 576 · 34 -> 816 · 44 -> 1056 · 58 -> 1392 · 64 -> 1536 · 70 -> 1680 · 78 -> 1872
LOOK    Un mémorial de cinq matières (bronze patiné, terre cuite, latérite/pierre, fer, feuille d'or) + le vivant (arbre, fleurs).
        Trois lumières : soir (0-24 s), midi (24-44 s), aube puis matin (44-78 s).
        Encre : ivoire #FBF5E8 ; accent : or #E3B34C ; noir de marque #0B0B0C. Playfair Display + Inter.
        Grain 3,5 %, vignette 14-22 %, ACES. Pas de halo : l'or est posé, il ne brille pas tout seul.
MOTION  Caméra et raccords : inOutCubic ; arrivées : outExpo ; sorties : inCubic ; un seul ressort (amorti 0,8) pour les
        feuilles qui se déplient. Le texte se pose puis ne bouge plus. Tout est fonction pure du temps.
BANNED  Voir § 9.
QA      Voir § 10.
```

> **État au quatrième rendu (après trois revues indépendantes).** Le film livré s'écarte de ce cahier sur neuf plans (s1, s2, s3, s4,
> s5, s7, s8, s9 et la fin) : la liste des écarts, leur raison, les faiblesses restantes et les images à valider sont dans
> [`REVIEW.md`](REVIEW.md) § 2 à § 5. **À jour ici** : l'en-tête, la liste blanche des textes (§ 2) et les repères de voix (§ 8).
> **Périmés** (gardés pour mémoire) : les descriptions de plans du § 6 pour ces scènes, et dans le § 1 les règles 4 et 5 —
> dans le film livré il n'y a **ni fouet, ni corde, ni sillons d'ocre, ni vert-de-gris sur le bronze** ; le porteur est un homme debout,
> ceint d'un pagne, tête visible, filmé à contre-jour ; les quatre mots du mur ont le même corps ; les guerriers sont vus
> en plan large puis en silhouette (4 – 8 s large, 9,2 – 11,4 s contre-plongée en silhouette, puis survol vers le fleuve) ;
> le fruit est une mangue qui se dore à la feuille.

---

## 1. La règle du film

1. **Rien de sculpté ne bouge.** Portail, colosses, grand-mère, mur, bloc, porteur : immobiles de 0 à 58 s. Bougent : la
   lumière (le temps), l'air (herbe, fleurs, pétales, brume de chaleur), le liquide (eau, sang noir, sueur, rouille), la caméra.
   L'arbre, à 58 s, est la première chose qui bouge d'elle-même.
2. **Pas de visage, pas de doigts.** Têtes ovoïdes lisses ; mains fondues dans la hampe, les genoux ou les avant-bras.
   Jamais de texte sur une tête.
3. **L'or est rationné** : le titre (0-4 s), le fruit et le mot « liberté » (64-70 s), le nom du poète (71,6-78 s). Nulle part ailleurs.
   Le soleil est de la lumière, pas de l'or.
4. **Le rouge existe deux fois** (liseré grenat du sang noir ; ocre dans les sept sillons du dos) ; **le vert une fois** (l'arbre, dès 46 s).
5. **Rien ne frappe, rien ne saigne.** Le fouet est une corde enroulée, au repos. Aucun coup, aucune plaie, aucun son de fouet.
6. **Chaque plan a un sol, un horizon ou un décor**, et un héros qui occupe >= 40 % du cadre. Jamais de vide noir.

## 2. Texte à l'écran — liste blanche (le poème est protégé : rien d'autre ne s'affiche)

Orthotypographie française : apostrophe courbe (’), capitales accentuées, tiret demi-cadratin entouré d'espaces dans les dates.

| Scène | Texte exact | Forme | Fenêtre (s) |
| --- | --- | --- | --- |
| s1 | `Afrique` / `mon Afrique` · `Hommage à` / `David Diop` / `poète · 1927 – 1960` · `Coups de pilon` / `Présence Africaine, 1956` | gravé 3D, feuille d'or sur bronze | 0 – 3,3 (lisible dès l'image 0) |
| s3 | `que chante` / `ma grand-mère` / `Au bord de son fleuve` / `lointain` | DOM, Playfair Display Italic, ivoire, sur l'eau, voile local ≤ 30 % | 14,25 – 17,95 |
| s3 | `Je ne t’ai` / `jamais connue` | DOM, romain puis Italic 700, encre sombre #14100C sur le ciel clair du champ, sans voile | 18,4 – 21,15 |
| s4 | `SANG` · `SUEUR` · `TRAVAIL` · `ESCLAVAGE` | taillé 3D dans un grès clair, Playfair Display 900 capitales, **même corps pour les quatre mots** (capitales 106 px), empli d'un rouge sombre #54080A | SANG 24,0 – 25,4 · SUEUR 26,1 – 27,3 · TRAVAIL 28,0 – 29,2 · ESCLAVAGE 29,9 – 31,5 ; pied du mur dès ≈ 32,4 |
| s5 | `Afrique dis-moi Afrique` / `Est-ce donc toi` / `ce dos qui se courbe` | DOM, Italic, encre sombre #14100C dans le ciel clair, sans voile | 34,5 – 39,5 |
| s6 | `cet arbre` / `robuste et jeune` | DOM, Italic 500 68 px puis 700 96 px, à gauche du tronc, voile local 30 % | 49,4 – 53,3 |
| s7 | `C’est l’Afrique` / `ton Afrique` / `qui repousse` puis `patiemment` / `obstinément` | DOM, Italic 72 / 92 / 120 px, puis Italic 600 / 800, sous l'arbre | 58,3 – 61,4 puis 61,45 – 63,7 |
| s8 | `L’amère saveur` / `de la` / `liberté` | DOM, Italic puis romain 800, bas gauche, voile local | 64,6 – 69,6 (« liberté » passe à l'or à 67,2) |
| s9 | `Hommage à` · `David` / `Diop` · `poète · 1927 – 1960` · `Coups de pilon` · `Présence Africaine, 1956` | gravé 3D, feuille d'or sur bronze | doré 72,8 – 77,5 |
| fin | `Un hommage présenté par` | DOM, Inter 500 50 px (capitales de 36 px), au-dessus du logo ; la ligne précède le logo de 0,35 s | 78,9 – 83,75 (logo dès 79,25) |

Ces extraits sont tirés du poème tel que Dr Sidibé l'a fourni ; le libellé exact (ponctuation, coupe des vers) est à
vérifier sur l'édition Présence Africaine avant diffusion.

Règles : rien sous 44 px ; mots héros 120 – 260 px ; tout le texte dans x 60 – 1020 et y 260 – 1600 (lignes principales y 260 – 1330) ;
aligné à gauche (x 96 – 130) ; contraste >= 7:1 sur un fond sombre **prévu dans l'image 3D** (eau ardoise, basalte à l'ombre,
frondaison à l'ombre), au besoin un dégradé local <= 35 % derrière le texte, jamais un voile plein cadre.
Entrées DOM : par mot, flou 6 px -> 0 et opacité 0 -> 1 en 0,13 s, décalés de 0,067 s, **sans translation**. Sorties : flou + fondu 0,2 s.
Un texte gravé en 3D peut être doublé d'un calque DOM repéré au pixel **uniquement quand la caméra est verrouillée** (s1 0 – 2,2 s ; s9 72,8 – 78 s) s'il ne tient pas 7:1.

## 3. Architecture (qui écrit quoi)

```text
index.html                      hôtes : canvas 3D (0-78 s) + un calque texte par scène + outro + musique
assets/engine.js, ENGINE.md     moteur partagé (ne pas modifier dans une scène)
assets/kits/figures.js          statuaire (SDF -> maillage) : guerrier, grand-mère, porteur
assets/kits/engrave.js          inscriptions gravées : masque -> hauteur -> normale + ombre propre, dorure par front
assets/kits/tree.js             arbre à croissance pilotée, feuilles, souche, champ de fleurs blanches fanées, pétales
assets/scenes/manifest.js       seul registre des scènes
assets/scenes/<id>.js           une scène = un module (build / update / look)
compositions/t-<id>.html        calque typographique DOM de la scène (s3, s5, s7, s8)
compositions/outro.html         signature Dian K Pro (existante)
```

Budget : **<= 750 ms de GL par image** (mesuré avec `node tools/bench.cjs`), MSAA x4 compris. Bloom autorisé seulement en s1, s8, s9.
Profondeur de champ : celle du moteur (`look.dof`), pas de multi-plans. Ombre : une seule lumière directionnelle 2048 (ou 1024), cadrée sur le héros.
Environnements : 1 à 3 PMREM pré-cuits par scène, échangés dans `update()` ; entre deux, on anime seulement les uniforms du ciel,
la couleur/intensité des lumières, `environmentIntensity`, `environmentRotation`. Textures : masque + hauteur dans une seule texture RG.

Raccords : **aucun fondu enchaîné**. Chaque raccord est causé par quelque chose à l'image et se fait par coupe franche, préparée
dans chaque scène avec `look.fade` + `look.fadeColor` (embrasement, ombre) ou par un objet qui traverse l'objectif. Pas de double rendu.

| À (s) | Raccord | Sortant | Entrant |
| --- | --- | --- | --- |
| 4,0 | le jambage du portail traverse l'objectif | s1 : masse sombre défocalisée gauche -> droite 3,6 – 4,0 | s2 : démarre dans le même mouvement latéral, dégagé en 0,25 s |
| 14,0 | embrasement du fleuve | s2 : `fade` -> 1 vers #FFE2A8 sur 13,75 – 14,0 | s3 : `fade` 1 -> 0 sur 14,0 – 14,3 |
| 24,0 | le liquide franchit la lèvre du mur, la caméra bascule | s3 : pierre sombre plein cadre, `fade` vers #141820 sur 23,7 – 24,0 | s4 : `fade` 1 -> 0 sur 24,0 – 24,25, aube sur le haut du mur |
| 34,0 | le soleil atteint midi : blanc | s4 : après >= 0,6 s d'arrêt, `fade` -> 1 vers #FFF6E6 sur 33,8 – 34,0 | s5 : `fade` 1 -> 0 sur 34,0 – 34,35 |
| 44,0 | raccord d'ombre à ombre | s5 : cadre final = l'ombre allongée du porteur sur la route, exposition -> 0,4 | s6 : même cadre = l'ombre de l'arbre sur terre pâle ; la lumière de l'aube arrive en 0,4 s, sans arrêt dans le noir |
| 58,0 | raccord de matière (écorce) | s6 : écorce plein cadre 57,7 – 58,0 | s7 : même écorce, même vitesse, même lumière |
| 64,0 | une feuille proche traverse l'objectif | s7 : `fade` -> 1 vers #7FA24A sur 63,88 – 64,0 | s8 : `fade` 1 -> 0 sur 64,0 – 64,12 |
| 70,0 | filé vertical en suivant la feuille d'or | s8 : `warp.smear` 69,8 – 70,0 | s9 : `warp.smear` qui retombe sur 70,0 – 70,3 |
| 78,0 | l'ombre de la frondaison se referme | s9 : `fade` -> 1 vers #0B0B0C sur 77,5 – 78,0 | outro sur fond #0B0B0C |

## 4. Matières (MeshStandardMaterial, cartes générées par le code)

| Matière | Valeurs |
| --- | --- |
| Bronze patiné | #6B4A2B, metalness 1, roughness 0,42 – 0,68 (0,30 sur les arêtes usées), env 0,55 ; patine sombre #1B1410 ; vert-de-gris #3F6F5E (metalness 0,1, roughness 0,85) dans les creux ; poussière pâle sur les faces tournées vers le haut |
| Feuille d'or | #E3B34C, metalness 1, roughness 0,28 – 0,38, carrés de doreur de 9 cm (coutures dans la rugosité et la normale), env 0,9 |
| Terre cuite | #B4553A, metalness 0, roughness 0,88 ; nuages de cuisson #6B3526 ; engobe pâle #D9A07A sur les arêtes |
| Latérite | #9C4A2A au soleil, #5E2816 mouillée, roughness 0,95 ; pierre pâle dressée #C98A60 derrière les inscriptions |
| Basalte | #1B1A19, roughness 0,9 |
| Fer | #2B2623, metalness 0,9, roughness 0,55 ; rouille #6A3A22, metalness 0,3, roughness 0,85 |
| Corde | #8A6A3E, roughness 0,9 |
| Sang noir | #0E0305, metalness 0, roughness 0,05, env 1,2 ; **liseré grenat #5A0E12 visible dans tout film mince et tout ménisque** ; marge mouillée brun-rouge #5E2816. Une laque, jamais du gore, jamais du pétrole |
| Ocre rouge | #A32A1C, roughness 0,9 |
| Vivant | écorce #2A1E16 ; feuilles #2F5D3A, jeunes #6C8F3F, roughness 0,55 + terme de transmission à contre-jour ; fleurs fanées #EFE6D2 / #D8CCB2, bord #9A8566 ; herbe sèche pointes #C9A24E, pieds #7A5A22 |

Ciels (zénith -> horizon) : soir #55657A -> #E9C58E ; midi #AFC0CF -> #E6DCC6 ; aube #5D6F87 -> #F0C38C. Le disque solaire n'est jamais dans le cadre.
Focales (vFOV) : 85 mm = 24° par défaut ; 135 mm = 15° compression ; 100 mm = 20° macro ; 50 mm = 40° contre-plongées ; 35 mm = 54° une fois (vol de l'aube).

## 5. Statuaire (kit `figures.js`) — la porte d'entrée du film

Registre : sculpture **modelée à la main, massive, allongée, patinée** (la dignité d'Ousmane Sow, jamais le monument de parade).
Construction : unions lisses de capsules et d'ellipsoïdes en champ de distance (rayon de fusion 6 – 10 cm), maillées au chargement
(marching cubes / surface nets), normales issues du gradient, cavité -> patine et usure, puis une passe de facettes « coups d'outil ».

- **Guerrier** : figure drapée, hiératique, debout, **lance seule** (pas de bouclier, pas de torse nu ni de pagne « carte postale ») ;
  tête ovoïde menton levé de 8° ; main fondue dans la hampe. 3 poses, hauteurs 4,2 – 5,2 m. Huit figures, espacements et tailles inégaux.
- **Grand-mère** : masse assise drapée, tête ovoïde renversée (le chant), coiffe nouée, mains ouvertes posées sur les genoux. Terre cuite. 4 m.
- **Porteur** (s5) : **porteur plié en deux sous la charge, un genou à terre, poings appuyés sur la route ou sur le genou, tête pendante
  qui ne touche pas le sol.** Dos en table sous le bloc. Surtout pas le front au sol ni les bras allongés devant (lecture de prière).
  Vu de trois quarts ou de profil, à hauteur d'épaule ; jamais de face, jamais de dos dans l'axe.

**Porte de validation** : deux images fixes (un guerrier à contre-jour, le porteur de trois quarts) jugées avant de construire les scènes.
Si elles se lisent « mannequin » ou « low-poly » : repli en silhouette (contre-jour plus dur, brume, focale plus longue), jamais d'ajout de détail anatomique.

## 6. Les neuf scènes

Chaque scène : `assets/scenes/<id>.js`. `t` = secondes depuis le début de la scène. P1 = indispensable ; P2 = si le budget le permet.

### s1-seuil · 0 – 4 s (images 0 – 95) · soir · LE TITRE

- **On voit** : le portail du mémorial. Un mur de latérite appareillée (assises 0,6 m, 4,6 m de haut) court dans le cadre ; un grand panneau
  de bronze sombre y porte le titre gravé et doré à la feuille ; à droite, l'embrasure du portail laisse voir l'allée, l'herbe dorée et
  un colosse à contre-jour ; au-dessus du mur, le ciel du soir et les têtes et lances de deux colosses, **lisibles** (pas un flou total).
  Herbe sèche au premier plan bas. Ce n'est pas une stèle isolée : angles droits, mur continu, passage visible (jamais une silhouette de pierre tombale).
- **Image 0** : finie et lisible, titre éclairé à >= 70 %. `Afrique` Playfair Display 800 ~ 195 px, `mon Afrique` Italic 500 ~ 125 px,
  alignés à gauche x ~ 110, lignes de base ~ y 720 et ~ y 900. >= 30 % du cadre est du monde reconnaissable (ciel, colosses, herbe, embrasure).
- **Geste héros** (0 – 2,2 s) : une bande de soleil rasant traverse les lettres d'or de gauche à droite, chaque lettre s'allume à son tour
  (bande = terme de lumière dans le shader ou ombre portée d'un colosse hors champ, **pas** une rotation du soleil) ; inclinaison de
  +/- 1,5° par carré de doreur pour que les carrés s'allument en séquence ; le vent couche l'herbe 150 ms derrière la lumière.
- **Caméra** : 85 mm, à ~ 14 m, axe à 10° de la normale du mur. **Verrouillée de 0 à 2,2 s (aucune poussée).** 2,2 – 4,0 : travelling vers
  la droite et vers l'embrasure (0 -> 1,8 m/s) ; 3,6 – 4,0 : le jambage (0,6 m d'épaisseur, à 25 cm de l'objectif) traverse le cadre.
- **Lumière** : soleil 11°, trois quarts contre-jour, #FFC98A, 3,2 ; hémisphère #6E7F93 / #7B3A22 à 0,5 ; contre-jour froid #9DB4D6 à 0,5 ;
  brouillard #D9A56B 0,012. Bloom quart de résolution autorisé (reflets de l'or seulement, seuil 0,9, force 0,22).
- **Budget** : ~ 450 ms. Herbe <= 20k brins.

### s2-allee · 4 – 14 s (96 – 335) · soir · LES GUERRIERS

- **On voit** : une allée de huit figures de bronze hiératiques sur socles de latérite, dans l'herbe dorée à hauteur de taille,
  à contre-jour : corps sombres ourlés d'un fil de lumière, lances verticales, longues ombres en barres sur le chemin rouge.
- **4,0 – 7,2** révélation : à 135 mm les rangs s'empilent ; en travelling ils cisaillent, le soleil est coupé puis relâché par chaque figure.
- **7,2 – 10,2** le fier : la grue monte le long du plus proche, **de l'avant-bras à l'épaule puis à la tête levée** (on ne part pas de la main) ;
  à 9,0 s le soleil franchit l'épaule, un liseré court sur le bronze ; 150 ms plus tard le vert-de-gris fleurit dans les creux
  (seuil de patine 0,15 -> 0,55 sur 9,15 – 10,2 s) : des siècles en une seconde.
- **10,2 – 14,0** vers le fleuve : par-dessus l'épaule, descente dans l'axe de l'allée ; au bout, le fleuve est une bande de scintillement
  et, sur la rive, une petite figure assise de terre cuite garde la dernière lumière. La caméra rase le chemin à 1,1 m, franchit les
  barres d'ombre (une par temps), accélère dès 12,8 s.
- **Caméra** : 135 mm (4 – 7,2) -> 50 mm (montée, à 3 m du socle, inclinaison +22° -> +38°) -> 85 mm (descente, 4 -> 16 m/s, inCubic dès 12,8). Un seul mouvement, pas d'arrêt entre stations.
- **Lumière** : même soleil que s1, descendant de 11° à 7° (les ombres s'allongent), #FFC98A -> #FFB877. Pas d'or.
- **Texte** : aucun.
- **Budget** : <= 750 ms. Herbe <= 36k brins, figures lointaines en LOD bas sans injection de patine. Repli : 28k brins, chemin plus large.

### s3-fleuve · 14 – 24 s (336 – 575) · crépuscule · LA GRAND-MÈRE, LE FLEUVE, LE SANG

- **14,0 – 18,0** (P1) : on est au-dessus de l'eau, tourné vers la rive : la grand-mère de terre cuite, **trois quarts contre-jour, <= 35 % de la
  hauteur du cadre au départ**, son reflet dans l'eau (clone miroir du maillage sous le plan d'eau, brouillé par les rides ; pas de passe de réflexion).
  Son chant est visible : des ronds concentriques quittent la rive à ses pieds et viennent vers nous. Dès 14,4 s la caméra recule sur le fleuve,
  60 m en 3 s : la figure passe à ~ 10 % du cadre, l'eau s'élargit jusqu'à le remplir : le fleuve devient « lointain » sous nos yeux.
  15,4 s : le texte se pose sur l'eau sombre, immobile jusqu'à 17,6 s. 17,4 s : notre rive entre par le bas (latérite sombre, bord d'une vasque de bronze).
- **18,0 – 20,4** (P1) : la caméra bascule à la verticale. La vasque : un cercle de 85 % de la largeur du cadre, pleine d'un liquide noir, miroir
  immobile : un œil. Le dernier rond du chant franchit le bord et fait trembler le miroir (18,8 s) ; le niveau monte jusqu'au ménisque bombé.
  **Une seule lecture, pas de rotation de 180°.** Le ménisque et tout film mince montrent le liseré grenat dès 18,0 s ; une bande d'horizon claire se reflète dans le noir.
- **20,4 – 21,4** (P1) : macro du débordement : le film mince est **grenat sur terre rouge**, sans équivoque (du sang, pas du pétrole).
- **21,4 – 24,0** (P1) : il court dans un sillon, se divise en cinq. La caméra suit le front en relevant la tête : un champ rouge labouré jusqu'à
  l'horizon, cinq rubans de miroir noir, chacun reflétant le couchant en un fil de feu. Fronts = champ de temps d'arrivée précalculé (texture),
  marge mouillée de 6 cm. Dès 22,5 s le ciel tombe vers le bleu nuit ; à 23,3 s le front atteint la lèvre d'un grand mur et passe par-dessus.
- **Caméra** : A 85 mm, 2,2 m au-dessus de l'eau, recul 17 -> 78 m (inOutCubic), horizon à y ~ 560. B 50 mm, zénithale depuis 4,3 m, puis
  travelling de 9 m à 0,7 m au-dessus des billons, inclinaison -90° -> -25°. Sortie : bascule par-dessus la lèvre (-25° -> -95° en 0,7 s, inCubic).
- **Lumière** : soleil 5°, #FFB877, 2,6 ; terre cuite #B4553A contre ciel #3F4B5C, eau ardoise #3A4656. B : terre rouge #8E3F22, noir #0E0305,
  un fil de feu réfléchi #F2A65A. Brouillard #C99870 0,008.
- **Texte** (calque `t-s3-fleuve`) : `Je ne t’ai` / `jamais connue`, x 96, y 820 – 1120, sur l'eau sombre. Aucun texte de 18 à 24 s.
- **Budget** : ~ 450 ms (pas d'herbe ; 3k roseaux au premier plan au plus).

### s4-mur · 24 – 34 s (576 – 815) · l'aube monte à midi · LES QUATRE MOTS

Une descente au fil à plomb le long d'un mur mémorial de 26 m (latérite appareillée, pierre pâle dressée, bronze), sous une lumière dure
qui grimpe vers midi à mesure qu'on descend. Une rigole taillée et une chaîne de fer courent sur toute la hauteur. Quatre mots taillés
l'un sous l'autre : **chacun est fait par ce qui tombe du précédent**. 22 m en 10 s, quatre chutes de 0,7 s (inOutCubic), **arrêt complet sur chaque mot** pendant que sa matière se forme.

| Fenêtre (s) | Mot | Matière et événement |
| --- | --- | --- |
| 24,0 – 26,0 | `SANG` ~ 260 px | lettres en creux dans la pierre pâle ; le liquide noir arrive de la lèvre et remplit S-A-N-G de gauche à droite en 0,9 s, à ras bord, un fil de ciel dans chaque lettre, liseré grenat ; il déborde dans la rigole |
| 26,7 – 28,3 | `SUEUR` ~ 230 px | lettres de bronze clair sur panneau sombre ; le filet noir s'amincit, se rompt, et le bronze transpire : des centaines de perles claires gonflent, se rejoignent, coulent en laissant des traînées sombres ; des gouttes se forment au bord inférieur et tombent |
| 29,0 – 30,6 | `TRAVAIL` ~ 190 px | pierre érodée, vierge à 29,0 ; chaque goutte tombe comme un coup : les sept lettres sont taillées une par frappe (7 frappes en 1,2 s), entailles fraîches pâles, éclats et poussière |
| 31,3 – 33,2 | `ESCLAVAGE` ~ 150 px, toute la largeur x 110 – 970 | lettres de fer forgé noir rivetées sur la pierre pâle : **le mot le plus lourd par sa matière et sa place dans le cadre** ; la poussière se dépose, la rouille pleure sous chaque lettre |

- **33,2 – 34,0** : la descente atteint le pied du mur : la chaîne finit dans la poussière rouge de la route par **un seul fer ouvert (taille adulte)** ;
  à côté, quelques empreintes de pas nus, grandes et petites, s'éloignent sur la route (`params.footprints`, vrai par défaut ; **image à faire valider**).
  **Arrêt complet >= 0,6 s (33,2 – 33,8)**, puis le blanc de midi. **Pas de zoom à travers un anneau.**
- **Gravure** : ombre propre dans le champ de hauteur (marche de 8 – 12 pas vers la lumière) + AO cuite : c'est elle qui rend lisible le soleil qui monte
  (35° -> 78°, presque dans le plan du mur : chaque relief jette une ombre dure vers le bas, qui raccourcit de mot en mot).
- **Caméra** : 50 mm, frontale, à 6,5 m (champ visible 2,66 x 4,7 m). Mots alignés à gauche x ~ 110, centre optique y ~ 760 ; chaîne à x 985 – 1040. Ni panoramique ni roulis.
- **Lumière** : clé #FFE7C4 -> #FFF6E6, 3,2 -> 4,6 ; ciel #7F93A8 -> #D8D2C0 ; rebond de terre rouge par le bas (#B5583A à 0,35). Pas d'or.
- **Budget** : ~ 400 ms, pic <= 600 ms à SUEUR (900 perles instanciées, visibles seulement 26,2 – 29,2 s).

### s5-dos · 34 – 44 s (816 – 1055) · midi puis couchant · LA QUESTION

- **On voit** : midi. Une route rouge, droite, jusqu'à un horizon qui tremble. Un colosse de bronze, **porteur plié sous un bloc de basalte brut
  cordé sur son dos** (pose : § 5). On ne voit jamais de visage.
- **34,0 – 38,0** (P1) : de trois quarts, à hauteur d'épaule : le bloc, masse sombre dans la moitié haute du cadre, le dos de bronze qui s'incurve
  dessous, l'ombre courte et dure à la verticale. Le texte se pose à 34,6 s sur la face à l'ombre du bloc et tient jusqu'à 38,0 ; poussée lente (2 m en 3,5 s).
- **38,0 – 41,5** (P1) : la caméra passe au-dessus du dos et le longe comme un paysage, des reins à la nuque : **sept sillons obliques** creusés par
  les cordes, bronze à vif sur les lèvres, ocre rouge au fond, défilent sous l'objectif, sans s'attarder. Le bronze est parfaitement immobile ;
  c'est l'air qui tremble (`look.warp.haze` sur la bande d'horizon).
- **41,5 – 44,0** (P1) : le mouvement redescend devant : la tête pendante vue du dessus, les poings sur la route et, dans la poussière au premier plan,
  **le bout libre d'une corde, enroulé, avec sa petite ombre de midi : le fouet, au repos.** Dès 42,8 s la réponse commence dans la lumière :
  le soleil tombe vite derrière la figure (84° -> 3° en 1,2 s), le bronze passe en silhouette ourlée de chaud, son ombre glisse sur la route vers nous
  et s'allonge. Cadre final : l'ombre sur la route (raccord 44,0).
- **Caméra** : A 50 mm ; B 100 mm macro, à 0,6 m du bronze, 3,4 m de course le long de l'échine ; C 85 mm, à 0,35 m du sol, 7 m devant.
- **Lumière** : soleil 84°, #FFF6E6, 5,0, ombre dure ; fort rebond rouge par dessous (#B5583A à 0,7) ; ciel #AFC0CF -> #E6DCC6 ; brouillard #E0CDB0 0,006.
  Le rouge n'existe que dans les sept sillons. Pas d'or. Lumière d'ombre déplacée par pas alignés sur les texels.
- **Texte** (calque `t-s5-dos`) : `Afrique` (170 px) / `dis-moi Afrique` (118 px), x 110, y 380 – 700, sur le basalte à l'ombre (>= 12:1).
- **Budget** : ~ 300 – 450 ms.

### s6-arbre · 44 – 58 s (1056 – 1391) · aube · L'ARBRE, LÀ-BAS

- **44,0 – 46,0** (P1) : le cadre est l'ombre d'un arbre sur une terre pâle ; la lumière chaude de l'aube arrive en 0,4 s **sur la montée de la musique**.
  La caméra file bas le long de cette ombre (35 mm, 0,3 -> 0,6 m du sol, 14 -> 5 m/s, outExpo) ; au bout, loin, **un seul petit arbre** contre l'horizon : « là-bas ».
  La latérite rouge cède à la terre pâle, les premières fleurs blanches filent sous l'objectif.
- **46,0 – 50,0** (P1) : le vol ralentit et s'élève ; un champ de fleurs blanches, **déjà fanées dès la première image**, s'ouvre jusqu'à l'horizon.
  La voix, c'est le vent : une rafale part de l'arbre et traverse les fleurs vers nous en onde visible (les tiges ploient, des pétales las se détachent),
  atteint l'objectif à 47,0 s puis, plus bas, à 48,6 s. Le vent emporte des pétales ; l'arbre ne tue rien.
- **50,0 – 54,0** (P1, cadre héros) : un arbre jeune, tronc épais, cime ronde, 6,5 m, **62 % de la hauteur du cadre**, le soleil exactement derrière la cime :
  chaque feuille ourlée de lumière, le premier vert du film. Aucune autre verticale : splendidement seul. Il repart d'**une vieille souche coupée,
  large et grise**, au collet. Arc de 28° à rayon constant (135 mm, depuis 38 m) ; le soleil clignote à travers les feuilles.
  Base de l'arbre à y ~ 1330, sommet à y ~ 290. **Le cadre de 54,0 s sert de référence « avant » à s7.**
- **54,0 – 57,2** (P1) : un événement, pas une promenade : une onde de vent part du tronc vers l'extérieur, les fleurs se couchent en cercle et lâchent
  leurs pétales ; la caméra s'enfonce dans le champ et gagne le tronc en 2,5 s (pétales papier, bords brunis, tiges ployées), jusqu'à la souche et au collet.
- **57,2 – 58,0** : inclinaison vers le haut le long de l'écorce ; écorce plein cadre à 57,7 s.
- **Lumière** : soleil 4° -> 9°, derrière l'arbre, #FFC680, 3,4 ; ciel #5D6F87 -> #F0C38C ; appoint froid #7E8FA6 à 0,6 ; brouillard #E2B98A 0,010. Toujours pas d'or.
- **Texte** : aucun (14 s d'image pure sur le sommet de la musique).
- **Budget** : <= 750 ms : la scène la plus lourde. Fleurs lointaines <= 22k cartes de 2 triangles en alpha-test (jamais en alpha-blend), 5k rosettes réelles près de l'objectif ;
  les feuilles hors du cône du tronc ne projettent pas d'ombre. Repli : 16k cartes, brouillard 0,014.

### s7-repousse · 58 – 64 s (1392 – 1535) · matin · IL REPOUSSE (le sommet du film)

Pendant 58 secondes rien de façonné n'a bougé ; maintenant l'arbre pousse.

- **58,0 – 58,4** : écorce au collet, la vieille souche dans le bas du cadre ; arrêt de 0,4 s.
- **58,4 – 61,4** (P1) : la caméra monte le tronc en hélice (50 mm, à 3 m, 0,6 -> 4,5 m, orbite 30°) et l'arbre la devance : les branches s'allongent
  et fourchent, du bois vert sort de l'écorce sombre, les feuilles se déplient en vague du tronc vers les pointes, l'ombre des feuilles vient tacheter le tronc.
- **61,4 – 62,6** (P1) : la caméra recule vite jusqu'au **cadre large de 54,0 s** : la preuve. La troisième poussée se joue dans ce cadre fixe :
  la cime dépasse la silhouette d'avant et sort par le haut du cadre.
- **62,6 – 63,2** : image arrêtée, une affiche (0,5 s). **63,2 – 64,0** : poussée vers le bout de la plus haute branche, où un bourgeon gonfle.
- **Croissance en trois poussées** : G(t) 0,55 -> 0,72 (58,4 – 59,6) · 0,72 -> 0,86 (60,2 – 61,2) · 0,86 -> 1,0 (62,0 – 62,8), avec un relâchement entre deux
  et, à 61,3 s, une rafale qui couche la cime et dont elle se relève. Fonction pure de t dans le vertex shader (naissance par branche, paramètre de longueur par sommet).
- **Lumière** : soleil 16°, #FFD08A, 3,6, à travers la cime (ombre 2048 : vraies taches de feuilles sur l'écorce) ; ciel #4E607A à gauche (assez sombre pour le texte) -> #F0C38C à droite.
- **Texte** (calque `t-s7-repousse`), x 96, y 960 – 1300, sur le bas de frondaison à l'ombre (fond <= 12 % de luminance) :
  `qui repousse` révélé lettre à lettre de bas en haut (clip-path, 0,5 s outExpo, 0,1 s d'écart), fixe 59,6 – 60,4, sortie 0,2 s ;
  puis `patiemment` lettre à lettre (0,09 s d'écart) à 60,8 s et `obstinément` d'un bloc en 2 images à 62,0 s ; fixes jusqu'à 63,6 s.
- **Budget** : 600 – 700 ms (8,5k feuilles dans la passe d'ombre ; cône d'ombre cadré sur les 3 m de tronc visibles).

### s8-fruit · 64 – 70 s (1536 – 1679) · matin · LES FRUITS, LA LIBERTÉ

- **On voit** (macro, 100 mm, à 0,9 m) : une branche traverse le cadre du bas gauche au haut droit et, là où était le bourgeon, trois fruits pendent,
  le plus gros à droite du centre ; la grappe occupe ~ 45 % de la hauteur (x 470 – 1000, y 700 – 1560).
- **64,0 – 66,5** : ils gonflent (35 % -> 100 %) et **la branche ploie sous le poids neuf, dans la courbe du dos de midi** (4° – 6°).
- **64,8 – 67,2** (geste héros) : la feuille d'or arrive sur la peau verte comme un doreur la pose, carré par carré, chaque petite feuille se couchant
  avec un pli et un bord déchiré : « peu à peu ». **La dorure s'arrête avant la fin : une plage verte demeure, et de fines stries grenat (#5A0E12)
  restent là où l'or ne prend pas : « amère ».** La liberté s'acquiert, elle n'est pas achevée.
- **66,8 s** : une seule goutte de sève claire, ambrée, se forme sous le fruit et pend (jamais rouge, jamais sombre). **67,2 s** : le fruit principal
  a pris tout l'or qu'il prendra et, à cette image, le mot `liberté` passe à l'or. 67,2 – 68,0 : la dorure gagne le pédoncule et la feuille voisine.
  68,0 – 70,0 : l'image tient ; seul le reflet glisse sur l'or (arc de 8°), la feuille d'or tremble. 69,5 s : la goutte tombe. 70,0 s : la feuille d'or se détache.
- **Lumière** : soleil 20°, contre-jour arrière droit #FFD9A0, 3,8 ; appoint doux #FFE9C8 à 0,8 à gauche ; env 0,9. Haut gauche : frondaison à l'ombre #16241A
  (le fond du texte) ; bas droit : bokeh de ciel clair #F3D6A4. Bloom autorisé (seuil 0,9, force 0,22). MeshStandard seulement (pas de Physical).
- **Texte** (calque `t-s8-fruit`), haut gauche, x 96, y 300 – 700 : `l’amère saveur` / `de la` / `liberté`. Entrée à 64,6 s par mot (opacité 30 % -> 100 % en 0,1 s,
  0,08 s d'écart, sans mouvement). `liberté` ivoire jusqu'à 67,2 s puis or #E3B34C en 0,4 s (couleur seule). Fixe jusqu'à 69,6 s, sortie 0,25 s.
- **Budget** : ~ 450 ms bloom compris.

### s9-dedicace · 70 – 78 s (1680 – 1871) · matin · L'HOMMAGE

- **70,0 – 71,6** : la feuille d'or tombe en se balançant le long de l'arbre ; la caméra descend avec elle et ralentit ; une plaque de dédicace
  en bronze (0,9 x 1,15 m), sertie dans la latérite au pied de l'arbre parmi les fleurs blanches, monte dans le cadre, son inscription taillée
  mais non dorée : des lettres sombres qu'on devine.
- **71,6 s** : la feuille se pose à plat, juste au-dessus de la première lettre. **71,6 – 72,8** (geste héros) : depuis le point de contact,
  l'or envahit la gravure dans l'ordre de lecture (champ de distance ordonné le long des lignes).
- **72,8 – 78,0** : **le seul plan fixe du film.** La caméra ne bouge plus (85 mm, à 4,9 m, plongée de 35°) ; l'ombre des feuilles dérive
  lentement sur le bronze **sans jamais couvrir une ligne de texte** ; trois pétales blancs viennent se poser sur le bord de la plaque.
- **Inscription**, alignée à gauche, toute entre y 420 et y 1290, plaque x 130 – 950 :
  `Hommage` (Inter 600, interlettré +0,22 em, ~ 48 px) · `David` / `Diop` (Playfair Display 800, ~ 210 px, deux lignes) ·
  `1927 – 1960` (Playfair Display 500, ~ 84 px, immanquable) · `Coups de pilon, 1956` (Italic 500, ~ 60 px) · `Présence Africaine` (Inter 500, ~ 44 px).
  >= 2,4 texels par pixel écran, anisotropie 8. Or #E3B34C sur bronze #1B1410 (~ 9:1). 5,2 s de lecture.
- **77,5 – 78,0** : l'ombre de la frondaison se referme, le nom doré est la dernière chose éclairée, le cadre rejoint le noir de marque #0B0B0C.
- **Lumière** : soleil 22°, #FFD9A0, 3,4, à travers la cime ; appoint #FFE9C8 à 0,6 ; env 0,8. Bloom autorisé (le nom seulement).
- **Budget** : ~ 500 ms pendant la chute, presque statique ensuite.

## 7. Son

L'instrumental fourni, intact, est le seul son requis. Aucun bruitage par défaut (la voix enregistrée viendra dessus) ; jamais de son de fouet ni de chaîne.

## 8. Voix off (à enregistrer par Dr Sidibé) — repères d'entrée des vers

| Entrée (s) | Passage du poème | Image |
| --- | --- | --- |
| 1,0 | le titre, l'appel | portail |
| 4,5 | les guerriers, les savanes | allée |
| 14,5 | la grand-mère, le fleuve lointain | la grand-mère de l'autre côté de l'eau (carton 15,0) |
| 18,3 | « jamais connue », le regard, le sang répandu dans les champs | le champ, les coulées (carton 18,4) |
| 24,2 | sang – sueur – travail – esclavage (un mot par arrêt : 24,2 · 26,2 · 28,0 · 29,8) | mur |
| 34,6 | « dis-moi Afrique », le dos, les zébrures, les routes de midi | l'homme qui porte le bloc, à contre-jour (carton 34,7) |
| 44,5 | la voix grave répond | aube, vol vers l'arbre |
| 49,2 | l'arbre robuste et jeune, seul parmi les fleurs blanches et fanées | cadre large (carton 49,4) |
| 58,3 | « C'est l'Afrique ton Afrique qui repousse », patiemment, obstinément | croissance (cartons 58,35 et 61,2) |
| 64,4 | les fruits, la liberté | fruit doré |
| 70 – 78 | silence | dédicace |
| 78 – 83,75 | silence | noir, puis signature |

Tolérance : +/- 1,5 s par station. Les durées de scène sont centralisées dans `assets/scenes/manifest.js` pour recaler le film sur l'enregistrement.

## 9. BANNED

Une statue qui bouge ; un visage ; des doigts ; un coup, un fouet levé, une plaie, une goutte rouge ; un porteur prosterné front au sol ; un zoom à travers un fer ;
masques, tambours, carte de l'Afrique, acacia devant un disque orange, bouclier ovale et torse nu ; halo, orbes, particules décoratives ; fondus enchaînés entre mondes ;
texte qui dérive après s'être posé ; poussée lente pendant qu'on lit le titre ; vide noir ; logo en coin ; tout centré ; sous-titres.
Après le premier rendu : nommer ici tout défaut par défaut constaté, et le corriger.

## 10. QA — images à contrôler

| Image (s) | Ce qu'elle doit montrer |
| --- | --- |
| 0 (0,0) | couverture finie, titre d'or lisible en vignette 270 x 480, monde visible sur >= 30 % |
| 216 (9,0) | le soleil franchit l'épaule de bronze : sculpture modelée, pas un mannequin |
| 380 (15,8) | « Je ne t’ai jamais connue » >= 7:1 sur l'eau ; grand-mère lointaine et son reflet |
| 500 (20,8) | débordement : grenat sur terre rouge, se lit « sang » sans le son |
| 600 (25,0) | SANG rempli, à ras bord, ombres dures vers le bas |
| 780 (32,5) | ESCLAVAGE en fer, le plus lourd des quatre |
| 806 (33,6) | pied du mur : fer ouvert, empreintes ; **à valider par Dr Sidibé** |
| 840 (35,0) | le porteur de trois quarts : pas une prière, pas de visage ; texte >= 12:1 ; **à valider** |
| 936 (39,0) | les sept sillons : sobres ; **à valider** |
| 1020 (42,5) | la corde enroulée au repos ; **à valider** |
| 1056 (44,0) | raccord d'ombre : pas d'image noire (bande d'horizon >= 12 % de luminance) |
| 1248 (52,0) | l'arbre seul, 62 % du cadre, ourlé de lumière ; souche visible ; <= 750 ms |
| 1420 (59,2) | « qui repousse » lisible ; la croissance se lit comme une croissance |
| 1500 (62,5) | l'affiche : l'arbre a dépassé le cadre d'avant |
| 1600 (66,7) | dorure en cours, plage verte et stries grenat, « liberté » encore ivoire |
| 1632 (68,0) | « liberté » en or ; reflet sur l'or, pas de halo |
| 1760 (73,3) | plaque entièrement dorée, les six lignes lisibles, dates immanquables |
| 1871 (77,96) | noir de marque #0B0B0C, le nom dernier éclairé |

Déterminisme : `snapshot --at 30,5,30` -> les deux images à 30 s identiques à l'octet. `check --json` : 0 erreur.
