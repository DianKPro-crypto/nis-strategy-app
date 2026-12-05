#!/usr/bin/env python3
"""Génère les calques typographiques (compositions/t-*.html) du film « Afrique ».
Textes : SPEC.md § 2 (liste blanche). Entrée mot à mot : flou 6 px -> 0 + opacité en 0,13 s, sans translation."""
import os, html

OUT = os.path.join(os.path.dirname(__file__), "..", "compositions")

# bloc : id, top (px), start/end (s, locales à l'hôte), scrim (opacité max), lignes [(taille px, graisse, style, mots)]
# options : tint (r, v, b) du voile (défaut : noir de marque) ; kind="top" / "bottom" : dégradé pleine largeur depuis le haut / jusqu'au bas du cadre
# un mot peut être (texte, "or@3.2") : il passe à l'or à cette seconde (locale)
OVERLAYS = {
    "t-s3-fleuve": [
        # le vers de la grand-mère est posé sur le fleuve, sous elle ; « jamais connue » sur le champ vide : c'est l'Afrique qu'il n'a pas connue
        dict(id="a", top=1210, start=1.0, end=3.7, scrim=0.42, kind="bottom", tint=(24, 22, 30), lines=[
            (68, 400, "italic", ["que", "chante"]),
            (116, 700, "italic", ["ma", "grand-mère"]),
            (68, 400, "italic", ["au", "bord", "de", "son", "fleuve"]),
            (68, 400, "italic", ["lointain"]),
        ]),
        # « Je » en romain : le J italique de Playfair se lit « F » ou « 7 »
        dict(id="b", top=290, start=4.4, end=7.0, scrim=0.5, kind="top", tint=(40, 28, 24), lines=[
            (112, 400, "normal", ["Je", "ne", "t’ai"]),
            (132, 700, "italic", ["jamais", "connue"]),
        ]),
    ],
    "t-s5-dos": [
        # la question du poème, pas une étiquette : dans le ciel, jamais sur la figure
        dict(id="a", top=262, start=0.7, end=4.2, scrim=0.62, kind="top", tint=(52, 44, 38), lines=[
            (80, 400, "italic", ["Afrique", "dis-moi", "Afrique"]),
            (96, 700, "italic", ["Est-ce", "donc", "toi"]),
            (90, 700, "italic", ["ce", "dos", "qui", "se", "courbe"]),
        ]),
    ],
    "t-s6-arbre": [
        # la réponse lisible sans le son : dans le cadre large (49 – 54 s), à gauche du tronc, sur le champ de fleurs ; jamais sur le feuillage
        dict(id="a", top=1275, start=5.4, end=9.3, scrim=0.5, tint=(30, 20, 12), lines=[
            (80, 400, "italic", ["cet", "arbre"]),
            (100, 700, "italic", ["robuste"]),
            (100, 700, "italic", ["et", "jeune"]),
        ]),
    ],
    "t-s7-repousse": [
        # la réponse du poème, en toutes lettres (sans elle, le film ne répond pas à la question du dos) :
        # sous le pied de l'arbre (le pied est à 64 % de la hauteur), sur le champ de fleurs
        dict(id="a", top=1262, start=0.35, end=3.0, scrim=0.52, tint=(30, 20, 12), lines=[
            (76, 400, "italic", ["C’est", "l’Afrique"]),
            (96, 700, "italic", ["ton", "Afrique"]),
            (124, 700, "italic", ["qui", "repousse"]),
        ]),
        dict(id="b", top=1300, start=3.2, end=5.6, scrim=0.5, tint=(30, 20, 12), lines=[
            (116, 600, "italic", ["patiemment"]),
            (128, 800, "italic", ["obstinément"]),
        ]),
    ],
    "t-s8-fruit": [
        dict(id="a", top=1120, start=0.6, end=5.6, scrim=0.55, tint=(30, 20, 12), lines=[
            (112, 400, "italic", ["l’amère", "saveur"]),
            (92, 400, "italic", ["de", "la"]),
            (236, 800, "normal", [("liberté", "or@3.2")]),
        ]),
    ],
}

def build(cid, blocks):
    css, body, js = [], [], []
    for b in blocks:
        bid = f"{cid}-{b['id']}"
        h = int(sum(l[0] * 1.14 for l in b["lines"])) + 20
        tint = ", ".join(str(c) for c in b.get("tint", (11, 11, 12)))
        a = b["scrim"]
        if b.get("kind") == "bottom":
            # l'eau, le sol : plus sombres vers l'objectif. Dégradé pleine largeur jusqu'au bas du cadre, nul 220 px au-dessus du texte
            scrim = (f"left: -64px; top: -220px; width: 1080px; height: {1920 - b['top'] + 220}px;\n"
                     f"      background: linear-gradient(to bottom, rgba({tint}, 0) 0%, rgba({tint}, {a * 0.55:.2f}) 20%, rgba({tint}, {a}) 42%, rgba({tint}, {a}) 100%);")
        elif b.get("kind") == "top":
            # un ciel qui s'assombrit vers le zénith : dégradé pleine largeur depuis le haut du cadre (pas un nuage derrière le texte)
            scrim = (f"left: -64px; top: -{b['top']}px; width: 1080px; height: {b['top'] + h + 260}px;\n"
                     f"      background: linear-gradient(to bottom, rgba({tint}, {a}) 0%, rgba({tint}, {a * 0.92:.2f}) 52%, rgba({tint}, {a * 0.5:.2f}) 78%, rgba({tint}, 0) 100%);")
        else:
            scrim = (f"left: -64px; right: -60px; top: -260px; bottom: -260px;\n"
                     f"      background: radial-gradient(ellipse 50% 50% at 40% 50%, rgba({tint}, {a}) 0%, rgba({tint}, {a * 0.8:.2f}) 34%, rgba({tint}, {a * 0.3:.2f}) 68%, rgba({tint}, 0) 100%);")
        css.append(f"""    #{bid} {{ position: absolute; left: 64px; top: {b['top']}px; width: 956px; height: {h}px; }}
    #{bid}-scrim {{ position: absolute; {scrim} }}
    #{bid}-text {{ position: absolute; left: 0; top: 0; font-family: "Playfair Display", serif; color: {b.get('color', '#fbf5e8')}; white-space: nowrap;
      text-shadow: {'0 2px 18px rgba(255, 244, 222, 0.55)' if b.get('color') else '0 3px 26px rgba(11, 11, 12, 0.7), 0 1px 3px rgba(11, 11, 12, 0.55)'}; }}""")
        rows, golds = [], []
        for i, (size, weight, style, words) in enumerate(b["lines"]):
            spans = []
            for j, w in enumerate(words):
                gold = None
                if isinstance(w, tuple):
                    w, gold = w
                wid = f"{bid}-w{i}{j}"
                if gold:
                    golds.append((wid, float(gold.split("@")[1])))
                spans.append(f'<span id="{wid}" class="{bid}-w">{html.escape(w)}</span>')
            rows.append(f'        <div style="font-size: {size}px; font-weight: {weight}; font-style: {style}; line-height: 1.14">{" ".join(spans)}</div>')
        css.append(f"    .{bid}-w {{ display: inline-block; }}")
        fin = 0.8 if b.get("kind") in ("top", "bottom") else 0.3  # un ciel, une eau changent lentement
        c0 = max(0.0, b["start"] - (fin - 0.3))       # le bloc s'ouvre avec son voile, avant le premier mot
        dur = b["end"] - c0
        body.append(f"""    <div id="{bid}" class="clip" data-start="{c0:.2f}" data-duration="{dur:.2f}" data-layout-allow-overflow data-layout-allow-safe-zone>
      <div id="{bid}-scrim"></div>
      <div id="{bid}-text">
{chr(10).join(rows)}
      </div>
    </div>""")
        s, e = b["start"], b["end"]
        js.append(f"""    tl.fromTo("#{bid}-scrim", {{ opacity: 0 }}, {{ opacity: 1, duration: {fin}, ease: "{'sine.inOut' if fin > 0.3 else 'sine.out'}" }}, {c0:.2f});
    tl.fromTo(".{bid}-w", {{ opacity: 0, filter: "blur(6px)" }}, {{ opacity: 1, filter: "blur(0px)", duration: 0.13, ease: "power1.out", stagger: 0.11 }}, {s + 0.04:.2f});
    tl.fromTo(".{bid}-w", {{ opacity: 1, filter: "blur(0px)" }}, {{ opacity: 0, filter: "blur(5px)", duration: 0.26, ease: "power1.in", immediateRender: false }}, {e - 0.32:.2f});
    tl.fromTo("#{bid}-scrim", {{ opacity: 1 }}, {{ opacity: 0, duration: {fin}, ease: "{'sine.inOut' if fin > 0.3 else 'sine.in'}", immediateRender: false }}, {e - 0.04 - fin:.2f});""")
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
