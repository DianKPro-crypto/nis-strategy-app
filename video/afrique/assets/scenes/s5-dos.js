/* s5-dos · 34 – 44 s · LE DOS. Midi sur la route : un porteur de bronze ployé sous un bloc de basalte, vu de profil.
 * A (34 – 38) : plan large, texte DOM sur le bloc sombre. B (38 – 41,5) : la caméra rase les sept sillons d'ocre du dos.
 * C (41,5 – 44) : le soleil tombe, l'ombre s'allonge ; raccord 44,0 s dans l'ombre. */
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
    const noonSky = { top: "#8FA6BC", horizon: "#E6DCC6", bottom: "#B98A6A", sunDir: sunAt(NOON).toArray(), sunColor: "#FFF6E6", sunSize: 0.03, sunGlow: 0.25, sunIntensity: 10, exponent: 0.6 };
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
      hemi: { sky: "#AFC0CF", ground: "#B5583A", intensity: 0.75 },
    });
    const C = (h) => new THREE.Color(h);
    const col = { keyA: C("#FFF6E6"), keyB: C("#FF8F42"), topA: C("#8FA6BC"), topB: C("#3A465C"), horA: C("#E6DCC6"), horB: C("#E9A066"), fogA: C("#E0CDB0"), fogB: C("#C98A5A") };

    const heightFn = (x, z) => ctx.noise.fbm2(x * 0.03, z * 0.03, 3) * 0.6 * ease.smoothstep(8, 26, Math.abs(z));
    scene.add(ctx.ground({ size: 700, segments: 96, heightFn, material: soil(ctx, { stops: ["#B98566", "#DDB393"], repeat: 260, seed: 12 }) }));
    const road = new THREE.Mesh(new THREE.PlaneGeometry(700, 11, 1, 1).rotateX(-Math.PI / 2), soil(ctx, { stops: ["#8E4226", "#B8623A"], repeat: [300, 5], seed: 31 }));
    road.position.y = 0.012;
    road.receiveShadow = true;
    scene.add(road);

    /* le porteur (face à +X : profil pour une caméra placée en +Z), le bloc, les cordes */
    const size = [4, 2.2, 1.6];
    const fig = FIG.porter(ctx, { height: 3.2, patina: 0.3, detail: 2 });
    fig.mesh.material.userData.setDust?.(0.25);
    scene.add(fig.mesh);
    const block = FIG.basaltBlock(ctx, { size });
    const seat = FIG.seatBlock(ctx, fig, { size });
    block.position.fromArray(seat.position);
    block.quaternion.fromArray(seat.quaternion);
    block.castShadow = true;
    const ropes = FIG.lashings(ctx, fig, { size, count: 4 });
    ropes.material = new THREE.MeshStandardMaterial({ color: "#8A6A3E", roughness: 0.95 });
    ropes.castShadow = true;
    scene.add(block, ropes);

    const A = fig.anchors, N = V(A.backTop.normal), T = V(A.backTop.tangent), sp = A.spine.map(V);
    const side = new THREE.Vector3(0, 0, 0.14);
    const b0 = sp[0].clone().addScaledVector(N, 0.56).addScaledVector(T, -0.75).add(side);
    const b1 = sp[4].clone().addScaledVector(N, 0.42).add(side);
    const keysA = [
      { t: 0, pos: [0.2, 1.6, 31], target: [-0.25, 2.75, 0], fov: 16.5 },
      { t: 4, pos: [0.7, 1.65, 28.6], target: [-0.25, 2.75, 0], fov: 16.5, ease: "linear" },
    ];
    const keysB = [
      { t: 4, pos: b0.toArray(), target: sp[4].toArray(), fov: 22 },
      { t: 7.5, pos: b1.toArray(), target: sp[8].clone().addScaledVector(N, -0.05).toArray(), fov: 22, ease: "inOutSine" },
    ];
    const keysC = [
      { t: 7.5, pos: [-2.2, 1.15, 35], target: [0.6, 2.3, 0], fov: 17 },
      { t: 10, pos: [-3.0, 1.15, 36.6], target: [0.6, 2.3, 0], fov: 17, ease: "linear" },
    ];
    const sun = new THREE.Vector3();

    return {
      scene, camera,
      update(t) {
        const B = t >= 4 && t < 7.5;
        block.visible = ropes.visible = !B;
        track(ctx, camera, t < 4 ? keysA : B ? keysB : keysC, t, { drift: B ? 0.006 : 0.02, seed: 12 });
        const k = at(t, 8.2, 9.75, ease.inOutSine);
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
        const k = at(t, 8.2, 9.75, ease.inOutSine);
        const B = t >= 4 && t < 7.5;
        return {
          exposure: ease.lerp(0.9, 0.8, k), contrast: 1.07, vignette: 0.22, bloom: { strength: 0.2 + 0.7 * inF + 0.25 * k, threshold: 1.1 },
          warp: B ? null : { haze: 0.0028 * (1 - k), hazeFreq: 150, hazeSpeed: 5, band: [0.04, 0.3], smear: 0 },
          dof: B ? { focus: 1.1, range: 0.7, maxBlur: 8 } : null,
          fade: Math.max(inF, outF), fadeColor: outF > 0 ? SEAM_SHADOW : SEAM_NOON,
        };
      },
    };
  },
};
