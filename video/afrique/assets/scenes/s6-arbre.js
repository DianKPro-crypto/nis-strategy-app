/* s6-arbre · 44 – 58 s · L'ARBRE. Aube : un jeune arbre, splendidement seul au milieu de fleurs blanches et fanées.
 * 0 – 5 : on sort de l'ombre, la caméra se relève le long de l'ombre portée jusqu'à l'arbre (rafales à 47,0 et 48,6 s).
 * 5 – 10 : le cadre large, lente avancée. 10 – 14 : on marche vers le tronc ; raccord 58,0 s dans l'écorce. */
import { world } from "./_arbre.js";
import { track } from "../kits/cam.js";
import { SEAM_SHADOW } from "./s5-dos.js";

export const SEAM_BARK = "#1E150F";

export default {
  id: "s6-arbre", start: 44, end: 58, transitionIn: { type: "cut" },

  async build(ctx) {
    const { THREE, ease, at } = ctx;
    const gusts = [{ t0: 3.0, speed: 9, strength: 0.7, width: 3 }, { t0: 4.6, speed: 7, strength: 0.55, width: 3 }, { t0: 9.6, speed: 9, strength: 0.85, width: 3.2 }];
    const W = world(ctx, { gusts });
    const { scene, camera, T, F, P, heightFn, baseY, heroCam, heroTarget } = W;
    const G0 = 0.55;
    const yAt = (z, h) => heightFn(0, z) + h;
    const wideA = new THREE.Vector3(0, yAt(38, 1.6), 38), wideB = new THREE.Vector3(0, yAt(33, 1.6), 33);
    const tA = heroTarget(wideA), tB = heroTarget(wideB);
    const c = T.anchors.collar;
    const keys = [
      { t: 0, pos: [0.25, yAt(40.5, 0.62), 40.5], target: [0.1, yAt(34, 0.2), 34], fov: 24 },
      { t: 1.4, pos: [0.2, yAt(40, 0.7), 40], target: [0.05, yAt(30, 0.3), 30], fov: 24, ease: "inOutSine" },
      { t: 5.0, pos: wideA.toArray(), target: tA.toArray(), fov: 15, ease: "inOutSine" },
      { t: 10.0, pos: wideB.toArray(), target: tB.toArray(), fov: 15, ease: "linear" },
      { t: 13.95, pos: [0.12, baseY + 1.25, 1.15], target: [c[0], baseY + c[1] + 0.75, c[2]], fov: 26, ease: "inCubic" },
    ];
    const trunk = new THREE.Vector3(0, baseY + 2, 0);

    return {
      scene, camera,
      update(t) {
        track(ctx, camera, keys, t, { drift: 0.018, seed: 21 });
        T.setGrowth(G0);
        T.setGust(t < 8.5 ? { t0: 2.9, strength: 0.45, dir: [0.3, -1] } : { t0: 9.5, strength: 0.7, dir: [0.3, -1] });
        T.setTime(t); F.setTime(t); P.setTime(t);
      },
      look(t) {
        const inF = 1 - at(t, 0, 0.5, ease.outCubic), outF = at(t, 13.6, 13.96, ease.inCubic);
        const focus = camera.position.distanceTo(trunk);
        return {
          exposure: 0.9, contrast: 1.06, saturation: 1.06, vignette: 0.24, bloom: { strength: 0.42, threshold: 1.05 },
          dof: { focus, range: Math.max(1.2, focus * 0.42), maxBlur: 7 },
          fade: Math.max(inF, outF), fadeColor: outF > 0 ? SEAM_BARK : SEAM_SHADOW,
        };
      },
    };
  },
};
