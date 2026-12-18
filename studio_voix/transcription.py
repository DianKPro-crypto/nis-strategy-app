"""Transcription locale mot à mot avec faster-whisper (licence MIT).

Remplace la transcription ElevenLabs (Scribe) et la fonction sous-titres de Captions.
Le modèle est téléchargé une seule fois (~0,5 à 3 Go selon la taille), puis tout tourne hors ligne.
"""
from __future__ import annotations

import subprocess
from pathlib import Path

from .formats import Mot, Segment, reconstituer_blocs, vers_json, vers_srt, vers_txt, vers_vtt

# Vocabulaire métier injecté comme contexte : améliore nettement l'orthographe des sigles.
LEXIQUE_PEV = (
    "PEV, SNV, NIS, NIS.COST, PPAC, PTA, Gavi, Gavi 6.0, UNICEF, OMS, CDC, ministère de la Santé, "
    "Penta, DTC, RR, VPO, VPI, BCG, HPV, PCV, rotavirus, zéro dose, sous-vaccinés, chaîne du froid, "
    "DHIS2, couverture vaccinale, Djibouti, Dian K. Pro, Dr Dian Sidibé."
)

def charger_audio_16k(fichier: str | Path):
    """Décode n'importe quel audio/vidéo en mono 16 kHz float32 via ffmpeg.
    Évite PyAV, dont les versions récentes cassent faster-whisper 1.2 (argument metadata_errors)."""
    import numpy as np
    res = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", str(fichier), "-ac", "1", "-ar", "16000",
                          "-f", "f32le", "-"], capture_output=True)
    if res.returncode != 0:
        raise RuntimeError(f"Lecture audio impossible : {res.stderr.decode(errors='ignore')[-400:]}")
    return np.frombuffer(res.stdout, dtype=np.float32).copy()


TAILLES = ("tiny", "base", "small", "medium", "large-v3", "large-v3-turbo")


def transcrire(fichier: str | Path, langue: str | None = "fr", taille: str = "large-v3-turbo",
               lexique: str | None = LEXIQUE_PEV, appareil: str = "auto") -> tuple[list[Segment], str]:
    try:
        from faster_whisper import WhisperModel
    except ImportError as exc:  # pragma: no cover - dépend de l'installation
        raise RuntimeError("Installez la transcription : pip install -r studio_voix/requirements.txt") from exc
    if taille not in TAILLES:
        raise ValueError(f"Taille inconnue : {taille} ({', '.join(TAILLES)})")
    modele = WhisperModel(taille, device=appareil, compute_type="int8")
    morceaux, info = modele.transcribe(
        charger_audio_16k(fichier), language=langue, word_timestamps=True, vad_filter=True,
        initial_prompt=lexique, beam_size=5,
    )
    segments = [
        Segment(s.start, s.end, s.text.strip(),
                [Mot(w.start, w.end, w.word) for w in (s.words or [])])
        for s in morceaux
    ]
    return segments, info.language


def exporter(segments: list[Segment], base: str | Path, langue: str | None = None,
             formats: tuple[str, ...] = ("srt", "vtt", "txt", "json"), max_car: int = 42) -> list[Path]:
    """Écrit les fichiers à côté de `base` (sans extension). SRT/VTT re-découpés en blocs lisibles."""
    base = Path(base)
    base.parent.mkdir(parents=True, exist_ok=True)
    blocs = reconstituer_blocs(segments, max_car=max_car)
    rendus = {
        "srt": lambda: vers_srt(blocs, max_car),
        "vtt": lambda: vers_vtt(blocs, max_car),
        "txt": lambda: vers_txt(segments),
        "json": lambda: vers_json(segments, langue),
    }
    ecrits = []
    for fmt in formats:
        chemin = base.with_suffix(f".{fmt}")
        chemin.write_text(rendus[fmt](), encoding="utf-8")
        ecrits.append(chemin)
    return ecrits
