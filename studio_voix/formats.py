"""Formats de sous-titres et de transcription — fonctions pures, sans dépendance."""
from __future__ import annotations

import json
from dataclasses import asdict, dataclass, field


@dataclass
class Mot:
    debut: float
    fin: float
    texte: str


@dataclass
class Segment:
    debut: float
    fin: float
    texte: str
    mots: list[Mot] = field(default_factory=list)


def horodatage(secondes: float, sep: str = ",") -> str:
    """12.345 -> '00:00:12,345' (SRT) ou '00:00:12.345' (VTT)."""
    if secondes < 0:
        secondes = 0.0
    ms_total = int(round(secondes * 1000))
    h, reste = divmod(ms_total, 3_600_000)
    m, reste = divmod(reste, 60_000)
    s, ms = divmod(reste, 1000)
    return f"{h:02d}:{m:02d}:{s:02d}{sep}{ms:03d}"


def couper_lignes(texte: str, max_car: int = 42, max_lignes: int = 2) -> list[str]:
    """Coupe un texte en lignes équilibrées de max_car caractères (norme 42 car./ligne)."""
    mots = texte.split()
    lignes: list[str] = []
    courante = ""
    for mot in mots:
        essai = f"{courante} {mot}".strip()
        if len(essai) <= max_car or not courante:
            courante = essai
        else:
            lignes.append(courante)
            courante = mot
    if courante:
        lignes.append(courante)
    return lignes if len(lignes) <= max_lignes else _regrouper(lignes, max_lignes)


def _regrouper(lignes: list[str], max_lignes: int) -> list[str]:
    tete = lignes[: max_lignes - 1]
    queue = " ".join(lignes[max_lignes - 1 :])
    return tete + [queue]


def joindre(mots: list[Mot]) -> str:
    """Recolle les mots. Whisper marque les débuts de mot par une espace (« d'ici » arrive en
    « d » + « 'ici ») : on respecte cette information quand elle est présente."""
    if any(m.texte.startswith(" ") for m in mots):
        return "".join(m.texte for m in mots).strip()
    return " ".join(m.texte.strip() for m in mots)


def reconstituer_blocs(segments: list[Segment], max_car: int = 42, max_duree: float = 6.0) -> list[Segment]:
    """Re-découpe les segments en blocs lisibles (≤ 2 lignes de max_car, ≤ max_duree s)
    à partir des horodatages mot à mot quand ils existent."""
    blocs: list[Segment] = []
    for seg in segments:
        if not seg.mots:
            blocs.append(seg)
            continue
        courant: list[Mot] = []
        for mot in seg.mots:
            texte_essai = joindre(courant + [mot])
            trop_long = len(couper_lignes(texte_essai, max_car, max_lignes=99)) > 2
            trop_dure = courant and (mot.fin - courant[0].debut) > max_duree
            if courant and (trop_long or trop_dure):
                # Couper de préférence après la dernière fin de phrase du bloc (pas de mot orphelin).
                fins = [i for i, m in enumerate(courant[:-1])
                        if m.texte.strip().endswith((".", "!", "?", ";", ":")) and len(joindre(courant[: i + 1])) >= 20]
                coupe = fins[-1] + 1 if fins else len(courant)
                blocs.append(_bloc(courant[:coupe]))
                courant = courant[coupe:]
            courant.append(mot)
            if mot.texte.strip().endswith((".", "!", "?")) and len(texte_essai) > max_car:
                blocs.append(_bloc(courant))
                courant = []
        if courant:
            blocs.append(_bloc(courant))
    return blocs


def _bloc(mots: list[Mot]) -> Segment:
    return Segment(mots[0].debut, mots[-1].fin, joindre(mots), list(mots))


def vers_srt(segments: list[Segment], max_car: int = 42) -> str:
    sortie = []
    for i, seg in enumerate(segments, 1):
        lignes = "\n".join(couper_lignes(seg.texte.strip(), max_car))
        sortie.append(f"{i}\n{horodatage(seg.debut)} --> {horodatage(seg.fin)}\n{lignes}\n")
    return "\n".join(sortie)


def vers_vtt(segments: list[Segment], max_car: int = 42) -> str:
    sortie = ["WEBVTT\n"]
    for seg in segments:
        lignes = "\n".join(couper_lignes(seg.texte.strip(), max_car))
        sortie.append(f"{horodatage(seg.debut, '.')} --> {horodatage(seg.fin, '.')}\n{lignes}\n")
    return "\n".join(sortie)


def vers_txt(segments: list[Segment]) -> str:
    return "\n".join(seg.texte.strip() for seg in segments) + "\n"


def vers_json(segments: list[Segment], langue: str | None = None) -> str:
    """JSON mot à mot, directement exploitable par une composition HyperFrames."""
    mots = [{**asdict(m), "texte": m.texte.strip()} for s in segments for m in s.mots]
    return json.dumps(
        {"langue": langue,
         "segments": [{"debut": s.debut, "fin": s.fin, "texte": s.texte} for s in segments],
         "mots": mots},
        ensure_ascii=False,
        indent=2,
    )
