"""Write the HyperFrames project for the Aïlila film (index.html + one file per scene).
Usage: python3 build_film.py <project_dir> <logo_parts.json>
Cuts are the detected beats of "Relax Kora Mali" in film time, as in video 1.
"""
import json, os, random, sys

OUT, PARTS = sys.argv[1], json.load(open(sys.argv[2]))
WAB = open(os.path.join(os.path.dirname(os.path.abspath(sys.argv[2])), 'wab.svg.txt')).read()
NAVY, GOLD, CREAM = '#0B1444', '#EEC363', '#FBF3E4'
W, H, DUR = 1080, 1920, 52.2
CUT = dict(origine=5.331, purete=10.663, rituel=15.98, cheveux=19.533, visage=23.086, corps=26.638,
           eclat=30.191, commande=34.64, signature=42.2)
XF = 0.8

# ------------------------------------------------------------------ logo (vector parts traced from the supplied PNG)
def g(idx, cls=''):
    return ''.join(f'<path class="{cls}" fill-rule="evenodd" d="{PARTS[i]["d"]}"/>' for i in idx)

by_x = lambda ids: sorted(ids, key=lambda i: PARTS[i]['x'])
MOON, I_STEM, W_SPK, WORD, TAG = [2], [5], by_x([6, 7]), by_x(range(8, 14)), by_x(range(14, 34))
OUTER = '627,180 543.5,262.6 431.6,263 431.5,377.6 351.4,458.6 431.8,539.6 431.6,655.1 546.3,655.5 627.3,735.3 708.5,655.4 822.6,654.9 822.7,539.1 900.8,458 822.8,378.5 822.6,263.2 709.8,262.6'
INNER = '626.2,204.5 551.4,279.9 448.8,280.5 448.5,385.3 376,458.9 449,532.8 449.2,637.3 553.2,637.5 627.8,710.6 701,637.7 804.8,637 804.8,532.5 876.8,458.1 805.3,385.6 805.2,280.5 702.6,279.9'

def emblem(style, extra=''):
    return f'<svg {extra} viewBox="340 168 573 579" style="{style}" fill="{GOLD}" aria-hidden="true">{g([0, 1, 2, 3, 4, 5])}</svg>'

def wordmark(style, extra=''):
    return f'<svg {extra} viewBox="326 762 602 154" style="{style}" fill="{GOLD}" role="img" aria-label="AÏLILA">{g([6, 7, *WORD])}</svg>'

SPARK = 'M50 0C53 34 66 47 100 50C66 53 53 66 50 100C47 66 34 53 0 50C34 47 47 34 50 0Z'

def sparkles(prefix, pts):
    return ''.join(f'<svg id="{prefix}-s{i}" class="spk" viewBox="0 0 100 100" style="left:{x}px;top:{y}px;width:{s}px;height:{s}px" '
                   f'fill="{GOLD}" aria-hidden="true"><path d="{SPARK}"/></svg>' for i, (x, y, s) in enumerate(pts))

def twinkle(prefix, pts, t0, t1, seed):
    r = random.Random(seed); out = [f'tl.set(".spk",{{scale:.3}},0);']
    for i in range(len(pts)):
        t = t0 + r.uniform(0, 1.6)
        while t < t1 - .4:
            d = round(r.uniform(.7, 1.3), 2); pk = r.uniform(.55, 1); t = round(t, 2)
            out.append(f'tl.to("#{prefix}-s{i}",{{opacity:{pk:.2f},scale:1,duration:{d},ease:"sine.out"}},{t});'
                       f'tl.to("#{prefix}-s{i}",{{opacity:0,scale:.3,duration:{d},ease:"sine.in"}},{t + d + .03:.2f});')
            t += 2 * d + r.uniform(.4, 1.4)
    return '\n    '.join(out)

FONTS = '''@font-face{font-family:"Playfair Display";font-style:normal;font-weight:400 600;font-display:block;src:url("assets/fonts/PlayfairDisplay-normal.woff2") format("woff2");}
    @font-face{font-family:"Playfair Display";font-style:italic;font-weight:400 600;font-display:block;src:url("assets/fonts/PlayfairDisplay-italic.woff2") format("woff2");}
    @font-face{font-family:"Inter";font-style:normal;font-weight:400 700;font-display:block;src:url("assets/fonts/Inter-normal.woff2") format("woff2");}'''

BASE = f'''{FONTS}
    #root{{position:absolute;inset:0;overflow:hidden;}}
    .wrap,.cam,.full,.shade{{position:absolute;inset:0;}}
    .plate{{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover;}}
    .t{{position:absolute;white-space:nowrap;}}
    .pf{{font-family:"Playfair Display",serif;}} .in{{font-family:"Inter",sans-serif;}}
    .cream{{color:{CREAM};}} .gold{{color:{GOLD};}}
    .caps{{text-transform:uppercase;}}
    .shine{{background:linear-gradient(100deg,#C99A3E 0%,{GOLD} 30%,#FFF4D6 48%,{GOLD} 64%,#C99A3E 100%);background-size:320% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;}}
    .spk{{position:absolute;opacity:0;}}'''


def scene(name, css, html, js, fade=True):
    p = '' if not fade else f'tl.fromTo("#{name}-wrap",{{opacity:0}},{{opacity:1,duration:{XF},ease:"sine.inOut"}},0);'
    doc = f'''<template>
  <style>
    {BASE}
    {css}
  </style>
  <div id="root" data-composition-id="{name}" data-width="{W}" data-height="{H}">
    <div id="{name}-wrap" class="wrap">
      {html}
    </div>
  </div>
  <script>
    const tl = gsap.timeline({{ paused: true }});
    const IN = (sel, t, d = 1.1, y = 22) => tl.fromTo(sel, {{ opacity: 0, y, filter: "blur(10px)" }}, {{ opacity: 1, y: 0, filter: "blur(0px)", duration: d, ease: "power3.out" }}, t);
    const OUT = (sel, t, d = 0.6) => tl.to(sel, {{ opacity: 0, filter: "blur(7px)", duration: d, ease: "power2.in" }}, t);
    {p}
    {js}
    window.__timelines["{name}"] = tl;
  </script>
</template>
'''
    open(f'{OUT}/compositions/{name}.html', 'w').write(doc)


def start(n):
    return round(CUT[n] - XF / 2, 3)


# ------------------------------------------------------------------ garde (cover, thumbnail from frame 0)
gp = [(120, 190, 26), (930, 170, 34), (210, 560, 22), (980, 520, 26), (70, 400, 30), (860, 330, 20), (1000, 330, 18)]
scene('garde', f'''
    #garde-shade{{background:linear-gradient(to bottom,{NAVY} 0%,{NAVY} 25%,rgba(11,20,68,.86) 33%,rgba(11,20,68,.25) 40%,rgba(11,20,68,0) 47%);}}
    #garde-title{{left:0;width:1080px;text-align:center;top:424px;font:italic 500 148px/1.12 "Playfair Display",serif;}}
    #garde-sub{{left:0;width:1080px;text-align:center;top:606px;font-weight:600;font-size:35px;line-height:1;letter-spacing:.2em;padding-left:.2em;}}''',
      f'''<div id="garde-cam" class="cam"><img class="plate" src="assets/img/garde.jpg" alt=""></div>
      <div id="garde-shade" class="shade"></div>
      {sparkles('garde', gp)}
      <div id="garde-logo">{emblem('position:absolute;left:463px;top:186px;width:154px;height:156px')}{wordmark('position:absolute;left:430px;top:358px;width:220px;height:56px')}</div>
      <div id="garde-title" class="t pf"><span id="garde-shine" class="shine">L’or liquide</span></div>
      <div id="garde-sub" class="t in cream caps">Huile d’argan · 100&#8239;% pure</div>''',
      f'''tl.fromTo("#garde-cam",{{scale:1}},{{scale:1.035,duration:5.8,ease:"none",transformOrigin:"50% 37%"}},0);
    tl.fromTo("#garde-shine",{{backgroundPosition:"100% 0"}},{{backgroundPosition:"0% 0",duration:2.2,ease:"sine.inOut"}},0.5);
    OUT("#garde-logo",4.3,0.6); OUT("#garde-title",4.4,0.6); OUT("#garde-sub",4.5,0.6);
    {twinkle('garde', gp, .1, 4.6, 3)}''', fade=False)

# ------------------------------------------------------------------ origine
s = start('origine')
scene('origine', f'''
    #origine-shade{{background:linear-gradient(to bottom,rgba(9,12,34,.82) 0%,rgba(9,12,34,.6) 24%,rgba(9,12,34,.2) 38%,rgba(9,12,34,0) 48%);}}
    .line{{left:0;width:1080px;text-align:center;}}''',
      '''<div id="origine-cam" class="cam"><img class="plate" src="assets/img/origine.jpg" alt=""></div>
      <div id="origine-shade" class="shade"></div>
      <div id="origine-l1" class="t pf cream line" style="top:312px;font-size:82px;line-height:1.2">Du cœur de l’arganier,</div>
      <div id="origine-l2" class="t pf cream line" style="top:414px;font-size:82px;line-height:1.2">une huile rare</div>
      <div id="origine-l3" class="t pf gold line" style="top:514px;font-size:88px;line-height:1.2;font-style:italic;font-weight:500">et précieuse.</div>''',
      f'''tl.fromTo("#origine-cam",{{scale:1.16,yPercent:4}},{{scale:1.08,yPercent:-1.5,duration:6.4,ease:"sine.inOut"}},0);
    IN("#origine-l1",{5.75 - s:.2f}); IN("#origine-l2",{6.45 - s:.2f}); IN("#origine-l3",{7.1 - s:.2f});
    OUT(["#origine-l1","#origine-l2","#origine-l3"],{9.75 - s:.2f},0.6);''')

# ------------------------------------------------------------------ purete
s = start('purete')
scene('purete', '''
    #purete-shade{background:radial-gradient(ellipse 60% 32% at 78% 32%,rgba(9,12,34,.82) 0%,rgba(9,12,34,.6) 48%,rgba(9,12,34,0) 100%);}
    .r{right:58px;text-align:right;}
    #purete-hair{position:absolute;right:62px;top:724px;width:300px;height:2px;background:linear-gradient(90deg,transparent,#EEC363);}''',
      '''<div id="purete-cam" class="cam"><img class="plate" src="assets/img/purete.jpg" alt=""></div>
      <div id="purete-shade" class="shade"></div>
      <div id="purete-l1" class="t pf r" style="top:376px;font-size:156px;line-height:1.1;font-weight:600"><span id="purete-shine" class="shine">100&#8239;%</span></div>
      <div id="purete-l2" class="t pf cream r" style="top:546px;font-size:128px;line-height:1.1;font-style:italic">pure.</div>
      <div id="purete-hair"></div>
      <div id="purete-l3" class="t in cream caps r" style="top:760px;font-size:33px;line-height:1;font-weight:600;letter-spacing:.15em">Non torréfiée</div>
      <div id="purete-l4" class="t in cream caps r" style="top:814px;font-size:33px;line-height:1;font-weight:600;letter-spacing:.15em">Qualité cosmétique</div>''',
      f'''tl.fromTo("#purete-cam",{{scale:1.0}},{{scale:1.06,duration:6.3,ease:"sine.inOut",transformOrigin:"18% 52%"}},0);
    IN("#purete-l1",{11.15 - s:.2f}); tl.fromTo("#purete-shine",{{backgroundPosition:"100% 0"}},{{backgroundPosition:"0% 0",duration:2.2,ease:"sine.inOut"}},{11.5 - s:.2f});
    IN("#purete-l2",{11.75 - s:.2f});
    tl.fromTo("#purete-hair",{{scaleX:0,opacity:1}},{{scaleX:1,duration:0.9,ease:"power3.out",transformOrigin:"100% 50%"}},{12.3 - s:.2f});
    IN("#purete-l3",{12.55 - s:.2f}); IN("#purete-l4",{12.9 - s:.2f});
    OUT(["#purete-l1","#purete-l2","#purete-hair","#purete-l3","#purete-l4"],{15.05 - s:.2f},0.6);''')


def film(name, nxt, shade, html, js, clip_len, offset=0.0):
    d = round(CUT[nxt] + XF / 2 - start(name) + .05, 3)
    assert d <= clip_len - offset, (name, d, clip_len)
    scene(name, f'#{name}-shade{{{shade}}}',
          f'''<div id="{name}-cam" class="cam"><video id="{name}-clip" class="clip plate" src="assets/video/{name}.mp4" data-start="0" data-duration="{d}" data-media-start="{offset}" data-track-index="1" muted playsinline></video></div>
      <div id="{name}-shade" class="shade"></div>
      {html}''', js)


# ------------------------------------------------------------------ rituel (opening of the evening ritual)
s = start('rituel')
film('rituel', 'cheveux', 'background:linear-gradient(to bottom,rgb(11,20,68) 0%,rgb(11,20,68) 6.2%,rgba(11,20,68,.72) 13%,rgba(11,20,68,.42) 22%,rgba(11,20,68,0) 32%);} #rituel-cam{top:112px;bottom:-112px;',
     '''<div id="rituel-l1" class="t pf cream" style="left:0;width:1080px;text-align:center;top:262px;font-size:80px;line-height:1.15">Votre rituel</div>
      <div id="rituel-l2" class="t pf" style="left:0;width:1080px;text-align:center;top:346px;font-size:112px;line-height:1.15;font-style:italic;font-weight:500"><span id="rituel-shine" class="shine">du soir</span></div>''',
     f'''IN("#rituel-l1",{16.25 - s:.2f}); IN("#rituel-l2",{16.7 - s:.2f});
    tl.fromTo("#rituel-shine",{{backgroundPosition:"100% 0"}},{{backgroundPosition:"0% 0",duration:2,ease:"sine.inOut"}},{17.0 - s:.2f});
    OUT(["#rituel-l1","#rituel-l2"],{18.75 - s:.2f},0.5);''', 5.04, 0.6)

# ------------------------------------------------------------------ three gestures, one layout
GEST = [('cheveux', 'visage', 'Premier geste', 'Cheveux', ['Des longueurs', 'aux pointes.']),
        ('visage', 'corps', 'Deuxième geste', 'Visage', ['En pressions', 'douces.']),
        ('corps', 'eclat', 'Troisième geste', 'Corps', ['Sur peau propre,', 'lentement.'])]
for n, nx, k, w, ls in GEST:
    s = start(n)
    film(n, nx, 'background:radial-gradient(ellipse 50% 24% at 6% 18.5%,rgba(11,20,68,.84) 0%,rgba(11,20,68,.66) 50%,rgba(11,20,68,0) 100%);',
         f'''<div id="{n}-k" class="t in cream caps" style="left:72px;top:262px;font-size:29px;line-height:1;font-weight:600;letter-spacing:.2em">{k}</div>
      <div id="{n}-w" class="t pf gold" style="left:68px;top:304px;font-size:104px;line-height:1.15;font-style:italic;font-weight:500">{w}</div>
      <div id="{n}-l1" class="t in cream" style="left:74px;top:448px;font-size:37px;line-height:1.25;font-weight:500">{ls[0]}</div>
      <div id="{n}-l2" class="t in cream" style="left:74px;top:494px;font-size:37px;line-height:1.25;font-weight:500">{ls[1]}</div>''',
         f'''IN("#{n}-k",0.55,0.8,0); IN("#{n}-w",0.7); IN(["#{n}-l1","#{n}-l2"],1.15,0.9,12);
    OUT(["#{n}-k","#{n}-w","#{n}-l1","#{n}-l2"],{CUT[nx] - s - .75:.2f},0.45);''', 5.04)

# ------------------------------------------------------------------ eclat (smile + bottle)
s = start('eclat')
film('eclat', 'commande', 'background:linear-gradient(to top,rgba(11,20,68,.86) 0%,rgba(11,20,68,.7) 19%,rgba(11,20,68,.24) 31%,rgba(11,20,68,0) 40%);',
     '''<div id="eclat-l1" class="t pf cream" style="right:70px;text-align:right;top:1356px;font-size:88px;line-height:1.18">Révélez votre</div>
      <div id="eclat-l2" class="t pf gold" style="right:66px;text-align:right;top:1458px;font-size:94px;line-height:1.18;font-style:italic;font-weight:500">éclat naturel.</div>''',
     f'''IN("#eclat-l1",{31.5 - s:.2f}); IN("#eclat-l2",{31.95 - s:.2f}); OUT(["#eclat-l1","#eclat-l2"],{34.0 - s:.2f},0.5);''', 6.04)

# ------------------------------------------------------------------ commande (call to action)
s = start('commande')
cp = [(90, 120, 30), (960, 150, 24), (60, 1300, 24), (985, 1260, 30), (170, 1660, 26), (880, 1700, 20), (540, 1760, 24), (930, 1480, 18)]
scene('commande', f'''
    #commande-bg{{background:radial-gradient(ellipse 80% 40% at 50% 42%,rgba(238,195,99,.12),rgba(238,195,99,0) 70%),{NAVY};}}
    #commande-band{{position:absolute;left:0;top:540px;width:1080px;height:600px;overflow:hidden;}}
    #commande-cam{{position:absolute;left:-34px;top:0px;width:1148px;height:646px;}}
    .rule{{position:absolute;left:0;top:839px;width:1080px;height:2px;background:linear-gradient(90deg,transparent,{GOLD} 18%,#FFF0C8 50%,{GOLD} 82%,transparent);}}
    .c{{left:0;width:1080px;text-align:center;}}
    #commande-pill{{display:inline-block;padding:28px 58px;border-radius:999px;color:{NAVY};background:linear-gradient(180deg,#F8DD9C,{GOLD} 55%,#D3A244);box-shadow:0 10px 40px rgba(238,195,99,.26);font-family:"Inter",sans-serif;font-weight:700;font-size:40px;line-height:1;}}''',
      f'''<div id="commande-bg" class="full"></div>
      {sparkles('commande', cp)}
      <div id="commande-mark">{wordmark('position:absolute;left:440px;top:204px;width:200px;height:51px')}</div>
      <div id="commande-title" class="t pf c" style="top:280px;font-size:122px;line-height:1.15;font-style:italic;font-weight:500"><span id="commande-shine" class="shine">L’or liquide</span></div>
      <div id="commande-sub" class="t in cream caps c" style="top:444px;font-size:32px;line-height:1;font-weight:600;letter-spacing:.2em;padding-left:.2em">Huile d’argan · 100&#8239;% pure</div>
      <div id="commande-band"><div id="commande-cam"><img class="plate" src="assets/img/commande.jpg" alt=""></div></div>
      <div id="commande-r1" class="rule"></div><div id="commande-r2" class="rule"></div>
      <div id="commande-cta" class="t c" style="top:1206px"><span id="commande-pill">Commandez dès maintenant</span></div>
      <div id="commande-tel" class="t in cream c" style="top:1362px;font-size:88px;line-height:1.1;font-weight:600;letter-spacing:.01em;font-variant-numeric:tabular-nums"><svg viewBox="0 0 256 258" width="98" height="99" role="img" aria-label="WhatsApp Business" style="vertical-align:-18px;margin-right:26px">{WAB}</svg>+253&nbsp;77&nbsp;04&nbsp;39&nbsp;39</div>''',
      f'''IN("#commande-mark",0.5,0.9,0); IN("#commande-title",0.7); IN("#commande-sub",1.15);
    tl.fromTo("#commande-shine",{{backgroundPosition:"100% 0"}},{{backgroundPosition:"0% 0",duration:2.2,ease:"sine.inOut"}},1.4);
    tl.fromTo("#commande-band",{{clipPath:"inset(300px 0px 300px 0px)"}},{{clipPath:"inset(0px 0px 0px 0px)",duration:1,ease:"power2.inOut"}},0.7);
    tl.fromTo("#commande-r1",{{y:0,opacity:0}},{{opacity:1,duration:0.3}},0.5); tl.to("#commande-r1",{{y:-300,duration:1,ease:"power2.inOut"}},0.7);
    tl.fromTo("#commande-r2",{{y:0,opacity:0}},{{opacity:1,duration:0.3}},0.5); tl.to("#commande-r2",{{y:299,duration:1,ease:"power2.inOut"}},0.7);
    tl.fromTo("#commande-cam",{{scale:1}},{{scale:1.07,duration:8.4,ease:"none",transformOrigin:"50% 6%"}},0);
    tl.fromTo("#commande-cta",{{opacity:0,scale:0.92}},{{opacity:1,scale:1,duration:0.8,ease:"power3.out"}},1.9);
    IN("#commande-tel",2.2,0.8,12);
    {twinkle('commande', cp, .8, 7.6, 11)}''')

# ------------------------------------------------------------------ signature (Aïlila logo, drawn on the sound of the end tag)
s = CUT['signature'] - XF / 2
r = random.Random(8)
sp = [(r.randrange(30, 1030), y, r.randrange(12, 30)) for y in (90, 170, 250, 330, 420, 520, 640, 780, 900, 1010, 1120, 1240, 1420, 1500, 1580, 1660, 1740, 1820)
      for x in (0,)]
sp = [(x if not (440 <= y <= 1360 and 120 < x < 940) else (40 if x < 540 else 1010), y, z) for x, y, z in sp]
letters = ''.join(f'<path id="signature-w{i}" class="ltr" fill-rule="evenodd" d="{PARTS[j]["d"]}"/>' for i, j in enumerate(WORD))
scene('signature', f'''
    #signature-bg{{background:radial-gradient(ellipse 70% 38% at 50% 44%,rgba(58,78,176,.42),rgba(11,20,68,0) 72%),{NAVY};}}
    #signature-svg{{position:absolute;left:0;top:0;width:1080px;height:1920px;}}
    #signature-halo{{position:absolute;left:140px;top:330px;width:800px;height:800px;border-radius:50%;background:radial-gradient(circle,rgba(238,195,99,.34) 0%,rgba(238,195,99,.1) 40%,rgba(238,195,99,0) 68%);opacity:0;}}''',
      f'''<div id="signature-bg" class="full"></div>
      {sparkles('signature', sp)}
      <div id="signature-halo"></div>
      <svg id="signature-svg" viewBox="0 0 1080 1920" role="img" aria-label="AÏLILA — Rituels de nuit du Maroc">
        <defs>
          <linearGradient id="signature-gl" gradientUnits="userSpaceOnUse" x1="-500" y1="0" x2="-140" y2="160"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#FFFBEF" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
          <clipPath id="signature-moonclip"><rect id="signature-moonrect" x="455" y="295" width="340" height="332"/></clipPath>
        </defs>
        <g transform="translate(540 742) scale(1.42) translate(-627 -458)">
          <polygon id="signature-o" points="{OUTER}" fill="none" stroke="{GOLD}" stroke-width="8.4" stroke-linejoin="miter" stroke-miterlimit="4" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/>
          <polygon id="signature-i" points="{INNER}" fill="none" stroke="{GOLD}" stroke-width="3.6" stroke-linejoin="miter" stroke-miterlimit="4" pathLength="100" stroke-dasharray="100" stroke-dashoffset="-100"/>
          <g id="signature-logo" fill="{GOLD}" opacity="0">{g([0, 1])}</g>
          <g clip-path="url(#signature-moonclip)"><g id="signature-moon" fill="{GOLD}">{g(MOON)}</g></g>
          <g id="signature-stem" fill="{GOLD}">{g(I_STEM)}</g>
          <g id="signature-d1" fill="{GOLD}">{g([3])}</g><g id="signature-d2" fill="{GOLD}">{g([4])}</g>
          <g id="signature-word" fill="{GOLD}">{letters}</g>
          <g id="signature-e1" fill="{GOLD}">{g(W_SPK[:1])}</g><g id="signature-e2" fill="{GOLD}">{g(W_SPK[1:])}</g>
          <g id="signature-tag" fill="#F6DFA8">{g(TAG)}</g>
          <g id="signature-sheen" fill="url(#signature-gl)">{g([0, 2, 5, *WORD])}</g>
        </g>
      </svg>''',
      f'''const A = (t) => t - {s:.3f};
    tl.to("#signature-o",{{strokeDashoffset:0,duration:2.3,ease:"power1.inOut"}},A(42.55));
    tl.to("#signature-i",{{strokeDashoffset:0,duration:2.3,ease:"power1.inOut"}},A(42.85));
    tl.fromTo("#signature-halo",{{opacity:0,scale:0.7}},{{opacity:1,scale:1,duration:2.6,ease:"sine.out"}},A(42.9));
    tl.fromTo("#signature-moonrect",{{attr:{{y:627,height:0}}}},{{attr:{{y:295,height:332}},duration:1.7,ease:"power2.inOut"}},A(43.7));
    tl.fromTo("#signature-stem",{{opacity:0,y:26}},{{opacity:1,y:0,duration:0.9,ease:"power3.out"}},A(45.0));
    tl.fromTo("#signature-d1",{{opacity:0,scale:0.1,rotation:-90,svgOrigin:"612 356"}},{{opacity:1,scale:1,rotation:0,duration:0.7,ease:"back.out(1.6)"}},A(45.5));
    tl.fromTo("#signature-d2",{{opacity:0,scale:0.1,rotation:90,svgOrigin:"647 356"}},{{opacity:1,scale:1,rotation:0,duration:0.7,ease:"back.out(1.6)"}},A(45.68));
    tl.to("#signature-logo",{{opacity:1,duration:0.4}},A(45.2));
    tl.fromTo(".ltr",{{opacity:0,y:18}},{{opacity:1,y:0,duration:0.9,stagger:0.11,ease:"power3.out"}},A(45.75));
    tl.fromTo("#signature-e1",{{opacity:0,scale:0.1,svgOrigin:"468.5 778"}},{{opacity:1,scale:1,duration:0.6,ease:"back.out(1.6)"}},A(46.75));
    tl.fromTo("#signature-e2",{{opacity:0,scale:0.1,svgOrigin:"496.5 778"}},{{opacity:1,scale:1,duration:0.6,ease:"back.out(1.6)"}},A(46.9));
    tl.fromTo("#signature-tag",{{opacity:0}},{{opacity:1,duration:1.1,ease:"sine.out"}},A(47.0));
    tl.fromTo("#signature-gl",{{attr:{{x1:-520,x2:-160}}}},{{attr:{{x1:1500,x2:1860}},duration:2.4,ease:"sine.inOut"}},A(47.75));
    {twinkle('signature', sp, .5, 9.8, 21)}''')

# ------------------------------------------------------------------ eclats (warm light on the cuts)
FL = [(5.331, .9, .7, 24, 30), (10.663, .8, .4, 78, 24), (15.98, .9, .5, 74, 40), (30.191, .7, .6, 70, 30)]
scene('eclats', '.fl{position:absolute;inset:-200px;opacity:0;mix-blend-mode:screen;}',
      ''.join(f'<div id="eclats-{i}" class="fl" style="background:radial-gradient(circle at {x}% {y}%,rgba(255,240,205,.95) 0%,rgba(255,200,120,.6) 16%,rgba(227,160,60,.26) 34%,rgba(227,179,76,0) 58%)"></div>' for i, (_, _, _, x, y) in enumerate(FL)),
      '\n    '.join(f'tl.fromTo("#eclats-{i}",{{opacity:0}},{{opacity:{pk},duration:{d / 2},ease:"sine.in"}},{t - d / 2:.3f});tl.to("#eclats-{i}",{{opacity:0,duration:{d / 2},ease:"sine.out"}},{t:.3f});' for i, (t, d, pk, _, _) in enumerate(FL)), fade=False)

# ------------------------------------------------------------------ root
order = ['garde', 'origine', 'purete', 'rituel', 'cheveux', 'visage', 'corps', 'eclat', 'commande', 'signature']
hosts = []
for i, n in enumerate(order):
    a = 0 if n == 'garde' else start(n)
    b = DUR if n == 'signature' else CUT[order[i + 1]] + XF / 2 + .05
    hosts.append(f'<div id="{n}" data-composition-id="{n}" data-composition-src="compositions/{n}.html" data-start="{a:.3f}" data-duration="{b - a:.3f}" data-track-index="{1 + i % 2}" data-track-kind="graphics" data-width="{W}" data-height="{H}" style="z-index:{i + 1}"></div>')
hosts.append(f'<div id="eclats" data-composition-id="eclats" data-composition-src="compositions/eclats.html" data-start="0" data-duration="32" data-track-index="3" data-track-kind="graphics" data-width="{W}" data-height="{H}" style="z-index:30;mix-blend-mode:screen"></div>')
nl = '\n      '
open(f'{OUT}/index.html', 'w').write(f'''<!doctype html>
<html lang="fr">
  <head>
    <meta charset="UTF-8" />
    <title>Aïlila — L’or liquide</title>
    <meta name="viewport" content="width={W}, height={H}" />
    <script src="assets/gsap.min.js"></script>
    <style>
      {FONTS}
      *{{margin:0;padding:0;box-sizing:border-box;}}
      html,body{{margin:0;width:{W}px;height:{H}px;overflow:hidden;background:{NAVY};}}
      #root{{position:relative;width:{W}px;height:{H}px;overflow:hidden;background:{NAVY};}}
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="{DUR}" data-width="{W}" data-height="{H}">
      {nl.join(hosts)}
      <audio id="musique" class="clip" src="assets/musique.m4a" data-start="0" data-duration="{DUR}" data-track-index="10" data-volume="1"></audio>
    </div>
    <script>
      window.__timelines = window.__timelines || {{}};
      window.__timelines["main"] = gsap.timeline({{ paused: true }});
    </script>
  </body>
</html>
''')
print('written', len(order) + 1, 'scenes')
