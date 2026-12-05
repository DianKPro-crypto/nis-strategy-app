# ENGINE.md — the shared 3D engine of « Afrique »

`assets/engine.js` · Three.js r171 · software WebGL (SwiftShader, 4 cores, no GPU) · HyperFrames 0.9.72
1080 × 1920, 24 fps. 3D canvas `#gl` covers 0 – 78 s, the Dian K Pro outro 78 – 82.5 s.

A scene author writes **one module** in `assets/scenes/` and never edits `engine.js`.
The reference implementation of everything below is `assets/scenes/_template.js` (read it, copy it).

```text
hf-seek(T) ─► director picks the scene at T ─► scene.update(t) ─► render into a linear RGBA16F target (MSAA ×4)
           ─► one grade pass: [DOF] [bloom] [warp] ACES + sRGB + contrast/saturation + vignette + fade + grain ─► canvas
```

Every frame is a **pure function of the global time T**. Seeks arrive in any order (snapshots, parallel render
chunks): a frame must come out byte-identical whatever was drawn before it.

---

## 1. Scene contract

```js
// assets/scenes/s3-fleuve.js
export default {
  id: "s3-fleuve",              // slug, also shown on the error placeholder
  start: 14, end: 24,           // GLOBAL seconds (the manifest may override them)
  transitionIn: { type: "cut" },// see §6. The film uses cuts only.

  async build(ctx, params) {    // called ONCE, lazily, the first time a frame needs the scene
    const { THREE } = ctx;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, ctx.aspect, 0.1, 400);
    // … build everything here with ctx helpers …
    return {
      scene, camera,
      update(t, u, T) { /* set the state of the world for local time t */ },
      look(t) { return { exposure: 1, dof: { focus: 9, range: 2.5, maxBlur: 8 } }; }, // optional
      // shadows: "soft",       // optional: three's PCFSoft instead of the fast 4-tap kernel (≈ +80 ms/frame)
    };
  },
};
```

| Member | Meaning |
| --- | --- |
| `build(ctx, params)` | May be `async`. Runs once; can run **inside a seek during a render**. `params` comes from the manifest entry. |
| `update(t, u, T)` | `t` = seconds since the scene's `start`, `u = t / duration`, `T` = global seconds. Called before every draw of the scene, in any order. Must SET values (never `+=`). |
| `look(t)` | Optional. Called right after `update(t)` for the same frame (so `camera` is already placed). Returns any subset of the look (§5). |
| `shadows` | Optional instance field, `"soft"` or absent. Fixed for the life of the scene. |

Rules of the contract

- `t` runs from `0` to `duration − 1/24`. It also runs **past the end** while a following scene with a non-cut
  `transitionIn` comes in (up to `duration + that transition's duration`). Keep `update` valid on `[0, duration + 1.5]`.
- The engine calls `update(0, 0, start)` once right after `build` for the warm-up draw.
- Nothing heavy at module top level (the manifest imports every module at boot). Build inside `build`.
- `build` may `await` real work only: `ctx.tex.textPlane(…)`, an image `decode()`. **Never a timer** (see §8).
- A scene that fails to import, throws in `build`, returns something invalid, or throws in `update` is replaced by a
  **magenta placeholder** showing its id and the error message (`console.error` too). Other scenes are unaffected.
  If you see magenta in a snapshot: read the message on the frame.
- A scene owns its objects and materials. Textures and environments obtained from `ctx.tex` / `ctx.mat` /
  `ctx.envFromSky` are **shared and cached across scenes**: never `dispose()` them, never mutate a shared texture
  (use the `repeat` option of the material helpers, which clones the sampler state).

### Manifest (`assets/scenes/manifest.js`)

Ordered default-export array. An entry is a path string or an object whose fields **override** the module's:

```js
export default [
  "./s1-seuil.js",
  { src: "./s2-allee.js", id: "s2-allee", start: 4, end: 14, transitionIn: { type: "cut" }, params: { any: "thing" } },
];
```

Paths are relative to the manifest. Scenes are sorted by `start`. A scene keeps running until the next one starts
(a gap only produces a console warning). The first scene's `transitionIn` is ignored. Nothing is drawn at `T ≥ 78`.

---

## 2. Testing ONE scene (do this constantly)

**a. Bench + PNG of the 3D canvas, without touching the shared manifest** — write a private manifest next to the
scenes and pass it to the bench:

```js
// assets/scenes/_test-s3.manifest.js
export default [{ src: "./s3-fleuve.js", start: 0, end: 10 }]; // rebased to 0: times below are scene-local
```

```bash
cd video/afrique
node tools/bench.cjs --manifest ./scenes/_test-s3.manifest.js 0 2.5 5 9.9 --parts --shot /tmp/s3
```

Prints the GL renderer, build time, and per time: `ms/frame (best) scene [scene ms · post ms]`, flags
`OVER BUDGET` above 750 ms, and with `--shot <dir>` saves `<dir>/bench-<T>.png` (the 3D canvas only, no HTML
overlay). **Look at the PNGs.** Other flags: `--n 3` (draws averaged), `--look '{"dof":null,"bloom":{"strength":0}}'`
(merge a look over the scene to see what an effect costs), `--msaa 0|4`, `--json`. Console messages of the page are
printed at the end. Two are harmless and always there: `Failed to load resource: net::ERR_FAILED` (the bench blocks
the GSAP CDN tag, the engine does not use it) and the driver's `GPU stall due to ReadPixels`. Anything starting
with `[afrique]` is yours to fix.

**b. Full frames with HTML overlays** (needs the scene in `manifest.js` and its overlay host in `index.html`):

```bash
npx --yes hyperframes@0.9.72 snapshot --at 14.2,18,23.9 --no-end -o /tmp/snap-s3   # PNG per time + contact-sheet.jpg
```

**c. Determinism** — the same time must give identical bytes whatever was drawn before it. Two checks, both needed
(the first one alone does not catch a state that only a rewind creates):

```bash
npx --yes hyperframes@0.9.72 snapshot --at 18,15,18 --no-end -o /tmp/det && cmp /tmp/det/frame-00-at-18s.png /tmp/det/frame-02-at-18s.png
npx --yes hyperframes@0.9.72 snapshot --at 18 --no-end -o /tmp/det1 && cmp /tmp/det/frame-00-at-18s.png /tmp/det1/frame-00-at-18s.png
```

**d. Lint** — `npx --yes hyperframes@0.9.72 check --json` must report 0 errors. The full check seeks the 3D film
some 140 times (≈ 4 min with the passthrough below, ≈ 8 min without); while iterating use
`check --json --no-craft --at 15,18` or `--range 14,24`. Its contrast pass measures DOM text against the 3D frame
behind it: gold `#E3B34C` needs a background of relative luminance below 0.13 (about rgb(113, 98, 88)) to reach 3:1.

**Speed tip (measured).** HyperFrames launches Chrome with a filtered environment, which hides this machine's fast
software rasteriser from it. Prefix any `hyperframes` command with the passthrough to get the same GL speed as the
bench — the PNGs are byte-identical (verified with `cmp` on 3 frames), only ~2.5× faster:

```bash
HYPERFRAMES_CHROME_ENV_PASSTHROUGH=CHROMIUM_WEBGL_RENDERER npx --yes hyperframes@0.9.72 snapshot --at 18 --no-end -o /tmp/x
```

| 2 s of film (25.5 – 27.5 s, `render --quality draft`) | normal frame | transition frame | total |
| --- | --- | --- | --- |
| default launch | 2.0 – 2.3 s | ≈ 4.0 s | 3 min 18 s |
| with the passthrough | 0.75 – 0.95 s | 1.25 – 1.7 s | 1 min 30 s |

---

## 3. Budget and measured costs

**Budget: ≤ 750 ms of GL per frame** as printed by `tools/bench.cjs` (MSAA ×4 included).

Measured on this machine with the template scene at T = 5 (1080 × 1920, RGBA16F, MSAA ×4). Best of three runs
of 5 – 9 draws, each followed by a 1-pixel readback; other agents were loading the CPU, medians ran 10 – 25 % higher.

| Scene pass (render into the linear target) | ms |
| --- | --- |
| Empty frame: sky + 5 silhouettes + dust — MSAA 0 | 34 |
| Empty frame — MSAA 4 | 75 |
| Template scene, complete (below) — MSAA 0 | 265 |
| **Template scene, complete — MSAA 4** | **390** |
| … without grass | 270 |
| … grass 20 000 blades | 310 (+40) |
| … grass 40 000 blades | 350 (+80) |
| … grass 60 000 blades (the template) | 390 (+120) |
| … grass 60 000, `receiveShadow: false` | 365 (shadow lookups on the blades ≈ 25) |
| … key light without shadow | 315 |
| … shadow map 1024, default 4-tap kernel | ≈ 390 |
| … shadow map 2048, default 4-tap kernel | ≈ 390 (no measurable difference with 1024: the cost is the per-pixel lookup) |
| … shadow map 2048, `shadows: "soft"` (PCFSoft) | 470 (+80 over the default kernel) |
| … without the hero (5 PBR meshes, env + 3 lights, mid-frame) | 295 (the hero ≈ 95 at that size) |
| … without the 160 m ground | 360 (≈ 30) |

| Grade pass (to the canvas) | ms |
| --- | --- |
| Base: ACES + sRGB + contrast/saturation + vignette + grain | 40 |
| + `bloom` | +30 |
| + `dof` | +77 |
| + `dof` + `bloom` | +110 |
| + `warp.haze` | +8 |
| + `warp.smear` 0.03 / 0.10 | +70 / +130 |
| + `warp.smear` 0.10 with `dof` on | +280 |
| + `fade` | +0 |

| Whole frame (template scene: 60k grass, shadow 2048, DOF + bloom) | ms |
| --- | --- |
| T = 5 · 13 · 25.5 · 40 · 60 · 77 | 545 – 560 · 595 – 615 · 650 – 680 · 600 – 610 · 575 – 610 · 665 – 690 |
| Transition frame (two scenes + two grades + mix), `ink` · `flood` | 1320 – 1450 · 1160 – 1320 |
| Build of a scene (once): first scene · following scenes | 2.5 – 3.0 s · 1.0 – 1.3 s |

What costs, in order: **shaded pixels × lights × texture fetches**. Triangles are cheap, pixels are not.

- The same template frame costs 110 – 130 ms more at T = 25.5, where the PBR hero fills the frame, than at T = 5,
  where it is mid-sized. Far, fog-coloured things: `MeshLambertMaterial` / `MeshBasicMaterial` / `ctx.silhouette`
  rather than textured PBR.
- MSAA ×4 ≈ +40 ms on an empty frame, +125 ms (+47 %) on a rich one. It is the engine default and inside the budget.
- Lights are evaluated on every lit pixel: `ctx.lightRig` (key + rim + fill + hemisphere) is the intended maximum.
- Every material map is a fetch per pixel: the `ctx.mat` helpers only wire the maps that show (the template went
  from ≈ 1100 ms to ≈ 600 ms through exactly this: a 4-tap shadow filter instead of three's 16/17 taps, fewer map
  fetches, near-to-far draw order). Anisotropic filtering is off by default (`anisotropy: 1`); raise it on one ground texture at most.
- Transparent layers (`transparent: true`) are drawn after the opaque ones, back to front, and each is shaded on
  top of what is already there: a full-frame transparent plane is a full extra layer of pixels.
- Draw order matters (early-z): the helpers set `renderOrder` so near things draw first — grass −10, default 0,
  ground 100, sky 1000 (last: only uncovered pixels are shaded). Keep big backdrops late, hero objects early.

---

## 4. `ctx` — everything a scene gets

```js
ctx.THREE            // three r171 (same module as `import * as THREE from "three"`; addons: "three/addons/…")
ctx.renderer         // the shared WebGLRenderer — do not call render(), setSize(), setRenderTarget() yourself
ctx.W, ctx.H, ctx.fps, ctx.aspect   // 1080, 1920, 24, 0.5625
ctx.colors           // { black:"#0B0B0C", gold:"#E3B34C", ivory:"#FBF5E8", goldLight:"#F3D389" }
```

### 4.1 Deterministic math

```js
const r = ctx.rng("acacias");        // mulberry32; seed = number or string. r() ∈ [0,1)
r.range(a, b); r.int(n); r.pick(arr); r.sign();          // one stream per purpose, created in build()

ctx.noise.simplex2(x, y)             // ∈ [-1, 1], fixed seed
ctx.noise.simplex3(x, y, z)
ctx.noise.fbm2(x, y, octaves = 5, lacunarity = 2, gain = 0.5)      // ∈ ~[-1, 1]
ctx.noise.fbm3(x, y, z, octaves = 5, lacunarity = 2, gain = 0.5)

ctx.ease.clamp(x, lo = 0, hi = 1)    ctx.ease.lerp(a, b, t)
ctx.ease.remap(x, inMin, inMax, outMin, outMax, easeFn?)           // clamped
ctx.ease.smoothstep(a, b, x)
ctx.ease.linear | inCubic | outCubic | inOutCubic | outQuart | outExpo | inOutSine      // (u) => u'
ctx.ease.spring(tSeconds, { damping = 6, frequency = 2 })          // closed-form 0 → 1 with overshoot

ctx.at(t, t0, t1, easeFn?)           // 0 before t0, 1 after t1, eased in between — THE way to schedule anything
```

```js
// update(t): the leaf opens between 2.0 s and 3.2 s, then breathes
leaf.rotation.x = -1.2 * (1 - ctx.at(t, 2.0, 3.2, ctx.ease.outCubic)) + 0.03 * Math.sin(t * 1.7);
```

`ctx.memo(key, factory)` — global cache for anything expensive you build yourself (geometry, canvas texture).

### 4.2 Camera

```js
ctx.fly(camera, keys, t, { drift = 0, driftFreq = 0.22, seed = 7, extrapolate = true })
// keys: [{ t, pos:[x,y,z], target:[x,y,z], fov?, roll?, ease? }]   (t = scene-local seconds; define the array once in build)
```

Catmull-Rom (time-aware Hermite) through the keys: position, target, `fov` (degrees, inherited from the previous
key, default 35) and `roll` (degrees). `ease` on a key (function or name, e.g. `"inOutSine"`) shapes the segment
**arriving** at that key and makes the camera stop there; without `ease` the camera flows through the key at
constant speed and keeps drifting linearly beyond the first/last key (`extrapolate`). `drift` (world units) adds a
slow hand-held float, a pure function of `t`. A locked-off shot: one key, or two identical keys.

```js
const keys = [
  { t: 0, pos: [2.6, 0.85, 17.5], target: [0, 1.9, 0], fov: 30 },
  { t: 9, pos: [-1.6, 1.25, 10], target: [0, 2.0, 0], fov: 32 },
  { t: 12, pos: [-1.5, 3.0, 4.6], target: [0, 2.6, 0], fov: 40, ease: "outCubic" }, // lands and holds
];
update(t) { ctx.fly(camera, keys, t, { drift: 0.035, seed: 3 }); }
```

### 4.3 Procedural textures — `ctx.tex`

All cached by their parameters; height fields are **tileable**.

```js
const h = ctx.tex.fbmHeight({ size = 512, scale = 4 /* cells across, int or [sx, sy] */, octaves = 5, seed = 1,
                              ridged = false, gain = 0.5, warp = 0 });
// -> { data: Float32Array(size*size) in 0..1, size, key }

ctx.tex.fromHeight(h, { normalStrength = 2, roughness = [atLow, atHigh] /* default [0.9, 0.6] */, ao = 0.5, anisotropy = 1 })
// -> { normalMap, roughnessMap, aoMap, ormMap }   one packed texture: R = AO, G = roughness / max(roughness), B = 1
//    set material.roughness to the larger bound.

ctx.tex.colorize(h, stops, { jitter = 0, seed = 5, ao = 0, anisotropy = 1 })
// -> sRGB colour map: height through a gradient. stops: ["#a", "#b"] or [[0, "#a"], [0.6, "#b"], [1, "#c"]].
//    ao (0..1) bakes cavity darkening into the colour (cheaper than an aoMap).

ctx.tex.gradientMap(stops, { size = 256 })        // size × 1 sRGB ramp, clamped

ctx.tex.canvas(drawFn(ctx2d, w, h), w = 1024, h = 1024, { key = null, srgb = true, repeat = false, anisotropy = 1 })
// -> CanvasTexture. Pass `key` to cache. Masks / data: srgb:false. Deterministic drawing only.

const word = await ctx.tex.textPlane("Afrique", { fontFamily = "Playfair Display", fontWeight = 400, fontStyle = "normal",
  sizePx = 160, color = ctx.colors.ivory, height = 1 /* world units */, lineHeight = 1.12, align = "center", padding = 0.3 });
// -> { mesh, aspect, texture, width, height }   an unlit transparent plane, `height` tall × height·aspect wide; "\n" = new line.
```

`textPlane` waits for the font (Playfair Display and Inter are vendored and declared in `index.html`; any other
family must be declared there in CSS first). The plane is a `MeshBasicMaterial`: see §9 « unlit colours » and
« transparent objects and depth of field ».

### 4.4 Materials — `ctx.mat`

Each call returns a **new** `MeshStandardMaterial` (your own instance; the maps underneath are shared). Colours are
hex strings. `repeat` is a number or `[u, v]`. `ao: true` (where listed) also wires the AO map (one more fetch, needs `uv`).

| Helper | Defaults | Notes |
| --- | --- | --- |
| `gold({ color, roughness, wrinkle, repeat, ao })` | `"#F0BC5A"`, 0.42, 0.35, 2, false | gold leaf, metal. Needs `scene.environment`. |
| `bronze({ color, roughness, patina, repeat, ao })` | `"#9C6B3A"`, 0.5, 0, 2, false | `patina` 0..1 grows verdigris in the cavities (steps of 0.1; **build-time**, not animatable). |
| `ebony({ color, roughness, repeat, ao })` | `"#FFFFFF"`, 0.42, 2, false | polished dark wood, own colour map (tint with `color`). |
| `terracotta({ color, roughness, repeat, ao })` | `"#B5552F"`, 0.9, 2, false | matte fired clay. |
| `laterite({ color, roughness, repeat, stops, anisotropy, ao })` | `"#FFFFFF"`, 0.95, 8, red-earth ramp, 1, false | ground; 1024² maps; `stops` recolours it. |
| `clay({ color, roughness, repeat, ao })` | `"#C49A72"`, 0.92, 2, false | banco wall. |
| `water({ color, roughness, repeat, flow, ripple })` | `"#0E2A30"`, 0.08, 6, `[0.02, 0.012]`, 0.35 | call `material.userData.setTime(t)` in `update`. Needs `scene.environment`. |
| `petal({ color, roughness, glow, repeat })` | `"#D9482B"`, 0.6, 0.12, 1 | double-sided, slight self-colour. |
| `bark({ color, roughness, repeat, ao })` | `"#FFFFFF"`, 1, `[2, 1]`, false | deep vertical ridges, own colour map. |

Animating a material in `update` is free as long as you only change **values**: `color`, `roughness`, `metalness`,
`emissive`, `emissiveIntensity`, `opacity`, `normalScale`, `map.offset/repeat`, `envMapIntensity`, and `mesh.visible`
(all measured: 0 shader compiles). Changing what the shader is made of (adding/removing a map, `alphaTest` 0 ↔ > 0,
`side`, `flatShading`, defines) makes three build a new program: a hitch of several hundred ms on that frame —
decide those in `build`. Your own `ShaderMaterial`s are welcome: drive them with a `uTime` uniform set from `t`.

### 4.5 Sky, environment, light

```js
const sky = ctx.sky({ top = "#2B4C7E", horizon = "#F2B880", bottom = "#3A2416", sunDir = [0.4, 0.25, -0.88],
                      sunColor = "#FFD9A0", sunSize = 0.035 /* rad */, sunGlow = 0.6, sunIntensity = 12, exponent = 0.55 });
scene.add(sky);                               // camera-centred dome, drawn last, ignores fog. sunDir points TOWARD the sun.
scene.environment = ctx.envFromSky(sky);      // PMREM of that sky (sun disc dimmed: the key light carries it). Cached.
scene.environmentIntensity = 0.5;             // 0.4 – 0.6 keeps metals glossy without white streaks
scene.fog = new THREE.FogExp2("#F0AE7C", 0.013);   // fog colour ≈ the sky's horizon colour
ctx.roomEnv();                                // alternative: soft studio box (three's RoomEnvironment), cached
```

```js
const rig = ctx.lightRig(scene, {
  center: [0, 1.5, 0],                        // what the lights aim at
  key:  { color: "#FFC388", intensity: 4.4, dir: sunDir, shadow: true, shadowSize: 2048, shadowBox: 9 },
  rim:  { color: "#9DB9FF", intensity: 1.4, dir: [-0.75, 0.4, -0.5] },
  fill: { color: "#FFD9B0", intensity: 0.9, dir: [0.25, 0.35, 1] },
  hemi: { sky: "#C9D6FF", ground: "#7A4526", intensity: 0.6 },
});   // -> { key, rim, fill, hemi }  (THREE lights; animate their color / intensity / position freely)
```

`dir` points **from the subject toward the light**. Key options: `distance = 40`, `shadow = false`,
`shadowSize = 2048`, `shadowBox = 12` (half-size in world units of the square the shadow covers around `center` —
frame it tightly on the hero), `shadowFar = 90`, `bias = -0.0006`, `normalBias = 0.05`. `key: false` / `hemi: false`
omit them; `rim` and `fill` exist only if given. One shadow-casting light per scene. Meshes need
`castShadow` / `receiveShadow` set by you (`ctx.ground` and `ctx.grass` receive by default; grass never casts).

**Animating the sky and the environment (verified: no recompilation, no extra cost)**

```js
// build(): pre-bake 2 – 3 environments (≈ 25 – 30 ms each) from skies you do not even need to add to the scene
const envDawn = ctx.envFromSky(ctx.sky({ ...dawn })), envNoon = ctx.envFromSky(ctx.sky({ ...noon }));
const cTop = [new THREE.Color("#3E5F9E"), new THREE.Color("#2A66B8")];

// update(t): all of these are plain uniform/value changes
const k = ctx.at(t, 3, 8, ctx.ease.inOutSine);
scene.environment = k < 0.5 ? envDawn : envNoon;            // swap between PMREMs: OK
scene.environmentIntensity = ctx.ease.lerp(0.45, 0.6, k);   // OK
scene.environmentRotation.y = 0.3 * k;                      // OK (THREE.Euler)
const u = sky.material.uniforms;                            // uTop, uHorizon, uBottom, uSunColor: THREE.Color (linear)
u.uTop.value.lerpColors(cTop[0], cTop[1], k);               // uSunDir: normalised Vector3 · uSunSize, uSunGlow,
u.uSunDir.value.set(0.3, 0.2 + 0.5 * k, -0.9).normalize();  // uSunIntensity, uExponent: numbers
rig.key.position.copy(rig.key.target.position).addScaledVector(u.uSunDir.value, 40);   // keep the key on the sun
scene.fog.color.lerpColors(fogA, fogB, k); scene.fog.density = 0.013;                   // OK
```

Measured with `gl.compileShader` / `gl.linkProgram` counters on the template scene: swapping between three PMREMs,
`environmentIntensity`, `environmentRotation`, sky uniforms, fog colour/density, light colour/intensity/position,
`mesh.visible`, material values → **0 compiles, 0 links**, frame time unchanged. What DOES recompile (once, the
frame is still correct): `scene.environment = null` or back (+4 programs, ≈ +450 ms on that frame) and
`scene.fog = null` or back (+5 programs, ≈ +700 ms). Keep an environment and a fog object set for the whole scene
(a fog you do not want: `density = 0`). The environment swap is a hard switch, not a blend: hide it under a
`fade`, or keep the two environments close and carry the change with lights + sky uniforms + `environmentIntensity`.
`envFromSky` bakes the sky **as created**: animating the sky's uniforms later does not update that environment.

### 4.6 World builders

```js
ctx.ground({ size = 60 /* or [w, d] */, segments = 96, heightFn = null /* (x, z) => y */, material = null, receiveShadow = true })
// -> Mesh in the XZ plane, y up, renderOrder 100. mesh.userData.heightAt(x, z) gives the same height (place things on it).

ctx.grass({ count = 20000, area = [30, 30], center = [0, 0], heightRange = [0.35, 0.9], width = 0.05,
            colorBase = "#5B4A1E", colorTip = "#D9B45A",
            wind = { dir: [1, 0.3], strength: 0.18, speed: 1.4, gust: 0.35, lean: 0.25 },
            seed = 1, exclude = null /* (x, z) => true to leave a clearing */, heightFn = null, clump = 0.6,
            receiveShadow = true, segments = 3, sortFrom = null /* [x, z] where the camera mostly stands */ })
// -> InstancedMesh (Lambert + wind in the vertex shader). Call grass.setTime(t) in update().

ctx.dust({ count = 400, box = { min: [-3, 0, -3], max: [3, 4, 3] }, size = 0.05, color = "#FFE2B0", speed = 0.12,
           seed = 1, opacity = 0.8, drift = [0.6, 0.25, 0.2] })
// -> Points (soft additive motes that drift and wrap inside the box). Call dust.setTime(t) in update().

ctx.silhouette(points /* [[x, y], …] or THREE.Shape */, { depth = 0.25, bevel = 0.03, bevelSegments = 2, curveSegments = 10,
               smooth = false, holes = null /* [[[x, y], …], …] */, material = null })
// -> extruded slab centred on z = 0 (trees on the horizon, cut-out figures, architectural profiles).
```

Always pass `sortFrom` to `grass` (nearest blades first = far less overdraw), keep `count` ≤ 60 000, and give it the
ground's `heightFn`. Grass, dust and water animate only through `setTime(t)`.

---

## 5. Look — `look(t)` returns any subset

| Field | Default | Meaning |
| --- | --- | --- |
| `exposure` | `1` | linear multiplier before tone mapping |
| `tint` | `[1, 1, 1]` | linear RGB multiplier before tone mapping (white balance) |
| `contrast` | `1` | display-space contrast around mid-grey |
| `saturation` | `1` | 0 = monochrome |
| `vignette` | `0.22` | 0 = none |
| `grain` | `0.035` | film grain amplitude, re-seeded every frame by `floor(T·24)` (deterministic) |
| `fade` | `0` | 0..1 mix of the **finished** picture toward `fadeColor` |
| `fadeColor` | `"#0B0B0C"` | any colour: hex/CSS string, `THREE.Color`, or `[r, g, b]` sRGB 0..1 |
| `bloom` | `{ strength: 0, threshold: 1 }` | off by default. `threshold` in linear units after exposure (1 ≈ diffuse white). Restrained: 0.2 – 0.4. |
| `dof` | `null` | `{ focus, range, maxBlur, falloff? }` — world distances from the camera. Sharp within `focus ± range`, full blur `falloff` further (default `2 × range`). `maxBlur` in pixels (6 – 10). |
| `warp` | `null` | `{ haze, hazeFreq, hazeSpeed, band: [y0, y1], smear }` — see below |

Order inside the single pass: (warp UV) → scene + DOF → exposure/tint → + bloom → **ACES filmic** → sRGB →
contrast → saturation → vignette → fade → grain. The engine tone-maps: never set `renderer.toneMapping`.

```js
look(t) {
  const focus = camera.position.distanceTo(heroCenter);          // update(t) already placed the camera
  return { exposure: 0.95, tint: [1.03, 1, 0.97], contrast: 1.06,
           dof: { focus, range: focus * 0.28, maxBlur: 9 } };
}
```

### `fade` + `fadeColor` — THE way to join two scenes (no double render, +0 ms)

`fade` is applied in display space after tone mapping, so at `fade: 1` every pixel is **exactly** `fadeColor`
(verified: `"#FFE2A8"` → 255, 226, 168 · `"#FFFFFF"` → 255, 255, 255), plus the grain. The outgoing scene ramps
`fade` 0 → 1 toward a colour motivated by the picture (a blaze, a shadow, a leaf crossing the lens), the film cuts,
the incoming scene starts at `fade: 1` with the **same** `fadeColor` and ramps back to 0. Both sides of the cut are
the same flat colour with the same grain: the cut is invisible, and only one scene is ever rendered.

```js
// outgoing scene (duration 10 s): blaze over the last 0.25 s
look(t) { return { fade: ctx.at(t, 9.75, 10), fadeColor: "#FFE2A8" }; }
// incoming scene: comes out of the same colour in 0.3 s
look(t) { return { fade: 1 - ctx.at(t, 0, 0.3, ctx.ease.outCubic), fadeColor: "#FFE2A8" }; }
```

The ramp is sampled at frame times. The outgoing scene's last frame is `t = duration − 1/24` (fade 0.83 in the
example), the incoming scene's first frame is `t = 0` (fade 1): one continuous ramp across the cut. If the outgoing
scene must itself END on the flat colour, finish its ramp at `duration − 1/24`. For the fade to brand black before
the outro (a DOM surface with no grain) also bring the grain down: `grain: 0.035 * (1 - fade)`.

### `warp` — heat haze and vertical whip smear (UV offsets in the grade pass)

```js
warp: { haze: 0.003, hazeFreq: 160, hazeSpeed: 5, band: [0.30, 0.55], smear: 0 }
```

| Field | Default | Meaning |
| --- | --- | --- |
| `haze` | `0` | amplitude, in UV (fraction of the frame **width**), of a horizontal shift `sin(uv.y · hazeFreq + T · hazeSpeed)` plus a weaker second ripple so rows do not slide rigidly. 0.002 – 0.004 = air trembling (2 – 4 px); 0.012 is a caricature. |
| `hazeFreq` | `140` | radians per unit of UV height (140 ≈ 22 ripples over the frame) |
| `hazeSpeed` | `5` | radians per second of **global** time T |
| `band` | whole frame | `[y0, y1]` in UV, **0 = bottom of the frame, 1 = top**. The shift is zero outside the band and eases in/out over the outer quarters of it. |
| `smear` | `0` | length, in UV (fraction of the frame **height**), of a vertical directional blur: 5 taps, jittered per pixel and per frame so they read as motion blur. 0.02 – 0.05 = fast tilt; 0.10 = whip. |

Pure function of T (verified: same T → identical pixels after seeking elsewhere). `warp: null`, or `haze` and
`smear` both 0, selects the plain grade program: **zero cost**. `haze` costs ≈ +8 ms. `smear` costs
≈ +70 ms at 0.03 and +130 ms at 0.10 (+280 ms at 0.10 with `dof` on): fine for the 5 – 8 frames of a whip — and drop
`dof` during the whip (`dof: smear > 0.02 ? null : {…}`), the smear hides it anyway. For a whip cut, ramp `smear`
up to the cut in the outgoing scene and down from the same value in the incoming one (the camera should really be
tilting in both: the smear only adds the blur).

---

## 6. Transitions (`transitionIn`) — when the engine renders two scenes

`{ type: "cut" }` (default) renders one scene per frame. Any other type makes the engine render **both** scenes
for `duration` seconds from the incoming scene's `start`: the outgoing scene keeps running past its end, each
scene is rendered and graded with its own look, and a mix pass combines them.

**Cost: scene A + scene B + ≈ 0.12 s (≈ 0.33 s if both use DOF + bloom)** — 1.2 – 1.5 s per frame with two
template-class scenes, i.e. twice the budget on every frame of the window. The film's storyboard uses cuts joined
by `fade` / `warp.smear` (§5) for that reason; use a real transition only if the two pictures must be seen together.

| Type | Default duration | What it does |
| --- | --- | --- |
| `dissolve` | 0.8 s | plain cross-fade |
| `flood` | 1.0 s | a band of `color` (default gold) sweeps across at `angle`, the new scene follows it. `band` = band width (0.35) |
| `iris` | 1.0 s | circle opening from `center` |
| `wipe` | 0.9 s | soft noisy edge moving at `angle` |
| `ink` | 1.2 s | organic stain growing from `center`, dark `edge` |

Common params: `duration`, `color`, `center: [x, y]` (UV, **y = 0 at the bottom**), `angle` (degrees), `softness`,
`noise` (edge irregularity), `scale` (noise scale), `seed`, `edge` (0..1 tint of the edge with `color`), `band`,
`ease` (name or function; default `"inOutSine"`, `ink` uses `"linear"`).

---

## 7. Typographic overlays (DOM, above the canvas)

Text that must be razor-sharp and WCAG-checked lives in a HyperFrames sub-composition, not in the 3D scene.
Recipe: copy `compositions/_template-texte.html` to `compositions/t-<sceneId>.html`, replace every `t-demo` by
`t-<sceneId>`, and have its host mounted in `index.html` (overlay block) with the **same id**:

```html
<div id="t-s3-fleuve" data-composition-id="t-s3-fleuve" data-composition-src="compositions/t-s3-fleuve.html"
     data-start="14" data-duration="10" data-track-index="3" data-track-kind="graphics"
     data-width="1080" data-height="1920" style="z-index: 3"></div>
```

Mechanics the template demonstrates (HyperFrames rules, they are not optional):

- The whole file sits inside one `<template>`; the root is `<div id="root" data-composition-id="t-<sceneId>">`
  and is styled as `#root`; every other id/class is prefixed `t-<sceneId>-`.
- Every timed block: `class="clip"` + `data-start` + `data-duration`, in seconds **local to the file** (0 = the
  host's `data-start`).
- One paused GSAP timeline registered under the same key: `window.__timelines["t-<sceneId>"] = tl`.
- `fromTo` only for animation (the single `gsap.set` of the cover case below is a fixed state). Any later tween of a property already tweened needs `immediateRender: false`. Tween the
  **children** of a `.clip`, never the `.clip` itself, never `display` / `visibility`.
- Entrances per word (each word an inline-block span), exits shorter than entrances and finished before the clip ends.
- Text inside y 260 – 1600 px, nothing under 44 px, colours ivory `#FBF5E8` / gold `#E3B34C` / `#F3D389`, a localized
  radial scrim behind the text (never a full-frame veil). `data-layout-allow-safe-zone` on a block acknowledges the
  stricter TikTok/Reels/Shorts zones that `check` warns about.
- `COVER = true` (first scene only) puts the complete title on frame 0: the film must never open on an empty frame.
- **An element with no entrance tween** (the cover title) must be put in its exit's start state when the script
  runs: `gsap.set(".t-x-tw", ON)`. Otherwise it has no inline style until the exit tween has rendered once, and a
  seek coming back from later finds it with GSAP's inline `transform: translate(0px, 0px)`: the same picture to the
  eye, but up to 3/255 of difference on the glyph edges (measured; `snapshot --at 5` ≠ `snapshot --at 30,5`).
- **No continuous `scale` tween on a text block** (a slow "breath" on a title): measured, its pixels then depend on
  what Chrome drew before (up to 2/255 in the text shadows between two seek histories). Let the 3D camera move behind
  a still title. The per-word blur-in / blur-out of the template (opacity + `y` + `filter: blur`) and the `scaleX`
  rule are byte-identical across seek histories, at rest and mid-tween (verified at 1.6 s, 5 s, 7.9 s, 8.1 s).

The type design itself (sizes, entrances without translation, contrast targets) is fixed by `SPEC.md` §2 — the
template shows the mechanics, the spec decides the style. Check an overlay with `snapshot --at` (§2b) and
`check --json --no-craft --range <start>,<end>`.

---

## 8. Determinism and HyperFrames rules

1. **No timers, no clock, no randomness**: no `setTimeout`, `setInterval`, `requestAnimationFrame`,
   `Date.now()`, `performance.now()`, `Math.random()`, `THREE.Clock`, `AnimationMixer.update(delta)` driven by a
   clock. During a render the clock is frozen and **timers do not fire while a seek is pending** — a `build()` that
   awaits a timer never resolves and the render dies with `capture_chunk stalled`. (This is why the engine compiles
   shaders with the synchronous `renderer.compile` and not `compileAsync`, whose polling uses `setTimeout`.)
2. `update(t)` **sets** state from `t`. No accumulation (`+=`), no "previous frame", no particles integrated step by
   step: write positions in closed form (`p0 + v·t`, `fract`, noise of `t`). `AnimationMixer`: `mixer.setTime(t)`.
3. Randomness = `ctx.rng(seed)` streams created in `build`; noise = `ctx.noise`. Same seed → same film.
4. Everything is local: no network fetch, no CDN import. Images/fonts live under `assets/`.
5. Only the engine draws: it listens to `hf-seek`, awaits lazy builds inside `e.detail.waitUntil`, draws once,
   and reads one pixel back so the frame is finished before HyperFrames captures it.
6. `window.__afrique` (debug): `{ ctx, scenes, renderAt(T), bench(T, n, { parts }), plan(T), lookOverride, setMSAA(n), log, info }`.

---

## 9. Pitfalls (each one was hit while building the engine)

- **Unlit colours are tone-mapped.** `MeshBasicMaterial`, `textPlane`, sprites and emissives go through ACES like
  everything else: unlit ivory `#FBF5E8` (251, 245, 232) comes out 225, 223, 220 and unlit gold `#E3B34C`
  (227, 179, 76) comes out 220, 192, 100 — darker and less saturated. `mesh.material.color.setScalar(1.5)` lifts the
  ivory to 236, 235, 232; values of 2 – 6 make it bloom. Exact brand colours exist only in DOM overlays and in `fadeColor`.
- **Transparent objects and depth of field.** A transparent material writes no depth, so DOF blurs it like whatever
  is behind it (a word floating in front of a far sky becomes mush). For cut-out shapes and text use the recipe of
  the template: `m.transparent = false; m.alphaTest = 0.5; m.alphaToCoverage = true; m.depthWrite = true;`
  (smooth edges thanks to MSAA, own focus). Set it in `build`.
- **`look.dof.focus` is a distance from the camera**, not a point: recompute it in `look(t)` from
  `camera.position.distanceTo(subject)`.
- **Shadows.** Default filter = a 4-tap bilinear PCF (the engine re-points `THREE.PCFShadowMap`): edges are 1 texel
  soft, so frame the shadow tightly (`shadowBox`) rather than raising `shadowSize`. `shadows: "soft"` on the
  instance switches that scene to three's PCFSoft (+80 ms). Do not toggle it at run time, do not touch
  `renderer.shadowMap`.
- **Do not `await` slow things you do not need** in `build`: build time is paid by every snapshot and every render
  chunk that touches the scene (target ≤ 1.5 s; the template takes 1.0 – 1.3 s once the shared maps exist).
- **Shared textures**: `ctx.mat.*({ repeat })` gives your material its own tiling. Never set `.repeat` / `.offset`
  on a texture you got from `ctx.tex.*` directly (it is shared with every other scene); clone it first
  (`const t = tex.clone(); t.needsUpdate = true;`).
- **`scene.background`** is not needed (the sky dome covers the frame). If you set one it is a linear colour and is
  tone-mapped like the rest.
- **Camera clipping**: keep `near ≥ 0.1` and `far ≤ ~500`; the DOF reads the depth buffer, a huge far/near ratio
  makes the focus imprecise.
- **Frame 0 of the film is the thumbnail**: scene 1 must show a finished picture (and its title) at `t = 0`,
  never black and never a fade-in from black.
- **Per-frame allocations**: `update` runs ~2000 times in a render; allocate vectors/colours in `build`.
- **The engine does not hide your mistakes silently**: a throw in `update` swaps the scene for the magenta
  placeholder for good (until reload). Guard optional things in `build`, not with `try/catch` in `update`.
- **A full `check` is slow** because every sample draws the 3D frame; use `--at` / `--range` / `--no-craft` while
  iterating and the passthrough of §2 for everything.
