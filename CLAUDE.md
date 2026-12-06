# CLAUDE.md

## Préférences de Dr Dian Sidibé — production vidéo (HyperFrames)

Préférences exprimées par Dr Sidibé ; à appliquer par défaut à toute vidéo produite pour lui.

### Formats et durées de diffusion
- **Statut WhatsApp : durée maximale 1 min 30 s (90 s).** Toute déclinaison destinée au Statut WhatsApp doit tenir en 90 s ou moins, sinon elle est découpée.
- Projection / comité de pilotage / courriel : **16:9, 1920 × 1080**.
- WhatsApp, Stories, lecture plein écran sur smartphone : **9:16, 1080 × 1920**, mise en page re-composée (pas un simple recadrage), texte dans la zone sûre y 260–1600.

### Rendu attendu
- **Page de garde obligatoire** avec un titre accrocheur, visible dès la première image (elle sert de vignette) — jamais un écran noir au départ.
- **Textes grands et lisibles** sur téléphone comme en projection : aucun texte secondaire sous ~28 px (canevas 1920 px), couleurs claires et contrastées (pas de gris pâle), contraste WCAG AA.
- **Photos réelles bien visibles** : voile global ≤ ~35 %, lisibilité par dégradés localisés derrière le texte ; jamais de texte ni de logo sur un visage.
- **Pas de sous-titres** (sauf demande explicite).
- Charte : noir #0B0B0C et or #E3B34C, Playfair Display + Inter ; signature finale avec l'outro animée Dian K Pro.
- Musique : morceaux Suno fournis par Dr Sidibé ; voix off fournie par lui (enregistrement professionnel).

### Éthique et provenance
- Photos de terrain de Dr Sidibé uniquement ; pas d'images générées par IA présentées comme réelles.
- Vérifier consentements (parents pour les enfants), autorisation des logos institutionnels, et marquer « Données illustratives — à valider par l'équipe pays » tant que les chiffres ne sont pas validés.

### Choix de l'outil vidéo : HyperFrames ou Lemo-Opuscar (décision du 06/12/2026)
Détail et justification : `video/outils/lemo-opuscar/INSTALLATION.md`.
- **HyperFrames par défaut.** Lemo-Opuscar (styles de film tout faits) seulement pour une **pièce phare** où le style apporte ce que la charte ne donne pas (graphique qui raconte, tableau blanc, aquarelle…). Même alors : page de garde dès l'image 0, carte finale Dian K Pro, textes ≥ ~28 px. Exemple de référence : `video/snv41-data/`.
- **Coût** : un film Lemo-Opuscar prend 30 à 60 min et beaucoup de tokens. Le proposer, ne pas le lancer par défaut ; les déclinaisons courantes se font en HyperFrames ou en modifiant le projet existant.
- **Confidentialité** : voix de Dr Sidibé ou Kokoro (local) uniquement. Jamais Microsoft Edge TTS (`tts_zh.py`) ni Doubao, et aucun style ✦ (générateur d'images externe) pour un contenu non public. Uniquement des chiffres validés ou publiés, chacun sourcé dans un `FACTS.md`.
- **Licence** : les films produits appartiennent à Dr Sidibé, commerciaux et clients compris, sans crédit obligatoire. Signaler qu'une **licence commerciale** (lemomo.studio@gmail.com) est nécessaire avant toute intégration des styles ou guides dans un produit ou service, par exemple SNV Builder ou une offre payante.
- **Installation** : sur le Mac, avec `video/outils/lemo-opuscar/installer-mac.sh`, en version figée (commit `439b98a`) et sans auto-update. En session cloud, une installation temporaire est acceptable pour un essai, toujours à la version figée. Toute montée de version passe par une relecture de `setup.sh`.
