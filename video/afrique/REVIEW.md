# REVIEW — « Afrique mon Afrique », hommage à David Diop (9:16, 83,75 s)

Revue du film construit. Ce fichier dit ce qui a été **mesuré**, ce qui a seulement été **regardé**, ce que trois
relecteurs indépendants ont trouvé sur le premier rendu, ce qui a été corrigé avant le second, ce qui reste faible, et ce
que Dr Sidibé doit valider lui-même.

## 0. Verdict

Le film est un **objet 3D stylisé et procédural** (sculpture mémorielle, matières calculées), pas une image
« ultra-réaliste ». Le premier rendu (82,5 s) n'était **pas publiable** : trois relecteurs indépendants l'ont noté
4/10 (réalisation), 4/10 (dignité et public) et 6/10 (lisibilité), avec deux points bloquants sur 34 – 44 s.
Le second rendu corrige les points bloquants et la plupart des points majeurs (§ 2). Il n'a **pas** été renoté par les
relecteurs : les notes ci-dessus décrivent le premier rendu, pas le fichier livré.

Ce qui tient : la page de garde, l'allée des guerriers à contre-jour, le mur des quatre mots, l'arbre qui repousse,
la plaque finale. Ce qui reste en dessous d'un niveau « studio » : le modelé des figures, le feuillage, les matières de près (§ 3).

## 1. Méthode

| Contrôle | Outil | Résultat |
| --- | --- | --- |
| Contrat HyperFrames (lint, exécution, mise en page, contraste, mouvement, audio) | `npx hyperframes check --json` | voir § 6 |
| Syntaxe de chaque scène et de chaque kit | `node --check` | 0 erreur |
| Chaque scène, image par image | `tools/bench.cjs` (3D seule) puis `hyperframes snapshot` (3D + textes) | planches-contact relues avant et après chaque correction |
| Premier rendu complet | 40 images extraites du MP4, relues ; `ffprobe`, `blackdetect`, niveau audio | conforme au contrat, insuffisant à l'image |
| Revue indépendante du premier rendu | trois relecteurs sans contexte, chacun sur des images extraites du MP4 : réalisation, dignité et public, lisibilité (mesures de contraste, de taille et de durée) | 4/10 · 4/10 · 6/10, 41 constats horodatés |
| Second rendu | `ffprobe`, `blackdetect`, images extraites relues | voir § 6 |

Mesuré : durée, format, cadence, contraste et taille des textes, durée d'affichage des cartons, niveau sonore, images noires.
Regardé seulement (jugement, pas une mesure) : la dignité des figures, la justesse des raccords, le rythme.

Non fait : l'aperçu dans l'application HyperFrames avant le rendu ; un visionnage **en mouvement** par un tiers (les
relecteurs ont travaillé sur des images fixes) ; l'écoute de la musique contre l'image ; une nouvelle revue indépendante du second rendu.

## 2. Ce que la revue du premier rendu a trouvé, et ce qui a été fait

| Moment (1er rendu) | Constat des relecteurs | Gravité | Correction dans le second rendu |
| --- | --- | --- | --- |
| 34 – 44 s | le porteur se lisait comme un animal de bât sans tête, sous le mot « Afrique » ; macro du dos « fourrure » et bandes rouges | bloquant | figure refaite : **un homme debout, en marche, tête visible de profil, qui porte un bloc sur le dos** ; un seul plan continu de profil ; macro, cordes et sillons supprimés |
| 15,5 – 17,7 s | voile gris à bords droits derrière le texte, posé sur la tête de la grand-mère | bloquant | grand-mère **lointaine, de l'autre côté de l'eau** ; le vers est posé **sur le fleuve**, sous elle |
| 14 – 18 s | la grand-mère se lisait comme un roi sur un trône ; « Je ne t'ai jamais connue » semblait s'adresser à elle | majeur | foulard noué lisible en silhouette ; vers remplacé par « que chante ma grand-mère au bord de son fleuve lointain » ; « Je ne t'ai jamais connue » passe sur le champ vide (18,4 – 21 s) |
| 34,5 – 37,7 s | « Afrique dis-moi Afrique » seul, posé sur la charge : une étiquette, pas une question | majeur | la question entière : « Afrique dis-moi Afrique / Est-ce donc toi / ce dos qui se courbe », dans le ciel |
| 44 – 58 s | l'arbre sans texte : la réponse du poème n'était lisible qu'avec le son | majeur | carton « cet arbre robuste et jeune » (49,4 – 53,3 s) |
| 18 – 24 s | coulées plates, à bouts carrés, l'une blanche | majeur | sept langues grenat bombées, à pointe arrondie, déjà en marche à l'ouverture du plan |
| 24 – 33,5 s | pierre « liège », barres noires à la règle au-dessus des mots, tirets détachés dessous | majeur | grès à grain fin ; **une seule matière grenat** ; coulées effilées, de lettre à lettre, avec goutte de tête |
| 30,8 – 32 s | ESCLAVAGE : le mot le plus petit et le plus bref | mineur | mot élargi et espacé, tenu 1,5 s (le plus long des quatre) |
| 32,3 – 34 s | fer illisible (« anneaux de caoutchouc »), empreintes « bonshommes de neige », plan trop court | majeur | deux demi-bracelets à charnière, chaîne à maillons alternés jusqu'à un anneau scellé ; empreintes de pied nu (talon, voûte, cinq orteils) ; plan tenu 1,4 s ; ombre de contact au pied du mur |
| 58 – 64 s | la repousse à peine visible (0,7 s sous un recul de caméra, cime hors cadre) | majeur | cadre large presque fixe qui contient l'arbre adulte : il passe de 28 % à 51 % de la hauteur de l'image |
| 65 – 69,5 s | dorure en damier, plage verte en escalier, fruit « boule chromée », goutte flottante | majeur | front d'or irrégulier et lisse, liseré clair, or mat ; plage verte et goutte supprimées |
| 0 – 3,5 s | deux caissons vides sur le portail ; le poète n'est nommé qu'à 71 s | majeur | caissons gravés : « Hommage à David Diop · poète · 1927 – 1960 » et « Coups de pilon · Présence Africaine, 1956 » |
| 3,2 – 3,9 s | titre tronqué au bord du cadre | mineur | fondu avancé de 0,4 s |
| 72,2 – 77,5 s | plaque figée 5,3 s ; tige de fleur sous « Présence Africaine » ; or terne ; « Hommage » sans « à », « poète » absent | majeur / mineur | lente avancée, deux rafales dans les fleurs, deux passages de lumière ; aucune tige devant le texte ; or plus clair ; « Hommage à » et « poète » ajoutés |
| 77,5 – 82,5 s | le logo arrivait 0,5 s après l'épitaphe, dans le même or que le nom du poète | majeur | 1,25 s de noir, puis « Un hommage présenté par » au-dessus du logo |
| 78 – 82,5 s | titre et devise du logo sous 28 px | mineur | logo agrandi de 25 % |
| quatre cartons | voiles visibles, à bords coupés | majeur | dégradés pleine largeur (ciel, eau) ou voile radial qui s'éteint avant son bord |
| 15,5 s | le « J » italique de Playfair se lisait « F » | majeur | « Je ne t'ai » en romain |
| fichier | 683 Mo, aucune version WhatsApp | majeur | versions de diffusion encodées (§ 6) |
| son | musique à −15,3 LUFS : une voix ne passera pas dessus | mineur | signalé ; mixage à refaire à la réception de la voix |

## 3. Ce qui reste faible (par ordre d'importance)

1. **Aucune figure n'a de visage.** Guerriers, grand-mère et porteur sont des sculptures stylisées (tête ovoïde, pas de traits).
   C'est un parti pris de statuaire mémorielle, mais un relecteur l'a relevé comme un manque. Le gros plan du guerrier
   (9 – 12 s) est le moment où cela se voit le plus. Un modelé de niveau « musée » demande des modèles sculptés à la main, hors de ce pipeline.
2. **Le porteur** est lisible et digne en silhouette de profil ; de près, le modelé est sommaire. Il n'est filmé que de loin.
3. **L'arbre** : feuilles en cartes plates d'un vert uniforme, rameaux nus qui dépassent de la cime.
4. **Les matières de près** (portail, sol au pied du mur, socle de la plaque) gardent un grain calculé.
5. **Raccords** : six procédés différents en 84 s, dont deux passages par un blanc crème (14,0 et 34,0 s).
6. **Fleurs** : fraîches du début à la fin ; les « fleurs blanches et fanées » du poème ne sont pas fanées.
7. **Signature** : le logo reste immobile 3 s ; la devise du logo est en anglais.

## 4. Écarts entre le film construit et `SPEC.md`

| Scène | Prévu | Construit | Raison |
| --- | --- | --- | --- |
| s1 | portail qui s'ouvre | vantail fixe, on passe par l'ouverture ; caissons gravés du nom du poète | la page de garde doit dire à qui l'on rend hommage |
| s3 | vasque, reflet, débordement en macro | grand-mère lointaine au bord de l'eau, puis sept coulées grenat dans les sillons | la vasque et le reflet ne tenaient pas visuellement |
| s4 | quatre mots, quatre matières | quatre mots, une seule matière grenat qui coule de l'un à l'autre | fidèle à la chaîne du poème ; deux mots noirs et deux grenat semblaient un accident |
| s5 | porteur agenouillé de trois quarts, sillons d'ocre en macro, corde au repos | **homme debout en marche**, de profil, bloc sur le dos ; **ni fouet, ni corde, ni sillons** | la figure agenouillée se lisait comme un animal : point bloquant de la revue |
| s7 | hélice montante autour de l'arbre | cadre large fixe | la croissance doit se lire d'un seul regard |
| s8 | fruit au sommet de l'arbre, plage amère, goutte de sève | rameau dédié devant l'arbre flou, or mat intégral | la plage et la goutte se lisaient comme des défauts |
| s9 | la feuille tombe sur une stèle | plaque de bronze posée au sol, parmi les fleurs | cadre plus simple, nom plus grand |
| fin | signature à 78 s | noir 78 – 79,25 s, signature 79,25 – 83,75 s avec « Un hommage présenté par » | l'épitaphe a son silence ; le logo dit son rôle |
| Tous | aperçu dans l'application avant rendu | rendu direct | production sans arrêt demandée (« Continuer ») |

## 5. À valider par Dr Sidibé avant toute diffusion

| Moment | Ce qu'il faut regarder | Question |
| --- | --- | --- |
| 0 – 3,3 s | « Hommage à David Diop · poète · 1927 – 1960 · Coups de pilon · Présence Africaine, 1956 » | le libellé convient-il ? (dans le recueil, le poème s'intitule « Afrique » : à vérifier sur l'édition) |
| 9 – 12 s | le guerrier sans visage en gros plan | parti pris assumé, ou à éloigner ? |
| 14 – 18 s | la grand-mère de terre cuite, lointaine | est-ce bien une aïeule, ou encore une figure de pouvoir ? |
| 32 – 34 s | fer ouvert, chaîne scellée au mur, empreintes de pied nu | l'image est-elle juste, ou de trop ? |
| 34 – 44 s | l'homme qui porte le bloc, « Est-ce donc toi ce dos qui se courbe » | la figure est-elle digne ? |
| 64 – 70 s | le fruit d'or, « l'amère saveur de la liberté » | l'or dit-il la liberté, ou la richesse ? |
| 70 – 78 s | la plaque | libellé, et mention de l'éditeur |
| 79 – 84 s | « Un hommage présenté par » + logo, devise en anglais | la signature est-elle à sa place après une épitaphe ? |

**Droits.** Le poème est protégé (David Diop est mort en 1960 ; l'œuvre est publiée par Présence Africaine). Le film
affiche maintenant **davantage d'extraits** qu'au premier rendu (six cartons). La mention de l'éditeur à l'écran ne vaut
pas autorisation. Une diffusion publique ou institutionnelle, et à plus forte raison une lecture intégrale en voix off,
demandent l'accord de l'éditeur. Ceci est une précaution d'usage, pas un avis juridique.

**Musique.** « Orange, un engagement » est provisoire : composée pour une autre campagne. À remplacer par un morceau
dédié avant diffusion publique. La signature (79,25 – 83,75 s) joue presque en silence : la musique s'éteint vers 79,5 s.

**Voix.** Aucune voix off dans ce fichier. À sa réception, la musique devra être baissée d'environ 11 dB sous la voix.

## 6. Fichier livré

Renseigné après le second rendu : voir la fin de ce fichier.
