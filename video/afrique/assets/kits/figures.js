/* =============================================================================
 *  AFRIQUE — kit « figures » : THE STATUARY  (SPEC.md § 5)
 *
 *  Hand-modelled, massive, elongated, weathered memorial sculpture built in code:
 *  signed-distance smooth unions of capsules / ellipsoids / rounded boxes / cones,
 *  meshed at load with surface nets, normals from the field gradient, a cavity term
 *  per vertex, then a "tool marks" pass (planar faceting + small lumps) so the
 *  surface reads as clay worked by hand and then cast.  No face, no fingers.
 *
 *  Everything is built ONCE (ctx.memo) and is static: nothing here moves. The only
 *  animatable things are material uniforms (patina, dust, env gain).
 *
 *  ---------------------------------------------------------------------------
 *  IMPORT      import * as figures from "../kits/figures.js";
 *  UNITS       metres, Y up. Every figure stands with its base on y = 0, centred on x = z = 0.
 *              warrior / grandmother face +Z.  porter faces +X (spine runs -X -> +X).
 *  ANCHORS     plain [x, y, z] arrays in the mesh's PARENT space for a mesh left at
 *              position 0 / rotation 0 (i.e. metres, already multiplied by the height scale).
 *              After you move / rotate the mesh use  figures.anchorWorld(fig, "shoulder", vec3?)
 *              (it goes through mesh.matrixWorld, so it is always right).
 *  ---------------------------------------------------------------------------
 *
 *  FIGURES
 *
 *  warrior(ctx, { pose = 0, height = 4.7, seed = 1, lod = "hero", material, mirror = false, patina = 0.15 })
 *      -> { mesh, height, anchors: { base, forearm, shoulder, head, headTop, fist, lanceBase, lanceTop } }
 *      A draped, hieratic standing figure holding ONE tall lance (separate thin shaft + leaf blade,
 *      1.6 x the figure height, planted on the cast base). Chin lifted 8 deg. No shield.
 *        pose 0  "garde"  : lance at +X, forearm raised to the shaft (V arm), cloth thrown over the -X shoulder.
 *        pose 1  "veille" : both forearms meet on a lance planted in front, symmetric, a long central fold.
 *        pose 2  "repos"  : straight arm, low grip at +X, head turned 14 deg away, cape over both shoulders.
 *      height  4.2 .. 5.2 (uniform scale of a 4.7 m master; geometry is shared between heights).
 *      lod     "hero" ~ 40-55k triangles (close shots) · "far" <= 6k triangles (rows, s1 background).
 *      mirror  true flips the figure in X (lance on the other side); anchors are flipped too.
 *      material: pass your own to share ONE bronze between figures (recommended in s2: one hero material
 *                with animated patina, one far material without). Default: a new figures.bronze(ctx, {patina}).
 *      mesh is ONE THREE.Mesh (figure + lance merged, one draw call), castShadow + receiveShadow set.
 *
 *  grandmother(ctx, { height = 4, seed = 3, lod = "hero", material })
 *      -> { mesh, height, anchors: { base, head, headTop, feetWaterline, knees:[[..],[..]], hands:[[..],[..]] } }
 *      Seated cloaked mass, ovoid head tilted back 28 deg (she sings), knotted head-wrap, open mitten hands
 *      resting palm-up on the knees. Terracotta by default. feetWaterline = front foot of the base (z+),
 *      where the rings of her song should start. To mirror her in water: clone the mesh, scale.y = -1.
 *
 *  porter(ctx, { height = 3.2, seed = 5, lod = "hero", material, grooves = true, patina = 0.3 })
 *      -> { mesh, height,
 *           anchors: { base, backTop: { position, normal, tangent }, spine: [[x,y,z] x 9] (loins -> nape, on the surface),
 *                      head, fists: [[road fist], [knee fist]], knee, shadowSide },
 *           grooves: [{ a:[x,y,z], b:[x,y,z] } x 7] }
 *      A load-bearer bent double: right knee on the road, left leg bent forward, right fist braced on the road,
 *      left fist braced on the forward knee, the back a broad sloping table (about 14 deg), head hanging between
 *      the shoulders, its lowest point about 1.3 m above the road. Never a prayer: one knee is up, no arm reaches forward.
 *      `height` = height AS POSED (top of the shoulders), default 3.2 m. The figure is about 3.7 m long.
 *      backTop: where a load rests (position on the bronze, unit normal, unit tangent pointing loins -> nape).
 *      grooves: seven oblique rope-bitten grooves across the back table; a/b are their end points on the surface.
 *      With `grooves: true` (default) the default bronze gets them (ochre bed, raw bronze lips, incised normal).
 *      Look at it three-quarter or in profile, never from the front axis.
 *
 *  MATERIALS (MeshStandardMaterial, for these UV-less meshes: object-space triplanar detail, 3 fetches of ONE
 *  packed RGBA tile + 1 low-frequency fetch; vertex colour = (cavity, upFacingDust, ridgeWear))
 *
 *  bronze(ctx, { patina = 0.15, grooves = null, color = "#6B4A2B", dust = 1, env = 1, detail = 1, tile = 0.9 })
 *      Patinated cast bronze, SPEC § 4: metalness 1, roughness 0.42-0.68 (0.30 on worn ridges), dark patina #1B1410,
 *      verdigris #3F6F5E (metalness 0.1, roughness 0.85) growing out of the cavities, pale dust on up-facing planes.
 *        material.userData.setPatina(x)   0..1, a threshold: 0.15 = a hint in the deepest creases, 0.55 = blooms in every
 *                                         crease and streaks under the ledges, 1 = almost everything but the ridges.
 *                                         (s2: animate 0.15 -> 0.55 over 9.15-10.2 s.)
 *        material.userData.setDust(x)     0..1.5 pale dust amount.
 *        material.userData.setEnv(x)      multiplies the environment light on THIS material (scene.environmentIntensity
 *                                         stays the global knob; SPEC wants about 0.55 on bronze).
 *        grooves: pass porter().grooves-like data ({ lines:[{a,b}], normal:[x,y,z], point:[x,y,z], width, lip }) —
 *                 porter() does it for you. Bed = red ochre #A32A1C (metalness 0, roughness 0.9), lips = raw bronze
 *                 #B8763E (roughness 0.28), wall normals tilted so the groove looks incised.
 *        detail: 2 adds a second, 5x finer triplanar layer (3 more fetches) — only for macro shots (s5 skim).
 *  terracotta(ctx, { color = "#B4553A", dust = 1, env = 1, tile = 1.1 })
 *      Fired clay: #B4553A, fire-clouds #6B3526, pale slip #D9A07A on ridges, hairline firing cracks. setDust / setEnv.
 *  stone(ctx, { color = "#9C4A2A", roughness = 0.95, tile = 1.4, dust = 0.6 })   laterite (default) or basalt ("#1B1A19").
 *  clay(ctx, { color = "#8E8A84" })   neutral matte grey for look-dev sheets.
 *
 *  PROPS
 *  plinth(ctx, { w = 2.1, h = 1.1, d = 2.1, seed = 2, material })  -> Mesh, a dressed laterite block, top face at y = h,
 *      centred on x = z = 0 (put the figure at y = h).
 *  basaltBlock(ctx, { size = [4, 2.2, 1.6], seed = 9, material }) -> Mesh, a rough-hewn block centred on its own centre
 *      (x = length, y = height, z = width).
 *  seatBlock(ctx, porterResult, { size, lift }) -> { position:[x,y,z], quaternion:[x,y,z,w] } pose that sits a block of
 *      `size` on the porter's back (aligned with backTop).  lashings(ctx, porterResult, { size, radius, count })
 *      -> Mesh of `count` rope loops around block and torso (one merged tube geometry, rope material).
 *
 *  GENERIC
 *  sculpt(ctx, { parts, cell = 0.03, blend = 0.08, seed = 1, facets = 0.6, key, floor, maxTris, displace })
 *      -> BufferGeometry { position, normal, color(cavity, upFacingDust, ridgeWear), index }, cached by `key`.
 *      parts: [{ type, ...shape, op?: "add" | "sub", blend?: metres, marks?: 0..1 }]
 *        { type: "capsule",   a, b, r | [ra, rb] }                         round cone between two points
 *        { type: "limb",      a, b, ra: [r1, r2], rb: [r1, r2], side }     tapered capsule with an ELLIPTIC section
 *                                                                        (r1 along `side`, r2 across) — torsos, drapes
 *        { type: "ellipsoid", c, r: [rx, ry, rz], rot }
 *        { type: "box",       c, half: [hx, hy, hz], round, rot, taper: [sx, sz] }   taper = top / bottom width ratio
 *        { type: "cone",      a, b, r: [ra, rb], round }                   capped cone, flat ends
 *        rot = [rx, ry, rz] radians, applied yaw (Y) then pitch (X) then roll (Z).
 *      cell   grid step in metres (128-176 cells on the long axis is the sweet spot). blend = smooth-union radius.
 *      facets tool marks: a number (strength 0..1) or { size, strength, maxDev, stretch:[x,y,z], lumps, lumpScale, bias }.
 *      floor  y of a cutting ground plane (flat base); maxTris re-meshes coarser until the budget holds.
 *      marks  per part: how much of the tool-mark pass that part takes (heads use 0.1: they stay smooth ovoids).
 *
 *  COSTS (measured in software GL, 1080 x 1920, MSAA x4; see the bench numbers in the kit report)
 *      build: hero warrior ~0.5 s, far warrior ~0.1 s, grandmother ~0.6 s, porter ~0.7 s, plinth 0.05 s (JS, once, cached).
 *      draw: the bronze shader costs about the same as ctx.mat.bronze with a patina map (4 fetches against 3);
 *      a hero figure filling 30 % of the frame is roughly 60-90 ms, a far figure is a few ms.
 *
 *  DIGNITY (SPEC § 1): nothing in this kit has a face or fingers; nothing strikes; the only red is the ochre of the grooves.
 * ========================================================================== */

const DEG = Math.PI / 180;
const BIG = 1e3;
export const WARRIOR_REF = 4.7; // master height of the warrior (m)
export const LANCE_RATIO = 1.6;

/* -----------------------------------------------------------------------------
 *  1. Signed-distance primitives (pure JS)
 * -------------------------------------------------------------------------- */
function rotMat(rot) {
  const rx = (rot && rot[0]) || 0, ry = (rot && rot[1]) || 0, rz = (rot && rot[2]) || 0;
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
  // R = Ry * Rx * Rz, row-major, local -> world
  return [
    cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx,
    cx * sz, cx * cz, -sx,
    -sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx,
  ];
}
const pair = (r) => (Array.isArray(r) ? [r[0], r[1] ?? r[0]] : [r, r]);

function compilePart(p, blend) {
  const op = p.op || "add";
  const k = p.blend ?? blend;
  const marks = p.marks ?? 1;
  let f, bb;
  const type = p.type;
  if (type === "ellipsoid") {
    const [cx, cy, cz] = p.c, [r1, r2, r3] = p.r, R = rotMat(p.rot);
    const rm = Math.min(r1, r2, r3);
    f = (x, y, z) => {
      const dx = x - cx, dy = y - cy, dz = z - cz;
      const a1 = (R[0] * dx + R[3] * dy + R[6] * dz) / r1, a2 = (R[1] * dx + R[4] * dy + R[7] * dz) / r2, a3 = (R[2] * dx + R[5] * dy + R[8] * dz) / r3;
      const k0 = Math.sqrt(a1 * a1 + a2 * a2 + a3 * a3);
      if (k0 < 1e-6) return -rm;
      const b1 = a1 / r1, b2 = a2 / r2, b3 = a3 / r3;
      return (k0 * (k0 - 1)) / Math.sqrt(b1 * b1 + b2 * b2 + b3 * b3);
    };
    const ex = Math.hypot(R[0] * r1, R[1] * r2, R[2] * r3), ey = Math.hypot(R[3] * r1, R[4] * r2, R[5] * r3), ez = Math.hypot(R[6] * r1, R[7] * r2, R[8] * r3);
    bb = [cx - ex, cy - ey, cz - ez, cx + ex, cy + ey, cz + ez];
  } else if (type === "limb" || type === "capsule") {
    const a = p.a, b = p.b || p.a;
    let ra, rb;
    if (type === "capsule") { const r = pair(p.r); ra = [r[0], r[0]]; rb = [r[1], r[1]]; }
    else { ra = pair(p.ra ?? p.r); rb = pair(p.rb ?? p.ra ?? p.r); }
    const ax = a[0], ay = a[1], az = a[2];
    let ux = b[0] - ax, uy = b[1] - ay, uz = b[2] - az;
    const L = Math.hypot(ux, uy, uz);
    if (L < 1e-6) { ux = 0; uy = 1; uz = 0; } else { ux /= L; uy /= L; uz /= L; }
    let s = p.side || (Math.abs(ux) < 0.9 ? [1, 0, 0] : [0, 0, 1]);
    const sd = s[0] * ux + s[1] * uy + s[2] * uz;
    let e1x = s[0] - sd * ux, e1y = s[1] - sd * uy, e1z = s[2] - sd * uz;
    const el = Math.hypot(e1x, e1y, e1z) || 1;
    e1x /= el; e1y /= el; e1z /= el;
    const e2x = uy * e1z - uz * e1y, e2y = uz * e1x - ux * e1z, e2z = ux * e1y - uy * e1x;
    const ra1 = ra[0], ra2 = ra[1], d1 = rb[0] - ra[0], d2 = rb[1] - ra[1];
    f = (x, y, z) => {
      const qx = x - ax, qy = y - ay, qz = z - az;
      const t = qx * ux + qy * uy + qz * uz;
      const h = L > 0 ? (t <= 0 ? 0 : t >= L ? 1 : t / L) : 0;
      const r1 = ra1 + d1 * h, r2 = ra2 + d2 * h, r3 = r1 < r2 ? r1 : r2;
      const a1 = (qx * e1x + qy * e1y + qz * e1z) / r1, a2 = (qx * e2x + qy * e2y + qz * e2z) / r2, a3 = (t - h * L) / r3;
      const k0 = Math.sqrt(a1 * a1 + a2 * a2 + a3 * a3);
      if (k0 < 1e-6) return -r3;
      const b1 = a1 / r1, b2 = a2 / r2, b3 = a3 / r3;
      return (k0 * (k0 - 1)) / Math.sqrt(b1 * b1 + b2 * b2 + b3 * b3);
    };
    const ma = Math.max(ra[0], ra[1]), mb = Math.max(rb[0], rb[1]);
    bb = [
      Math.min(ax - ma, b[0] - mb), Math.min(ay - ma, b[1] - mb), Math.min(az - ma, b[2] - mb),
      Math.max(ax + ma, b[0] + mb), Math.max(ay + ma, b[1] + mb), Math.max(az + ma, b[2] + mb),
    ];
  } else if (type === "box") {
    const [cx, cy, cz] = p.c, [hx, hy, hz] = p.half;
    let R = rotMat(p.rot);
    if (p.axes) {
      // explicit frame: axes.y = long axis, axes.x = width direction (orthonormalised), z = x cross y
      const Y = nrm3(p.axes.y), d = dot3(p.axes.x, Y);
      const X = nrm3([p.axes.x[0] - d * Y[0], p.axes.x[1] - d * Y[1], p.axes.x[2] - d * Y[2]]), Z = crs3(X, Y);
      R = [X[0], Y[0], Z[0], X[1], Y[1], Z[1], X[2], Y[2], Z[2]];
    }
    const rd = Math.min(p.round ?? 0.03, hx * 0.98, hy * 0.98, hz * 0.98);
    const tp = p.taper || null, tx = tp ? tp[0] : 1, tz = tp ? tp[1] ?? 1 : 1;
    f = (x, y, z) => {
      const dx = x - cx, dy = y - cy, dz = z - cz;
      const lx = R[0] * dx + R[3] * dy + R[6] * dz, ly = R[1] * dx + R[4] * dy + R[7] * dz, lz = R[2] * dx + R[5] * dy + R[8] * dz;
      let wx = hx, wz = hz;
      if (tp) {
        let u = ly / hy * 0.5 + 0.5;
        u = u < 0 ? 0 : u > 1 ? 1 : u;
        wx = hx * (1 + (tx - 1) * u);
        wz = hz * (1 + (tz - 1) * u);
      }
      const qx = Math.abs(lx) - (wx - rd), qy = Math.abs(ly) - (hy - rd), qz = Math.abs(lz) - (wz - rd);
      const ox = qx > 0 ? qx : 0, oy = qy > 0 ? qy : 0, oz = qz > 0 ? qz : 0;
      const m = Math.max(qx, qy, qz);
      return Math.sqrt(ox * ox + oy * oy + oz * oz) + (m < 0 ? m : 0) - rd;
    };
    const mx = Math.max(1, tx), mz = Math.max(1, tz);
    const ex = Math.abs(R[0]) * hx * mx + Math.abs(R[1]) * hy + Math.abs(R[2]) * hz * mz;
    const ey = Math.abs(R[3]) * hx * mx + Math.abs(R[4]) * hy + Math.abs(R[5]) * hz * mz;
    const ez = Math.abs(R[6]) * hx * mx + Math.abs(R[7]) * hy + Math.abs(R[8]) * hz * mz;
    bb = [cx - ex, cy - ey, cz - ez, cx + ex, cy + ey, cz + ez];
  } else if (type === "cone") {
    const a = p.a, b = p.b, r = pair(p.r), ra = r[0], rb = r[1], rd = p.round ?? 0;
    const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
    const baba = bax * bax + bay * bay + baz * baz, rba = rb - ra, kk = rba * rba + baba;
    f = (x, y, z) => {
      const pax = x - a[0], pay = y - a[1], paz = z - a[2];
      const papa = pax * pax + pay * pay + paz * paz;
      const paba = (pax * bax + pay * bay + paz * baz) / baba;
      const xx = Math.sqrt(Math.max(0, papa - paba * paba * baba));
      const cax = Math.max(0, xx - (paba < 0.5 ? ra : rb)), cay = Math.abs(paba - 0.5) - 0.5;
      let ff = (rba * (xx - ra) + paba * baba) / kk;
      ff = ff < 0 ? 0 : ff > 1 ? 1 : ff;
      const cbx = xx - ra - ff * rba, cby = paba - ff;
      const sgn = cbx < 0 && cay < 0 ? -1 : 1;
      return sgn * Math.sqrt(Math.min(cax * cax + cay * cay * baba, cbx * cbx + cby * cby * baba)) - rd;
    };
    const m = Math.max(ra, rb) + rd;
    bb = [
      Math.min(a[0], b[0]) - m, Math.min(a[1], b[1]) - m, Math.min(a[2], b[2]) - m,
      Math.max(a[0], b[0]) + m, Math.max(a[1], b[1]) + m, Math.max(a[2], b[2]) + m,
    ];
  } else if (type === "half") {
    // half-space { n, p }: solid where dot(n, x - p) < 0. Only meaningful with op "sub" (it has no bounds).
    const n = nrm3(p.n), d0 = n[0] * p.p[0] + n[1] * p.p[1] + n[2] * p.p[2];
    f = (x, y, z) => -(n[0] * x + n[1] * y + n[2] * z - d0);
    bb = [-BIG, -BIG, -BIG, BIG, BIG, BIG];
  } else throw new Error(`figures.sculpt: unknown part type "${type}"`);
  return { op, k, marks, bb, f };
}

/** Deterministic lattice hash -> [0, 1). */
function h3(i, j, k, s) {
  let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1440662683) ^ Math.imul(s, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function blurAxis(src, dst, nx, ny, nz, axis, r) {
  const n = axis === 0 ? nx : axis === 1 ? ny : nz;
  const stride = axis === 0 ? 1 : axis === 1 ? nx : nx * ny;
  const A = axis === 0 ? ny : nx, sA = axis === 0 ? nx : 1;
  const B = axis === 2 ? ny : nz, sB = axis === 2 ? nx : nx * ny;
  const inv = 1 / (2 * r + 1), last = n - 1;
  for (let b = 0; b < B; b++) {
    for (let a = 0; a < A; a++) {
      const start = a * sA + b * sB;
      let acc = 0;
      for (let q = -r; q <= r; q++) acc += src[start + (q < 0 ? 0 : q > last ? last : q) * stride];
      for (let i = 0; i < n; i++) {
        dst[start + i * stride] = acc * inv;
        const add = i + r + 1, rem = i - r;
        acc += src[start + (add > last ? last : add) * stride] - src[start + (rem < 0 ? 0 : rem) * stride];
      }
    }
  }
}
/** Two box passes per axis (a tent kernel of half-width 2r cells). Returns a new array. */
function blur3(src, nx, ny, nz, r) {
  const a = new Float32Array(src.length), b = new Float32Array(src.length);
  blurAxis(src, a, nx, ny, nz, 0, r); blurAxis(a, b, nx, ny, nz, 0, r);
  blurAxis(b, a, nx, ny, nz, 1, r); blurAxis(a, b, nx, ny, nz, 1, r);
  blurAxis(b, a, nx, ny, nz, 2, r); blurAxis(a, b, nx, ny, nz, 2, r);
  return b;
}

function normFacets(f, cell) {
  const o = typeof f === "number" ? { strength: f } : { ...(f || {}) };
  if (f === false || f === 0 || f == null) o.strength = o.strength ?? 0;
  return {
    size: o.size ?? 0.17, strength: o.strength ?? 0.6, maxDev: o.maxDev ?? 0.022, bias: o.bias ?? 0.25,
    stretch: o.stretch ?? [1, 1.7, 1], soft: o.soft ?? 0.07, lumps: o.lumps ?? 0.006, lumpScale: o.lumpScale ?? 7,
  };
}

/* -----------------------------------------------------------------------------
 *  2. Field -> surface nets -> { position, normal, color, index }
 * -------------------------------------------------------------------------- */
function sculptRaw(ctx, o) {
  const noise = ctx.noise;
  const blend = o.blend ?? 0.08;
  const seed = (o.seed ?? 1) | 0;
  const cps = o.parts.map((p) => compilePart(p, blend));
  const floor = o.floor ?? null;
  let cell = o.cell ?? 0.03;
  let out = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    out = meshField(cps, cell, floor, o, noise, seed);
    if (!o.maxTris || out.index.length / 3 <= o.maxTris) break;
    cell *= Math.sqrt(out.index.length / 3 / o.maxTris) * 1.04;
  }
  out.cell = cell;
  return out;
}

function meshField(cps, cell, floor, o, noise, seed) {
  const fc = normFacets(o.facets, cell);
  const R = Math.max(o.band ?? 0.17, cell * 3.2);
  // ---- bounds --------------------------------------------------------------
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const c of cps) {
    if (c.op !== "add") continue;
    for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], c.bb[a]); mx[a] = Math.max(mx[a], c.bb[a + 3]); }
  }
  const pad = R + 2 * cell;
  if (floor !== null) mn[1] = Math.max(mn[1], floor - pad * 0.5);
  const x0 = mn[0] - pad, y0 = floor !== null ? mn[1] - pad * 0.5 : mn[1] - pad, z0 = mn[2] - pad;
  const nx = Math.ceil((mx[0] + pad - x0) / cell) + 1, ny = Math.ceil((mx[1] + pad - y0) / cell) + 1, nz = Math.ceil((mx[2] + pad - z0) / cell) + 1;
  const nxy = nx * ny, N = nxy * nz;
  const F = new Float32Array(N).fill(BIG);
  const MK = new Float32Array(N).fill(1);
  // ---- splat every part into its own bounding box ----------------------------
  for (const c of cps) {
    const sub = c.op === "sub";
    const e = (sub ? 0 : R) + c.k + cell;
    const i0 = Math.max(0, Math.floor((c.bb[0] - e - x0) / cell)), i1 = Math.min(nx - 1, Math.ceil((c.bb[3] + e - x0) / cell));
    const j0 = Math.max(0, Math.floor((c.bb[1] - e - y0) / cell)), j1 = Math.min(ny - 1, Math.ceil((c.bb[4] + e - y0) / cell));
    const k0 = Math.max(0, Math.floor((c.bb[2] - e - z0) / cell)), k1 = Math.min(nz - 1, Math.ceil((c.bb[5] + e - z0) / cell));
    const f = c.f, k = c.k, mk = c.marks, ik = k > 0 ? 1 / k : 0;
    for (let kk = k0; kk <= k1; kk++) {
      const z = z0 + kk * cell;
      for (let jj = j0; jj <= j1; jj++) {
        const y = y0 + jj * cell;
        let idx = i0 + nx * jj + nxy * kk;
        for (let ii = i0; ii <= i1; ii++, idx++) {
          let d = f(x0 + ii * cell, y, z);
          const cur = F[idx];
          if (sub) {
            d = -d;
            if (d <= cur - k) continue; // no effect
            let v = cur > d ? cur : d;
            if (k > 0) { const h = (k - Math.abs(cur - d)) * ik; if (h > 0) v += h * h * h * k * (1 / 6); }
            F[idx] = v;
          } else {
            if (d >= cur + k) continue;
            const diff = cur - d;
            let v = cur < d ? cur : d;
            if (k > 0) {
              const h = (k - Math.abs(diff)) * ik;
              if (h > 0) v -= h * h * h * k * (1 / 6);
              let w = 0.5 + 0.5 * diff * ik;
              w = w < 0 ? 0 : w > 1 ? 1 : w;
              MK[idx] += (mk - MK[idx]) * w;
            } else if (diff > 0) MK[idx] = mk;
            F[idx] = v;
          }
        }
      }
    }
  }
  // analytic field (no culling): used for facet planes and anchors
  const evalField = (x, y, z) => {
    let v = BIG;
    for (let q = 0; q < cps.length; q++) {
      const c = cps[q], k = c.k;
      let d = c.f(x, y, z);
      if (c.op === "sub") {
        d = -d;
        let r = v > d ? v : d;
        if (k > 0) { const h = (k - Math.abs(v - d)) / k; if (h > 0) r += h * h * h * k * (1 / 6); }
        v = r;
      } else {
        let r = v < d ? v : d;
        if (k > 0) { const h = (k - Math.abs(v - d)) / k; if (h > 0) r -= h * h * h * k * (1 / 6); }
        v = r;
      }
    }
    return v;
  };
  // ---- clamp to the narrow band, cut the floor ---------------------------------
  for (let kk = 0, idx = 0; kk < nz; kk++)
    for (let jj = 0; jj < ny; jj++) {
      const fl = floor !== null ? floor - (y0 + jj * cell) : -BIG;
      for (let ii = 0; ii < nx; ii++, idx++) {
        let v = F[idx];
        v = v > R ? R : v < -R ? -R : v;
        if (v < fl) v = fl > R ? R : fl;
        F[idx] = v;
      }
    }
  // ---- tool marks: planar facets (smooth Voronoi of tangent planes) + lumps + custom displacement ---------
  const displace = o.displace || null;
  if (fc.strength > 0 || fc.lumps > 0 || displace) {
    const band = Math.min(R * 0.9, fc.maxDev * 2 + fc.lumps + 2.5 * cell + (o.displaceBand || 0));
    const sx = fc.size * fc.stretch[0], sy = fc.size * fc.stretch[1], sz = fc.size * fc.stretch[2];
    const planes = new Map();
    const eps = Math.max(0.008, cell * 0.5);
    const planeOf = (ci, cj, ck) => {
      const key = (ci + 512) + 1024 * ((cj + 512) + 1024 * (ck + 512));
      let pl = planes.get(key);
      if (pl !== undefined) return pl;
      let px = (ci + 0.5 + (h3(ci, cj, ck, seed) - 0.5) * 0.84) * sx;
      let py = (cj + 0.5 + (h3(ci, cj, ck, seed + 17) - 0.5) * 0.84) * sy;
      let pz = (ck + 0.5 + (h3(ci, cj, ck, seed + 31) - 0.5) * 0.84) * sz;
      const sxp = px, syp = py, szp = pz;
      let gx = 0, gy = 0, gz = 0, ok = true;
      for (let it = 0; it < 2; it++) {
        const d = evalField(px, py, pz);
        gx = evalField(px + eps, py, pz) - evalField(px - eps, py, pz);
        gy = evalField(px, py + eps, pz) - evalField(px, py - eps, pz);
        gz = evalField(px, py, pz + eps) - evalField(px, py, pz - eps);
        const gl = Math.hypot(gx, gy, gz);
        if (gl < 1e-7 || Math.abs(d) > 0.6) { ok = false; break; }
        gx /= gl; gy /= gl; gz /= gl;
        px -= d * gx; py -= d * gy; pz -= d * gz;
      }
      // a facet is a tangent plane at the foot point of its site, tilted a little (the hand is not exact)
      if (ok) {
        const tl = 0.1;
        gx += (h3(ci, cj, ck, seed + 51) - 0.5) * tl; gy += (h3(ci, cj, ck, seed + 61) - 0.5) * tl; gz += (h3(ci, cj, ck, seed + 71) - 0.5) * tl;
        const gl = Math.hypot(gx, gy, gz); gx /= gl; gy /= gl; gz /= gl;
      }
      pl = ok ? [sxp, syp, szp, gx, gy, gz, -(gx * px + gy * py + gz * pz)] : [sxp, syp, szp, 0, 0, 0, NaN];
      planes.set(key, pl);
      return pl;
    };
    const isx = 1 / sx, isy = 1 / sy, isz = 1 / sz, soft = fc.soft;
    const ls = fc.lumpScale;
    const dist = new Float64Array(27), pls = new Array(27);
    for (let kk = 1; kk < nz - 1; kk++) {
      const z = z0 + kk * cell;
      for (let jj = 1; jj < ny - 1; jj++) {
        const y = y0 + jj * cell;
        if (floor !== null && y < floor - 2 * cell) continue;
        let idx = 1 + nx * jj + nxy * kk;
        for (let ii = 1; ii < nx - 1; ii++, idx++) {
          const d = F[idx];
          const ad = d < 0 ? -d : d;
          if (ad >= band) continue;
          const x = x0 + ii * cell;
          let m = ad / band;
          m = m < 0.6 ? 1 : 1 - (m - 0.6) / 0.4; // fades the marks out at the edge of the band
          const mk = MK[idx];
          let dd = d;
          if (fc.strength > 0 && mk > 0.01) {
            const ux = x * isx, uy = y * isy, uz = z * isz;
            const ci = Math.floor(ux), cj = Math.floor(uy), ck = Math.floor(uz);
            let n = 0, d1 = Infinity;
            for (let c = -1; c <= 1; c++) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
              const pl = planeOf(ci + a, cj + b, ck + c);
              const ex = (x - pl[0]) * isx, ey = (y - pl[1]) * isy, ez = (z - pl[2]) * isz;
              const di = Math.sqrt(ex * ex + ey * ey + ez * ez);
              dist[n] = di; pls[n] = pl; n++;
              if (di < d1 && pl[6] === pl[6]) d1 = di;
            }
            if (d1 < Infinity) {
              let ws = 0, fs = 0;
              for (let q = 0; q < 27; q++) {
                const pl = pls[q];
                if (pl[6] !== pl[6]) continue;
                const e = (dist[q] - d1) / soft;
                if (e > 6) continue;
                const w = Math.exp(-e);
                ws += w;
                fs += w * (pl[3] * x + pl[4] * y + pl[5] * z + pl[6]);
              }
              let dev = fs / ws + fc.bias * fc.maxDev - d;
              dev = fc.maxDev * Math.tanh(dev / fc.maxDev);
              dd += fc.strength * dev * m * mk;
            }
          }
          if (fc.lumps > 0) {
            const l = noise.simplex3(x * ls + seed * 7.1, y * ls, z * ls) * 0.65 + noise.simplex3(x * ls * 2.7, y * ls * 2.7 + seed * 3.3, z * ls * 2.7) * 0.35;
            dd -= fc.lumps * l * m * (0.35 + 0.65 * mk);
          }
          if (displace) dd += displace(x, y, z) * m;
          F[idx] = dd;
        }
      }
    }
  }
  // ---- curvature at two scales (blurred field: < 0 in a crease, > 0 on a ridge) ---------------
  const rS = Math.max(1, Math.round(0.03 / cell)), rL = Math.max(rS + 1, Math.round(0.085 / cell));
  let src = F;
  if (floor !== null && o.groundCavity !== false) {
    // the ground is solid for the cavity term: the foot of the figure is a crease, not an edge
    src = new Float32Array(N);
    for (let kk = 0, idx = 0; kk < nz; kk++)
      for (let jj = 0; jj < ny; jj++) {
        const g = y0 + jj * cell - floor;
        for (let ii = 0; ii < nx; ii++, idx++) { const v = F[idx]; src[idx] = g < v ? (g < -R ? -R : g) : v; }
      }
  }
  const BS = blur3(src, nx, ny, nz, rS), BL = blur3(src, nx, ny, nz, rL);
  // variance of the double box blur -> blurred field / (variance / 2) ~ sum of principal curvatures (1/m)
  const kS = 1 / (((2 * rS + 1) ** 2 - 1) / 12 * cell * cell), kL = 1 / (((2 * rL + 1) ** 2 - 1) / 12 * cell * cell);
  // ---- surface nets -------------------------------------------------------------
  const cellVert = new Int32Array(N).fill(-1);
  const P = [];
  const off = [0, 1, nx, nx + 1, nxy, nxy + 1, nxy + nx, nxy + nx + 1];
  const EA = [0, 2, 4, 6, 0, 1, 4, 5, 0, 1, 2, 3], EB = [1, 3, 5, 7, 2, 3, 6, 7, 4, 5, 6, 7];
  const cv = new Float64Array(8);
  let vc = 0;
  for (let kk = 0; kk < nz - 1; kk++)
    for (let jj = 0; jj < ny - 1; jj++) {
      let base = nx * jj + nxy * kk;
      for (let ii = 0; ii < nx - 1; ii++, base++) {
        let mask = 0;
        for (let c = 0; c < 8; c++) { const v = F[base + off[c]]; cv[c] = v; if (v < 0) mask |= 1 << c; }
        if (mask === 0 || mask === 255) continue;
        let sx = 0, sy = 0, sz = 0, cnt = 0;
        for (let e = 0; e < 12; e++) {
          const a = EA[e], b = EB[e], va = cv[a], vb = cv[b];
          if (va < 0 === vb < 0) continue;
          const t = va / (va - vb);
          const ax = a & 1, ay = (a >> 1) & 1, az = (a >> 2) & 1;
          sx += ax + t * ((b & 1) - ax); sy += ay + t * (((b >> 1) & 1) - ay); sz += az + t * (((b >> 2) & 1) - az);
          cnt++;
        }
        P.push(ii + sx / cnt, jj + sy / cnt, kk + sz / cnt);
        cellVert[base] = vc++;
      }
    }
  const I = [];
  const quad = (a, b, c, d, fwd) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (!fwd) { const t = b; b = d; d = t; }
    const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2], cx = P[c * 3], cy = P[c * 3 + 1], cz = P[c * 3 + 2];
    const bx = P[b * 3], by = P[b * 3 + 1], bz = P[b * 3 + 2], dx = P[d * 3], dy = P[d * 3 + 1], dz = P[d * 3 + 2];
    const ac = (ax - cx) ** 2 + (ay - cy) ** 2 + (az - cz) ** 2, bd = (bx - dx) ** 2 + (by - dy) ** 2 + (bz - dz) ** 2;
    if (ac <= bd) I.push(a, b, c, a, c, d);
    else I.push(a, b, d, b, c, d);
  };
  for (let kk = 1; kk < nz - 1; kk++)
    for (let jj = 1; jj < ny - 1; jj++) {
      let base = 1 + nx * jj + nxy * kk;
      for (let ii = 1; ii < nx - 1; ii++, base++) {
        const d0 = F[base], in0 = d0 < 0;
        if (in0 !== F[base + 1] < 0) quad(cellVert[base], cellVert[base - nx], cellVert[base - nx - nxy], cellVert[base - nxy], in0);
        if (in0 !== F[base + nx] < 0) quad(cellVert[base], cellVert[base - nxy], cellVert[base - nxy - 1], cellVert[base - 1], in0);
        if (in0 !== F[base + nxy] < 0) quad(cellVert[base], cellVert[base - 1], cellVert[base - 1 - nx], cellVert[base - nx], in0);
      }
    }
  // ---- attributes ------------------------------------------------------------------
  const tri = (A, gx, gy, gz) => {
    const i = gx < 0 ? 0 : gx > nx - 1.001 ? nx - 1.001 : gx, j = gy < 0 ? 0 : gy > ny - 1.001 ? ny - 1.001 : gy, k = gz < 0 ? 0 : gz > nz - 1.001 ? nz - 1.001 : gz;
    const i0 = i | 0, j0 = j | 0, k0 = k | 0, fx = i - i0, fy = j - j0, fz = k - k0;
    const b = i0 + nx * j0 + nxy * k0;
    const c00 = A[b] + (A[b + 1] - A[b]) * fx, c10 = A[b + nx] + (A[b + nx + 1] - A[b + nx]) * fx;
    const c01 = A[b + nxy] + (A[b + nxy + 1] - A[b + nxy]) * fx, c11 = A[b + nxy + nx] + (A[b + nxy + nx + 1] - A[b + nxy + nx]) * fx;
    const c0 = c00 + (c10 - c00) * fy, c1 = c01 + (c11 - c01) * fy;
    return c0 + (c1 - c0) * fz;
  };
  const position = new Float32Array(vc * 3), normal = new Float32Array(vc * 3), color = new Float32Array(vc * 3);
  const st = 0.8;
  for (let v = 0; v < vc; v++) {
    const gx = P[v * 3], gy = P[v * 3 + 1], gz = P[v * 3 + 2];
    position[v * 3] = x0 + gx * cell; position[v * 3 + 1] = y0 + gy * cell; position[v * 3 + 2] = z0 + gz * cell;
    let ax = tri(F, gx + st, gy, gz) - tri(F, gx - st, gy, gz), ay = tri(F, gx, gy + st, gz) - tri(F, gx, gy - st, gz), az = tri(F, gx, gy, gz + st) - tri(F, gx, gy, gz - st);
    const l = Math.hypot(ax, ay, az) || 1;
    ax /= l; ay /= l; az /= l;
    normal[v * 3] = ax; normal[v * 3 + 1] = ay; normal[v * 3 + 2] = az;
    const cs = tri(BS, gx, gy, gz), cl = tri(BL, gx, gy, gz);
    const sat = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
    const cuS = cs * kS, cuL = cl * kL; // > 0 convex, < 0 concave
    const cav = sat(sat((-cuL - 0.8) / 6.5) * 0.85 + sat((-cuS - 3) / 14) * 0.6);
    const ridge = sat(sat((cuS - 7) / 15) * 0.85 + sat((cuL - 5) / 8) * 0.4);
    let up = (ay - 0.3) / 0.6;
    up = sat(up); up = up * up * (3 - 2 * up);
    color[v * 3] = cav;
    color[v * 3 + 1] = sat(up * (0.6 + 0.6 * cav));
    color[v * 3 + 2] = ridge;
  }
  // drop the hidden base cap (triangles lying on the floor plane)
  let index = I;
  if (floor !== null && o.openBase !== false) {
    index = [];
    const lim = floor + cell * 0.55;
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t], b = I[t + 1], c = I[t + 2];
      if (position[a * 3 + 1] < lim && position[b * 3 + 1] < lim && position[c * 3 + 1] < lim && normal[a * 3 + 1] + normal[b * 3 + 1] + normal[c * 3 + 1] < -1.2) continue;
      index.push(a, b, c);
    }
  }
  /** March from p along dir until the surface (final, marked field). Returns [x,y,z] or null. */
  const trace = (p, dir, maxDist = 6) => {
    let x = p[0], y = p[1], z = p[2], t = 0;
    const dl = Math.hypot(dir[0], dir[1], dir[2]) || 1, dx = dir[0] / dl, dy = dir[1] / dl, dz = dir[2] / dl;
    for (let s = 0; s < 600 && t < maxDist; s++) {
      const gx = (x - x0) / cell, gy = (y - y0) / cell, gz = (z - z0) / cell;
      const inside = gx >= 0 && gy >= 0 && gz >= 0 && gx <= nx - 1 && gy <= ny - 1 && gz <= nz - 1;
      const d = inside ? tri(F, gx, gy, gz) : R;
      if (d < 0.0015) return [x, y, z];
      const step = Math.max(d * 0.7, cell * 0.2);
      x += dx * step; y += dy * step; z += dz * step; t += step;
    }
    return null;
  };
  const normalAt = (p) => {
    const gx = (p[0] - x0) / cell, gy = (p[1] - y0) / cell, gz = (p[2] - z0) / cell;
    const ax = tri(F, gx + 1, gy, gz) - tri(F, gx - 1, gy, gz), ay = tri(F, gx, gy + 1, gz) - tri(F, gx, gy - 1, gz), az = tri(F, gx, gy, gz + 1) - tri(F, gx, gy, gz - 1);
    const l = Math.hypot(ax, ay, az) || 1;
    return [ax / l, ay / l, az / l];
  };
  return { position, normal, color, index: Uint32Array.from(index), trace, normalAt, grid: [nx, ny, nz], evalField };
}

function toGeometry(ctx, raw) {
  const { THREE } = ctx;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(raw.position, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(raw.normal, 3));
  g.setAttribute("color", new THREE.BufferAttribute(raw.color, 3));
  g.setIndex(new THREE.BufferAttribute(raw.position.length / 3 > 65535 ? raw.index : Uint16Array.from(raw.index), 1));
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

/** Concatenate raw meshes ({position, normal, color, index}). */
function mergeRaw(list) {
  let nv = 0, ni = 0;
  for (const r of list) { nv += r.position.length / 3; ni += r.index.length; }
  const position = new Float32Array(nv * 3), normal = new Float32Array(nv * 3), color = new Float32Array(nv * 3), index = new Uint32Array(ni);
  let vo = 0, io = 0;
  for (const r of list) {
    position.set(r.position, vo * 3); normal.set(r.normal, vo * 3); color.set(r.color, vo * 3);
    for (let i = 0; i < r.index.length; i++) index[io + i] = r.index[i] + vo;
    vo += r.position.length / 3; io += r.index.length;
  }
  return { position, normal, color, index };
}

/**
 * sculpt(ctx, { parts, cell, blend, seed, facets, key, floor, maxTris, displace }) -> BufferGeometry
 * (position, normal, color = (cavity, upFacingDust, ridgeWear), index). Cached by `key` (ctx.memo).
 */
export function sculpt(ctx, opts) {
  const make = () => toGeometry(ctx, sculptRaw(ctx, opts));
  return opts.key ? ctx.memo(`figures|sculpt|${opts.key}`, make) : make();
}

/* -----------------------------------------------------------------------------
 *  3. Authoring helpers
 * -------------------------------------------------------------------------- */
const rad = (r) => (r ? [r[0] * DEG, (r[1] || 0) * DEG, (r[2] || 0) * DEG] : undefined);
const Lm = (a, b, ra, rb, o) => ({ type: "limb", a, b, ra, rb: rb ?? ra, ...(o || {}) });
const El = (c, r, rot, o) => ({ type: "ellipsoid", c, r, rot: rad(rot), ...(o || {}) });
const Bx = (c, half, round, rot, o) => ({ type: "box", c, half, round, rot: rad(rot), ...(o || {}) });
/** A plane of cloth laid from a to b: half width hw along `wdir`, half thickness ht; taper narrows toward b. */
const Slab = (a, b, hw, ht, wdir, o) => ({
  type: "box", c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], half: [hw, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2, ht],
  round: Math.min(0.05, ht * 0.8), axes: { y: [b[0] - a[0], b[1] - a[1], b[2] - a[2]], x: wdir }, ...(o || {}),
});
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scl3 = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const nrm3 = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const crs3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/* -----------------------------------------------------------------------------
 *  4. The warrior (master height 4.7 m, faces +Z, lance at +X)
 * -------------------------------------------------------------------------- */
const WARRIOR_POSES = [
  { // 0 — garde: forearm raised to the shaft, the cloak crossing the chest on a diagonal up to the far shoulder
    hip: 0.03, tilt: 0.03, headYaw: 5, lance: [1.1, 0.34], elbow: [0.86, 2.6, -0.1], fist: 3.2, wrap: "diagonal", knee: -1,
  },
  { // 1 — veille: the cloak closed like a wall, one vertical overlap; the shaft held close, the fist coming out of the opening
    hip: 0.0, tilt: 0.0, headYaw: 0, lance: [0.56, 0.6], elbow: [0.5, 2.62, 0.22], fist: 3.05, wrap: "central", knee: 0,
  },
  { // 2 — repos: straight arm, low grip, head turned away, a short cape over both shoulders
    hip: -0.04, tilt: -0.035, headYaw: -14, lance: [1.02, 0.16], elbow: [0.8, 2.72, 0.0], fist: 1.9, wrap: "cape", knee: 1,
  },
];

function warriorParts(poseIndex) {
  const p = WARRIOR_POSES[poseIndex] || WARRIOR_POSES[0];
  const hx = p.hip, st = p.tilt;
  const parts = [];
  const lx = p.lance[0], lz = p.lance[1];
  // The body is ONE column of cloth, carved in big planes: heavy at the ground, narrow at the shoulders.
  const HW = 0.76, HD = 0.58, TW = 0.75, TD = 0.6, Y0 = -0.04, HH = 1.99, CX = hx * 0.5, CZ = -0.04;
  const G = 0.09; // thickness of the outer layer of cloth
  const column = (grow, o) => Bx([CX, Y0 + HH, CZ], [HW + grow, HH, HD + grow], 0.05 + grow * 0.3, null, { taper: [TW, TD], ...o });
  // points on the faces of the outer column (t = -1..1 across the face, y = height)
  const uy = (y) => Math.min(1, Math.max(0, (y - Y0) / (2 * HH)));
  const wAt = (y, g = G) => (HW + g) * (1 + (TW - 1) * uy(y)), dAt = (y, g = G) => (HD + g) * (1 + (TD - 1) * uy(y));
  const front = (t, y, g) => [CX + t * wAt(y, g), y, CZ + dAt(y, g)];
  const back = (t, y, g) => [CX + t * wAt(y, g), y, CZ - dAt(y, g)];
  const side = (s, t, y, g) => [CX + s * wAt(y, g), y, CZ + t * dAt(y, g)];
  const NF = [0, 0, 1], NB = [0, 0, -1];
  /* A carved fold: a V-notch from a to b (points on a face of normal n), d0..d1 deep, one steep wall and one long
   * ramp (flip = which side the ramp runs to). This is the whole vocabulary of the drapery. */
  const notch = (a, b, n, d0, d1, flip = 1, phi = 24, k = 0.022) => {
    const dir = nrm3([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    const c = scl3(nrm3(crs3(dir, n)), flip);
    const cs = Math.cos(phi * DEG), sn = Math.sin(phi * DEG);
    const w1 = [n[0] * sn + c[0] * cs, n[1] * sn + c[1] * cs, n[2] * sn + c[2] * cs];
    const w2 = [n[0] * cs - c[0] * sn, n[1] * cs - c[1] * sn, n[2] * cs - c[2] * sn];
    const hw = 0.3, ht = 0.24;
    const off = add3(scl3(w1, hw), scl3(w2, ht));
    const ea = add3(add3(a, scl3(n, -d0)), off), eb = add3(add3(b, scl3(n, -d1)), off);
    parts.push({ ...Slab(ea, eb, hw, ht, w1, { op: "sub", blend: k }), round: 0.004 });
  };
  const cut = (n, pt, k = 0.03) => parts.push({ type: "half", op: "sub", blend: k, n, p: pt });

  // --- outer layer of cloth (laid first, cut and folded; then the under-layer is added) ---
  parts.push(column(G, { blend: 0.03 }));
  if (p.wrap === "diagonal") {
    // its upper edge crosses the chest from under the lance arm up to the far shoulder
    cut([0.7, 0.714, -0.02], [0.84, 2.36, 0], 0.02);
    // the folds fan out from that shoulder, parallel to the edge at first, then falling
    notch(front(-0.66, 3.3), front(-0.8, 0.1), NF, 0.03, 0.1, 1);
    notch(front(-0.2, 3.05), front(-0.34, 0.1), NF, 0.03, 0.11, 1);
    notch(front(0.12, 2.72), front(0.2, 0.1), NF, 0.03, 0.11, 1);
    notch(front(0.5, 2.36), front(0.7, 0.1), NF, 0.03, 0.1, 1);
    notch(back(-0.6, 3.5), back(-0.75, 0.1), NB, 0.03, 0.1, -1);
    notch(back(-0.12, 3.5), back(-0.2, 0.1), NB, 0.04, 0.12, -1);
    notch(back(0.4, 3.2), back(0.56, 0.1), NB, 0.03, 0.1, 1);
    notch(side(-1, 0.2, 3.2), side(-1, 0.05, 0.1), [-1, 0, 0], 0.03, 0.1, 1);
    notch(side(1, -0.2, 2.1), side(1, -0.05, 0.1), [1, 0, 0], 0.03, 0.09, 1);
  } else if (p.wrap === "central") {
    // closed like a wall: one vertical overlap right of the centre, the under-layer showing beside it
    cut([1, 0.02, 0.35], front(0.2, 2.0), 0.02);
    notch(front(-0.7, 3.4), front(-0.78, 0.1), NF, 0.03, 0.1, 1);
    notch(front(-0.32, 3.5), front(-0.4, 0.1), NF, 0.03, 0.11, 1);
    notch(back(-0.5, 3.5), back(-0.62, 0.1), NB, 0.03, 0.1, -1);
    notch(back(0.0, 3.5), back(0.04, 0.1), NB, 0.04, 0.12, 1);
    notch(back(0.5, 3.5), back(0.64, 0.1), NB, 0.03, 0.1, 1);
    notch(side(-1, 0.1, 3.2), side(-1, -0.05, 0.1), [-1, 0, 0], 0.03, 0.1, 1);
  } else {
    // a short cape: its hem higher in front, longer behind
    cut([0.04, -0.965, 0.26], [0, 2.4, 0], 0.02);
    notch(front(-0.4, 3.5), front(-0.52, 2.2), NF, 0.03, 0.07, 1);
    notch(front(0.3, 3.5), front(0.36, 2.2), NF, 0.03, 0.07, -1);
    notch(back(-0.3, 3.5), back(-0.4, 2.0), NB, 0.03, 0.08, -1);
    notch(back(0.3, 3.5), back(0.42, 2.0), NB, 0.03, 0.08, 1);
  }
  // --- under-layer: the calm column ---
  parts.push(column(0, { blend: 0.02 }));
  if (p.wrap === "cape") {
    // the long robe under the cape: folds to the ground
    notch(front(-0.5, 2.3, 0), front(-0.64, 0.1, 0), NF, 0.03, 0.1, 1);
    notch(front(0.0, 2.3, 0), front(0.04, 0.1, 0), NF, 0.03, 0.11, 1);
    notch(front(0.5, 2.3, 0), front(0.66, 0.1, 0), NF, 0.03, 0.1, -1);
    notch(back(-0.4, 2.2, 0), back(-0.5, 0.1, 0), NB, 0.03, 0.1, -1);
    notch(back(0.25, 2.2, 0), back(0.34, 0.1, 0), NB, 0.03, 0.11, 1);
    notch(side(-1, 0.0, 2.2, 0), side(-1, -0.1, 0.1, 0), [-1, 0, 0], 0.03, 0.09, 1);
    notch(side(1, 0.0, 1.6, 0), side(1, 0.1, 0.1, 0), [1, 0, 0], 0.03, 0.09, 1);
  } else if (p.wrap === "central") {
    notch(front(0.62, 2.6, 0), front(0.74, 0.1, 0), NF, 0.03, 0.1, -1);
    notch(side(1, 0.0, 2.4, 0), side(1, -0.1, 0.1, 0), [1, 0, 0], 0.03, 0.09, 1);
  }
  // --- cuts through both layers: the sloping shoulders, and two long chamfers that break the box ---
  const yS = 3.6;
  cut(nrm3([0.42, 0.5, 0]), [CX + 0.2, 4.0 + st, 0], 0.04);
  cut(nrm3([-0.42, 0.5, 0]), [CX - 0.2, 4.0 - st, 0], 0.04);
  cut(nrm3([-0.62, 0.05, 0.78]), front(-0.62, 2.0), 0.03);
  cut(nrm3([0.5, 0.04, -0.86]), back(0.66, 2.0), 0.03);
  cut(nrm3([0, 0.28, 0.96]), [0, 3.92, CZ + dAt(3.9) - 0.1], 0.04); // the chest falls back toward the collar
  cut(nrm3([0, 0.34, -0.94]), [0, 3.92, CZ - dAt(3.9) + 0.12], 0.04); // and the nape
  // cast base: the feet and the hem fuse into it
  parts.push(Bx([0.16, 0.03, 0.1], [1.16, 0.115, 0.92], 0.03, [0, 5, 0], { blend: 0.05, marks: 0.15, taper: [0.95, 0.95] }));
  // collar of cloth, a strong neck, a small smooth ovoid head — chin lifted 8 degrees, no face
  parts.push(El([CX, 3.93, -0.05], [0.33, 0.1, 0.27], [-8, 0, 0], { blend: 0.06 }));
  parts.push(Lm([CX, 3.84, -0.06], [CX, 4.27, 0.0], [0.15, 0.15], [0.122, 0.122], { blend: 0.07, marks: 0.25 }));
  parts.push(El([CX, 4.435, 0.022], [0.192, 0.266, 0.224], [-8, p.headYaw, 0], { blend: 0.04, marks: 0.06 }));
  // feet: two heavy blocks coming out of the hem
  parts.push(Bx([-0.29, 0.2, 0.7], [0.18, 0.15, 0.3], 0.06, [0, -8, 0], { blend: 0.05, marks: 0.5 }));
  parts.push(Bx([0.3, 0.2, 0.68], [0.18, 0.15, 0.3], 0.06, [0, 9, 0], { blend: 0.05, marks: 0.5 }));
  // the free knee pushes the cloth: one broad plane from the knee to the foot
  if (p.knee !== 0) {
    const kx = p.knee * 0.29 + hx;
    const kz = CZ + dAt(1.7);
    parts.push(Slab([kx, 1.9, kz - 0.06], [kx * 1.04, 0.2, CZ + dAt(0.2) + 0.1], 0.25, 0.1, [1, 0, 0], { blend: 0.07, taper: [1.2, 1] }));
  }
  const S = [CX + 0.52, yS + st, -0.02]; // lance-side shoulder
  const F = [lx, p.fist, lz]; // fist on the shaft
  const E = p.elbow;
  // --- lance arm: a sleeve of planes -> a square forearm -> a block of a fist fused on the shaft (no fingers) ---
  const fist = (Fx, k) => parts.push(Bx(Fx, [0.115, 0.17, 0.135], 0.045, [0, 12 * k, 0], { blend: 0.05, marks: 0.5 }));
  if (p.wrap === "diagonal") {
    parts.push(Slab(S, E, 0.2, 0.16, [0, 0, 1], { blend: 0.07, taper: [0.95, 1] }));
    parts.push(Slab(E, F, 0.125, 0.115, [0, 0.6, -0.8], { blend: 0.05, taper: [0.9, 1] }));
    fist(F, 1);
    // the sleeve: one flat triangle of cloth hanging from the forearm
    parts.push(Slab([E[0] + 0.02, E[1] + 0.34, E[2] + 0.12], [E[0] - 0.08, E[1] - 1.25, E[2] - 0.02], 0.36, 0.07, [-0.2, 0, 1], { blend: 0.04, taper: [0.22, 1] }));
  } else if (p.wrap === "central") {
    // the forearm comes out of the overlap, the hidden arm is a long plane across the chest under the cloth
    parts.push(Slab(E, F, 0.125, 0.115, [1, 0, 0], { blend: 0.06, taper: [0.9, 1] }));
    fist(F, 0.5);
    parts.push(Slab([CX - 0.66, 2.62, CZ + dAt(2.62) - 0.14], [CX + 0.1, 2.98, CZ + dAt(2.98) - 0.1], 0.19, 0.12, [0, 1, 0], { blend: 0.12 }));
  } else {
    parts.push(Slab(S, mix3(S, F, 0.46), 0.2, 0.16, [0, 0, 1], { blend: 0.07 }));
    parts.push(Slab(mix3(S, F, 0.4), F, 0.14, 0.125, [0, 0, 1], { blend: 0.05, taper: [0.85, 1] }));
    fist(F, 1);
  }
  const anchors = {
    base: [0, 0, 0], forearm: mix3(E, F, 0.5), shoulder: [S[0] + 0.04, S[1] + 0.12, S[2]], head: [CX, 4.435, 0.022], headTop: [CX, 4.7, -0.01],
    fist: F, lanceBase: [lx, 0.13, lz], lanceTop: [lx, WARRIOR_REF * LANCE_RATIO, lz], elbow: E,
  };
  return { parts, anchors };
}

/** The lance: a hand-forged shaft, a socket and a leaf blade (flat-shaded, midrib). Raw mesh. */
function lanceRaw(ctx, base, top, seed) {
  const r = ctx.rng(`lance${seed}`);
  const pos = [], nor = [], col = [], idx = [];
  const bladeLen = 1.05, socketLen = 0.34;
  const yShaftTop = top[1] - bladeLen - socketLen;
  const radial = 9, rings = 16;
  const ringAt = (y, rad, ox, oz) => {
    const start = pos.length / 3;
    for (let i = 0; i < radial; i++) {
      const a = (i / radial) * Math.PI * 2;
      pos.push(base[0] + ox + Math.cos(a) * rad, y, base[2] + oz + Math.sin(a) * rad);
      nor.push(Math.cos(a), 0, Math.sin(a));
      col.push(0.12, 0, 0.45);
    }
    return start;
  };
  let prev = -1;
  const stations = [];
  for (let i = 0; i <= rings; i++) {
    const u = i / rings;
    stations.push([base[1] + (yShaftTop - base[1]) * u, 0.043 - 0.012 * u + (r() - 0.5) * 0.004, (r() - 0.5) * 0.012, (r() - 0.5) * 0.012]);
  }
  stations.unshift([base[1] - 0.04, 0.02, 0, 0]); // butt
  stations.push([yShaftTop + socketLen * 0.5, 0.05, 0, 0], [yShaftTop + socketLen, 0.03, 0, 0]); // socket swelling
  for (const [y, rad, ox, oz] of stations) {
    const cur = ringAt(y, rad, ox, oz);
    if (prev >= 0)
      for (let i = 0; i < radial; i++) {
        const a = prev + i, b = prev + ((i + 1) % radial), c = cur + i, d = cur + ((i + 1) % radial);
        idx.push(a, c, b, b, c, d);
      }
    prev = cur;
  }
  // leaf blade: diamond section, lofted; flat faces
  const y0 = yShaftTop + socketLen - 0.02, n = 12;
  const sec = (u) => {
    const w = 0.165 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.62)), 0.85) + 0.012 * (1 - u), t = 0.036 * (1 - 0.75 * u) + 0.004;
    const y = y0 + bladeLen * u;
    return [[base[0] + w, y, base[2]], [base[0], y, base[2] + t], [base[0] - w, y, base[2]], [base[0], y, base[2] - t]];
  };
  for (let i = 0; i < n; i++) {
    const A = sec(i / n), B = i === n - 1 ? null : sec((i + 1) / n);
    const tip = [base[0], y0 + bladeLen, base[2]];
    for (let q = 0; q < 4; q++) {
      const a = A[q], b = A[(q + 1) % 4], c = B ? B[q] : tip, d = B ? B[(q + 1) % 4] : tip;
      const nn = nrm3(crs3([c[0] - a[0], c[1] - a[1], c[2] - a[2]], [b[0] - a[0], b[1] - a[1], b[2] - a[2]]));
      const s = pos.length / 3;
      for (const v of [a, b, c, d]) { pos.push(v[0], v[1], v[2]); nor.push(nn[0], nn[1], nn[2]); col.push(0.05, 0, 0.7); }
      idx.push(s, s + 2, s + 1);
      if (B) idx.push(s + 1, s + 2, s + 3);
    }
  }
  return { position: Float32Array.from(pos), normal: Float32Array.from(nor), color: Float32Array.from(col), index: Uint32Array.from(idx) };
}

function finishFigure(ctx, rec, height, refHeight, material, mirror) {
  const { THREE } = ctx;
  const s = height / refHeight;
  const mesh = new THREE.Mesh(rec.geometry, material);
  mesh.scale.set(mirror ? -s : s, s, s);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const conv = (v) => {
    if (Array.isArray(v) && typeof v[0] === "number") return [v[0] * s * (mirror ? -1 : 1), v[1] * s, v[2] * s];
    if (Array.isArray(v)) return v.map(conv);
    if (v && typeof v === "object") { const o = {}; for (const k in v) o[k] = k === "normal" || k === "tangent" ? [v[k][0] * (mirror ? -1 : 1), v[k][1], v[k][2]] : conv(v[k]); return o; }
    return v;
  };
  mesh.userData.anchorsLocal = rec.anchors;
  mesh.userData.triangles = rec.geometry.index.count / 3;
  return { mesh, height, anchors: conv(rec.anchors), scale: s };
}

/** anchorWorld(fig, name, target?) -> THREE.Vector3 in world space, whatever you did to fig.mesh. */
export function anchorWorld(fig, name, target) {
  const mesh = fig.mesh || fig;
  const a = mesh.userData.anchorsLocal[name];
  const THREE_V = target || mesh.position.clone();
  mesh.updateWorldMatrix(true, false);
  return THREE_V.set(a[0], a[1], a[2]).applyMatrix4(mesh.matrixWorld);
}

const WARRIOR_FACETS = { strength: 0.8, size: 0.3, stretch: [1, 2.2, 1], maxDev: 0.014, soft: 0.03, lumps: 0.0025, lumpScale: 6 };

export function warrior(ctx, opts = {}) {
  const { pose = 0, height = WARRIOR_REF, seed = 1, lod = "hero", mirror = false, patina = 0.15 } = opts;
  const far = lod === "far";
  const rec = ctx.memo(`figures|warrior|${pose}|${seed}|${lod}`, () => {
    const { parts, anchors } = warriorParts(pose);
    const raw = sculptRaw(ctx, {
      parts, seed: seed * 13 + pose, floor: 0, blend: 0.08,
      cell: far ? 0.075 : 0.029, maxTris: far ? 5600 : 56000,
      facets: far ? { strength: 0.5, size: 0.24, lumps: 0 } : WARRIOR_FACETS,
    });
    const lance = lanceRaw(ctx, anchors.lanceBase, anchors.lanceTop, seed);
    return { geometry: toGeometry(ctx, mergeRaw([raw, lance])), anchors };
  });
  const material = opts.material || bronze(ctx, { patina, detail: opts.detail ?? 1 });
  return finishFigure(ctx, rec, height, WARRIOR_REF, material, mirror);
}

/* -----------------------------------------------------------------------------
 *  5. The grandmother (master height 4 m, seated, faces +Z)
 * -------------------------------------------------------------------------- */
const GM_HEAD = { c: [0, 3.38, -0.14], rot: [14, 0, 3] };
const GM_R = rotMat(rad(GM_HEAD.rot));
const gmHead = (x, y, z) => [GM_HEAD.c[0] + GM_R[0] * x + GM_R[1] * y + GM_R[2] * z, GM_HEAD.c[1] + GM_R[3] * x + GM_R[4] * y + GM_R[5] * z, GM_HEAD.c[2] + GM_R[6] * x + GM_R[7] * y + GM_R[8] * z];
function grandmotherParts() {
  const parts = [];
  // socle de terre cuite : une dalle basse, à peine de travers
  parts.push(Bx([0, 0.05, 0.2], [1.3, 0.085, 1.34], 0.06, [0, 4, 0], { blend: 0.1, marks: 0.6 }));
  // 1. le pagne : le siège, les cuisses et les genoux sous UNE étoffe, évasée vers le sol
  parts.push(Bx([0, 0.78, 0.12], [0.98, 0.78, 0.98], 0.28, null, { taper: [0.8, 0.84], blend: 0.16 }));
  parts.push(Bx([0, 0.72, 1.14], [0.84, 0.76, 0.1], 0.08, [-8, 0, 0], { taper: [0.92, 1], blend: 0.14 })); // le pan qui tombe des genoux
  for (const s of [-1, 1]) {
    parts.push(El([s * 0.48, 1.5, 0.9], [0.34, 0.28, 0.38], null, { blend: 0.22 })); // genou sous l'étoffe
    parts.push(El([s * 0.34, 0.15, 1.36], [0.17, 0.1, 0.2], [0, s * 8, 0], { blend: 0.1, marks: 0.5 })); // le bout du pied sous l'ourlet
  }
  // 2. le boubou : UNE cloche, des épaules tombantes aux coudes (les bras sont dessous) ; le haut du dos s'arrondit (l'âge)
  parts.push(Lm([0, 2.68, -0.36], [0, 1.82, -0.28], [0.64, 0.36], [0.95, 0.56], { side: [1, 0, 0], blend: 0.2 }));
  parts.push(El([0, 2.52, -0.62], [0.52, 0.46, 0.3], [10, 0, 0], { blend: 0.24 })); // le dos rond, porté en avant
  parts.push(Lm([0, 3.06, -0.3], [0, 2.3, -0.34], [0.3, 0.27], [0.86, 0.52], { side: [1, 0, 0], blend: 0.24 })); // le châle : un cône du menton aux coudes, épaules tombantes, aucun angle
  parts.push(El([0, 1.72, 0.24], [0.6, 0.3, 0.5], null, { blend: 0.25 })); // le giron, plein : aucun creux sombre sous les mains
  for (const s of [-1, 1]) {
    // l'avant-bras sous la manche, posé sur la cuisse
    parts.push(Lm([s * 0.8, 1.96, -0.04], [s * 0.2, 1.77, 0.6], [0.2, 0.17], [0.15, 0.12], { blend: 0.2 }));
  }
  parts.push(El([0, 1.77, 0.68], [0.3, 0.11, 0.2], [-6, 0, 0], { blend: 0.14, marks: 0.4 })); // les mains jointes dans le giron, sans doigts
  // 3. le cou, court ; la tête ovoïde, inclinée de 14 degrés vers l'eau, portée en avant des épaules
  const HC = GM_HEAD.c, HR = GM_HEAD.rot, hp = gmHead;
  parts.push(Lm([0, 2.92, -0.34], [0, 3.2, -0.2], [0.18, 0.18], [0.16, 0.16], { blend: 0.12, marks: 0.2 }));
  parts.push(El([0, 3.04, -0.3], [0.42, 0.19, 0.35], [10, 0, 0], { blend: 0.18 })); // le châle, roulé autour du cou
  parts.push(El(HC, [0.21, 0.29, 0.24], HR, { blend: 0.05, marks: 0.06 }));
  // 4. le moussor : un bandeau au ras du front et des oreilles, puis l'étoffe monte, plus large que le crâne, couchée vers
  //    l'arrière ; le nœud fait un second lobe, plus bas, au-dessus du front
  parts.push(El(hp(0, 0.11, -0.05), [0.24, 0.15, 0.255], HR, { blend: 0.07, marks: 0.4 }));
  parts.push(El(hp(0.0, 0.42, -0.15), [0.46, 0.37, 0.42], [HR[0] - 14, 0, HR[2] - 5], { blend: 0.07, marks: 0.5 }));
  // le nœud : un lobe plein, bas sur la nuque, qui déborde du dôme vers l'arrière (la silhouette n'est plus une ellipse)
  parts.push(El(hp(0, 0.3, -0.58), [0.3, 0.16, 0.2], [HR[0] - 32, 0, HR[2]], { blend: 0.07, marks: 0.5 }));
  parts.push(El(hp(-0.04, 0.5, 0.02), [0.2, 0.13, 0.15], [HR[0] + 16, 0, HR[2] + 10], { blend: 0.05, marks: 0.5 }));
  parts.push(Lm(hp(0.02, 0.04, -0.2), [0.05, 2.96, -0.47], [0.17, 0.12], [0.22, 0.11], { side: [1, 0, 0], blend: 0.12, marks: 0.5 })); // le bout du foulard, sur la nuque
  const anchors = {
    base: [0, 0, 0], head: HC, headTop: hp(0, 0.68, -0.2), feetWaterline: [0, 0, 1.76],
    knees: [[-0.48, 1.78, 0.9], [0.48, 1.78, 0.9]], hands: [[-0.14, 1.88, 0.68], [0.14, 1.88, 0.68]],
  };
  return { parts, anchors };
}

/* L'étoffe (déplacement du champ, en mètres, < 0 = vers l'extérieur) : le long pli du châle, une bande de 7 cm d'épaisseur qui
 * épouse la surface de l'épaule gauche au bas du pagne (devant) et jusqu'à mi-dos (derrière) ; des plis tombants sous les genoux. */
function grandmotherDrape(x, y, z) {
  const sm = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  if (y > 3.2) {
    // les tours du moussor : des bandes en hélice qui se recouvrent (chacune plus épaisse à son bord bas)
    const dx = x - GM_HEAD.c[0], dy = y - GM_HEAD.c[1], dz = z - GM_HEAD.c[2], R = GM_R;
    const lx = R[0] * dx + R[3] * dy + R[6] * dz, ly = R[1] * dx + R[4] * dy + R[7] * dz, lz = R[2] * dx + R[5] * dy + R[8] * dz;
    const u = (ly + 0.25 * lx + 0.0414 * Math.atan2(lx, lz + 0.1)) / 0.13, f = u - Math.floor(u);
    return -0.03 * sm(0.03, 0.1, ly) * (1 - f) * sm(0, 0.12, f);
  }
  const xc = 0.42 + 0.05 * Math.sin(y * 1.3), w = 0.2 + 0.04 * sm(1.6, 0.8, y);
  const band = sm(0, 0.08, w - Math.abs(x - xc)) * (z > -0.4 ? sm(0.74, 0.8, y) : sm(1.75, 1.82, y)) * sm(3.1, 3.0, y);
  const pleats = 0.022 * (1 - band) * sm(1.45, 0.8, y) * sm(0.14, 0.3, y) * Math.cos(((x * 0.9 + z * 0.45) * 2 * Math.PI) / 0.36 + 1.3);
  return -0.07 * band + pleats;
}

/* Les creux ne noircissent presque plus (de loin, toute gorge sombre se lisait comme une fente) et les arêtes ne
 * blanchissent presque plus (l'engobe pâle dessinait des rubans sur le châle et le moussor). */
function grandmotherTone(raw) {
  for (let i = 0; i < raw.color.length; i += 3) { raw.color[i] *= 0.3; raw.color[i + 2] *= 0.25; }
}

const GRANDMOTHER_FACETS = { strength: 0.5, size: 0.3, stretch: [1, 1.9, 1], maxDev: 0.02, soft: 0.06, lumps: 0.003, lumpScale: 6 };

export function grandmother(ctx, opts = {}) {
  const { height = 4, seed = 3, lod = "hero" } = opts;
  const far = lod === "far";
  const rec = ctx.memo(`figures|grandmother-7|${seed}|${lod}`, () => {
    const { parts, anchors } = grandmotherParts();
    const raw = sculptRaw(ctx, {
      parts, seed: seed * 7 + 2, floor: 0, blend: 0.1,
      cell: far ? 0.08 : 0.03, maxTris: far ? 5600 : 58000,
      facets: far ? { strength: 0.5, size: 0.24, lumps: 0 } : GRANDMOTHER_FACETS,
      displace: grandmotherDrape, displaceBand: 0.08,
    });
    grandmotherTone(raw);
    return { geometry: toGeometry(ctx, raw), anchors };
  });
  const material = opts.material || terracotta(ctx, {});
  return finishFigure(ctx, rec, height, 4, material, false);
}

/* -----------------------------------------------------------------------------
 *  6. The porter (master: 3.2 m high as posed, faces +X, right side = +Z)
 * -------------------------------------------------------------------------- */
const PORTER_REF = 3.2;
function porterParts() {
  const parts = [];
  const zR = 0.5, zL = -0.66;
  // the back: one massive block folded forward, rising about 14 degrees from the loins to the shoulders
  const Lo = [-0.9, 1.9, 0], Ub = [1.05, 2.38, 0];
  const len = Math.hypot(Ub[0] - Lo[0], Ub[1] - Lo[1]);
  const slope = Math.atan2(Ub[1] - Lo[1], Ub[0] - Lo[0]);
  const tN = [-Math.sin(slope), Math.cos(slope), 0], tT = [Math.cos(slope), Math.sin(slope), 0];
  const mid = mix3(Lo, Ub, 0.5);
  parts.push(Bx(mid, [0.8, len / 2 + 0.24, 0.56], 0.32, null, { axes: { y: tT, x: [0, 0, 1] }, taper: [1.2, 1], blend: 0.14 }));
  const tableC = add3(mid, scl3(tN, 0.42));
  // shoulder girdle: a yoke across the top of the back
  parts.push(Lm([1.06, 2.3, -0.8], [1.06, 2.3, 0.8], [0.42, 0.38], [0.42, 0.38], { side: [1, 0, 0], blend: 0.16 }));
  // hips wrapped in cloth; the cloth falls to the road as one heavy mass (the kneeling thigh is inside it)
  parts.push(El([-1.0, 1.66, 0], [0.62, 0.54, 0.8], null, { blend: 0.14 }));
  parts.push(Bx([-1.02, 0.84, 0.03], [0.52, 0.86, 0.76], 0.2, [0, 0, 4], { taper: [1.0, 0.94], blend: 0.16 }));
  const chan = (a, b, r1, r2, k) => parts.push(Lm(a, b, [r1, r1], [r2, r2], { op: "sub", blend: k ?? 0.09 }));
  chan([-1.3, 1.5, 0.8], [-1.38, 0.15, 0.86], 0.03, 0.09);
  chan([-0.8, 1.4, 0.8], [-0.72, 0.15, 0.88], 0.03, 0.07);
  chan([-1.25, 1.5, -0.76], [-1.4, 0.15, -0.8], 0.03, 0.09);
  chan([-0.78, 1.4, -0.75], [-0.66, 0.15, -0.8], 0.03, 0.08);
  chan([-1.56, 1.5, -0.3], [-1.62, 0.15, -0.36], 0.03, 0.09);
  chan([-1.56, 1.5, 0.28], [-1.62, 0.15, 0.2], 0.03, 0.07);
  chan([-0.5, 1.3, -0.2], [-0.44, 0.15, -0.26], 0.03, 0.08);
  // right leg: knee on the road, shin laid back, toes dug in
  const Hr = [-0.95, 1.64, 0.44], Kr = [-0.46, 0.3, zR], Ar = [-1.95, 0.25, 0.56];
  parts.push(Lm(Hr, Kr, [0.43, 0.38], [0.33, 0.31], { side: [0, 0, 1], blend: 0.14, marks: 0.8 }));
  parts.push(Bx([-0.42, 0.27, zR], [0.31, 0.27, 0.31], 0.17, [0, 0, 12], { blend: 0.12, marks: 0.7 }));
  parts.push(Lm(Kr, Ar, [0.3, 0.27], [0.21, 0.2], { side: [0, 0, 1], blend: 0.1, marks: 0.8 }));
  parts.push(Bx([-2.16, 0.23, 0.57], [0.2, 0.25, 0.22], 0.11, [0, 0, 14], { blend: 0.1, marks: 0.6 }));
  // left leg: thrown forward, heavy foot flat on the road ahead of the knee
  const Hl = [-0.95, 1.64, -0.46], Kl = [0.5, 1.78, zL], Al = [0.94, 0.4, zL - 0.04];
  parts.push(Lm(Hl, Kl, [0.44, 0.4], [0.34, 0.32], { side: [0, 0, 1], blend: 0.14, marks: 0.8 }));
  parts.push(Bx(Kl, [0.31, 0.31, 0.32], 0.18, [0, 0, -14], { blend: 0.12, marks: 0.7 }));
  parts.push(Lm(Kl, Al, [0.33, 0.31], [0.23, 0.23], { side: [0, 0, 1], blend: 0.1, marks: 0.8 }));
  parts.push(Bx([1.2, 0.16, zL - 0.04], [0.5, 0.16, 0.26], 0.12, [0, 4, 0], { blend: 0.13, marks: 0.6 }));
  // the spine: a long furrow down the table
  parts.push(Lm(add3(mix3(Lo, Ub, -0.06), scl3(tN, 0.6)), add3(mix3(Lo, Ub, 1.05), scl3(tN, 0.6)), [0.07, 0.07], [0.055, 0.055], { op: "sub", blend: 0.12 }));
  // neck and head: hanging between the shoulders, well off the road
  const Nk = [1.2, 2.22, 0], Ne = [1.4, 1.72, 0];
  parts.push(Lm([0.9, 2.5, 0], Nk, [0.5, 0.3], [0.38, 0.32], { side: [0, 0, 1], blend: 0.16 }));
  parts.push(Lm(Nk, Ne, [0.34, 0.3], [0.23, 0.23], { side: [0, 0, 1], blend: 0.14, marks: 0.5 }));
  const hd = nrm3([Ne[0] - Nk[0], Ne[1] - Nk[1], 0]);
  const Hc = add3(Ne, scl3(hd, 0.26));
  parts.push(El(Hc, [0.25, 0.33, 0.27], [0, 0, Math.atan2(hd[0], -hd[1]) / DEG], { blend: 0.06, marks: 0.06 }));
  // right arm: an oblique strut, fist braced on the road ahead and outside the shoulder
  const Sr = [1.1, 2.24, 0.92], Er = [1.5, 1.3, 1.24], Fr = [1.84, 0.24, 1.22];
  parts.push(El(Sr, [0.44, 0.4, 0.37], null, { blend: 0.16, marks: 0.7 }));
  parts.push(Lm(Sr, Er, [0.34, 0.3], [0.27, 0.25], { side: [1, 0, 0], blend: 0.12, marks: 0.8 }));
  parts.push(Lm(Er, Fr, [0.27, 0.24], [0.21, 0.2], { side: [1, 0, 0], blend: 0.1, marks: 0.8 }));
  parts.push(Bx([1.88, 0.2, 1.22], [0.29, 0.2, 0.25], 0.13, [0, 14, 0], { blend: 0.09, marks: 0.4 }));
  // left arm: elbow winged out, fist pressing on the forward knee
  const Sl = [1.1, 2.24, -0.92], Elb = [0.56, 2.3, -1.6], Fl = [0.5, 2.24, -0.78];
  parts.push(El(Sl, [0.44, 0.4, 0.37], null, { blend: 0.16, marks: 0.7 }));
  parts.push(Lm(Sl, Elb, [0.32, 0.3], [0.27, 0.25], { side: [0, 1, 0], blend: 0.12, marks: 0.8 }));
  parts.push(Lm(Elb, Fl, [0.26, 0.24], [0.21, 0.2], { side: [0, 1, 0], blend: 0.1, marks: 0.8 }));
  parts.push(Bx(Fl, [0.25, 0.2, 0.26], 0.13, [0, 8, 0], { blend: 0.1, marks: 0.4 }));
  return {
    parts, tN, tT, Lo, Ub, tableC,
    anchors: { base: [0, 0, 0], head: Hc, fists: [[1.88, 0.2, 1.22], Fl], knee: Kl, shadowSide: [0, 0, -1] },
  };
}

/** Seven oblique grooves across the back table (table space: s along the spine, w across). */
function porterGrooveLines(pp, seed) {
  const lines = [];
  const len = Math.hypot(pp.Ub[0] - pp.Lo[0], pp.Ub[1] - pp.Lo[1]);
  const top = add3(pp.Lo, scl3(pp.tN, 0.56));
  for (let i = 0; i < 7; i++) {
    const s0 = 0.16 + i * (len - 0.3) / 6.6 + (h3(i, 3, 9, seed) - 0.5) * 0.07;
    const ang = (24 + (h3(i, 5, 2, seed) - 0.5) * 16) * DEG * (i === 2 || i === 5 ? -1 : 1) * 1;
    const half = 0.8 + (h3(i, 8, 1, seed) - 0.5) * 0.22;
    const off = (h3(i, 1, 6, seed) - 0.5) * 0.14;
    const sa = s0 - Math.tan(ang) * half, sb = s0 + Math.tan(ang) * half;
    const a = add3(add3(top, scl3(pp.tT, sa)), [0, 0, -half + off]);
    const b = add3(add3(top, scl3(pp.tT, sb)), [0, 0, half + off]);
    lines.push({ a, b });
  }
  return lines;
}

const PORTER_FACETS = { strength: 0.7, size: 0.25, stretch: [1.5, 1, 1], maxDev: 0.026, soft: 0.06, lumps: 0.005, lumpScale: 6 };

export function porter(ctx, opts = {}) {
  const { height = PORTER_REF, seed = 5, lod = "hero", grooves = true, patina = 0.3 } = opts;
  const far = lod === "far";
  const rec = ctx.memo(`figures|porter|${seed}|${lod}`, () => {
    const pp = porterParts();
    const guide = porterGrooveLines(pp, seed);
    // every groove is the trace of a plane (through a, b and the back normal) on the back
    const gl = guide.map(({ a, b }) => {
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const n = nrm3(crs3(d, pp.tN));
      return { a, b, n, off: -dot3(n, a), dir: nrm3(d), len: Math.hypot(d[0], d[1], d[2]) };
    });
    const backD = dot3(pp.tN, pp.tableC);
    const dent = (x, y, z) => {
      const up = pp.tN[0] * x + pp.tN[1] * y + pp.tN[2] * z - backD;
      if (up < -0.5) return 0;
      let s = 0;
      for (let i = 0; i < 7; i++) {
        const g = gl[i];
        const d = g.n[0] * x + g.n[1] * y + g.n[2] * z + g.off;
        if (d > 0.14 || d < -0.14) continue;
        const t = ((x - g.a[0]) * g.dir[0] + (y - g.a[1]) * g.dir[1] + (z - g.a[2]) * g.dir[2]) / g.len;
        if (t < -0.03 || t > 1.03) continue;
        const e = Math.min(1, (t + 0.03) / 0.1, (1.03 - t) / 0.1);
        const v = Math.exp(-(d * d) / (0.042 * 0.042)) * e;
        if (v > s) s = v;
      }
      return s * 0.014 * Math.min(1, (up + 0.5) / 0.15);
    };
    const raw = sculptRaw(ctx, {
      parts: pp.parts, seed: seed * 11 + 1, floor: 0, blend: 0.1,
      cell: far ? 0.08 : 0.031, maxTris: far ? 5600 : 58000, displace: far ? null : dent,
      facets: far ? { strength: 0.5, size: 0.26, lumps: 0 } : PORTER_FACETS,
    });
    // anchors that sit ON the bronze: traced on the final field
    const down = scl3(pp.tN, -1);
    const onBack = (s, w) => {
      const start = add3(add3(add3(pp.Lo, scl3(pp.tT, s)), scl3(pp.tN, 1.4)), [0, 0, w]);
      return raw.trace(start, down, 3) || add3(start, scl3(down, 0.8));
    };
    const len = Math.hypot(pp.Ub[0] - pp.Lo[0], pp.Ub[1] - pp.Lo[1]);
    const spine = [];
    for (let i = 0; i < 9; i++) spine.push(onBack(-0.25 + (len + 0.55) * (i / 8), 0));
    const lines = gl.map((g) => {
      const fa = (g.a[0] - pp.Lo[0]) * pp.tT[0] + (g.a[1] - pp.Lo[1]) * pp.tT[1], fb = (g.b[0] - pp.Lo[0]) * pp.tT[0] + (g.b[1] - pp.Lo[1]) * pp.tT[1];
      return { a: onBack(fa, g.a[2]), b: onBack(fb, g.b[2]) };
    });
    const top = onBack(len * 0.5, 0);
    const anchors = {
      ...pp.anchors, spine,
      backTop: { position: top, normal: pp.tN.slice(), tangent: pp.tT.slice() },
    };
    const grooveData = { lines: gl.map((g) => ({ a: g.a, b: g.b })), normal: pp.tN.slice(), point: pp.tableC.slice(), width: 0.05, lip: 0.011 };
    let topY = 0;
    for (let i = 1; i < raw.position.length; i += 3) if (raw.position[i] > topY) topY = raw.position[i];
    return { geometry: toGeometry(ctx, raw), anchors, grooves: lines, grooveData, topY };
  });
  const material = opts.material || bronze(ctx, { patina, grooves: grooves ? rec.grooveData : null, dust: opts.dust ?? 1.2, detail: opts.detail ?? 1 });
  const fig = finishFigure(ctx, rec, height, rec.topY, material, false);
  const s = fig.scale;
  fig.grooves = rec.grooves.map((g) => ({ a: scl3(g.a, s), b: scl3(g.b, s) }));
  fig.grooveData = rec.grooveData; // master space (what bronze({grooves}) wants)
  return fig;
}

/* -----------------------------------------------------------------------------
 *  7. Props: plinth, basalt block, lashings
 * -------------------------------------------------------------------------- */
export function plinth(ctx, opts = {}) {
  const { w = 2.1, h = 1.1, d = 2.1, seed = 2 } = opts;
  const geometry = ctx.memo(`figures|plinth-2|${w}|${h}|${d}|${seed}`, () =>
    toGeometry(ctx, sculptRaw(ctx, {
      // a plain dressed block. (The former 24 mm "chisel line" under the top edge was thinner than the sculpting cell:
      // it came out as a row of stray dashes on every plinth.)
      parts: [{ type: "box", c: [0, h / 2 - 0.1, 0], half: [w / 2, h / 2 + 0.1, d / 2], round: 0.035, blend: 0 }],
      seed, floor: -0.05, groundCavity: false, cell: Math.max(0.045, Math.max(w, h, d) / 48), maxTris: 9000,
      facets: { strength: 0.9, size: 0.3, stretch: [1, 1, 1], maxDev: 0.016, lumps: 0.005, lumpScale: 9, bias: 0.4 },
    })));
  const mesh = new ctx.THREE.Mesh(geometry, opts.material || stone(ctx, {}));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function basaltBlock(ctx, opts = {}) {
  const { size = [4, 2.2, 1.6], seed = 9 } = opts;
  const [L, H, W] = size;
  const geometry = ctx.memo(`figures|basalt-2|${L}|${H}|${W}|${seed}`, () => {
    const r = ctx.rng(`basalt${seed}`);
    // a quarried monolith: one heavy rounded block, five CORNERS knocked off (never a notch in the middle of an edge:
    // in silhouette a notch reads as a carved object, not as a stone)
    const parts = [{ type: "box", c: [0, 0, 0], half: [L / 2, H / 2, W / 2], round: 0.14, blend: 0 }];
    const corners = [[1, 1, 1], [-1, 1, -1], [1, -1, -1], [-1, -1, 1], [-1, 1, 1]];
    for (const [sx, sy, sz] of corners) {
      const hs = 0.42 + r() * 0.16, out = hs * (0.62 + 0.14 * r()); // the chip reaches about a third of its size into the corner
      parts.push({
        type: "box", op: "sub", blend: 0.07,
        c: [sx * (L / 2 + out), sy * (H / 2 + out), sz * (W / 2 + out)],
        half: [hs, hs, hs], round: 0.02,
        rot: [r.range(0.45, 0.95) * r.sign(), r.range(0.45, 0.95) * r.sign(), r.range(-0.5, 0.5)],
      });
    }
    return toGeometry(ctx, sculptRaw(ctx, {
      parts, seed, cell: Math.max(0.06, L / 62), maxTris: 16000,
      facets: { strength: 1, size: 0.55, stretch: [1.3, 1, 1], maxDev: 0.06, lumps: 0.012, lumpScale: 4, bias: 0.5, soft: 0.05 },
    }));
  });
  const mesh = new ctx.THREE.Mesh(geometry, opts.material || stone(ctx, { color: "#1B1A19", roughness: 0.9, dust: 0.35, tile: 1.8 }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Where a block of `size` sits on the porter's back: { position, quaternion } (arrays), block axes = (spine, normal, across). */
export function seatBlock(ctx, fig, opts = {}) {
  const { size = [4, 2.2, 1.6], lift = 0.02, along = 0.12 } = opts;
  const { THREE } = ctx;
  const bt = fig.anchors.backTop;
  const T = new THREE.Vector3(...bt.tangent), N = new THREE.Vector3(...bt.normal), B = new THREE.Vector3().crossVectors(T, N);
  const m = new THREE.Matrix4().makeBasis(T, N, B);
  const q = new THREE.Quaternion().setFromRotationMatrix(m);
  const p = new THREE.Vector3(...bt.position).addScaledVector(N, size[1] / 2 + lift).addScaledVector(T, along);
  return { position: p.toArray(), quaternion: q.toArray() };
}

/** Rope loops around the block and the torso. One merged TubeGeometry mesh in the porter's parent space. */
export function lashings(ctx, fig, opts = {}) {
  const { THREE } = ctx;
  const { size = [4, 2.2, 1.6], radius = 0.055, count = 4, lift = 0.02, along = 0.12 } = opts;
  const s = fig.scale || 1;
  const seat = seatBlock(ctx, fig, { size, lift, along });
  const q = new THREE.Quaternion(...seat.quaternion), c = new THREE.Vector3(...seat.position);
  const [L, H, W] = size;
  const geos = [];
  const r = ctx.rng("lashings");
  const pt = (x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(q).add(c);
  for (let i = 0; i < count; i++) {
    const u = count === 1 ? 0 : i / (count - 1);
    const x = -L * 0.3 + L * 0.6 * u + (r() - 0.5) * 0.12 - along * 0.6; // station along the block
    const sk = (r() - 0.5) * 0.25; // the loop is not square to the block
    const hw = W / 2 + radius * 0.9, top = H / 2 + radius * 0.9, bot = -H / 2;
    const tw = 1.0 * s, th = 1.12 * s; // half width and depth of the torso under the block
    const pts = [
      pt(x + sk, top, -hw * 0.55), pt(x + sk, top, hw * 0.55), pt(x + sk * 0.6, top - 0.06, hw), pt(x, 0, hw + 0.01),
      pt(x - sk * 0.4, bot + 0.05, hw), pt(x - sk * 0.5, bot - 0.3 * th, Math.max(hw, tw * 1.02)), pt(x - sk * 0.5, bot - 0.75 * th, tw * 0.92),
      pt(x - sk * 0.4, bot - th, tw * 0.45), pt(x - sk * 0.4, bot - th, -tw * 0.45), pt(x - sk * 0.5, bot - 0.75 * th, -tw * 0.92),
      pt(x - sk * 0.5, bot - 0.3 * th, -Math.max(hw, tw * 1.02)), pt(x - sk * 0.4, bot + 0.05, -hw), pt(x, 0, -hw - 0.01), pt(x + sk * 0.6, top - 0.06, -hw),
    ];
    const curve = new THREE.CatmullRomCurve3(pts, true, "catmullrom", 0.25);
    geos.push(new THREE.TubeGeometry(curve, 96, radius, 7, true));
  }
  // merge
  let nv = 0, ni = 0;
  for (const g of geos) { nv += g.attributes.position.count; ni += g.index.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = new Uint32Array(ni);
  let vo = 0, io = 0;
  for (const g of geos) {
    pos.set(g.attributes.position.array, vo * 3); nor.set(g.attributes.normal.array, vo * 3); uv.set(g.attributes.uv.array, vo * 2);
    for (let i = 0; i < g.index.count; i++) idx[io + i] = g.index.array[i] + vo;
    vo += g.attributes.position.count; io += g.index.count;
    g.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  const mesh = new THREE.Mesh(geo, opts.material || rope(ctx));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Rope: #8A6A3E, roughness 0.9, twisted strands in the colour and the normal (needs tube UVs: u along, v around). */
export function rope(ctx, opts = {}) {
  const { color = "#8A6A3E", repeat = [60, 1] } = opts;
  const { THREE } = ctx;
  const maps = ctx.memo("figures|ropeMaps", () => {
    const n = 64, col = new Uint8Array(n * n * 4), nrm = new Uint8Array(n * n * 4);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const ph = ((i + j * 2) / n) * Math.PI * 2 * 2; // two strands per tile, wound around
        const hgt = 0.5 + 0.5 * Math.cos(ph), dh = -Math.sin(ph);
        const o = (j * n + i) * 4, v = 150 + 105 * hgt;
        col[o] = v; col[o + 1] = v; col[o + 2] = v; col[o + 3] = 255;
        const dx = dh * 0.5, dy = dh * 1.0, il = 1 / Math.hypot(dx, dy, 1);
        nrm[o] = (-dx * il * 0.5 + 0.5) * 255; nrm[o + 1] = (-dy * il * 0.5 + 0.5) * 255; nrm[o + 2] = (il * 0.5 + 0.5) * 255; nrm[o + 3] = 255;
      }
    const mk = (d, srgb) => {
      const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat);
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
      t.generateMipmaps = true; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true;
      return t;
    };
    return { map: mk(col, true), normalMap: mk(nrm, false) };
  });
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0 });
  m.map = maps.map.clone(); m.map.repeat.set(repeat[0], repeat[1]); m.map.needsUpdate = true;
  m.normalMap = maps.normalMap.clone(); m.normalMap.repeat.set(repeat[0], repeat[1]); m.normalMap.needsUpdate = true;
  m.normalScale.set(0.9, 0.9);
  return m;
}

/* -----------------------------------------------------------------------------
 *  8. Materials — object-space triplanar MeshStandardMaterial driven by vertex colour
 * -------------------------------------------------------------------------- */
function packedTile(ctx, kind) {
  const { THREE } = ctx;
  return ctx.memo(`figures|tile|${kind}`, () => {
    const n = 512;
    const cfg = kind === "bronze" ? { scale: 6, octaves: 6, seed: 211, warp: 0.06, ns: 1.5 }
      : kind === "terra" ? { scale: 7, octaves: 6, seed: 223, warp: 0.05, ns: 1.3 }
      : { scale: 5, octaves: 6, seed: 229, warp: 0.1, ns: 1.9 };
    const h = ctx.tex.fbmHeight({ size: n, scale: cfg.scale, octaves: cfg.octaves, seed: cfg.seed, warp: cfg.warp }).data;
    const a2 = ctx.tex.fbmHeight({ size: n, scale: 3, octaves: 5, seed: cfg.seed + 50, warp: 0.15 }).data;
    const px = new Uint8Array(n * n * 4);
    const s = (cfg.ns * n) / 64;
    // alpha: second noise (bronze, stone) or hairline firing cracks (terracotta)
    let alpha = null;
    if (kind === "terra") {
      alpha = new Float32Array(n * n);
      const cells = 7, r = ctx.rng("figures-cracks");
      const sites = [];
      for (let i = 0; i < cells * cells; i++) sites.push([((i % cells) + 0.15 + r() * 0.7) / cells, (Math.floor(i / cells) + 0.15 + r() * 0.7) / cells, r()]);
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
          const u = i / n + (a2[j * n + i] - 0.5) * 0.05, v = j / n + (h[j * n + i] - 0.5) * 0.03;
          const ci = Math.floor(u * cells), cj = Math.floor(v * cells);
          let d1 = 9, d2 = 9, i1 = 0, i2 = 0;
          for (let b = -1; b <= 1; b++)
            for (let a = -1; a <= 1; a++) {
              const qi = (((ci + a) % cells) + cells) % cells, qj = (((cj + b) % cells) + cells) % cells;
              const st = sites[qj * cells + qi];
              const dx = u - (st[0] + (ci + a - qi) / cells), dy = v - (st[1] + (cj + b - qj) / cells);
              const dd = Math.hypot(dx, dy);
              if (dd < d1) { d2 = d1; i2 = i1; d1 = dd; i1 = qj * cells + qi; } else if (dd < d2) { d2 = dd; i2 = qj * cells + qi; }
            }
          const pairKey = h3(Math.min(i1, i2), Math.max(i1, i2), 7, 99);
          const edge = (d2 - d1) * cells; // 0 on a cell border
          const line = pairKey < 0.42 ? 1 - Math.min(1, edge / 0.045) : 0;
          alpha[j * n + i] = Math.max(0, line) * (0.4 + 0.6 * a2[j * n + i]);
        }
    }
    for (let j = 0; j < n; j++) {
      const jm = ((j - 1 + n) % n) * n, jp = ((j + 1) % n) * n, row = j * n;
      for (let i = 0; i < n; i++) {
        const im = (i - 1 + n) % n, ip = (i + 1) % n;
        const dx = (h[row + ip] - h[row + im]) * 0.5 * s, dy = (h[jp + i] - h[jm + i]) * 0.5 * s;
        const il = 1 / Math.sqrt(dx * dx + dy * dy + 1);
        const o = (row + i) * 4;
        px[o] = Math.round((-dx * il * 0.5 + 0.5) * 255);
        px[o + 1] = Math.round((-dy * il * 0.5 + 0.5) * 255);
        px[o + 2] = Math.round(h[row + i] * 255);
        px[o + 3] = Math.round((alpha ? alpha[row + i] : a2[row + i]) * 255);
      }
    }
    const t = new THREE.DataTexture(px, n, n, THREE.RGBAFormat);
    t.colorSpace = THREE.NoColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.needsUpdate = true;
    return t;
  });
}

const FIG_VERT_PARS = /* glsl */ `
#ifndef USE_COLOR
attribute vec3 color;
#endif
varying vec3 vFigP; varying vec3 vFigN; varying vec3 vFigC;`;
const FIG_VERT_MAIN = /* glsl */ `
vFigP = position; vFigN = normal; vFigC = color;`;

const FIG_FRAG_PARS = /* glsl */ `
uniform sampler2D uFigTex;
uniform mat3 normalMatrix;
uniform vec4 uFigA; // tile frequency (1/m), normal strength, patina, env gain
uniform vec4 uFigB; // dust, roughness scale, ao strength, detail-2 strength
uniform vec3 uFigC0; uniform vec3 uFigC1; uniform vec3 uFigC2; uniform vec3 uFigC3; uniform vec3 uFigC4;
varying vec3 vFigP; varying vec3 vFigN; varying vec3 vFigC;
#ifdef FIG_GROOVES
uniform vec4 uGrP[7]; uniform vec4 uGrA[7]; uniform vec3 uGrD[7]; uniform vec4 uGrB; uniform vec4 uGrW;
uniform vec3 uGrOchre; uniform vec3 uGrLip;
#endif
float figSat(float x) { return clamp(x, 0.0, 1.0); }`;

/* Sets: diffuseColor.rgb, figRough, figMetal, figDn (object-space normal offset), figAO. */
const FIG_FRAG_MAIN = /* glsl */ `
vec3 figP = vFigP * uFigA.x;
vec3 figN0 = normalize(vFigN);
vec3 figW = abs(figN0); figW *= figW; figW *= figW; figW /= (figW.x + figW.y + figW.z);
vec4 figTx = texture2D(uFigTex, figP.zy);
vec4 figTy = texture2D(uFigTex, figP.xz);
vec4 figTz = texture2D(uFigTex, figP.xy);
vec4 figT = figTx * figW.x + figTy * figW.y + figTz * figW.z;
vec2 figA2 = figTx.xy * 2.0 - 1.0, figB2 = figTy.xy * 2.0 - 1.0, figC2 = figTz.xy * 2.0 - 1.0;
vec3 figDn = (vec3(0.0, figA2.y, figA2.x) * figW.x + vec3(figB2.x, 0.0, figB2.y) * figW.y + vec3(figC2.x, figC2.y, 0.0) * figW.z) * uFigA.y;
#ifdef FIG_DETAIL2
{
  vec3 q = figP * 5.3 + 0.37;
  vec4 ux = texture2D(uFigTex, q.zy), uy = texture2D(uFigTex, q.xz), uz = texture2D(uFigTex, q.xy);
  vec2 a = ux.xy * 2.0 - 1.0, b = uy.xy * 2.0 - 1.0, c = uz.xy * 2.0 - 1.0;
  figDn += (vec3(0.0, a.y, a.x) * figW.x + vec3(b.x, 0.0, b.y) * figW.y + vec3(c.x, c.y, 0.0) * figW.z) * uFigB.w;
  figT.b = mix(figT.b, ux.b * figW.x + uy.b * figW.y + uz.b * figW.z, 0.35);
}
#endif
float figH = figT.b;
float figN2 = figT.a;
// low-frequency clouds, stretched vertically (rain streaks, fire-clouds): one planar fetch
vec4 figL = texture2D(uFigTex, vec2((vFigP.x + vFigP.z * 0.8) * 0.33, vFigP.y * 0.085) * uFigA.x * 1.1);
float figCloud = figL.b;
float figCav = vFigC.r, figDustV = vFigC.g, figWear = vFigC.b;
float figRough = 0.6; float figMetal = 0.0; float figAO = 1.0 - uFigB.z * figCav;
vec3 figCol = uFigC0;
#if defined( FIG_BRONZE )
  // dark patina everywhere but the worn ridges
  float fDark = figSat(0.55 + figCav * 0.9 + (figCloud - 0.5) * 0.9 - figWear * 0.9);
  figCol = mix(uFigC0, uFigC1, fDark);
  figRough = mix(0.42, 0.68, figSat(figH * 0.7 + fDark * 0.35));
  figMetal = 1.0;
  float fWear = smoothstep(0.42, 0.85, figWear + (figH - 0.5) * 0.5);
  figCol = mix(figCol, uFigC0 * 1.9, fWear * 0.85);
  figRough = mix(figRough, 0.30, fWear);
  // verdigris: grows out of the cavities as the threshold drops; streaks below ledges
  float fTh = mix(1.02, 0.2, uFigA.z);
  float fV = figCav * 0.8 + figN2 * 0.34 + (figCloud - 0.5) * 0.3 - figWear * 0.45;
  fV = smoothstep(fTh - 0.09, fTh + 0.11, fV) * smoothstep(0.0, 0.06, uFigA.z);
  figCol = mix(figCol, uFigC2 * (0.7 + 0.75 * figH), fV);
  figMetal = mix(figMetal, 0.1, fV);
  figRough = mix(figRough, 0.85, fV);
  // pale dust on up-facing planes
  float fD = figDustV * smoothstep(0.25, 0.75, figH * 0.55 + figCloud * 0.45 + figCav * 0.3) * uFigB.x;
  fD = figSat(fD);
  figCol = mix(figCol, uFigC3, fD * 0.7);
  figMetal = mix(figMetal, 0.0, fD * 0.85);
  figRough = mix(figRough, 0.95, fD);
  #ifdef FIG_GROOVES
  {
    float gUp = dot(vFigP, uGrB.xyz) - uGrB.w;
    if (gUp > -uGrW.w) {
      float gBed = 0.0, gLip = 0.0; vec3 gN = vec3(0.0);
      float wob = (figH - 0.5) * 0.012 + (figCloud - 0.5) * 0.012;
      for (int i = 0; i < 7; i++) {
        float d = dot(vFigP, uGrP[i].xyz) + uGrP[i].w + wob;
        float t = dot(vFigP - uGrA[i].xyz, uGrD[i]) * uGrA[i].w;
        float ends = smoothstep(-0.02, 0.05, t) * (1.0 - smoothstep(0.95, 1.02, t));
        float ad = abs(d);
        float bed = (1.0 - smoothstep(uGrW.x * 0.72, uGrW.x, ad)) * ends;
        float lip = (1.0 - smoothstep(uGrW.x + uGrW.y * 0.55, uGrW.x + uGrW.y, ad)) * ends;
        float wall = smoothstep(uGrW.x * 0.3, uGrW.x * 0.9, ad) * (1.0 - smoothstep(uGrW.x, uGrW.x * 1.3, ad)) * ends;
        gN -= uGrP[i].xyz * sign(d) * wall;
        gBed = max(gBed, bed); gLip = max(gLip, lip);
      }
      float gF = smoothstep(-uGrW.w, -uGrW.w * 0.55, gUp);
      gBed *= gF; gLip *= gF;
      float lipOnly = gLip * (1.0 - gBed);
      figCol = mix(figCol, uGrLip, lipOnly); figRough = mix(figRough, 0.28, lipOnly); figMetal = mix(figMetal, 1.0, lipOnly);
      figCol = mix(figCol, uGrOchre * (0.72 + 0.5 * figH), gBed); figRough = mix(figRough, 0.9, gBed); figMetal = mix(figMetal, 0.0, gBed);
      figDn += gN * uGrW.z * gF;
      figAO *= 1.0 - 0.3 * gBed;
    }
  }
  #endif
#elif defined( FIG_TERRA )
  // fired clay: base, fire-clouds, slip on the ridges, soot in the hollows, hairline cracks
  float fFire = smoothstep(0.5, 0.82, figCloud + (figL.r - 0.5) * 0.25 + figCav * 0.25);
  figCol = mix(uFigC0, uFigC1, fFire * 0.85);
  figCol *= 0.8 + 0.4 * figH;
  float fSlip = smoothstep(0.35, 0.8, figWear + (figH - 0.5) * 0.6) * 0.75 + figDustV * 0.35 * uFigB.x * smoothstep(0.3, 0.7, figH);
  figCol = mix(figCol, uFigC2, figSat(fSlip) * 0.8);
  figCol = mix(figCol, uFigC1 * 0.55, figSat(figCav * 1.15 - 0.2) * 0.6);
  float fCrack = smoothstep(0.35, 0.8, figN2);
  figCol *= 1.0 - 0.6 * fCrack;
  figRough = 0.88 + 0.08 * figH;
  figMetal = 0.0;
#elif defined( FIG_STONE )
  figCol = uFigC0 * (0.62 + 0.75 * figH) * (0.85 + 0.3 * figCloud);
  figCol = mix(figCol, uFigC0 * 0.4, figSat(figCav * 1.2 - 0.15) * 0.7);
  figCol = mix(figCol, uFigC3, figSat(figDustV * uFigB.x * smoothstep(0.3, 0.75, figN2 * 0.6 + figH * 0.4)) * 0.6);
  figCol = mix(figCol, uFigC0 * 1.5, figWear * 0.3);
  figRough = uFigB.y;
  figMetal = 0.0;
#else
  figCol = uFigC0;
  figRough = 0.95;
  figMetal = 0.0;
  figAO = 1.0;
#endif
diffuseColor.rgb = figCol;`;

function figMaterial(ctx, mode, o) {
  const { THREE } = ctx;
  const col = (c) => new THREE.Color(c);
  const tile = packedTile(ctx, mode === "bronze" ? "bronze" : mode === "terra" ? "terra" : "stone");
  const uniforms = {
    uFigTex: { value: tile },
    uFigA: { value: new THREE.Vector4(1 / (o.tile || 1), o.normalStrength ?? 0.55, o.patina ?? 0, o.env ?? 1) },
    uFigB: { value: new THREE.Vector4(o.dust ?? 1, o.roughness ?? 0.95, o.ao ?? 0.6, o.detail2 ?? 0.35) },
    uFigC0: { value: col(o.c0) }, uFigC1: { value: col(o.c1 || "#000000") }, uFigC2: { value: col(o.c2 || "#000000") },
    uFigC3: { value: col(o.c3 || "#000000") }, uFigC4: { value: col(o.c4 || "#000000") },
  };
  const defines = { [`FIG_${mode.toUpperCase()}`]: 1 };
  if (o.detail === 2) defines.FIG_DETAIL2 = 1;
  if (mode === "bronze" && o.grooves && o.grooves.lines && o.grooves.lines.length) {
    const g = o.grooves, n7 = 7;
    const P = [], A = [], D = [];
    for (let i = 0; i < n7; i++) {
      const ln = g.lines[Math.min(i, g.lines.length - 1)];
      const d = [ln.b[0] - ln.a[0], ln.b[1] - ln.a[1], ln.b[2] - ln.a[2]];
      const len = Math.hypot(d[0], d[1], d[2]);
      const n = nrm3(crs3(d, g.normal));
      P.push(new THREE.Vector4(n[0], n[1], n[2], i < g.lines.length ? -dot3(n, ln.a) : 1e3));
      A.push(new THREE.Vector4(ln.a[0], ln.a[1], ln.a[2], 1 / len));
      D.push(new THREE.Vector3(d[0] / len, d[1] / len, d[2] / len));
    }
    defines.FIG_GROOVES = 1;
    Object.assign(uniforms, {
      uGrP: { value: P }, uGrA: { value: A }, uGrD: { value: D },
      uGrB: { value: new THREE.Vector4(g.normal[0], g.normal[1], g.normal[2], dot3(g.normal, g.point)) },
      uGrW: { value: new THREE.Vector4((g.width ?? 0.05) / 2, g.lip ?? 0.011, g.slope ?? 1.1, g.reach ?? 0.42) },
      uGrOchre: { value: col(g.ochre || "#A32A1C") }, uGrLip: { value: col(g.lipColor || "#B8763E") },
    });
  }
  const m = new THREE.MeshStandardMaterial({ color: "#FFFFFF", metalness: mode === "bronze" ? 1 : 0, roughness: 0.6 });
  m.defines = { ...(m.defines || {}), ...defines };
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\n" + FIG_VERT_PARS)
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n" + FIG_VERT_MAIN);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\n" + FIG_FRAG_PARS)
      .replace("#include <map_fragment>", FIG_FRAG_MAIN)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = figRough;")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = figMetal;")
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = normalize(normal + normalMatrix * figDn);")
      .replace("#include <lights_fragment_maps>", "#include <lights_fragment_maps>\nradiance *= uFigA.w; iblIrradiance *= uFigA.w;")
      .replace("#include <aomap_fragment>", "#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= figAO; reflectedLight.indirectSpecular *= figAO * figAO;");
  };
  m.customProgramCacheKey = () => `figures-${mode}-${Object.keys(defines).sort().join("-")}`;
  m.userData.uniforms = uniforms;
  m.userData.setPatina = (x) => { uniforms.uFigA.value.z = Math.min(1, Math.max(0, x)); };
  m.userData.setDust = (x) => { uniforms.uFigB.value.x = x; };
  m.userData.setEnv = (x) => { uniforms.uFigA.value.w = x; };
  return m;
}

export function bronze(ctx, opts = {}) {
  const { patina = 0.15, grooves = null, color = "#6B4A2B", dust = 1, env = 1, detail = 1, tile = 0.9 } = opts;
  return figMaterial(ctx, "bronze", {
    c0: color, c1: opts.dark || "#1B1410", c2: opts.verdigris || "#3F6F5E", c3: opts.dustColor || "#B7A589",
    patina, grooves, dust, env, detail, tile, normalStrength: opts.normalStrength ?? 0.5, ao: opts.ao ?? 0.65,
  });
}

export function terracotta(ctx, opts = {}) {
  const { color = "#B4553A", dust = 1, env = 1, tile = 1.1 } = opts;
  return figMaterial(ctx, "terra", {
    c0: color, c1: opts.fire || "#6B3526", c2: opts.slip || "#D9A07A", dust, env, tile,
    normalStrength: opts.normalStrength ?? 0.6, ao: opts.ao ?? 0.55,
  });
}

export function stone(ctx, opts = {}) {
  const { color = "#9C4A2A", roughness = 0.95, tile = 1.4, dust = 0.6, env = 1 } = opts;
  return figMaterial(ctx, "stone", {
    c0: color, c3: opts.dustColor || "#C9A27C", roughness, dust, env, tile,
    normalStrength: opts.normalStrength ?? 0.9, ao: opts.ao ?? 0.6,
  });
}

export function clay(ctx, opts = {}) {
  const { color = "#8E8A84" } = opts;
  return figMaterial(ctx, "clay", { c0: color, tile: 1.2, normalStrength: opts.normalStrength ?? 0.25, env: 1 });
}

/* Dev hook (Node preview tool): raw meshes without materials. Not for scenes. */
export const _dev = { WARRIOR_FACETS, GRANDMOTHER_FACETS, PORTER_FACETS, sculptRaw, warriorParts, grandmotherParts, porterParts, lanceRaw, mergeRaw, WARRIOR_POSES };
