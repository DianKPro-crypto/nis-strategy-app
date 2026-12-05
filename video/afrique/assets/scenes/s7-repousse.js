/* s7-repousse · 58 – 64 s · IL REPOUSSE. L'arbre grandit sous nos yeux, en trois poussées (58,4 · 60,2 · 62,0 s).
 * 0 – 3,4 : hélice au pied du tronc, le regard vers la cime. 3,4 – 4,6 : recul jusqu'au cadre large de la scène 6.
 * 4,6 – 6 : l'affiche « avant / après ». Raccord 64,0 s : une feuille passe devant l'objectif (#7FA24A). */
import { world } from "./_arbre.js";
import { SEAM_BARK } from "./s6-arbre.js";
import { track } from "../kits/cam.js";

export const SEAM_LEAF = "#7FA24A";

export default {
  id: "s7-repousse", start: 58, end: 64, transitionIn: { type: "cut" },

  async build(ctx) {
    const { THREE, ease, at } = ctx;
    const W = world(ctx, { gusts: [{ t0: -14, speed: 9, strength: 0.6, width: 3 }, { t0: -9, speed: 8, strength: 0.8, width: 3 }, { t0: 3.3, speed: 11, strength: 0.7, width: 3 }] });
    const { scene, camera, T, F, P, heightFn, baseY, heroTarget } = W;
    const surge = (t, t0, t1) => ease.clamp(ease.spring(Math.max(0, t - t0) * (1.2 / (t1 - t0)), { damping: 5.5, frequency: 1.15 }), 0, 1.06);
    const growth = (t) => 0.55 + 0.17 * surge(t, 0.4, 1.6) + 0.14 * surge(t, 2.2, 3.2) + 0.14 * surge(t, 4.0, 4.8);
    const wide = new THREE.Vector3(0, heightFn(0, 33) + 1.6, 33);
    const wideT = heroTarget(wide);
    // 0 – 2 s : contre-plongée à 9 m, l'arbre pousse hors du cadre ; 2 – 3,4 s : recul jusqu'au cadre large ; puis l'affiche
    const keys = [
      { t: 0, pos: [1.5, baseY + 0.9, 9], target: [0, baseY + 3.9, 0], fov: 34 },
      { t: 2.0, pos: [1.25, baseY + 1.0, 11.5], target: [0, baseY + 4.5, 0], fov: 34, ease: "inOutSine" },
      { t: 3.5, pos: wide.toArray(), target: wideT.toArray(), fov: 15, ease: "inOutCubic" },
      { t: 6, pos: [0, wide.y, wide.z + 0.8], target: wideT.toArray(), fov: 15, ease: "linear" },
    ];

    return {
      scene, camera,
      update(t) {
        const G = Math.min(1, growth(t));
        T.setGrowth(G);
        T.setGust({ t0: 3.3, strength: 0.75, dir: [0.3, -1] });
        T.setTime(t); F.setTime(t); P.setTime(t);
        track(ctx, camera, keys, t, { drift: 0.012, seed: 31 });
      },
      look(t) {
        const inF = 1 - at(t, 0, 0.3, ease.outCubic), outF = at(t, 5.7, 5.96, ease.inCubic);
        const k = at(t, 2.0, 3.5, ease.inOutCubic);
        const focus = camera.position.length();
        return {
          exposure: 0.92, contrast: 1.06, saturation: 1.08, vignette: 0.24, bloom: { strength: 0.42, threshold: 1.05 },
          dof: { focus, range: ease.lerp(5, 16, k), maxBlur: 7 },
          fade: Math.max(inF, outF), fadeColor: outF > 0 ? SEAM_LEAF : SEAM_BARK,
        };
      },
    };
  },
};
