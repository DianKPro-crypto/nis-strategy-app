/* s3-fleuve · 14 – 24 s · LA GRAND-MÈRE ET LE FLEUVE LOINTAIN, puis LE SANG DANS LES SILLONS.
 * A (14 – 18) : la statue de terre cuite chante au bord de l'eau, au crépuscule ; lent recul. Texte DOM 15,4 – 17,6.
 * B (18 – 24) : un champ labouré ; cinq coulées grenat avancent dans les sillons et passent sous l'objectif (raccord #141820). */
import * as FIG from "../kits/figures.js";
import { SEAM_GLITTER } from "./s2-allee.js";

const D = Math.PI / 180;
export const SEAM_NIGHT = "#141820";

export default {
  id: "s3-fleuve", start: 14, end: 24, transitionIn: { type: "cut" },

  async build(ctx) {
    const { THREE, ease, at } = ctx;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(24, ctx.aspect, 0.1, 900);
    const az = 14 * D, el = 5 * D;
    const sunDir = [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)];

    const sky = ctx.sky({ top: "#2F3A4C", horizon: "#DDA57C", bottom: "#3A4656", sunDir, sunColor: "#FFB877", sunSize: 0.03, sunGlow: 0.8, sunIntensity: 12, exponent: 0.5 });
    scene.add(sky);
    scene.environment = ctx.envFromSky(sky);
    scene.environmentIntensity = 0.6;
    scene.fog = new THREE.FogExp2("#C99870", 0.008);
    ctx.lightRig(scene, {
      center: [0, 2, 0],
      key: { color: "#FFB877", intensity: 2.6, dir: sunDir, shadow: true, shadowSize: 2048, shadowBox: 8, shadowFar: 90 },
      rim: { color: "#9DB4D6", intensity: 0.45, dir: [-0.8, 0.45, -0.3] },
      fill: { color: "#7F8CA6", intensity: 0.5, dir: [0.5, 0.35, 0.8] },
      hemi: { sky: "#6E7F93", ground: "#7B3A22", intensity: 0.6 },
    });

    /* ---- A : la berge, l'eau, la grand-mère ---- */
    const fig = FIG.grandmother(ctx, { height: 4 });
    scene.add(fig.mesh);
    const edge = fig.anchors.feetWaterline[2] + 0.25;
    const heightFn = (x, z) => {
      const e = edge + ctx.noise.fbm2(x * 0.12, 3.1, 3) * 1.1;
      return -1.5 * ease.smoothstep(0, 3.2, z - e) + ctx.noise.fbm2(x * 0.3, z * 0.3, 3) * 0.06 + (ctx.noise.fbm2(x * 0.02 + 5, z * 0.02, 3) * 0.5 + 0.5) * 4 * ease.smoothstep(30, 90, -z);
    };
    const bank = ctx.ground({ size: 240, segments: 160, heightFn, material: ctx.mat.laterite({ repeat: 30 }) });
    const waterMat = ctx.mat.water({ color: "#3A4656", roughness: 0.1, repeat: 60, ripple: 0.3 });
    const water = new THREE.Mesh(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), waterMat);
    water.position.set(0, -0.4, 60);
    water.receiveShadow = true;
    const grassA = ctx.grass({
      count: 5000, area: [26, 9], center: [0, -3.2], heightRange: [0.4, 0.9], width: 0.05, colorBase: "#4A3A1C", colorTip: "#A8843E",
      wind: { dir: [1, 0.2], strength: 0.16, speed: 1.0, gust: 0.3, lean: 0.25 }, seed: 21, heightFn, sortFrom: [12, 22],
      exclude: (x, z) => Math.hypot(x, z) < 2.6,
    });
    const partA = new THREE.Group();
    partA.add(bank, water, grassA);
    scene.add(partA);

    /* ---- B : le champ labouré (à x = 300), cinq coulées ---- */
    const X0 = 300, PITCH = 1.15;
    const furrow = (x, z) => -0.17 * Math.cos(((x - X0) / PITCH) * 2 * Math.PI) + 0.035 * ctx.noise.fbm2(x * 0.7, z * 0.35, 3);
    const WET = [[0, "#2E140C"], [0.4, "#4E2213"], [0.75, "#6E321C"], [1, "#935033"]];
    const field = ctx.ground({ size: [70, 170], segments: [420, 120], heightFn: (x, z) => furrow(x + X0, z - 55), material: ctx.mat.laterite({ stops: WET, repeat: [22, 52], roughness: 0.9 }) });
    field.position.set(X0, 0, -55);
    const blood = new THREE.MeshStandardMaterial({ color: "#3A070B", roughness: 0.12, metalness: 0, emissive: "#5A0E12", emissiveIntensity: 0.22, envMapIntensity: 1.4 });
    const flows = [];
    const FAR = -78;
    [-2, -1, 0, 1, 2].forEach((k, i) => {
      const x = X0 + k * PITCH;
      const g = new THREE.Group();
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5), blood);
      const head = new THREE.Mesh(new THREE.CircleGeometry(0.23, 20).rotateX(-Math.PI / 2), blood);
      g.add(strip, head);
      g.position.set(x, -0.105, FAR);
      flows.push({ g, strip, head, speed: [15.5, 17.5, 16.4, 18.6, 15.0][i], t0: 4.05 + [0.5, 0.05, 0.3, 0.0, 0.42][i] });
      scene.add(g);
    });
    const partB = new THREE.Group();
    partB.add(field);
    scene.add(partB);

    const keysA = [
      { t: 0, pos: [8.6, 0.85, 15.5], target: [0, 2.3, 0], fov: 24 },
      { t: 4.0, pos: [13.6, 1.3, 24.5], target: [0, 1.9, 0], fov: 24 },
    ];
    const keysB = [
      { t: 4.0, pos: [X0 + 0.1, 1.5, 12], target: [X0, 0.1, -34], fov: 36 },
      { t: 8.2, pos: [X0 + 0.3, 0.95, 7.5], target: [X0, -0.1, -16], fov: 40 },
      { t: 10, pos: [X0 + 0.32, 0.62, 6.4], target: [X0 + 0.1, -0.2, 1.5], fov: 44, ease: "inCubic" },
    ];

    return {
      scene, camera,
      update(t) {
        const B = t >= 4;
        partA.visible = !B; fig.mesh.visible = !B; partB.visible = B;
        ctx.fly(camera, B ? keysB : keysA, t, { drift: 0.02, seed: B ? 9 : 6 });
        waterMat.userData.setTime(t); grassA.setTime(t);
        for (const f of flows) {
          const len = Math.max(0.001, (t - f.t0) * f.speed);
          f.g.visible = B && t > f.t0;
          f.strip.scale.z = len;
          f.head.position.z = len;
        }
      },
      look(t) {
        const inF = 1 - at(t, 0, 0.35, ease.outCubic), outF = at(t, 9.5, 9.96, ease.inCubic);
        if (t < 4) return { exposure: 1.0, contrast: 1.05, vignette: 0.26, bloom: { strength: 0.3 + 0.6 * inF, threshold: 1.1 }, fade: inF, fadeColor: SEAM_GLITTER,
          dof: { focus: camera.position.length(), range: 9, maxBlur: 6 } };
        return { exposure: 0.92, contrast: 1.08, saturation: 1.05, vignette: 0.3, bloom: { strength: 0.25, threshold: 1.1 }, fade: outF, fadeColor: SEAM_NIGHT };
      },
    };
  },
};
