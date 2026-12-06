/* s4-mur · 24 – 34 s · LE MUR DES QUATRE MOTS. Descente à l'aplomb d'un mur de grès clair, lumière rasante de midi.
 * SANG · SUEUR · TRAVAIL · ESCLAVAGE : quatre mots de MÊME corps (une litanie gravée, pas une hiérarchie), chacun sur une
 *   pierre de dédicace. La taille est d'abord nue (pierre dans l'ombre), puis elle se remplit d'un sang-de-bœuf MAT.
 *   De mot en mot : des traînées que la pierre a bues (larges, floues, sans goutte ni brillant), jamais une coulure.
 *   ESCLAVAGE, le plus large, tient le plus longtemps ; ses traînées descendent jusqu'au sable.
 * Au pied du mur : un fer de cheville ouvert, scellé par sa chaîne ; des empreintes d'adulte, en creux, qui s'éloignent.
 * Raccord 34,0 s dans le blanc de midi #FFF6E6. */
import { inscription, engrave, panelGeometry } from "../kits/engrave.js";
import { SEAM_NIGHT } from "./s3-fleuve.js";

export const SEAM_NOON = "#FFF6E6";

export default {
  id: "s4-mur", start: 24, end: 34, transitionIn: { type: "cut" },

  async build(ctx) {
    const { THREE, ease, at } = ctx;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(24, ctx.aspect, 0.1, 400);
    const SUN = new THREE.Vector3(-0.5, 0.78, 0.38).normalize(), sunDir = SUN.toArray(); // haut, à gauche, devant le mur : rasant
    const sky = ctx.sky({ top: "#7E95AC", horizon: "#E6DCC6", bottom: "#C9A27A", sunDir, sunColor: "#FFF6E6", sunSize: 0.03, sunGlow: 0.25, sunIntensity: 10, exponent: 0.6 });
    scene.add(sky);
    scene.environment = ctx.envFromSky(sky);
    scene.environmentIntensity = 0.5;
    scene.fog = new THREE.FogExp2("#E0CDB0", 0.0);
    const rig = ctx.lightRig(scene, {
      center: [0, 1, 1.5],
      key: { color: "#FFF1DC", intensity: 3.7, dir: sunDir, shadow: true, shadowSize: 2048, shadowBox: 4.6, shadowFar: 80, bias: -0.0005, normalBias: 0.02 },
      fill: { color: "#D9B48A", intensity: 0.45, dir: [0.3, -0.6, 0.7] },
      hemi: { sky: "#B9C6D2", ground: "#C9A27A", intensity: 0.7 },
    });
    const aim = (x, y, z) => { rig.key.target.position.set(x, y, z); rig.key.position.set(x, y, z).addScaledVector(SUN, 40); rig.key.target.updateMatrixWorld(); };
    const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

    /* ---- le mur : des pierres taillées (face dressée, arêtes chanfreinées, joints en creux), pas un panneau ---- */
    const STONE = [[0, "#B08E6A"], [0.5, "#BF9D78"], [1, "#CDAC88"]];
    const UVM = 0.45, WH = 28, GAP = 0.024, CH = 0.02, WW = 3.4, WHH = 1.7;
    /* un grain fin, sans veines ni cavités dessinées : un grès dressé, pas un liège ni une loupe */
    const grain = (stops, { scale, seed, gain = 0.6, normal = 0.4, repeat = 1, jitter = 0.03 }) => {
      const h = ctx.tex.fbmHeight({ size: 512, scale, octaves: 7, seed, warp: 0, gain });
      const maps = ctx.tex.fromHeight(h, { normalStrength: normal, roughness: [1, 0.9], ao: 0 });
      const own = (t) => { const c = t.clone(); c.wrapS = c.wrapT = THREE.RepeatWrapping; c.repeat.set(repeat, repeat); c.needsUpdate = true; return c; };
      return new THREE.MeshStandardMaterial({ map: own(ctx.tex.colorize(h, stops, { jitter, ao: 0 })), normalMap: own(maps.normalMap), roughness: 0.96, metalness: 0 });
    };
    const baseMat = () => grain(STONE, { scale: 5, seed: 41, gain: 0.62, normal: 0.3 });
    const stoneMat = baseMat(); stoneMat.vertexColors = true;
    const P = [], UV = [], C = [];
    const quad = (a, b, c, d, col, uo) => { for (const v of [a, b, c, a, c, d]) { P.push(v[0], v[1], v[2]); UV.push((v[0] + uo[0]) * UVM, (v[1] + uo[1]) * UVM); C.push(col[0], col[1], col[2]); } };
    const block = (x0, x1, y0, y1, zf, sx, sy, col, uo, front = true) => {
      const g = GAP / 2, X0 = x0 + g, X1 = x1 - g, Y0 = y0 + g, Y1 = y1 - g, cx = (X0 + X1) / 2, cy = (Y0 + Y1) / 2;
      const zAt = (x, y) => zf + sx * (x - cx) + sy * (y - cy);
      const o = [[X0, Y0], [X1, Y0], [X1, Y1], [X0, Y1]].map(([x, y]) => [x, y, zAt(x, y) - CH]);
      const i = [[X0 + CH, Y0 + CH], [X1 - CH, Y0 + CH], [X1 - CH, Y1 - CH], [X0 + CH, Y1 - CH]].map(([x, y]) => [x, y, zAt(x, y)]);
      const b = o.map(([x, y]) => [x, y, -0.06]);
      if (front) quad(i[0], i[1], i[2], i[3], col, uo);
      for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; quad(o[k], o[n], i[n], i[k], col, uo); quad(b[k], b[n], o[n], o[k], col, uo); }
    };
    const tint = (a, b) => { const v = 0.88 + 0.12 * hash(a, b), h = hash(a + 5, b + 9) - 0.5; return [v * (1 + 0.035 * h), v, v * (1 - 0.05 * h)]; };

    const PX = 400, PW = WW - GAP - 2 * CH, PHH = WHH - GAP - 2 * CH, ZW = 0.012;
    /* une seule matière : « le sang de ta sueur, la sueur de ton travail, le travail de l'esclavage ».
     * drips : [lettre, position] -> une traînée jusqu'au mot suivant ; shorts : [lettre, position, longueur en m] -> elle s'éteint en route */
    const FILL = "#5A0F15", GLOW = 0.16, CUT = "#6B5038", TINT = [0.36, 0.115, 0.11];
    const WORDS = [
      { text: "SANG", y: 22, t0: 0.3, t1: 0.9, drips: [[0, 0.5], [3, 0.52]], shorts: [[1, 0.2, 0.55], [1, 0.82, 0.3], [2, 0.14, 0.95], [2, 0.86, 0.4]] },
      { text: "SUEUR", y: 17, t0: 2.15, t1: 2.75, drips: [[0, 0.5], [2, 0.3], [4, 0.2]], shorts: [[1, 0.5, 0.7], [3, 0.5, 0.35], [4, 0.85, 0.9], [2, 0.7, 0.3]] },
      { text: "TRAVAIL", y: 12, t0: 4.05, t1: 4.65, drips: [[0, 0.5], [3, 0.5], [6, 0.3]], shorts: [[1, 0.2, 0.4], [2, 0.2, 0.85], [4, 0.82, 0.5], [5, 0.5, 1.1], [2, 0.82, 0.3]] },
      { text: "ESCLAVAGE", y: 7, t0: 5.95, t1: 6.65, drips: [[1, 0.5], [4, 0.5], [7, 0.52]], shorts: [[0, 0.3, 0.6], [2, 0.5, 0.35], [3, 0.3, 1.0], [5, 0.2, 0.45], [6, 0.82, 0.8], [8, 0.3, 0.5]] },
    ];
    const FONT = '900 SIZEpx "Playfair Display"', SPACING = 7;
    const TOPS = { S: 0.5, A: 0.5, N: 0.14, G: 0.5, U: 0.18, E: 0.3, R: 0.3, T: 0.5, V: 0.12, I: 0.5, L: 0.3, C: 0.55 };
    try { await document.fonts.load(FONT.replace("SIZE", "300"), "ESCLAVAGE"); } catch (e) { /* la police de repli mesure */ }
    const g2 = document.createElement("canvas").getContext("2d");
    /* un seul corps pour les quatre mots : celui d'ESCLAVAGE tenu dans la largeur de la pierre */
    if ("letterSpacing" in g2) g2.letterSpacing = `${SPACING}px`;
    g2.font = FONT.replace("SIZE", "300");
    const unit = (PW * PX - 100) / g2.measureText("ESCLAVAGE").width;
    for (const w of WORDS) { w.spacing = SPACING; w.fit = g2.measureText(w.text).width * unit; }
    for (const [k, w] of WORDS.entries()) {
      const insc = await inscription(ctx, {
        w: Math.round(PW * PX), h: Math.round(PHH * PX), key: `mur4-${w.text}`, blur: 6,
        lines: [{ text: w.text, font: FONT, size: 300, fit: w.fit, x: (PW * PX) / 2, y: (PHH * PX) / 2, align: "center", middle: true, spacing: w.spacing }],
      });
      w.mat = engrave(ctx, baseMat(), insc, {
        fill: FILL, fillMetal: 0, fillRough: 0.78, glow: GLOW, cut: CUT, cutRough: 1, depth: 24, shade: [-0.0026, 0.0062],
        squares: [w.text.length, 1], jitter: 0.1, soft: 0.14, mode: 1, reveal: -1,
      });
      const col = tint(k * 7 + 3, 1); w.mat.color.setRGB(col[0] * 1.04, col[1] * 1.04, col[2] * 1.04);
      const uo = [3.1 * k + 0.7, 1.9 * k];
      const m = new THREE.Mesh(panelGeometry(THREE, PW, PHH, { uvPerMetre: UVM, origin: [uo[0], uo[1] + w.y] }), w.mat);
      m.position.set(0, w.y, ZW);
      m.receiveShadow = true;
      scene.add(m);
      w.col = col; w.uo = uo;
      /* la métrique des lettres (même calcul que le kit de gravure) : d'où part une traînée, où elle arrive */
      if ("letterSpacing" in g2) g2.letterSpacing = `${w.spacing}px`;
      g2.font = FONT.replace("SIZE", "300");
      const size = (300 * w.fit) / Math.max(1, g2.measureText(w.text).width);
      g2.font = FONT.replace("SIZE", size.toFixed(1));
      const left = (PW * PX) / 2 - g2.measureText(w.text).width / 2;
      w.letterX = (i, f) => (left + (i ? g2.measureText(w.text.slice(0, i)).width : 0) + f * (g2.measureText(w.text[i]).width - w.spacing) - (PW * PX) / 2) / PX;
      w.cap = (0.708 * size) / 2 / PX; // demi-hauteur de capitale, en mètres
      w.tops = [...w.text].map((ch, i) => w.letterX(i, TOPS[ch] ?? 0.5));
    }
    /* l'appareil : un socle, des assises d'environ 1,1 m à joints croisés, et une pierre de dédicace par mot */
    const rows = [[0, 0.45, -2]];
    const fillRows = (y0, y1) => { const n = Math.max(1, Math.round((y1 - y0) / 1.09)); for (let i = 0; i < n; i++) rows.push([y0 + ((y1 - y0) * i) / n, y0 + ((y1 - y0) * (i + 1)) / n, -1]); };
    let yy = 0.45;
    for (let k = WORDS.length - 1; k >= 0; k--) { const w = WORDS[k]; fillRows(yy, w.y - WHH / 2); rows.push([w.y - WHH / 2, w.y + WHH / 2, k]); yy = w.y + WHH / 2; }
    fillRows(yy, WH);
    let prev = [];
    rows.forEach(([y0, y1, kind], r) => {
      let xs;
      if (kind >= 0) xs = [-5.2, -WW / 2, WW / 2, 5.2];
      else {
        let x = -5.0 - 1.1 * hash(r, 1); xs = [x];
        while (x < 4.8) {
          x += (kind === -2 ? 1.7 : 1.2) + 1.05 * hash(r, xs.length + 3);
          if (prev.some((p) => Math.abs(p - x) < 0.24)) x += 0.34; // jamais deux joints montants à l'aplomb l'un de l'autre
          xs.push(x);
        }
      }
      for (let i = 0; i + 1 < xs.length; i++) {
        const word = kind >= 0 && i === 1, w = word ? WORDS[kind] : null;
        if (word) block(xs[i], xs[i + 1], y0, y1, ZW, 0, 0, w.col, w.uo, false);
        else block(xs[i], xs[i + 1], y0, y1, kind === -2 ? 0.018 : 0.012 * (hash(r, i + 20) - 0.5), kind === -2 ? 0 : 0.02 * (hash(r + 3, i) - 0.5), kind === -2 ? 0 : 0.02 * (hash(r, i + 40) - 0.5), tint(r, i), [5.3 * hash(r, i + 60), 3.7 * hash(r + 9, i)]);
      }
      prev = xs;
    });
    const wg = new THREE.BufferGeometry();
    wg.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
    wg.setAttribute("uv", new THREE.Float32BufferAttribute(UV, 2));
    wg.setAttribute("color", new THREE.Float32BufferAttribute(C, 3));
    wg.computeVertexNormals();
    const wall = new THREE.Mesh(wg, stoneMat); wall.castShadow = wall.receiveShadow = true; wall.frustumCulled = false;
    const back = new THREE.Mesh(new THREE.PlaneGeometry(12, WH + 2), new THREE.MeshStandardMaterial({ color: "#3B2819", roughness: 1 }));
    back.position.set(0, WH / 2, -0.035); back.receiveShadow = true;
    scene.add(wall, back);

    /* ---- les traînées : la pierre a bu. Un voile multiplicatif (la pierre et ses joints restent lisibles dessous),
     * bords flous et irréguliers, cœur plus sombre, front qui descend ; ni relief, ni reflet, ni goutte. ---- */
    const sP = [], sA = [], sT = [], sI = [], ZS = 0.026; let sn = 0;
    /* un tronçon droit de ruban : a = travers (-1..1), d = distance le long du tronçon ; l'opacité va de a0 à a1 */
    const seg = (xa, ya, xb, yb, h0, h1, t0, t1, a0, a1, seed) => {
      const len = Math.hypot(xb - xa, yb - ya), N = Math.max(2, Math.ceil(len * 12)), ux = (xb - xa) / len, uy = (yb - ya) / len;
      for (let n = 0; n <= N; n++) {
        const v = n / N, wob = 0.05 * Math.min(1, len / 1.5) * Math.sin(Math.PI * v) * ctx.noise.fbm2(v * len * 0.9 + seed * 7.3, seed * 1.7, 2);
        const x = xa + (xb - xa) * v - uy * wob, y = ya + (yb - ya) * v + ux * wob;
        const hw = (h0 + (h1 - h0) * v) * (1 + 0.26 * ctx.noise.fbm2(v * len * 1.3, seed + 9.5, 2));
        sP.push(x + uy * hw, y - ux * hw, ZS, x - uy * hw, y + ux * hw, ZS);
        sA.push(-1, v * len, len, seed, 1, v * len, len, seed);
        sT.push(t0, t1, a0, a1, t0, t1, a0, a1);
        if (n < N) { const q = sn + n * 2; sI.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
      }
      sn += (N + 1) * 2;
    };
    const jointYs = rows.map((r) => r[0]);
    const unease = (y) => 0.5 - Math.sin(Math.asin(1 - 2 * y) / 3); // l'inverse du « smoothstep » : le front part et arrive en douceur
    /* une traînée : elle descend la face d'une pierre, court un peu dans le joint, repart en dessous, décalée */
    const trail = (x0, yTop, x1, yEnd, hw0, hw1, t0, t1, aEnd, seed, str = 1) => {
      const js = jointYs.filter((y) => y < yTop - 0.06 && y > yEnd + 0.06 && y > 0.5).sort((p, q) => q - p), n = js.length;
      const pj = js.map((_, i) => (i % 2 ? -1 : 1) * (0.06 + 0.15 * hash(seed, i + 1)));
      const mean = pj.reduce((p, q) => p + q, 0) / Math.max(1, n);
      const pts = [[x0, yTop], [x0, yTop - 0.07]]; let x = x0;
      js.forEach((y, i) => { pts.push([x, y]); x += pj[i] - mean + (x1 - x0) / n; pts.push([x, y]); });
      pts.push([n ? x : x1, yEnd]);
      const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      const tot = L[L.length - 1], tAt = (l) => t0 + (t1 - t0) * unease(l / tot), aAt = (l) => 1 + (aEnd - 1) * (l / tot), hAt = (l) => hw0 + (hw1 - hw0) * (l / tot);
      for (let i = 1; i < pts.length; i++) {
        const flat = Math.abs(pts[i][1] - pts[i - 1][1]) < 1e-6; // dans un joint : plus étroit, plus sombre (le liquide s'y attarde)
        if (L[i] - L[i - 1] < 1e-4) continue;
        seg(pts[i - 1][0], pts[i - 1][1] - (flat ? 0.012 : 0), pts[i][0], pts[i][1] - (flat ? 0.012 : 0), flat ? 0.034 : hAt(L[i - 1]), flat ? 0.034 : hAt(L[i]), tAt(L[i - 1]), tAt(L[i]) + 0.02,
          i === 1 ? 0 : str * aAt(L[i - 1]) * (flat ? 1.2 : 1), str * aAt(L[i]) * (flat ? 1.2 : 1), (flat ? -1 : 1) * (seed + i * 0.37));
      }
    };
    const feet = []; // où les traînées d'ESCLAVAGE touchent le sable
    WORDS.forEach((w, k) => {
      const next = WORDS[k + 1], yTop = w.y - w.cap + 0.035, yEnd = next ? next.y + next.cap - 0.02 : 0.0;
      const used = new Set();
      w.drips.forEach(([li, f], i) => {
        const x0 = w.letterX(li, f); let x1 = x0 + 0.16 * Math.sin(k * 2.1 + i * 1.7);
        if (next) { // la lettre la plus proche, pas encore servie
          let best = -1;
          next.tops.forEach((x, j) => { if (!used.has(j) && (best < 0 || Math.abs(x - x0) < Math.abs(next.tops[best] - x0))) best = j; });
          used.add(best); x1 = next.tops[best];
        } else feet.push(x1);
        trail(x0, yTop, x1, yEnd, 0.075 + 0.035 * hash(k + 11, i), next ? 0.055 + 0.02 * hash(k, i + 31) : 0.1, w.t1 - 0.22 + 0.07 * i, (next ? next.t0 + 0.08 : w.t1 + 1.35) + 0.05 * i, next ? 0.8 : 0.9, k * 3 + i + 1, [1, 0.7, 0.86][(i + k) % 3]);
      });
      w.shorts.forEach(([li, f, l], i) => {
        const x0 = w.letterX(li, f);
        trail(x0, yTop, x0 + 0.05 * Math.sin(k * 1.3 + i * 2.9), yTop - l, 0.05, 0.03, w.t1 - 0.12 + 0.11 * i, w.t1 + 0.7 + 0.9 * l + 0.11 * i, 0, 40 + k * 7 + i, 0.6 + 0.4 * hash(k + 3, i + 17));
      });
    });
    const sg = new THREE.BufferGeometry();
    sg.setAttribute("position", new THREE.Float32BufferAttribute(sP, 3));
    sg.setAttribute("aSt", new THREE.Float32BufferAttribute(sA, 4));
    sg.setAttribute("aTm", new THREE.Float32BufferAttribute(sT, 4));
    sg.setIndex(sI);
    const uStain = { uT: { value: 0 }, uTint: { value: new THREE.Vector3(...TINT) } };
    const mul = { transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation };
    const stainMat = new THREE.MeshBasicMaterial({ color: "#ffffff", ...mul, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, side: THREE.DoubleSide });
    stainMat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uStain);
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec4 aSt; attribute vec4 aTm; varying vec4 vSt; varying vec4 vTm;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSt = aSt; vTm = aTm;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", `#include <common>
uniform float uT; uniform vec3 uTint; varying vec4 vSt; varying vec4 vTm;
float sH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float sN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(sH(i), sH(i + vec2(1.0, 0.0)), f.x), mix(sH(i + vec2(0.0, 1.0)), sH(i + vec2(1.0, 1.0)), f.x), f.y); }`)
        .replace("#include <opaque_fragment>", `#include <opaque_fragment>
{
  float a = vSt.x, d = vSt.y, len = vSt.z, seed = abs(vSt.w), flatS = step(vSt.w, 0.0);
  float p = clamp((uT - vTm.x) / max(0.001, vTm.y - vTm.x), 0.0, 1.0);
  float n1 = sN(vec2(d * 5.0, seed * 3.1)), n2 = sN(vec2(a * 3.0 + seed, d * 0.8)), n3 = sN(vec2(a * 9.0 + seed * 2.0, d * 2.2));
  float aa = abs(a + 0.26 * (n1 - 0.5));
  float prof = 1.0 - smoothstep(0.12 + 0.24 * n2, 0.96, aa);
  float core = 1.0 - smoothstep(0.0, 0.34, aa);
  float fr = p * (len + 0.22) + 0.1 * (sN(vec2(a * 2.5 + seed * 5.0, 1.7)) - 0.5) * step(0.3, len);
  float front = 1.0 - smoothstep(fr - 0.22, fr, d);
  float fade = mix(vTm.z, vTm.w, d / len);
  float al = clamp((0.56 * prof + 0.2 * core) * (0.72 + 0.4 * n2) * (0.86 + 0.28 * n3) * front * fade * step(0.0005, p), 0.0, 1.0);
  al *= mix(1.0, smoothstep(0.0, 0.035, d) * smoothstep(0.0, 0.035, len - d), flatS); // dans un joint : les deux bouts s'estompent (plus de rectangle)
  gl_FragColor = vec4(mix(vec3(1.0), uTint, al), 1.0);
}`);
    };
    const stains = new THREE.Mesh(sg, stainMat); stains.frustumCulled = false; stains.renderOrder = 8;
    scene.add(stains);

    /* ---- le pied du mur : sable, fer ouvert, empreintes ---- */
    /* plat dans un rayon de 8 m autour des traces : le fer et les maillons reposent sur le sable, ils ne flottent pas */
    scene.add(ctx.ground({ size: 80, segments: 48, heightFn: (x, z) => 0.026 * ease.smoothstep(8, 14, Math.hypot(x, z - 4)) * ctx.noise.fbm2(x * 0.4, z * 0.4, 3), material: grain(["#BE9A72", "#CBA982"], { scale: 6, seed: 31, gain: 0.7, normal: 0.3, repeat: 60, jitter: 0.02 }) }));
    const iron = new THREE.MeshStandardMaterial({ color: "#4B3B31", roughness: 0.68, metalness: 0.6 });
    const fer = new THREE.Group();
    /* le fer de cheville ouvert : deux demi-bracelets en bande, articulés sur une charnière (à l'origine du groupe), posés sur la tranche */
    const R = 0.085;
    const half = (side, open) => {
      const piv = new THREE.Group();
      const m = new THREE.Mesh(new THREE.TorusGeometry(R, 0.011, 10, 36, Math.PI), iron);
      m.scale.z = 2.6; m.rotation.x = side * Math.PI / 2; m.position.set(-R, 0.03, 0); m.castShadow = true;
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.058, 0.016), iron); // l'oreille du verrou, au bout libre
      ear.position.set(-2 * R - 0.012, 0.03, 0); ear.castShadow = true;
      piv.add(m, ear); piv.rotation.y = open;
      return piv;
    };
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.075, 12), iron); pin.position.y = 0.036; pin.castShadow = true;
    fer.add(half(-1, 0.18), half(1, -1.75), pin);
    /* la chaîne : des maillons ovales, un à plat, un sur la tranche, de la charnière jusqu'à l'anneau scellé dans le mur */
    class Stadium extends THREE.Curve {
      constructor(e, r) { super(); this.e = e; this.r = r; }
      getPoint(t, o = new THREE.Vector3()) {
        const e = this.e, r = this.r; let d = t * (4 * e + 2 * Math.PI * r);
        if (d < 2 * e) return o.set(-e + d, -r, 0);
        d -= 2 * e;
        if (d < Math.PI * r) return o.set(e + r * Math.cos(-Math.PI / 2 + d / r), r * Math.sin(-Math.PI / 2 + d / r), 0);
        d -= Math.PI * r;
        if (d < 2 * e) return o.set(e - d, r, 0);
        d -= 2 * e;
        return o.set(-e + r * Math.cos(Math.PI / 2 + d / r), r * Math.sin(Math.PI / 2 + d / r), 0);
      }
    }
    /* à l'échelle d'une cheville : ouverture de 11 cm (une empreinte d'adulte fait deux fois et demie cette largeur) */
    const FS = 0.65, FX = 0.1, FZ = 0.82, WZ = (-FZ + 0.03) / FS; // le parement du socle, dans le repère du groupe
    const linkGeo = new THREE.TubeGeometry(new Stadium(0.03, 0.027), 44, 0.0085, 8, true);
    const path = new THREE.CatmullRomCurve3([
      [0.05, 0.036, -0.02], [0.3, 0.036, -0.2], [0.5, 0.036, -0.52], [0.6, 0.036, -0.88], [0.64, 0.05, WZ + 0.13], [0.65, 0.2, WZ + 0.03],
    ].map((q) => new THREE.Vector3(...q)), false, "catmullrom", 0.5);
    const NL = Math.floor(path.getLength() / 0.096), X = new THREE.Vector3(1, 0, 0), qa = new THREE.Quaternion(), qr = new THREE.Quaternion();
    const chainPts = [];
    for (let i = 0; i <= NL; i++) {
      const u = (i * 0.096) / path.getLength(), T = path.getTangentAt(Math.min(1, u)).normalize();
      const l = new THREE.Mesh(linkGeo, iron);
      l.position.copy(path.getPointAt(Math.min(1, u)));
      const flat = i % 2 === 0, rising = l.position.y > 0.045;
      qa.setFromUnitVectors(X, T); qr.setFromAxisAngle(T, flat && !rising ? -Math.PI / 2 + 0.08 * Math.sin(i * 2.1) : 0.3 * Math.sin(i * 1.7));
      l.quaternion.copy(qr).multiply(qa);
      if (flat && !rising) l.position.y = 0.012;
      if (!rising) chainPts.push([FX + l.position.x * FS, FZ + l.position.z * FS]);
      l.castShadow = true;
      fer.add(l);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.011, 10, 24), iron); ring.position.set(0.65, 0.235, WZ + 0.012); ring.castShadow = true;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.012), iron); plate.position.set(0.65, 0.285, WZ + 0.006);
    fer.add(ring, plate);
    fer.position.set(FX, -0.003, FZ); fer.scale.setScalar(FS);
    scene.add(fer);

    /* le relief du sable est PEINT par la lumière : une texture « 2 x multiplier » (0,5 = neutre) calculée depuis un champ de
     * hauteurs et la direction du soleil. Elle garde le grain et la teinte du sable dessous : aucun bord, aucun autocollant. */
    const AMB = 0.42, mul2 = { ...mul, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcColorFactor };
    // Le soleil réel est derrière la caméra : sous lui, un creux vu d'en haut se lit comme une bosse (l'œil suppose une lumière
    // venue du haut de l'image). Le relief peint est donc éclairé depuis le haut-gauche DE L'IMAGE : même azimut en x, z inversé.
    const REL = new THREE.Vector3(SUN.x, SUN.y, -SUN.z);
    const lit = (hx, hz) => { const il = 1 / Math.hypot(hx, 1, hz); return (Math.max(0, (-hx * REL.x + REL.y - hz * REL.z) * il) + AMB * (0.8 + 0.2 * il)) / (REL.y + AMB); };
    const dataTex = (W, H, fn) => {
      const px = new Uint8Array(W * H * 4);
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const c = fn(i, j), o = (j * W + i) * 4;
        px[o] = Math.max(0, Math.min(255, c[0] * 127.5)); px[o + 1] = Math.max(0, Math.min(255, c[1] * 127.5)); px[o + 2] = Math.max(0, Math.min(255, c[2] * 127.5)); px[o + 3] = 255;
      }
      const t = new THREE.DataTexture(px, W, H, THREE.RGBAFormat);
      t.colorSpace = THREE.NoColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
      return t;
    };
    /* a) la nappe : rides de vent, ombre au pied du mur, ombre de contact sous le fer et les maillons, sable imbibé sous les traînées */
    const GX = 0.2, GZ = 3.5, GW = 6.4, GD = 7.0;
    const fx = FX - R * FS, fz = FZ; // le centre du bracelet
    const sandTex = ctx.memo(`mur4-nappe-3|${feet.map((v) => v.toFixed(2)).join(",")}`, () => dataTex(1024, 1120, (i, j) => {
      const x = GX - GW / 2 + ((i + 0.5) / 1024) * GW, z = GZ + GD / 2 - ((j + 0.5) / 1120) * GD;
      const th = 0.2, lam = 0.092;
      const ph = (2 * Math.PI * (z * Math.cos(th) + x * Math.sin(th))) / lam + 2.4 * ctx.noise.fbm2(x * 0.55, z * 0.55, 2) + 0.7 * ctx.noise.fbm2(x * 2.3 + 7, z * 2.3, 2);
      const A = 0.0075 * (0.5 + 0.5 * (0.5 + 0.5 * ctx.noise.fbm2(x * 0.3 + 3, z * 0.3, 2))) * ease.smoothstep(0.25, 1.1, z);
      const s = A * ((2 * Math.PI) / lam) * Math.cos(ph);
      let k = lit(s * Math.sin(th), s * Math.cos(th));
      k *= 1 - 0.42 * Math.exp(-z / 0.28);                                          // le pied du mur
      k *= 1 - 0.5 * Math.exp(-((x - fx) ** 2 + (z - fz) ** 2) / 0.0075);           // sous le fer
      let dm = 1e9; for (const c of chainPts) dm = Math.min(dm, (x - c[0]) ** 2 + (z - c[1]) ** 2);
      k *= 1 - 0.34 * Math.exp(-dm / 0.0016);                                       // sous les maillons
      let wet = 0; for (const f of feet) wet = Math.max(wet, Math.exp(-(((x - f) / 0.17) ** 2) - (z / 0.24) ** 2 - 0.35 * ctx.noise.fbm2(x * 5, z * 5, 2)));
      wet = Math.min(1, wet) * 0.8;
      const e = ease.smoothstep(0, 0.7, x - (GX - GW / 2)) * ease.smoothstep(0, 0.7, GX + GW / 2 - x) * ease.smoothstep(0, 0.9, GZ + GD / 2 - z);
      const c = [k * (1 - wet * (1 - 0.5)), k * (1 - wet * (1 - 0.3)), k * (1 - wet * (1 - 0.26))];
      return c.map((v) => 1 + (v - 1) * e);
    }));
    const sand = new THREE.Mesh(new THREE.PlaneGeometry(GW, GD).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#ffffff", map: sandTex, ...mul2 }));
    sand.position.set(GX, 0.004, GZ); sand.renderOrder = 110;
    scene.add(sand);
    /* b) l'empreinte d'un pied nu d'adulte (27 cm), EN CREUX : talon, bord externe, avant-pied, cinq orteils ; la voûte ne marque pas.
     * Le bord tourné vers le soleil s'ombre, le bord opposé s'éclaire, un bourrelet de sable refoulé l'entoure. */
    const FW = 0.22, FL = 0.42, TW = 176, TH = 336;
    const footTex = (side) => ctx.memo(`mur4-pied-4|${side}`, () => {
      const pads = [ // [x, z, rx, rz, creux (m)] — pied gauche d'un marcheur qui vient vers nous (+z) ; gros orteil côté -x (côté corps)
        [0.005, -0.104, 0.036, 0.044, 0.013], [0.014, -0.024, 0.032, 0.088, 0.0085], [-0.002, 0.052, 0.049, 0.038, 0.012],
        [-0.031, 0.106, 0.0165, 0.021, 0.0105], [-0.008, 0.117, 0.011, 0.0135, 0.0085], [0.0105, 0.113, 0.0102, 0.0125, 0.008], [0.0255, 0.104, 0.0095, 0.0115, 0.0072], [0.038, 0.092, 0.0088, 0.0105, 0.0064],
      ];
      const H = new Float32Array(TW * TH);
      for (let j = 0; j < TH; j++) for (let i = 0; i < TW; i++) {
        const x = side * (-FW / 2 + ((i + 0.5) / TW) * FW), z = FL / 2 - ((j + 0.5) / TH) * FL;
        let dig = 0, rim = 0;
        for (const [px, pz, rx, rz, dp] of pads) {
          const rho = Math.hypot((x - px) / rx, (z - pz) / rz);
          dig += (dp * ease.smoothstep(1.3, 0.4, rho)) ** 4; rim = Math.max(rim, Math.exp(-(((rho - 1.42) / 0.26) ** 2)) * Math.min(1, rx / 0.03));
        }
        dig = dig ** 0.25;
        H[j * TW + i] = -dig + 0.0012 * rim * (1 - ease.smoothstep(0, 0.003, dig));
      }
      const dx = FW / TW, dz = FL / TH;
      return dataTex(TW, TH, (i, j) => {
        const g = (a, b) => H[Math.max(0, Math.min(TH - 1, b)) * TW + Math.max(0, Math.min(TW - 1, a))];
        const hx = (g(i + 1, j) - g(i - 1, j)) / (2 * dx), hz = -(g(i, j + 1) - g(i, j - 1)) / (2 * dz);
        const k = lit(hx * 1.35, hz * 1.35) * (1 - 31 * Math.max(0, -g(i, j)));
        return [k, k * 0.985, k * 0.97];
      });
    });
    const footMat = [footTex(1), footTex(-1)].map((map) => new THREE.MeshBasicMaterial({ color: "#ffffff", map, ...mul2 }));
    const footGeo = new THREE.PlaneGeometry(FW, FL).rotateX(-Math.PI / 2);
    /* il se tenait là, le pied dans le fer ; il part vers nous : des pas courts d'abord, puis plus longs */
    let fzz = FZ + 0.1;
    for (let i = 0; i < 9; i++) {
      const side = i % 2 ? 1 : -1; // 1 = pied gauche (côté +x pour qui marche vers +z)
      const f = new THREE.Mesh(footGeo, footMat[side > 0 ? 0 : 1]);
      f.position.set(fx + 0.085 + (fzz - FZ) * 0.05 + side * (0.085 + 0.012 * Math.sin(i * 4.1)), 0.006, fzz + 0.02 * Math.sin(i * 2.3));
      f.rotation.y = side * (0.13 + 0.05 * Math.sin(i * 1.7)) + 0.05; // pointes ouvertes
      f.renderOrder = 120;
      scene.add(f);
      fzz += i === 0 ? 0.2 : 0.46 + 0.035 * Math.min(i, 5);
    }
    /* l'ombre de contact sur la première assise */
    const aoTex = ctx.tex.canvas((g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#fff"); gr.addColorStop(0.35, "#777"); gr.addColorStop(1, "#000"); g.fillStyle = gr; g.fillRect(0, 0, w, h); }, 8, 128, { key: "ao-pied" });
    const aoW = new THREE.Mesh(new THREE.PlaneGeometry(12, 0.7), new THREE.MeshBasicMaterial({ color: "#2A160C", alphaMap: aoTex, transparent: true, opacity: 0.42, depthWrite: false, fog: false }));
    aoW.rotation.z = Math.PI; aoW.position.set(0, 0.35, 0.03); aoW.renderOrder = 111;
    scene.add(aoW);
    const dust = ctx.dust({ count: 200, box: { min: [-3, 0, 1], max: [3, 26, 9] }, size: 0.04, color: "#FFE9C8", speed: 0.1, seed: 8, opacity: 0.45 });
    scene.add(dust);

    /* la caméra : un arrêt sur chaque mot (il se remplit AU CENTRE du cadre), des descentes courtes entre eux.
     * ESCLAVAGE tient le plus longtemps (1,6 s), puis le pied du mur (1,2 s avant le blanc). */
    const stops = [[0, 22.22], [1.4, 22.0], [2.1, 17.1], [3.3, 16.92], [4.0, 12.1], [5.2, 11.92], [5.9, 7.12], [7.5, 6.9]];
    const camY = (t) => {
      for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) return ease.lerp(stops[i - 1][1], stops[i][1], ease.inOutSine(ease.clamp((t - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]))));
      return stops[stops.length - 1][1];
    };
    const FOOT = { pos: [0.5, 2.5, 4.5], tgt: [0.27, 0.12, 1.25], fov: 26 };

    return {
      scene, camera,
      update(t) {
        const y = camY(t), foot = at(t, 7.5, 8.45, ease.inOutSine), L = ease.lerp;
        camera.position.set(L(0.1 * Math.sin(t * 0.5), FOOT.pos[0], foot), L(y + 0.02 * Math.sin(t * 0.9), FOOT.pos[1] - 0.06 * at(t, 8.4, 10, ease.outCubic), foot), L(15.2, FOOT.pos[2] - 0.1 * at(t, 8.4, 10, ease.outCubic), foot));
        camera.fov = L(24, FOOT.fov, foot); camera.updateProjectionMatrix();
        camera.lookAt(L(0, FOOT.tgt[0], foot), L(y, FOOT.tgt[1], foot), L(0, FOOT.tgt[2], foot));
        if (foot > 0.4) aim(0.3, 0.4, 1.6); else aim(0, Math.round(y / 2.5) * 2.5, 0); // l'ombre portée suit le cadre, par paliers
        dust.setTime(t);
        uStain.uT.value = t;
        for (const w of WORDS) w.mat.userData.setReveal(0.2 + 0.75 * at(t, w.t0, w.t1, ease.inOutSine));
      },
      look(t) {
        const inF = 1 - at(t, 0, 0.3, ease.outCubic), outF = at(t, 9.55, 9.96, ease.inCubic);
        return { exposure: 0.95, contrast: 1.07, saturation: 1.02, vignette: 0.24, bloom: { strength: 0.2 + 0.7 * outF, threshold: 1.1 },
          fade: Math.max(inF, outF), fadeColor: outF > 0 ? SEAM_NOON : SEAM_NIGHT };
      },
    };
  },
};
