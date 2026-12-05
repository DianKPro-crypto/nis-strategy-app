/* =============================================================================
 *  SCENE TEMPLATE — copy this file to assets/scenes/<your-id>.js, then register
 *  the copy in assets/scenes/manifest.js.  Read ENGINE.md first.
 *
 *  What it shows (all of it built with ctx helpers only):
 *    sky + sun + matching PMREM environment + fog,
 *    a laterite ground with gentle dunes, 60 000 wind-blown grass blades,
 *    a bronze / gold hero made of Lathe + Tube geometry on a terracotta plinth,
 *    acacia silhouettes on the horizon, dust in the light, an optional word
 *    standing in the 3D world, a keyframed camera fly, and a per-frame look
 *    (grade, bloom, depth of field).
 *
 *  The three golden rules:
 *    1. update(t) is a PURE FUNCTION of t: set values, never accumulate (+=).
 *    2. No Math.random / Date / timers / requestAnimationFrame: use ctx.rng(seed).
 *    3. Nothing heavy at module top level: build everything inside build(ctx).
 * ========================================================================== */

// Palettes are only here so the demo manifest can show three different moods
// with one file (params.palette). A real scene hard-codes its own values.
const PALETTES = {
  aube: {
    sky: { top: "#3E5F9E", horizon: "#FFB87A", bottom: "#4A2A1A", sunColor: "#FFC98A", sunGlow: 0.8, exponent: 0.5 },
    sunDir: [0.239, 0.148, -0.96], // low, behind the hero: back-light, long shadows toward the camera
    key: { color: "#FFC388", intensity: 4.4 },
    rim: { color: "#9DB9FF", intensity: 1.4, dir: [-0.75, 0.4, -0.5] },
    fill: { color: "#FFD9B0", intensity: 0.9, dir: [0.25, 0.35, 1] },
    hemi: { sky: "#C9D6FF", ground: "#7A4526", intensity: 0.6 },
    fog: "#F0AE7C", fogDensity: 0.013,
    grass: { colorBase: "#4A3B16", colorTip: "#E2B552" },
    look: { exposure: 0.95, tint: [1.03, 1.0, 0.97], saturation: 1.08 },
    patina: 0.3,
  },
  midi: {
    sky: { top: "#2A66B8", horizon: "#D8E8F4", bottom: "#5A3520", sunColor: "#FFF2D6", sunGlow: 0.3, exponent: 0.6 },
    sunDir: [0.5, 0.8, 0.33], // high, 3/4 front: short crisp shadows
    key: { color: "#FFEBCB", intensity: 4.6 },
    rim: { color: "#A8CCFF", intensity: 1.0, dir: [-0.7, 0.35, -0.6] },
    fill: { color: "#E8F0FF", intensity: 0.5, dir: [-0.4, 0.3, 1] },
    hemi: { sky: "#BBD8FF", ground: "#7A4525", intensity: 0.8 },
    fog: "#D2E0EA", fogDensity: 0.009,
    grass: { colorBase: "#3F4A1A", colorTip: "#C9C25A" },
    look: { exposure: 0.85, tint: [1.0, 1.0, 1.0], saturation: 1.12 },
    patina: 0.45,
  },
  crepuscule: {
    sky: { top: "#2A2358", horizon: "#FF7A3C", bottom: "#2A1210", sunColor: "#FF9A4A", sunGlow: 1.0, exponent: 0.45 },
    sunDir: [-0.207, 0.087, -0.974],
    key: { color: "#FF9A55", intensity: 4.6 },
    rim: { color: "#7C8CFF", intensity: 1.6, dir: [0.8, 0.45, -0.35] },
    fill: { color: "#C9A0FF", intensity: 0.7, dir: [-0.3, 0.4, 1] },
    hemi: { sky: "#8E8FD8", ground: "#4A2018", intensity: 0.6 },
    fog: "#D0623A", fogDensity: 0.015,
    grass: { colorBase: "#3A2414", colorTip: "#D88A3C" },
    look: { exposure: 1.05, tint: [1.04, 0.98, 0.96], saturation: 1.1 },
    patina: 0.1,
  },
};

export default {
  id: "demo", // short slug; the manifest may override id/start/end/transitionIn/params
  start: 0, // global seconds
  end: 26,
  transitionIn: { type: "cut" },

  /** Called once, lazily, the first time a frame needs this scene. May be async. */
  async build(ctx, params = {}) {
    const { THREE, ease } = ctx;
    const pal = PALETTES[params.palette] || PALETTES.aube;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, ctx.aspect, 0.1, 400);

    /* ---- 1. Sky, environment, fog --------------------------------------- */
    // The sky dome follows the camera and sits at the far plane. Use the SAME sunDir
    // for the sky and the key light, and a colour close to the horizon for the fog.
    const sky = ctx.sky({ ...pal.sky, sunDir: pal.sunDir, sunSize: 0.032 });
    scene.add(sky);
    scene.environment = ctx.envFromSky(sky); // what the metals reflect
    scene.environmentIntensity = 0.5; // 0.5: glossy metal without white streaks
    scene.fog = new THREE.FogExp2(pal.fog, pal.fogDensity);

    /* ---- 2. Lights: warm key (the only shadow), cool rim, soft fill, hemisphere -- */
    ctx.lightRig(scene, {
      center: [0, 1.5, 0],
      key: { ...pal.key, dir: pal.sunDir, shadow: true, shadowSize: 2048, shadowBox: 9 },
      rim: pal.rim,
      fill: pal.fill,
      hemi: pal.hemi,
    });

    /* ---- 3. Ground: laterite with dunes, flat around the hero -------------- */
    const heightFn = (x, z) => {
      const d = Math.hypot(x, z);
      const dunes = ctx.noise.fbm2(x * 0.045, z * 0.045, 3) * 0.9 * ease.smoothstep(3, 16, d);
      const hills = (ctx.noise.fbm2(x * 0.02 + 40, z * 0.02, 3) * 0.5 + 0.5) * 6 * ease.smoothstep(30, 75, d);
      return dunes + hills;
    };
    const ground = ctx.ground({ size: 160, segments: 160, heightFn, material: ctx.mat.laterite({ repeat: 18 }) });
    scene.add(ground);

    /* ---- 4. Grass: instanced, wind in the vertex shader -------------------- */
    const grass = ctx.grass({
      count: 60000,
      area: [36, 50],
      center: [0, -4],
      heightRange: [0.28, 0.85],
      width: 0.04,
      ...pal.grass,
      wind: { dir: [1, 0.35], strength: 0.22, speed: 1.3, gust: 0.32, lean: 0.3 },
      seed: 7,
      heightFn,
      sortFrom: [0, 12], // roughly where the camera stands: nearest blades are drawn first (less overdraw)
      exclude: (x, z) => Math.hypot(x, z) < 1.9 + ctx.noise.simplex2(x * 0.9, z * 0.9) * 0.5, // clearing around the plinth
    });
    scene.add(grass);

    /* ---- 5. Hero: a bronze calabash-totem wrapped in a gold ribbon --------- */
    const hero = new THREE.Group();
    // 5a. plinth (lathe)
    const plinth = new THREE.Mesh(
      new THREE.LatheGeometry([[0, 0], [1.25, 0], [1.3, 0.08], [1.18, 0.16], [1.12, 0.36], [1.02, 0.42], [0, 0.42]].map(([r, y]) => new THREE.Vector2(r, y)), 72),
      ctx.mat.terracotta({ repeat: 3 }),
    );
    // 5b. body (lathe through a smoothed profile)
    const profile = new THREE.SplineCurve(
      [[0.02, 0.42], [0.5, 0.44], [0.78, 0.7], [0.88, 1.1], [0.72, 1.55], [0.42, 1.95], [0.3, 2.25], [0.36, 2.5], [0.56, 2.7], [0.6, 2.86], [0.44, 3.0], [0.02, 3.04]].map(([r, y]) => new THREE.Vector2(r, y)),
    ).getPoints(80);
    const body = new THREE.Mesh(new THREE.LatheGeometry(profile, 96), ctx.mat.bronze({ color: "#B88A52", patina: pal.patina, repeat: [3, 2] }));
    const radiusAt = (y) => {
      // radius of the body at height y (build-time only)
      for (let i = 0; i < profile.length - 1; i++) {
        const a = profile[i], b = profile[i + 1];
        if (y >= a.y && y <= b.y) return a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y || 1e-6);
      }
      return profile[profile.length - 1].x;
    };
    // 5c. gold ribbon (tube along a helix hugging the body)
    const helix = [];
    for (let i = 0; i <= 90; i++) {
      const s = i / 90;
      const y = 0.66 + s * 2.1;
      const a = s * Math.PI * 2 * 2.6 + 0.6;
      const r = radiusAt(y) + 0.085;
      helix.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
    }
    const gold = ctx.mat.gold();
    const ribbon = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(helix), 360, 0.05, 12, false), gold);
    // 5d. finial: a gold sun and its ring
    const sun = new THREE.Mesh(new THREE.SphereGeometry(0.2, 48, 32), gold);
    sun.position.y = 3.34;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.03, 16, 96), gold);
    ring.position.y = 3.34;
    hero.add(plinth, body, ribbon, sun, ring);
    hero.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    scene.add(hero);

    /* ---- 6. Horizon: acacia silhouettes (extruded 2D outlines, with a hole) ---- */
    const acacia = [
      [-0.16, 0], [0.16, 0], [0.13, 1.55], [0.75, 2.35], [1.7, 2.9], [2.9, 3.12], [3.75, 3.3],
      [3.2, 3.62], [2.0, 3.85], [0.9, 3.78], [0.1, 3.95], [-1.1, 4.12], [-2.4, 3.95], [-3.4, 3.62],
      [-3.85, 3.32], [-3.0, 3.1], [-1.9, 2.95], [-0.85, 2.4], [-0.14, 1.6],
    ];
    const gap = [[0, 1.95], [0.95, 2.75], [1.6, 3.05], [-1.5, 3.02], [-0.9, 2.72]]; // the sky seen between the two branches
    const treeMat = new THREE.MeshStandardMaterial({ color: "#1A120C", roughness: 1 });
    const rnd = ctx.rng("acacias");
    for (const [x, z, sc] of [[-7.5, -24, 1.15], [6.5, -33, 1.4], [15, -46, 1.6], [-17, -42, 1.5], [1.5, -60, 1.7]]) {
      const tree = ctx.silhouette(acacia, { holes: [gap], depth: 0.4, bevel: 0.05, material: treeMat });
      tree.scale.set(sc * rnd.sign(), sc, sc);
      tree.position.set(x, heightFn(x, z) - 0.1, z);
      tree.rotation.y = rnd.range(-0.25, 0.25);
      tree.castShadow = false;
      scene.add(tree);
    }

    /* ---- 7. Dust in the light (only where a beam would show it) ------------ */
    const dust = ctx.dust({
      count: 220, box: { min: [-3.5, 0.3, -3], max: [3.5, 4.6, 3] }, size: 0.035, color: pal.key.color,
      opacity: 0.5, speed: 0.1, seed: 3,
    });
    scene.add(dust);

    /* ---- 8. Optional: a word floating IN the 3D world (params.word) --------- */
    // textPlane is async (it waits for the font): `await` it — build() may be async.
    // The plane is unlit (MeshBasicMaterial) and transparent; it is fogged, tone-mapped and graded like the rest.
    let word = null;
    if (params.word) {
      word = await ctx.tex.textPlane(params.word, { fontFamily: "Playfair Display", fontStyle: "italic", fontWeight: 700, sizePx: 200, color: ctx.colors.ivory, height: 0.62 });
      const wm = word.mesh.material;
      wm.color.setScalar(1.5); // unlit colours go through ACES like everything else: > 1 keeps the ivory bright
      // A transparent plane writes no depth, so depth of field would blur it like the sky behind it.
      // Cut-out + alpha-to-coverage (MSAA) writes depth with smooth edges: the word gets its own focus.
      wm.transparent = false; wm.alphaTest = 0.5; wm.alphaToCoverage = true; wm.depthWrite = true;
      scene.add(word.mesh);
    }

    /* ---- 9. Camera: one dive from the grass up to the hero ----------------- */
    // Catmull-Rom through the keys. No `ease` on a key = constant flow THROUGH it
    // (and the motion continues past the last key while the next scene transitions in).
    const keys = [
      { t: 0, pos: [2.6, 0.85, 17.5], target: [0, 1.9, 0], fov: 30 },
      { t: 9, pos: [-1.6, 1.25, 10.0], target: [0, 2.0, 0], fov: 32 },
      { t: 18, pos: [-3.3, 2.2, 6.0], target: [0, 2.3, 0], fov: 36 },
      { t: 26, pos: [-1.5, 3.0, 4.6], target: [0, 2.6, 0], fov: 40 },
    ];
    const heroCenter = new THREE.Vector3(0, 2.2, 0);

    return {
      scene,
      camera,

      /** t: seconds since this scene's start (may run < 0 and > duration), u = t/duration, T: global seconds. */
      update(t, u, T) {
        ctx.fly(camera, keys, t, { drift: 0.035, seed: 3 });
        grass.setTime(t);
        dust.setTime(t);
        ring.rotation.set(Math.PI / 2 + Math.sin(t * 0.5) * 0.25, t * 0.35, 0); // absolute values, never "+="
        sun.scale.setScalar(1 + 0.04 * Math.sin(t * 1.7));
        hero.rotation.y = -0.4 + t * 0.012;
        if (word) {
          word.mesh.position.set(0, 4.3 + 0.04 * Math.sin(t * 0.8), 0); // above the finial
          word.mesh.quaternion.copy(camera.quaternion); // billboard: always faces the lens
        }
      },

      /** Optional. Any subset of the look; everything else keeps the engine default. */
      look(t) {
        const focus = camera.position.distanceTo(heroCenter); // update(t) already ran for this frame
        return {
          ...pal.look,
          contrast: 1.06,
          vignette: 0.26,
          bloom: { strength: 0.3, threshold: 1.15 },
          dof: { focus, range: focus * 0.28, maxBlur: 9 },
          // fade: ctx.at(t, 24.5, 26, ease.inCubic), // example: fade to fadeColor (brand black) at the end
        };
      },
    };
  },
};
