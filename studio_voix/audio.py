"""Traitements audio/vidéo locaux avec ffmpeg (aucun service payant)."""
from __future__ import annotations

import json
import re
import shutil
import subprocess
from dataclasses import dataclass
from pathlib import Path

# Cibles de volume perçu (LUFS intégrés) selon la diffusion.
PRESETS = {
    "reseaux": {"I": -16.0, "TP": -1.5, "LRA": 11.0, "libelle": "WhatsApp, LinkedIn, YouTube, Stories"},
    "projection": {"I": -23.0, "TP": -2.0, "LRA": 15.0, "libelle": "Salle, comité de pilotage (EBU R128)"},
    "podcast": {"I": -18.0, "TP": -1.5, "LRA": 9.0, "libelle": "Écoute au casque, audio long"},
}

WHATSAPP_MAX_S = 90.0


class ErreurStudio(RuntimeError):
    pass


def _verifier_ffmpeg() -> None:
    if not shutil.which("ffmpeg") or not shutil.which("ffprobe"):
        raise ErreurStudio(
            "ffmpeg introuvable. Installez-le : macOS « brew install ffmpeg », "
            "Windows « winget install ffmpeg », Linux « sudo apt install ffmpeg »."
        )


def _lancer(cmd: list[str]) -> subprocess.CompletedProcess:
    _verifier_ffmpeg()
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        raise ErreurStudio(f"ffmpeg a échoué ({' '.join(cmd[:4])}…) :\n{res.stderr[-1500:]}")
    return res


def duree(fichier: str | Path) -> float:
    res = _lancer(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                   "-of", "default=nw=1:nk=1", str(fichier)])
    return float(res.stdout.strip())


def a_une_video(fichier: str | Path) -> bool:
    res = _lancer(["ffprobe", "-v", "error", "-select_streams", "v", "-show_entries",
                   "stream=codec_type", "-of", "csv=p=0", str(fichier)])
    return "video" in res.stdout


@dataclass
class Mesure:
    lufs: float
    crete_db: float
    plage_lra: float

    def verdict(self, preset: str = "reseaux") -> str:
        cible = PRESETS[preset]["I"]
        ecart = self.lufs - cible
        if abs(ecart) <= 1.0 and self.crete_db <= PRESETS[preset]["TP"] + 0.5:
            return f"Conforme ({preset}) : {self.lufs:.1f} LUFS, crête {self.crete_db:.1f} dBTP."
        sens = "trop fort" if ecart > 0 else "trop faible"
        return (f"À corriger : {self.lufs:.1f} LUFS ({sens} de {abs(ecart):.1f} dB vs {cible:.0f}), "
                f"crête {self.crete_db:.1f} dBTP. Lancez « nettoyer ».")


def _json_loudnorm(stderr: str) -> dict:
    bloc = re.findall(r"\{[^{}]*\"input_i\"[^{}]*\}", stderr, re.S)
    if not bloc:
        raise ErreurStudio("Mesure de volume impossible (fichier sans piste audio ?).")
    return json.loads(bloc[-1])


def mesurer(fichier: str | Path, preset: str = "reseaux") -> Mesure:
    p = PRESETS[preset]
    res = _lancer(["ffmpeg", "-hide_banner", "-nostats", "-i", str(fichier), "-af",
                   f"loudnorm=I={p['I']}:TP={p['TP']}:LRA={p['LRA']}:print_format=json",
                   "-f", "null", "-"])
    d = _json_loudnorm(res.stderr)
    return Mesure(float(d["input_i"]), float(d["input_tp"]), float(d["input_lra"]))


def chaine_filtres(preset: str = "reseaux", debruitage: str = "moyen", mesure: dict | None = None) -> str:
    """Chaîne ffmpeg : coupe-bas 80 Hz, débruitage FFT, compression douce, normalisation."""
    p = PRESETS[preset]
    niveaux = {"aucun": None, "leger": -20, "moyen": -25, "fort": -30}
    if debruitage not in niveaux:
        raise ErreurStudio(f"Débruitage inconnu : {debruitage} (aucun, leger, moyen, fort)")
    filtres = ["highpass=f=80"]
    if niveaux[debruitage] is not None:
        filtres.append(f"afftdn=nf={niveaux[debruitage]}:tn=1")
    filtres.append("acompressor=threshold=-20dB:ratio=3:attack=5:release=120:makeup=2")
    norm = f"loudnorm=I={p['I']}:TP={p['TP']}:LRA={p['LRA']}"
    if mesure:  # 2e passe : normalisation linéaire précise
        norm += (f":measured_I={mesure['input_i']}:measured_TP={mesure['input_tp']}"
                 f":measured_LRA={mesure['input_lra']}:measured_thresh={mesure['input_thresh']}"
                 f":offset={mesure['target_offset']}:linear=true")
    filtres.append(norm)
    return ",".join(filtres)


def nettoyer(entree: str | Path, sortie: str | Path, preset: str = "reseaux",
             debruitage: str = "moyen") -> Mesure:
    """Nettoie une voix off (ou la piste son d'une vidéo, image copiée sans perte).
    Normalisation en deux passes pour atteindre la cible à ±0,5 LU."""
    if preset not in PRESETS:
        raise ErreurStudio(f"Préréglage inconnu : {preset} ({', '.join(PRESETS)})")
    entree, sortie = Path(entree), Path(sortie)
    sortie.parent.mkdir(parents=True, exist_ok=True)
    pre = chaine_filtres(preset, debruitage).rsplit(",loudnorm", 1)[0]
    p = PRESETS[preset]
    res = _lancer(["ffmpeg", "-hide_banner", "-nostats", "-i", str(entree), "-af",
                   f"{pre},loudnorm=I={p['I']}:TP={p['TP']}:LRA={p['LRA']}:print_format=json",
                   "-f", "null", "-"])
    mesure1 = _json_loudnorm(res.stderr)
    filtres = chaine_filtres(preset, debruitage, mesure1)
    cmd = ["ffmpeg", "-hide_banner", "-y", "-i", str(entree), "-af", filtres, "-ar", "48000"]
    if a_une_video(entree) and sortie.suffix.lower() in {".mp4", ".mov", ".mkv"}:
        cmd += ["-c:v", "copy", "-c:a", "aac", "-b:a", "192k"]
    elif sortie.suffix.lower() == ".mp3":
        cmd += ["-vn", "-c:a", "libmp3lame", "-b:a", "192k"]
    elif sortie.suffix.lower() in {".m4a", ".aac"}:
        cmd += ["-vn", "-c:a", "aac", "-b:a", "192k"]
    else:
        cmd += ["-vn"]
    _lancer(cmd + [str(sortie)])
    return mesurer(sortie, preset)


def silences(fichier: str | Path, seuil_db: float = -35.0, min_s: float = 0.35) -> list[tuple[float, float]]:
    res = _lancer(["ffmpeg", "-hide_banner", "-nostats", "-i", str(fichier), "-af",
                   f"silencedetect=noise={seuil_db}dB:d={min_s}", "-f", "null", "-"])
    debuts = [float(x) for x in re.findall(r"silence_start: (-?[\d.]+)", res.stderr)]
    fins = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", res.stderr)]
    return list(zip(debuts, fins))


def points_de_coupe(duree_s: float, blancs: list[tuple[float, float]],
                    max_s: float = WHATSAPP_MAX_S, marge: float = 1.5, min_part: float = 20.0) -> list[float]:
    """Choisit où couper pour que chaque partie fasse ≤ max_s, au milieu d'un silence
    le plus tardif possible (jamais au milieu d'un mot si un silence existe)."""
    coupes: list[float] = []
    debut = 0.0
    while duree_s - debut > max_s:
        limite = debut + max_s - marge
        candidats = [(a + b) / 2 for a, b in blancs if debut + min_part <= (a + b) / 2 <= limite]
        coupe = max(candidats) if candidats else limite
        coupes.append(round(coupe, 3))
        debut = coupe
    return coupes


def decouper(entree: str | Path, dossier: str | Path, max_s: float = WHATSAPP_MAX_S) -> list[Path]:
    """Découpe en parties ≤ max_s (Statut WhatsApp : 90 s). Ré-encode pour des coupes exactes."""
    entree, dossier = Path(entree), Path(dossier)
    dossier.mkdir(parents=True, exist_ok=True)
    total = duree(entree)
    coupes = points_de_coupe(total, silences(entree), max_s)
    bornes = [0.0] + coupes + [total]
    video = a_une_video(entree)
    parties = []
    n = len(bornes) - 1
    for i in range(n):
        cible = dossier / f"{entree.stem}_partie{i + 1}sur{n}{entree.suffix}"
        cmd = ["ffmpeg", "-hide_banner", "-y", "-ss", f"{bornes[i]:.3f}", "-to", f"{bornes[i + 1]:.3f}",
               "-i", str(entree)]
        if video:
            cmd += ["-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
                    "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart"]
        _lancer(cmd + [str(cible)])
        parties.append(cible)
    return parties
