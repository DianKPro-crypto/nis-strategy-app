/* =============================================================================
 *  TEST SCENE of assets/kits/figures.js — the statuary.
 *  One module, six set-ups chosen by params.setup (see _test-figures.manifest.js):
 *    G1  hero warrior on its plinth in dry gold grass, evening three-quarter back-light, 85 mm
 *    G2  the "rise" of s2: 50 mm, 3 m from the plinth, forearm / shoulder / head, sun cresting the shoulder
 *    G3  the porter under the basalt block at noon, three-quarter, 50 mm
 *    G4  macro skim over the back: the seven ochre grooves (block and ropes hidden, see the kit header)
 *    G5  the grandmother on the bank above dark water, dusk, 85 mm
 *    G6  neutral clay sheet: the three warrior poses, the grandmother, the porter
 *  Nothing moves but the grass and the water (pure functions of t).
 * ========================================================================== */
import * as FIG from "../kits/figures.js";

const D = Math.PI / 180;
/** Direction TOWARD the sun. Azimuth is measured from -Z (behind a subject that faces +Z), positive toward +X. */
const sunFrom = (az, el) => [Math.sin(az * D) * Math.cos(el * D), Math.sin(el * D), -Math.cos(az * D) * Math.cos(el * D)];

export default {
  id: "test-figures",
  start: 0,
  end: 60,
  transitionIn: { type: "cut" },

  async build(ctx, params = {}) {
    const { THREE, ease } = ctx;
    const setup = params.setup || "G1";
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(24, ctx.aspect, 0.1, 700);
    // build-time report only (console.warn is what tools/bench.cjs prints); no logic depends on the clock
    const timed = (label, f) => {
      const t0 = performance.now();
      const r = f();
      const ms = performance.now() - t0;
      if (ms > 15) console.warn(`[figures-test] build ${label}: ${ms.toFixed(0)} ms`);
      return r;
    };
    const lookAt = (pos, target, fov) => {
      camera.fov = fov;
      camera.position.set(...pos);
      camera.lookAt(...target);
      camera.updateProjectionMatrix();
    };
    let look = {};
    let update = () => {};

    /* ------------------------------------------------------------------ G1 / G2 */
    if (setup === "G1" || setup === "G2") {
      const H = params.height ?? 4.7, PH = 1.1;
      const fig = timed(`warrior pose ${params.pose ?? 0} hero`, () => FIG.warrior(ctx, { pose: params.pose ?? 0, height: H, patina: setup === "G2" ? 0.55 : 0.15 }));
      fig.mesh.position.y = PH;
      const pl = timed("plinth", () => FIG.plinth(ctx, { w: 2.8, h: PH, d: 2.3 }));
      scene.add(pl, fig.mesh);

      let camPos, camTarget, fov, sunDir;
      if (setup === "G1") {
        fov = 24; camPos = [0.9, 1.62, 15.8]; camTarget = [0.25, 3.72, 0];
        sunDir = sunFrom(params.sunAz ?? -40, 11);
      } else {
        fov = 40; camPos = [1.55, 1.5, 4.15]; camTarget = [0.42, PH + 3.66, 0.1];
        // the evening sun sits exactly on the far shoulder as seen from here: a hairline of light on its crest
        const crest = new THREE.Vector3(-0.47, PH + 3.9, -0.05).multiplyScalar(1).sub(new THREE.Vector3(...camPos)).normalize();
        sunDir = crest.toArray();
      }
      const sky = ctx.sky({ top: "#55657A", horizon: "#E9C58E", bottom: "#6B4A2E", sunDir, sunColor: "#FFC98A", sunSize: 0.03, sunGlow: 0.75, sunIntensity: 14, exponent: 0.5 });
      scene.add(sky);
      scene.environment = ctx.envFromSky(sky);
      scene.environmentIntensity = 0.55;
      scene.fog = new THREE.FogExp2("#D9A56B", 0.012);
      ctx.lightRig(scene, {
        center: [0, 3, 0],
        key: { color: "#FFC98A", intensity: 3.2, dir: sunDir, shadow: true, shadowSize: 2048, shadowBox: 9, shadowFar: 90 },
        rim: { color: "#9DB4D6", intensity: 0.5, dir: [0.75, 0.4, -0.5] },
        fill: { color: "#E9C58E", intensity: 0.35, dir: [0.2, 0.25, 1] },
        hemi: { sky: "#6E7F93", ground: "#7B3A22", intensity: 0.5 },
      });
      const heightFn = (x, z) => {
        const d = Math.hypot(x, z);
        return ctx.noise.fbm2(x * 0.05, z * 0.05, 3) * 0.5 * ease.smoothstep(4, 18, d) + (ctx.noise.fbm2(x * 0.018 + 9, z * 0.018, 3) * 0.5 + 0.5) * 5 * ease.smoothstep(40, 110, d);
      };
      scene.add(ctx.ground({ size: 320, segments: 128, heightFn, material: ctx.mat.laterite({ repeat: 40 }) }));
      const grass = ctx.grass({
        count: 10000, area: [11, 15], center: [0.3, 5.2], heightRange: [0.7, 1.2], width: 0.055,
        colorBase: "#7A5A22", colorTip: "#C9A24E",
        wind: { dir: [1, 0.3], strength: 0.2, speed: 1.1, gust: 0.3, lean: 0.3 },
        seed: 11, heightFn, sortFrom: [camPos[0], camPos[2]],
        exclude: (x, z) => (Math.abs(x) < 1.75 && Math.abs(z) < 1.5) || (setup === "G2" && Math.hypot(x - camPos[0], z - camPos[2]) < 1.3),
      });
      scene.add(grass);
      lookAt(camPos, camTarget, fov);
      update = (t) => grass.setTime(t);
      look = setup === "G1"
        ? { exposure: 1.0, contrast: 1.05, vignette: 0.22, bloom: { strength: 0.25, threshold: 1.1 } }
        : { exposure: 0.95, contrast: 1.05, vignette: 0.2, bloom: { strength: 0.45, threshold: 1.05 } };
    }

    /* ------------------------------------------------------------------ G3 / G4 */
    else if (setup === "G3" || setup === "G4") {
      const size = [4, 2.2, 1.6];
      const fig = timed("porter hero", () => FIG.porter(ctx, { height: 3.2, patina: params.patina ?? 0.3, detail: setup === "G4" ? 2 : 1 }));
      const group = new THREE.Group();
      group.add(fig.mesh);
      const withBlock = params.block ?? setup === "G3";
      if (withBlock) {
        const block = timed("basalt block", () => FIG.basaltBlock(ctx, { size }));
        const seat = FIG.seatBlock(ctx, fig, { size });
        block.position.fromArray(seat.position);
        block.quaternion.fromArray(seat.quaternion);
        group.add(block, timed("lashings", () => FIG.lashings(ctx, fig, { size, count: 4 })));
      }
      group.rotation.y = -90 * D; // the porter faces +Z, down the road, toward us
      scene.add(group);
      group.updateMatrixWorld(true);

      const sunDir = sunFrom(params.sunAz ?? 150, 84);
      const sky = ctx.sky({ top: "#AFC0CF", horizon: "#E6DCC6", bottom: "#B98A6A", sunDir, sunColor: "#FFF6E6", sunSize: 0.03, sunGlow: 0.25, sunIntensity: 10, exponent: 0.6 });
      scene.add(sky);
      scene.environment = ctx.envFromSky(sky);
      scene.environmentIntensity = 0.55;
      scene.fog = new THREE.FogExp2("#E0CDB0", 0.006);
      ctx.lightRig(scene, {
        center: [0, 2, 0],
        key: { color: "#FFF6E6", intensity: 5.0, dir: sunDir, shadow: true, shadowSize: 2048, shadowBox: 7, shadowFar: 90, normalBias: 0.03 },
        fill: { color: "#B5583A", intensity: 0.7, dir: [0.15, -1, 0.3] }, // the red road bounces light from below
        hemi: { sky: "#AFC0CF", ground: "#B5583A", intensity: 0.75 },
      });
      const heightFn = (x, z) => (ctx.noise.fbm2(x * 0.03, z * 0.03, 3) * 0.6) * ease.smoothstep(6, 22, Math.abs(x));
      scene.add(ctx.ground({ size: 500, segments: 96, heightFn, material: ctx.mat.laterite({ color: "#D9B7A6", repeat: 70 }) }));
      const road = new THREE.Mesh(new THREE.PlaneGeometry(9, 500, 1, 1).rotateX(-Math.PI / 2), ctx.mat.laterite({ repeat: [3, 160] }));
      road.position.y = 0.012;
      road.receiveShadow = true;
      scene.add(road);

      if (setup === "G3") {
        const side = params.side ?? 1;
        lookAt([side * 6.3, 2.7, 7.3], [0.1 * side, 2.95, 0.2], 40);
        look = { exposure: 0.9, contrast: 1.06, vignette: 0.18 };
      } else {
        // 0.6 m above the bronze, from the loins toward the nape
        const A = fig.anchors, N = new THREE.Vector3(...A.backTop.normal), T = new THREE.Vector3(...A.backTop.tangent);
        const p0 = new THREE.Vector3(...A.spine[0]).addScaledVector(N, 0.62).addScaledVector(T, -0.55).add(new THREE.Vector3(0, 0, params.across ?? 0.12));
        const p1 = new THREE.Vector3(...A.spine[5]).addScaledVector(N, 0.02);
        p0.applyMatrix4(group.matrixWorld);
        p1.applyMatrix4(group.matrixWorld);
        lookAt(p0.toArray(), p1.toArray(), 20);
        look = { exposure: 0.9, contrast: 1.06, vignette: 0.18 };
      }
    }

    /* ------------------------------------------------------------------ G5 */
    else if (setup === "G5") {
      const fig = timed("grandmother hero", () => FIG.grandmother(ctx, { height: 4 }));
      scene.add(fig.mesh);
      const sunDir = sunFrom(params.sunAz ?? 12, 5);
      const sky = ctx.sky({ top: "#3F4B5C", horizon: "#DDA57C", bottom: "#3A4656", sunDir, sunColor: "#FFB877", sunSize: 0.03, sunGlow: 0.8, sunIntensity: 12, exponent: 0.5 });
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
      // the bank: flat under her, falling into the water right in front of her feet
      const edge = fig.anchors.feetWaterline[2] + 0.25;
      const heightFn = (x, z) => {
        const e = edge + ctx.noise.fbm2(x * 0.12, 3.1, 3) * 1.1;
        return -1.5 * ease.smoothstep(0, 3.2, z - e) + ctx.noise.fbm2(x * 0.3, z * 0.3, 3) * 0.06 + (ctx.noise.fbm2(x * 0.02 + 5, z * 0.02, 3) * 0.5 + 0.5) * 4 * ease.smoothstep(30, 90, -z);
      };
      scene.add(ctx.ground({ size: 320, segments: 160, heightFn, material: ctx.mat.laterite({ repeat: 40 }) }));
      const waterMat = ctx.mat.water({ color: "#3A4656", roughness: 0.1, repeat: 60, ripple: 0.3 });
      const water = new THREE.Mesh(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), waterMat);
      water.position.y = -0.4;
      water.receiveShadow = true;
      scene.add(water);
      lookAt([13.4, 1.25, 23.4], [0, 1.2, 0], 24);
      update = (t) => waterMat.userData.setTime(t);
      look = { exposure: 1.0, contrast: 1.05, vignette: 0.24, bloom: { strength: 0.25, threshold: 1.1 } };
    }

    /* ------------------------------------------------------------------ G6 */
    else {
      const mat = FIG.clay(ctx);
      const sky = ctx.sky({ top: "#8E9094", horizon: "#B9BABD", bottom: "#77787B", sunDir: [0, 1, 0], sunColor: "#000000", sunGlow: 0, sunIntensity: 0, exponent: 0.7 });
      scene.add(sky);
      scene.environment = ctx.roomEnv();
      scene.environmentIntensity = 0.45;
      ctx.lightRig(scene, {
        center: [0, 5, 0],
        key: { color: "#FFFFFF", intensity: 2.3, dir: [-0.55, 0.75, 0.6], shadow: true, shadowSize: 2048, shadowBox: 11, shadowFar: 120, normalBias: 0.04 },
        fill: { color: "#DDE4F0", intensity: 0.55, dir: [0.8, 0.25, 0.45] },
        hemi: { sky: "#FFFFFF", ground: "#8A8A8A", intensity: 0.55 },
      });
      const slabMat = new THREE.MeshStandardMaterial({ color: "#77787A", roughness: 1, metalness: 0 });
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), slabMat);
      floor.receiveShadow = true;
      scene.add(floor);
      const SHELF = 5.3;
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.16, 3.2), slabMat);
      shelf.position.set(0, SHELF - 0.08, -0.6);
      shelf.castShadow = true;
      shelf.receiveShadow = true;
      scene.add(shelf);
      [[-2.9, 0, 12], [0, 1, 0], [2.9, 2, -14]].forEach(([x, pose, yaw]) => {
        const w = timed(`warrior pose ${pose} hero`, () => FIG.warrior(ctx, { pose, height: 4.7, material: mat }));
        w.mesh.position.set(x - 0.2, SHELF, -0.6);
        w.mesh.rotation.y = yaw * D;
        scene.add(w.mesh);
      });
      const gm = timed("grandmother hero", () => FIG.grandmother(ctx, { height: 4, material: mat }));
      gm.mesh.position.set(-2.55, 0, 0);
      gm.mesh.rotation.y = 28 * D;
      scene.add(gm.mesh);
      const po = timed("porter hero", () => FIG.porter(ctx, { height: 3.2, material: mat }));
      po.mesh.position.set(2.1, 0, 0.2);
      po.mesh.rotation.y = -52 * D;
      scene.add(po.mesh);
      lookAt([0, 6.6, 66], [0, 6.55, 0], 12.4);
      look = { exposure: 1.0, contrast: 1.0, saturation: 1.0, vignette: 0.08, grain: 0.02 };
    }

    return {
      scene,
      camera,
      update(t) { update(t); },
      look() { return look; },
    };
  },
};
