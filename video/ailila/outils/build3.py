"""une-goutte/: 'Une goutte, trois bienfaits' cut to "Huile d'Argan" (114 bpm). Type enters on the beat and stays long enough to be read."""
import json, sys, os
src = open('outils/build_film.py').read()
head = src[:src.index("# ------------------------------------------------------------------ garde")]
sig = src[src.index("# ------------------------------------------------------------------ signature"):src.index("# ------------------------------------------------------------------ eclats")]
sys.argv = ['x', 'une-goutte', 'ref/logo_parts.json']
exec(head.replace("os.path.dirname(os.path.abspath(sys.argv[2]))", "'ref'"))
ED = json.load(open('song/edit.json')); DUR, BAR = ED['DUR'], ED['BAR']; KERN = json.load(open('ref/kern.json'))
b = lambda n: n * BAR
INK, ORK = NAVY, '#8A3F0B'
hs = open('une-goutte/assets/hairset.js').read(); open('une-goutte/assets/hairset.js', 'w').write(hs)
KH = 'M50 0L64.6 14.6L85.4 14.6L85.4 35.4L100 50L85.4 64.6L85.4 85.4L64.6 85.4L50 100L35.4 85.4L14.6 85.4L14.6 64.6L0 50L14.6 35.4L14.6 14.6L35.4 14.6Z'

CSS = f'''
    .c{{left:0;width:1080px;text-align:center;}} .navy{{color:{INK};}}
    .k{{left:0;width:1080px;text-align:center;top:252px;font:600 36px/1 "Inter",sans-serif;letter-spacing:.2em;word-spacing:.15em;padding-left:.2em;}}
    .h{{left:0;width:1080px;text-align:center;top:290px;font:italic 500 146px/1.14 "Playfair Display",serif;}}
    .w,.l{{display:inline-block;will-change:transform;}} .l{{padding:0 .14em;margin:0 -.14em;}}
    .p{{display:inline-block;transform-origin:50% 60%;}} .num{{font-variant-numeric:tabular-nums;}}
    .gl{{background:linear-gradient(100deg,#D9AC4C 0%,{GOLD} 34%,#FFF7DE 50%,{GOLD} 66%,#D9AC4C 100%);background-size:320% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;}}
    .ln{{position:absolute;left:132px;height:80px;white-space:nowrap;font:600 54px/80px "Inter",sans-serif;letter-spacing:-.005em;transform-origin:0 50%;}}
    .ln .in1{{display:block;padding:0 28px;}}
    .hot{{position:absolute;inset:0;border-radius:40px;padding:0 28px;overflow:hidden;}}
    .bl{{position:absolute;left:-62px;top:18px;width:44px;height:44px;}}'''

LIB = f'''const BE={BAR / 4:.5f};
    const WORDS=(sel,t,st=BE/4,y=40)=>tl.fromTo(sel,{{opacity:0,y,scale:.8,rotation:-4}},{{opacity:1,y:0,scale:1,rotation:0,duration:.5,stagger:st,ease:"back.out(1.9)"}},t);
    const LETTERS=(sel,t)=>tl.fromTo(sel,{{opacity:0,y:86,rotation:14,scale:.7}},{{opacity:1,y:0,rotation:0,scale:1,duration:.62,stagger:BE/9,ease:"back.out(2)"}},t);
    const WAVE=(sel,t,h=-16)=>{{tl.to(sel,{{y:h,duration:.16,stagger:.045,ease:"sine.out"}},t);tl.to(sel,{{y:0,duration:.34,stagger:.045,ease:"back.out(2.4)"}},t+.16);}};
    const LIGHT=(sel,t)=>tl.fromTo(sel,{{backgroundPosition:"100% 0"}},{{backgroundPosition:"0% 0",duration:1.1,stagger:.05,ease:"sine.inOut",immediateRender:false}},t);
    const PULSE=(sel,a,z,step,k)=>{{for(let t=a;t<z-.05;t+=step){{tl.to(sel,{{scale:k,duration:.08,ease:"power2.out"}},Math.max(0,t-.03));tl.to(sel,{{scale:1,duration:.36,ease:"power2.out"}},t+.05);}}}};
    const LEAVE=(sel,t,d=.28)=>tl.to(sel,{{opacity:0,y:-34,duration:d,stagger:.03,ease:"power2.in"}},t);'''

def words(s, cls='w'):
    return ' '.join(f'<span class="{cls}">{x}</span>' for x in s.split(' '))
def letters(s, gold=False):
    k = KERN[s]; o = []
    for ch, e in zip(s, k):
        if ch == ' ': o.append('<span style="display:inline-block;width:.24em"></span>'); continue
        o.append(f'<span class="l{" gl" if gold else ""}"{" data-layout-allow-occlusion" if gold else ""} style="margin-right:{-.14 + e:.4f}em">{ch}</span>')
    return ''.join(o)
SCN = []
def seg(name, a, z, html, js, css=''):
    html = html.replace('§', name + '-'); js = js.replace('§', name + '-')
    scene(name, CSS + css, html, f'const root=document.querySelector(\'[data-composition-id="{name}"]\');\n    const A=(t)=>+(t-{a:.4f}).toFixed(4);\n    {LIB}\n    ' + js, fade=False)
    SCN.append((name, round(a, 4), round(z, 4)))
def A(n, d=0.0): return f'A({b(n) + d:.4f})'

# ---- garde: readable from frame 0, breathing with the song until the drop falls
seg('garde', 0, b(3) - .3, f'''<div id="§k" class="t in cream caps c" style="top:962px;font-size:37px;line-height:1;font-weight:600;letter-spacing:.15em;padding-left:.15em">Les bienfaits de l’huile d’argan</div>
      <div id="§h1" class="t pf cream c" style="top:1030px;font-size:136px;line-height:1.16;font-weight:500">{words("Une goutte,", "w g1")}</div>
      <div id="§h2" class="t pf c" style="top:1180px;font-size:150px;line-height:1.2;font-style:italic;font-weight:500"><span class="w g2 gl" style="padding:0 .1em;margin:0 -.1em">trois</span> <span class="w g2 gl" style="padding:0 .1em;margin:0 -.1em">bienfaits.</span></div>
      <div id="§logo" class="t" style="left:400px;top:1452px;width:280px;height:72px">{wordmark('position:absolute;left:0;top:0;width:280px;height:72px')}</div>''',
    f'''LIGHT(".g2",A(.35)); LIGHT(".g2",{A(1)});
    WAVE(".g1",{A(.5)},-20); WAVE(".g2",{A(1)},-22); WAVE(".g1",{A(1.5)},-20); WAVE(".g2",{A(2)},-22);
    PULSE("#§logo",{b(1):.4f},{b(2.3):.4f},{BAR:.4f},1.06);
    LEAVE(["#§logo",".g2",".g1","#§k"],{A(2.45)},.3);''')

# ---- nature
s0 = b(3) + .3
seg('nature', s0, b(8) + .1, f'''<div id="§k" class="t navy caps k">{words("Huile d’argan")}</div>
      <div id="§h" class="t navy h" style="font-size:112px;top:300px"><span class="p">{words("Naturellement riche")}</span></div>
      <div id="§n" class="t pf navy c num" style="top:640px;font-size:160px;line-height:1;font-weight:600;font-variant-numeric:lining-nums"><span class="p"><span id="§v">80</span>&#8239;%</span></div>
      <div id="§l" class="t in navy c" style="top:816px;font-size:38px;line-height:1.18;font-weight:700">{words("d’acides gras")}<br>{words("insaturés")}</div>
      <div id="§o9" class="t in" style="left:86px;top:1090px;height:66px;line-height:66px;padding:0 30px;border-radius:33px;background:{INK};color:#FFF6DD;font-size:44px;font-weight:700"><span class="p">46&#8239;% oméga-9</span></div>
      <div id="§o6" class="t in" style="right:86px;top:1090px;height:66px;line-height:66px;padding:0 30px;border-radius:33px;background:#8A3F0B;color:#FFF6DD;font-size:44px;font-weight:700"><span class="p">34&#8239;% oméga-6</span></div>
      <div id="§e" class="t pf navy c" style="top:1360px;font-size:100px;line-height:1.1;font-style:italic;font-weight:500"><span class="p">{words("et en vitamine E")}</span></div>
      <div id="§note" class="t in navy c" style="top:1514px;font-size:34px;line-height:1.2;font-weight:600">Composition moyenne de l’huile d’argan</div>''',
    f'''WORDS("#§k .w",{A(3.2)}); WORDS("#§h .w",{A(3.25)},BE); 
    const v={{n:0}},el=root.querySelector("#§v"); el.textContent="0"; tl.fromTo("#§n",{{opacity:0,scale:.6}},{{opacity:1,scale:1,duration:.5,ease:"back.out(2)"}},{A(3.5)});
    tl.to(v,{{n:46,duration:{b(.75):.4f},ease:"power2.inOut",onUpdate:()=>{{el.textContent=Math.round(v.n);}}}},{A(3.75)}); tl.to(v,{{n:80,duration:{b(.5):.4f},ease:"power2.inOut",onUpdate:()=>{{el.textContent=Math.round(v.n);}}}},{A(4.5)});
    WORDS("#§l .w",{A(4)},BE/2,24);
    tl.fromTo("#§o9",{{opacity:0,x:-120,scale:.8}},{{opacity:1,x:0,scale:1,duration:.55,ease:"back.out(1.8)"}},{A(4.5)}); tl.fromTo("#§o6",{{opacity:0,x:120,scale:.8}},{{opacity:1,x:0,scale:1,duration:.55,ease:"back.out(1.8)"}},{A(5)});
    PULSE("#§n .p",{A(5)},{A(5.2)},9,1.16); PULSE("#§n .p",{A(6)},{A(7.6)},{BAR:.4f},1.06);
    WORDS("#§e .w",{A(5.5)},BE/2); PULSE("#§e .p",{A(6.5)},{A(7.6)},{BAR:.4f},1.05);
    tl.fromTo("#§note",{{opacity:0,y:20}},{{opacity:1,y:0,duration:.5,ease:"power3.out"}},{A(5)});
    LEAVE(["#§n","#§l","#§o9","#§o6","#§e","#§note","#§h","#§k"],{A(7.5)},.24);''')

# ---- three benefits: one grid, one line per bar, the active line lit like a karaoke bar
CH = [('cheveux', 8, 14, 'Premier bienfait', 'Cheveux', ['Gaine la fibre', 'Discipline les longueurs', 'Ravive la brillance'], 'cream', GOLD, INK, GOLD, True, [9.5, 10.5, 11.5]),
      ('visage', 14, 20, 'Deuxième bienfait', 'Visage', ['Aide à retenir l’hydratation', 'Assouplit la peau', 'Illumine le teint'], 'navy', INK, '#FFE9B4', '#B97A1C', False, [15.5, 16.5, 17.5]),
      ('peau', 20, 26, 'Troisième bienfait', 'Peau', ['Nourrit les zones sèches', 'Adoucit coudes, mains, talons', 'Laisse un fini satiné'], 'navy', INK, '#FFE9B4', INK, False, [21.75, 22.75, 23.75])]
for n, b0, b1, k, h, ls, col, hot, hotc, bc, gold, ts in CH:
    a = b(b0) + .3; ys = [1328, 1418, 1508]; end = b1 - (.46 if n == 'visage' else .4)
    ln = ''.join(f'''
      <div id="§l{i}" class="ln {col}" style="top:{ys[i]}px"><svg class="bl" viewBox="0 0 100 100" fill="{bc}" aria-hidden="true"><path d="{KH}"/></svg><span class="in1">{l}</span><div class="hot" aria-hidden="true" style="background:{hot};color:{hotc}">{words(l)}</div></div>''' for i, l in enumerate(ls))
    js = f'''WORDS("#§k .w",{A(b0 + (.5 if n == 'peau' else .25))}); LETTERS("#§h .l",{A(b0 + (.625 if n == 'peau' else .5))});''' + (f' LIGHT("#§h .l",{A(b0 + 1)}); LIGHT("#§h .l",{A(b0 + 3)}); LIGHT("#§h .l",{A(b0 + 5)});' if gold else '')
    for q in range(b0 + 1, b1): js += f' WAVE("#§h .l",{A(q)},-14);'
    for i, t in enumerate(ts):
        nx = ts[i + 1] if i < 2 else t + 1
        js += f'''
    tl.fromTo("#§l{i} .bl",{{opacity:0,scale:0,rotation:-180}},{{opacity:1,scale:1,rotation:0,duration:.6,ease:"back.out(2)"}},{A(t, -.08)});
    tl.fromTo("#§l{i} .hot",{{clipPath:"inset(0px 100% 0px 0px round 40px)"}},{{clipPath:"inset(0px 0% 0px 0px round 40px)",duration:.42,ease:"power3.out"}},{A(t, -.06)});
    WORDS("#§l{i} .w",{A(t, .04)},BE/4,30); 
    PULSE("#§l{i}",{A(t + .25)},{A(nx)},BE,1.022); PULSE("#§l{i} .bl",{A(t + .25)},{A(nx)},BE,1.22);
    tl.to("#§l{i} .hot",{{clipPath:"inset(0px 0% 0px 100% round 40px)",duration:.36,ease:"power2.inOut"}},{A(nx, -.05)});
    tl.fromTo("#§l{i} .in1",{{clipPath:"inset(0px 100% 0px 0px)"}},{{clipPath:"inset(0px 0% 0px 0px)",duration:.36,ease:"power2.inOut"}},{A(nx, -.05)});'''
    last = ts[2] + 1.25
    for j in range(8):
        q = last + j * .25
        if q < end - .15: js += f'\n    PULSE("#§l{j % 3}",{A(q)},{A(q)}+.1,9,1.035); PULSE("#§l{j % 3} .bl",{A(q)},{A(q)}+.1,9,1.3);'
    js += f'\n    LEAVE(["#§l2","#§l1","#§l0","#§h","#§k"],{A(end)},.26);'
    seg(n, a, b(b1) + .1, f'''<div id="§k" class="t {col} caps k">{words(k)}</div>
      <div id="§h" class="t {col} h">{letters(h, gold)}</div>{ln}''', js)

# ---- commande: bottle in the breath of the song, the number spoken beat by beat
s0 = b(26) + .7
sep = f'<svg class="sep" viewBox="0 0 100 100" width="26" height="26" style="margin:0 26px;vertical-align:8px" fill="{GOLD}" aria-hidden="true"><path d="{KH}"/></svg>'
seg('commande', s0, b(33) + .85, f'''<div id="§title" class="t pf c" style="top:212px;font-size:124px;line-height:1.15;font-style:italic;font-weight:500">{letters("L’or liquide", True)}</div>
      <div id="§sub" class="t in cream caps c" style="top:361px;font-size:35px;line-height:1;font-weight:600;letter-spacing:.17em;word-spacing:.22em;padding-left:.17em">{words("Huile d’argan · 100&#8239;% pure")}</div>
      <div id="§row" class="t pf cream c" style="top:1172px;font-size:62px;line-height:1.15;font-style:italic;font-weight:500">{sep.join(f'<span id="§b{i}" class="p">{w}</span>' for i, w in enumerate(["Cheveux", "Visage", "Peau"]))}</div>
      <div id="§cta" class="t c" style="top:1278px"><span id="§pill" class="p">Commandez dès maintenant</span></div>
      <div id="§tel" class="t in cream c num" style="top:1424px;font-size:90px;line-height:1.1;font-weight:700;letter-spacing:.01em"><svg id="§wa" viewBox="0 0 256 258" width="100" height="101" role="img" aria-label="WhatsApp Business" style="vertical-align:-19px;margin-right:24px">{WAB}</svg>{'&nbsp;'.join(f'<span class="w">{d}</span>' for d in ["+253", "77", "04", "39", "39"])}</div>''',
    f'''LETTERS("#§title .l",{A(26.5)}); LIGHT("#§title .l",{A(27.25)}); LIGHT("#§title .l",{A(29.5)}); LIGHT("#§title .l",{A(31.5)}); WORDS("#§sub .w",{A(27)},BE/4,24);
    {''.join(f'tl.fromTo("#§b{i}",{{opacity:0,y:40,scale:.7}},{{opacity:1,y:0,scale:1,duration:.5,ease:"back.out(2)"}},{A(27.5 + i * .25)});' for i in range(3))}
    tl.fromTo("#§row .sep",{{opacity:0,scale:0,rotation:-180}},{{opacity:1,scale:1,rotation:0,duration:.5,stagger:BE,ease:"back.out(2)"}},{A(27.625)});
    tl.fromTo("#§cta",{{opacity:0,scale:.6}},{{opacity:1,scale:1,duration:.55,ease:"back.out(2)"}},{A(28.5)});
    tl.fromTo("#§wa",{{opacity:0,scale:0,rotation:-40}},{{opacity:1,scale:1,rotation:0,duration:.55,ease:"back.out(2.2)"}},{A(28.75)}); WORDS("#§tel .w",{A(29)},BE,44);
    PULSE("#§pill",{A(30)},{A(32.9)},{BAR / 2:.4f},1.06); WAVE("#§tel .w",{A(31)},-14); WAVE("#§tel .w",{A(32)},-14); PULSE("#§wa",{A(30.25)},{A(32.9)},BE,1.1);
    {''.join(f'PULSE("#§b{i}",{A(30.5 + i * .25)},{A(32.9)},{BAR:.4f},1.1);' for i in range(3))}''',
    f'''\n    #§pill{{padding:28px 58px;border-radius:999px;color:{NAVY};background:linear-gradient(180deg,#F8DD9C,{GOLD} 55%,#D3A244);box-shadow:0 10px 40px rgba(238,195,99,.26);font-family:"Inter",sans-serif;font-weight:700;font-size:42px;line-height:1;}}'''.replace('§', 'commande-'))

# ---- signature on the last drop
G = b(33)
MAP = {42.55: .12, 42.85: .32, 42.9: .1, 43.7: .75, 45.0: 1.75, 45.5: BAR, 45.68: BAR + .16, 45.2: 1.9, 45.75: b(1.25), 46.75: b(1.75), 46.9: b(1.8), 47.0: b(1.9), 47.75: b(2.5)}
for o, nw in MAP.items():
    assert f'A({o})' in sig, o; sig = sig.replace(f'A({o})', f'A(#{G + nw:.4f})')
sig = sig.replace('A(#', 'A(').replace("s = CUT['signature'] - XF / 2", f"s = {G - .32:.4f}")
sig = sig.replace('strokeDashoffset:0,duration:2.3', 'strokeDashoffset:0,duration:1.75').replace('stagger:0.11,ease:"power3.out"', f'stagger:{BAR / 16:.4f},ease:"back.out(1.8)"').replace('{{opacity:0,y:18}},{{opacity:1,y:0,duration:0.9', '{{opacity:0,y:70}},{{opacity:1,y:0,duration:0.6')
sig = sig.replace("1420, 1500, 1580, 1660, 1740, 1820", "1660, 1740, 1820")
tel = '&nbsp;'.join(f'<span class="w" style="display:inline-block">{d}</span>' for d in ["+253", "77", "04", "39", "39"])
sig = sig.replace("""        </g>
      </svg>''',""", """        </g>
      </svg>
      <div id="signature-tel" class="t in cream" style="left:0;width:1080px;text-align:center;top:1506px;font-size:66px;line-height:1.1;font-weight:700;font-variant-numeric:tabular-nums"><svg id="signature-wa" viewBox="0 0 256 258" width="72" height="73" role="img" aria-label="WhatsApp Business" style="vertical-align:-13px;margin-right:20px">{WAB}</svg>{tel}</div>''',""")
sig = sig.replace("""    {twinkle('signature'""", f"""    {LIB.replace('{','{{').replace('}','}}')}
    tl.fromTo("#signature-wa",{{{{opacity:0,scale:0}}}},{{{{opacity:1,scale:1,duration:.5,ease:"back.out(2.2)"}}}},A({G + b(2):.4f})); WORDS("#signature-tel .w",A({G + b(2.0625):.4f}),BE/2,40);
    PULSE("#signature-tel",A({G + b(3):.4f}),A({G + b(4.3):.4f}),{BAR / 2:.4f},1.05); PULSE("#signature-em",A({G + b(2):.4f}),A({G + b(4.3):.4f}),{BAR / 2:.4f},1.018);
    tl.fromTo("#signature-wrap",{{{{clipPath:"circle(0px at 540px 742px)"}}}},{{{{clipPath:"circle(1400px at 540px 742px)",duration:.72,ease:"power2.inOut"}}}},0);
    tl.fromTo("#signature-ring",{{{{attr:{{{{r:0}}}}}}}},{{{{attr:{{{{r:1400}}}},duration:.72,ease:"power2.inOut"}}}},0); tl.set("#signature-ring",{{{{opacity:0}}}},.8);
    {{twinkle('signature'""")
sig = sig.replace("sp, .5, 9.8, 21", "sp, .8, 8.4, 21").replace("{twinkle('signature', sp, .8, 8.4, 21)}''')", "{twinkle('signature', sp, .8, 8.4, 21)}''', fade=False)")
sig = sig.replace('<g transform="translate(540 742) scale(1.42) translate(-627 -458)">', '<g id="signature-em" style="transform-box:view-box;transform-origin:540px 742px"><g transform="translate(540 742) scale(1.42) translate(-627 -458)">').replace("""        </g>
      </svg>
      <div id="signature-tel\"""", """        </g></g>
      </svg>
      <div id="signature-tel\"""")
assert 'signature-tel' in sig and 'fade=False' in sig and '</g></g>' in sig
exec(sig)
p = 'une-goutte/compositions/signature.html'; q = open(p).read()   # the gold ring sits outside the clipped wrapper
q = q.replace('<div id="signature-wrap"', '<svg viewBox="0 0 1080 1920" width="1080" height="1920" style="position:absolute;left:0;top:0" aria-hidden="true"><circle id="signature-ring" cx="540" cy="742" r="0" fill="none" stroke="#FFE9B4" stroke-width="34"/></svg>\n    <div id="signature-wrap"', 1); open(p, 'w').write(q)
SCN.append(('signature', round(G - .32, 4), DUR))

for f in os.listdir('une-goutte/compositions'):
    if f[:-5] not in [s[0] for s in SCN]: os.remove('une-goutte/compositions/' + f)
hosts = [f'<canvas id="scene" class="clip" width="1080" height="1920" data-start="0" data-duration="{G + .9:.3f}" data-track-index="0" data-track-kind="graphics" style="position:absolute;inset:0;width:1080px;height:1920px;z-index:0"></canvas>']
for i, (n, a, z) in enumerate(SCN):
    hosts.append(f'<div id="{n}" data-composition-id="{n}" data-composition-src="compositions/{n}.html" data-start="{a:.3f}" data-duration="{z - a:.3f}" data-track-index="{1 + i % 2}" data-track-kind="graphics" data-width="{W}" data-height="{H}" style="z-index:{i + 1}"></div>')
t = open('ref/index_v1.html').read(); i = t.index('<canvas'); j = t.index('</audio>') + 8
t = t[:i] + '\n      '.join(hosts) + f'\n      <audio id="musique" class="clip" src="assets/musique.m4a" data-start="0" data-duration="{DUR}" data-track-index="10" data-volume="1"></audio>' + t[j:]
t = t.replace('data-duration="50.4" data-width', f'data-duration="{DUR}" data-width').replace('<script src="assets/motion.js">', '<script src="assets/beat.js"></script>\n    <script src="assets/motion.js">')
open('une-goutte/index.html', 'w').write(t)
print(SCN)
