/* =============================================================================
 *  TEST SCENE of the kit "tree.js" (the living things). Not part of the film.
 *
 *    node tools/bench.cjs 5 15 25 35 45 55 --manifest ./scenes/_test-tree.manifest.js --shot <dir> --n 2 --parts
 *
 *  One module, six set-ups chosen with params.shot (each lasts 10 s; the still is taken at its 5th second):
 *    T1  0-10   hero frame of s6: G = 0.55, 135 mm from 38 m, dawn, sun behind the crown   (the heaviest set-up)
 *    T2 10-20   same camera, G = 0.75
 *    T3 20-30   same camera, G = 1.0
 *    T4 30-40   s7 helix: 50 mm, 3 m from the trunk, 2.5 m up, looking up 25 degrees, G ~ 0.68, morning
 *    T5 40-50   in the field: 85 mm, 0.7 m above the ground, 12 m from the trunk, a gust front passing
 *    T6 50-60   the collar: old stump, root flare, young bark, 85 mm from 2.5 m
 *  It also shows how a scene author is expected to use the kit.
 * ========================================================================== */
import { tree, flowerField, petals, leaf } from "../kits/tree.js";

const DEG = Math.PI / 180;

export default {
  id: "test-tree",
  start: 0,
  end: 10,
  transitionIn: { type: "cut" },

  async build(ctx, params = {}) {
    const { THREE, ease } = ctx;
    const shot = params.shot || "T1";
    const wide = shot === "T1" || shot === "T2" || shot === "T3";
    const morning = shot === "T4";
    const G0 = params.G ?? { T1: 0.55, T2: 0.75, T3: 1.0, T4: 0.68, T5: 0.55, T6: 0.55 }[shot];

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(15, ctx.aspect, 0.2, 900);

    /* ---- ground: pale earth, a low mound under the tree (it lifts the stump above the flowers) ---- */
    const heightFn = (x, z) => {
      const d = Math.hypot(x, z);
      return 0.45 * Math.exp(-(d * d) / (2.4 * 2.4)) + 0.1 * ctx.noise.fbm2(x * 0.035 + 7, z * 0.035, 2) * ease.smoothstep(9, 30, d);
    };
    const PALE = [[0, "#7E6147"], [0.35, "#A07F5E"], [0.65, "#B99672"], [1, "#D0B08A"]];
    const nearGround = ctx.ground({ size: [44, 104], segments: [88, 208], heightFn: (x, z) => heightFn(x, z + 6), material: ctx.mat.laterite({ stops: PALE, repeat: [11, 26] }) });
    nearGround.position.z = 6;
    const farGround = ctx.ground({ size: 1400, segments: 70, heightFn: (x, z) => heightFn(x, z) - 0.08, material: ctx.mat.laterite({ stops: PALE, repeat: 350 }) });
    scene.add(nearGround, farGround);

    /* ---- the tree ---- */
    const tb0 = performance.now(); // measurement only (reported in the console), never used by the picture
    const T = tree(ctx, { seed: params.seed ?? 7, fullHeight: 10.5, radial: 16, leaves: params.leaves ?? 9000, stump: true });
    const treeMs = performance.now() - tb0;
    T.group.position.set(0, heightFn(0, 0) - 0.03, 0);
    scene.add(T.group);
    T.setGrowth(G0);
    const crown = T.bounds.crownAt(G0);
    const baseY = T.group.position.y;

    /* ---- camera ---- */
    let camPos, camTarget, fov, focus;
    if (wide) {
      const az = (params.az ?? 0) * DEG;
      camPos = new THREE.Vector3(38 * Math.sin(az), 0, 38 * Math.cos(az));
      camPos.y = heightFn(camPos.x, camPos.z) + 1.6;
      fov = 15;
      // tree base at y ~ 1330 px: the base sits 370 px under the centre of a 1920 px, 15 degree frame
      const below = Math.atan((370 / 960) * Math.tan(7.5 * DEG)), baseElev = Math.atan((baseY - camPos.y) / 38);
      camTarget = new THREE.Vector3(0, camPos.y + 38 * Math.tan(baseElev + below), 0);
      focus = 38;
    } else if (shot === "T4") {
      const az = -20 * DEG;
      camPos = new THREE.Vector3(3 * Math.sin(az), 0, 3 * Math.cos(az));
      camPos.y = heightFn(camPos.x, camPos.z) + 2.5;
      fov = 40;
      camTarget = new THREE.Vector3(0, camPos.y + 3 * Math.tan(25 * DEG), 0);
      focus = 3.2;
    } else if (shot === "T5") {
      camPos = new THREE.Vector3(1.2, 0, 12);
      camPos.y = heightFn(camPos.x, camPos.z) + 0.7;
      fov = 24;
      camTarget = new THREE.Vector3(0.2, 0.62, 0);
      focus = 3.4;
    } else {
      const c = T.anchors.collar;
      const dir = new THREE.Vector3(-0.22, 0.36, 0.9).normalize();
      camTarget = new THREE.Vector3(c[0] - 0.1, baseY + c[1] + 0.12, c[2]);
      camPos = camTarget.clone().addScaledVector(dir, 2.5);
      fov = 24;
      focus = 2.5;
    }
    camera.fov = fov;
    camera.position.copy(camPos);
    camera.lookAt(camTarget);
    camera.updateProjectionMatrix();

    /* ---- sky, sun, fog, lights ---- */
    let sunDir, keyColor, keyInt, skyOpts, fogDensity, shadowCenter, shadowBox;
    if (morning) {
      const el = 16 * DEG, az = 70 * DEG; // from the right of the lens, a little from behind it
      sunDir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
      keyColor = "#FFD08A"; keyInt = 3.6;
      skyOpts = { top: "#4E607A", horizon: "#F0C38C", bottom: "#B99672", sunColor: "#FFD08A", sunSize: 0.012, sunGlow: 0.5, exponent: 0.5 };
      fogDensity = 0.008;
      shadowCenter = [0, camTarget.y + 0.3, 0]; shadowBox = 2.4; // the "cone" framed on the 3 m of wood the lens sees
    } else {
      // dawn: the sun stands exactly behind the centre of the crown as seen from the hero camera at 38 m
      const heroCam = new THREE.Vector3(0, heightFn(0, 38) + 1.6, 38);
      const c55 = T.bounds.crownAt(0.55).center;
      sunDir = new THREE.Vector3(c55[0], baseY + c55[1] + 0.2, c55[2]).sub(heroCam).normalize();
      keyColor = "#FFC680"; keyInt = 3.4;
      skyOpts = { top: "#5D6F87", horizon: "#F0C38C", bottom: "#C9A57C", sunColor: "#FFC680", sunSize: 0.011, sunGlow: 0.55, exponent: 0.5 };
      fogDensity = 0.01;
      shadowCenter = [0, baseY + crown.center[1] - 0.6, 0]; shadowBox = Math.max(crown.radius[0], crown.radius[1]) + 1.6;
      if (shot === "T6") { shadowCenter = [0, baseY + 0.8, 0]; shadowBox = 2.2; }
    }
    const sky = ctx.sky({ ...skyOpts, sunDir });
    scene.add(sky);
    scene.environment = ctx.envFromSky(sky);
    scene.environmentIntensity = 0.55;
    scene.fog = new THREE.FogExp2("#E2B98A", fogDensity);
    ctx.lightRig(scene, {
      center: shadowCenter,
      key: { color: keyColor, intensity: keyInt, dir: sunDir, shadow: true, shadowSize: 2048, shadowBox, shadowFar: 110, distance: 50 },
      fill: { color: "#7E8FA6", intensity: 0.6, dir: [-0.35, 0.45, 0.85] },
      hemi: { sky: "#B9C3D2", ground: "#A07F5E", intensity: 0.7 },
    });
    T.setSun(sunDir, keyColor, keyInt);
    T.setLeafShadows(params.leafShadows ?? true);

    /* ---- flowers ---- */
    const clearing = (x, z) => Math.hypot(x + 0.25, z - 0.05) < 2.5 + 0.45 * ctx.noise.simplex2(x * 0.8, z * 0.8);
    let fieldOpts;
    if (wide) {
      // a wedge of field in front of the lens, out to where the fog closes; real rosettes along the future camera path
      fieldOpts = {
        area: [60, 200], center: [0, -60], far: params.far ?? 22000, near: params.near ?? 5000,
        nearPath: [[0, 25], [0, 2]], nearRadius: 2.7, taper: 45, sortFrom: [0, 38],
        density: (x, z) => (Math.abs(x) < 1.8 + (38 - z) * 0.105 ? 1 : 0),
      };
    } else if (shot === "T5") {
      fieldOpts = {
        area: [30, 60], center: [0, -14], far: params.far ?? 16000, near: params.near ?? 5000,
        nearCenter: [0.9, 8.8], nearRadius: 4.2, taper: 14, sortFrom: [1.2, 12],
        density: (x, z) => (Math.abs(x - 1.2 + (12 - z) * 0.085) < 1.6 + (12 - z) * 0.16 ? 1 : 0),
      };
    } else {
      fieldOpts = { area: [26, 30], center: [0, -4], far: params.far ?? 9000, near: params.near ?? 2500, nearCenter: [0, 0], nearRadius: 6, sortFrom: [camPos.x, camPos.z] };
    }
    const gusts = shot === "T5"
      ? [{ t0: 3.72, speed: 7, strength: 0.95, width: 2.6 }] // at t = 5 the front is 9 m from the trunk: 3 m in front of the lens
      : [{ t0: -14, speed: 9, strength: 0.6, width: 3 }, { t0: -11, speed: 7, strength: 0.5, width: 3 }]; // long gone: the field is left leaning, a little barer
    const F = flowerField(ctx, { ...fieldOpts, exclude: clearing, heightFn, seed: 3, source: [0, 0], gusts });
    scene.add(F.group);
    F.setSun(sunDir, keyColor, keyInt * 0.5);
    const P = petals(ctx, { field: F, count: params.petals ?? (shot === "T5" ? 800 : 600), seed: 5, ...(shot === "T5" ? { near: [0.9, 8.6], nearRadius: 3.6 } : {}) });
    scene.add(P.mesh);
    P.setSun(sunDir, keyColor, keyInt * 0.5);

    /* ---- one hero leaf, resting on the cut face of the stump (T6 only) ---- */
    if (shot === "T6") {
      const L = leaf(ctx);
      const m = new THREE.Mesh(L.geometry, L.material);
      const sc = T.anchors.stumpCenter;
      m.position.set(sc[0] - 0.12, baseY + sc[1] + 0.03, sc[2] + 0.2);
      m.rotation.set(0.05, 2.2, 0.1);
      m.castShadow = m.receiveShadow = true;
      scene.add(m);
    }

    console.warn(
      `[tree-stats] ${shot} G=${G0} treeBuild=${treeMs.toFixed(0)}ms branches=${T.stats.branches} twigs=${T.stats.twigs} woodTris=${T.stats.woodTriangles} ` +
      `leaves=${T.stats.leaves} alive=${T.stats.leavesAliveAt(G0)} alive055=${T.stats.leavesAliveAt(0.55)} alive1=${T.stats.leavesAliveAt(1)} leafTris=${T.stats.leafTriangles} ` +
      `height=${T.bounds.heightAt(G0).toFixed(2)} crownR=${T.bounds.crownAt(G0).radius.map((v) => v.toFixed(2))} flowers near=${F.counts.near} far=${F.counts.far} petals=${P.count} ` +
      `sunElev=${(Math.asin(sunDir.y) / DEG).toFixed(1)}`,
    );

    return {
      scene,
      camera,
      update(t) {
        T.setGrowth(G0);
        T.setTime(t);
        F.setTime(t);
        P.setTime(t);
      },
      look() {
        if (wide) return { exposure: 0.9, contrast: 1.06, saturation: 1.06, vignette: 0.24, bloom: { strength: 0.42, threshold: 1.05 }, dof: { focus, range: 16, maxBlur: 7 } };
        if (shot === "T4") return { exposure: 0.95, contrast: 1.06, saturation: 1.06, vignette: 0.22, bloom: { strength: 0.3, threshold: 1.1 }, dof: { focus, range: 2.2, maxBlur: 7 } };
        if (shot === "T5") return { exposure: 0.9, contrast: 1.05, saturation: 1.04, vignette: 0.24, bloom: { strength: 0.35, threshold: 1.05 }, dof: { focus, range: 1.5, maxBlur: 9 } };
        return { exposure: 1.0, contrast: 1.06, saturation: 1.04, vignette: 0.24, bloom: { strength: 0.25, threshold: 1.1 }, dof: { focus, range: 0.9, maxBlur: 7 } };
      },
    };
  },
};
