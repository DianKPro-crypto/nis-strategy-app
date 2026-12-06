# Lemo-Opuscar : installation et règles d'usage

*Cabinet Dian K Pro · décision du 6 décembre 2026 · version auditée : commit `439b98a` (26/11/2026)*

## 1. Décision en une phrase

**HyperFrames reste l'outil vidéo par défaut. Lemo-Opuscar est réservé aux pièces phares
où un style visuel tout fait apporte une vraie valeur**, par exemple un graphique
« qui raconte », un tableau blanc ou une illustration aquarelle. Il est installé sur le
Mac, sur une version figée, avec la voix locale uniquement.

## 2. Les cinq règles

| # | Sujet | Règle | Justification |
|---|---|---|---|
| 1 | **Choix de l'outil** | HyperFrames par défaut (charte noir et or, outro Dian K Pro, 16:9 et 9:16). Lemo-Opuscar seulement si le style apporte quelque chose que la charte ne donne pas. Même dans ce cas : page de garde lisible dès l'image 0, carte finale Dian K Pro, aucun texte sous ~28 px. | Éviter deux identités visuelles concurrentes ; la charte reste le repère. |
| 2 | **Licence** | Les films produits nous appartiennent, **commerciaux et clients compris, sans crédit obligatoire** (LICENSE, « Films you make »). L'usage des guides pour des films clients est couvert, pour nous, nos équipes et nos clients (« Additional permission for the docs »). **Licence commerciale requise** seulement pour revendre les guides ou les intégrer à un produit ou service commercial, par exemple proposer ces styles dans SNV Builder ou une offre payante. Contact : lemomo.studio@gmail.com (titulaire : SecondFirst Pty Ltd, LemoLab). | Vérifié le 06/12/2026 dans `LICENSE` et `REUSE.toml`. |
| 3 | **Confidentialité** | Voix : **la vôtre** (enregistrement professionnel) ou Kokoro (local). **Jamais** Microsoft Edge TTS (`tts_zh.py`) ni Doubao pour un texte non public. **Pas de styles ✦** (Manga Panels, Text Flash Cuts, Comic History Cartoon) : ils envoient des prompts à un générateur d'images externe. Données pays : uniquement des chiffres validés ou publiés. | Les documents de travail (SNV non signée, demandes Gavi) ne doivent pas quitter la machine. |
| 4 | **Coût** | Un film prend de 30 à 60 min et beaucoup de tokens. À réserver aux **pièces phares** : lancement, comité de pilotage, plaidoyer ministériel. Les déclinaisons courantes (formats, recadrages, mises à jour de chiffres) se font en HyperFrames ou en modifiant le projet existant. Durée cible 30-60 s, au maximum 90 s (Statut WhatsApp). | Réserver le budget tokens au travail stratégique. |
| 5 | **Installation** | Sur le **Mac**, pas dans les sessions cloud, qui sont éphémères. **Version figée** sur le commit audité, auto-update du plugin désactivé. Toute montée de version passe par une relecture de `setup.sh`. | Le script d'origine se remet à jour à chaque lancement (`git reset --hard`) : on supprime ce risque. |

## 3. Installer sur le Mac (10 à 15 minutes)

Prérequis : [Homebrew](https://brew.sh) et Claude Code installés.

```sh
cd ~/Downloads                 # ou le dossier du dépôt nis-strategy-app
sh video/outils/lemo-opuscar/installer-mac.sh
```

Le script :
1. installe ou met à niveau Node 20+, **ffmpeg 7+** (la 6.x pose problème), git et uv ;
2. clone la bibliothèque dans `~/lemo-opuscar`, **figée sur `439b98a`** ;
3. installe le plugin `lemo-opuscar@lemolab` ;
4. installe les paquets de base et la **voix locale Kokoro** ;
5. ajoute `LEMO_OPUSCAR_HOME` à `~/.zshrc`.

Aucune clé API n'est demandée et aucune donnée n'est envoyée. Les téléchargements viennent de GitHub, npm, PyPI et Hugging Face (modèle Kokoro).

**Vérifier** : ouvrez un nouveau Terminal, puis lancez `sh ~/lemo-opuscar/plugin/skills/lemo-opuscar/scripts/setup.sh`. La dernière ligne doit être `LIB=/Users/<vous>/lemo-opuscar` et la ligne `packages` doit afficher `core ✓ · voice ✓`.

**Utiliser** : dans Claude Code, tapez `/lemo-opuscar:lemo-opuscar`, ou demandez par exemple « un film en style Data Storytelling sur… ».

## 4. Monter de version (deux fois par an au maximum)

1. Lire le journal des modifications : `git -C ~/lemo-opuscar fetch && git -C ~/lemo-opuscar log --oneline HEAD..origin/main`.
2. Relire `plugin/skills/lemo-opuscar/scripts/setup.sh` et `LICENSE`.
3. Remplacer `PIN=` dans `installer-mac.sh` par le nouveau commit, puis relancer le script.

## 5. Désinstaller

```sh
claude plugin uninstall lemo-opuscar@lemolab
rm -rf ~/lemo-opuscar            # ~/lemo-my-styles est conservé, sauf si vous le supprimez
```
Retirez ensuite les deux lignes `LEMO_OPUSCAR_HOME` de `~/.zshrc`.

## 6. Référence

Premier film produit selon ces règles : `video/snv41-data/`, « Moitié moins », SNV Djibouti 2027-2030 v4.1.
