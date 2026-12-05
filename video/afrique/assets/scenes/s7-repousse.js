/* s7-repousse · 58 – 64 s · IL REPOUSSE. L'arbre grandit sous nos yeux, en trois poussées (58,5 · 60,2 · 61,9 s),
 * dans un cadre large presque fixe qui contient déjà l'arbre adulte : il double de taille à l'image.
 * Raccord 64,0 s : fondu dans le vert des feuilles (#5F7A3E). */
import { world } from "./_arbre.js";
import { SEAM_BARK } from "./s6-arbre.js";
import { track } from "../kits/cam.js";

export const SEAM_LEAF = "#5F7A3E"; // l'olive du feuillage (plus de vert citron)

export default {
  id: "s7-repousse", start: 58, end: 64, transitionIn: { type: "cut" },

  async build(ctx) {
    const { THREE, ease, at } = ctx;
    const W = world(ctx, { gusts: [{ t0: -14, speed: 9, strength: 0.6, width: 3 }, { t0: -9, speed: 8, strength: 0.8, width: 3 }, { t0: 3.3, speed: 11, strength: 0.7, width: 3 }] });
    const { scene, camera, T, F, P, heightFn, baseY } = W;
    const surge = (t, t0, t1) => ease.clamp(ease.spring(Math.max(0, t - t0) * (1.2 / (t1 - t0)), { damping: 5.5, frequency: 1.15 }), 0, 1.06);
    const growth = (t) => 0.55 + 0.15 * surge(t, 0.5, 1.7) + 0.15 * surge(t, 2.2, 3.4) + 0.15 * surge(t, 3.9, 5.0);
    /* un cadre large qui ne bouge presque pas : il contient l'arbre adulte dès la première image, le pied à 64 % de la hauteur.
     * L'arbre y passe de 28 % à 51 % de la hauteur du cadre : la repousse se lit sans aucune aide. */
    const FOV = 30;
    const cam = (z) => {
      const p = new THREE.Vector3(0, heightFn(0, z) + 1.6, z), dist = Math.hypot(p.x, p.z);
      const below = Math.atan(0.28 * Math.tan((FOV / 2) * (Math.PI / 180))), baseElev = Math.atan((baseY - p.y) / dist);
      return { pos: p.toArray(), target: [0, p.y + dist * Math.tan(baseElev + below), 0], fov: FOV };
    };
    const keys = [{ t: 0, ...cam(38.6) }, { t: 6, ...cam(37.4), ease: "linear" }];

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
        const focus = camera.position.length();
        return {
          exposure: 0.92, contrast: 1.06, saturation: 1.08, vignette: 0.24, bloom: { strength: 0.42, threshold: 1.05 },
          dof: { focus, range: 18, maxBlur: 6 },
          fade: Math.max(inF, outF), fadeColor: outF > 0 ? SEAM_LEAF : SEAM_BARK,
        };
      },
    };
  },
};
