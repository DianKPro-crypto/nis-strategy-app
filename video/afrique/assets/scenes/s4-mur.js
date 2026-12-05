/* s4-mur · 24 – 34 s · LE MUR DES QUATRE MOTS. Descente à l'aplomb d'un mur de latérite, midi.
 * SANG · SUEUR · TRAVAIL · ESCLAVAGE : quatre mots de MÊME corps (une litanie gravée, pas une hiérarchie), chacun sur une
 *   pierre entière ; chaque mot se remplit de ce qui coule du précédent (une seule matière, le grenat du champ ; des coulées
 *   épaisses, de lettre à lettre, et quelques-unes qui s'arrêtent en route). ESCLAVAGE, le plus large, tient le plus longtemps.
 * Au pied du mur : un fer ouvert posé dans le sable, des empreintes de pas en creux qui s'éloignent.
 * Raccord 34,0 s dans le blanc de midi #FFF6E6. */
import { inscription, engrave, panelGeometry } from "../kits/engrave.js";
import { SEAM_NIGHT } from "./s3-fleuve.js";
import { soil } from "../kits/soil.js";

export const SEAM_NOON = "#FFF6E6";

export default {
  id: "s4-mur", start: 24, end: 34, transitionIn: { type: "cut" },

  async build(ctx) {
    const { THREE, ease, at } = ctx;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(24, ctx.aspect, 0.1, 400);
    const sunDir = new THREE.Vector3(-0.5, 0.78, 0.38).normalize().toArray();
    const sky = ctx.sky({ top: "#7E95AC", horizon: "#E6DCC6", bottom: "#B98A6A", sunDir, sunColor: "#FFF6E6", sunSize: 0.03, sunGlow: 0.25, sunIntensity: 10, exponent: 0.6 });
    scene.add(sky);
    scene.environment = ctx.envFromSky(sky);
    scene.environmentIntensity = 0.55;
    scene.fog = new THREE.FogExp2("#E0CDB0", 0.0);
    ctx.lightRig(scene, {
      center: [0, 1, 3],
      key: { color: "#FFF1DC", intensity: 3.6, dir: sunDir, shadow: true, shadowSize: 2048, shadowBox: 7, shadowFar: 80 },
      fill: { color: "#B5583A", intensity: 0.5, dir: [0.3, -0.6, 0.7] },
      hemi: { sky: "#AFC0CF", ground: "#B5583A", intensity: 0.7 },
    });

    /* le mur */
    const STONE = [[0, "#B06C45"], [0.5, "#BB794D"], [1, "#C58556"]];
    const UVM = 0.45, WH = 48;
    const baseMat = () => soil(ctx, { stops: STONE, repeat: 1, normal: 0.2, scale: 84, warp: 0.02 });
    const wall = new THREE.Mesh(panelGeometry(THREE, 30, WH, { uvPerMetre: UVM, origin: [0, WH / 2] }), baseMat());
    wall.position.set(0, WH / 2, 0);
    wall.receiveShadow = true;
    scene.add(wall);

    const PX = 400, PW = 3.4, PHH = 1.7;
    /* une seule matière, grenat : « le sang de ta sueur, la sueur de ton travail, le travail de l'esclavage » */
    const FILL = "#6E1418", GLOW = 0.3; // le grenat des coulées du champ (s3) : il reste rouge dans l'ombre de la taille
    /* drips : [lettre, position dans la lettre] -> une coulée jusqu'au mot suivant ; shorts : [lettre, position, longueur 0..1] -> elle s'arrête en route */
    const WORDS = [
      { text: "SANG", y: 34, t0: 0.15, t1: 1.0, drips: [[0, 0.5], [2, 0.14], [3, 0.52]], shorts: [[1, 0.5, 0.2]] },
      { text: "SUEUR", y: 26, t0: 2.15, t1: 2.8, drips: [[0, 0.5], [2, 0.4], [4, 0.16]], shorts: [[1, 0.2, 0.3], [3, 0.2, 0.14]] },
      { text: "TRAVAIL", y: 18, t0: 3.95, t1: 4.6, drips: [[0, 0.5], [3, 0.5], [6, 0.4]], shorts: [[1, 0.2, 0.16], [4, 0.5, 0.34]] },
      { text: "ESCLAVAGE", y: 10, t0: 5.75, t1: 6.55, drips: [[1, 0.5], [5, 0.5], [7, 0.52]], shorts: [[0, 0.3, 0.3], [3, 0.3, 0.12], [8, 0.3, 0.2]] },
    ];
    const FONT = '900 SIZEpx "Playfair Display"', SPACING = 7;
    const TOPS = { S: 0.5, A: 0.5, N: 0.14, G: 0.5, U: 0.18, E: 0.3, R: 0.3, T: 0.5, V: 0.12, I: 0.5, L: 0.3, C: 0.55 };
    const g2 = document.createElement("canvas").getContext("2d");
    /* un seul corps pour les quatre mots : celui d'ESCLAVAGE tenu dans la largeur de la pierre */
    if ("letterSpacing" in g2) g2.letterSpacing = `${SPACING}px`;
    g2.font = FONT.replace("SIZE", "300");
    const unit = (PW * PX - 110) / g2.measureText("ESCLAVAGE").width;
    for (const w of WORDS) { w.spacing = SPACING; w.fit = g2.measureText(w.text).width * unit; }
    for (const w of WORDS) {
      const insc = await inscription(ctx, {
        w: PW * PX, h: PHH * PX, key: `mur3-${w.text}`, blur: 6,
        lines: [{ text: w.text, font: FONT, size: 300, fit: w.fit, x: (PW * PX) / 2, y: (PHH * PX) / 2, align: "center", middle: true, spacing: w.spacing }],
      });
      w.mat = engrave(ctx, baseMat(), insc, {
        fill: FILL, fillMetal: 0, fillRough: 0.16, glow: GLOW, cut: "#3B1E12", cutRough: 1, depth: 22, shade: [-0.0022, 0.006],
        squares: [46, 1], jitter: 0.5, soft: 0.06, mode: 1, reveal: -1,
      });
      const m = new THREE.Mesh(panelGeometry(THREE, PW, PHH, { uvPerMetre: UVM, origin: [0, w.y] }), w.mat);
      m.position.set(0, w.y, 0.006);
      m.receiveShadow = true;
      scene.add(m);
      /* la métrique des lettres (même calcul que le kit de gravure) : d'où part une coulée, où elle arrive */
      if ("letterSpacing" in g2) g2.letterSpacing = `${w.spacing}px`;
      g2.font = FONT.replace("SIZE", "300");
      const size = (300 * w.fit) / Math.max(1, g2.measureText(w.text).width);
      g2.font = FONT.replace("SIZE", size.toFixed(1));
      const left = (PW * PX) / 2 - g2.measureText(w.text).width / 2;
      w.letterX = (i, f) => (left + (i ? g2.measureText(w.text.slice(0, i)).width : 0) + f * (g2.measureText(w.text[i]).width - w.spacing) - (PW * PX) / 2) / PX;
      w.cap = (0.708 * size) / 2 / PX; // demi-hauteur de capitale, en mètres
      w.tops = [...w.text].map((ch, i) => w.letterX(i, TOPS[ch] ?? 0.5));
      w.from = w.drips.map(([i, f]) => w.letterX(i, f));
      w.stops = w.shorts.map(([i, f, l]) => [w.letterX(i, f), l]);
    }
    /* l'appareil du mur : assises de 2 m, joints croisés (les mots occupent une pierre entière) */
    const jointMat = new THREE.MeshStandardMaterial({ color: "#5E2F1B", roughness: 1 });
    const jg = new THREE.PlaneGeometry(1, 1);
    const joints = new THREE.InstancedMesh(jg, jointMat, 24 + 24 * 4);
    const M = new THREE.Matrix4(); let ji = 0;
    for (let c = 0; c < 24; c++) {
      const y = 1 + c * 2;
      joints.setMatrixAt(ji++, M.compose(new THREE.Vector3(0, y, 0.0065), new THREE.Quaternion(), new THREE.Vector3(30, 0.028, 1)));
      const xs = c % 2 ? [-3.4, 0.05, 3.4, 6.8] : [-5.1, -1.7, 1.7, 5.1];
      for (const x of xs) joints.setMatrixAt(ji++, M.compose(new THREE.Vector3(x, y + 1, 0.0065), new THREE.Quaternion(), new THREE.Vector3(0.024, 2, 1)));
    }
    scene.add(joints);
    /* chaque pierre a sa teinte (un voile multiplicatif très léger) : une maçonnerie, pas un panneau uniforme */
    const tintMat = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor });
    const tints = new THREE.InstancedMesh(jg, tintMat, 24 * 5 + 1);
    const tc = new THREE.Color(); let ti = 0;
    for (let c = -1; c < 24; c++) {
      const y0 = c < 0 ? 0 : 1 + c * 2, hgt = c < 0 ? 1 : 2;
      const xs = c < 0 ? [-15, 15] : [-15, ...(c % 2 ? [-3.4, 0.05, 3.4, 6.8] : [-5.1, -1.7, 1.7, 5.1]), 15];
      for (let i = 0; i + 1 < xs.length; i++) {
        const v = 0.86 + 0.14 * (0.5 + 0.5 * Math.sin(c * 12.9898 + i * 78.233) * Math.cos(c * 3.7 + i * 5.1));
        tints.setMatrixAt(ti, M.compose(new THREE.Vector3((xs[i] + xs[i + 1]) / 2, y0 + hgt / 2, 0.0072), new THREE.Quaternion(), new THREE.Vector3(xs[i + 1] - xs[i] - 0.03, hgt - 0.03, 1)));
        tints.setColorAt(ti++, tc.setRGB(v, v * 0.985, v * 0.97));
      }
    }
    tints.count = ti; tints.renderOrder = 5;
    scene.add(tints);

    /* les coulées : elles partent du pied d'une lettre, épaisses, serpentent un peu sur la pierre et arrivent sur le haut
     * d'une lettre du mot suivant (ou au sol) ; d'autres s'arrêtent en route sur une goutte. Jamais un trait à la règle. */
    const dripMat = new THREE.MeshStandardMaterial({ color: FILL, emissive: FILL, emissiveIntensity: GLOW, roughness: 0.16, metalness: 0, envMapIntensity: 1.1, side: THREE.DoubleSide });
    const bead = new THREE.CircleGeometry(1, 18);
    const streaks = [];
    const streak = (x0, x1, yTop, yEnd, w0, w1, t0, t1, seed, stay) => {
      const len = yTop - yEnd, N = Math.max(8, Math.ceil(len * 16)), pos = [], idx = [], pts = [];
      for (let n = 0; n <= N; n++) {
        const v = n / N, env = Math.sin(Math.PI * v);
        const x = x0 + (x1 - x0) * ease.smoothstep(0.05, 0.95, v) + 0.05 * Math.min(1, len / 3) * env * ctx.noise.fbm2(v * len * 0.55 + seed * 7.3, seed * 1.7, 2);
        const wd = (w1 + (w0 - w1) * Math.pow(1 - v, 1.2)) * (1 + 0.24 * ctx.noise.fbm2(v * len * 2.4, seed + 9.5, 2)) * (stay ? Math.min(1, (1 - v) * 5) : 1);
        pos.push(x - wd / 2, -v * len, 0, x + wd / 2, -v * len, 0);
        pts.push([x, -v * len, wd]);
      }
      for (let n = 0; n < N; n++) { const q = n * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      const sm = new THREE.Mesh(g, dripMat); sm.position.set(0, yTop, 0.008); sm.frustumCulled = false; sm.renderOrder = 8;
      const head = new THREE.Mesh(bead, dripMat); head.frustumCulled = false; head.renderOrder = 8;
      scene.add(sm, head);
      streaks.push({ g, head, pts, N, yTop, t0, t1, stay });
    };
    WORDS.forEach((w, k) => {
      const next = WORDS[k + 1], yTop = w.y - w.cap + 0.05, yEnd = next ? next.y + next.cap - 0.03 : 0.03;
      const used = new Set();
      w.from.forEach((x0, i) => {
        let x1 = x0 + 0.12 * Math.sin(k * 2.1 + i * 1.7);
        if (next) { // la lettre la plus proche, pas encore servie
          let best = -1;
          next.tops.forEach((x, j) => { if (!used.has(j) && (best < 0 || Math.abs(x - x0) < Math.abs(next.tops[best] - x0))) best = j; });
          used.add(best); x1 = next.tops[best];
        }
        streak(x0, x1, yTop, yEnd, 0.07 + 0.014 * ((i + k) % 2), 0.036, w.t1 - 0.2 + 0.1 * i, (next ? next.t0 + 0.05 : 8.3) + 0.09 * i, k * 3 + i + 1, false);
      });
      w.stops.forEach(([x0, l], i) => {
        const len = (yTop - yEnd) * l;
        streak(x0, x0 + 0.05 * Math.sin(k * 1.3 + i * 2.9), yTop, yTop - len, 0.046, 0.026, w.t1 - 0.05 + 0.16 * i, w.t1 + 0.5 + 1.5 * l + 0.16 * i, 40 + k * 5 + i, true);
      });
    });

    /* le pied du mur : sol, fer ouvert, empreintes */
    /* plat (± 4 mm) dans un rayon de 8 m autour des traces : le fer et les maillons reposent sur le sable, ils ne flottent pas */
    scene.add(ctx.ground({ size: 80, segments: 48, heightFn: (x, z) => (0.004 + 0.026 * ease.smoothstep(8, 14, Math.hypot(x, z - 4))) * ctx.noise.fbm2(x * 0.4, z * 0.4, 3), material: soil(ctx, { stops: ["#C08052", "#CD9060"], repeat: 70, seed: 31, scale: 24, normal: 0.22, warp: 0.02 }) }));
    const iron = new THREE.MeshStandardMaterial({ color: "#4B3B31", roughness: 0.68, metalness: 0.6 });
    const fer = new THREE.Group();
    /* le fer ouvert : deux demi-bracelets en bande, articulés sur une charnière (à l'origine du groupe), posés sur la tranche */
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
    const FS = 1.6, WZ = -2.0 / FS; // le mur, dans le repère du groupe
    const linkGeo = new THREE.TubeGeometry(new Stadium(0.03, 0.027), 44, 0.0085, 8, true);
    const path = new THREE.CatmullRomCurve3([
      [0.05, 0.036, -0.02], [0.3, 0.036, -0.2], [0.5, 0.036, -0.52], [0.6, 0.036, -0.88], [0.64, 0.05, WZ + 0.13], [0.65, 0.2, WZ + 0.03],
    ].map((q) => new THREE.Vector3(...q)), false, "catmullrom", 0.5);
    const NL = Math.floor(path.getLength() / 0.096), X = new THREE.Vector3(1, 0, 0), qa = new THREE.Quaternion(), qr = new THREE.Quaternion();
    for (let i = 0; i <= NL; i++) {
      const u = (i * 0.096) / path.getLength(), T = path.getTangentAt(Math.min(1, u)).normalize();
      const l = new THREE.Mesh(linkGeo, iron);
      l.position.copy(path.getPointAt(Math.min(1, u)));
      const flat = i % 2 === 0, rising = l.position.y > 0.045;
      qa.setFromUnitVectors(X, T); qr.setFromAxisAngle(T, flat && !rising ? -Math.PI / 2 + 0.08 * Math.sin(i * 2.1) : 0.3 * Math.sin(i * 1.7));
      l.quaternion.copy(qr).multiply(qa);
      if (flat && !rising) l.position.y = 0.012;
      l.castShadow = true;
      fer.add(l);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.011, 10, 24), iron); ring.position.set(0.65, 0.235, WZ + 0.012); ring.castShadow = true;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.012), iron); plate.position.set(0.65, 0.285, WZ + 0.006);
    fer.add(ring, plate);
    fer.position.set(0.12, -0.004, 2.0); fer.scale.setScalar(FS);
    scene.add(fer);
    /* l'empreinte d'un pied nu, EN CREUX : une semelle continue (talon, bord externe, avant-pied ; la voûte s'efface) et cinq
     * orteils. Deux textures : le creux (relief : le bord au soleil s'éclaire, l'autre s'ombre) et son emprise (sable tassé, plus sombre). */
    const sole = (g, w, h, grow) => {
      const el = (x, y, rx, ry, rot = 0) => { g.beginPath(); g.ellipse(w * x, h * y, w * (rx + grow), h * (ry + grow * 0.5), rot, 0, 7); g.fill(); };
      g.beginPath(); // la semelle, d'un seul tenant
      g.moveTo(w * 0.33, h * 0.9); g.bezierCurveTo(w * 0.28, h * 0.74, w * 0.5, h * 0.62, w * 0.44, h * 0.5);
      g.bezierCurveTo(w * 0.36, h * 0.44, w * 0.1, h * 0.36, w * 0.2, h * 0.24); g.bezierCurveTo(w * 0.32, h * 0.17, w * 0.74, h * 0.2, w * 0.82, h * 0.3);
      g.bezierCurveTo(w * 0.86, h * 0.44, w * 0.78, h * 0.72, w * 0.7, h * 0.88); g.bezierCurveTo(w * 0.62, h * 0.97, w * 0.4, h * 0.97, w * 0.33, h * 0.9);
      g.fill(); if (grow) { g.lineWidth = w * grow * 2; g.stroke(); }
      el(0.24, 0.135, 0.095, 0.07); el(0.43, 0.095, 0.062, 0.05); el(0.57, 0.105, 0.055, 0.046); el(0.69, 0.135, 0.05, 0.042); el(0.79, 0.18, 0.044, 0.038);
    };
    const stepBump = ctx.tex.canvas((g, w, h) => { g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.filter = "blur(7px)"; g.fillStyle = "#000"; g.strokeStyle = "#000"; sole(g, w, h, 0); g.filter = "none"; }, 256, 512, { key: "empreinte-creux-3" });
    const stepAlpha = ctx.tex.canvas((g, w, h) => { g.fillStyle = "#000"; g.fillRect(0, 0, w, h); g.filter = "blur(9px)"; g.fillStyle = "#fff"; g.strokeStyle = "#fff"; sole(g, w, h, 0.05); g.filter = "none"; }, 256, 512, { key: "empreinte-emprise-3" });
    const stepMat = new THREE.MeshStandardMaterial({ color: "#9A603C", roughness: 1, alphaMap: stepAlpha, bumpMap: stepBump, bumpScale: 4, transparent: true, opacity: 1, depthWrite: false });
    if (ctx.params?.footprints !== false) {
      for (let i = 0; i < 8; i++) {
        const f = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.42).rotateX(-Math.PI / 2), stepMat);
        const side = i % 2 ? 1 : -1, d = 0.55 + i * 0.74 + 0.07 * Math.sin(i * 2.3);
        f.position.set(0.22 + d * 0.07 + side * (0.13 + 0.02 * Math.sin(i * 4.1)), 0.011, 2.0 + d * 0.9);
        f.rotation.y = Math.PI - 0.08 + side * (0.12 + 0.05 * Math.sin(i * 1.7)); if (side > 0) f.scale.x = -1;
        f.receiveShadow = true; f.renderOrder = 120;
        scene.add(f);
      }
    }
    /* l'ombre de contact au pied du mur (sur le sol et sur la première assise) */
    const aoTex = ctx.tex.canvas((g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#fff"); gr.addColorStop(0.35, "#777"); gr.addColorStop(1, "#000"); g.fillStyle = gr; g.fillRect(0, 0, w, h); }, 8, 128, { key: "ao-pied" });
    const aoMat = new THREE.MeshBasicMaterial({ color: "#2A140B", alphaMap: aoTex, transparent: true, opacity: 0.5, depthWrite: false, fog: false });
    const aoG = new THREE.Mesh(new THREE.PlaneGeometry(30, 1.5).rotateX(-Math.PI / 2), aoMat); aoG.position.set(0, 0.014, 0.75); aoG.renderOrder = 110;
    const aoW = new THREE.Mesh(new THREE.PlaneGeometry(30, 0.8), aoMat); aoW.rotation.z = Math.PI; aoW.position.set(0, 0.4, 0.012); aoW.renderOrder = 110;
    scene.add(aoG, aoW);
    const dust = ctx.dust({ count: 220, box: { min: [-3, 0, 1], max: [3, 40, 9] }, size: 0.04, color: "#FFE9C8", speed: 0.1, seed: 8, opacity: 0.5 });
    scene.add(dust);

    /* la caméra : arrêts sur les mots, descentes entre eux */
    /* ESCLAVAGE tient le plus longtemps (1,5 s), puis le pied du mur (1,4 s avant le blanc) */
    const stops = [[0, 34.4], [1.1, 34.0], [2.1, 26.1], [2.9, 25.85], [3.9, 18.1], [4.7, 17.85], [5.7, 10.12], [7.2, 9.8], [8.2, 1.75], [10, 1.6]];
    const camY = (t) => {
      for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) return ease.lerp(stops[i - 1][1], stops[i][1], ease.inOutSine(ease.clamp((t - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]))));
      return stops[stops.length - 1][1];
    };

    return {
      scene, camera,
      update(t) {
        const y = camY(t), foot = at(t, 7.2, 8.2, ease.inOutSine);
        camera.position.set(0.12 * Math.sin(t * 0.5) + 0.5 * foot, y + 0.02 * Math.sin(t * 0.9) + 0.7 * foot, 15.2 - 5.7 * foot);
        camera.lookAt(0.3 * foot, y * (1 - foot) + 0.1 * foot, 3.0 * foot);
        dust.setTime(t);
        for (const w of WORDS) w.mat.userData.setReveal(-0.3 + 1.75 * at(t, w.t0, w.t1, ease.inOutSine));
        for (const k of streaks) {
          const u = at(t, k.t0, k.t1, ease.inQuad ?? ease.inCubic), n = Math.min(k.N, Math.floor(u * k.N));
          k.g.setDrawRange(0, n * 6);
          const p = k.pts[n], on = u > 0 && u < 1 && !k.stay; // la goutte de tête : tant que la coulée descend vers le mot suivant
          k.head.visible = on;
          if (on) { k.head.position.set(p[0], k.yTop + p[1], 0.009); k.head.scale.set(p[2] * 0.62, p[2] * 0.95, 1); }
        }
      },
      look(t) {
        const inF = 1 - at(t, 0, 0.3, ease.outCubic), outF = at(t, 9.55, 9.96, ease.inCubic);
        return { exposure: 0.95, contrast: 1.07, saturation: 1.02, vignette: 0.24, bloom: { strength: 0.2 + 0.7 * outF, threshold: 1.1 },
          fade: Math.max(inF, outF), fadeColor: outF > 0 ? SEAM_NOON : SEAM_NIGHT };
      },
    };
  },
};
