/* s2-allee · 4 – 14 s · L'ALLÉE DES GUERRIERS. Huit colosses de bronze en contre-jour du soir.
 * On remonte l'allée, on s'élève jusqu'à l'épaule du premier (le soleil affleure à 9,6 s, le vert-de-gris fleurit),
 * puis on passe au-dessus vers le fleuve qui scintille (raccord 14,0 s dans l'éclat #FFE2A8). */
import * as FIG from "../kits/figures.js";
import { SEAM_BRONZE } from "./s1-seuil.js";
import { track } from "../kits/cam.js";

const D = Math.PI / 180;
export const SEAM_GLITTER = "#FFE2A8";

export default {
  id: "s2-allee", start: 4, end: 14, transitionIn: { type: "cut" },

  async build(ctx) {
    const { THREE, ease, at } = ctx;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(22, ctx.aspect, 0.1, 900);
    const PH = 1.1, az = -8 * D, el = 16 * D;
    const sunDir = [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)];

    const sky = ctx.sky({ top: "#55657A", horizon: "#E9C58E", bottom: "#6B4A2E", sunDir, sunColor: "#FFC98A", sunSize: 0.03, sunGlow: 0.75, sunIntensity: 14, exponent: 0.5 });
    scene.add(sky);
    scene.environment = ctx.envFromSky(sky);
    scene.environmentIntensity = 0.55;
    scene.fog = new THREE.FogExp2("#D9A56B", 0.0085);
    ctx.lightRig(scene, {
      center: [0, 3, 6],
      key: { color: "#FFC98A", intensity: 3.3, dir: sunDir, shadow: true, shadowSize: 2048, shadowBox: 13, shadowFar: 110 },
      rim: { color: "#9DB4D6", intensity: 0.5, dir: [0.75, 0.4, -0.5] },
      fill: { color: "#E9C58E", intensity: 0.32, dir: [0.2, 0.25, 1] },
      hemi: { sky: "#6E7F93", ground: "#7B3A22", intensity: 0.5 },
    });

    const heightFn = (x, z) =>
      ctx.noise.fbm2(x * 0.05, z * 0.05, 3) * 0.35 * ease.smoothstep(5, 16, Math.abs(x))
      - 1.6 * ease.smoothstep(40, 54, -z) + 7 * ease.smoothstep(260, 380, -z) * (0.6 + 0.4 * ctx.noise.fbm2(x * 0.01, 3.3, 3));
    scene.add(ctx.ground({ size: 900, segments: 160, heightFn, material: ctx.mat.laterite({ repeat: 110 }) }));
    const waterMat = ctx.mat.water({ color: "#6A5A4A", roughness: 0.16, repeat: 90, ripple: 0.45 });
    const water = new THREE.Mesh(new THREE.PlaneGeometry(900, 520).rotateX(-Math.PI / 2), waterMat);
    water.position.set(0, -0.45, -300);
    scene.add(water);

    /* les huit colosses, deux rangs, tournés vers celui qui entre */
    const heroMat = FIG.bronze(ctx, { patina: 0.15 });
    const rowMat = FIG.bronze(ctx, { patina: 0.22 });
    const spots = [
      [-3.6, 8, 4.7, 0, "hero", false], [3.7, 8, 5.0, 1, "hero", true],
      [-3.7, -2, 5.2, 2, "far", false], [3.6, -2, 4.4, 0, "far", true],
      [-3.6, -12, 4.5, 1, "far", false], [3.7, -12, 4.9, 2, "far", true],
      [-3.7, -22, 4.8, 0, "far", false], [3.6, -22, 4.2, 1, "far", true],
    ];
    spots.forEach(([x, z, h, pose, lod, mirror], i) => {
      const w = FIG.warrior(ctx, { pose, height: h, lod, mirror, seed: 1 + i, material: i === 0 ? heroMat : rowMat });
      w.mesh.position.set(x, PH, z);
      const pl = FIG.plinth(ctx, { w: 2.7, h: PH, d: 2.3, seed: 2 + i });
      pl.position.set(x, 0, z);
      scene.add(w.mesh, pl);
    });

    const grass = ctx.grass({
      count: 16000, area: [20, 64], center: [0, 16], heightRange: [0.55, 1.1], width: 0.055, colorBase: "#7A5A22", colorTip: "#C9A24E",
      wind: { dir: [1, 0.3], strength: 0.2, speed: 1.1, gust: 0.3, lean: 0.3 }, seed: 11, heightFn, sortFrom: [-1, 30],
      exclude: (x, z) => Math.abs(x) < 1.25 + 0.25 * ctx.noise.simplex2(z * 0.2, 1.7) || spots.some(([sx, sz]) => Math.abs(x - sx) < 1.7 && Math.abs(z - sz) < 1.5),
    });
    scene.add(grass);
    const dust = ctx.dust({ count: 260, box: { min: [-6, 0.3, -6], max: [6, 7, 30] }, size: 0.045, color: "#FFE2B0", speed: 0.1, seed: 5, opacity: 0.55 });
    scene.add(dust);

    const C = [-3.6 - 0.47, PH + 3.9, 8 - 0.05]; // crête de l'épaule du premier colosse
    const P = [C[0] - sunDir[0] * 12, C[1] - sunDir[1] * 12, C[2] - sunDir[2] * 12]; // d'ici, le soleil affleure l'épaule
    const H = [-3.72, PH + 3.75, 8]; // haut du buste du premier colosse
    const keys = [
      { t: 0, pos: [0.5, 1.45, 47], target: [0, 3.7, 0], fov: 22 },
      { t: 5.6, pos: P, target: H, fov: 19, ease: "inOutSine" },
      { t: 7.7, pos: [P[0] + 0.5, 4.3, P[2] - 1.8], target: [-3.7, PH + 4.2, 8], fov: 17, ease: "inOutSine" },
      { t: 10, pos: [-0.5, 8.4, 5], target: [-1.2, 4.6, -90], fov: 26, ease: "inCubic" },
    ];
    const hero = new THREE.Vector3(-3.6, 4.5, 8);

    return {
      scene, camera,
      update(t) {
        track(ctx, camera, keys, t, { drift: 0.02, seed: 4 });
        grass.setTime(t); dust.setTime(t); waterMat.userData.setTime(t);
        heroMat.userData.setPatina(ease.lerp(0.15, 0.55, at(t, 5.15, 6.2, ease.inOutSine)));
      },
      look(t) {
        const focus = camera.position.distanceTo(hero);
        const inF = 1 - at(t, 0, 0.3, ease.outCubic), outF = at(t, 9.55, 9.96, ease.inCubic);
        return {
          exposure: 0.98, contrast: 1.06, vignette: 0.22, bloom: { strength: 0.4 + 0.6 * outF, threshold: 1.05 },
          dof: t > 3.2 && t < 8.2 ? { focus, range: focus * 0.5, maxBlur: 7 } : null,
          fade: Math.max(inF, outF), fadeColor: outF > 0 ? SEAM_GLITTER : SEAM_BRONZE,
        };
      },
    };
  },
};
