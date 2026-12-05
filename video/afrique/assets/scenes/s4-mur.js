/* s4-mur · 24 – 34 s · LE MUR DES QUATRE MOTS. Descente à l'aplomb d'un mur de latérite, midi.
 * SANG · SUEUR · TRAVAIL · ESCLAVAGE : chaque mot est taillé dans la pierre et se remplit de ce qui coule du précédent.
 * Au pied du mur : un fer ouvert, des empreintes de pas qui s'éloignent. Raccord 34,0 s dans le blanc de midi #FFF6E6. */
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
    const STONE = [[0, "#A5623F"], [0.4, "#B87548"], [0.75, "#C88755"], [1, "#D79B68"]];
    const UVM = 0.45, WH = 48;
    const baseMat = () => soil(ctx, { stops: STONE, repeat: 1, normal: 0.3, scale: 16 });
    const wall = new THREE.Mesh(panelGeometry(THREE, 30, WH, { uvPerMetre: UVM, origin: [0, WH / 2] }), baseMat());
    wall.position.set(0, WH / 2, 0);
    wall.receiveShadow = true;
    scene.add(wall);

    const PX = 400, PW = 3.4, PHH = 1.7;
    const WORDS = [
      { text: "SANG", y: 34, fill: "#4A0A0F", rough: 0.1, t0: 0.15, t1: 1.25 },
      { text: "SUEUR", y: 26, fill: "#2A1A12", rough: 0.08, t0: 2.5, t1: 3.3 },
      { text: "TRAVAIL", y: 18, fill: "#4A190D", rough: 0.4, t0: 4.8, t1: 5.6 },
      { text: "ESCLAVAGE", y: 10, fill: "#1E1512", rough: 0.3, t0: 7.1, t1: 7.9 },
    ];
    for (const w of WORDS) {
      const insc = await inscription(ctx, {
        w: PW * PX, h: PHH * PX, key: `mur-${w.text}`, blur: 6,
        lines: [{ text: w.text, font: '900 SIZEpx "Playfair Display"', size: 300, fit: PW * PX - 150, x: (PW * PX) / 2, y: (PHH * PX) / 2, align: "center", middle: true, spacing: 4 }],
      });
      w.mat = engrave(ctx, baseMat(), insc, {
        fill: w.fill, fillMetal: 0, fillRough: w.rough, cut: "#3B1E12", cutRough: 1, depth: 22, shade: [-0.0022, 0.006],
        squares: [46, 1], jitter: 0.5, soft: 0.06, mode: 1, reveal: -1,
      });
      const m = new THREE.Mesh(panelGeometry(THREE, PW, PHH, { uvPerMetre: UVM, origin: [0, w.y] }), w.mat);
      m.position.set(0, w.y, 0.006);
      m.receiveShadow = true;
      scene.add(m);
    }
    /* l'appareil du mur : assises de 2 m, joints croisés (les mots occupent une pierre entière) */
    const jointMat = new THREE.MeshStandardMaterial({ color: "#5E2F1B", roughness: 1 });
    const jg = new THREE.PlaneGeometry(1, 1);
    const joints = new THREE.InstancedMesh(jg, jointMat, 24 + 24 * 4);
    const M = new THREE.Matrix4(); let ji = 0;
    for (let c = 0; c < 24; c++) {
      const y = 1 + c * 2;
      joints.setMatrixAt(ji++, M.compose(new THREE.Vector3(0, y, 0.004), new THREE.Quaternion(), new THREE.Vector3(30, 0.028, 1)));
      const xs = c % 2 ? [-5.1, -1.7, 1.7, 5.1] : [-3.4, 0.05, 3.4, 6.8];
      for (const x of xs) joints.setMatrixAt(ji++, M.compose(new THREE.Vector3(x, y + 1, 0.004), new THREE.Quaternion(), new THREE.Vector3(0.024, 2, 1)));
    }
    scene.add(joints);

    /* les coulées d'un mot au suivant (et du dernier jusqu'au sol) */
    const streaks = [];
    WORDS.forEach((w, k) => {
      const yTop = w.y - 0.55, yEnd = k < 3 ? WORDS[k + 1].y + 0.6 : 0.02;
      const mat = new THREE.MeshStandardMaterial({ color: w.fill, roughness: Math.max(0.1, w.rough), metalness: 0, envMapIntensity: 1.2 });
      [-0.9, -0.1, 0.75].forEach((dx, i) => {
        const s = new THREE.Mesh(new THREE.PlaneGeometry(0.045 + 0.02 * ((i + k) % 2), 1).translate(0, -0.5, 0), mat);
        s.position.set(dx + 0.25 * Math.sin(k * 2.1 + i), yTop, 0.008);
        scene.add(s);
        streaks.push({ s, len: yTop - yEnd, t0: w.t1 - 0.25 + 0.12 * i, t1: (k < 3 ? WORDS[k + 1].t0 : 8.9) + 0.1 * i });
      });
    });

    /* le pied du mur : sol, fer ouvert, empreintes */
    scene.add(ctx.ground({ size: 80, segments: 48, heightFn: (x, z) => 0.03 * ctx.noise.fbm2(x * 0.4, z * 0.4, 3), material: soil(ctx, { stops: ["#B8754A", "#D09462"], repeat: 70, seed: 31, scale: 16, normal: 0.5 }) }));
    const iron = new THREE.MeshStandardMaterial({ color: "#2B2623", roughness: 0.62, metalness: 0.85 });
    const fer = new THREE.Group();
    const half = (rot) => { const m = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.021, 10, 28, Math.PI), iron); m.rotation.set(-Math.PI / 2, 0, rot); m.castShadow = true; return m; };
    const a = half(0), b = half(Math.PI * 0.62); b.position.set(-0.19, 0, 0.05);
    fer.add(a, b);
    for (let i = 0; i < 6; i++) { // la chaîne, posée, jusqu'au mur
      const l = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.014, 8, 16), iron);
      l.scale.x = 1.5; l.position.set(0.16 + i * 0.125, 0.006 + (i % 2) * 0.012, -0.03 - i * 0.2); l.rotation.set(i % 2 ? 0.25 : -Math.PI / 2, 0.55, 0); l.castShadow = true;
      fer.add(l);
    }
    fer.position.set(-0.3, 0.06, 1.5); fer.scale.setScalar(1.5);
    scene.add(fer);
    const stepTex = ctx.tex.canvas((g, w, h) => {
      g.clearRect(0, 0, w, h); g.fillStyle = "#fff";
      g.beginPath(); g.ellipse(w * 0.5, h * 0.33, w * 0.3, h * 0.25, 0, 0, 7); g.fill();
      g.beginPath(); g.ellipse(w * 0.48, h * 0.78, w * 0.22, h * 0.17, 0, 0, 7); g.fill();
      [0.24, 0.4, 0.55, 0.68, 0.79].forEach((x, i) => { g.beginPath(); g.ellipse(w * x, h * (0.075 + 0.03 * Math.abs(i - 1)), w * (0.07 - i * 0.008), h * 0.04, 0, 0, 7); g.fill(); });
    }, 128, 256, { key: "empreinte" });
    const stepMat = new THREE.MeshStandardMaterial({ color: "#4A2415", roughness: 1, alphaMap: stepTex, transparent: true, opacity: 0.72, depthWrite: false });
    if (ctx.params?.footprints !== false) {
      for (let i = 0; i < 9; i++) {
        const f = new THREE.Mesh(new THREE.PlaneGeometry(0.115, 0.27).rotateX(-Math.PI / 2), stepMat);
        const side = i % 2 ? 1 : -1, d = 0.5 + i * 0.62;
        f.position.set(0.22 + d * 0.07 + side * 0.095, 0.045, 2.0 + d * 0.9);
        f.rotation.y = Math.PI - 0.08 + side * 0.12; if (side > 0) f.scale.x = -1;
        f.renderOrder = 120;
        scene.add(f);
      }
    }
    const dust = ctx.dust({ count: 220, box: { min: [-3, 0, 1], max: [3, 40, 9] }, size: 0.04, color: "#FFE9C8", speed: 0.1, seed: 8, opacity: 0.5 });
    scene.add(dust);

    /* la caméra : arrêts sur les mots, descentes entre eux */
    const stops = [[0, 34.4], [1.3, 33.9], [2.55, 26.1], [3.5, 25.8], [4.85, 18.1], [5.8, 17.8], [7.15, 10.1], [8.0, 9.8], [9.0, 1.75], [10, 1.6]];
    const camY = (t) => {
      for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) return ease.lerp(stops[i - 1][1], stops[i][1], ease.inOutSine(ease.clamp((t - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]))));
      return stops[stops.length - 1][1];
    };

    return {
      scene, camera,
      update(t) {
        const y = camY(t), foot = at(t, 8.0, 9.0, ease.inOutSine);
        camera.position.set(0.12 * Math.sin(t * 0.5) + 0.5 * foot, y + 0.02 * Math.sin(t * 0.9) + 0.7 * foot, 16.5 - 7.0 * foot);
        camera.lookAt(0.3 * foot, y * (1 - foot) + 0.1 * foot, 3.0 * foot);
        dust.setTime(t);
        for (const w of WORDS) w.mat.userData.setReveal(-0.3 + 1.75 * at(t, w.t0, w.t1, ease.inOutSine));
        for (const k of streaks) { const u = at(t, k.t0, k.t1, ease.inCubic); k.s.visible = u > 0; k.s.scale.y = Math.max(0.001, u * k.len); }
      },
      look(t) {
        const inF = 1 - at(t, 0, 0.3, ease.outCubic), outF = at(t, 9.55, 9.96, ease.inCubic);
        return { exposure: 0.95, contrast: 1.07, saturation: 1.02, vignette: 0.24, bloom: { strength: 0.2 + 0.7 * outF, threshold: 1.1 },
          fade: Math.max(inF, outF), fadeColor: outF > 0 ? SEAM_NOON : SEAM_NIGHT };
      },
    };
  },
};
