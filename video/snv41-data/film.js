// « Moitié moins » — SNV Djibouti 2027-2030 v4.1, style Data Storytelling.
// Toutes les valeurs viennent de FACTS.md (SNV version finale 4.1). Aucun chiffre interpolé n'est tracé.
import * as E from './engine.js';
import { clamp, lerp, seg, ss, eio, eo } from '/core/lib.js';
const { P, W, H } = E;

export const DUR = 65.0;
const END = 57.5;                       // carte finale Dian K Pro
const GOLD = '#E3B34C', BLACK = '#000000';
let LOGO = null; export const setLogo = im => { LOGO = im; };

// ---------- données (FACTS.md) ----------
const ZD = { y2019: 2074, y2025: 3325, y2027: 2660, y2028: 2328, y2029: 1995, y2030: 1663 };   // SNV p. 45 (cibles), p. 46 (base)
const SHARE = { y2027: 39, y2028: 48, y2029: 69, y2030: 93 };                                  // SNV p. 67-68, tableau 14

// ---------- graphique A : enfants zéro dose ----------
const AX0 = -720, AX1 = 640, AY0 = 260, AY1 = -260;          // boîte (y vers le bas)
const XA = yr => AX0 + (yr - 2019) / 11 * (AX1 - AX0);
const YA = v => AY0 - v / 4000 * (AY0 - AY1);
const pA = { a: [XA(2019), YA(ZD.y2019)], b: [XA(2025), YA(ZD.y2025)], c: [XA(2028), YA(ZD.y2028)], d: [XA(2030), YA(ZD.y2030)],
  e: [XA(2027), YA(ZD.y2027)], f: [XA(2029), YA(ZD.y2029)] };
const zdCol = v => E.rgb(E.rampRGB(v / ZD.y2025));               // rampe séquentielle (rouges) : couleur = valeur

// ---------- graphique B : part de l'État dans les vaccins ----------
const BX0 = 1640, BX1 = 2780, XB = yr => 1860 + (yr - 2027) * 230, BCa = XB(2027), BCb = XB(2030);
const YB = p => AY0 - p / 100 * (AY0 - AY1);
const pB = { a: [BCa, YB(SHARE.y2027)], m1: [XB(2028), YB(SHARE.y2028)], m2: [XB(2029), YB(SHARE.y2029)], b: [BCb, YB(SHARE.y2030)] };
// instant où le trait pointillé passe sur chaque point intermédiaire (même vitesse le long du trait)
const _segT = (pts, t0, t1) => { const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return L.map(l => t0 + (t1 - t0) * l / L[L.length - 1]); };
const shCol = p => E.rgb(E.rampRGB(-p / 100));                   // rampe séquentielle (bleus)

// ---------- verdict ----------
const V = { x: 900, y: 820 };
const vDot = [V.x - 330, V.y - 40];

// ---------- caméra ----------
const CAM = [
  [0, -40, -20, 1], [5.6, -40, -20, 1], [6.8, -560, -30, 1.7], [9.9, -540, -30, 1.7], [12.4, -40, -20, 1],
  [17.9, -40, -20, 1], [20.8, 10, -70, 1.12], [21.8, -40, -20, 1], [26.5, 60, -20, 1.05], [29.6, 60, -20, 1.05],
  [32.8, 2200, -20, 1], [44.2, 2200, -20, 1], [46.4, 900, 60, .48], [47.8, 900, 60, .48], [49.2, V.x + 95, V.y + 20, 1.15],
  [END, V.x + 110, V.y + 30, 1.2],
];
function camAt(t) {
  let i = 0; while (i < CAM.length - 2 && t > CAM[i + 1][0]) i++;
  const [ta, xa, ya, za] = CAM[i], [tb, xb, yb, zb] = CAM[i + 1], k = eio(clamp((t - ta) / (tb - ta)));
  const zoom = Math.exp(lerp(Math.log(za), Math.log(zb), k));
  const c = { x: lerp(xa, xb, k), y: lerp(ya, yb, k), zoom, roll: 0, sx: 0, sy: 0 };
  // secousse : arrivée de 3 325 (alerte) et de 93 %
  for (const [tj, a] of [[12.55, 9], [38.6, 5]]) {
    const d = t - tj; if (d > 0 && d < .5) { const e = Math.exp(-d * 9) * a; c.sx += Math.sin(d * 70) * e; c.sy += Math.cos(d * 53) * e; }
  }
  return c;
}

// ---------- séquence : chaque geste du crayon (sert au dessin, au crayon et au son) ----------
// type: line | text | tap | cell | ring | hover
const S = {};
const add = (id, o) => { S[id] = { id, ...o }; };
add('xaxis', { type: 'line', t0: 6.0, t1: 7.1, pts: [[AX0 - 30, AY0], [AX1 + 60, AY0]] });
add('yaxis', { type: 'line', t0: 6.4, t1: 7.4, pts: [[AX0 - 30, AY0], [AX0 - 30, AY1 - 20]] });
add('dotA', { type: 'tap', t0: 7.6, at: pA.a, v: ZD.y2019 });
add('noteA', { type: 'text', t0: 8.1, t1: 9.5, x: pA.a[0] + 30, y: pA.a[1] + 78, text: '2 074 enfants', size: 54, color: P.blue });
add('conn', { type: 'line', t0: 10.0, t1: 12.4, pts: [pA.a, pA.b], dotted: true });
add('dotB', { type: 'tap', t0: 12.5, at: pA.b, v: ZD.y2025 });
add('noteB', { type: 'text', t0: 13.4, t1: 15.0, x: pA.b[0] + 50, y: pA.b[1] - 60, text: '+60 % en six ans', size: 58, color: P.red });
add('noteC', { type: 'text', t0: 15.4, t1: 17.4, x: AX0 + 20, y: AY1 + 40, text: '8 sur 10 vivent à Djibouti-ville', size: 50, color: P.blue });
add('hover1', { type: 'hover', t0: 17.9, t1: 20.6, at: [pA.b[0] + 30, pA.b[1] - 30], lift: .7 });
add('cellC', { type: 'cell', t0: 21.7, t1: 22.9, at: pA.c, v: ZD.y2028, lab: [-52, 82, 'right'] });
add('dashBC', { type: 'line', t0: 23.0, t1: 24.2, pts: [pA.b, pA.e, pA.c], dashed: true });
add('dotE', { type: 'tap', t0: _segT([pA.b, pA.e, pA.c], 23.0, 24.2)[1], at: pA.e, v: ZD.y2027, small: true });
add('cellD', { type: 'cell', t0: 24.4, t1: 25.6, at: pA.d, v: ZD.y2030, lab: [0, 86, 'center'] });
add('dashCD', { type: 'line', t0: 25.7, t1: 26.6, pts: [pA.c, pA.f, pA.d], dashed: true });
add('dotF', { type: 'tap', t0: _segT([pA.c, pA.f, pA.d], 25.7, 26.6)[1], at: pA.f, v: ZD.y2029, small: true });
add('brack', { type: 'line', t0: 27.0, t1: 27.8, pts: [[AX1 + 110, pA.b[1]], [AX1 + 140, pA.b[1]], [AX1 + 140, pA.d[1]], [AX1 + 110, pA.d[1]]] });
add('half', { type: 'text', t0: 27.9, t1: 28.8, x: AX1 + 165, y: (pA.b[1] + pA.d[1]) / 2 + 26, text: '÷ 2', size: 96, color: P.blue });
add('bxaxis', { type: 'line', t0: 33.0, t1: 34.0, pts: [[BX0 - 30, AY0], [BX1, AY0]] });
add('byaxis', { type: 'line', t0: 33.3, t1: 34.3, pts: [[BX0 - 30, AY0], [BX0 - 30, AY1 - 20]] });
add('dotS1', { type: 'tap', t0: 35.2, at: pB.a, v: SHARE.y2027 });
add('slope', { type: 'line', t0: 36.4, t1: 38.4, pts: [pB.a, pB.m1, pB.m2, pB.b], dashed: true });
{ const T = _segT([pB.a, pB.m1, pB.m2, pB.b], 36.4, 38.4);
  add('dotM1', { type: 'tap', t0: T[1], at: pB.m1, v: SHARE.y2028 }); add('dotM2', { type: 'tap', t0: T[2], at: pB.m2, v: SHARE.y2029 }); }
add('dotS2', { type: 'tap', t0: 38.6, at: pB.b, v: SHARE.y2030 });
add('noteS', { type: 'text', t0: 39.8, t1: 41.6, x: pB.b[0] - 40, y: pB.b[1] - 64, text: 'puis 100 % après Gavi', size: 54, color: P.blue, align: 'right' });
add('hover2', { type: 'hover', t0: 46.4, t1: 48.6, at: [vDot[0] + 40, vDot[1] - 40], lift: .9 });
add('dotV', { type: 'tap', t0: 49.0, at: vDot, v: 75 });
add('ringV', { type: 'ring', t0: 49.3, t1: 49.9, at: vDot, r: 52 });
add('noteV', { type: 'text', t0: 50.2, t1: 52.0, x: vDot[0] + 70, y: V.y + 130, text: 'par nourrisson, vaccins compris', size: 64, color: P.blue });

// position du crayon : point réel pendant un geste, interpolation (avec levée) entre les gestes
let _anchors = null;
function anchors(g) {
  if (_anchors) return _anchors;
  const A = [];
  for (const s of Object.values(S)) {
    if (s.type === 'line') { A.push([s.t0, s.pts[0], 0], [s.t1, s.pts[s.pts.length - 1], 0]); }
    else if (s.type === 'tap') { A.push([s.t0 - .12, [s.at[0] + 8, s.at[1] - 8], .35], [s.t0, s.at, 0], [s.t0 + .2, [s.at[0] + 10, s.at[1] - 12], .3]); }
    else if (s.type === 'text') {
      const w = E.measureHand(g, s.text, s.size);
      const x0 = s.align === 'right' ? s.x - w : s.x;
      A.push([s.t0, [x0, s.y - s.size * .3], 0], [s.t1, [x0 + w, s.y - s.size * .3], 0]);
    } else if (s.type === 'cell') { const [x, y] = s.at; A.push([s.t0, [x - 34, y - 34], 0], [s.t1, [x - 34, y - 34], 0]); }
    else if (s.type === 'ring') { A.push([s.t0, [s.at[0] - s.r * .6, s.at[1] - s.r * .8], 0], [s.t1, [s.at[0] - s.r * .5, s.at[1] - s.r * .9], 0]); }
    else if (s.type === 'hover') { A.push([s.t0, s.at, s.lift], [s.t1, [s.at[0] + 6, s.at[1] - 4], s.lift]); }
  }
  A.unshift([0, [-600 + 760, -200], .8]);       // en suspens sur la page de garde
  A.push([31.0, [AX1 + 260, 0], .9], [33.0, [BX0 - 30, AY0], 0], [44.5, [BX1, 120], .9], [53.0, [vDot[0] + 1150, V.y - 260], 1.0], [END, [vDot[0] + 1400, V.y - 400], 1.2]);
  A.sort((a, b) => a[0] - b[0]);
  return (_anchors = A);
}
function idleTip(g, t) {
  const A = anchors(g);
  if (t <= A[0][0]) return { p: A[0][1], lift: A[0][2] };
  for (let i = 0; i < A.length - 1; i++) {
    const [ta, pa, la] = A[i], [tb, pb, lb] = A[i + 1];
    if (t <= tb) {
      const k = tb > ta ? ss(clamp((t - ta) / (tb - ta))) : 1, d = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]);
      const hop = Math.min(.6, d / 900) * Math.sin(Math.PI * k);     // le crayon se lève pour voyager
      const bob = .03 * Math.sin(t * 2.3);                           // respiration de la main
      return { p: [lerp(pa[0], pb[0], k), lerp(pa[1], pb[1], k)], lift: Math.max(0, lerp(la, lb, k) + hop + (la + lb > 0 ? bob : 0)) };
    }
  }
  const l = A[A.length - 1]; return { p: l[1], lift: l[2] };
}

// ---------- dessin des gestes ----------
const prog = (s, t) => clamp((t - s.t0) / (s.t1 - s.t0));
let TIP = null;
function drawLine(g, s, t, o = {}) {
  const k = prog(s, t); if (k <= 0) return;
  if (s.dashed || s.dotted) {
    const R = E.resample(s.pts, 2), end = R.total * k, dash = s.dotted ? 3 : 18, gap = s.dotted ? 12 : 12;
    g.save(); g.strokeStyle = o.color || P.ink; g.lineWidth = o.width || (s.dotted ? 3 : 3.2); g.lineCap = 'round'; g.globalAlpha *= s.dotted ? .55 : .9;
    for (let i = 1; i < R.pts.length; i++) { if (R.len[i] > end) break; if (R.len[i] % (dash + gap) < dash) { g.beginPath(); g.moveTo(...R.pts[i - 1]); g.lineTo(...R.pts[i]); g.stroke(); } }
    g.restore();
    if (k < 1) { let j = 0; while (j < R.len.length - 1 && R.len[j] < end) j++; TIP = R.pts[j]; }
    return;
  }
  const tip = E.pencilStroke(g, s.pts, { width: o.width || 2.6, color: o.color || P.ink, progress: k, seed: s.t0 * 10 });
  if (k < 1) TIP = tip;
}
function drawText(g, s, t, zoom, alpha = 1) {
  const k = prog(s, t); if (k <= 0) return;
  const r = E.handText(g, s.text, s.x, s.y, { size: s.size, color: s.color, progress: k, align: s.align || 'left', zoom, alpha, weight: 600 });
  if (k < 1) TIP = r.tip;
}
function drawTap(g, s, t, r, fill) {
  const f = t - s.t0; if (f < 0) return;
  E.dataDot(g, s.at[0], s.at[1], r, fill, { fresh: f, ringW: 2.2 });
}
function drawCell(g, s, t, label, sub) {
  const k = prog(s, t); if (k <= 0) return;
  const [x, y] = s.at, h = 34;
  E.dashedCell(g, x - h, y - h, x + h, y + h, { progress: k, color: P.blue, width: 2.4, dash: 10, gap: 7 });
  if (k < 1) { const per = 8 * h, d = per * k; const sides = [[x - h, y - h, 1, 0], [x + h, y - h, 0, 1], [x + h, y + h, -1, 0], [x - h, y + h, 0, -1]]; const si = Math.min(3, Math.floor(d / (2 * h))), [sx, sy, dx, dy] = sides[si], r0 = d - si * 2 * h; TIP = [sx + dx * r0, sy + dy * r0]; }
  const f = t - s.t1; if (f >= 0) {
    E.dataDot(g, x, y, 11, zdCol(s.v), { fresh: f, ringW: 2 });
    const [lx, ly, al] = s.lab;
    E.setType(g, label, x + lx, y + ly, { size: 38, color: P.ink, weight: 500, align: al, progress: clamp(f / .5) });
    E.setType(g, sub, x + lx, y + ly + 36, { size: 28, color: P.inkSoft, align: al, progress: clamp((f - .2) / .5) });
  }
}

// ---------- texte imprimé et légendes ----------
const fmt = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const CAPS = [
  { t0: 7.0, t1: 12.3, kicker: 'ENFANTS ZÉRO DOSE · DJIBOUTI', text: '2019 : 2 074 enfants sans aucune dose de vaccin.' },
  { t0: 12.5, t1: 17.8, kicker: 'ENFANTS ZÉRO DOSE · 2019 → 2025', text: '2025 : 3 325, dont huit sur dix à Djibouti-ville.' },
  { t0: 21.6, t1: 29.4, kicker: 'CAP DE LA SNV 2027-2030', text: 'La SNV fixe le cap : moitié moins d’enfants zéro dose en 2030.' },
  { t0: 33.4, t1: 44.0, kicker: 'FINANCEMENT DES VACCINS', text: 'L’État prendra en charge 93 % du coût des vaccins en 2030, contre 39 % en 2027.' },
  { t0: 49.3, t1: 57.35, kicker: 'COÛT DE LA STRATÉGIE · 6,77 M$ · 2027-2030', text: 'Pour 75 $ par nourrisson, Djibouti réduit de moitié le nombre d’enfants zéro dose.' },
].map(c => ({ ...c, words: c.text.split(' ').map((w, i) => ({ w, t: c.t0 + .15 + i * .07 })) }));
const CAP_X = 150, CAP_Y = 1000, CAP_SIZE = 46;
function captionBand(g, t) {
  const c = CAPS.find(c => t >= c.t0 && t <= c.t1 + .3); if (!c) return;
  const a = clamp((t - c.t0) / .2) * (1 - clamp((t - c.t1) / .3));
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  const gr = g.createLinearGradient(0, 860, 0, 940); gr.addColorStop(0, 'rgba(246,243,236,0)'); gr.addColorStop(1, `rgba(246,243,236,${.94 * a})`);
  g.fillStyle = gr; g.fillRect(0, 860, W, 80); g.fillStyle = `rgba(246,243,236,${.94 * a})`; g.fillRect(0, 940, W, 140);
  g.restore();
  E.caption(g, c.words, t, { x: CAP_X, y: CAP_Y, size: CAP_SIZE, maxW: 1620, kicker: '', t0: c.t0, t1: c.t1 });
  // kicker lisible (≥ 28 px), au-dessus du filet
  const out = t > c.t1 ? clamp((t - c.t1) / .3) : 0;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = clamp((t - c.t0) / .2) * (1 - out);
  E.setType(g, c.kicker, CAP_X, CAP_Y - CAP_SIZE * 1.05 - 14 - out * 26, { size: 28, color: P.inkSoft, weight: 500, track: 1 });
  g.restore();
}

// ---------- rendu ----------
export function renderFilm(g, t) {
  if (t >= END) return endCard(g, t - END);
  TIP = null;
  const cam = camAt(t);
  E.drawPaper(g, cam, { dots: .8 });
  E.applyCam(g, cam);
  const z = cam.zoom;

  // ---- graphique A ----
  // titre et chapeau : présents dès l'image 0 (page de garde)
  E.setType(g, 'DJIBOUTI · STRATÉGIE NATIONALE DE VACCINATION 2027-2030 · VERSION 4.1', AX0 - 30, -470, { size: 28, color: P.inkSoft, weight: 500, track: 1 });
  E.setType(g, 'Ne laisser aucun enfant sans protection vaccinale', AX0 - 30, -392, { size: 66, font: 'Newsreader', weight: 600, color: P.ink });
  // question de la page de garde (s'efface quand l'axe arrive)
  const qa = 1 - clamp((t - 5.7) / .5);
  if (qa > 0) {
    E.handText(g, 'Combien d’enfants n’ont jamais', -560, -120, { size: 76, color: P.blue, weight: 600, zoom: z, alpha: qa });
    E.handText(g, 'reçu une seule dose de vaccin ?', -560, -30, { size: 76, color: P.blue, weight: 600, zoom: z, alpha: qa });
  }
  // axes
  drawLine(g, S.xaxis, t, { width: 2.4 }); drawLine(g, S.yaxis, t, { width: 2.4 });
  const tk = clamp((t - 6.9) / .8);
  if (tk > 0) {
    [0, 1000, 2000, 3000, 4000].forEach((v, i) => {
      const a = clamp(tk * 5 - i); if (a <= 0) return;
      g.save(); g.globalAlpha = a; g.strokeStyle = P.rule; g.lineWidth = 1.2; g.setLineDash([2, 8]);
      if (v) { g.beginPath(); g.moveTo(AX0 - 30, YA(v)); g.lineTo(AX1 + 60, YA(v)); g.stroke(); }
      g.restore();
      E.setType(g, fmt(v), AX0 - 50, YA(v) + 10, { size: 28, color: P.inkSoft, align: 'right', alpha: a });
    });
    [2019, 2025, 2027, 2028, 2029, 2030].forEach((yr, i) => E.setType(g, String(yr), XA(yr), AY0 + 46, { size: 30, color: P.ink, align: 'center', alpha: clamp(tk * 6 - i) }));
    E.setType(g, 'enfants zéro dose', AX0 - 20, AY1 - 40, { size: 30, color: P.ink, weight: 500, alpha: tk });
  }
  // séparation passé / futur (planifié)
  const fz = clamp((t - 21.4) / .8);
  if (fz > 0) {
    const xs = (XA(2026) + XA(2027)) / 2;
    g.save(); g.globalAlpha = fz * .8; g.strokeStyle = P.blue; g.lineWidth = 1.6; g.setLineDash([6, 10]);
    g.beginPath(); g.moveTo(xs, AY0); g.lineTo(xs, AY1 + 60); g.stroke(); g.restore();
    E.setType(g, 'SNV 2027-2030 →', xs + 14, AY1 + 92, { size: 28, color: P.blue, weight: 500, progress: fz });
  }
  drawLine(g, S.conn, t);
  drawTap(g, S.dotA, t, 13, zdCol(ZD.y2019));
  drawText(g, S.noteA, t, z);
  drawTap(g, S.dotB, t, 16, zdCol(ZD.y2025));
  if (t > S.dotB.t0 + .1) E.setType(g, '3 325', pA.b[0] - 24, pA.b[1] + 58, { size: 40, color: P.red, weight: 500, align: 'right', progress: clamp((t - S.dotB.t0 - .1) / .4) });
  drawText(g, S.noteB, t, z);
  drawText(g, S.noteC, t, z);
  drawLine(g, S.dashBC, t, { color: P.blue }); drawLine(g, S.dashCD, t, { color: P.blue });
  drawTap(g, S.dotE, t, 9, zdCol(ZD.y2027)); drawTap(g, S.dotF, t, 9, zdCol(ZD.y2029));
  drawCell(g, S.cellC, t, '2 328', 'jalon 2028');
  drawCell(g, S.cellD, t, '1 663', 'cible 2030');
  drawLine(g, S.brack, t, { color: P.blue, width: 2.6 });
  drawText(g, S.half, t, z);

  // ---- graphique B ----
  if (cam.x > 900 || t > 30) {
    E.setType(g, 'PART DE L’ÉTAT DANS LE FINANCEMENT DES VACCINS', BX0 - 30, -470, { size: 28, color: P.inkSoft, weight: 500, track: 1, progress: clamp((t - 31.6) / 1.2) });
    E.setType(g, 'Qui paiera les vaccins ?', BX0 - 30, -392, { size: 66, font: 'Newsreader', weight: 600, color: P.ink, progress: clamp((t - 32.0) / 1.0) });
    drawLine(g, S.bxaxis, t, { width: 2.4 }); drawLine(g, S.byaxis, t, { width: 2.4 });
    const tb = clamp((t - 34.0) / .8);
    if (tb > 0) {
      [0, 25, 50, 75, 100].forEach((p, i) => {
        const a = clamp(tb * 5 - i); if (a <= 0) return;
        g.save(); g.globalAlpha = a; g.strokeStyle = P.rule; g.lineWidth = 1.2; g.setLineDash([2, 8]);
        if (p) { g.beginPath(); g.moveTo(BX0 - 30, YB(p)); g.lineTo(BX1, YB(p)); g.stroke(); } g.restore();
        E.setType(g, p + ' %', BX0 - 50, YB(p) + 10, { size: 28, color: P.inkSoft, align: 'right', alpha: a });
      });
      [2027, 2028, 2029, 2030].forEach((yr, i) => E.setType(g, String(yr), XB(yr), AY0 + 46, { size: 30, color: P.ink, align: 'center', alpha: clamp(tb * 4 - i) }));
    }
    drawTap(g, S.dotS1, t, 16, shCol(SHARE.y2027));
    if (t > S.dotS1.t0 + .1) E.setType(g, '39 %', pB.a[0] - 34, pB.a[1] + 14, { size: 44, color: P.ink, weight: 500, align: 'right', progress: clamp((t - S.dotS1.t0 - .1) / .4) });
    drawLine(g, S.slope, t, { color: P.blue });
    drawTap(g, S.dotM1, t, 14, shCol(SHARE.y2028)); drawTap(g, S.dotM2, t, 16, shCol(SHARE.y2029));
    if (t > S.dotM1.t0 + .1) E.setType(g, '48 %', pB.m1[0] + 26, pB.m1[1] + 46, { size: 36, color: P.ink, weight: 500, progress: clamp((t - S.dotM1.t0 - .1) / .4) });
    if (t > S.dotM2.t0 + .1) E.setType(g, '69 %', pB.m2[0] + 26, pB.m2[1] + 46, { size: 36, color: P.ink, weight: 500, progress: clamp((t - S.dotM2.t0 - .1) / .4) });
    drawTap(g, S.dotS2, t, 20, shCol(SHARE.y2030));
    if (t > S.dotS2.t0 + .1) E.setType(g, '93 %', pB.b[0] + 40, pB.b[1] + 16, { size: 56, color: P.blue, weight: 500, progress: clamp((t - S.dotS2.t0 - .1) / .4) });
    drawText(g, S.noteS, t, z);
  }

  // ---- verdict ----
  if (t > S.dotV.t0 - .2) {
    drawTap(g, S.dotV, t, 26, GOLD);
    const kr = prog(S.ringV, t);
    if (kr > 0) { const tip = E.pencilStroke(g, E.ringPath(vDot[0], vDot[1], S.ringV.r, 3), { color: P.blue, width: 3, progress: kr, seed: 9 }); if (kr < 1) TIP = tip; }
    E.setType(g, '75 $', vDot[0] + 66, V.y + 30, { size: 170, font: 'Newsreader', weight: 600, color: P.ink, progress: clamp((t - 49.2) / .7) });
    drawText(g, S.noteV, t, z);
    E.setType(g, '6,77 M$ pour 2027-2030 · 90 199 nourrissons attendus', vDot[0] + 70, V.y + 200, { size: 32, color: P.inkSoft, progress: clamp((t - 52.3) / 1.2) });
  }

  // ---- crayon ----
  let tip, lift;
  if (TIP) { tip = TIP; lift = 0; } else { const it = idleTip(g, t); tip = it.p; lift = it.lift; }
  const flip = 1 - ss(clamp((t - 20.6) / .6));                    // rouge (alerte) → bleu (le cap) au retournement
  const st = E.w2s(cam, tip[0], tip[1]);
  E.drawPencil(g, { tip: st, s: .55 * Math.sqrt(z), lift, flip, ang: .95 });

  // ---- légende de figure ----
  captionBand(g, t);
}

// ---------- carte finale : signature Dian K Pro (charte noir/or) ----------
let _sh = null;
function endCard(g, u) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = BLACK; g.fillRect(0, 0, W, H);
  if (!LOGO) return;
  const S0 = 560, k = eo(clamp((u - .15) / 1.1)), s = S0 * (.92 + .08 * k), x = W / 2 - s / 2, y = 400 - s / 2;
  g.save(); g.globalAlpha = k; g.filter = `blur(${((1 - k) * 14).toFixed(1)}px)`; g.drawImage(LOGO, x, y, s, s); g.filter = 'none'; g.restore();
  // reflet doré balayant le logo (masqué par sa luminance)
  const sp = clamp((u - 1.3) / 1.4);
  if (sp > 0 && sp < 1) {
    if (!_sh) _sh = new OffscreenCanvas(W, H);
    const q = _sh.getContext('2d'); q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, W, H); q.globalCompositeOperation = 'source-over';
    q.drawImage(LOGO, x, y, s, s); q.globalCompositeOperation = 'multiply';
    const bx = x - 260 + eio(sp) * (s + 520);
    q.save(); q.translate(bx, y + s / 2); q.rotate(.31); const gr = q.createLinearGradient(-130, 0, 130, 0);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(.5, 'rgba(255,244,214,1)'); gr.addColorStop(1, 'rgba(0,0,0,1)');
    q.fillStyle = 'black'; q.fillRect(-3000, -3000, 6000, 6000); q.fillStyle = gr; q.fillRect(-130, -s, 260, s * 2); q.restore();
    q.globalCompositeOperation = 'source-over';
    g.save(); g.globalCompositeOperation = 'screen'; g.drawImage(_sh, 0, 0); g.restore();
  }
  const a1 = clamp((u - .8) / .6), a2 = clamp((u - 1.1) / .6);
  g.save(); g.textAlign = 'center';
  g.globalAlpha = a1; g.fillStyle = '#F4EFE6'; g.font = '600 40px "Playfair Display"';
  g.fillText('Source : SNV Djibouti 2027-2030 · version finale 4.1', W / 2, 800);
  g.globalAlpha = a2; g.fillStyle = GOLD; g.font = '500 32px Inter';
  g.fillText('Validée par le GTCV et le CCIA, 30 novembre 2026', W / 2, 860);
  g.restore();
}

// ---------- textes à l'écran (readcheck) ----------
export function texts(t) {
  const out = [];
  if (t < END) {
    const c = CAPS.find(c => t >= c.t0 + .15 + c.words.length * .07 + .125 && t <= c.t1);
    if (c) out.push({ id: 'cap', text: c.text, x0: CAP_X, y0: CAP_Y - 60, x1: CAP_X + 1600, y1: CAP_Y + 10 });
    if (t < 5.6) out.push({ id: 'q', text: 'Combien d’enfants n’ont jamais reçu une seule dose de vaccin ?', x0: 300, y0: 380, x1: 1500, y1: 520 });
  } else if (t - END > 1.7) {
    out.push({ id: 'src1', text: 'Source : SNV Djibouti 2027-2030 · version finale 4.1', x0: 300, y0: 760, x1: 1620, y1: 815 });
    out.push({ id: 'src2', text: 'Validée par le GTCV et le CCIA, 30 novembre 2026', x0: 400, y0: 830, x1: 1520, y1: 875 });
  }
  return out;
}

// ---------- événements pour le son ----------
export function buildEvents() {
  const ev = [];
  for (const s of Object.values(S)) {
    if (s.type === 'tap') ev.push({ t: s.t0, type: 'dot', v: s.v, id: s.id });
    if (s.type === 'line') ev.push({ t: s.t0, type: s.dashed || s.dotted ? 'dash' : (s.id.includes('axis') ? 'axis' : 'line'), dur: s.t1 - s.t0, id: s.id });
    if (s.type === 'text' || s.type === 'ring') ev.push({ t: s.t0, type: 'write', dur: s.t1 - s.t0, id: s.id });
    if (s.type === 'cell') ev.push({ t: s.t0, type: 'cell', dur: s.t1 - s.t0, v: s.v, id: s.id });
  }
  ev.push({ t: 5.7, type: 'erase', dur: .5 }, { t: 17.9, type: 'silence', dur: 3.0 }, { t: 20.9, type: 'flip' },
    { t: 29.6, type: 'pan', dur: 3.2 }, { t: 44.2, type: 'pull', dur: 2.2 }, { t: 47.8, type: 'dive', dur: 1.4 }, { t: END, type: 'end' });
  return ev.sort((a, b) => a.t - b.t);
}
