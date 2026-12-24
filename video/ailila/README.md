# Aïlila — huile d'argan : les deux films

Sources des deux films verticaux (9:16, 1080 × 1920, 30 images/s) de la marque Aïlila, réalisés avec HyperFrames 0.9.72.

| Dossier | Film | Durée | Musique |
|---|---|---|---|
| `or-liquide/` | « L'or liquide — rituel du soir » (version 3) | 52 s | extrait kora de Dr Sidibé |
| `une-goutte/` | « Une goutte, trois bienfaits » (version 2) | 79 s | extrait de « Huile d'Argan » (Dr Sidibé) |
| `livraison/` | Versions WhatsApp et vignettes des deux films | | |
| `outils/`, `ref/`, `song/` | Scripts de fabrication, logo, repères musicaux | | |

## Modifier et refabriquer

Depuis `video/ailila/` :

```bash
python3 outils/build_film.py or-liquide ref/logo_parts.json   # textes et scènes du film 1
python3 outils/build3.py                                      # textes et scènes du film 2

mkdir -p out review
(cd or-liquide && npx hyperframes@0.9.72 check && npx hyperframes@0.9.72 render -f 30 --crf 14 -o ../out/master.mp4)
(cd une-goutte && npx hyperframes@0.9.72 check && npx hyperframes@0.9.72 render -f 30 --crf 14 -o ../out/v2_master.mp4)
outils/export.sh      # film 1 : HD, WhatsApp, vignette
outils/export3.sh     # film 2 : HD, WhatsApp, vignette
```

Film 2 : le décor animé est dans `une-goutte/assets/motion.js`. Tout est calé sur les mesures de la chanson (114 bpm, 2,105 s par mesure) ; `une-goutte/assets/beat.js` contient l'énergie du morceau, image par image.

## À savoir

- **Provenance des images.** Les plans vidéo du film 1 sont générés par IA (Higgsfield) ; les dessins du film 2 sont des illustrations. Ne pas les présenter comme des prises de vue réelles.
- **Allégations.** Composition moyenne de l'huile d'argan : environ 80 % d'acides gras insaturés (46 % oméga-9, 34 % oméga-6), vitamine E. Ne pas ajouter de promesse de repousse, d'effet antirides ou de cicatrisation. Sources : PMC8850956, PubMed 26327867, PMC4321565, PMC9231528.
- **Non versionné, car ce dépôt est public :** photos de référence, chanson complète, fichiers d'origine. `outils/song.py` a besoin de la chanson complète pour refaire le montage musical ; l'extrait monté est dans `une-goutte/assets/musique.m4a`.
- **Versions HD :** à refabriquer avec les commandes ci-dessus.
