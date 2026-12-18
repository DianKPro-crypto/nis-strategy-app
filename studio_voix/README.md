# Studio Voix Dian K Pro

Remplaçant **open source et 100 % local** de l'abonnement ElevenLabs Creator (et des fonctions
sous-titres de Captions). Coût : 0 $. Les fichiers ne quittent jamais l'ordinateur, ce qui convient
aux contenus non publiés (SNV, PTA, données pays non validées).

| Besoin | Avant (payant) | Maintenant | Moteur |
|---|---|---|---|
| Voix off propre, volume homogène | Voice Isolator ElevenLabs | `nettoyer` | ffmpeg (LGPL) |
| Transcription mot à mot, SRT/VTT | ElevenLabs Scribe, Captions | `transcrire` | faster-whisper (MIT) |
| Voix pour caler un montage | ElevenLabs TTS | `maquette` | Piper TTS (GPL-3.0) |
| Statut WhatsApp ≤ 90 s | manuel | `whatsapp` | ffmpeg |
| Contrôle qualité avant diffusion | — | `bilan` | ffmpeg |

## Installation (une fois, ~5 min)

```bash
# 1. ffmpeg  — macOS : brew install ffmpeg | Windows : winget install ffmpeg
# 2. depuis le dossier nis-strategy-app :
pip install -r studio_voix/requirements.txt
```

Le premier `transcrire` télécharge le modèle Whisper (~1,6 Go pour `large-v3-turbo`) ; le premier
`maquette` télécharge la voix (~60 Mo). Ensuite tout fonctionne hors ligne, y compris en mission.

## Utilisation

```bash
# Contrôle : durée, volume, conformité Statut WhatsApp
python -m studio_voix bilan voix_off.wav

# Voix off prête à monter (-16 LUFS réseaux sociaux ; --preset projection = -23 LUFS salle)
python -m studio_voix nettoyer voix_off.wav                 # -> voix_off_propre.wav
python -m studio_voix nettoyer interview.mp4 --debruitage fort   # image copiée sans perte

# Transcription -> voix_off.srt / .vtt / .txt / .json (mot à mot, pour HyperFrames)
python -m studio_voix transcrire voix_off_propre.wav
python -m studio_voix transcrire atelier.m4a --modele small     # PC modeste, plus rapide

# Voix de maquette (à remplacer par l'enregistrement professionnel)
python -m studio_voix maquette script.txt -o maquette.wav --voix fr-homme --vitesse 1.05

# Statut WhatsApp : découpe en parties ≤ 90 s, sur les silences
python -m studio_voix whatsapp film_9x16.mp4
```

## Points forts par rapport à l'outil payant

- **Lexique PEV intégré** à la transcription (SNV, Penta, RR, Gavi 6.0, zéro dose, NIS.COST…) :
  moins de corrections sur les sigles.
- **Sous-titres aux normes** : 42 caractères par ligne, 2 lignes, ≤ 6 s par bloc.
- **JSON mot à mot** directement exploitable par les compositions HyperFrames (karaoké, habillage).
- **Normalisation en deux passes** : volume exact (±0,5 LU), crête ≤ -1,5 dBTP — plus de vidéos
  trop faibles sur téléphone.
- **Confidentialité** : aucun envoi de données vers un service tiers.

## Limites (à connaître)

- Le clonage de voix et la synthèse « studio » d'ElevenLabs ne sont pas reproduits : votre voix off
  reste votre enregistrement professionnel (règle de la charte). Pour un besoin ponctuel de voix
  premium, les modèles ElevenLabs restent accessibles à l'acte via les crédits Higgsfield.
- Transcription `large-v3-turbo` sur un portable sans GPU : environ 1× à 2× la durée du fichier ;
  `small` est 4× plus rapide, un peu moins précis.
- Piper est sous licence GPL-3.0 : usage personnel sans restriction ; ne pas l'intégrer dans un
  logiciel redistribué sous licence fermée.

Tests : `python -m pytest tests/test_studio_voix.py`
