"""Ligne de commande : python -m studio_voix <commande> …"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

from . import __version__
from .audio import PRESETS, WHATSAPP_MAX_S, ErreurStudio, decouper, duree, mesurer, nettoyer


def _cmd_bilan(a):
    d = duree(a.fichier)
    m = mesurer(a.fichier, a.preset)
    statut = "OK" if d <= WHATSAPP_MAX_S else f"TROP LONG de {d - WHATSAPP_MAX_S:.1f} s -> « whatsapp »"
    print(f"Fichier      : {a.fichier}\nDurée        : {d:.1f} s  (Statut WhatsApp ≤ 90 s : {statut})")
    print(f"Volume       : {m.verdict(a.preset)}\nPlage (LRA)  : {m.plage_lra:.1f} LU")


def _cmd_nettoyer(a):
    sortie = a.sortie or str(Path(a.fichier).with_name(Path(a.fichier).stem + "_propre" + Path(a.fichier).suffix))
    m = nettoyer(a.fichier, sortie, a.preset, a.debruitage)
    print(f"Écrit : {sortie}\n{m.verdict(a.preset)}")


def _cmd_transcrire(a):
    from .transcription import exporter, transcrire
    langue = None if a.langue == "auto" else a.langue
    print(f"Transcription ({a.modele}, {a.langue}) — premier lancement : téléchargement du modèle…")
    segments, detectee = transcrire(a.fichier, langue, a.modele)
    base = Path(a.sortie) if a.sortie else Path(a.fichier).with_suffix("")
    for chemin in exporter(segments, base, detectee, tuple(a.formats.split(","))):
        print(f"Écrit : {chemin}")


def _cmd_maquette(a):
    from .synthese import maquette
    texte = Path(a.texte).read_text(encoding="utf-8") if Path(a.texte).is_file() else a.texte
    sortie = maquette(texte, a.sortie, a.voix, a.vitesse)
    print(f"Écrit : {sortie}  (voix de MAQUETTE — à remplacer par la voix off enregistrée)")


def _cmd_whatsapp(a):
    d = duree(a.fichier)
    if d <= WHATSAPP_MAX_S:
        print(f"{d:.1f} s : déjà conforme au Statut WhatsApp (≤ 90 s), rien à découper.")
        return
    dossier = a.dossier or str(Path(a.fichier).with_suffix("")) + "_whatsapp"
    for p in decouper(a.fichier, dossier, WHATSAPP_MAX_S):
        print(f"Écrit : {p}  ({duree(p):.1f} s)")


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(prog="studio_voix",
                                 description="Studio Voix Dian K Pro — audio et transcription 100 % locaux.")
    ap.add_argument("--version", action="version", version=__version__)
    sp = ap.add_subparsers(dest="commande", required=True)

    b = sp.add_parser("bilan", help="Durée, volume (LUFS) et conformité WhatsApp d'un fichier")
    b.add_argument("fichier"); b.add_argument("--preset", choices=PRESETS, default="reseaux")
    b.set_defaults(f=_cmd_bilan)

    n = sp.add_parser("nettoyer", help="Voix off propre : débruitage, compression, volume normalisé")
    n.add_argument("fichier"); n.add_argument("-o", "--sortie")
    n.add_argument("--preset", choices=PRESETS, default="reseaux")
    n.add_argument("--debruitage", choices=["aucun", "leger", "moyen", "fort"], default="moyen")
    n.set_defaults(f=_cmd_nettoyer)

    t = sp.add_parser("transcrire", help="Transcription mot à mot -> SRT, VTT, TXT, JSON")
    t.add_argument("fichier"); t.add_argument("-o", "--sortie", help="Chemin de base, sans extension")
    t.add_argument("--langue", default="fr", help="fr, en, ar… ou auto")
    t.add_argument("--modele", default="large-v3-turbo",
                   help="tiny, base, small, medium, large-v3, large-v3-turbo (défaut : meilleur rapport qualité/vitesse)")
    t.add_argument("--formats", default="srt,vtt,txt,json")
    t.set_defaults(f=_cmd_transcrire)

    m = sp.add_parser("maquette", help="Voix de synthèse pour caler un montage (jamais diffusée)")
    m.add_argument("texte", help="Texte ou chemin d'un fichier .txt"); m.add_argument("-o", "--sortie", default="maquette.wav")
    m.add_argument("--voix", default="fr-homme"); m.add_argument("--vitesse", type=float, default=1.0)
    m.set_defaults(f=_cmd_maquette)

    w = sp.add_parser("whatsapp", help="Découpe en parties ≤ 90 s sur les silences (Statut WhatsApp)")
    w.add_argument("fichier"); w.add_argument("-d", "--dossier")
    w.set_defaults(f=_cmd_whatsapp)

    args = ap.parse_args(argv)
    try:
        args.f(args)
    except (ErreurStudio, RuntimeError, ValueError, FileNotFoundError) as exc:
        print(f"Erreur : {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
