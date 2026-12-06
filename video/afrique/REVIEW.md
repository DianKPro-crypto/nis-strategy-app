# REVIEW — « Afrique mon Afrique », hommage à David Diop (9:16, 83,75 s)

Revue du film construit. Ce fichier dit ce qui a été **mesuré**, ce qui a seulement été **regardé**, ce que les
relecteurs indépendants ont trouvé sur chacun des quatre rendus, ce qui a été corrigé à chaque passe, ce qui
reste faible, et ce que Dr Sidibé doit valider lui-même. Le fichier livré est le **quatrième rendu**.

## 0. Verdict

Le film est un **objet 3D stylisé et procédural** (sculpture mémorielle, matières calculées), pas une image
« ultra-réaliste ».

| Rendu | Réalisation | Dignité et public | Lisibilité | Points bloquants | Diffusable |
| --- | --- | --- | --- | --- | --- |
| 1er (82,5 s) | 4/10 | 4/10 | 6/10 | 2 (le porteur, 34 – 44 s) | non |
| 2e (83,75 s) | 5/10 | 6/10 | non noté (relecteur interrompu par une limite d'usage) | 0 | cercle privé (WhatsApp) : oui · institutionnel : non |
| 3e (83,75 s) | 5,5/10 | 6,5/10 | 6/10 | 0 | cercle privé : oui · institutionnel : non |
| **4e (83,75 s), livré** | **6/10** | **7/10** | **7,5/10** | **0** | cercle privé : oui (3 relecteurs sur 3) · institutionnel : non (2 sur 3) |

Notes données par trois relecteurs indépendants, sans contexte, sur des images extraites du fichier rendu (une par
seconde) ; ce ne sont pas les notes de l'auteur. Le mouvement n'a été jugé par aucun d'eux.

Ce qui tient, selon eux : la page de garde lisible dès la première image, l'allée des guerriers à contre-jour, le fer
ouvert et les empreintes qui s'éloignent (« l'image la plus intelligente du film »), le porteur en silhouette sous la
question du poème, l'arbre qui repousse près de la souche, la mangue, la plaque. Les textes sont propres, grands, sans
voile pleine largeur, dans la zone sûre.

Ce qui tient le film sous le niveau institutionnel (§ 3) : le mur des quatre mots, qui se lit comme un aplat graphique ;
trois langages visuels qui cohabitent (bronzes en silhouette, mur plat, arbre et fleurs stylisés) ; les proportions
trapues du porteur tant qu'il est éclairé ; la devise commerciale en anglais juste après l'épitaphe ; l'absence
d'accord de l'éditeur. Les deux derniers points ne relèvent pas de la réalisation : ils demandent une décision de
Dr Sidibé (§ 5).

## 1. Méthode

| Contrôle | Outil | Résultat |
| --- | --- | --- |
| Contrat HyperFrames (lint, exécution, mise en page, contraste, mouvement, audio) | `npx hyperframes check --json` | voir § 6 |
| Syntaxe de chaque scène et de chaque kit | `node --check` | 0 erreur |
| Chaque scène, image par image | `tools/bench.cjs` (3D seule) puis `hyperframes snapshot` (3D + textes) | planches-contact relues avant et après chaque correction |
| Premier rendu complet | 40 images extraites du MP4, relues ; `ffprobe`, `blackdetect`, niveau audio | conforme au contrat, insuffisant à l'image |
| Revue indépendante du premier rendu | trois relecteurs sans contexte, chacun sur des images extraites du MP4 : réalisation, dignité et public, lisibilité (mesures de contraste, de taille et de durée) | 4/10 · 4/10 · 6/10, 41 constats horodatés |
| Second rendu | `ffprobe`, `blackdetect`, niveau audio, 84 images (une par seconde) relues | conforme ; voir § 6 |
| Revue indépendante du second rendu | trois relecteurs sans contexte sur les images du second rendu ; **deux rapports rendus** (réalisation, dignité et public), le troisième (lisibilité) interrompu par une limite d'usage | 5/10 · 6/10, aucun point bloquant, 12 constats majeurs (7 sur la dignité, 5 sur la réalisation) |
| Troisième rendu | images de banc avant rendu pour chaque plan modifié, `hyperframes snapshot` (textes et signature), contraste mesuré sur les cartons modifiés, `ffprobe`, `blackdetect`, niveau audio, images extraites relues | voir § 6 |
| Revue indépendante du troisième rendu | trois relecteurs sans contexte, trois rapports rendus | 5,5/10 · 6,5/10 · 6/10, aucun point bloquant (§ 2 ter) |
| Corrections du quatrième rendu | sept groupes de corrections ; pour chacun, un vérificateur indépendant qui n'a pas écrit la correction juge des images de banc selon des critères fixés d'avance | cinq groupes acceptés ; page de garde corrigée selon le refus ; champ et grand-mère refusés une fois, refaits, relus par l'auteur seulement avant le rendu |
| Quatrième rendu | `ffprobe`, `blackdetect`, niveau audio, 85 images (une par seconde) extraites du fichier et relues, `hyperframes check --json` | voir § 6 |
| Revue indépendante du quatrième rendu | trois relecteurs sans contexte sur les images du fichier rendu ; tout point bloquant est repris par un second relecteur sceptique | voir § 0 |

Mesuré : durée, format, cadence, contraste et taille des textes, durée d'affichage des cartons, niveau sonore, images noires.
Regardé seulement (jugement, pas une mesure) : la dignité des figures, la justesse des raccords, le rythme.

Non fait : l'aperçu dans l'application HyperFrames avant le rendu ; un visionnage **en mouvement** par un tiers (les
relecteurs ont travaillé sur des images fixes : le rythme, les raccords et la croissance de l'arbre n'ont été jugés par
personne d'autre que l'auteur) ; l'écoute de la musique contre l'image ; la revue de lisibilité du second rendu.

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

## 2 bis. Ce que la revue du second rendu a trouvé, et ce qui a été fait dans le troisième

Aucun point bloquant. Les deux relecteurs concluent : diffusable en cercle privé, pas encore à un niveau institutionnel.

| Moment | Constat des relecteurs (second rendu) | Gravité | Troisième rendu |
| --- | --- | --- | --- |
| 34 – 44 s | le porteur est **nu** (fesse modelée de profil), mains en boules ; sous la lumière plate de midi il se lit « figurine de pâte à modeler » ; la meilleure image est la silhouette du couchant (43,5 s) | majeur | **pagne noué** (ceinture, nœud, pan sur la hanche) ; bras dans le plan du profil, **mains à plat sur la pierre** ; front, nez et mâchoire esquissés ; **contre-jour pendant tout le plan** : le soleil, bas derrière la figure, descend de 27° à 4° ; plus de saut de reflets |
| 24 – 31 s | ESCLAVAGE est le plus petit des quatre mots (capitales de 219, 181, 140 et 110 px) ; coulées fines comme des fils : « des pancartes suspendues » | majeur | **même corps pour les quatre mots** (capitales de 115 px mesurées sur le rendu, ESCLAVAGE le plus large et tenu le plus longtemps), chacun sur une pierre entière ; coulées de 10 à 13 px (mesurées), et coulées courtes qui s'arrêtent en route |
| 18 – 31 s | deux rouges : coulées « brique » dans le champ, presque noires sur le mur | majeur | le mur reprend le **grenat du champ** (il reste rouge dans l'ombre de la taille) |
| 24 – 34 s | la pierre se lit « panneau de liège » | majeur | grain plus fin, tons resserrés, une teinte légère par pierre ; reste une matière calculée (§ 3) |
| 32 – 34 s | empreintes « autocollants », ombres de la chaîne décalées (elle flotte) | majeur | empreintes **en creux** (un bord s'éclaire, l'autre s'ombre), semelle d'un seul tenant ; sol aplani : le fer et les maillons reposent dans le sable |
| 58 – 64 s | la réponse du poème, « C'est l'Afrique ton Afrique », n'est jamais à l'écran | majeur | carton « C’est l’Afrique / ton Afrique / qui repousse » (58,35 – 61,0 s), puis « patiemment / obstinément » |
| 79 – 84 s | le logo apparaît avant la ligne « Un hommage présenté par » | majeur | la ligne entre seule (79,3 s), le logo 0,6 s après |
| 14 – 18 s | grand-mère : effigie frontale, chignon, fente sombre sur la poitrine | majeur | coiffe plus large que la tête, plate, nouée sur le côté ; fente supprimée ; la pose frontale demeure |
| 64 – 70 s | feuilles à facettes, pédoncules droits | majeur | limbe plus fin, pédoncules courbes |
| 79 – 84 s | devise du logo en anglais après un hommage | majeur | **non traité : décision de Dr Sidibé** (la devise fait partie du logo) |
| — | mention de droits | majeur | **non traité : démarche à faire auprès de l'éditeur** (§ 5) |
| 44 – 64 s | tilleul à facettes, feuilles en cartes | majeur | non traité (§ 3) |
| divers | matières du portail, fleuve sans reflet, guerriers sans visage, fer ouvert montré avant le dos courbé | mineur | non traité ; l'ordre fer / dos est une décision de récit (§ 5) |

## 2 ter. Ce que la revue du troisième rendu a trouvé, et ce qui a été fait dans le quatrième

Trois relecteurs sans contexte sur les images du troisième rendu : réalisation 5,5/10, dignité et public 6,5/10,
lisibilité 6/10, aucun point bloquant. Dans le quatrième rendu, chaque groupe de corrections a été relu par un
vérificateur indépendant sur ses propres images, avant le rendu complet (mesures citées : celles du vérificateur).

| Moment | Constat des relecteurs (troisième rendu) | Quatrième rendu | Vérificateur |
| --- | --- | --- | --- |
| 24 – 34 s | pierre « liège », mots posés comme des pancartes, taches en fils, empreintes lues en bosses | mur refait : grès clair appareillé, quatre mots de même corps (capitales 106 px) creusés puis emplis d'un rouge sombre (contraste 5,5 à 6,0:1 sur la pierre), traînées qui suivent les joints, empreintes en creux (relief éclairé depuis le haut de l'image) | accepté, six critères sur six ; reste : les lettres se lisent plutôt en relief qu'en creux |
| 14 – 18 s | grand-mère : effigie frontale, « un roi », fente sombre | figure assise de trois quarts, tête inclinée vers l'eau, coiffe nouée plus large que le visage, châle des épaules aux coudes, dos rond | première version refusée (« un aîné en calot ») ; silhouette reprise ensuite, relue par l'auteur seulement |
| 18 – 24 s | coulées en tubes, champ strié | le liquide est peint au fond des sillons (rive irrégulière, terre mouillée), grenat presque noir ; le sol étiré qui se lisait « fourrure » est remplacé par de **vraies mottes en volume** | liquide accepté ; sol refusé en première version, refait, relu par l'auteur seulement |
| cartons | voiles pleine largeur visibles, durées de lecture courtes | plus aucun dégradé pleine largeur : voile local ≤ 30 % sous les lignes, ou encre sombre sur ciel clair ; durées allongées | contraste encre ≥ 7:1 (porteur) ; 6,6:1 sous « Je » avant correction du vignettage |
| 0 – 4 s | bloc de titre hors de la zone sûre, ligne de l'éditeur petite | recul de 4 %, filet extérieur dans y 277 – 1568 ; « Présence Africaine, 1956 » agrandie (corps 74) | refusé sur la seule ligne de l'éditeur (19 px d'œil), corrigé |
| 4 – 14 s | bandes vertes sur le bronze, disque solaire blanc brûlé, frange sombre autour des têtes, gros plans sans visage trop longs | bronze sans vert-de-gris ; soleil chaud à bord doux (254, 225, 178) ; silhouettes nettes (transition de 1 à 5 px au lieu de 36 à 52) ; plan large tenu 2 s de plus, gros plans ramenés de 6 s à 2,2 s et en silhouette | accepté, sept critères sur sept |
| 34 – 44 s | bloc à entailles « objet taillé », ciel froid à l'ouverture, tiret clair sur le socle | bloc monolithe à arêtes cassées, ciel chaud dès la première image, socle sans tiret | accepté, cinq critères sur cinq |
| 44 – 70 s | feuillage d'un vert uniforme, moignons, fleurs jamais fanées, fruit « boule », pédoncules droits | voir § 3 et § 6 (groupe « arbre ») | voir § 6 |
| 70 – 78 s | cadre de la plaque à texture répétée | cadre de pierre sombre et unie ; « Coups de pilon » et « Présence Africaine, 1956 » agrandis | relu par l'auteur |
| 78 – 84 s | ligne « Un hommage présenté par » petite et tardive | corps 50 px, entre à 78,9 s, 0,35 s avant le logo | relu par l'auteur |

## 3. Ce qui reste faible (quatrième revue, par ordre d'importance)

| # | Moment | Constat des relecteurs (4e rendu) | Gravité | Correction possible |
| --- | --- | --- | --- | --- |
| 1 | 80,5 – 83,75 s | le logo porte deux lignes en anglais, dont la devise « Designed for Those Who Cannot Fail », juste après l'épitaphe ; ces lignes font 21 à 23 px de haut, sous le seuil de 28 px | majeur (dignité, lisibilité) | signature sobre pour ce film : monogramme, nom, une ligne en français ; noir tenu 1,5 s. **Décision de Dr Sidibé** |
| 2 | 24,5 – 31,5 s | mur filmé de face, sans lumière rasante : « papier kraft », lettres lues en relief brillant et non en creux ; traînées régulières sur toute la hauteur, qui se décalent à chaque joint | majeur (2 relecteurs) | caméra de biais 15 à 25°, lumière rasante, lettres en creux mates, traînées limitées à l'assise sous chaque mot |
| 3 | 34,5 – 38,5 s | porteur éclairé : jambes courtes, bras épais, grosse tête, « figurine moulée » ; juste dès qu'il est en silhouette (à partir de 39 s) | majeur | ouvrir le plan déjà à contre-jour complet, ou allonger les jambes et réduire la tête de 15 % |
| 4 | 44,5 – 63,5 s ; 57,5 s | arbre : tronc en tube, feuilles planes, soleil blanc brûlé dans la cime ; gros plan du tronc et de la souche à texture étirée | majeur | feuilles translucides à contre-jour, soleil derrière le tronc ; supprimer le gros plan de 57,5 s |
| 5 | 10,5 – 13,5 s | à 11,5 s, cadre presque vide ; encoche claire à la douille des fers de lance | majeur (réalisation) | fermer la douille, garder une tête et une épaule dans le cadre |
| 6 | 18,5 – 23,5 s | liquide mat, « ruban de velours », sans reflet | majeur (réalisation) · mineur (dignité) | surface lisse qui prend le ciel, marge de terre mouillée, bandes plus étroites d'un tiers |
| 7 | 0 – 3,5 s | le « portail de bronze » se lit comme une reliure de cuir dans un mur orangé | majeur (réalisation) · mineur (dignité) | une seule matière de bronze sombre pour le cadre et le vantail |
| 8 | 14 – 18 s ; 35 – 39 s | les deux cartons les plus longs sont complets moins de 4 s (4,1 et 4,45 s demandées) | majeur (lisibilité) | finir l'apparition 0,5 s plus tôt ; tenir le carton du porteur jusqu'à 40,5 s |
| 9 | 14,5 – 17,5 s | grand-mère reconnue comme une aïeule assise en foulard (corrigé), mais surface « fondue » et figure trop proche pour « lointain » | mineur | la réduire à 60 %, l'assombrir vers la silhouette |
| 10 | 65,5 – 69,5 s | la mangue devient un « œuf d'or poli » | mineur | garder une peau de fruit ambrée, l'or pour le mot « liberté » |
| 11 | divers | orteils des empreintes en points ronds, rides du sable trop régulières ; plaque peu lisible avant la dorure (70,5 – 72 s) ; « lointain » seul sur une quatrième ligne ; amorces en italique maigre sur les fleurs claires | mineur | — |

Jugement de l'auteur : les points 2, 3, 4 et 8 sont à la portée de ce pipeline (une passe, un rendu d'une heure). Des
visages et un modelé de niveau « musée » ne le sont pas : ils demandent des modèles sculptés à la main.

## 4. Écarts entre le film construit et `SPEC.md`

| Scène | Prévu | Construit | Raison |
| --- | --- | --- | --- |
| s1 | portail qui s'ouvre | vantail fixe, on passe par l'ouverture ; caissons gravés du nom du poète | la page de garde doit dire à qui l'on rend hommage |
| s2 | bronze patiné de vert-de-gris, longs gros plans | bronze sans vert, plan large tenu 4 s, gros plan en pure silhouette (2,2 s) | les bandes vertes et les têtes sans visage en pleine lumière se lisaient comme des défauts |
| s3 | vasque, reflet, débordement en macro | grand-mère lointaine de trois quarts au bord de l'eau, puis champ labouré à mottes où un liquide grenat sombre emplit le fond des sillons | la vasque et le reflet ne tenaient pas visuellement ; les coulées en relief se lisaient comme des tubes |
| s4 | quatre mots, quatre matières, ESCLAVAGE le plus lourd | quatre mots de **même corps**, sur grès clair, creusés et emplis d'un seul rouge sombre, traînées le long des joints ; ESCLAVAGE le plus large et le plus long à l'écran | fidèle à la chaîne du poème ; une litanie gravée n'a qu'un corps |
| s5 | porteur agenouillé de trois quarts, à midi, sillons d'ocre en macro, corde au repos | **homme debout en marche, ceint d'un pagne**, de profil, bloc sur le dos, **à contre-jour** (après-midi puis couchant) ; **ni fouet, ni corde, ni sillons** | la figure agenouillée se lisait comme un animal (point bloquant de la première revue) ; nue et en pleine lumière, elle manquait de tenue (seconde revue) |
| s7 | hélice montante autour de l'arbre | cadre large fixe | la croissance doit se lire d'un seul regard |
| s8 | fruit au sommet de l'arbre, plage amère, goutte de sève | rameau dédié devant l'arbre flou, **mangue** à lenticelles qui se dore entièrement | la plage et la goutte se lisaient comme des défauts |
| s9 | la feuille tombe sur une stèle | plaque de bronze posée au sol, parmi les fleurs | cadre plus simple, nom plus grand |
| fin | signature à 78 s | noir 78 – 78,9 s, ligne « Un hommage présenté par » à 78,9 s, logo à 79,25 s, fin à 83,75 s | l'épitaphe a son silence ; le logo dit son rôle |
| Tous | aperçu dans l'application avant rendu | rendu direct | production sans arrêt demandée (« Continuer ») |

## 5. À valider par Dr Sidibé avant toute diffusion

| Moment | Ce qu'il faut regarder | Question |
| --- | --- | --- |
| 0 – 3,3 s | « Hommage à David Diop · poète · 1927 – 1960 · Coups de pilon · Présence Africaine, 1956 » | le libellé convient-il ? (dans le recueil, le poème s'intitule « Afrique » : à vérifier sur l'édition) |
| 9 – 12 s | le guerrier sans visage en gros plan | parti pris assumé, ou à éloigner ? |
| 14 – 18 s | la grand-mère de terre cuite, lointaine | est-ce bien une aïeule, ou encore une figure de pouvoir ? |
| 32 – 34 s | fer ouvert, chaîne scellée au mur, empreintes de pied nu | l'image est-elle juste, ou de trop ? et faut-il montrer le fer ouvert **avant** le dos courbé ? |
| 24 – 31 s | quatre mots rouges qui coulent l'un dans l'autre | les coulées disent-elles la chaîne du poème, ou sont-elles de trop ? |
| 34 – 44 s | l'homme au pagne qui porte le bloc, à contre-jour, « Est-ce donc toi ce dos qui se courbe » | la figure est-elle digne ? le pagne est-il juste ? |
| 58 – 61 s | « C’est l’Afrique ton Afrique qui repousse » | le vers est-il bien cité (coupe, apostrophes) ? |
| 64 – 70 s | le fruit d'or, « l'amère saveur de la liberté » | l'or dit-il la liberté, ou la richesse ? |
| 70 – 78 s | la plaque | libellé, et mention de l'éditeur |
| 79 – 84 s | « Un hommage présenté par » + logo, devise en anglais | **premier point de la quatrième revue** : garder l'outro complète, ou une signature sobre en français pour ce film ? |
| fin | aucune mention de droits à l'écran | ajouter « Extraits de … © Présence Africaine » (libellé à convenir avec l'éditeur) ? |

**Droits.** Le poème est protégé (David Diop est mort en 1960 ; l'œuvre est publiée par Présence Africaine). Le film
affiche maintenant **davantage d'extraits** qu'au premier rendu (sept cartons, dont le vers-réponse). La mention de l'éditeur à l'écran ne vaut
pas autorisation. Une diffusion publique ou institutionnelle, et à plus forte raison une lecture intégrale en voix off,
demandent l'accord de l'éditeur. Ceci est une précaution d'usage, pas un avis juridique.

**Musique.** « Orange, un engagement » est provisoire : composée pour une autre campagne. À remplacer par un morceau
dédié avant diffusion publique. La signature (78,9 – 83,75 s) joue presque en silence : la musique s'éteint vers 79,5 s.

**Voix.** Aucune voix off dans ce fichier. À sa réception, la musique devra être baissée d'environ 11 dB sous la voix.

## 6. Fichiers livrés

Dans `renders/` (dossier hors dépôt : les fichiers sont remis directement). Tailles en mégaoctets décimaux.

**Quatrième rendu (6 décembre 2026) — la version à diffuser.** Mesuré avec `ffprobe`, `blackdetect` et `volumedetect` ;
85 images (une par seconde) extraites du fichier et relues.

| Fichier | Format | Durée | Taille | Usage |
| --- | --- | --- | --- | --- |
| `afrique-mon-afrique_hommage-david-diop_9x16_v4.mp4` | 1080 × 1920, 24 i/s, H.264, AAC 48 kHz stéréo, 2010 images | 83,75 s | 707,8 Mo | master (archive) |
| `…_9x16_v4_whatsapp.mp4` | 720 × 1280, H.264 1,5 Mb/s, AAC, 2010 images | 83,75 s | 15,6 Mo | WhatsApp (Statut : moins de 90 s) |
| `…_9x16_v4_HD.mp4` | 1080 × 1920, H.264 plafonné à 8 Mb/s, AAC | 83,75 s | 74,5 Mo | projection, envoi par courriel ou lien |
| `…_9x16_v4_HD_musique-basse-pour-voix.mp4` | comme la HD, musique baissée de 11 dB | 83,75 s | 74,5 Mo | lit musical pour poser la voix |

- Écran noir détecté : 77,92 – 80,0 s. Il comprend le silence après l'épitaphe (jusqu'à 78,9 s) puis la ligne « Un hommage présenté par », blanche sur noir, que le détecteur compte comme du noir ; le logo entre à 79,25 s.
- Niveau sonore : moyenne −17,3 dB, crête −2,3 dB (la musique n'a pas changé).
- `npx hyperframes check --json` : `ok: true`, 0 erreur, **1 avertissement** : la ligne « Un hommage présenté par » (x 95 – 992) dépasse la zone sûre latérale de TikTok et de YouTube Shorts ; sans effet sur WhatsApp. À resserrer si le film part sur ces plateformes.
- Coût de calcul : les plans de l'arbre (44 – 64 s) demandent environ 1 s par image ; sans effet sur le fichier.

**Troisième rendu (5 décembre 2026), remplacé par le quatrième.** Mesuré avec `ffprobe`, `blackdetect` et `volumedetect` ;
84 images (une par seconde) extraites du fichier et relues.

| Fichier | Format | Durée | Taille | Usage |
| --- | --- | --- | --- | --- |
| `afrique-mon-afrique_hommage-david-diop_9x16_v3.mp4` | 1080 × 1920, 24 i/s, H.264 High, AAC 48 kHz stéréo, 2010 images | 83,75 s | 702,2 Mo | master (archive) |
| `…_9x16_v3_whatsapp.mp4` | 720 × 1280, H.264 1,5 Mb/s, AAC 128 kb/s, 2010 images | 83,75 s | 15,6 Mo | WhatsApp (Statut : moins de 90 s) |
| `…_9x16_v3_HD.mp4` | 1080 × 1920, H.264 plafonné à 8 Mb/s, AAC 192 kb/s | 83,75 s | 73,1 Mo | projection, envoi par courriel ou lien |
| `…_9x16_v3_HD_musique-basse-pour-voix.mp4` | comme la HD, musique baissée de 11 dB | 83,75 s | 73,1 Mo | lit musical pour poser la voix |

- Écran noir : 77,92 – 79,3 s (le silence voulu après l'épitaphe) ; la ligne « Un hommage présenté par » est seule à l'écran jusqu'à 79,95 s, puis le logo.
- Niveau sonore : moyenne −17,3 dB, crête −2,3 dB (identique au second rendu : la musique n'a pas changé).
- `npx hyperframes check --json` sur le projet du troisième rendu : `ok: true`, 0 erreur, 0 avertissement (lint, exécution, mise en page, contraste 6/6, 51 échantillons d'image, audio).
- Mesuré sur les images du rendu : capitales des quatre mots du mur 115 px ; coulées 10 à 13 px.

**Second rendu (même jour, remplacé par le troisième).** Master 695,0 Mo ; HD 71,7 Mo ; WhatsApp 15,8 Mo ; lit de voix 71,7 Mo.
Même durée, même format. Il reste dans `renders/` sous les noms sans `_v3`.
