#!/usr/bin/env python3
"""Génère les calques typographiques (compositions/t-*.html) du film « Afrique ».
Textes : SPEC.md § 2 (liste blanche). Entrée mot à mot : flou 6 px -> 0 + opacité en 0,13 s, sans translation."""
import os, html

OUT = os.path.join(os.path.dirname(__file__), "..", "compositions")

# bloc : id, top (px), start/end (s, locales à l'hôte), scrim (opacité max), lignes [(taille px, graisse, style, mots)]
# un mot peut être (texte, "or@3.2") : il passe à l'or à cette seconde (locale)
OVERLAYS = {
    "t-s3-fleuve": [
        dict(id="a", top=300, start=1.4, end=3.6, scrim=0.58, lines=[
            (124, 400, "italic", ["Je", "ne", "t’ai"]),
            (150, 700, "italic", ["jamais", "connue"]),
        ]),
    ],
    "t-s5-dos": [
        dict(id="a", top=290, start=0.6, end=4.0, scrim=0.5, lines=[
            (196, 800, "normal", ["Afrique"]),
            (112, 400, "italic", ["dis-moi", "Afrique"]),
        ]),
    ],
    "t-s7-repousse": [
        dict(id="a", top=1240, start=0.6, end=2.4, scrim=0.55, lines=[
            (140, 700, "italic", ["qui", "repousse"]),
        ]),
        dict(id="b", top=1180, start=2.8, end=5.6, scrim=0.55, lines=[
            (132, 400, "italic", ["patiemment"]),
            (144, 800, "italic", ["obstinément"]),
        ]),
    ],
    "t-s8-fruit": [
        dict(id="a", top=1120, start=0.6, end=5.6, scrim=0.55, lines=[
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
        css.append(f"""    #{bid} {{ position: absolute; left: 64px; top: {b['top']}px; width: 956px; height: {h}px; }}
    #{bid}-scrim {{ position: absolute; left: -64px; right: -60px; top: -110px; bottom: -110px;
      background: radial-gradient(ellipse 62% 56% at 38% 50%, rgba(11, 11, 12, {b['scrim']}) 0%, rgba(11, 11, 12, {b['scrim'] * 0.62:.2f}) 50%, rgba(11, 11, 12, 0) 100%); }}
    #{bid}-text {{ position: absolute; left: 0; top: 0; font-family: "Playfair Display", serif; color: #fbf5e8; white-space: nowrap;
      text-shadow: 0 3px 26px rgba(11, 11, 12, 0.7), 0 1px 3px rgba(11, 11, 12, 0.55); }}""")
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
        dur = b["end"] - b["start"]
        body.append(f"""    <div id="{bid}" class="clip" data-start="{b['start']}" data-duration="{dur:.2f}" data-layout-allow-overflow data-layout-allow-safe-zone>
      <div id="{bid}-scrim"></div>
      <div id="{bid}-text">
{chr(10).join(rows)}
      </div>
    </div>""")
        s, e = b["start"], b["end"]
        js.append(f"""    tl.fromTo("#{bid}-scrim", {{ opacity: 0 }}, {{ opacity: 1, duration: 0.3, ease: "sine.out" }}, {s});
    tl.fromTo(".{bid}-w", {{ opacity: 0, filter: "blur(6px)" }}, {{ opacity: 1, filter: "blur(0px)", duration: 0.13, ease: "power1.out", stagger: 0.11 }}, {s + 0.04:.2f});
    tl.fromTo(".{bid}-w", {{ opacity: 1, filter: "blur(0px)" }}, {{ opacity: 0, filter: "blur(5px)", duration: 0.26, ease: "power1.in", immediateRender: false }}, {e - 0.32:.2f});
    tl.fromTo("#{bid}-scrim", {{ opacity: 1 }}, {{ opacity: 0, duration: 0.3, ease: "sine.in", immediateRender: false }}, {e - 0.34:.2f});""")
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
