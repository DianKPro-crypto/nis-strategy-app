"""Tests du Studio Voix (remplaçant open source d'ElevenLabs Creator)."""
import json
import shutil
import subprocess

import pytest

from studio_voix import audio
from studio_voix.__main__ import main
from studio_voix.formats import (Mot, Segment, couper_lignes, horodatage, joindre, reconstituer_blocs,
                                 vers_json, vers_srt, vers_vtt)
from studio_voix.transcription import exporter

ffmpeg_requis = pytest.mark.skipif(not shutil.which("ffmpeg"), reason="ffmpeg absent")


# --- Formats (fonctions pures) -------------------------------------------------------------
def test_horodatage():
    assert horodatage(3723.456) == "01:02:03,456"
    assert horodatage(0.001, ".") == "00:00:00.001"
    assert horodatage(-2) == "00:00:00,000"


def test_couper_lignes_respecte_42_caracteres():
    texte = "La couverture vaccinale en Penta 3 a progressé de douze points dans les régions prioritaires"
    lignes = couper_lignes(texte, 42)
    assert len(lignes) == 2
    assert len(lignes[0]) <= 42
    assert " ".join(lignes) == texte


def _segment_long():
    mots = "Chaque enfant zéro dose atteint est une victoire pour le système de santé tout entier".split()
    return Segment(0.0, 9.0, " ".join(mots), [Mot(i * 0.6, i * 0.6 + 0.5, m) for i, m in enumerate(mots)])


def test_reconstituer_blocs_duree_et_longueur():
    blocs = reconstituer_blocs([_segment_long()], max_car=42, max_duree=4.0)
    assert len(blocs) >= 2
    for b in blocs:
        assert len(b.texte) <= 84
        assert b.fin - b.debut <= 4.0 + 0.6


def test_blocs_jamais_plus_de_deux_lignes_de_42():
    texte = ("Bonjour. La stratégie nationale de vaccination de Djibouti vise à atteindre chaque "
             "enfant zéro dose. La couverture en Penta 3 doit dépasser 90 % d'ici 2030.")
    mots = [Mot(i * 0.4, i * 0.4 + 0.3, " " + m) for i, m in enumerate(texte.split())]
    for b in reconstituer_blocs([Segment(0, 12, texte, mots)]):
        lignes = couper_lignes(b.texte, 42, max_lignes=99)
        assert len(lignes) <= 2 and all(len(l) <= 42 for l in lignes)


def test_pas_de_mot_orphelin_en_fin_de_phrase():
    texte = ("Bonjour. La stratégie nationale de vaccination de Djibouti vise à atteindre chaque "
             "enfant zéro dose. La couverture en Penta 3 doit dépasser 90 % d'ici 2030.")
    mots = [Mot(i * 0.4, i * 0.4 + 0.3, " " + m) for i, m in enumerate(texte.split())]
    blocs = reconstituer_blocs([Segment(0, 12, texte, mots)])
    assert all(len(b.texte.split()) > 1 for b in blocs)
    assert blocs[-1].texte.endswith("d'ici 2030.")


def test_joindre_respecte_les_mots_whisper():
    mots = [Mot(0, 1, " d"), Mot(1, 2, "'ici"), Mot(2, 3, " 2030.")]
    assert joindre(mots) == "d'ici 2030."


def test_srt_vtt_json():
    seg = [Segment(1.0, 2.5, "Bonjour Djibouti", [Mot(1.0, 1.6, "Bonjour"), Mot(1.7, 2.5, "Djibouti")])]
    srt = vers_srt(seg)
    assert srt.startswith("1\n00:00:01,000 --> 00:00:02,500\nBonjour Djibouti")
    assert vers_vtt(seg).startswith("WEBVTT")
    data = json.loads(vers_json(seg, "fr"))
    assert data["langue"] == "fr" and data["mots"][1]["texte"] == "Djibouti"


def test_exporter_ecrit_les_quatre_formats(tmp_path):
    fichiers = exporter([_segment_long()], tmp_path / "voix", "fr")
    assert sorted(p.suffix for p in fichiers) == [".json", ".srt", ".txt", ".vtt"]
    assert all(p.stat().st_size > 0 for p in fichiers)


# --- Découpe WhatsApp (logique pure) -------------------------------------------------------
def test_points_de_coupe_sur_silences():
    blancs = [(40.0, 41.0), (85.0, 86.0), (150.0, 151.0), (170.0, 171.0)]
    coupes = audio.points_de_coupe(200.0, blancs, max_s=90)
    assert coupes == [85.5, 170.5]
    bornes = [0.0] + coupes + [200.0]
    assert all(b - a <= 90 for a, b in zip(bornes, bornes[1:]))


def test_points_de_coupe_sans_silence():
    coupes = audio.points_de_coupe(200.0, [], max_s=90)
    bornes = [0.0] + coupes + [200.0]
    assert all(b - a <= 90 for a, b in zip(bornes, bornes[1:]))


def test_pas_de_coupe_si_court():
    assert audio.points_de_coupe(89.0, [(10, 11)]) == []


# --- Traitements ffmpeg réels --------------------------------------------------------------
def _voix_factice(chemin, secondes=12, volume=0.05):
    """Signal « parlé » : salves de 1,2 s séparées de 0,8 s de silence, + bruit de fond."""
    expr = f"{volume}*sin(2*PI*220*t)*lt(mod(t\\,2)\\,1.2)+0.004*(random(0)-0.5)"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i",
                    f"aevalsrc='{expr}':s=48000:d={secondes}", str(chemin)], check=True)
    return chemin


@ffmpeg_requis
def test_nettoyer_atteint_la_cible_reseaux(tmp_path):
    brut = _voix_factice(tmp_path / "brut.wav")
    avant = audio.mesurer(brut)
    assert avant.lufs < -25  # enregistrement trop faible au départ
    apres = audio.nettoyer(brut, tmp_path / "propre.wav", "reseaux")
    assert abs(apres.lufs - (-16.0)) <= 1.5
    assert apres.crete_db <= -1.0


@ffmpeg_requis
def test_decoupe_whatsapp_reelle(tmp_path):
    long = _voix_factice(tmp_path / "long.wav", secondes=200)
    parties = audio.decouper(long, tmp_path / "parts")
    assert len(parties) == 3
    durees = [audio.duree(p) for p in parties]
    assert all(d <= 90.05 for d in durees)
    assert abs(sum(durees) - 200) < 0.5


@ffmpeg_requis
def test_cli_bilan(tmp_path, capsys):
    f = _voix_factice(tmp_path / "v.wav", secondes=5)
    assert main(["bilan", str(f)]) == 0
    sortie = capsys.readouterr().out
    assert "Durée" in sortie and "LUFS" in sortie


def test_cli_erreur_propre(tmp_path, capsys):
    assert main(["bilan", str(tmp_path / "absent.wav")]) == 1
    assert "Erreur" in capsys.readouterr().err
