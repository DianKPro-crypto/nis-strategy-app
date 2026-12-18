"""Studio Voix Dian K Pro — remplaçant open source d'ElevenLabs Creator.

Quatre fonctions, 100 % locales et gratuites :
  * nettoyer  : voix off propre et au bon volume (ffmpeg : filtre, débruitage, -16 LUFS)
  * transcrire: transcription horodatée mot à mot (faster-whisper, MIT) -> SRT / VTT / TXT / JSON
  * maquette  : voix de maquette pour caler un montage (Piper TTS, MIT) — jamais la voix finale
  * whatsapp  : vérifie la limite de 90 s et découpe sur les silences

Aucune donnée ne quitte l'ordinateur : adapté aux contenus non publiés (SNV, PTA, données pays).
"""

__version__ = "1.0.0"
