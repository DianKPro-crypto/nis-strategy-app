/* s5-dos · 34 – 44 s · LE DOS. L'après-midi sur la route : la statue d'un porteur DEBOUT, en marche, ceint d'un pagne, le dos
 * ployé sous un bloc de basalte qu'il tient à deux mains ; la tête et la nuque se détachent sur le ciel (jamais à genoux,
 * jamais sans tête, jamais nu). Un seul plan, de profil, à contre-jour : lente avancée, texte DOM dans le ciel (34,3 – 38) ;
 * le soleil descend pendant tout le plan, la figure devient silhouette et l'ombre s'allonge ; raccord 44,0 s dans l'ombre.
 * Rien de sculpté ne bouge. */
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
    const NOON = (19 * Math.PI) / 180, LOW = (4 * Math.PI) / 180; // NOON : la hauteur du soleil à l'entrée du plan : déjà bas, la figure est à contre-jour dès la première image
    const noonSky = { top: "#B9B2A4", horizon: "#F6DFB4", bottom: "#B98A6A", sunDir: sunAt(NOON).toArray(), sunColor: "#FFE2B0", sunSize: 0.03, sunGlow: 0.4, sunIntensity: 10, exponent: 0.55 };
    const sky = ctx.sky(noonSky);
    scene.add(sky);
    /* un seul environnement (ciel d'entre-deux) pendant tout le plan : pas de saut de reflets sur le bronze */
    const envMid = ctx.envFromSky(ctx.sky({ top: "#6F7C8C", horizon: "#EFBD88", bottom: "#7A5236", sunDir: sunAt((14 * Math.PI) / 180).toArray(), sunColor: "#FFB872", sunSize: 0.03, sunGlow: 0.55, sunIntensity: 10, exponent: 0.5 }));
    scene.environment = envMid;
    scene.environmentIntensity = 0.5;
    scene.fog = new THREE.FogExp2("#E0CDB0", 0.006);
    const rig = ctx.lightRig(scene, {
      center: [0, 2, 0],
      key: { color: "#FFE2B0", intensity: 4.4, dir: sunAt(NOON).toArray(), shadow: true, shadowSize: 2048, shadowBox: 12, shadowFar: 130, normalBias: 0.03 },
      fill: { color: "#B5583A", intensity: 0.55, dir: [0.15, -1, 0.3] },
      hemi: { sky: "#CFCBBE", ground: "#B5583A", intensity: 0.5 },
    });
    const C = (h) => new THREE.Color(h);
    const col = { keyA: C("#FFE2B0"), keyB: C("#FF8F42"), topA: C("#B9B2A4"), topB: C("#3A465C"), horA: C("#F4DFB6"), horB: C("#E9A066"), fogA: C("#E0CDB0"), fogB: C("#C98A5A") };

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
    /* l'arête basse de la face avant du bloc : c'est là que les mains tiennent la pierre */
    const Eg = [W0[0] + Tn[0] * (0.74 + 0.85) + Nn[0] * (0.82 - 0.55), W0[1] + Tn[1] * (0.74 + 0.85) + Nn[1] * (0.82 - 0.55)];
    /* les bras restent dans le plan du profil (aucune extrémité ronde tournée vers l'objectif) : le bras monte vers l'avant,
     * le coude au-dessus de la tête basse, l'avant-bras revient à la pierre, la main en moufle à plat sur la face du bloc */
    const Hd = [Eg[0] + Tn[0] * 0.045 + Nn[0] * 0.36, Eg[1] + Tn[1] * 0.045 + Nn[1] * 0.36], El = [1.24, 3.1];
    const arm = (zz) => [
      { type: "limb", a: [Sh[0] - 0.02, Sh[1] - 0.02, zz * 0.5], b: [El[0], El[1], zz * 0.6], ra: 0.19, rb: 0.15, blend: 0.14 },
      { type: "limb", a: [El[0], El[1], zz * 0.6], b: [Hd[0] + Nn[0] * -0.14, Hd[1] + Nn[1] * -0.14, zz * 0.58], ra: 0.15, rb: 0.11, blend: 0.12 },
      { type: "box", c: [Hd[0], Hd[1], zz * 0.58], half: [0.105, 0.17, 0.05], round: 0.045, axes: { y: Nn, x: [0, 0, 1] }, taper: [0.82, 1], blend: 0.06 },
    ];
    /* le pagne : un pan drapé de la taille à mi-cuisse, tendu par le pas ; ceinture roulée, nœud et pan qui tombe sur la hanche */
    const pagne = [
      { type: "box", c: [0.1, 1.64, 0], half: [0.6, 0.37, 0.55], round: 0.07, taper: [0.68, 0.88], blend: 0.05 },
      { type: "box", c: [0.03, 2.01, 0], half: [0.43, 0.055, 0.5], round: 0.05, blend: 0.03 },
      { type: "ellipsoid", c: [-0.1, 2.0, 0.5], r: [0.11, 0.09, 0.09], blend: 0.04 },
      { type: "box", c: [-0.17, 1.56, 0.56], half: [0.13, 0.42, 0.045], round: 0.04, axes: { y: [0.16, 1, 0], x: [1, 0, 0] }, taper: [0.7, 1], blend: 0.04 },
    ];
    const parts = [
      { type: "box", c: [-0.1, 0.035, 0], half: [1.45, 0.06, 0.62], round: 0.03, blend: 0.03 },                                      // la terrasse de bronze
      ...leg([0.07, 1.9], [0.62, 1.12], [0.55, 0.2], 0.23), ...leg([-0.03, 1.9], [-0.42, 1.08], [-0.98, 0.2], -0.23),
      ...pagne,
      { type: "box", c: [(W0[0] + Sh[0]) / 2, (W0[1] + Sh[1]) / 2, 0], half: [0.47, 0.68, 0.25], round: 0.2, axes: { y: Tn, x: [0, 0, 1] }, taper: [1.16, 1], blend: 0.18 },
      { type: "ellipsoid", c: [Sh[0] - 0.03, Sh[1], 0.5], r: [0.2, 0.19, 0.19], blend: 0.12 }, { type: "ellipsoid", c: [Sh[0] - 0.03, Sh[1], -0.5], r: [0.2, 0.19, 0.19], blend: 0.12 },
      { type: "limb", a: [Sh[0] + 0.02, Sh[1] - 0.03, 0], b: [1.33, 2.68, 0], ra: 0.14, rb: 0.13, blend: 0.1 },                        // la nuque
      /* la tête, plus basse que les épaules, de profil : le crâne, puis le front, le nez, la mâchoire (le visage regarde la route) */
      { type: "ellipsoid", c: [1.42, 2.63, 0], r: [0.225, 0.3, 0.215], rot: [0, 0, -1.12], blend: 0.06 },
      { type: "ellipsoid", c: [1.505, 2.415, 0], r: [0.085, 0.1, 0.05], rot: [0, 0, -1.12], blend: 0.05 },
      { type: "ellipsoid", c: [1.3, 2.43, 0], r: [0.11, 0.1, 0.13], blend: 0.08 },
      ...arm(1), ...arm(-1),
    ];
    const geo = FIG.sculpt(ctx, {
      key: "porteur-debout-4", parts, seed: 23, floor: 0, blend: 0.1, cell: 0.03, maxTris: 64000,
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
        const k = at(t, 0.4, 9.6, ease.inOutSine);
        sun.copy(sunAt(ease.lerp(NOON, LOW, k)));
        const u = sky.material.uniforms;
        u.uSunDir.value.copy(sun);
        u.uTop.value.lerpColors(col.topA, col.topB, k);
        u.uHorizon.value.lerpColors(col.horA, col.horB, k);
        u.uSunColor.value.lerpColors(col.keyA, col.keyB, k);
        u.uSunGlow.value = ease.lerp(0.4, 0.7, k);
        rig.key.position.copy(rig.key.target.position).addScaledVector(sun, 40);
        rig.key.color.lerpColors(col.keyA, col.keyB, k);
        rig.key.intensity = ease.lerp(4.4, 2.4, k);
        rig.hemi.intensity = ease.lerp(0.5, 0.3, k);
        rig.fill.intensity = ease.lerp(0.55, 0.2, k);
        scene.environmentIntensity = ease.lerp(0.5, 0.36, k);
        scene.fog.color.lerpColors(col.fogA, col.fogB, k);
      },
      look(t) {
        const inF = 1 - at(t, 0, 0.35, ease.outCubic), outF = at(t, 9.45, 9.96, ease.inCubic);
        const k = at(t, 0.4, 9.6, ease.inOutSine);
        return {
          exposure: ease.lerp(0.9, 0.8, k), contrast: 1.07, vignette: 0.22, bloom: { strength: 0.2 + 0.7 * inF + 0.25 * k, threshold: 1.1 },
          warp: { haze: 0.0028 * (1 - k), hazeFreq: 150, hazeSpeed: 5, band: [0.04, 0.3], smear: 0 },
          fade: Math.max(inF, outF), fadeColor: outF > 0 ? SEAM_SHADOW : SEAM_NOON,
        };
      },
    };
  },
};
