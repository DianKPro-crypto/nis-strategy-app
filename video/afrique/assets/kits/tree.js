/* =============================================================================
 *  AFRIQUE — kit "tree.js" : THE LIVING THINGS
 *  the tree that grows (s6, s7, s8, s9), its leaves, the old stump it regrows
 *  from, the field of white faded flowers, the loose petals, one hero leaf.
 *
 *  import { tree, flowerField, petals, leaf } from "../kits/tree.js";
 *
 *  Units: metres, seconds, radians. Y is up. Colours: hex strings or THREE.Color.
 *  Everything is a PURE function of the scalars you pass to the setters
 *  (uniforms only, no state is accumulated, no geometry is ever rebuilt).
 *
 * -----------------------------------------------------------------------------
 *  1. tree(ctx, opts) -> T
 * -----------------------------------------------------------------------------
 *  opts  seed        7      any number/string: another tree
 *        fullHeight  10.5   height at G = 1 (leaves included). Everything scales with it.
 *        radial      16     radial segments of the trunk (8 = far LOD, 16 = close-ups). Limbs use fewer.
 *        leaves      9000   leaves alive at G = 1 (about 45 % of that at G = 0.55)
 *        heroLeaves  1600   how many of them (the low, inner ones a close camera meets) get 30 triangles
 *                           instead of 12
 *        stump       true   the old grey cut stump at the collar
 *        sortFrom    [0,3,40]  tree-local point the camera mostly looks from (leaves are stored nearest-first)
 *        key         null   memo key of the heavy data (skeleton, geometries, growth table). Two scenes that
 *                           call tree() with the same options share them; each call still returns its OWN
 *                           meshes, materials and uniforms (so each scene has its own G / time).
 *
 *  T.group                   THREE.Group, origin = foot of the young trunk on the ground. Move it / rotate it
 *                            about Y freely (do not scale it non-uniformly). Contains T.wood, T.leaves[0..1],
 *                            T.stump.
 *  T.setGrowth(G)            G in [0,1]. Pure: any G renders on its own. G = 0.55 -> young round tree about
 *                            6.3 m tall, trunk radius 0.24 m; G = 1 -> 10.5 m, crown about 7 m wide.
 *                            (G = 0 is a 0.8 m shoot on the stump.) SPEC s7: 0.55 -> 0.72 -> 0.86 -> 1.
 *  T.setTime(t)              seconds; drives the gentle sway and the leaf flutter (pure function of t).
 *  T.setWind({dir, sway})    dir [x,z] = where the breeze GOES (tree-local); sway = amplitude in metres at
 *                            the crown top (default 0.05; 0 = perfectly still).
 *  T.setGust({t0, strength, dir})   one gust, closed form of (t - t0): the crown is pushed, overshoots and
 *                            comes back in about 1.6 s. dir [x,z] = where the wind COMES FROM (the crown
 *                            bends away from it), strength = metres of deflection at the crown top
 *                            (0.9 = "couche la cime"). Pass null to remove. Needs setTime(t) every frame.
 *  T.setLeafShadows(bool)    leaves cast into the shadow map or not (default true). The wood always casts.
 *                            Leaves always receive. Cost: see "COSTS".
 *  T.setSun(dir, color, intensity = 1)   OPTIONAL extra, unshadowed back-light glow (the light that has
 *                            bounced around inside the crown): emissive += leafTint * color * intensity *
 *                            pow(max(dot(-L, V), 0), 3) * 0.35.  dir = WORLD direction toward the sun.
 *                            Independently of this, every DirectionalLight of the scene already goes THROUGH
 *                            the leaves (shadowed transmission on the unlit face): you do not need setSun to
 *                            get rim-lit leaves, only to lift the shadowed heart of the crown. setSun(null) = off.
 *  T.anchors (tree-local; use T.worldOf(p) for world space)
 *        base            [0,0,0]
 *        collar          [x,y,z]  where the young trunk leaves the old stump (top edge of the stump)
 *        fork            [x,y,z]  first fork (about 2.4 m)
 *        trunkTopAt(G)   [x,y,z]  tip of the leading shoot at growth G
 *        crownTopAt(G)   [x,y,z]  top of the foliage at growth G
 *        topShoot        [x,y,z]  tip of the highest shoot at G = 1 (the bud of s7, the fruit of s8)
 *        topShootDir     [x,y,z]  unit tangent of that shoot at its tip
 *        stumpCenter     [x,y,z]  centre of the cut face;  stumpRadius, stumpHeight (numbers)
 *  T.bounds  { height, radius, heightAt(G), crownAt(G) -> {center:[x,y,z], radius:[rx, ry]} }
 *  T.worldOf([x,y,z]) -> THREE.Vector3   (calls group.updateMatrixWorld())
 *  T.stats   { branches, twigs, woodTriangles, leaves, leavesAliveAt(G), leafTriangles }
 *  T.uniforms                the raw uniforms, if you must.
 *
 *  What you get: a seeded brancher (trunk -> 3 scaffold limbs at 2.4 m -> 2 further orders -> twigs), one
 *  continuous tube per branch (pipe-model radii, collars, root flare, young roots), all in ONE mesh. Growth
 *  lives in the vertex shader: every vertex knows the G at which the shoot tip passes it; vertices ahead of
 *  the tip collapse onto it (a float texture gives the tip of every branch as a function of G), wood thickens
 *  with age, the last 25 cm behind a growing tip are fresh green #5E7F3A. Leaves are instanced folded cards
 *  born from trunk to tips, opening with one damped spring (ratio 0.8) of (G - birth); the inner leaves of the
 *  young tree are shed as the crown moves outward. Bark = ctx.mat.bark (u around, v along).
 *
 *  Shadow set-up that works (ctx.lightRig): key.shadow = true, shadowSize 2048, shadowBox 4.5 (G 0.55) to
 *  6.5 (G 1), center = crown centre; keep bias -0.0006. Leaves ignore normalBias (they are thin).
 *
 * -----------------------------------------------------------------------------
 *  2. flowerField(ctx, opts) -> F      white FADED flowers, from the first frame
 * -----------------------------------------------------------------------------
 *  opts  area [w,d] · center [x,z]     rectangle that is scattered
 *        far   16000 (max 22000)       2-triangle alpha-tested cards (a whole nodding flower + stem per card,
 *                                      4 variants, upright billboards). Never blended.
 *        near  4000 (max 5000)         real rosettes: 8 bent-quad petals + centre + 2-segment stem, 42 triangles
 *        nearRadius 7 · nearCenter [x,z] (default sortFrom) · nearPath [[x,z],…]
 *                                      where the real rosettes go: a disc, or a corridor of that half-width
 *                                      along a polyline (a camera path). Cards fill everything else.
 *        exclude (x,z)=>bool           keep-out (the clearing around the stump, a plaque, a path)
 *        density (x,z)=>0..1           optional acceptance probability of the cards
 *        taper   0                     metres; > 0 thins the cards with the distance d from sortFrom by
 *                                      taper/(taper+d): spend the cards where the lens is.
 *        heightFn (x,z)=>y             same function as the ground
 *        height [0.26,0.48]            stem heights (m)
 *        seed · source [x,z]           source = centre of the gust rings (the tree)
 *        sortFrom [x,z]                where the camera mostly stands (instances stored nearest-first)
 *        gusts []                      same as setGusts
 *        receiveShadow true            real rosettes receive the shadow map (cards never do)
 *  F.group                 Group (translate only; never rotate or scale it). F.near, F.far = the two meshes.
 *  F.setTime(t)            seconds (pure).
 *  F.setGusts([{t0, speed, strength, width}])   up to 4 ring fronts leaving `source` at `speed` m/s
 *                          (radius = speed * (t - t0)), `width` m thick. When the front reaches a flower its
 *                          stem bows away from the source by `strength` (1 = about 55 degrees) then recovers
 *                          to 30 % of it, and 1 to 3 of its petals let go for good (cards switch to a barer
 *                          variant). Pure function of t.
 *  F.setSway(a)            idle nodding amplitude (default 0.05).
 *  F.setSun(dir, color, intensity = 1)   optional unshadowed back-light glow, as for the tree. The scene's
 *                          DirectionalLights already light the flowers and shine through the petals.
 *  F.heads                 Float32Array [x,y,z, …] rest positions of the real rosettes' heads.
 *  F.gusts, F.source, F.heightFn   what was given (petals() reads them).
 *  Colours: petals #EFE6D2 / #D8CCB2, browned edges #9A8566, straw stems (no green: the film's green is the tree).
 *
 * -----------------------------------------------------------------------------
 *  3. petals(ctx, opts) -> P           loose petals that the gusts carry off, land and stay
 * -----------------------------------------------------------------------------
 *  opts  count 600 (max 800) · seed
 *        field     F        take the launch points (F.heads), gusts, source and heightFn from a flowerField
 *        gusts, source, heightFn, area [w,d], center [x,z]   …or give them yourself
 *        near [x,z], nearRadius   optional: only launch from flowers within nearRadius of this point
 *        size [0.02,0.036]  petal length (m) · travel [0.8,4.5] metres flown per unit of gust strength
 *        paths [{from:[x,y,z], to:[x,y,z], t0, duration, lift}]   explicit extra petals (the three that land
 *                           on the plaque in s9): they leave `from` at t0 and rest on `to` for ever.
 *  P.mesh                  one instanced mesh (4 triangles per petal, alpha-tested, no blending)
 *  P.setTime(t)            seconds (pure): hidden before its gust arrives, flies, flutters, lands flat, stays.
 *  P.setSun(dir, color, intensity)  optional glow, as above.
 *
 * -----------------------------------------------------------------------------
 *  4. leaf(ctx, opts) -> { geometry, material, length }     ONE hero leaf (s8 / s9 gild it and drop it)
 * -----------------------------------------------------------------------------
 *  geometry: 48 triangles, curl + midrib crease. Leaf-local: stalk at the origin, blade along +Z
 *  (length = opts.length, default 0.24 m), upper face +Y, uv = (across 0..1, along 0..1).
 *  material: MeshStandardMaterial, double sided, roughness 0.55, the same shadowed transmission as the tree.
 *  Swap or patch the material to gild it (ctx.mat.gold()), the uv are there for a gilding mask.
 *
 * -----------------------------------------------------------------------------
 *  COSTS (SwiftShader, 4 cores, 1080x1920, MSAA x4) — measured figures are in the kit author's report
 * -----------------------------------------------------------------------------
 *  build: tree about 0.4 s the first time (memoised afterwards), field about 0.3 s, textures 0.2 s.
 *  The five things a scene author must know:
 *   1. Call setGrowth / setTime / setGust from update(t) with ABSOLUTE values; never accumulate.
 *   2. Give the flowers the same heightFn as the ground and an `exclude` clearing (about 1.9 m) around the
 *      stump, or the flowers hide the collar from a low camera. A 30 cm mound under the tree helps.
 *   3. Leaves in the shadow pass are the main cost of a close shot: setLeafShadows(false) when the lens
 *      cannot see the dapple (s6 wide shots keep it on only if the budget allows).
 *   4. The sun is hidden by the crown only if the scene puts it there: at 38 m with a 1.6 m high camera the
 *      crown centre at G = 0.55 is 4.3 degrees above the horizon.
 *   5. No gold here, and no green outside the tree: do not tint the flower stems.
 * ========================================================================== */
import * as THREE from "three";

const TAU = Math.PI * 2;
const G_MIN = -0.1, G_MAX = 1, G_COLS = 128; // growth table: one column per G step
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const u = clamp((x - a) / (b - a || 1e-9)); return u * u * (3 - 2 * u); };
const V3 = THREE.Vector3;
const UP = new V3(0, 1, 0);

const LEAF_OLD = "#30482D", LEAF_YOUNG = "#66743C", LEAF_TINT = "#467A6C", WOOD_FRESH = "#59683A"; // olive et vert profond : le vert reste dans le monde sépia
const PETAL_A = "#E3DED1", PETAL_B = "#CBC5B5", PETAL_EDGE = "#8D8470"; // ivoire cendré : des fleurs blanches, fanées

// thin double-sided things (leaves, petals) must not use the normal bias: it would push the lookup behind the card
const SHADOW_VERT_THIN = THREE.ShaderChunk.shadowmap_vertex.replace(
  "vec3 shadowWorldNormal = inverseTransformDirection( transformedNormal, viewMatrix );",
  "vec3 shadowWorldNormal = vec3( 0.0 );",
);

/* =============================================================================
 *  A. SKELETON — seeded brancher inside a growing crown envelope
 * ========================================================================== */
function lateralOf(d, psi, out, tA, tB) {
  tA.crossVectors(d, UP);
  if (tA.lengthSq() < 1e-8) tA.set(1, 0, 0);
  tA.normalize();
  tB.crossVectors(tA, d).normalize(); // the "up-ish" perpendicular
  return out.copy(tA).multiplyScalar(Math.cos(psi)).addScaledVector(tB, Math.sin(psi));
}

function buildSkeleton(ctx, seed, fullHeight) {
  const rnd = ctx.rng("afrique-tree|" + seed);
  const nz = ctx.noise;
  const k = fullHeight / 10.5;
  // ---- crown envelope E(G): nested, flat-bottomed ellipsoids. A point's arrival = the G at which E reaches it.
  const yF = 2.4 * k, yB = 2.0 * k, yTop = fullHeight - 0.32 * k, GF = 0.19, GE = 0.97, aMax = 3.1 * k, KA = 3.0;
  const envTop = (G) => yF + (yTop - yF) * Math.pow(Math.max(0, G - GF) / (GE - GF), 0.92);
  const halfN = 1 - Math.exp(-KA * (GE - GF));
  const envHalf = (G) => (aMax * (1 - Math.exp(-KA * Math.max(0, G - GF)))) / halfN;
  const envF = (x, y, z, G) => {
    const b = (envTop(G) - yB) / 2, a = envHalf(G);
    if (a < 1e-5 || b < 1e-5) return 1e9;
    const dy = (y - yB - b) / b;
    return (x * x + z * z) / (a * a) + (dy > 0 ? dy * dy : dy * dy * dy * dy);
  };
  const arrival = (x, y, z) => {
    let lo = GF, hi = 1.6;
    if (envF(x, y, z, hi) > 1) return hi;
    for (let i = 0; i < 22; i++) {
      const m = (lo + hi) / 2;
      if (envF(x, y, z, m) <= 1) hi = m; else lo = m;
    }
    return hi;
  };

  const branches = [];
  const STEP = 0.1 * k;
  const tA = new V3(), tB = new V3(), tC = new V3();
  function addBranch(order, parent, attachI, p0, d0, extra = {}) {
    const b = { id: branches.length, order, parent, attachI, pts: [p0.clone()], dirs: [d0.clone().normalize()], marks: [], twigMarks: [], kind: 0, step: STEP, isTwig: false, isTrunk: false, ...extra };
    branches.push(b);
    return b;
  }
  function walk(b, o) {
    const p = b.pts[0].clone(), d = b.dirs[0].clone();
    const ns = rnd() * 300, step = b.step, wf = (o.wfreq ?? 0.6) / k;
    let len = 0, next = o.first ?? Infinity, nextT = o.twigFirst ?? Infinity, psi = rnd() * TAU, psiT = rnd() * TAU;
    while (len < o.maxLen) {
      tA.crossVectors(d, UP);
      if (tA.lengthSq() < 1e-8) tA.set(1, 0, 0);
      tA.normalize();
      tB.crossVectors(tA, d).normalize();
      const w1 = nz.simplex2(len * wf, ns), w2 = nz.simplex2(len * wf, ns + 53.1);
      d.addScaledVector(tA, (w1 * o.wander * step) / k).addScaledVector(tB, (w2 * o.wander * step) / k);
      d.y += (o.tropism * step) / k;
      if (o.pull) { d.x -= (p.x * o.pull * step) / (k * k); d.z -= (p.z * o.pull * step) / (k * k); }
      if (o.steer) o.steer(p, d, len);
      d.normalize();
      p.addScaledVector(d, step);
      len += step;
      if (o.stopF && len > (o.minLen ?? 0) && envF(p.x, p.y, p.z, GE) > o.stopF) break;
      if (b.order > 1 && p.y < 1.2 * k) break;
      b.pts.push(p.clone());
      b.dirs.push(d.clone());
      if (len >= next) {
        psi += 2.39996 + (rnd() - 0.5) * 0.8;
        b.marks.push({ i: b.pts.length - 1, psi });
        lateralOf(d, psi, tC, tA, tB);
        d.addScaledVector(tC, -(o.kick ?? 0.08)).normalize(); // the parent leans away from each fork
        next += o.every * (0.75 + rnd() * 0.5);
      }
      if (len >= nextT) {
        psiT += 2.39996 + (rnd() - 0.5);
        b.twigMarks.push({ i: b.pts.length - 1, psi: psiT });
        nextT += o.twigEvery * (0.7 + rnd() * 0.6);
      }
    }
    b.L = (b.pts.length - 1) * step;
    return b;
  }

  // ---- trunk + leading limb (one continuous tube)
  const phiA = 0.9 + rnd() * 0.5;
  const trunk = addBranch(1, null, 0, new V3(0, 0, 0), new V3(0.03, 1, -0.02), { isTrunk: true });
  let forked = false;
  walk(trunk, {
    maxLen: 16 * k, tropism: 0.07, wander: 0.075, wfreq: 0.45, pull: 0.03,
    first: yF + 0.7 * k, every: 0.76 * k, kick: 0.075, twigFirst: yF + 1.6 * k, twigEvery: 0.42 * k,
    stopF: 0.985, minLen: yF + 0.6 * k,
    steer(p, d) {
      if (!forked && p.y >= yF - 0.06 * k) { forked = true; d.x += Math.cos(phiA) * 0.4; d.z += Math.sin(phiA) * 0.4; }
    },
  });
  let iFork = trunk.pts.findIndex((p) => p.y >= yF);
  if (iFork < 2) iFork = Math.min(24, trunk.pts.length - 2);

  // ---- the two other scaffold limbs
  const scaff = [];
  [[phiA + 2.09 + (rnd() - 0.5) * 0.3, iFork - 3, 0.76], [phiA + 4.19 + (rnd() - 0.5) * 0.3, iFork - 2, 0.7]].forEach(([phi, i, tilt]) => {
    const d0 = new V3(Math.sin(tilt) * Math.cos(phi), Math.cos(tilt), Math.sin(tilt) * Math.sin(phi));
    const b = addBranch(1, trunk, i, trunk.pts[i], d0);
    walk(b, { maxLen: 9.5 * k, tropism: 0.085, wander: 0.11, first: 0.75 * k, every: 0.7 * k, kick: 0.08, twigFirst: 1.1 * k, twigEvery: 0.4 * k, stopF: 0.94 });
    scaff.push(b);
  });

  function child(parent, m, order, o) {
    const d = parent.dirs[m.i], p0 = parent.pts[m.i];
    lateralOf(d, m.psi, tC, tA, tB);
    if (order === 2) { // never back into the heart of the crown
      const rad = Math.hypot(p0.x, p0.z);
      if (rad > 0.45 * k && (tC.x * p0.x + tC.z * p0.z) / rad < -0.3) tC.multiplyScalar(-1);
    }
    const delta = o.delta[0] + rnd() * (o.delta[1] - o.delta[0]);
    const d0 = d.clone().multiplyScalar(Math.cos(delta)).addScaledVector(tC, Math.sin(delta));
    const b = addBranch(order, parent, m.i, p0, d0, o.extra);
    walk(b, o);
    if (b.L < (o.minKeep ?? 0.3) * k) { branches.pop(); return null; }
    return b;
  }

  // ---- order 2 (secondaries), order 3 (tertiaries), then twigs everywhere
  const order1 = [trunk, ...scaff];
  const order2 = [];
  for (const par of order1) {
    par.marks.forEach((m, j) => {
      if (m.i > par.pts.length - 4) return;
      const low = par !== trunk && j < 2; // the first boughs of the side limbs reach out: they are the bottom of the crown
      const b = child(par, m, 2, {
        maxLen: (1.7 + 2.3 * rnd()) * k, tropism: low ? 0.015 : 0.1, wander: 0.16, first: 0.45 * k, every: 0.56 * k, kick: 0.1,
        twigFirst: 0.3 * k, twigEvery: 0.27 * k, stopF: 0.955, delta: low ? [1.0, 1.25] : [0.8, 1.1], minKeep: 0.5,
      });
      if (b) order2.push(b);
    });
  }
  const order3 = [];
  for (const par of order2) {
    for (const m of par.marks) {
      if (m.i > par.pts.length - 3) continue;
      const b = child(par, m, 3, {
        maxLen: (0.7 + 1.1 * rnd()) * k, tropism: 0.13, wander: 0.2, twigFirst: 0.2 * k, twigEvery: 0.23 * k, stopF: 0.975,
        delta: [0.7, 1.05], minKeep: 0.35,
      });
      if (b) order3.push(b);
    }
  }
  let twigs = 0;
  for (const par of [...order1, ...order2, ...order3]) {
    for (const m of par.twigMarks) {
      if (m.i > par.pts.length - 2) continue;
      const b = child(par, m, 4, {
        maxLen: (0.28 + 0.5 * rnd()) * k, tropism: 0.16, wander: 0.3, stopF: 0.995, delta: [0.6, 1.2], minKeep: 0.2,
        extra: { isTwig: true, step: 0.08 * k },
      });
      if (b) twigs++;
    }
  }

  // ---- young roots (grow with the tree): explicit curves hugging the ground, away from the old stump (-x)
  const rootAz = [-1.05, -0.2, 0.7, 1.75];
  rootAz.forEach((az0, j) => {
    const Lr = (1.0 + rnd() * 0.7) * k, sd = rnd() * 10;
    const raw = [];
    for (let i = 0; i <= 40; i++) {
      const s = i / 40, rho = Lr * s;
      const az = az0 + 0.32 * Math.sin(s * 3.1 + sd) * s;
      const y = 0.27 * k * Math.exp(-rho / (0.2 * k)) + 0.03 * k - 0.17 * k * Math.pow(s, 2.4);
      raw.push(new V3(Math.cos(az) * rho, y, Math.sin(az) * rho));
    }
    // resample at a uniform step
    const st = 0.08 * k, pts = [raw[0].clone()];
    let acc = 0, want = st;
    for (let i = 1; i < raw.length; i++) {
      const seg = raw[i].distanceTo(raw[i - 1]);
      while (acc + seg >= want) { pts.push(raw[i - 1].clone().lerp(raw[i], (want - acc) / seg)); want += st; }
      acc += seg;
    }
    const b = addBranch(1, trunk, 0, pts[0], pts[1].clone().sub(pts[0]), { kind: 1, step: st });
    b.pts = pts;
    b.dirs = pts.map((p, i) => pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[Math.max(i - 1, 0)]).normalize());
    b.L = (pts.length - 1) * st;
    const n = pts.length;
    b.tp = new Float32Array(n);
    b.flex = new Float32Array(n);
    b.rFinal = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const s = i / (n - 1);
      b.tp[i] = -0.07 + 0.02 * j + s * 0.44;
      b.rFinal[i] = lerp(0.092, 0.02, Math.pow(s, 0.7)) * k * (1 + 0.5 * Math.exp(-(i * st) / (0.16 * k)));
    }
    b.tEnd = b.tp[n - 1];
    b.az = az0;
  });

  // ---- growth timing: tp = the G at which the shoot tip passes each point
  const VMAX = 30 * k; // a shoot never outruns 30 m per unit of G: the crown fills its envelope at every G
  for (const b of branches) {
    if (b.kind === 1) continue;
    const n = b.pts.length;
    b.tp = new Float32Array(n);
    const t0 = b.isTrunk ? 0 : b.parent.tp[b.attachI] + [0, 0.012, 0.02, 0.025, 0.03][b.order];
    for (let i = 0; i < n; i++) {
      const p = b.pts[i];
      let t;
      if (b.isTrunk) t = i <= iFork ? lerp(-0.08, GF, i / iFork) : arrival(p.x, p.y, p.z);
      else t = Math.max(arrival(p.x, p.y, p.z), t0 + (i * b.step) / VMAX);
      if (i > 0) t = Math.max(t, b.tp[i - 1] + 1e-4);
      b.tp[i] = t;
    }
    b.tEnd = b.tp[n - 1];
  }
  // ---- wind flexibility (0 = rigid trunk, 1 = twig)
  for (const b of branches) {
    if (b.kind === 1) continue;
    const n = b.pts.length;
    b.flex = new Float32Array(n);
    if (b.isTrunk) {
      for (let i = iFork + 1; i < n; i++) b.flex[i] = 0.42 * Math.pow((i - iFork) / (n - 1 - iFork), 1.5);
    } else {
      const f0 = b.parent.flex[b.attachI], fm = Math.max(f0, [0, 0.45, 0.75, 0.92, 1][b.order]);
      for (let i = 0; i < n; i++) b.flex[i] = f0 + (fm - f0) * Math.pow(i / Math.max(1, n - 1), 1.2);
    }
  }
  // ---- pipe model: radius from the wood carried downstream
  for (const b of branches) b.kids = [];
  for (const b of branches) if (b.parent && b.kind !== 1) b.parent.kids.push(b);
  const calcW = (b) => {
    if (b.W) return b.W[0];
    const n = b.pts.length;
    b.W = new Float32Array(n);
    const kids = b.kids.slice().sort((a, c) => c.attachI - a.attachI);
    let acc = 0, ki = 0;
    const wt = b.isTwig ? 0.5 : 1;
    for (let i = n - 1; i >= 0; i--) {
      while (ki < kids.length && kids[ki].attachI >= i) { acc += calcW(kids[ki]); ki++; }
      b.W[i] = (b.L - i * b.step) * wt + acc;
    }
    return b.W[0];
  };
  const Wtot = calcW(trunk);
  const EXP = 0.52, cR = (0.3 * k) / Math.pow(Wtot, EXP);
  for (const b of branches) {
    if (b.kind === 1) continue;
    const n = b.pts.length;
    let r = new Float32Array(n);
    const rTip = [0, 0.012, 0.008, 0.006, 0.0045][b.order] * k;
    for (let i = 0; i < n; i++) r[i] = Math.max(rTip, cR * Math.pow(b.W[i], EXP));
    for (let pass = 0; pass < 2; pass++) { // soften the steps at the forks
      const s = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        let a = 0, c = 0;
        for (let j = Math.max(0, i - 3); j <= Math.min(n - 1, i + 3); j++) { a += r[j]; c++; }
        s[i] = a / c;
      }
      r = s;
    }
    if (b.parent) {
      const rp = b.parent.rFinal[b.attachI], cap = rp * 0.84;
      for (let i = 0; i < n; i++) r[i] = Math.min(r[i] * (1 + 0.6 * Math.exp(-(i * b.step) / (0.7 * rp + 0.05 * k))), cap); // collar
    }
    if (b.isTrunk) for (let i = 0; i <= iFork; i++) r[i] *= 1 + 0.1 * (1 - i / iFork);
    b.rFinal = r;
  }

  const stump = { center: new V3(-0.4 * k, 0, 0.09 * k), radius: 0.56 * k, height: 0.46 * k };
  return { k, branches, trunk, iFork, lenFork: iFork * STEP, yF, yB, GF, GE, arrival, envTop, envHalf, rootAz, stump, twigs, fullHeight };
}

/** position (and unit tangent) of branch b at arc length l */
function sampleBranch(b, l, outP, outT) {
  const u = clamp(l / b.step, 0, b.pts.length - 1), i = Math.min(Math.floor(u), b.pts.length - 2), f = u - i;
  outP.copy(b.pts[i]).lerp(b.pts[i + 1], f);
  if (outT) outT.copy(b.dirs[i]).lerp(b.dirs[i + 1], f).normalize();
  return outP;
}
function sampleArr(arr, u) {
  const i = Math.min(Math.max(Math.floor(u), 0), arr.length - 2), f = clamp(u - i);
  return arr[i] + (arr[i + 1] - arr[i]) * f;
}
/** arc length of the tip of branch b at growth G */
function tipLen(b, G) {
  const tp = b.tp, n = tp.length;
  if (G <= tp[0]) return 0;
  if (G >= tp[n - 1]) return b.L;
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (tp[m] <= G) lo = m; else hi = m; }
  return (lo + (G - tp[lo]) / (tp[hi] - tp[lo])) * b.step;
}

function buildTipTable(sk) {
  const rows = sk.branches.length;
  const data = new Float32Array(G_COLS * rows * 4);
  const P = new V3();
  for (const b of sk.branches) {
    for (let j = 0; j < G_COLS; j++) {
      const G = G_MIN + ((G_MAX - G_MIN) * j) / (G_COLS - 1);
      const l = tipLen(b, G);
      sampleBranch(b, l, P);
      const o = (b.id * G_COLS + j) * 4;
      data[o] = P.x; data[o + 1] = P.y; data[o + 2] = P.z; data[o + 3] = l;
    }
  }
  const tex = new THREE.DataTexture(data, G_COLS, rows, THREE.RGBAFormat, THREE.FloatType);
  tex.minFilter = tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/* =============================================================================
 *  B. WOOD GEOMETRY — one tube per branch, merged; growth attributes per vertex
 * ========================================================================== */
function buildWoodGeometry(sk, radial) {
  const k = sk.k;
  const radFor = (b) => {
    if (b.kind === 1) return Math.max(5, Math.round(radial * 0.6));
    if (b.isTwig) return radial >= 12 ? 4 : 3;
    if (b.isTrunk) return radial;
    return [0, Math.round(radial * 0.75), Math.max(5, Math.round(radial * 0.5)), Math.max(4, Math.round(radial * 0.375))][b.order];
  };
  const plan = sk.branches.map((b) => {
    const every = b.isTwig || b.order >= 3 ? 2 : 1;
    const rings = [];
    for (let i = 0; i < b.pts.length; i += every) rings.push(i);
    if (rings[rings.length - 1] !== b.pts.length - 1) rings.push(b.pts.length - 1);
    return { b, rings, m: radFor(b) };
  });
  let nv = 0, ni = 0;
  for (const p of plan) { nv += p.rings.length * (p.m + 1); ni += (p.rings.length - 1) * p.m * 6; }
  const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
  const aG = new Float32Array(nv * 4), aH = new Float32Array(nv * 4);
  const idx = new Uint32Array(ni);
  let v = 0, ii = 0;
  const t = new V3(), n = new V3(), bn = new V3(), d = new V3();
  const hS = sk.stump.height;
  for (const { b, rings, m } of plan) {
    const np = b.pts.length;
    // parallel-transport frame along ALL points
    const frames = new Array(np);
    t.copy(b.dirs[0]);
    n.copy(Math.abs(t.y) < 0.9 ? UP : new V3(1, 0, 0)).addScaledVector(t, -t.dot(Math.abs(t.y) < 0.9 ? UP : new V3(1, 0, 0))).normalize();
    for (let i = 0; i < np; i++) {
      if (i === 0) t.copy(b.pts[1]).sub(b.pts[0]);
      else if (i === np - 1) t.copy(b.pts[i]).sub(b.pts[i - 1]);
      else t.copy(b.pts[i + 1]).sub(b.pts[i - 1]);
      t.normalize();
      n.addScaledVector(t, -n.dot(t)).normalize();
      frames[i] = [n.clone(), new V3().crossVectors(t, n).normalize()];
    }
    const nU = Math.max(1, Math.round((TAU * b.rFinal[0]) / (0.42 * k))); // écorce fine : nette quand la caméra s'approche
    const v0 = v;
    for (let r = 0; r < rings.length; r++) {
      const i = rings[r], c = b.pts[i], [fn, fb] = frames[i];
      for (let j = 0; j <= m; j++) {
        const th = (j / m) * TAU;
        d.copy(fn).multiplyScalar(Math.cos(th)).addScaledVector(fb, Math.sin(th));
        let rad = b.rFinal[i];
        if (b.isTrunk && c.y < 1.3 * k) { // root flare (lobes over the young roots) + callus roll at the lip of the stump
          const az = Math.atan2(d.z, d.x);
          let lobe = 0;
          for (const ra of sk.rootAz) lobe = Math.max(lobe, Math.pow(Math.max(0, Math.cos(az - ra)), 5));
          rad *= 1 + Math.exp(-c.y / (0.19 * k)) * (0.2 + 0.55 * lobe) + 0.13 * Math.exp(-Math.pow((c.y - hS) / (0.11 * k), 2)) * Math.max(0, -Math.cos(az) * 0.6 + 0.4);
        }
        pos[v * 3] = c.x; pos[v * 3 + 1] = c.y; pos[v * 3 + 2] = c.z;
        nrm[v * 3] = d.x; nrm[v * 3 + 1] = d.y; nrm[v * 3 + 2] = d.z;
        uv[v * 2] = (j / m) * nU; uv[v * 2 + 1] = (i * b.step) / (0.6 * k);
        aG[v * 4] = b.tp[i]; aG[v * 4 + 1] = i * b.step; aG[v * 4 + 2] = rad; aG[v * 4 + 3] = b.id;
        aH[v * 4] = b.flex[i]; aH[v * 4 + 1] = b.tEnd; aH[v * 4 + 2] = b.kind; aH[v * 4 + 3] = b.order;
        v++;
      }
    }
    for (let r = 0; r < rings.length - 1; r++) {
      for (let j = 0; j < m; j++) {
        const a = v0 + r * (m + 1) + j, bq = a + 1, c = a + (m + 1), dd = c + 1;
        idx[ii++] = a; idx[ii++] = bq; idx[ii++] = c;
        idx[ii++] = bq; idx[ii++] = dd; idx[ii++] = c;
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nrm, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setAttribute("aG", new THREE.BufferAttribute(aG, 4));
  g.setAttribute("aH", new THREE.BufferAttribute(aH, 4));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.boundingSphere = new THREE.Sphere(new V3(0, sk.fullHeight / 2, 0), sk.fullHeight);
  return { geometry: g, triangles: ni / 3 };
}

/* =============================================================================
 *  C. LEAVES — instanced folded cards
 * ========================================================================== */
function leafWidth(zb) {
  return Math.min(1, (Math.pow(zb, 0.75) * Math.pow(1 - zb, 1.15)) / 0.2796);
}
/** A lanceolate blade. Local: x across, y = upper face, z along (stalk at 0, tip at `length`). */
function makeLeafGeometry({ rows, cols = 1, petiole = 0.1, halfWidth = 0.19, camber = 0.1, cup = 0.045, splay = 0.55, length = 1, stalk = true, curl = 0 }) {
  const pos = [], nrm = [], uv = [], side = [], idx = [];
  for (const s of [-1, 1]) {
    const base = pos.length / 3;
    for (let r = 0; r < rows.length; r++) {
      const zb = rows[r], z = petiole + (1 - petiole) * zb;
      const wf = Math.max(leafWidth(zb), 0.045);
      for (let c = 0; c <= cols; c++) {
        const f = c / cols;
        const x = s * wf * halfWidth * f;
        const y = -camber * zb * zb + cup * f * f * wf - curl * f * f * zb * zb * 0.5;
        pos.push(x * length, y * length, z * length);
        const nx = s * splay * f * (cup > 0 ? 1 : 1), nzz = 2 * camber * zb * 0.9;
        const il = 1 / Math.hypot(nx, 1, nzz);
        nrm.push(nx * il, il, nzz * il);
        uv.push(0.5 + 0.5 * s * f * wf, z);
        side.push(s);
      }
    }
    for (let r = 0; r < rows.length - 1; r++) {
      for (let c = 0; c < cols; c++) {
        const a = base + r * (cols + 1) + c, b = a + 1, c2 = a + (cols + 1), d = c2 + 1;
        if (s > 0) idx.push(a, d, b, a, c2, d); else idx.push(a, b, d, a, d, c2);
      }
    }
  }
  if (stalk && petiole > 0) {
    const base = pos.length / 3, w = 0.011 * length, pz = (petiole + 0.03) * length;
    pos.push(-w, 0, 0, w, 0, 0, w, 0, pz, -w, 0, pz);
    for (let i = 0; i < 4; i++) { nrm.push(0, 1, 0); side.push(0); }
    uv.push(0.48, 0, 0.52, 0, 0.52, petiole, 0.48, petiole);
    idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(nrm), 3));
  g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uv), 2));
  g.setAttribute("aSide", new THREE.BufferAttribute(new Float32Array(side), 1));
  g.setIndex(idx);
  return g;
}

function buildLeaves(ctx, sk, o) {
  const rnd = ctx.rng("afrique-leaves|" + o.seed);
  const k = sk.k;
  const P = new V3(), T = new V3(), La = new V3(), D = new V3(), N = new V3(), X = new V3(), tA = new V3(), tB = new V3(), q = new V3();
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion();
  const cc = new V3(0, sk.yB + 1.7 * k, 0);
  const size = o.leafSize;
  // 1. a dense pool of candidate leaves on all the wood above the fork (thin wood carries more)
  const POOL = 3.2 * Math.max(1, o.leaves / 9000);
  const pool = [], tufts = [];
  for (const b of sk.branches) {
    if (b.kind === 1) continue;
    const start = b.isTrunk ? sk.lenFork + 0.5 * k : b.order === 1 ? 0.4 * k : 0.08 * k;
    let psi = rnd() * TAU;
    const add = (l, terminal, back = 0) => {
      sampleBranch(b, l, P, T);
      const u = l / b.step, tpL = sampleArr(b.tp, u), fx = sampleArr(b.flex, u), rw = sampleArr(b.rFinal, u);
      psi += 2.39996 + (rnd() - 0.5) * 0.6;
      lateralOf(T, psi, La, tA, tB);
      const alpha = terminal && back < 0.05 * k ? 0.25 + rnd() * 0.6 : 0.85 + rnd() * 0.55;
      D.copy(T).multiplyScalar(Math.cos(alpha)).addScaledVector(La, Math.sin(alpha));
      D.y -= 0.18 + rnd() * 0.42; // the blades hang a little
      D.normalize();
      N.copy(UP).addScaledVector(D, -D.y);
      if (N.lengthSq() < 1e-4) N.set(1, 0, 0);
      N.normalize();
      X.crossVectors(N, D).normalize();
      const roll = (rnd() - 0.5) * 1.3;
      N.multiplyScalar(Math.cos(roll)).addScaledVector(X, Math.sin(roll)).normalize();
      X.crossVectors(N, D).normalize();
      M.makeBasis(X, N, D);
      Q.setFromRotationMatrix(M);
      const lag = terminal ? b.tEnd - tpL : 0; // G écoulé entre le passage de la pointe ici et la fin du rameau
      const birth = terminal ? b.tp[0] + lag + 0.004 : tpL + 0.006 + rnd() * 0.035;
      // a leaf lives while it is in the outer shell of the crown: it is shed once the crown has grown past it
      let death = 9;
      const immortal = rw < 0.05 * k && rnd() < 0.35, shell = (1.3 + 0.6 * rnd()) * k, jit = rnd();
      if (!immortal && !terminal) {
        q.copy(P).sub(cc).normalize().multiplyScalar(shell).add(P);
        const da = sk.arrival(q.x, q.y, q.z);
        if (da < 1.55) death = Math.max(da + 0.02 + jit * 0.1, birth + 0.18);
      }
      const hr = terminal ? 0 : Math.min(rw, 0.05 * k);
      (terminal ? tufts : pool).push({
        x: P.x + La.x * hr, y: P.y + La.y * hr, z: P.z + La.z * hr, birth, death, qx: Q.x, qy: Q.y, qz: Q.z, qw: Q.w,
        size: lerp(size[0], size[1], rnd()) * k * (terminal ? 0.95 : 1), hue: rnd(), flex: fx, phase: rnd(), tuft: terminal ? b.id + 1 : 0, lag, tEnd: b.tEnd,
      });
    };
    let l = start + rnd() * 0.1 * k;
    while (l < b.L - 0.03 * k) {
      const rw = sampleArr(b.rFinal, l / b.step);
      add(l, false);
      l += (((rw < 0.012 * k ? 0.065 : rw < 0.03 * k ? 0.1 : rw < 0.07 * k ? 0.16 : 0.26) * k) / POOL) * (0.55 + 0.9 * rnd());
    }
    /* feuilles de pousse : un bouquet à la pointe, puis une feuille tous les 9 cm derrière elle ; elles voyagent avec la pointe
       du rameau (le shader lit la table des pointes avec un retard) -> une pousse n'est jamais un moignon nu qui sort de la cime */
    const reach = (b.isTwig ? 0 : b.order === 1 ? 1.5 : b.order === 2 ? 0.7 : 0.4) * k;
    for (let j = 0; j < 3; j++) add(b.L, true);
    for (let d = 0.05 * k; d < Math.min(reach, b.L - 0.1 * k); d += (0.045 + 0.035 * rnd()) * k) add(b.L - d, true, d);
  }
  // 2. pick from the pool, in birth order, what keeps the crown at its target fullness at every G
  pool.sort((a, b) => a.birth - b.birth);
  const want = (G) => o.leaves * (G <= 0.55 ? 0.4 * Math.pow(clamp((G - sk.GF) / (0.55 - sk.GF)), 1.4) : 0.4 + (0.6 * (G - 0.55)) / 0.45);
  const list = tufts.slice();
  let ci = 0;
  for (let G = sk.GF; G <= 1.0001; G += 0.005) {
    const batch = [];
    while (ci < pool.length && pool[ci].birth <= G) batch.push(pool[ci++]);
    if (!batch.length) continue;
    let alive = 0;
    for (const l of list) if (l.birth <= G && l.death > G) alive++;
    const p = Math.min(1, (want(G) - alive) / batch.length);
    for (const c of batch) if (rnd() < p) list.push(c);
  }

  // hero LOD: the low, inner leaves (what a camera 3 m from the trunk meets)
  const heroR = 2.7 * k, heroY = 6.6 * k;
  const cand = list.filter((l) => Math.hypot(l.x, l.z) < heroR && l.y < heroY).sort((a, b) => a.y + Math.hypot(a.x, a.z) - (b.y + Math.hypot(b.x, b.z)));
  const heroSet = new Set(cand.slice(0, o.heroLeaves));
  const sf = o.sortFrom;
  const dist = (l) => (l.x - sf[0]) ** 2 + (l.y - sf[1]) ** 2 + (l.z - sf[2]) ** 2;
  const pack = (arr) => {
    arr.sort((a, b) => dist(a) - dist(b));
    const n = arr.length, iA = new Float32Array(n * 4), iQ = new Float32Array(n * 4), iB = new Float32Array(n * 4), iC = new Float32Array(n * 2), iD = new Float32Array(n * 2);
    arr.forEach((l, i) => {
      iA.set([l.x, l.y, l.z, l.birth], i * 4);
      iQ.set([l.qx, l.qy, l.qz, l.qw], i * 4);
      iB.set([l.size, l.death, l.hue, l.flex], i * 4);
      iC.set([l.phase, l.tuft], i * 2);
      iD.set([l.lag, l.tEnd], i * 2);
    });
    return { n, iA, iQ, iB, iC, iD };
  };
  const hero = pack(list.filter((l) => heroSet.has(l)));
  const far = pack(list.filter((l) => !heroSet.has(l)));
  const mk = (base, d) => {
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index;
    for (const name of ["position", "normal", "uv", "aSide"]) g.setAttribute(name, base.attributes[name]);
    g.setAttribute("iA", new THREE.InstancedBufferAttribute(d.iA, 4));
    g.setAttribute("iQ", new THREE.InstancedBufferAttribute(d.iQ, 4));
    g.setAttribute("iB", new THREE.InstancedBufferAttribute(d.iB, 4));
    g.setAttribute("iC", new THREE.InstancedBufferAttribute(d.iC, 2));
    g.setAttribute("iD", new THREE.InstancedBufferAttribute(d.iD, 2));
    g.instanceCount = d.n;
    g.boundingSphere = new THREE.Sphere(new V3(0, sk.fullHeight / 2, 0), sk.fullHeight);
    return g;
  };
  const heroBase = makeLeafGeometry({ rows: [0, 0.1, 0.24, 0.4, 0.58, 0.76, 0.9, 1], cols: 1 });
  const farBase = makeLeafGeometry({ rows: [0, 0.16, 0.44, 0.78, 1], cols: 1, petiole: 0.06, stalk: false }); // contour lancéolé, plus de losange
  const births = list.map((l) => l.birth).sort((a, b) => a - b), deaths = list.map((l) => l.death).sort((a, b) => a - b);
  const countLE = (arr, x) => { let lo = 0, hi = arr.length; while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m] <= x) lo = m + 1; else hi = m; } return lo; };
  return {
    hero: mk(heroBase, hero), far: mk(farBase, far), total: list.length, pool: pool.length,
    triangles: hero.n * (heroBase.index.count / 3) + far.n * (farBase.index.count / 3),
    aliveAt: (G) => countLE(births, G) - countLE(deaths, G),
    list,
  };
}

/* =============================================================================
 *  D. THE OLD STUMP — static, grey, weathered
 * ========================================================================== */
function stumpRingsTexture(ctx) {
  return ctx.tex.canvas((g, W, H) => {
    const r = ctx.rng("afrique-stump-rings"), w = 512, h = 512;
    g.scale(W / w, H / h);
    g.fillStyle = "#4A443C";
    g.fillRect(0, 0, w, h);
    const cx = w * 0.45, cy = h * 0.54, R = w * 0.5;
    const grd = g.createRadialGradient(cx, cy, 4, w / 2, h / 2, R);
    grd.addColorStop(0, "#6B645A"); grd.addColorStop(0.55, "#8E887C"); grd.addColorStop(0.9, "#7C766A"); grd.addColorStop(1, "#5A544B");
    g.fillStyle = grd;
    g.beginPath(); g.arc(w / 2, h / 2, R, 0, TAU); g.fill();
    let rad = 3;
    while (rad < R) { // growth rings, centred on an off-centre pith
      const a1 = r() * TAU, a2 = r() * TAU, tt = (rad / R) ** 2;
      g.strokeStyle = r() < 0.55 ? `rgba(52,46,39,${0.3 + r() * 0.4})` : `rgba(176,170,156,${0.18 + r() * 0.25})`;
      g.lineWidth = 0.8 + r() * 1.7;
      g.beginPath();
      for (let i = 0; i <= 96; i++) {
        const a = (i / 96) * TAU, rr = rad * (1 + 0.035 * Math.sin(3 * a + a1) + 0.02 * Math.sin(7 * a + a2));
        const x = lerp(cx, w / 2, tt) + Math.cos(a) * rr, y = lerp(cy, h / 2, tt) + Math.sin(a) * rr;
        if (i) g.lineTo(x, y); else g.moveTo(x, y);
      }
      g.closePath(); g.stroke();
      rad += 3 + r() * 6.5;
    }
    for (let i = 0; i < 14; i++) { // radial drying cracks
      const a = r() * TAU, r0 = (0.04 + r() * 0.5) * R, r1 = R * (0.86 + r() * 0.2), wd = (2.5 + r() * 8) / R, bend = (r() - 0.5) * 0.25;
      g.fillStyle = `rgba(22,19,16,${0.75 + r() * 0.2})`;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      g.quadraticCurveTo(cx + Math.cos(a + bend) * (r0 + r1) / 2, cy + Math.sin(a + bend) * (r0 + r1) / 2, w / 2 + Math.cos(a - wd) * r1, h / 2 + Math.sin(a - wd) * r1);
      g.lineTo(w / 2 + Math.cos(a + wd) * r1, h / 2 + Math.sin(a + wd) * r1);
      g.quadraticCurveTo(cx + Math.cos(a + bend + 0.02) * (r0 + r1) / 2, cy + Math.sin(a + bend + 0.02) * (r0 + r1) / 2, cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      g.fill();
    }
    g.globalAlpha = 0.09; // old saw marks
    for (let i = 0; i < 70; i++) {
      g.strokeStyle = r() < 0.5 ? "#26221E" : "#C2BCAE";
      g.lineWidth = 1 + r();
      const y = r() * h;
      g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + (r() - 0.5) * 34); g.stroke();
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 1100; i++) { // dirt and lichen
      g.fillStyle = r() < 0.6 ? `rgba(38,34,29,${r() * 0.28})` : `rgba(196,192,176,${r() * 0.22})`;
      const s = 1 + r() * 4;
      g.fillRect(r() * w, r() * h, s, s);
    }
    g.fillStyle = "rgba(20,17,14,0.8)"; // the rotten pith
    g.beginPath(); g.ellipse(cx, cy, 9, 6, 0.6, 0, TAU); g.fill();
  }, 1024, 1024, { key: "afrique-stump-rings-4", srgb: true, anisotropy: 4 });
}

function buildStump(ctx, sk) {
  const k = sk.k, nz = ctx.noise;
  const { center: c, radius: R0, height: hS } = sk.stump;
  const NT = 96, NY = 14, yLow = -0.14 * k;
  const pos = [], uv = [], col = [], idx = [];
  const rimR = new Float32Array(NT + 1), rimY = new Float32Array(NT + 1);
  const BARK = [1.05, 1.4, 1.9], BARE = [2.5, 4.7, 7.4];
  for (let iy = 0; iy <= NY; iy++) {
    const vv = iy / NY;
    for (let it = 0; it <= NT; it++) {
      const th = (it / NT) * TAU, cs = Math.cos(th), sn = Math.sin(th);
      const yTop = hS + 0.05 * k * Math.cos(th - 0.8) + 0.018 * k * nz.simplex2(cs * 3 + 5, sn * 3);
      const y = lerp(yLow, yTop, vv);
      const lob = Math.pow(0.5 + 0.5 * Math.cos(5 * th + 1.3 + 0.5 * Math.sin(2 * th)), 2);
      const fl = Math.exp(-Math.max(y, 0) / (0.15 * k));
      const irr = 1 + 0.07 * nz.simplex2(cs * 1.3 + 9, sn * 1.3) + 0.03 * nz.simplex3(cs * 4 + 3, sn * 4, (y * 3) / k);
      let R = R0 * irr * (1 + fl * (0.1 + 0.42 * lob)) * (1 - 0.05 * vv);
      const bm = smooth(-0.02, 0.1, nz.fbm3(cs * 1.7, sn * 1.7, (y * 2.4) / k + 4, 3) + (1 - vv) * 0.3 - 0.16); // bark remnants
      R += bm * 0.02 * k;
      if (iy === NY) { rimR[it] = R - 0.03 * k; rimY[it] = yTop; }
      pos.push(c.x + cs * R, y, c.z + sn * R);
      uv.push((it / NT) * 10, y / (0.32 * k));
      const g = 0.82 + 0.3 * nz.simplex3(cs * 5, sn * 5, (y * 6) / k), damp = lerp(0.62, 1, smooth(0, 0.22 * k, y));
      for (let ch = 0; ch < 3; ch++) col.push(lerp(BARE[ch], BARK[ch], bm) * g * damp);
    }
  }
  for (let iy = 0; iy < NY; iy++) {
    for (let it = 0; it < NT; it++) {
      const a = iy * (NT + 1) + it, b = a + 1, cc = a + NT + 1, d = cc + 1;
      idx.push(a, cc, b, b, cc, d);
    }
  }
  // old roots: static grey tubes diving into the ground along the buttress lobes
  const tube = (pts, r0, r1, m) => {
    const base = pos.length / 3, np = pts.length, t = new V3(), n = new V3(0, 1, 0), bn = new V3(), d = new V3();
    for (let i = 0; i < np; i++) {
      t.copy(pts[Math.min(i + 1, np - 1)]).sub(pts[Math.max(i - 1, 0)]).normalize();
      n.addScaledVector(t, -n.dot(t)).normalize();
      bn.crossVectors(t, n);
      const rr = lerp(r0, r1, Math.pow(i / (np - 1), 0.8));
      for (let j = 0; j <= m; j++) {
        const th = (j / m) * TAU;
        d.copy(n).multiplyScalar(Math.cos(th)).addScaledVector(bn, Math.sin(th));
        const w = 1 + 0.12 * nz.simplex2(i * 0.7 + j, th * 2);
        pos.push(pts[i].x + d.x * rr * w, pts[i].y + d.y * rr * w * 0.8, pts[i].z + d.z * rr * w);
        uv.push((j / m) * 2, i * 0.3);
        const g = 0.8 + 0.3 * nz.simplex2(i * 0.9, j * 1.3 + 7);
        for (let ch = 0; ch < 3; ch++) col.push(lerp(BARE[ch], BARK[ch], 0.55) * g * 0.8);
      }
    }
    for (let i = 0; i < np - 1; i++) for (let j = 0; j < m; j++) {
      const a = base + i * (m + 1) + j, b = a + 1, cc = a + m + 1, dd = cc + 1;
      idx.push(a, b, cc, b, dd, cc);
    }
  };
  for (let nL = 0; nL < 5; nL++) {
    const th0 = (TAU * nL - 1.3) / 5;
    if (Math.cos(th0) > 0.55) continue; // not under the young trunk (which stands on the +x side of the stump)
    const Lr = (0.9 + 0.5 * (0.5 + 0.5 * nz.simplex2(nL * 3.1, 2))) * k, pts = [];
    for (let i = 0; i <= 10; i++) {
      const s = i / 10, rho = R0 * 0.85 + Lr * s, th = th0 + 0.25 * Math.sin(s * 2.5 + nL) * s;
      pts.push(new V3(c.x + Math.cos(th) * rho, 0.2 * k * Math.exp(-s * 3.2) - 0.02 * k - 0.16 * k * s * s, c.z + Math.sin(th) * rho));
    }
    tube(pts, 0.13 * k, 0.035 * k, 7);
  }
  const side = new THREE.BufferGeometry();
  side.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
  side.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uv), 2));
  side.setAttribute("color", new THREE.BufferAttribute(new Float32Array(col), 3));
  side.setIndex(idx);
  side.computeVertexNormals();

  // the cut face: rings from the rim to the pith, slightly dished, with the saw tilt of the rim
  const tp = [], tu = [], ti = [], NR = 5;
  for (let ir = 0; ir <= NR; ir++) {
    const f = ir / NR;
    for (let it = 0; it <= NT; it++) {
      const th = (it / NT) * TAU, cs = Math.cos(th), sn = Math.sin(th), R = rimR[it] * (ir === NR ? 1.04 : f);
      const y = lerp(hS, rimY[it], f) - 0.012 * k * (1 - f * f) + 0.006 * k * nz.simplex2(cs * R * 6, sn * R * 6) - (ir === NR ? 0.02 * k : 0);
      tp.push(c.x + cs * R, y, c.z + sn * R);
      tu.push(0.5 + (cs * R) / (2.25 * R0), 0.5 + (sn * R) / (2.25 * R0));
    }
  }
  for (let ir = 0; ir < NR; ir++) for (let it = 0; it < NT; it++) {
    const a = ir * (NT + 1) + it, b = a + 1, cc = a + NT + 1, d = cc + 1;
    ti.push(a, cc, b, b, cc, d);
  }
  const top = new THREE.BufferGeometry();
  top.setAttribute("position", new THREE.BufferAttribute(new Float32Array(tp), 3));
  top.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(tu), 2));
  top.setIndex(ti);
  top.computeVertexNormals();
  return { side, top, triangles: (idx.length + ti.length) / 3 };
}

/* =============================================================================
 *  E. TREE SHADERS
 * ========================================================================== */
const TREE_PARS = /* glsl */ `
uniform sampler2D uTips;
uniform vec4 uGrow;   // G, table column (float), last column, full height
uniform vec4 uWindA;  // time, sway amplitude (m), gust: seconds since t0 (< 0: none), gust strength (m)
uniform vec4 uWindB;  // gust travel dir x,z · breeze dir x,z
float afGustE(vec3 p) {
  float tau = uWindA.z - dot(p.xz, uWindB.xy) / 16.0;
  if (tau <= 0.0) return 0.0;
  return (1.0 - exp(-9.0 * tau)) * exp(-1.6 * tau) + 0.35 * exp(-1.2 * tau) * sin(7.5 * tau) * (1.0 - exp(-4.0 * tau));
}
vec3 afBend(vec3 p, float flex, float e) {
  float hn = clamp(p.y / uGrow.w, 0.0, 1.0);
  float w = hn * hn * 0.5 + flex * 0.5;
  float t = uWindA.x;
  float ph = t * 1.15 + p.x * 0.31 + p.z * 0.23;
  vec2 d = uWindB.zw * (sin(ph) * 0.6 + sin(ph * 2.27 + 1.3) * 0.25 + 0.3)
         + vec2(-uWindB.w, uWindB.z) * (sin(t * 0.83 + p.y * 0.4 + 2.0) * 0.4);
  d = d * uWindA.y + uWindB.xy * (uWindA.w * e);
  p.xz += d * w;
  p.y -= dot(d, d) * w * w * 0.3;
  return p;
}`;
const WOOD_PARS = TREE_PARS + /* glsl */ `
attribute vec4 aG;   // tip-passing G, arc length (m), final radius (m), table row
attribute vec4 aH;   // flex, G at which the branch is finished, kind (0 branch, 1 root), order
varying vec3 vWood;`;
const WOOD_BEGIN = /* glsl */ `
float afI = floor(uGrow.y);
int afRow = int(aG.w + 0.5);
vec4 afTip = mix(texelFetch(uTips, ivec2(int(afI), afRow), 0),
                 texelFetch(uTips, ivec2(int(min(afI + 1.0, uGrow.z)), afRow), 0), uGrow.y - afI);
float afDist = afTip.w - aG.y;                     // metres behind the growing tip (<= 0: not grown yet)
float afAge = clamp((uGrow.x - aG.x) / max(1.0 - aG.x, 0.3), 0.0, 1.0);
float afR = aG.z * (0.12 + 0.88 * pow(afAge, 0.45)) * sqrt(clamp(afDist / 0.06, 0.0, 1.0));
float afDp = max(afDist, 0.0);                     // la pousse s'effile vers sa pointe (jamais un moignon)
if (aH.z < 0.5) afR = min(afR, 0.002 + afDp * (0.007 + 0.022 * afDp));
vec3 afC = afDist > 0.0 ? position : afTip.xyz;    // vertices ahead of the tip collapse onto it
vec3 transformed = afBend(afC + normal * afR, aH.x, afGustE(afC));
vWood = vec3((1.0 - smoothstep(0.25, 1.1, afDist)) * (1.0 - smoothstep(0.0, 0.12, uGrow.x - aH.y)),
             1.0 - smoothstep(0.0, 0.22, uGrow.x - aG.x), 0.0) * step(aH.z, 0.5);`;

const LEAF_PARS = TREE_PARS + /* glsl */ `
attribute vec4 iA;    // attach point xyz, birth G
attribute vec4 iQ;    // orientation (quaternion)
attribute vec4 iB;    // size (m), death G, hue 0..1, flex
attribute vec2 iC;    // phase 0..1, feuille de pousse : rang de la table des pointes + 1 (0 = feuille fixe)
attribute vec2 iD;    // feuille de pousse : retard sur la pointe (en G), G de fin du rameau
attribute float aSide;
uniform vec4 uLeaf;   // opening span (G), fold angle (rad), flutter gain, -
uniform vec3 uLeafYoung; uniform vec3 uLeafOld; uniform vec3 uLeafTint;
uniform vec4 uCrown;  // enveloppe de la cime à G : centre y, demi-largeur, demi-hauteur, -
uniform vec3 uSunL;   // direction du soleil dans le repère de l'arbre
varying vec3 vLeafCol; varying vec3 vLeafTr; varying vec2 vLeafUv;
vec3 afRot(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
vec3 afHue(vec3 c, float a) { const vec3 k = vec3(0.57735); return max(c * cos(a) + cross(k, c) * sin(a) + k * (dot(k, c) * (1.0 - cos(a))), 0.0); }`;
const LEAF_BODY = /* glsl */ `
vec3 lfAt = iA.xyz; float lfTuft = 1.0;
float lfAge = uGrow.x - iA.w;
if (iC.y > 0.5) {                                  // feuille de pousse : elle suit la pointe de son rameau, à son retard
  float lfCol = clamp((min(uGrow.x, iD.y) - iD.x - (${G_MIN.toFixed(4)})) * ${((G_COLS - 1) / (G_MAX - G_MIN)).toFixed(5)}, 0.0, uGrow.z);
  float lfI = floor(lfCol); int lfRow = int(iC.y - 0.5);
  vec4 lfTip = mix(texelFetch(uTips, ivec2(int(lfI), lfRow), 0), texelFetch(uTips, ivec2(int(min(lfI + 1.0, uGrow.z)), lfRow), 0), lfCol - lfI);
  lfAt = lfTip.xyz; lfTuft = smoothstep(0.03, 0.4, lfTip.w);
  lfAge = lfAge < 0.0 ? -1.0 : iD.x + 0.035 + max(uGrow.x - iD.y, 0.0);   // son âge = le temps depuis le passage de la pointe
}
float lfX = max(lfAge, 0.0) / uLeaf.x;
float lfOpen = 1.0 - exp(-4.0 * lfX) * (cos(3.0 * lfX) + 1.33333 * sin(3.0 * lfX));   // damped spring, ratio 0.8
float lfLive = step(0.0, lfAge) * (1.0 - smoothstep(iB.y - 0.06, iB.y, uGrow.x)) * lfTuft;
float lfK = 0.1 + 0.3 * fract(iC.x * 3.71), lfTw = (fract(iC.x * 5.93) - 0.5) * 0.5;   // chaque limbe a sa retombée et sa vrille
vec3 lfB = vec3(position.x, position.y - lfK * position.z * position.z + lfTw * position.x * position.z, position.z);
vec3 lfNb = normalize(normal + vec3(-lfTw * position.z, 0.0, 2.0 * lfK * position.z - lfTw * position.x));
float lfFold = (1.0 - lfOpen) * uLeaf.y * aSide;
float lfC = cos(lfFold), lfS = sin(lfFold);
vec3 lfP = vec3(lfB.x * lfC - lfB.y * lfS, lfB.x * lfS + lfB.y * lfC, lfB.z);
vec3 lfN = vec3(lfNb.x * lfC - lfNb.y * lfS, lfNb.x * lfS + lfNb.y * lfC, lfNb.z);
float lfPi = (1.0 - lfOpen) * 0.85;                // the folded leaf stands along its shoot, then lowers into place
float lfPc = cos(lfPi), lfPs = sin(lfPi);
lfP = vec3(lfP.x, lfP.y * lfPc + lfP.z * lfPs, -lfP.y * lfPs + lfP.z * lfPc);
lfN = vec3(lfN.x, lfN.y * lfPc + lfN.z * lfPs, -lfN.y * lfPs + lfN.z * lfPc);
float lfE = afGustE(lfAt);
float lfW = (uWindA.y * 2.2 + uWindA.w * lfE * 0.5) * uLeaf.z;
float lfA1 = sin(uWindA.x * (5.1 + iC.x * 0.5) + iC.x * 6.2832) * lfW * 2.0;
float lfA2 = sin(uWindA.x * (3.3 + iC.x * 0.4) + iC.x * 17.0) * lfW * 0.7;
lfP.y += lfP.x * lfA1 + lfP.z * lfA2;
lfN = normalize(lfN - vec3(lfA1, 0.0, lfA2) * lfN.y);
vec3 afPos = afBend(lfAt, iB.w, lfE) + afRot(iQ, lfP * (iB.x * (0.18 + 0.82 * lfOpen) * lfLive));
vec3 afNrm = afRot(iQ, lfN);
float lfM = smoothstep(0.02, 0.24, lfAge);
/* la couleur : une teinte par feuille (±12°), une valeur par feuille (±18 %), des touffes voisines de teintes voisines ;
   olive doré du côté du soleil, vert profond à l'ombre et au cœur de la cime */
vec3 lfRel = (lfAt - vec3(0.0, uCrown.x, 0.0)) / vec3(uCrown.y, uCrown.z, uCrown.y);
float lfOut = length(lfRel);
float lfLit = 0.5 + 0.5 * dot(lfRel / max(lfOut, 1e-3), uSunL);
float lfNz = sin(iA.x * 1.9 + iA.y * 1.3) * sin(iA.z * 1.7 - iA.y * 0.9);
float lfHue = (iB.z - 0.5) * 0.7 + lfNz * 0.24 + (0.5 - lfLit) * 0.4;
float lfVal = (1.0 + (fract(iC.x * 7.31) - 0.5) * 0.3 + lfNz * 0.06) * mix(0.76, 1.2, lfLit) * mix(0.7, 1.0, smoothstep(0.3, 0.95, lfOut));
vLeafCol = afHue(mix(uLeafYoung, uLeafOld, lfM), lfHue) * lfVal;
vLeafTr = afHue(uLeafTint, lfHue) * lfVal * mix(1.25, 0.85, lfM);
vLeafUv = uv;`;
const LEAF_RE = /* glsl */ `
uniform vec2 uLeafT;   // back-face transmission, view-aligned transmission
void RE_Direct_Leaf( in IncidentLight directLight, in vec3 geometryPosition, in vec3 geometryNormal, in vec3 geometryViewDir, in vec3 geometryClearcoatNormal, in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 afS0 = reflectedLight.directSpecular;
	RE_Direct_Physical( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	reflectedLight.directSpecular = afS0 + min( ( reflectedLight.directSpecular - afS0 ) * 0.4, vec3( 0.25 ) );   // pas d'éclat blanc sur la tranche d'une feuille
	float afBack = max( dot( -geometryNormal, directLight.direction ), 0.0 );
	float afVL = max( dot( -directLight.direction, geometryViewDir ), 0.0 );
	reflectedLight.directDiffuse += directLight.color * vLeafTr * ( RECIPROCAL_PI * ( uLeafT.x * afBack + uLeafT.y * afVL * afVL * afVL ) );
}
#undef RE_Direct
#define RE_Direct RE_Direct_Leaf`;
/* bois mat : la carte de normales s'éteint à l'incidence rasante et le spéculaire direct est coupé
   (à contre-jour ils dessinaient des filets clairs hachés le long du contour du tronc) */
const matteWood = (frag) => frag
  .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = normalize( mix( nonPerturbedNormal, normal, smoothstep( 0.12, 0.6, abs( dot( nonPerturbedNormal, normalize( vViewPosition ) ) ) ) ) );")
  .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\nreflectedLight.directSpecular = vec3( 0.0 );");
const GLOW_FRAG = (tint) => /* glsl */ `
{ float afV = max( dot( -uSunV, normalize( vViewPosition ) ), 0.0 );
  totalEmissiveRadiance += ${tint} * uSunC * ( afV * afV * afV * 0.35 ); }`;

function makeWoodMaterials(ctx, U) {
  const m = ctx.mat.bark({ repeat: [1, 1], color: "#C4BDB4" });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n" + WOOD_PARS).replace("#include <begin_vertex>", WOOD_BEGIN);
    sh.fragmentShader = matteWood(sh.fragmentShader)
      .replace("#include <common>", "#include <common>\nvarying vec3 vWood; uniform vec3 uFresh; uniform vec3 uYoungWood;")
      .replace("#include <map_fragment>", "#include <map_fragment>\ndiffuseColor.rgb = mix( diffuseColor.rgb, uYoungWood * ( 0.5 + diffuseColor.g * 6.0 ), vWood.y * 0.6 );\ndiffuseColor.rgb = mix( diffuseColor.rgb, uFresh * ( 0.75 + diffuseColor.g * 3.0 ), vWood.x );");
  };
  m.customProgramCacheKey = () => "afrique-tree-wood-5";
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n" + WOOD_PARS).replace("#include <begin_vertex>", WOOD_BEGIN);
  };
  depth.customProgramCacheKey = () => "afrique-tree-wood-depth-5";
  return { m, depth };
}

function makeLeafMaterials(U) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = "#undef USE_ENVMAP\n" + sh.vertexShader
      .replace("#include <common>", "#include <common>\n" + LEAF_PARS)
      .replace("#include <beginnormal_vertex>", LEAF_BODY + "\nvec3 objectNormal = afNrm;")
      .replace("#include <begin_vertex>", "vec3 transformed = afPos;")
      .replace("#include <shadowmap_vertex>", SHADOW_VERT_THIN);
    sh.fragmentShader = "#undef USE_ENVMAP\n" + sh.fragmentShader // no image-based light on 9000 leaves: the hemisphere light does it
      .replace("#include <common>", "#include <common>\nvarying vec3 vLeafCol; varying vec3 vLeafTr; varying vec2 vLeafUv; uniform vec3 uSunV; uniform vec3 uSunC;")
      .replace("#include <color_fragment>", "#include <color_fragment>\n" + LEAF_FACE)
      .replace("#include <lights_physical_pars_fragment>", "#include <lights_physical_pars_fragment>\n" + LEAF_RE)
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n" + GLOW_FRAG("vLeafTr"));
  };
  m.customProgramCacheKey = () => "afrique-tree-leaf-4";
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  depth.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n" + LEAF_PARS).replace("#include <begin_vertex>", LEAF_BODY + "\nvec3 transformed = afPos;");
  };
  depth.customProgramCacheKey = () => "afrique-tree-leaf-depth-4";
  return { m, depth };
}

/* le limbe : dessous plus sombre, nervure médiane en creux, bords un peu plus clairs (uv.x = 0,5 sur la nervure) */
const LEAF_FACE = /* glsl */ `
{ float lfRib = abs( vLeafUv.x - 0.5 );
  diffuseColor.rgb *= vLeafCol * ( gl_FrontFacing ? 1.0 : 0.62 ) * ( 0.84 + 0.4 * smoothstep( 0.0, 0.3, lfRib ) ) * ( 0.66 + 0.34 * smoothstep( 0.01, 0.045, lfRib ) ); }`;

const _sunW = new V3(), _invW = new THREE.Matrix4();
function sunSetter(U) {
  const world = new V3(0, 1, 0);
  U.uSunV = { value: new V3(0, 1, 0) };
  U.uSunC = { value: new THREE.Color(0, 0, 0) };
  return {
    world,
    set(dir, color, intensity = 1) {
      if (!dir || !color) { U.uSunC.value.setRGB(0, 0, 0); return; }
      if (dir.isVector3) world.copy(dir); else world.set(dir[0], dir[1], dir[2]);
      world.normalize();
      U.uSunC.value.set(color).multiplyScalar(intensity);
    },
    hook: (renderer, scene, camera) => { U.uSunV.value.copy(_sunW.copy(world)).transformDirection(camera.matrixWorldInverse); },
  };
}

/* =============================================================================
 *  F. tree()
 * ========================================================================== */
export function tree(ctx, opts = {}) {
  const o = { seed: 7, fullHeight: 10.5, radial: 16, leaves: 9000, heroLeaves: 1600, stump: true, key: null, leafSize: [0.2, 0.3], sortFrom: [0, 3, 40], ...opts };
  o.leaves = Math.max(100, Math.round(o.leaves));
  const key = o.key || `afrique-tree-4d|${o.seed}|${o.fullHeight}|${o.radial}|${o.leaves}|${o.heroLeaves}|${o.stump ? 1 : 0}|${o.leafSize}|${o.sortFrom}`;
  const data = ctx.memo(key, () => {
    const sk = buildSkeleton(ctx, o.seed, o.fullHeight);
    const d = { sk, wood: buildWoodGeometry(sk, o.radial), tips: buildTipTable(sk), leaves: buildLeaves(ctx, sk, o), stump: o.stump ? buildStump(ctx, sk) : null };
    // silhouette as a function of G (65 samples): height, crown radius
    const NS = 65, P = new V3();
    d.hTab = new Float32Array(NS); d.rTab = new Float32Array(NS);
    for (let j = 0; j < NS; j++) {
      const G = j / (NS - 1);
      let h = 0, rr = 0;
      for (const b of sk.branches) {
        if (b.kind === 1 || G <= b.tp[0]) continue;
        sampleBranch(b, tipLen(b, G), P);
        h = Math.max(h, P.y);
        rr = Math.max(rr, Math.hypot(P.x, P.z));
      }
      d.hTab[j] = h; d.rTab[j] = rr;
    }
    return d;
  });
  const { sk } = data, k = sk.k;

  const U = {
    uTips: { value: data.tips },
    uGrow: { value: new THREE.Vector4(0.55, 0, G_COLS - 1, o.fullHeight) },
    uWindA: { value: new THREE.Vector4(0, 0.05, -1, 0) },
    uWindB: { value: new THREE.Vector4(1, 0, 0.96, 0.28) },
    uFresh: { value: new THREE.Color(WOOD_FRESH) },
    uYoungWood: { value: new THREE.Color("#4F4A30") },
    uLeaf: { value: new THREE.Vector4(0.045, 1.22, 1, 0) },
    uLeafYoung: { value: new THREE.Color(LEAF_YOUNG) },
    uLeafOld: { value: new THREE.Color(LEAF_OLD) },
    uLeafTint: { value: new THREE.Color(LEAF_TINT) },
    uLeafT: { value: new THREE.Vector2(0.6, 0.4) },
    uCrown: { value: new THREE.Vector4(4, 2, 2, 0) },
    uSunL: { value: new V3(0, 1, 0) },
  };
  const sun = sunSetter(U);

  const group = new THREE.Group();
  group.name = "tree";
  const woodMat = makeWoodMaterials(ctx, U);
  const wood = new THREE.Mesh(data.wood.geometry, woodMat.m);
  wood.customDepthMaterial = woodMat.depth;
  wood.castShadow = wood.receiveShadow = true;
  wood.frustumCulled = false;
  wood.name = "tree-wood";
  group.add(wood);

  const leafMat = makeLeafMaterials(U);
  const leaves = [data.leaves.hero, data.leaves.far].map((g, i) => {
    const m = new THREE.Mesh(g, leafMat.m);
    m.customDepthMaterial = leafMat.depth;
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    m.name = i ? "tree-leaves" : "tree-leaves-hero";
    m.onBeforeRender = (r, sc, cam) => { sun.hook(r, sc, cam); U.uSunL.value.copy(sun.world).transformDirection(_invW.copy(group.matrixWorld).invert()); };
    group.add(m);
    return m;
  });

  let stump = null;
  if (data.stump) {
    stump = new THREE.Group();
    stump.name = "tree-stump";
    const sideMat = ctx.mat.bark({ repeat: [1, 1] });
    sideMat.vertexColors = true;
    sideMat.onBeforeCompile = (sh) => { sh.fragmentShader = matteWood(sh.fragmentShader); };
    sideMat.customProgramCacheKey = () => "afrique-stump-side-4";
    const topMat = new THREE.MeshStandardMaterial({ map: stumpRingsTexture(ctx), roughness: 0.94, metalness: 0 });
    const side = new THREE.Mesh(data.stump.side, sideMat), top = new THREE.Mesh(data.stump.top, topMat);
    for (const m of [side, top]) { m.castShadow = m.receiveShadow = true; stump.add(m); }
    group.add(stump);
  }

  const tab = (arr, G) => sampleArr(arr, clamp(G) * (arr.length - 1));
  const P = new V3(), T = new V3();
  const trunkTopAt = (G) => sampleBranch(sk.trunk, tipLen(sk.trunk, G), P).toArray();
  const top1 = sampleBranch(sk.trunk, sk.trunk.L, P, T).toArray(), topDir = T.toArray();
  const leafLift = 0.2 * k;
  const anchors = {
    base: [0, 0, 0],
    collar: [sk.stump.center.x + sk.stump.radius * 0.55, sk.stump.height, sk.stump.center.z],
    fork: sk.trunk.pts[sk.iFork].toArray(),
    trunkTopAt,
    crownTopAt: (G) => { const p = trunkTopAt(G); return [p[0], Math.max(p[1], tab(data.hTab, G)) + leafLift * smooth(0.02, 0.2, G), p[2]]; },
    topShoot: top1, topShootDir: topDir,
    stumpCenter: [sk.stump.center.x, sk.stump.height, sk.stump.center.z], stumpRadius: sk.stump.radius, stumpHeight: sk.stump.height,
  };
  const heightAt = (G) => tab(data.hTab, G) + leafLift * smooth(0.02, 0.2, G);
  const bounds = {
    height: heightAt(1), radius: tab(data.rTab, 1) + leafLift,
    heightAt,
    crownAt: (G) => {
      const h = heightAt(G), lo = Math.min(sk.yF + 0.2 * k, h);
      return { center: [0, (h + lo) / 2, 0], radius: [tab(data.rTab, G) + leafLift, (h - lo) / 2] };
    },
  };
  let time = 0, gust = null;
  const refreshGust = () => {
    if (!gust) { U.uWindA.value.z = -1; U.uWindA.value.w = 0; return; }
    U.uWindA.value.z = time - gust.t0;
    U.uWindA.value.w = gust.strength;
  };
  const api = {
    group, wood, leaves, stump, anchors, bounds, uniforms: U,
    setGrowth(G) {
      const g = clamp(G, G_MIN, G_MAX);
      U.uGrow.value.x = g;
      U.uGrow.value.y = ((g - G_MIN) / (G_MAX - G_MIN)) * (G_COLS - 1);
      const hb = Math.max(0.4 * k, (sk.envTop(g) - sk.yB) / 2);
      U.uCrown.value.set(sk.yB + hb, Math.max(0.4 * k, sk.envHalf(g)), hb, 0);
    },
    setTime(t) { time = t; U.uWindA.value.x = t; refreshGust(); },
    setWind({ dir = null, sway = null } = {}) {
      if (dir) { const l = Math.hypot(dir[0], dir[1]) || 1; U.uWindB.value.z = dir[0] / l; U.uWindB.value.w = dir[1] / l; }
      if (sway !== null) U.uWindA.value.y = sway;
    },
    setGust(g) {
      if (!g) { gust = null; refreshGust(); return; }
      const d = g.dir || [1, 0], l = Math.hypot(d[0], d[1]) || 1;
      gust = { t0: g.t0 ?? 0, strength: g.strength ?? 0.8 };
      U.uWindB.value.x = -d[0] / l; U.uWindB.value.y = -d[1] / l; // the crown goes away from where the wind comes from
      refreshGust();
    },
    setLeafShadows(on) { for (const m of leaves) m.castShadow = !!on; },
    setSun: sun.set,
    worldOf(p) { group.updateMatrixWorld(); return new V3(p[0], p[1], p[2]).applyMatrix4(group.matrixWorld); },
    stats: {
      branches: sk.branches.filter((b) => !b.isTwig && b.kind === 0).length, twigs: sk.twigs, woodTriangles: data.wood.triangles,
      leaves: data.leaves.total, leavesAliveAt: data.leaves.aliveAt, leafTriangles: data.leaves.triangles,
      stumpTriangles: data.stump ? data.stump.triangles : 0,
    },
  };
  api.setGrowth(0.55);
  return api;
}

/* =============================================================================
 *  G. FLOWERS — textures
 * ========================================================================== */
function canvasToTexture(cv, fill, { anisotropy = 1 } = {}) {
  const w = cv.width, h = cv.height;
  const src = cv.getContext("2d").getImageData(0, 0, w, h).data;
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const si = (y * w + x) * 4, di = ((h - 1 - y) * w + x) * 4, a = src[si + 3];
      if (a < 40) { out[di] = fill[0]; out[di + 1] = fill[1]; out[di + 2] = fill[2]; } // no dark fringe in the mipmaps
      else { out[di] = src[si]; out[di + 1] = src[si + 1]; out[di + 2] = src[si + 2]; }
      out[di + 3] = a;
    }
  }
  const tex = new THREE.DataTexture(out, w, h, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/** 256 x 256: left half = one papery petal (stalk end at the bottom), top right = the brown centre, bottom right = stem. */
function nearAtlas(ctx) {
  return ctx.memo("afrique-flower-near-atlas-5", () => {
    const cv = document.createElement("canvas");
    cv.width = cv.height = 256;
    const g = cv.getContext("2d"), r = ctx.rng("afrique-petal-atlas");
    const px = (u) => u * 128, py = (v) => 256 - v * 256;
    g.save();
    g.beginPath();
    g.moveTo(px(0.4), py(0));
    g.bezierCurveTo(px(0.3), py(0.18), px(0.03), py(0.34), px(0.05), py(0.58));
    g.bezierCurveTo(px(0.07), py(0.8), px(0.16), py(0.93), px(0.26), py(0.965));
    g.lineTo(px(0.33), py(0.935)); g.lineTo(px(0.42), py(0.985)); g.lineTo(px(0.5), py(0.95));
    g.lineTo(px(0.58), py(0.985)); g.lineTo(px(0.67), py(0.935)); g.lineTo(px(0.74), py(0.965));
    g.bezierCurveTo(px(0.84), py(0.93), px(0.93), py(0.8), px(0.95), py(0.58));
    g.bezierCurveTo(px(0.97), py(0.34), px(0.7), py(0.18), px(0.6), py(0));
    g.closePath();
    const grd = g.createLinearGradient(0, py(0), 0, py(1));
    grd.addColorStop(0, "#A39A84"); grd.addColorStop(0.2, PETAL_B); grd.addColorStop(0.5, PETAL_A); grd.addColorStop(0.78, "#D6D0C1");
    grd.addColorStop(0.92, "#B0A790"); grd.addColorStop(1, PETAL_EDGE);
    g.fillStyle = grd;
    g.fill();
    g.clip();
    for (let i = 0; i < 9; i++) { // veins
      const f = (i + 0.5) / 9;
      g.strokeStyle = `rgba(150,132,100,${0.16 + r() * 0.18})`;
      g.lineWidth = 1.1;
      g.beginPath();
      g.moveTo(px(0.5 + (f - 0.5) * 0.16), py(0.02));
      g.quadraticCurveTo(px(0.5 + (f - 0.5) * 1.15), py(0.5), px(0.5 + (f - 0.5) * 0.78), py(0.97));
      g.stroke();
    }
    for (let i = 0; i < 110; i++) { // browned edges
      const v = 0.22 + r() * 0.78, sgn = r() < 0.5 ? -1 : 1, edge = 0.5 + sgn * (0.47 - r() * r() * 0.16) * Math.min(1, 0.4 + v);
      g.fillStyle = `rgba(141,126,100,${0.16 + r() * 0.3})`;
      g.beginPath(); g.arc(px(edge), py(v), 3 + r() * 9, 0, TAU); g.fill();
    }
    for (let i = 0; i < 28; i++) {
      g.fillStyle = `rgba(122,98,62,${0.18 + r() * 0.3})`;
      g.beginPath(); g.arc(px(0.2 + r() * 0.6), py(0.9 + r() * 0.1), 3 + r() * 7, 0, TAU); g.fill();
    }
    for (let i = 0; i < 50; i++) { g.fillStyle = `rgba(120,100,70,${r() * 0.25})`; g.fillRect(px(r()), py(r()), 1.5, 1.5 + r() * 2.5); }
    g.restore();
    g.fillStyle = "#57432A";
    g.fillRect(128, 0, 128, 128);
    for (let i = 0; i < 520; i++) {
      g.fillStyle = r() < 0.5 ? "rgba(124,100,58,0.8)" : "rgba(50,37,22,0.8)";
      g.beginPath(); g.arc(128 + r() * 128, r() * 128, 1 + r() * 2.2, 0, TAU); g.fill();
    }
    g.fillStyle = "#615436";
    g.fillRect(128, 128, 128, 128);
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${r() < 0.5 ? "60,50,30" : "152,136,98"},0.25)`; g.fillRect(128 + r() * 128, 128, 1 + r() * 3, 128); }
    return canvasToTexture(cv, [0xd6, 0xd0, 0xc1], { anisotropy: 2 });
  });
}

/** 1024 x 512 : quatre fleurs FANÉES vues de profil, tige comprise (dessin en cellules de 128 x 256, à l'échelle 2).
 *  0 : encore tenue, tête penchée · 1 : cou plié · 2 : tête pendante · 3 : pendante, presque nue. Les pétales las pendent. */
function farAtlas(ctx) {
  return ctx.memo("afrique-flower-far-atlas-5", () => {
    const cv = document.createElement("canvas");
    cv.width = 1024; cv.height = 512;
    const g = cv.getContext("2d");
    g.scale(2, 2);
    const DROOP = [0.5, 1.3, 1.9, 2.25], KEPT = [7, 6, 5, 3], LIMP = [0.3, 0.6, 0.85, 1];
    for (let c = 0; c < 4; c++) {
      const r = ctx.rng("afrique-flower-far-4|" + c), x0 = c * 128, sd = c % 2 ? -1 : 1;
      const th = DROOP[c], R = 15 + r() * 3, y0 = 92 + c * 5, bx = x0 + 64 + sd * (9 - R * (1 - Math.cos(th)));
      g.strokeStyle = "#5C5139"; g.lineWidth = 4; g.lineCap = "round"; g.lineJoin = "round";
      g.beginPath(); g.moveTo(x0 + 64, 256); g.quadraticCurveTo(x0 + 64 + sd * 7, 185, bx, y0);
      let hx = bx, hy = y0;
      for (let i = 1; i <= 12; i++) { const q = (th * i) / 12; hx = bx + sd * R * (1 - Math.cos(q)); hy = y0 - R * Math.sin(q); g.lineTo(hx, hy); } // la crosse
      g.stroke();
      g.fillStyle = "#63573D"; // une feuille sèche sur la tige
      g.save(); g.translate(x0 + 64 + sd * 3, 200 - r() * 28); g.rotate(sd > 0 ? 2.5 : 0.65);
      g.beginPath(); g.ellipse(13, 0, 13, 3.2, 0, 0, TAU); g.fill(); g.restore();
      const ax = sd * Math.sin(th), ay = -Math.cos(th), cx = hx + ax * 4, cy = hy + ay * 4; // l'axe de la tête suit le bout de la tige
      const pet = [];
      for (let i = 0; i < KEPT[c]; i++) {
        const s2 = i % 2 ? -1 : 1, phi = -0.45 + 1.25 * r(), limp = Math.min(1, LIMP[c] * (0.55 + 0.7 * r()));
        let dx = -ay * s2 * Math.cos(phi) + ax * Math.sin(phi), dy = ax * s2 * Math.cos(phi) + ay * Math.sin(phi);
        dx = dx * (1 - limp); dy = dy * (1 - limp) + limp * 1.15; // le pétale las retombe à la verticale
        const l = Math.hypot(dx, dy) || 1;
        pet.push({ dx: dx / l, dy: dy / l, len: (34 + r() * 9) * (1 - 0.18 * limp), w: (8.2 + r() * 2.2) * (1 - 0.42 * limp), back: i < KEPT[c] / 2 });
      }
      const draw = (q) => {
        g.save(); g.translate(cx, cy); g.rotate(Math.atan2(q.dy, q.dx));
        const grd = g.createLinearGradient(4, 0, q.len + 4, 0);
        grd.addColorStop(0, "#AEA590"); grd.addColorStop(0.35, q.back ? "#D2CCBD" : PETAL_A); grd.addColorStop(0.8, q.back ? "#C2BBAA" : "#D4CEBF"); grd.addColorStop(1, PETAL_EDGE);
        g.fillStyle = grd;
        g.beginPath(); g.ellipse(4 + q.len / 2, 0, q.len / 2, q.w, 0, 0, TAU); g.fill();
        g.strokeStyle = "rgba(141,126,100,0.45)"; g.lineWidth = 1;
        g.beginPath(); g.moveTo(7, 0); g.lineTo(q.len - 2, 0); g.stroke();
        g.restore();
      };
      pet.filter((q) => q.back).forEach(draw);
      g.save(); g.translate(cx, cy); g.rotate(Math.atan2(ay, ax));
      g.fillStyle = "#54422B"; g.beginPath(); g.ellipse(0, 0, 6, 9.5, 0, 0, TAU); g.fill();
      g.fillStyle = "#76603A"; g.beginPath(); g.ellipse(1.5, -2, 3, 4.5, 0, 0, TAU); g.fill();
      g.restore();
      pet.filter((q) => !q.back).forEach(draw);
    }
    return canvasToTexture(cv, [0xd6, 0xd0, 0xc1]);
  });
}

/* =============================================================================
 *  H. FLOWERS — shaders
 * ========================================================================== */
const FLOWER_PARS = /* glsl */ `
uniform vec4 uGust[4];   // t0 (s), speed (m/s), strength, front width (m)
uniform vec4 uFlow;      // source x, source z, time (s), idle sway
attribute vec4 iRoot;    // x, y, z, lean azimuth
attribute vec4 iShape;   // near: stem height, head radius, wilt = angle de la crosse (rad), lean   far: card height, card width, -, lean
attribute vec4 iLook;    // near: petals kept, browning, seed, petal droop          far: variant, browning, seed, mirror
varying vec2 vFl;
float afGust(vec2 xz, float seed, out float lost) {
  float bow = 0.0;
  lost = 0.0;
  float d = distance(xz, uFlow.xy);
  for (int i = 0; i < 4; i++) {
    vec4 g = uGust[i];
    if (g.y > 0.0) {
      float tau = uFlow.z - g.x - d / g.y;
      float rise = max(g.w / g.y, 0.05);
      float x = tau / rise;
      if (x > 0.0) {
        bow += g.z * ((1.0 - exp(-3.0 * x)) * (0.3 + 0.7 * exp(-1.3 * tau))
             + 0.22 * exp(-tau) * sin(9.0 * tau + seed * 6.2832) * (1.0 - exp(-2.0 * x)));
        lost += step(rise * (0.4 + seed), tau);
      }
    }
  }
  return bow;
}
/* la tige : une flexion douce (inclinaison + rafale), puis sur ses 42 derniers % une crosse d'angle th (la fleur fanée pend) */
vec3 afStem(float u, vec3 root, float H, float B, vec3 bd, float th) {
  vec3 c = root + vec3(0.0, H * u * (1.0 - 0.16 * B * B * u * u), 0.0) + bd * (H * B * 0.42 * u * u);
  float v = clamp((u - 0.58) / 0.42, 0.0, 1.0), L = H * 0.42, a = max(th, 1e-3);
  return c + (vec3(0.0, sin(a * v), 0.0) + bd * (1.0 - cos(a * v))) * (L / a) - vec3(0.0, L * v, 0.0);
}
vec2 afBow(out float lost) {
  float g = afGust(iRoot.xz, iLook.z, lost);
  vec2 away = normalize(iRoot.xz - uFlow.xy + vec2(1e-4, 0.0));
  float sw = uFlow.w * (sin(uFlow.z * 1.7 + iRoot.x * 0.8 + iRoot.z * 0.6 + iLook.z * 6.28) * 0.6 + sin(uFlow.z * 2.9 + iLook.z * 17.0) * 0.4);
  return vec2(cos(iRoot.w), sin(iRoot.w)) * iShape.w + away * (g + sw);
}`;
const NEAR_BODY = /* glsl */ `
float flLost;
vec2 flBv = afBow(flLost);
float flB = min(length(flBv) + 1e-4, 1.6);
vec2 flBn = normalize(flBv + vec2(1e-5, 0.0));
vec3 flBd = vec3(flBn.x, 0.0, flBn.y);
float flH = iShape.x;
vec3 flTop = afStem(1.0, iRoot.xyz, flH, flB, flBd, iShape.z);
float flTh = min(flB * 0.9 + iShape.z * 1.12, 2.7);
float flLimp = smoothstep(0.2, 1.5, iShape.z);        // 0 = fleur encore tenue, 1 = pétales pendants
vec3 flAx = vec3(0.0, cos(flTh), 0.0) + flBd * sin(flTh);
vec3 flE1 = vec3(-flBd.z, 0.0, flBd.x);
vec3 flE2 = cross(flAx, flE1);
vec3 afPos; vec3 afNrm; float flBr = 0.0;
if (aPart.y < 0.5) {
  float pi = aPart.x;
  float hsh = fract(sin(pi * 12.9898 + iLook.z * 78.233) * 43758.5453);
  float keep = step(mod(pi * 3.0 + floor(iLook.z * 8.0), 8.0) + 0.5, iLook.x - min(flLost, 2.0) * (0.6 + iLook.z));
  float az = (pi + 0.3 * sin(iLook.z * 40.0 + pi * 2.1)) * 0.7854 + iLook.z * 6.2832;
  float a = position.y;
  float beta = 0.18 - iLook.w * (0.5 + hsh) * a * 1.25;
  float bm = beta * 0.62;
  vec3 rad = flE1 * cos(az) + flE2 * sin(az);
  vec3 tang = flE2 * cos(az) - flE1 * sin(az);
  vec3 dir = normalize(rad * cos(bm) + flAx * sin(bm) - vec3(0.0, flLimp * (0.45 + 0.9 * hsh) * a, 0.0));   // le pétale las pend
  afPos = flTop + (dir * (a * (1.0 - 0.22 * flLimp * hsh)) + tang * (position.x * (1.0 - 0.42 * flLimp))) * (iShape.y * keep);
  afNrm = normalize(cross(dir, tang) + flAx * 0.35);
  flBr = iLook.y * smoothstep(0.25, 1.0, a) * (0.6 + 0.8 * hsh);
} else if (aPart.y < 1.5) {
  afPos = flTop + (flE1 * position.x + flE2 * position.y + flAx * position.z) * iShape.y;
  afNrm = normalize(flAx + (flE1 * position.x + flE2 * position.y) * 3.0);
} else {
  float u = position.y;
  vec3 c = afStem(u, iRoot.xyz, flH, flB, flBd, iShape.z);
  vec3 toC = cameraPosition - modelMatrix[3].xyz - c;
  vec3 sd = normalize(vec3(toC.z, 0.0, -toC.x));
  afPos = c + sd * (position.x * 0.0036 * (1.6 - 0.6 * u));
  afNrm = normalize(vec3(toC.x, 0.4 * length(toC.xz), toC.z));
}
vFl = vec2(flBr, 1.0 - 0.16 * flLimp);
vec3 objectNormal = afNrm;`;
const FAR_BODY = /* glsl */ `
float fcLost;
vec2 fcB = afBow(fcLost);
vec3 fcCam = cameraPosition - modelMatrix[3].xyz - iRoot.xyz;
vec3 fcR = normalize(vec3(fcCam.z, 0.0, -fcCam.x));
float fcY = position.y;
vec3 afPos = iRoot.xyz + vec3(0.0, fcY * iShape.x, 0.0) + fcR * (position.x * iShape.y)
           + vec3(fcB.x, 0.0, fcB.y) * (fcY * fcY * iShape.x * 0.5);
afPos.y -= min(dot(fcB, fcB), 1.5) * fcY * fcY * iShape.x * 0.2;
vec3 afNrm = normalize(vec3(fcCam.x, 0.0, fcCam.z)) * 0.55 + vec3(0.0, 0.835, 0.0);
vMapUv = vec2((min(iLook.x + fcLost, 3.0) + 0.5 + position.x * iLook.w) * 0.25, fcY);
vFl = vec2(iLook.y, 1.0);
vec3 objectNormal = afNrm;`;
const FLOWER_RE = /* glsl */ `
uniform vec2 uFlT;
void RE_Direct_Flower( in IncidentLight directLight, in vec3 geometryPosition, in vec3 geometryNormal, in vec3 geometryViewDir, in vec3 geometryClearcoatNormal, in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	RE_Direct_Lambert( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	float afBack = max( dot( -geometryNormal, directLight.direction ), 0.0 );
	float afVL = max( dot( -directLight.direction, geometryViewDir ), 0.0 );
	reflectedLight.directDiffuse += directLight.color * material.diffuseColor * ( RECIPROCAL_PI * ( uFlT.x * afBack + uFlT.y * afVL * afVL ) );
}
#undef RE_Direct
#define RE_Direct RE_Direct_Flower`;

function flowerMaterial(U, map, body, { shadows, pars = "", cacheKey }) {
  const m = new THREE.MeshLambertMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide });
  m.alphaToCoverage = true;
  const noShadow = shadows ? "" : "#undef USE_SHADOWMAP\n";
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = noShadow + sh.vertexShader
      .replace("#include <common>", "#include <common>\n" + pars)
      .replace("#include <beginnormal_vertex>", body)
      .replace("#include <begin_vertex>", "vec3 transformed = afPos;")
      .replace("#include <shadowmap_vertex>", SHADOW_VERT_THIN);
    sh.fragmentShader = noShadow + sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vFl; uniform vec3 uBrown; uniform vec3 uSunV; uniform vec3 uSunC;")
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= mix( vec3( 1.0 ), uBrown, vFl.x ) * vFl.y;")
      .replace("#include <lights_lambert_pars_fragment>", "#include <lights_lambert_pars_fragment>\n" + FLOWER_RE)
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n" + GLOW_FRAG("diffuseColor.rgb"));
  };
  m.customProgramCacheKey = () => cacheKey;
  return m;
}

function rosetteGeometry() {
  const pos = [], part = [], uv = [], idx = [];
  const rows = [[0.12, 0.07], [0.54, 0.2], [1.0, 0.15]];
  for (let p = 0; p < 8; p++) {
    const base = pos.length / 3;
    for (const [a, hw] of rows) for (const s of [-1, 1]) {
      pos.push(s * hw, a, 0);
      part.push(p, 0);
      uv.push((0.5 + (0.5 * s * hw) / 0.22) * 0.5, 0.02 + ((a - 0.12) / 0.88) * 0.96);
    }
    idx.push(base, base + 1, base + 3, base, base + 3, base + 2, base + 2, base + 3, base + 5, base + 2, base + 5, base + 4);
  }
  { // centre: a low hexagonal dome
    const base = pos.length / 3;
    pos.push(0, 0, 0.12); part.push(8, 1); uv.push(0.75, 0.75);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      pos.push(Math.cos(a) * 0.21, Math.sin(a) * 0.21, 0.01); part.push(8, 1); uv.push(0.75 + Math.cos(a) * 0.2, 0.75 + Math.sin(a) * 0.2);
    }
    for (let i = 0; i < 6; i++) idx.push(base, base + 1 + i, base + 1 + ((i + 1) % 6));
  }
  { // stem: a 5-segment ribbon turned toward the lens in the shader (the upper rows draw the crook)
    const base = pos.length / 3, us = [0, 0.4, 0.62, 0.76, 0.89, 1];
    for (const u of us) for (const s of [-1, 1]) { pos.push(s, u, 0); part.push(9, 2); uv.push(0.75 + s * 0.15, 0.05 + u * 0.4); }
    for (let i = 0; i < us.length - 1; i++) { const q = base + i * 2; idx.push(q, q + 1, q + 3, q, q + 3, q + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("aPart", new THREE.BufferAttribute(new Float32Array(part), 2));
  g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  return g;
}

function setGustUniforms(U, list) {
  for (let i = 0; i < 4; i++) {
    const g = list && list[i];
    if (g) U.uGust.value[i].set(g.t0 ?? 0, g.speed ?? 8, g.strength ?? 0.8, g.width ?? 2);
    else U.uGust.value[i].set(0, 0, 0, 1);
  }
}

/* =============================================================================
 *  I. flowerField()
 * ========================================================================== */
export function flowerField(ctx, opts = {}) {
  const o = {
    area: [40, 60], center: [0, 0], far: 16000, near: 4000, nearRadius: 7, nearCenter: null, nearPath: null, exclude: null,
    density: null, taper: 0, heightFn: null, height: [0.26, 0.48], seed: 1, source: [0, 0], sortFrom: null, gusts: [],
    receiveShadow: true, ...opts,
  };
  const nFar = Math.max(0, Math.min(22000, Math.round(o.far))), nNear = Math.max(0, Math.min(5000, Math.round(o.near)));
  const rnd = ctx.rng("afrique-flowers|" + o.seed);
  const hf = o.heightFn || (() => 0);
  const sf = o.sortFrom || o.center;
  const nc = o.nearCenter || sf, NR = o.nearRadius;
  const path = o.nearPath && o.nearPath.length > 1 ? o.nearPath : null;
  const distNear = (x, z) => {
    if (!path) return Math.hypot(x - nc[0], z - nc[1]);
    let best = Infinity;
    for (let i = 0; i < path.length - 1; i++) {
      const ax = path[i][0], az = path[i][1], bx = path[i + 1][0] - ax, bz = path[i + 1][1] - az;
      const t = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz || 1e-9));
      best = Math.min(best, Math.hypot(x - ax - bx * t, z - az - bz * t));
    }
    return best;
  };

  // ---- scatter (seeded): real rosettes first, then cards
  const near = [], far = [];
  let guard = 0;
  while (near.length < nNear && guard++ < nNear * 30) {
    let x, z;
    if (path) {
      const seg = Math.min(path.length - 2, Math.floor(rnd() * (path.length - 1))), t = rnd();
      x = lerp(path[seg][0], path[seg + 1][0], t) + (rnd() * 2 - 1) * NR;
      z = lerp(path[seg][1], path[seg + 1][1], t) + (rnd() * 2 - 1) * NR;
    } else {
      const a = rnd() * TAU, rr = NR * Math.sqrt(rnd());
      x = nc[0] + Math.cos(a) * rr; z = nc[1] + Math.sin(a) * rr;
    }
    const rr = [rnd(), rnd(), rnd(), rnd(), rnd(), rnd(), rnd(), rnd(), rnd(), rnd()];
    const dn = distNear(x, z);
    if (dn > NR || rr[9] < smooth(0.6 * NR, NR, dn) * 0.85) continue;
    if (o.exclude && o.exclude(x, z)) continue;
    near.push({ x, z, r: rr, d: (x - sf[0]) ** 2 + (z - sf[1]) ** 2 });
  }
  guard = 0;
  while (far.length < nFar && guard++ < nFar * 40) {
    const x = o.center[0] + (rnd() - 0.5) * o.area[0], z = o.center[1] + (rnd() - 0.5) * o.area[1];
    const rr = [rnd(), rnd(), rnd(), rnd(), rnd(), rnd(), rnd(), rnd(), rnd()];
    if (nNear > 0 && rr[8] > smooth(0.5 * NR, 0.95 * NR, distNear(x, z))) continue;
    const d2 = (x - sf[0]) ** 2 + (z - sf[1]) ** 2;
    if (o.taper > 0 && rr[7] > o.taper / (o.taper + Math.sqrt(d2))) continue;
    if (o.density && rr[6] > o.density(x, z)) continue;
    if (o.exclude && o.exclude(x, z)) continue;
    far.push({ x, z, r: rr, d: d2 });
  }
  near.sort((a, b) => a.d - b.d);
  far.sort((a, b) => a.d - b.d);

  const U = {
    uGust: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
    uFlow: { value: new THREE.Vector4(o.source[0], o.source[1], 0, 0.05) },
    uFlT: { value: new THREE.Vector2(0.7, 0.45) },
    uBrown: { value: new THREE.Color(0.42, 0.33, 0.23) },
  };
  const sun = sunSetter(U);
  setGustUniforms(U, o.gusts);
  const group = new THREE.Group();
  group.name = "flowers";
  const [h0, h1] = o.height;

  // ---- real rosettes
  let nearMesh = null;
  const heads = new Float32Array(near.length * 3);
  if (near.length) {
    const n = near.length, iRoot = new Float32Array(n * 4), iShape = new Float32Array(n * 4), iLook = new Float32Array(n * 4);
    near.forEach((f, i) => {
      const r = f.r, y = hf(f.x, f.z), h = lerp(h0, h1, r[0]);
      iRoot.set([f.x, y, f.z, r[1] * TAU], i * 4);
      const wilt = r[3] < 0.62, th = wilt ? 0.72 + (r[3] / 0.62) * 1.0 : 0.3 + ((r[3] - 0.62) / 0.38) * 0.42; // 62 % : la crosse tourne de 41 à 99 degrés ; les autres penchent de 17 à 41 degrés, lasses
      iShape.set([h, lerp(0.034, 0.052, r[2]), th, 0.12 + r[4] * 0.42], i * 4);
      iLook.set([wilt ? 4 + Math.floor(r[5] * 3.99) : 5 + Math.floor(r[5] * 3.99), wilt ? 0.35 + r[6] * 0.5 : 0.1 + r[6] * 0.4, r[7], wilt ? 0.45 + r[8] * 0.6 : 0.3 + r[8] * 0.5], i * 4);
      heads.set([f.x, y + h * 0.95, f.z], i * 3);
    });
    const base = rosetteGeometry(), g = new THREE.InstancedBufferGeometry();
    g.index = base.index;
    for (const name of ["position", "aPart", "uv"]) g.setAttribute(name, base.attributes[name]);
    g.setAttribute("iRoot", new THREE.InstancedBufferAttribute(iRoot, 4));
    g.setAttribute("iShape", new THREE.InstancedBufferAttribute(iShape, 4));
    g.setAttribute("iLook", new THREE.InstancedBufferAttribute(iLook, 4));
    g.instanceCount = n;
    const mat = flowerMaterial(U, nearAtlas(ctx), NEAR_BODY, { shadows: o.receiveShadow, pars: FLOWER_PARS + "\nattribute vec2 aPart;", cacheKey: "afrique-flower-near-5" + (o.receiveShadow ? "s" : "") });
    nearMesh = new THREE.Mesh(g, mat);
    nearMesh.receiveShadow = !!o.receiveShadow;
    nearMesh.castShadow = false;
    nearMesh.frustumCulled = false;
    nearMesh.renderOrder = -6;
    nearMesh.onBeforeRender = sun.hook;
    nearMesh.name = "flowers-near";
    group.add(nearMesh);
  }
  // ---- cards
  let farMesh = null;
  if (far.length) {
    const n = far.length, iRoot = new Float32Array(n * 4), iShape = new Float32Array(n * 4), iLook = new Float32Array(n * 4);
    far.forEach((f, i) => {
      const r = f.r, h = lerp(h0, h1, r[0]) * 1.12;
      iRoot.set([f.x, hf(f.x, f.z), f.z, r[1] * TAU], i * 4);
      iShape.set([h, h * 0.5, 0, 0.1 + r[4] * 0.4], i * 4);
      iLook.set([Math.floor(Math.pow(r[5], 1.43) * 3.99), r[2] * 0.6, r[3], r[6] < 0.5 ? -1 : 1], i * 4); // 38 % tenues, 62 % pendantes
    });
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3));
    g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute("iRoot", new THREE.InstancedBufferAttribute(iRoot, 4));
    g.setAttribute("iShape", new THREE.InstancedBufferAttribute(iShape, 4));
    g.setAttribute("iLook", new THREE.InstancedBufferAttribute(iLook, 4));
    g.instanceCount = n;
    const mat = flowerMaterial(U, farAtlas(ctx), FAR_BODY, { shadows: false, pars: FLOWER_PARS, cacheKey: "afrique-flower-far-4" });
    farMesh = new THREE.Mesh(g, mat);
    farMesh.receiveShadow = false;
    farMesh.castShadow = false;
    farMesh.frustumCulled = false;
    farMesh.renderOrder = -5;
    farMesh.onBeforeRender = sun.hook;
    farMesh.name = "flowers-far";
    group.add(farMesh);
  }
  let gusts = (o.gusts || []).slice(0, 4);
  return {
    group, near: nearMesh, far: farMesh, heads, uniforms: U,
    source: o.source, heightFn: hf,
    get gusts() { return gusts; },
    counts: { near: near.length, far: far.length },
    setTime(t) { U.uFlow.value.z = t; },
    setGusts(list) { gusts = (list || []).slice(0, 4); setGustUniforms(U, gusts); },
    setSway(a) { U.uFlow.value.w = a; },
    setSun: sun.set,
  };
}

/* =============================================================================
 *  J. petals() — loose petals on precomputed, seeded trajectories
 * ========================================================================== */
const PETAL_PARS = /* glsl */ `
uniform float uPetT;
attribute vec4 iP0;   // launch xyz, release time
attribute vec4 iP1;   // landing xyz, flight duration
attribute vec4 iR;    // phase, spin (rad/s), landing yaw, length (m)
attribute vec2 iF;    // lift (m), side flutter (m)
varying vec2 vFl;`;
const PETAL_BODY = /* glsl */ `
float ptS = uPetT - iP0.w;
float ptTau = clamp(ptS / iP1.w, 0.0, 1.0);
float ptK = 1.0 - (1.0 - ptTau) * (1.0 - ptTau);
vec3 ptC = vec3(mix(iP0.x, iP1.x, ptK), 0.0, mix(iP0.z, iP1.z, ptK));
ptC.y = mix(iP0.y, iP1.y, ptTau * ptTau * (3.0 - 2.0 * ptTau)) + iF.x * sin(3.14159 * ptTau) * (1.0 - ptTau) * 1.7;
vec2 ptDir = normalize(iP1.xz - iP0.xz + vec2(1e-4, 0.0));
float ptAir = 1.0 - smoothstep(0.82, 1.0, ptTau);
ptC.xz += vec2(-ptDir.y, ptDir.x) * (iF.y * sin(ptTau * 9.0 + iR.x * 6.2832) * (1.0 - ptTau));
float ptFly = min(max(ptS, 0.0), iP1.w);
float ptRx = sin(ptFly * 7.0 + iR.x * 6.2832) * 1.25 * ptAir;       // rocking like a falling leaf, flat once landed
float ptRz = sin(ptFly * 5.3 + iR.x * 15.0) * 0.9 * ptAir;
float ptYaw = iR.z + iR.y * ptFly;
vec3 ptP = vec3(position.x, position.y, position.z) * iR.w * step(0.0, ptS);
vec3 ptN = normal;
float c1 = cos(ptRx), s1 = sin(ptRx);
ptP = vec3(ptP.x, ptP.y * c1 - ptP.z * s1, ptP.y * s1 + ptP.z * c1);  ptN = vec3(ptN.x, ptN.y * c1 - ptN.z * s1, ptN.y * s1 + ptN.z * c1);
float c2 = cos(ptRz), s2 = sin(ptRz);
ptP = vec3(ptP.x * c2 - ptP.y * s2, ptP.x * s2 + ptP.y * c2, ptP.z);  ptN = vec3(ptN.x * c2 - ptN.y * s2, ptN.x * s2 + ptN.y * c2, ptN.z);
float c3 = cos(ptYaw), s3 = sin(ptYaw);
ptP = vec3(ptP.x * c3 + ptP.z * s3, ptP.y, -ptP.x * s3 + ptP.z * c3);  ptN = vec3(ptN.x * c3 + ptN.z * s3, ptN.y, -ptN.x * s3 + ptN.z * c3);
vec3 afPos = ptC + ptP;
vFl = vec2(iF.x * 0.0 + fract(iR.x * 7.31) * 0.5, 1.0);
vec3 objectNormal = ptN;`;

export function petals(ctx, opts = {}) {
  const F = opts.field || null;
  const o = {
    count: 600, seed: 1, gusts: F ? F.gusts : [], source: F ? F.source : [0, 0], heightFn: F ? F.heightFn : null,
    area: [20, 20], center: [0, 0], near: null, nearRadius: 8, size: [0.02, 0.036], travel: [0.8, 4.5], paths: [],
    fallen: 0, fallenRing: null, exclude: null, ...opts,
  };
  const rnd = ctx.rng("afrique-petals|" + o.seed);
  const hf = o.heightFn || (() => 0);
  const count = Math.max(0, Math.min(800, Math.round(o.count)));
  const gusts = (o.gusts || []).filter((g) => (g.speed ?? 8) > 0);
  // launch points: the heads of the real rosettes when a field is given
  let pool = null;
  if (F && F.heads && F.heads.length) {
    pool = [];
    for (let i = 0; i < F.heads.length; i += 3) {
      if (o.near && Math.hypot(F.heads[i] - o.near[0], F.heads[i + 2] - o.near[1]) > o.nearRadius) continue;
      pool.push(i);
    }
    if (!pool.length) pool = null;
  }
  const nFallen = Math.max(0, Math.min(600, Math.round(o.fallen)));
  const n = (gusts.length ? count : 0) + o.paths.length + nFallen;
  const iP0 = new Float32Array(n * 4), iP1 = new Float32Array(n * 4), iR = new Float32Array(n * 4), iF = new Float32Array(n * 2);
  let c = 0;
  if (gusts.length) {
    const wsum = gusts.reduce((a, g) => a + (g.strength ?? 0.8), 0) || 1;
    for (let i = 0; i < count; i++) {
      const rr = [rnd(), rnd(), rnd(), rnd(), rnd(), rnd(), rnd(), rnd(), rnd(), rnd(), rnd(), rnd()];
      let x, y, z;
      if (pool) { const j = pool[Math.floor(rr[0] * pool.length)]; x = F.heads[j] + (rr[1] - 0.5) * 0.06; y = F.heads[j + 1]; z = F.heads[j + 2] + (rr[2] - 0.5) * 0.06; }
      else { x = o.center[0] + (rr[0] - 0.5) * o.area[0]; z = o.center[1] + (rr[1] - 0.5) * o.area[1]; y = hf(x, z) + 0.3 + rr[2] * 0.15; }
      let pick = rr[3] * wsum, g = gusts[0];
      for (const q of gusts) { pick -= q.strength ?? 0.8; if (pick <= 0) { g = q; break; } }
      const sp = g.speed ?? 8, st = g.strength ?? 0.8, d = Math.hypot(x - o.source[0], z - o.source[1]);
      const tR = (g.t0 ?? 0) + d / sp + Math.max((g.width ?? 2) / sp, 0.05) * (0.4 + rr[4] * 1.4);
      const a = Math.atan2(z - o.source[1], x - o.source[0]) + (rr[5] - 0.5) * 0.9;
      const D = st * lerp(o.travel[0], o.travel[1], rr[6] * rr[6]);
      const x1 = x + Math.cos(a) * D, z1 = z + Math.sin(a) * D;
      iP0.set([x, y, z, tR], c * 4);
      iP1.set([x1, hf(x1, z1) + 0.006 + rr[11] * 0.004, z1, lerp(1.0, 2.6, rr[7])], c * 4);
      iR.set([rr[8], (rr[9] - 0.5) * 5, rr[10] * TAU, lerp(o.size[0], o.size[1], rr[11])], c * 4);
      iF.set([lerp(0.05, 0.5, rr[9]) * st, lerp(0.04, 0.26, rr[10])], c * 2);
      c++;
    }
  }
  for (const p of o.paths) {
    const rr = [rnd(), rnd(), rnd(), rnd()];
    iP0.set([p.from[0], p.from[1], p.from[2], p.t0 ?? 0], c * 4);
    iP1.set([p.to[0], p.to[1], p.to[2], p.duration ?? 2], c * 4);
    iR.set([rr[0], (rr[1] - 0.5) * 3, rr[2] * TAU, p.size ?? lerp(o.size[0], o.size[1], rr[3])], c * 4);
    iF.set([p.lift ?? 0.15, p.flutter ?? 0.12], c * 2);
    c++;
  }
  /* pétales déjà tombés : posés à plat dès la première image, au pied des fleurs (et, un sur trois, sur la terre nue de
     l'anneau fallenRing = [r0, r1] autour de la source) */
  for (let i = 0; i < nFallen; i++) {
    const rr = [rnd(), rnd(), rnd(), rnd(), rnd(), rnd()];
    let x, z;
    if (pool && !(o.fallenRing && rr[0] < 0.34)) {
      const j = pool[Math.floor(rr[1] * pool.length)], a = rr[2] * TAU, d = 0.04 + 0.42 * rr[3] * rr[3];
      x = F.heads[j] + Math.cos(a) * d; z = F.heads[j + 2] + Math.sin(a) * d;
    } else {
      const ring = o.fallenRing || [0, 3], a = rr[2] * TAU, d = Math.sqrt(lerp(ring[0] * ring[0], ring[1] * ring[1], rr[3]));
      x = o.source[0] + Math.cos(a) * d; z = o.source[1] + Math.sin(a) * d;
    }
    const y = hf(x, z) + 0.006 + rr[4] * 0.004, hide = o.exclude && o.exclude(x, z);
    iP0.set([x, y, z, -1000], c * 4);
    iP1.set([x, y, z, 1], c * 4);
    iR.set([rr[4], 0, rr[5] * TAU, hide ? 0 : lerp(o.size[0], o.size[1], rr[0]) * 1.15], c * 4);
    iF.set([0, 0], c * 2);
    c++;
  }
  // one petal: a bent strip lying in XZ (length 1 along +Z, upper face +Y)
  const g = new THREE.InstancedBufferGeometry();
  const rows = [[0, 0.07, 0.0], [0.52, 0.21, 0.07], [1, 0.17, 0.0]];
  const pos = [], nrm = [], uv = [];
  for (const [a, hw, lift] of rows) for (const s of [-1, 1]) {
    pos.push(s * hw, lift + 0.03 * (1 - Math.abs(s)), a - 0.5);
    nrm.push(s * 0.25, 0.96, 0);
    uv.push((0.5 + (0.5 * s * hw) / 0.22) * 0.5, 0.02 + a * 0.96);
  }
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(nrm), 3));
  g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uv), 2));
  g.setIndex([0, 3, 1, 0, 2, 3, 2, 5, 3, 2, 4, 5]);
  g.setAttribute("iP0", new THREE.InstancedBufferAttribute(iP0, 4));
  g.setAttribute("iP1", new THREE.InstancedBufferAttribute(iP1, 4));
  g.setAttribute("iR", new THREE.InstancedBufferAttribute(iR, 4));
  g.setAttribute("iF", new THREE.InstancedBufferAttribute(iF, 2));
  g.instanceCount = n;
  const U = { uPetT: { value: 0 }, uFlT: { value: new THREE.Vector2(0.7, 0.45) }, uBrown: { value: new THREE.Color(0.42, 0.33, 0.23) } };
  const sun = sunSetter(U);
  const mat = flowerMaterial(U, nearAtlas(ctx), PETAL_BODY, { shadows: false, pars: PETAL_PARS, cacheKey: "afrique-petals-4" });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = false;
  mesh.onBeforeRender = sun.hook;
  mesh.name = "petals";
  return { mesh, count: n, uniforms: U, setTime(t) { U.uPetT.value = t; }, setSun: sun.set };
}

/* =============================================================================
 *  K. leaf() — one hero leaf
 * ========================================================================== */
export function leaf(ctx, opts = {}) {
  const o = { length: 0.24, color: LEAF_OLD, ...opts };
  const geometry = ctx.memo("afrique-hero-leaf-3|" + o.length, () => {
    const g = makeLeafGeometry({ rows: [0, 0.05, 0.11, 0.18, 0.26, 0.35, 0.44, 0.53, 0.62, 0.71, 0.79, 0.86, 0.92, 0.97, 1], cols: 4, petiole: 0.12, camber: 0.13, cup: 0.07, curl: 0.12, splay: 0.6, length: o.length, stalk: false });
    g.deleteAttribute("aSide");
    return g;
  });
  const material = new THREE.MeshStandardMaterial({ color: o.color, roughness: 0.55, metalness: 0, side: THREE.DoubleSide });
  const U = { uLeafT: { value: new THREE.Vector2(0.75, 0.5) }, uLeafTint: { value: new THREE.Color("#5E9A2E") } };
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace("#include <shadowmap_vertex>", SHADOW_VERT_THIN);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uLeafTint;\n#define vLeafTr uLeafTint")
      .replace("#include <lights_physical_pars_fragment>", "#include <lights_physical_pars_fragment>\n" + LEAF_RE);
  };
  material.customProgramCacheKey = () => "afrique-hero-leaf-4";
  material.userData.uniforms = U;
  return { geometry, material, length: o.length };
}
