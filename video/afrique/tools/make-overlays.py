#!/usr/bin/env python3
"""Génère les calques typographiques (compositions/t-*.html) du film « Afrique ».
Textes : SPEC.md § 2 (liste blanche). Entrée mot à mot : flou 6 px -> 0 + opacité en 0,13 s, sans translation.
Lisibilité par moyens LOCAUX seulement : encre sur les ciels clairs, ombre du texte, rectangle flou calé sur le bloc (jamais de voile plein cadre)."""
import os, html

OUT = os.path.join(os.path.dirname(__file__), "..", "compositions")

# bloc : id, top (px), start/end (s, locales à l'hôte), lignes [(taille px, graisse, style, mots[, options de ligne])]
# options du bloc :
#   scrim  opacité max (<= 0.30) d'une ombre LOCALE qui épouse le bloc ligne par ligne : la réunion des boîtes de lignes (largeur réelle
#          w de chaque ligne, MESURÉE sur l'image : à re-mesurer si le texte ou le corps change), floutée de 32 px : 84 % au bord des
#          lettres, nulle à ~120 px. Absent = aucun voile. JAMAIS de dégradé pleine largeur : le ciel ne doit pas changer.
#   tint   (r, v, b) de l'ombre (défaut : noir de marque) · color : encre (#14100c) pour les ciels clairs, sans halo ni voile
#   lh     interligne (défaut 1.14) · stagger : décalage entre mots (défaut 0.11 s) · out / tail : durée de la sortie, marge après (0.26 / 0.06 s)
# durée de lecture : du premier mot au début de la sortie >= 0,35 s par mot + 0,6 s (voir le tableau imprimé à la génération)
# un mot peut être (texte, "or@3.2") : il passe à l'or à cette seconde (locale)
# options de ligne : w = largeur mesurée (px) pour l'ombre ; scrim = renfort sous cette seule ligne (cumul <= 0.45)
INK = "#14100c"
OVERLAYS = {
    "t-s3-fleuve": [
        # le vers de la grand-mère est posé sur le fleuve, sous elle : l'eau donne déjà 5,6 à 9,9:1 à l'ivoire, aucun voile.
        # Le plan coupe à 4,0 s : le carton est parti à 3,94 s (10 mots : il manque 0,65 s à la règle de lecture, le plan ne donne pas plus)
        dict(id="a", top=1210, start=0.25, end=3.95, stagger=0.07, out=0.2, tail=0.01, lines=[
            (68, 500, "italic", ["que", "chante"]),
            (116, 700, "italic", ["ma", "grand-mère"]),
            (68, 500, "italic", ["Au", "bord", "de", "son", "fleuve"]),
            (68, 500, "italic", ["lointain"]),
        ]),
        # « jamais connue » sur le champ vide : à l'encre sur le ciel clair (8 à 9:1), le ciel reste intact.
        # « Je » en romain : le J italique de Playfair se lit « F » ou « 7 »
        dict(id="b", top=290, start=4.4, end=7.15, color=INK, lines=[
            (112, 500, "normal", ["Je", "ne", "t’ai"]),
            (132, 700, "italic", ["jamais", "connue"]),
        ]),
    ],
    "t-s5-dos": [
        # la question du poème, pas une étiquette : à l'encre dans le ciel (9 à 11:1), jamais sur la figure.
        # Interligne serré et sortie à 5,44 s : la pierre monte dans le cadre (son sommet passe de y 664 à 37 s à y 561 à 39,4 s)
        dict(id="a", top=254, start=0.5, end=5.5, lh=1.06, color=INK, lines=[
            (80, 500, "italic", ["Afrique", "dis-moi", "Afrique"]),
            (96, 700, "italic", ["Est-ce", "donc", "toi"]),
            (90, 700, "italic", ["ce", "dos", "qui", "se", "courbe"]),
        ]),
    ],
    "t-s6-arbre": [
        # la réponse lisible sans le son : dans le cadre large (49 – 54 s), sur le champ de fleurs, SOUS la racine gauche et la souche
        # (bas de la racine y 1361, de la souche y 1381 : les glyphes commencent à y 1402, à plus de 40 px), jamais sur le feuillage
        dict(id="a", top=1392, start=5.4, end=9.3, lh=1.06, scrim=0.3, tint=(30, 20, 12), lines=[
            (68, 500, "italic", ["cet", "arbre"], dict(w=260)),
            (96, 700, "italic", ["robuste", "et", "jeune"], dict(w=684)),
        ]),
    ],
    "t-s7-repousse": [
        # la réponse du poème, en toutes lettres (sans elle, le film ne répond pas à la question du dos) :
        # sous le pied de l'arbre (le pied est à 64 % de la hauteur), sur le champ de fleurs : hampes à 40 px sous la pointe de la racine
        # (y 1242), jambages <= y 1580 — d'où 72 / 92 / 120 px et un interligne de 1,04
        dict(id="a", top=1272, start=0.3, end=3.4, lh=1.04, out=0.2, tail=0.02, scrim=0.3, tint=(30, 20, 12), lines=[
            (72, 500, "italic", ["C’est", "l’Afrique"], dict(w=434)),
            (92, 700, "italic", ["ton", "Afrique"], dict(w=472)),
            (120, 700, "italic", ["qui", "repousse"], dict(w=680)),
        ]),
        dict(id="b", top=1300, start=3.45, end=5.72, scrim=0.3, tint=(30, 20, 12), lines=[
            (116, 600, "italic", ["patiemment"], dict(w=618)),
            (128, 800, "italic", ["obstinément"], dict(w=726)),
        ]),
    ],
    "t-s8-fruit": [
        dict(id="a", top=1120, start=0.6, end=5.6, scrim=0.3, tint=(30, 20, 12), lines=[
            (112, 500, "italic", ["L’amère", "saveur"], dict(w=740)),
            (92, 500, "italic", ["de", "la"], dict(w=190)),
            (236, 800, "normal", [("liberté", "or@3.2")], dict(w=722, scrim=0.21)),  # 0,30 + 0,21 = 0,45 sous le seul mot doré
        ]),
    ],
}

SHADOW = "0 3px 26px rgba(11, 11, 12, 0.7), 0 0 10px rgba(11, 11, 12, 0.45), 0 1px 3px rgba(11, 11, 12, 0.55)"

def build(cid, blocks):
    css, body, js = [], [], []
    for b in blocks:
        bid = f"{cid}-{b['id']}"
        lh = b.get("lh", 1.14)
        h = int(sum(l[0] * lh for l in b["lines"])) + 20
        tint = ", ".join(str(c) for c in b.get("tint", (11, 11, 12)))
        a = b.get("scrim", 0)
        assert a <= 0.3, "voile local : 0,30 au plus"
        ink = b.get("color")
        css.append(f"""    #{bid} {{ position: absolute; left: 64px; top: {b['top']}px; width: 956px; height: {h}px; }}
    #{bid}-text {{ position: absolute; left: 0; top: 0; font-family: "Playfair Display", serif; color: {ink or '#fbf5e8'}; white-space: nowrap;
      text-shadow: {'none' if ink else SHADOW}; }}""")
        rows, golds, shade, scrims, y, nwords, n = [], [], [], [], 0.0, 0, len(b["lines"])
        for i, line in enumerate(b["lines"]):
            size, weight, style, words = line[:4]
            opts = line[4] if len(line) > 4 else {}
            spans = []
            for j, w in enumerate(words):
                gold = None
                if isinstance(w, tuple):
                    w, gold = w
                wid = f"{bid}-w{i}{j}"
                if gold:
                    golds.append((wid, float(gold.split("@")[1])))
                spans.append(f'<span id="{wid}" class="{bid}-w">{html.escape(w)}</span>')
            nwords += len(words)
            rows.append(f'        <div style="font-size: {size}px; font-weight: {weight}; font-style: {style}; line-height: {lh}">{" ".join(spans)}</div>')
            if a:
                # la boîte de la ligne, débordant de 32 px (les boîtes se recouvrent de 1 px : même aplat, aucune couture)
                t0, t1 = y - (32 if i == 0 else 0), y + size * lh + (32 if i == n - 1 else 1)
                shade.append(f'<div style="position: absolute; left: -32px; top: {t0:.1f}px; width: {opts["w"] + 64}px; height: {t1 - t0:.1f}px; background: rgb({tint})"></div>')
            if opts.get("scrim"):
                # renfort sous l'encre de cette seule ligne : ligne de base à (lh / 2 + 0,4155) em du haut de la ligne (métriques de Playfair Display)
                assert 1 - (1 - a) * (1 - opts["scrim"]) <= 0.45, "voile cumulé : 0,45 au plus"
                css.append(f"    #{bid}-scrim{i} {{ position: absolute; left: -12px; top: {y + (lh / 2 + 0.4155 - 0.86) * size:.0f}px; width: {opts['w'] + 24}px; height: {0.9 * size:.0f}px;"
                           f" background: rgb({tint}); filter: blur(24px); }}")
                scrims.append((f"{bid}-scrim{i}", opts["scrim"], ""))
            y += size * lh
        if a:
            # un seul calque : la réunion des boîtes est floutée PUIS rendue translucide (pas de double assombrissement entre deux lignes)
            css.append(f"    #{bid}-scrim {{ position: absolute; left: 0; top: 0; filter: blur(32px); }}")
            scrims.insert(0, (f"{bid}-scrim", a, "".join(shade)))
        css.append(f"    .{bid}-w {{ display: inline-block; }}")
        s, e = b["start"], b["end"]
        stagger, out, tail = b.get("stagger", 0.11), b.get("out", 0.26), b.get("tail", 0.06)
        t_in, t_out = s + 0.04, e - tail - out
        need = 0.35 * nwords + 0.6
        print(f"  {bid}: {nwords} mots, premier mot {t_in:.2f} s, complet {t_in + stagger * (nwords - 1) + 0.13:.2f} s, sortie {t_out:.2f} -> {t_out + out:.2f} s,"
              f" lecture {t_out - t_in:.2f} s pour {need:.2f} s" + ("" if t_out - t_in >= need else f"  (MANQUE {need - (t_out - t_in):.2f} s)"))
        body.append(f"""    <div id="{bid}" class="clip" data-start="{s:.2f}" data-duration="{e - s:.2f}" data-layout-allow-overflow data-layout-allow-safe-zone>
{chr(10).join([f'      <div id="{sid}">{inner}</div>' for sid, _, inner in scrims] + [f'      <div id="{bid}-text">'] + rows + ['      </div>'])}
    </div>""")
        for sid, alpha, _ in scrims:
            js.append(f"""    tl.fromTo("#{sid}", {{ opacity: 0 }}, {{ opacity: {alpha}, duration: 0.3, ease: "sine.out" }}, {s:.2f});""")
        js.append(f"""    tl.fromTo(".{bid}-w", {{ opacity: 0, filter: "blur(6px)" }}, {{ opacity: 1, filter: "blur(0px)", duration: 0.13, ease: "power1.out", stagger: {stagger} }}, {t_in:.2f});
    tl.fromTo(".{bid}-w", {{ opacity: 1, filter: "blur(0px)" }}, {{ opacity: 0, filter: "blur(5px)", duration: {out}, ease: "power1.in", immediateRender: false }}, {t_out:.2f});""")
        for sid, alpha, _ in scrims:
            js.append(f"""    tl.fromTo("#{sid}", {{ opacity: {alpha} }}, {{ opacity: 0, duration: {out}, ease: "sine.in", immediateRender: false }}, {t_out:.2f});""")
        for wid, at in golds:
            js.append(f"""    tl.fromTo("#{wid}", {{ color: "#fbf5e8" }}, {{ color: "#e3b34c", duration: 0.45, ease: "sine.inOut", immediateRender: false }}, {at});""")
    return f"""<template>
  <!-- Calque typographique {cid} — GÉNÉRÉ par tools/make-overlays.py (ne pas éditer à la main). -->
  <style>
    #root {{ position: absolute; inset: 0; }}
{chr(10).join(css)}
  </style>
  <div id="root" data-composition-id="{cid}" data-width="1080" data-height="1920">
{chr(10).join(body)}
  </div>
  <script>
    const tl = gsap.timeline({{ paused: true }});
{chr(10).join(js)}
    window.__timelines["{cid}"] = tl;
  </script>
</template>
"""

for cid, blocks in OVERLAYS.items():
    with open(os.path.join(OUT, cid + ".html"), "w", encoding="utf-8") as f:
        f.write(build(cid, blocks))
    print("écrit", cid)
