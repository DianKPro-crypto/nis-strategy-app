/* s5-dos · 34 – 44 s · LE DOS. Midi sur la route : la statue d'un porteur DEBOUT, en marche, le dos ployé sous un bloc
 * de basalte qu'il tient à deux mains ; la tête et la nuque se détachent sur le ciel (jamais à genoux, jamais sans tête).
 * Un seul plan, de profil : lente avancée (34 – 41,4), texte DOM dans le ciel (34,3 – 38) ; puis le soleil tombe et
 * l'ombre s'allonge (41,2 – 43,7) ; raccord 44,0 s dans l'ombre. Rien de sculpté ne bouge. */
import * as FIG from "../kits/figures.js";
import { track } from "../kits/cam.js";
import { SEAM_NOON } from "./s4-mur.js";
import { soil } from "../kits/soil.js";

export const SEAM_SHADOW = "#15100C";

export default {
  id: "s5-dos", start: 34, end: 44, transitionIn: { type: "cut" },

  async build(ctx) {
    const { THREE, ease, at } = ctx;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(15, ctx.aspect, 0.1, 900);
    const V = (a) => new THREE.Vector3(...a);

    const sunAt = (el) => new THREE.Vector3(-0.9 * Math.cos(el), Math.sin(el), -0.43 * Math.cos(el)).normalize();
    const NOON = (84 * Math.PI) / 180, LOW = (5 * Math.PI) / 180;
    const noonSky = { top: "#B7B3A6", horizon: "#F1E5CC", bottom: "#B98A6A", sunDir: sunAt(NOON).toArray(), sunColor: "#FFF6E6", sunSize: 0.03, sunGlow: 0.25, sunIntensity: 10, exponent: 0.6 };
    const sky = ctx.sky(noonSky);
    scene.add(sky);
    const envNoon = ctx.envFromSky(sky);
    const envDusk = ctx.envFromSky(ctx.sky({ top: "#3A465C", horizon: "#E9A066", bottom: "#5A3A26", sunDir: sunAt(LOW).toArray(), sunColor: "#FF9A4A", sunSize: 0.03, sunGlow: 0.7, sunIntensity: 10, exponent: 0.5 }));
    scene.environment = envNoon;
    scene.environmentIntensity = 0.55;
    scene.fog = new THREE.FogExp2("#E0CDB0", 0.006);
    const rig = ctx.lightRig(scene, {
      center: [0, 2, 0],
      key: { color: "#FFF6E6", intensity: 5.0, dir: sunAt(NOON).toArray(), shadow: true, shadowSize: 2048, shadowBox: 9, shadowFar: 110, normalBias: 0.03 },
      fill: { color: "#B5583A", intensity: 0.7, dir: [0.15, -1, 0.3] },
      hemi: { sky: "#CFCBBE", ground: "#B5583A", intensity: 0.75 },
    });
    const C = (h) => new THREE.Color(h);
    const col = { keyA: C("#FFF6E6"), keyB: C("#FF8F42"), topA: C("#B7B3A6"), topB: C("#3A465C"), horA: C("#F1E5CC"), horB: C("#E9A066"), fogA: C("#E0CDB0"), fogB: C("#C98A5A") };

    const heightFn = (x, z) => ctx.noise.fbm2(x * 0.03, z * 0.03, 3) * 0.6 * ease.smoothstep(8, 26, Math.abs(z));
    scene.add(ctx.ground({ size: 700, segments: 96, heightFn, material: soil(ctx, { stops: ["#B98566", "#DDB393"], repeat: 260, seed: 12 }) }));
    const road = new THREE.Mesh(new THREE.PlaneGeometry(700, 11, 1, 1).rotateX(-Math.PI / 2), soil(ctx, { stops: ["#8E4226", "#B8623A"], repeat: [300, 5], seed: 31 }));
    road.position.y = 0.012;
    road.receiveShadow = true;
    scene.add(road);

    /* le porteur : debout, un pas en avant (vers +X), le buste ployé à 52°, la tête basse en avant du bloc, les deux mains à la pierre */
    const Tn = [0.788, 0.616, 0], Nn = [-0.616, 0.788, 0];           // axe du buste, normale du dos
    const W0 = [0.02, 2.0, 0], Sh = [0.966, 2.739, 0];               // taille, ligne d'épaules
    const leg = (a, k, f, zz) => [
      { type: "limb", a: [a[0], a[1], zz], b: [k[0], k[1], zz], ra: 0.27, rb: 0.2, blend: 0.14 },
      { type: "limb", a: [k[0], k[1], zz], b: [f[0], f[1], zz], ra: 0.19, rb: 0.13, blend: 0.1 },
      { type: "ellipsoid", c: [f[0] + 0.17, 0.1, zz], r: [0.31, 0.11, 0.15], blend: 0.08 },
    ];
    const arm = (zz) => [
      { type: "limb", a: [Sh[0] - 0.02, Sh[1] - 0.02, zz * 0.5], b: [1.0, 2.99, zz * 0.86], ra: 0.17, rb: 0.14, blend: 0.12 },
      { type: "limb", a: [1.0, 2.99, zz * 0.86], b: [1.1, 3.22, zz * 0.62], ra: 0.14, rb: 0.12, blend: 0.1 },
      { type: "ellipsoid", c: [1.12, 3.25, zz * 0.6], r: [0.15, 0.12, 0.13], blend: 0.08 },
    ];
    const parts = [
      { type: "box", c: [-0.1, 0.035, 0], half: [1.45, 0.06, 0.62], round: 0.03, blend: 0.03 },                                      // la terrasse de bronze
      ...leg([0.07, 1.9], [0.62, 1.12], [0.55, 0.2], 0.23), ...leg([-0.03, 1.9], [-0.42, 1.08], [-0.98, 0.2], -0.23),
      { type: "ellipsoid", c: [0.02, 1.72, 0], r: [0.4, 0.46, 0.47], blend: 0.2 },                                                  // le pagne
      { type: "box", c: [(W0[0] + Sh[0]) / 2, (W0[1] + Sh[1]) / 2, 0], half: [0.47, 0.68, 0.25], round: 0.2, axes: { y: Tn, x: [0, 0, 1] }, taper: [1.16, 1], blend: 0.18 },
      { type: "ellipsoid", c: [Sh[0] - 0.03, Sh[1], 0.5], r: [0.22, 0.2, 0.2], blend: 0.12 }, { type: "ellipsoid", c: [Sh[0] - 0.03, Sh[1], -0.5], r: [0.22, 0.2, 0.2], blend: 0.12 },
      { type: "limb", a: [Sh[0] + 0.02, Sh[1] - 0.02, 0], b: [1.3, 2.75, 0], ra: 0.14, rb: 0.13, blend: 0.1 },                        // la nuque
      { type: "ellipsoid", c: [1.38, 2.72, 0], r: [0.225, 0.3, 0.215], rot: [0, 0, -1.12], blend: 0.06 },                            // la tête, basse, de profil
      ...arm(1), ...arm(-1),
    ];
    const geo = FIG.sculpt(ctx, {
      key: "porteur-debout-2", parts, seed: 23, floor: 0, blend: 0.1, cell: 0.03, maxTris: 64000,
      facets: { strength: 0.7, size: 0.25, stretch: [1.5, 1, 1], maxDev: 0.024, soft: 0.06, lumps: 0.005, lumpScale: 6 },
    });
    const PH = 0.42; // socle de pierre, comme dans l'allée
    const fig = new THREE.Mesh(geo, FIG.bronze(ctx, { patina: 0.04, dust: 0.4 }));
    fig.position.y = PH; fig.castShadow = fig.receiveShadow = true;
    const plinth = FIG.plinth(ctx, { w: 3.3, h: PH, d: 1.7 }); plinth.position.x = -0.1;
    const size = [1.7, 1.1, 1.45];
    const block = FIG.basaltBlock(ctx, { size });
    const bc = [W0[0] + Tn[0] * 0.74 + Nn[0] * 0.82, W0[1] + Tn[1] * 0.74 + Nn[1] * 0.82];
    block.position.set(bc[0], bc[1] + PH, 0); block.rotation.z = Math.atan2(Tn[1], Tn[0]);
    block.castShadow = true;
    scene.add(fig, plinth, block);
    const dust = ctx.dust({ count: 260, box: { min: [-9, 0.2, -6], max: [9, 7, 9] }, size: 0.05, color: "#FFF1D6", speed: 0.25, seed: 5, opacity: 0.45 });
    scene.add(dust);

    const az = (deg, dist, y) => [Math.sin(deg * Math.PI / 180) * dist, y, Math.cos(deg * Math.PI / 180) * dist];
    /* un seul plan : lente avancée de profil (la silhouette se lit : un homme, une pierre), puis le soleil tombe */
    const keys = [
      { t: 0, pos: az(13, 34, 1.4), target: [0.3, 3.35, 0], fov: 15 },
      { t: 7.4, pos: az(6, 22.5, 1.3), target: [0.35, 3.1, 0], fov: 15, ease: "inOutSine" },
      { t: 10, pos: az(3.5, 21.2, 1.3), target: [0.35, 3.05, 0], fov: 15, ease: "linear" },
    ];
    const sun = new THREE.Vector3();

    return {
      scene, camera,
      update(t) {
        track(ctx, camera, keys, t, { drift: 0.015, seed: 12 });
        dust.setTime?.(t);
        const k = at(t, 7.2, 9.7, ease.inOutSine);
        sun.copy(sunAt(ease.lerp(NOON, LOW, k)));
        const u = sky.material.uniforms;
        u.uSunDir.value.copy(sun);
        u.uTop.value.lerpColors(col.topA, col.topB, k);
        u.uHorizon.value.lerpColors(col.horA, col.horB, k);
        u.uSunColor.value.lerpColors(col.keyA, col.keyB, k);
        u.uSunGlow.value = ease.lerp(0.25, 0.7, k);
        rig.key.position.copy(rig.key.target.position).addScaledVector(sun, 40);
        rig.key.color.lerpColors(col.keyA, col.keyB, k);
        rig.key.intensity = ease.lerp(5.0, 2.4, k);
        rig.hemi.intensity = ease.lerp(0.75, 0.3, k);
        rig.fill.intensity = ease.lerp(0.7, 0.2, k);
        scene.environment = k < 0.5 ? envNoon : envDusk;
        scene.fog.color.lerpColors(col.fogA, col.fogB, k);
      },
      look(t) {
        const inF = 1 - at(t, 0, 0.35, ease.outCubic), outF = at(t, 9.45, 9.96, ease.inCubic);
        const k = at(t, 7.2, 9.7, ease.inOutSine);
        return {
          exposure: ease.lerp(0.9, 0.8, k), contrast: 1.07, vignette: 0.22, bloom: { strength: 0.2 + 0.7 * inF + 0.25 * k, threshold: 1.1 },
          warp: { haze: 0.0028 * (1 - k), hazeFreq: 150, hazeSpeed: 5, band: [0.04, 0.3], smear: 0 },
          fade: Math.max(inF, outF), fadeColor: outF > 0 ? SEAM_SHADOW : SEAM_NOON,
        };
      },
    };
  },
};
