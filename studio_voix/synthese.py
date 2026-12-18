"""Voix de maquette locale avec Piper TTS (moteur open source, GPL-3.0, usage personnel).

Sert UNIQUEMENT à caler un montage ou tester un rythme avant l'enregistrement de la voix
off professionnelle de Dr Sidibé. Ne jamais diffuser une voix de synthèse comme si c'était la sienne.
"""
from __future__ import annotations

import subprocess
import sys
import wave
from pathlib import Path

VOIX = {
    "fr-femme": "fr_FR-siwis-medium",
    "fr-homme": "fr_FR-tom-medium",
    "fr-homme-2": "fr_FR-upmc-medium",
    "en-femme": "en_US-amy-medium",
    "en-homme": "en_GB-alan-medium",
}

DOSSIER_VOIX = Path.home() / ".studio_voix" / "voix"


def chemin_voix(nom: str, dossier: Path = DOSSIER_VOIX) -> Path:
    modele = VOIX.get(nom, nom)
    chemin = dossier / f"{modele}.onnx"
    if not chemin.exists():
        dossier.mkdir(parents=True, exist_ok=True)
        res = subprocess.run([sys.executable, "-m", "piper.download_voices", modele,
                              "--download-dir", str(dossier)], capture_output=True, text=True)
        if res.returncode != 0 or not chemin.exists():
            raise RuntimeError(f"Téléchargement de la voix « {modele} » impossible (connexion internet ?). "
                               f"Détail : {res.stderr.strip()[-300:]}")
    return chemin


def maquette(texte: str, sortie: str | Path, voix: str = "fr-homme", vitesse: float = 1.0) -> Path:
    try:
        from piper import PiperVoice, SynthesisConfig
    except ImportError as exc:  # pragma: no cover
        raise RuntimeError("Installez la voix de maquette : pip install -r studio_voix/requirements.txt") from exc
    sortie = Path(sortie)
    sortie.parent.mkdir(parents=True, exist_ok=True)
    moteur = PiperVoice.load(chemin_voix(voix))
    reglages = SynthesisConfig(length_scale=1.0 / max(vitesse, 0.1))
    with wave.open(str(sortie), "wb") as wav:
        moteur.synthesize_wav(texte, wav, syn_config=reglages)
    return sortie
