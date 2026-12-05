/* Le monde de l'arbre (s6, s7) : terre pâle, jeune arbre sur sa vieille souche, champ de fleurs blanches et fanées, aube.
 * world(ctx, { gusts }) -> { scene, camera, T, F, P, heightFn, baseY, sunDir, heroCam, heroTarget(G), rig } */
import { tree, flowerField, petals } from "../kits/tree.js";
import { soil } from "./../kits/soil.js";

export const DAWN = { top: "#5D6F87", horizon: "#F0C38C", bottom: "#C9A57C", sunColor: "#FFC680", sunSize: 0.011, sunGlow: 0.55, exponent: 0.5 };

export function world(ctx, { gusts = [], petalCount = 600, flowers = true, keepOut = null } = {}) {
  const { THREE, ease } = ctx;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(15, ctx.aspect, 0.2, 900);
  const heightFn = (x, z) => {
    const d = Math.hypot(x, z);
    return 0.45 * Math.exp(-(d * d) / (2.4 * 2.4)) + 0.1 * ctx.noise.fbm2(x * 0.035 + 7, z * 0.035, 2) * ease.smoothstep(9, 30, d);
  };
  const PALE = [[0, "#7E6147"], [0.35, "#A07F5E"], [0.65, "#B99672"], [1, "#D0B08A"]];
  const nearGround = ctx.ground({ size: [44, 104], segments: [88, 208], heightFn: (x, z) => heightFn(x, z + 6), material: soil(ctx, { stops: ["#806448", "#98795B"], repeat: [64, 152], seed: 41, scale: 16, normal: 0.5 }) });
  nearGround.position.z = 6;
  // le sol lointain passe nettement SOUS le sol proche : son maillage grossier ne doit jamais le traverser
  const farGround = ctx.ground({ size: 1400, segments: 70, heightFn: (x, z) => heightFn(x, z) - 0.4, material: ctx.mat.laterite({ stops: PALE, repeat: 350 }) });
  scene.add(nearGround, farGround);

  const T = tree(ctx, { seed: 7, fullHeight: 10.5, radial: 16, leaves: 9000, stump: true });
  const baseY = heightFn(0, 0) - 0.03;
  T.group.position.set(0, baseY, 0);
  scene.add(T.group);

  const heroCam = new THREE.Vector3(0, heightFn(0, 38) + 1.6, 38);
  const c55 = T.bounds.crownAt(0.55).center;
  const sunDir = new THREE.Vector3(c55[0], baseY + c55[1] + 0.2, c55[2]).sub(heroCam).normalize(); // le soleil derrière la couronne
  const sky = ctx.sky({ ...DAWN, sunDir });
  scene.add(sky);
  scene.environment = ctx.envFromSky(sky);
  scene.environmentIntensity = 0.55;
  scene.fog = new THREE.FogExp2("#E2B98A", 0.01);
  const crown = T.bounds.crownAt(1);
  const rig = ctx.lightRig(scene, {
    center: [0, baseY + crown.center[1] - 1.4, 0],
    key: { color: "#FFC680", intensity: 3.4, dir: sunDir, shadow: true, shadowSize: 2048, shadowBox: Math.max(crown.radius[0], crown.radius[1]) + 1.8, shadowFar: 110, distance: 50 },
    fill: { color: "#7E8FA6", intensity: 0.6, dir: [-0.35, 0.45, 0.85] },
    hemi: { sky: "#B9C3D2", ground: "#A07F5E", intensity: 0.7 },
  });
  T.setSun(sunDir, "#FFC680", 3.4);

  const clearing = (x, z) => Math.hypot(x + 0.25, z - 0.05) < 2.5 + 0.45 * ctx.noise.simplex2(x * 0.8, z * 0.8) || (keepOut ? keepOut(x, z) : false);
  if (!flowers) return { scene, camera, T, F: null, P: null, heightFn, baseY, sunDir, heroCam, rig };
  const F = flowerField(ctx, {
    area: [60, 200], center: [0, -60], far: 22000, near: 5000, nearPath: [[0, 27], [0, 2]], nearRadius: 2.7, taper: 45, sortFrom: [0, 38],
    density: (x, z) => (Math.abs(x) < 1.8 + (40 - z) * 0.105 ? 1 : 0),
    exclude: clearing, heightFn, seed: 3, source: [0, 0], gusts,
  });
  scene.add(F.group);
  F.setSun(sunDir, "#FFC680", 1.0); // contre-jour retenu : le champ reste calme derrière les cartons
  const P = petals(ctx, { field: F, count: petalCount, seed: 5, fallen: 460, fallenRing: [1.0, 3.3], exclude: keepOut }); // des pétales déjà tombés
  scene.add(P.mesh);
  P.setSun(sunDir, "#FFC680", 1.7);

  /** cible du cadre large : le pied de l'arbre à ~69 % de la hauteur (le tronc à 62 % quand G = 0,55) */
  const heroTarget = (camPos) => {
    const dist = Math.hypot(camPos.x, camPos.z);
    const below = Math.atan((370 / 960) * Math.tan((7.5 * Math.PI) / 180)), baseElev = Math.atan((baseY - camPos.y) / dist);
    return new THREE.Vector3(0, camPos.y + dist * Math.tan(baseElev + below), 0);
  };
  return { scene, camera, T, F, P, heightFn, baseY, sunDir, heroCam, heroTarget, rig };
}
