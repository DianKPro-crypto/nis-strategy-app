"""« Moitié moins » — bande-son originale, 100 % synthèse numpy (aucun échantillon).
Sonification (hauteur = valeur) + nappe + bruitages graphite/papier, lus depuis events.json.
Musique provisoire : à remplacer par le morceau Suno de Dr Sidibé.
Usage : LIB=<bibliothèque> $LIB/.venv/bin/python mix.py  → out/mix.wav
"""
import os, sys, json, numpy as np, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.environ['LIB'])
from core.audio.sfx import SR, bp, lp, hp, noise, env_exp, t_, click, whoosh, compress, limit, add

J = json.load(open(os.path.join(HERE, 'events.json'))); EV, DUR = J['ev'], J['dur']
N = int(round(DUR * SR)); rng = np.random.default_rng(2030)
B = 60 / 96
SIL0, SIL1, END = 17.9, 20.9, 57.5
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
buf = lambda: np.zeros((N, 2))
music, foley = buf(), buf()

def plonk(f, tau, vel=1.0, index=.3, shadow=0.0):
    d = min(4.0, tau * 7 + .05); t = t_(d); env = np.exp(-t / tau); a = int(.003 * SR); env[:a] *= np.linspace(0, 1, a)
    benv = np.exp(-t / (tau * .55))
    osc = lambda ff: np.sin(2 * np.pi * ff * t + np.sin(2 * np.pi * ff * 2 * t) * index * benv) + .22 * np.sin(4 * np.pi * ff * t) * benv
    x = osc(f) + (shadow * osc(f * 2 ** (1 / 12)) if shadow else 0)
    return (x * env + np.sin(2 * np.pi * 110 * t) * np.exp(-t / .012) * .15) * vel

def pad(notes, t0, t1, gain=.12, cutoff=1400, att=1.2, rel=1.5):
    d = t1 - t0; t = t_(d); x = np.zeros_like(t)
    for m in notes:
        for dt in (-7, 0, 6):                                     # scies désaccordées
            f = hz(m) * 2 ** (dt / 1200); ph = (t * f) % 1; x += (2 * ph - 1) / 3
    x = lp(x, cutoff, 2) / len(notes)
    env = np.minimum(1, np.minimum(t / att, (d - t) / rel).clip(0)); return x * env * gain

def scratch(d, v=1.0, lo=1800, hi=6500):
    n = noise(d); g = (rng.random(len(n)) < .25) * 1.0; g = lp(g, 40)        # grain du graphite, irrégulier
    e = np.minimum(1, np.minimum(t_(d) / .03, (d - t_(d)) / .05).clip(0))
    return bp(n, lo, hi) * (.4 + g) * e * v

def ruler(d, v=1.0):
    t = t_(d); n = noise(d); f = 900 + 2200 * t / d
    x = bp(n, 700, 4000) * (.6 + .4 * np.sin(2 * np.pi * 9 * t)); e = np.minimum(1, np.minimum(t / .05, (d - t) / .2).clip(0))
    return x * e * v

def kick(v=1.0):
    d = .35; t = t_(d); f = 48 + 90 * np.exp(-t / .03); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / .12) * v

def shaker(v=1.0):
    d = .09; return hp(noise(d), 6000) * env_exp(d, .025) * v

def wood(v=1.0):
    d = .12; t = t_(d)
    return (np.sin(2 * np.pi * 820 * t) * np.exp(-t / .02) + .6 * np.sin(2 * np.pi * 1340 * t) * np.exp(-t / .012) + hp(noise(d), 3000) * np.exp(-t / .003)) * v

# ---- hauteurs : valeur → note ----
def pitch(e):
    v, i = e['v'], e['id']
    if i in ('dotA', 'dotB'):  return 62 + (v - 2074) / (3325 - 2074) * 7      # D4 → A4, monte avec le nombre d'enfants
    if i in ('cellC', 'cellD', 'dotE', 'dotF'): return {2660: 71, 2328: 69, 1995: 67, 1663: 66}[v]   # descente en majeur
    if i in ('dotM1', 'dotM2'): return {48: 72, 69: 76}[v]
    if i == 'dotS1': return 69                                                  # 39 %
    if i == 'dotS2': return 81                                                  # 93 % : une octave plus haut
    if i == 'dotV':  return 74
    return 69

# ---- musique ----
add(music, pad([38, 45, 50], 0.0, SIL0, gain=.10, cutoff=700, att=2.5, rel=.25), 0.0, 1.0)                  # bourdon ré mineur
add(music, pad([41, 50, 53], 7.0, SIL0, gain=.06, cutoff=1100, att=3, rel=.25), 7.0, 1.0)                     # tierce mineure qui s'assombrit
add(music, pad([38, 50, 54, 57], SIL1 + .1, 44.4, gain=.11, cutoff=1500, att=1.6, rel=1.2), SIL1 + .1, 1.0)   # ré majeur : le cap
add(music, pad([43, 50, 55, 59], 44.2, 49.0, gain=.09, cutoff=1200, att=.8, rel=.6), 44.2, 1.0)              # sol : suspension (recul)
add(music, pad([38, 45, 50, 54, 57], 49.0, END + .05, gain=.12, cutoff=1800, att=.3, rel=.25), 49.0, 1.0)     # résolution
add(music, pad([50, 57, 62, 66], END, DUR, gain=.10, cutoff=2400, att=.4, rel=2.5), END, 1.0)                 # carte finale
# pulsation douce sur le financement (33–44.2) : grosse caisse aux noires, shaker aux croches
k = 0
while 33.0 + k * B / 2 < 44.2:
    tb = 33.0 + k * B / 2
    if k % 2 == 0: add(music, kick(.32), tb, 1.0)
    add(music, shaker(.05 if k % 2 else .03), tb, 1.0, pan=.3 if k % 2 else -.3); k += 1
# sonification
for e in EV:
    if e['type'] in ('dot', 'cell'):
        tt = e['t'] + (e.get('dur', 0) if e['type'] == 'cell' else 0)
        sh = .35 if e['id'] == 'dotB' else 0.0
        vel = 1.0 if e['id'] in ('dotB', 'dotS2', 'dotV') else .7
        add(music, plonk(hz(pitch(e)), 1.4 if e['id'] in ('dotB', 'dotV', 'dotS2') else .7, vel, index=.25 + .6 * (e['id'] in ('dotB',)), shadow=sh), tt, .5)
# verdict : basse tenue + cloche douce
add(music, plonk(hz(38), 2.2, .9, index=.1), 49.0, .45); add(music, plonk(hz(86), 1.8, .35, index=.05), 49.05, .25)
# reflet du logo : scintillement
for i, m in enumerate([74, 78, 81, 86]): add(music, plonk(hz(m), .9, .3, index=.05), END + 1.3 + i * .18, .22, pan=-.4 + i * .27)

# ---- bruitages ----
for e in EV:
    ty, t0 = e['type'], e['t']
    if ty == 'axis': add(foley, ruler(e['dur'], .14), t0, 1.0)
    elif ty in ('line', 'dash'): add(foley, scratch(e['dur'], .08), t0, 1.0, pan=.2)
    elif ty == 'write': add(foley, scratch(e['dur'], .11, 2200, 7500), t0, 1.0, pan=.15)
    elif ty == 'cell': add(foley, scratch(e['dur'], .07), t0, 1.0)
    elif ty == 'dot': add(foley, click(.8, .35), t0, 1.0)
    elif ty == 'erase': add(foley, lp(scratch(e['dur'], .08, 300, 2500), 2500), t0, 1.0)
    elif ty == 'flip': add(foley, wood(.5), t0, 1.0)
    elif ty == 'pan': add(foley, lp(whoosh(e['dur'], .25), 3000), t0, 1.0)
    elif ty == 'pull': add(foley, lp(whoosh(e['dur'], .18), 2500), t0, 1.0)
    elif ty == 'dive': add(foley, lp(whoosh(e['dur'], .15), 3500), t0, 1.0)
# souffle papier très léger (sauf silence et carte finale)
amb = lp(noise(DUR), 1200) * .006
foley[:, 0] += amb; foley[:, 1] += amb

mix = np.stack([compress(music[:, i], thr=.3, ratio=2.5) for i in range(2)], 1) + foley
# silence numérique avant le retournement (aucune traîne ne le traverse)
a, b = int(SIL0 * SR), int(SIL1 * SR); f = int(.05 * SR)
mix[a - f:a] *= np.linspace(1, 0, f)[:, None]; mix[a:b] = 0
# ce qui précède la carte finale se coupe net sur la coupe
c = int(END * SR); mix[c - int(.02 * SR):c] *= np.linspace(1, 0, int(.02 * SR))[:, None]
tail = int(2.0 * SR); mix[-tail:] *= np.linspace(1, 0, tail)[:, None] ** 1.5
mix = mix / max(1e-9, np.abs(mix).max()) * .8
mix = np.stack([limit(mix[:, i]) for i in range(2)], 1)
os.makedirs(os.path.join(HERE, 'out'), exist_ok=True)
sf.write(os.path.join(HERE, 'out', 'mix.wav'), mix.astype(np.float32), SR, subtype='PCM_24')
print('mix.wav', round(DUR, 2), 's')
