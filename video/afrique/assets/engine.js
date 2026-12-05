/* =============================================================================
 *  AFRIQUE — shared 3D engine (HyperFrames + Three.js r171, software WebGL)
 *
 *  One renderer, one post pipeline, N lazily-built scene modules.
 *  Every frame is a PURE FUNCTION of the global time T (seconds):
 *    hf-seek(T) -> pick scene(s) -> scene.update(t) -> render -> composite.
 *  No timers, no requestAnimationFrame, no clock, no Math.random().
 *
 *  Authors: read ENGINE.md. You normally never edit this file.
 * ========================================================================== */
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

export const W = 1080;
export const H = 1920;
export const FPS = 24;
export const COLORS = Object.freeze({
  black: "#0B0B0C",
  gold: "#E3B34C",
  ivory: "#FBF5E8",
  goldLight: "#F3D389",
});

/* -----------------------------------------------------------------------------
 *  0. Software-GL shadow kernel
 *  three's PCF (17 taps) and PCFSoft (16 taps) cost ~250 ms/frame at 1080x1920 in SwiftShader.
 *  THREE.PCFShadowMap is re-pointed to a 4-tap bilinear PCF (1-texel soft edge): the engine default.
 *  THREE.PCFSoftShadowMap stays untouched (a scene opts in with `shadows: "soft"`).
 * -------------------------------------------------------------------------- */
(function patchShadowKernel() {
  const chunk = THREE.ShaderChunk.shadowmap_pars_fragment;
  const a = chunk.indexOf("#if defined( SHADOWMAP_TYPE_PCF )");
  const b = chunk.indexOf("#elif defined( SHADOWMAP_TYPE_PCF_SOFT )");
  if (a < 0 || b < 0 || chunk.includes("AFRIQUE_FAST_PCF")) return;
  THREE.ShaderChunk.shadowmap_pars_fragment =
    chunk.slice(0, a) +
    `#if defined( SHADOWMAP_TYPE_PCF ) // AFRIQUE_FAST_PCF
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			vec2 st = shadowCoord.xy * shadowMapSize - 0.5;
			vec2 f = fract( st );
			vec2 uv = ( floor( st ) + 0.5 ) * texelSize;
			shadow = mix(
				mix( texture2DCompare( shadowMap, uv, shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( texelSize.x, 0.0 ), shadowCoord.z ), f.x ),
				mix( texture2DCompare( shadowMap, uv + vec2( 0.0, texelSize.y ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + texelSize, shadowCoord.z ), f.x ),
				f.y );
		` +
    chunk.slice(b);
})();

/* -----------------------------------------------------------------------------
 *  1. Deterministic math: rng, noise, easing
 * -------------------------------------------------------------------------- */
function hashSeed(seed) {
  if (typeof seed === "number" && Number.isFinite(seed)) return seed >>> 0;
  let h = 2166136261;
  const s = String(seed);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** mulberry32. rng(seed) -> f() in [0,1), plus f.range(a,b), f.int(n), f.pick(arr), f.sign(). */
export function rng(seed = 1) {
  let a = hashSeed(seed);
  const f = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.int = (n) => Math.floor(f() * n);
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.sign = () => (f() < 0.5 ? -1 : 1);
  return f;
}

function makePerm(seed) {
  const r = rng(seed);
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    const tmp = p[i];
    p[i] = p[j];
    p[j] = tmp;
  }
  const perm = new Uint8Array(512);
  const permMod12 = new Uint8Array(512);
  for (let i = 0; i < 512; i++) {
    perm[i] = p[i & 255];
    permMod12[i] = perm[i] % 12;
  }
  return { perm, permMod12 };
}

const GRAD3 = new Float32Array([
  1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 0, 1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, -1, 0, 1, 1, 0, -1, 1, 0, 1, -1, 0, -1,
  -1,
]);

function makeNoise(seed = 20260) {
  const { perm, permMod12 } = makePerm(seed);
  const F2 = 0.5 * (Math.sqrt(3) - 1);
  const G2 = (3 - Math.sqrt(3)) / 6;
  const F3 = 1 / 3;
  const G3 = 1 / 6;

  function simplex2(xin, yin) {
    let n0 = 0, n1 = 0, n2 = 0;
    const s = (xin + yin) * F2;
    const i = Math.floor(xin + s), j = Math.floor(yin + s);
    const t = (i + j) * G2;
    const x0 = xin - (i - t), y0 = yin - (j - t);
    const i1 = x0 > y0 ? 1 : 0, j1 = x0 > y0 ? 0 : 1;
    const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2;
    const x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2;
    const ii = i & 255, jj = j & 255;
    let t0 = 0.5 - x0 * x0 - y0 * y0;
    if (t0 >= 0) {
      const gi = permMod12[ii + perm[jj]] * 3;
      t0 *= t0;
      n0 = t0 * t0 * (GRAD3[gi] * x0 + GRAD3[gi + 1] * y0);
    }
    let t1 = 0.5 - x1 * x1 - y1 * y1;
    if (t1 >= 0) {
      const gi = permMod12[ii + i1 + perm[jj + j1]] * 3;
      t1 *= t1;
      n1 = t1 * t1 * (GRAD3[gi] * x1 + GRAD3[gi + 1] * y1);
    }
    let t2 = 0.5 - x2 * x2 - y2 * y2;
    if (t2 >= 0) {
      const gi = permMod12[ii + 1 + perm[jj + 1]] * 3;
      t2 *= t2;
      n2 = t2 * t2 * (GRAD3[gi] * x2 + GRAD3[gi + 1] * y2);
    }
    return 70 * (n0 + n1 + n2);
  }

  function simplex3(xin, yin, zin) {
    let n0 = 0, n1 = 0, n2 = 0, n3 = 0;
    const s = (xin + yin + zin) * F3;
    const i = Math.floor(xin + s), j = Math.floor(yin + s), k = Math.floor(zin + s);
    const t = (i + j + k) * G3;
    const x0 = xin - (i - t), y0 = yin - (j - t), z0 = zin - (k - t);
    let i1, j1, k1, i2, j2, k2;
    if (x0 >= y0) {
      if (y0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
      else if (x0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1; }
      else { i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1; }
    } else {
      if (y0 < z0) { i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1; }
      else if (x0 < z0) { i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1; }
      else { i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
    }
    const x1 = x0 - i1 + G3, y1 = y0 - j1 + G3, z1 = z0 - k1 + G3;
    const x2 = x0 - i2 + 2 * G3, y2 = y0 - j2 + 2 * G3, z2 = z0 - k2 + 2 * G3;
    const x3 = x0 - 1 + 3 * G3, y3 = y0 - 1 + 3 * G3, z3 = z0 - 1 + 3 * G3;
    const ii = i & 255, jj = j & 255, kk = k & 255;
    let t0 = 0.6 - x0 * x0 - y0 * y0 - z0 * z0;
    if (t0 >= 0) {
      const gi = permMod12[ii + perm[jj + perm[kk]]] * 3;
      t0 *= t0;
      n0 = t0 * t0 * (GRAD3[gi] * x0 + GRAD3[gi + 1] * y0 + GRAD3[gi + 2] * z0);
    }
    let t1 = 0.6 - x1 * x1 - y1 * y1 - z1 * z1;
    if (t1 >= 0) {
      const gi = permMod12[ii + i1 + perm[jj + j1 + perm[kk + k1]]] * 3;
      t1 *= t1;
      n1 = t1 * t1 * (GRAD3[gi] * x1 + GRAD3[gi + 1] * y1 + GRAD3[gi + 2] * z1);
    }
    let t2 = 0.6 - x2 * x2 - y2 * y2 - z2 * z2;
    if (t2 >= 0) {
      const gi = permMod12[ii + i2 + perm[jj + j2 + perm[kk + k2]]] * 3;
      t2 *= t2;
      n2 = t2 * t2 * (GRAD3[gi] * x2 + GRAD3[gi + 1] * y2 + GRAD3[gi + 2] * z2);
    }
    let t3 = 0.6 - x3 * x3 - y3 * y3 - z3 * z3;
    if (t3 >= 0) {
      const gi = permMod12[ii + 1 + perm[jj + 1 + perm[kk + 1]]] * 3;
      t3 *= t3;
      n3 = t3 * t3 * (GRAD3[gi] * x3 + GRAD3[gi + 1] * y3 + GRAD3[gi + 2] * z3);
    }
    return 32 * (n0 + n1 + n2 + n3);
  }

  function fbm2(x, y, octaves = 5, lacunarity = 2, gain = 0.5) {
    let sum = 0, amp = 1, norm = 0, f = 1;
    for (let o = 0; o < octaves; o++) {
      sum += amp * simplex2(x * f + o * 17.31, y * f - o * 9.73);
      norm += amp;
      amp *= gain;
      f *= lacunarity;
    }
    return sum / norm;
  }

  function fbm3(x, y, z, octaves = 5, lacunarity = 2, gain = 0.5) {
    let sum = 0, amp = 1, norm = 0, f = 1;
    for (let o = 0; o < octaves; o++) {
      sum += amp * simplex3(x * f + o * 17.31, y * f - o * 9.73, z * f + o * 4.11);
      norm += amp;
      amp *= gain;
      f *= lacunarity;
    }
    return sum / norm;
  }

  return { simplex2, simplex3, fbm2, fbm3 };
}

export const noise = makeNoise();

const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const lerp = (a, b, t) => a + (b - a) * t;

export const ease = Object.freeze({
  clamp,
  lerp,
  /** remap(x, inMin, inMax, outMin, outMax, easeFn?) — clamped. */
  remap(x, a, b, c, d, fn) {
    let u = clamp((x - a) / (b - a || 1e-9));
    if (fn) u = fn(u);
    return c + (d - c) * u;
  },
  smoothstep(a, b, x) {
    const u = clamp((x - a) / (b - a || 1e-9));
    return u * u * (3 - 2 * u);
  },
  linear: (u) => u,
  inCubic: (u) => u * u * u,
  outCubic: (u) => 1 - Math.pow(1 - u, 3),
  inOutCubic: (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2),
  outQuart: (u) => 1 - Math.pow(1 - u, 4),
  outExpo: (u) => (u >= 1 ? 1 : 1 - Math.pow(2, -10 * u)),
  inOutSine: (u) => -(Math.cos(Math.PI * u) - 1) / 2,
  /** Closed-form damped spring 0 -> 1. t in SECONDS since release. Overshoots when damping is low. */
  spring(t, { damping = 6, frequency = 2 } = {}) {
    if (t <= 0) return 0;
    const w = Math.PI * 2 * frequency;
    return 1 - Math.exp(-damping * t) * (Math.cos(w * t) + (damping / w) * Math.sin(w * t));
  },
});

/** at(t, t0, t1, easeFn?) -> eased 0..1 window (0 before t0, 1 after t1). */
export function at(t, t0, t1, fn) {
  const u = clamp((t - t0) / (t1 - t0 || 1e-9));
  return fn ? fn(u) : u;
}

/* -----------------------------------------------------------------------------
 *  2. Small utilities
 * -------------------------------------------------------------------------- */
const _memo = new Map();
/** memo(key, factory) — global cache (textures, environments, anything expensive). */
function memo(key, factory) {
  if (_memo.has(key)) return _memo.get(key);
  const v = factory();
  _memo.set(key, v);
  return v;
}

const _c = new THREE.Color();
/** CSS/hex colour -> [r,g,b] sRGB 0..1 (for 8-bit colour textures and 2D canvas). */
function srgb01(c) {
  if (Array.isArray(c)) return [c[0], c[1], c[2]]; // already sRGB 0..1
  _c.set(c);
  _c.convertLinearToSRGB();
  return [_c.r, _c.g, _c.b];
}
const toColor = (c) => (c && c.isColor ? c.clone() : new THREE.Color(c));
const v3 = (a) => (a && a.isVector3 ? a.clone() : new THREE.Vector3(a[0], a[1], a[2]));

function parseStops(stops) {
  const out = stops.map((s, i) => {
    const pos = Array.isArray(s) ? s[0] : stops.length > 1 ? i / (stops.length - 1) : 0;
    const col = Array.isArray(s) ? s[1] : s;
    const [r, g, b] = srgb01(col);
    return { p: pos, r, g, b };
  });
  out.sort((a, b) => a.p - b.p);
  return out;
}
function sampleStops(st, x, out) {
  if (x <= st[0].p) { out[0] = st[0].r; out[1] = st[0].g; out[2] = st[0].b; return out; }
  const last = st[st.length - 1];
  if (x >= last.p) { out[0] = last.r; out[1] = last.g; out[2] = last.b; return out; }
  let i = 0;
  while (i < st.length - 2 && x > st[i + 1].p) i++;
  const a = st[i], b = st[i + 1];
  const u = (x - a.p) / (b.p - a.p || 1e-9);
  out[0] = a.r + (b.r - a.r) * u;
  out[1] = a.g + (b.g - a.g) * u;
  out[2] = a.b + (b.b - a.b) * u;
  return out;
}

/* -----------------------------------------------------------------------------
 *  3. Procedural textures (generated once, cached by key)
 * -------------------------------------------------------------------------- */
function makeTex(renderer) {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  function finish(tex, { srgb = false, repeat = true, anisotropy = 1, mipmaps = true } = {}) {
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = mipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
    tex.generateMipmaps = mipmaps;
    tex.anisotropy = Math.min(anisotropy, maxAniso);
    tex.needsUpdate = true;
    return tex;
  }

  /** Tileable gradient noise (period px,py <= 256). */
  function pnoise(x, y, px, py, perm) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const x0 = ((xi % px) + px) % px, y0 = ((yi % py) + py) % py;
    const x1 = (x0 + 1) % px, y1 = (y0 + 1) % py;
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10);
    const v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
    const g = (ix, iy, dx, dy) => {
      // 8 gradient directions: 4 axis-aligned + 4 diagonals
      switch (perm[perm[ix] + iy] & 7) {
        case 0: return dx;
        case 1: return -dx;
        case 2: return dy;
        case 3: return -dy;
        case 4: return 0.7071 * (dx + dy);
        case 5: return 0.7071 * (-dx + dy);
        case 6: return 0.7071 * (dx - dy);
        default: return 0.7071 * (-dx - dy);
      }
    };
    const n00 = g(x0, y0, xf, yf), n10 = g(x1, y0, xf - 1, yf);
    const n01 = g(x0, y1, xf, yf - 1), n11 = g(x1, y1, xf - 1, yf - 1);
    const a = n00 + (n10 - n00) * u, b = n01 + (n11 - n01) * u;
    return a + (b - a) * v;
  }

  /**
   * fbmHeight({size, scale, octaves, seed, ridged, gain, warp}) -> {data: Float32Array(size*size) in 0..1, size, key}
   * TILEABLE. `scale` = number of noise cells across the tile (integer, or [sx, sy] to stretch).
   */
  function fbmHeight({ size = 512, scale = 4, octaves = 5, seed = 1, ridged = false, gain = 0.5, warp = 0 } = {}) {
    const sc = Array.isArray(scale) ? scale : [scale, scale];
    const sx = Math.max(1, Math.round(sc[0])), sy = Math.max(1, Math.round(sc[1]));
    const key = `h|${size}|${sx}|${sy}|${octaves}|${seed}|${ridged ? 1 : 0}|${gain}|${warp}`;
    return memo(key, () => {
      const { perm } = makePerm(hashSeed(seed) + 101);
      const data = new Float32Array(size * size);
      let wx = null, wy = null;
      if (warp > 0) {
        wx = new Float32Array(size * size);
        wy = new Float32Array(size * size);
        for (let j = 0; j < size; j++)
          for (let i = 0; i < size; i++) {
            const u = i / size, v = j / size;
            wx[j * size + i] = pnoise(u * sx + 31.4, v * sy + 7.7, sx, sy, perm) * warp;
            wy[j * size + i] = pnoise(u * sx + 3.1, v * sy + 47.2, sx, sy, perm) * warp;
          }
      }
      let amp = 1, f = 1;
      for (let o = 0; o < octaves; o++) {
        const px = sx * f, py = sy * f;
        if (px > 256 || py > 256) break;
        for (let j = 0; j < size; j++) {
          const row = j * size;
          for (let i = 0; i < size; i++) {
            let u = i / size, v = j / size;
            if (wx) { u += wx[row + i]; v += wy[row + i]; }
            let n = pnoise(u * px + o * 0.5, v * py + o * 0.25, px, py, perm);
            if (ridged) { n = 1 - Math.abs(n) * 1.6; n = n * n - 0.5; }
            data[row + i] += amp * n;
          }
        }
        amp *= gain;
        f *= 2;
      }
      let mn = Infinity, mx = -Infinity;
      for (let i = 0; i < data.length; i++) { if (data[i] < mn) mn = data[i]; if (data[i] > mx) mx = data[i]; }
      const k = 1 / (mx - mn || 1);
      for (let i = 0; i < data.length; i++) data[i] = (data[i] - mn) * k;
      return { data, size, key };
    });
  }

  /** Cavity term (blurred height - height, >= 0) used for baked ambient occlusion. Cached per height. */
  function cavity(h) {
    return memo(`cav|${h.key}`, () => {
      const n = h.size, d = h.data;
      const R = Math.max(2, Math.round(n / 48));
      const tmp = new Float32Array(n * n), out = new Float32Array(n * n);
      const inv = 1 / (2 * R + 1);
      for (let j = 0; j < n; j++) {
        let acc = 0;
        for (let k = -R; k <= R; k++) acc += d[j * n + ((k + n) % n)];
        for (let i = 0; i < n; i++) {
          tmp[j * n + i] = acc * inv;
          acc += d[j * n + ((i + R + 1) % n)] - d[j * n + ((i - R + n) % n)];
        }
      }
      for (let i = 0; i < n; i++) {
        let acc = 0;
        for (let k = -R; k <= R; k++) acc += tmp[((k + n) % n) * n + i];
        for (let j = 0; j < n; j++) {
          out[j * n + i] = Math.max(0, acc * inv - d[j * n + i]);
          acc += tmp[((j + R + 1) % n) * n + i] - tmp[((j - R + n) % n) * n + i];
        }
      }
      return out;
    });
  }

  /**
   * fromHeight(height, {normalStrength, roughness:[atLow, atHigh], ao, anisotropy})
   *   -> {normalMap, roughnessMap, aoMap, ormMap}  (roughnessMap === aoMap === ormMap: R=AO, G=roughness/max, B=1)
   * The G channel is normalised by the larger roughness bound; set material.roughness to that bound.
   */
  function fromHeight(h, { normalStrength = 2, roughness = [0.9, 0.6], ao = 0.5, anisotropy = 1 } = {}) {
    const key = `fh|${h.key}|${normalStrength}|${roughness}|${ao}|${anisotropy}`;
    return memo(key, () => {
      const n = h.size, d = h.data;
      const nrm = new Uint8Array(n * n * 4);
      const orm = new Uint8Array(n * n * 4);
      const cav = cavity(h);
      const rMax = Math.max(roughness[0], roughness[1]) || 1;
      const s = (normalStrength * n) / 64;
      for (let j = 0; j < n; j++) {
        const jm = ((j - 1 + n) % n) * n, jp = ((j + 1) % n) * n, row = j * n;
        for (let i = 0; i < n; i++) {
          const im = (i - 1 + n) % n, ip = (i + 1) % n;
          const dx = (d[row + ip] - d[row + im]) * 0.5 * s;
          const dy = (d[jp + i] - d[jm + i]) * 0.5 * s;
          const il = 1 / Math.sqrt(dx * dx + dy * dy + 1);
          const o = (row + i) * 4;
          nrm[o] = Math.round((-dx * il * 0.5 + 0.5) * 255);
          nrm[o + 1] = Math.round((-dy * il * 0.5 + 0.5) * 255);
          nrm[o + 2] = Math.round((il * 0.5 + 0.5) * 255);
          nrm[o + 3] = 255;
          orm[o] = Math.round(clamp(1 - ao * cav[row + i] * 5) * 255);
          orm[o + 1] = Math.round(clamp(lerp(roughness[0], roughness[1], d[row + i]) / rMax) * 255);
          orm[o + 2] = 255;
          orm[o + 3] = 255;
        }
      }
      const normalMap = finish(new THREE.DataTexture(nrm, n, n, THREE.RGBAFormat), { anisotropy });
      const ormMap = finish(new THREE.DataTexture(orm, n, n, THREE.RGBAFormat), { anisotropy });
      return { normalMap, roughnessMap: ormMap, aoMap: ormMap, ormMap };
    });
  }

  /**
   * colorize(height, stops, {jitter, seed, ao, anisotropy}) -> sRGB colour map: the height is mapped through a gradient.
   * stops: ['#a','#b',…] or [[0,'#a'],[0.6,'#b'],[1,'#c']].  jitter shifts the lookup with a second low-frequency
   * noise; ao (0..1) darkens the cavities (baked ambient occlusion: one texture fetch less than an aoMap).
   */
  function colorize(h, stops, { jitter = 0, seed = 5, ao = 0, anisotropy = 1 } = {}) {
    const key = `col|${h.key}|${JSON.stringify(stops)}|${jitter}|${seed}|${ao}|${anisotropy}`;
    return memo(key, () => {
      const st = parseStops(stops);
      const n = h.size, d = h.data;
      const px = new Uint8Array(n * n * 4);
      const j2 = jitter > 0 ? fbmHeight({ size: n, scale: 3, octaves: 3, seed: seed + 900 }).data : null;
      const cav = ao > 0 ? cavity(h) : null;
      const c = [0, 0, 0];
      for (let i = 0; i < n * n; i++) {
        let x = d[i];
        if (j2) x = clamp(x + (j2[i] - 0.5) * jitter);
        sampleStops(st, x, c);
        const k = cav ? clamp(1 - ao * cav[i] * 5) : 1;
        px[i * 4] = Math.round(c[0] * k * 255);
        px[i * 4 + 1] = Math.round(c[1] * k * 255);
        px[i * 4 + 2] = Math.round(c[2] * k * 255);
        px[i * 4 + 3] = 255;
      }
      return finish(new THREE.DataTexture(px, n, n, THREE.RGBAFormat), { srgb: true, anisotropy });
    });
  }

  /** gradientMap(stops, {size}) -> size x 1 sRGB ramp (clamped, no mipmaps). */
  function gradientMap(stops, { size = 256 } = {}) {
    const key = `grad|${JSON.stringify(stops)}|${size}`;
    return memo(key, () => {
      const st = parseStops(stops);
      const px = new Uint8Array(size * 4);
      const c = [0, 0, 0];
      for (let i = 0; i < size; i++) {
        sampleStops(st, i / (size - 1), c);
        px[i * 4] = Math.round(c[0] * 255);
        px[i * 4 + 1] = Math.round(c[1] * 255);
        px[i * 4 + 2] = Math.round(c[2] * 255);
        px[i * 4 + 3] = 255;
      }
      return finish(new THREE.DataTexture(px, size, 1, THREE.RGBAFormat), { srgb: true, repeat: false, mipmaps: false });
    });
  }

  /**
   * canvas(drawFn(ctx2d, w, h), w, h, {key, srgb, repeat, anisotropy}) -> CanvasTexture.
   * Pass `key` to cache. Colour content: srgb:true (default). Masks/data: srgb:false.
   */
  function canvas(drawFn, w = 1024, h = 1024, { key = null, srgb = true, repeat = false, anisotropy = 1 } = {}) {
    const make = () => {
      const cv = document.createElement("canvas");
      cv.width = w;
      cv.height = h;
      const c2 = cv.getContext("2d");
      drawFn(c2, w, h);
      return finish(new THREE.CanvasTexture(cv), { srgb, repeat, anisotropy });
    };
    return key ? memo(`cv|${key}|${w}|${h}`, make) : make();
  }

  /**
   * await textPlane(str, {fontFamily, fontWeight, fontStyle, sizePx, color, height, lineHeight, align, padding})
   *   -> {mesh, aspect, texture, width, height}
   * A plane `height` world units tall (default 1) x height*aspect wide, text in `color` on transparent.
   * The family must be declared somewhere in index.html's CSS so HyperFrames injects its @font-face.
   */
  async function textPlane(str, opts = {}) {
    const {
      fontFamily = "Playfair Display", fontWeight = 400, fontStyle = "normal", sizePx = 160, color = COLORS.ivory,
      height = 1, lineHeight = 1.12, align = "center", padding = 0.3,
    } = opts;
    const font = `${fontStyle} ${fontWeight} ${sizePx}px "${fontFamily}"`;
    try {
      if (document.fonts && document.fonts.load) await document.fonts.load(font, str);
    } catch (e) {
      console.warn("[afrique] font load failed for", font, e);
    }
    const lines = String(str).split("\n");
    const probe = document.createElement("canvas").getContext("2d");
    probe.font = font;
    const pad = Math.ceil(sizePx * padding);
    const widths = lines.map((l) => probe.measureText(l).width);
    const w = Math.ceil(Math.max(...widths) + pad * 2);
    const lh = sizePx * lineHeight;
    const h = Math.ceil(lh * lines.length + pad * 2);
    const texture = canvas((c2) => {
      c2.font = font;
      c2.fillStyle = color;
      c2.textBaseline = "alphabetic";
      lines.forEach((l, i) => {
        const x = align === "left" ? pad : align === "right" ? w - pad - widths[i] : (w - widths[i]) / 2;
        c2.fillText(l, x, pad + lh * i + sizePx * 0.86);
      });
    }, w, h, { anisotropy: 4 });
    const aspect = w / h;
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(height * aspect, height),
      new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
    );
    return { mesh, aspect, texture, width: w, height: h };
  }

  return { fbmHeight, fromHeight, colorize, gradientMap, canvas, textPlane };
}

/* -----------------------------------------------------------------------------
 *  4. PBR material library (real-ish values, procedural maps, shared textures)
 * -------------------------------------------------------------------------- */
function makeMat(tex) {
  /** Clone a cached texture so THIS material can have its own repeat (GPU data stays shared). */
  function rep(t, repeat) {
    if (!t) return t;
    const r = Array.isArray(repeat) ? repeat : [repeat, repeat];
    const c = t.clone();
    c.repeat.set(r[0], r[1]);
    c.needsUpdate = true;
    return c;
  }
  /**
   * Every texture fetch costs in software GL, so each material only wires the maps that show:
   *   map (colour, AO baked in) · normalMap · roughnessMap (glossy materials only) · aoMap (only with {ao:true}).
   */
  function std(params, maps, repeat, { normalScale = 1, rough = false, ao = false } = {}) {
    const m = new THREE.MeshStandardMaterial(params);
    if (maps.map) m.map = rep(maps.map, repeat);
    if (maps.normalMap) m.normalMap = rep(maps.normalMap, repeat);
    if (maps.ormMap && (rough || ao)) {
      const o = rep(maps.ormMap, repeat);
      if (rough) m.roughnessMap = o;
      if (ao) m.aoMap = o;
    }
    if (maps.metalnessMap) m.metalnessMap = rep(maps.metalnessMap, repeat);
    m.normalScale.set(normalScale, normalScale);
    return m;
  }

  return {
    /** Gold leaf: metal, slightly wrinkled. roughness 0.42 keeps highlights from streaking white under a low sun. */
    gold({ color = "#F0BC5A", roughness = 0.42, wrinkle = 0.35, repeat = 2, ao = false } = {}) {
      const h = tex.fbmHeight({ size: 512, scale: 6, octaves: 5, seed: 11, warp: 0.08 });
      const maps = tex.fromHeight(h, { normalStrength: 1.2, roughness: [1, 0.8], ao: 0.25 });
      return std({ color, metalness: 1, roughness }, maps, repeat, { normalScale: wrinkle, rough: true, ao });
    },
    /** Cast bronze. patina 0..1 grows verdigris (matte, non-metal) in the cavities. */
    bronze({ color = "#9C6B3A", roughness = 0.5, patina = 0, repeat = 2, ao = false } = {}) {
      const p = Math.round(clamp(patina) * 10) / 10;
      const h = tex.fbmHeight({ size: 512, scale: 5, octaves: 6, seed: 23, warp: 0.05 });
      const maps = { ...tex.fromHeight(h, { normalStrength: 1.6, roughness: [1, 0.72], ao: 0.6 }) };
      const params = { color, metalness: 1, roughness: roughness * 1.2 };
      if (p > 0) {
        const colTex = memo(`bronzeCol|${color}|${p}`, () => {
          const base = srgb01(color), ver = srgb01("#6F9A8B"), dark = srgb01("#3B5A52");
          const cut = 0.25 + p * 0.5;
          const n = h.size, px = new Uint8Array(n * n * 4), mt = new Uint8Array(n * n * 4);
          const v2 = tex.fbmHeight({ size: 512, scale: 9, octaves: 4, seed: 77 }).data;
          for (let i = 0; i < n * n; i++) {
            const k = ease.smoothstep(cut, cut - 0.22, h.data[i] + (v2[i] - 0.5) * 0.25) * Math.min(1, p * 1.6);
            for (let c = 0; c < 3; c++) {
              const pv = dark[c] + (ver[c] - dark[c]) * v2[i];
              px[i * 4 + c] = Math.round((base[c] + (pv - base[c]) * k) * 255);
            }
            px[i * 4 + 3] = 255;
            mt[i * 4] = 255; mt[i * 4 + 1] = 255; mt[i * 4 + 2] = Math.round((1 - k) * 255); mt[i * 4 + 3] = 255;
          }
          const map = new THREE.DataTexture(px, n, n, THREE.RGBAFormat);
          map.colorSpace = THREE.SRGBColorSpace;
          const metalnessMap = new THREE.DataTexture(mt, n, n, THREE.RGBAFormat);
          for (const t of [map, metalnessMap]) {
            t.wrapS = t.wrapT = THREE.RepeatWrapping;
            t.minFilter = THREE.LinearMipmapLinearFilter;
            t.magFilter = THREE.LinearFilter;
            t.generateMipmaps = true;
            t.needsUpdate = true;
          }
          return { map, metalnessMap };
        });
        maps.map = colTex.map;
        maps.metalnessMap = colTex.metalnessMap;
        params.color = "#FFFFFF";
      }
      return std(params, maps, repeat, { normalScale: 0.6, rough: true, ao });
    },
    /** Polished ebony: near-black dielectric with a fine stretched grain. */
    ebony({ color = "#FFFFFF", roughness = 0.42, repeat = 2, ao = false } = {}) {
      const h = tex.fbmHeight({ size: 512, scale: [3, 28], octaves: 4, seed: 31, warp: 0.03 });
      const maps = { ...tex.fromHeight(h, { normalStrength: 0.8, roughness: [1, 0.75], ao: 0.3 }) };
      maps.map = tex.colorize(h, ["#0E0A08", "#1C1512", "#2A1E18"]);
      return std({ color, metalness: 0, roughness }, maps, repeat, { normalScale: 0.5, rough: true, ao });
    },
    /** Fired terracotta: matte, slightly pitted. */
    terracotta({ color = "#B5552F", roughness = 0.9, repeat = 2, ao = false } = {}) {
      const h = tex.fbmHeight({ size: 512, scale: 8, octaves: 5, seed: 41 });
      const maps = { ...tex.fromHeight(h, { normalStrength: 1.4, roughness: [1, 0.85], ao: 0.5 }) };
      maps.map = tex.colorize(h, ["#D9D0CC", "#FFFFFF"], { ao: 0.6, jitter: 0.3, seed: 4 });
      return std({ color, metalness: 0, roughness }, maps, repeat, { normalScale: 0.7, ao });
    },
    /** Laterite ground (red earth). Carries its own colour map (AO baked in); tint it with `color`. */
    laterite({ color = "#FFFFFF", roughness = 0.95, repeat = 8, stops = null, anisotropy = 1, ao = false } = {}) {
      const h = tex.fbmHeight({ size: 1024, scale: 6, octaves: 6, seed: 53, warp: 0.12 });
      const maps = { ...tex.fromHeight(h, { normalStrength: 1.6, roughness: [1, 0.85], ao: 0.7, anisotropy }) };
      maps.map = tex.colorize(h, stops || [[0, "#5A2412"], [0.35, "#84371A"], [0.65, "#A64B22"], [1, "#C8773F"]], { jitter: 0.4, seed: 3, ao: 0.45, anisotropy });
      return std({ color, metalness: 0, roughness }, maps, repeat, { normalScale: 0.7, ao });
    },
    /** Raw clay / banco wall: pale, matte, soft relief. */
    clay({ color = "#C49A72", roughness = 0.92, repeat = 2, ao = false } = {}) {
      const h = tex.fbmHeight({ size: 512, scale: 7, octaves: 4, seed: 61, warp: 0.1 });
      const maps = { ...tex.fromHeight(h, { normalStrength: 1.0, roughness: [1, 0.9], ao: 0.4 }) };
      maps.map = tex.colorize(h, ["#DCD3CD", "#FFFFFF"], { ao: 0.5, jitter: 0.3, seed: 6 });
      return std({ color, metalness: 0, roughness }, maps, repeat, { normalScale: 0.6, ao });
    },
    /**
     * Water: dark glossy dielectric reflecting the environment. material.userData.setTime(t) scrolls the ripples
     * (pure function of t). Needs scene.environment (ctx.envFromSky) to look like water.
     */
    water({ color = "#0E2A30", roughness = 0.08, repeat = 6, flow = [0.02, 0.012], ripple = 0.35 } = {}) {
      const h = tex.fbmHeight({ size: 512, scale: 5, octaves: 4, seed: 71, warp: 0.2 });
      const maps = tex.fromHeight(h, { normalStrength: 1.2, roughness: [1, 1], ao: 0 });
      const m = new THREE.MeshStandardMaterial({ color, metalness: 0, roughness });
      m.normalMap = rep(maps.normalMap, repeat);
      m.normalScale.set(ripple, ripple);
      m.userData.setTime = (t) => { m.normalMap.offset.set(flow[0] * t, flow[1] * t); };
      return m;
    },
    /** Petal / leaf: thin, double-sided, a touch of self-colour to fake translucency. */
    petal({ color = "#D9482B", roughness = 0.6, glow = 0.12, repeat = 1 } = {}) {
      const h = tex.fbmHeight({ size: 512, scale: [14, 2], octaves: 4, seed: 83, ridged: true });
      const maps = tex.fromHeight(h, { normalStrength: 0.8, roughness: [1, 0.85], ao: 0.2 });
      const m = std({ color, metalness: 0, roughness, side: THREE.DoubleSide }, maps, repeat, { normalScale: 0.4 });
      m.emissive = toColor(color);
      m.emissiveIntensity = glow;
      return m;
    },
    /** Bark: deep vertical ridges, fully rough. Carries its own colour map; tint it with `color`. */
    bark({ color = "#FFFFFF", roughness = 1, repeat = [2, 1], ao = false } = {}) {
      const h = tex.fbmHeight({ size: 512, scale: [10, 2], octaves: 5, seed: 97, ridged: true, warp: 0.06 });
      const maps = { ...tex.fromHeight(h, { normalStrength: 3, roughness: [1, 0.9], ao: 0.9 }) };
      maps.map = tex.colorize(h, [[0, "#1E140E"], [0.5, "#4A3324"], [1, "#7A5A40"]], { jitter: 0.2, seed: 9, ao: 0.8 });
      return std({ color, metalness: 0, roughness }, maps, repeat, { normalScale: 1, ao });
    },
  };
}

/* -----------------------------------------------------------------------------
 *  5. Sky, environments, lights
 * -------------------------------------------------------------------------- */
const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
  gl_Position = p.xyww; // always at the far plane, centred on the camera
}`;
const SKY_FRAG = /* glsl */ `
uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uBottom;
uniform vec3 uSunDir; uniform vec3 uSunColor;
uniform float uSunSize; uniform float uSunGlow; uniform float uSunIntensity; uniform float uExponent; uniform float uEnv;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = h >= 0.0 ? mix(uHorizon, uTop, pow(clamp(h, 0.0, 1.0), uExponent))
                      : mix(uHorizon, uBottom, pow(clamp(-h * 4.0, 0.0, 1.0), 0.6));
  float c = clamp(dot(d, uSunDir), -1.0, 1.0);
  float ang = acos(c);
  float disc = 1.0 - smoothstep(uSunSize * 0.82, uSunSize * 1.18, ang);
  float halo = exp(-ang * ang / (2.0 * 0.11 * 0.11)) * 0.9 + pow(max(c, 0.0), 5.0) * 0.22;
  col += uSunColor * (disc * uSunIntensity * mix(1.0, 0.08, uEnv) + halo * uSunGlow);
  gl_FragColor = vec4(col, 1.0);
}`;

function makeSkyMesh(p) {
  const mat = new THREE.ShaderMaterial({
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: true,
    fog: false,
    toneMapped: false,
    uniforms: {
      uTop: { value: toColor(p.top) },
      uHorizon: { value: toColor(p.horizon) },
      uBottom: { value: toColor(p.bottom) },
      uSunDir: { value: v3(p.sunDir).normalize() },
      uSunColor: { value: toColor(p.sunColor) },
      uSunSize: { value: p.sunSize },
      uSunGlow: { value: p.sunGlow },
      uSunIntensity: { value: p.sunIntensity },
      uExponent: { value: p.exponent },
      uEnv: { value: p.env ? 1 : 0 },
    },
  });
  const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 5), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1000; // opaque, drawn last: only the pixels nothing else covered are shaded
  mesh.name = "sky";
  return mesh;
}

/* -----------------------------------------------------------------------------
 *  6. Camera fly (keyframes -> smooth deterministic camera)
 * -------------------------------------------------------------------------- */
const _flyCache = new WeakMap();
function prepKeys(keys) {
  let k = _flyCache.get(keys);
  if (k) return k;
  const sorted = keys.slice().sort((a, b) => a.t - b.t);
  let fov = 35, roll = 0;
  k = sorted.map((s) => {
    if (s.fov != null) fov = s.fov;
    if (s.roll != null) roll = s.roll;
    const easeFn = typeof s.ease === "string" ? ease[s.ease] : s.ease;
    return { t: s.t, v: [...s.pos, ...s.target, fov, roll], ease: easeFn || null };
  });
  const n = k.length;
  for (let i = 0; i < n; i++) {
    const a = k[Math.max(0, i - 1)], b = k[Math.min(n - 1, i + 1)];
    const dt = b.t - a.t || 1;
    k[i].m = k[i].v.map((_, j) => (b.v[j] - a.v[j]) / dt); // per-second tangent
  }
  _flyCache.set(keys, k);
  return k;
}
const _flyOut = new Float64Array(8);
const _vT = new THREE.Vector3();
const _vF = new THREE.Vector3();

/**
 * fly(camera, keyframes, t, {drift, driftFreq, seed, extrapolate})
 *   keyframes: [{t, pos:[x,y,z], target:[x,y,z], fov?, roll?, ease?}]  (t = scene-local seconds)
 */
export function fly(camera, keys, t, { drift = 0, driftFreq = 0.22, seed = 7, extrapolate = true } = {}) {
  const k = prepKeys(keys);
  const n = k.length;
  const out = _flyOut;
  const first = k[0], last = k[n - 1];
  if (n === 1 || t <= first.t) {
    const dt = n > 1 && extrapolate && !k[1].ease ? t - first.t : 0;
    for (let j = 0; j < 8; j++) out[j] = first.v[j] + first.m[j] * dt;
  } else if (t >= last.t) {
    const dt = extrapolate && !last.ease ? t - last.t : 0;
    for (let j = 0; j < 8; j++) out[j] = last.v[j] + last.m[j] * dt;
  } else {
    let i = 0;
    while (i < n - 2 && t >= k[i + 1].t) i++;
    const a = k[i], b = k[i + 1];
    const span = b.t - a.t || 1e-9;
    let s = (t - a.t) / span;
    if (b.ease) s = b.ease(s);
    const s2 = s * s, s3 = s2 * s;
    const h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = -2 * s3 + 3 * s2, h11 = s3 - s2;
    for (let j = 0; j < 8; j++) out[j] = h00 * a.v[j] + h10 * span * a.m[j] + h01 * b.v[j] + h11 * span * b.m[j];
  }
  let px = out[0], py = out[1], pz = out[2], tx = out[3], ty = out[4], tz = out[5];
  if (drift > 0) {
    const f = t * driftFreq, s = seed * 13.37;
    px += drift * noise.simplex2(f, s);
    py += drift * 0.7 * noise.simplex2(f, s + 31.7);
    pz += drift * 0.6 * noise.simplex2(f, s + 63.1);
    tx += drift * 0.5 * noise.simplex2(f * 1.3, s + 97.3);
    ty += drift * 0.5 * noise.simplex2(f * 1.3, s + 131.9);
  }
  camera.position.set(px, py, pz);
  camera.up.set(0, 1, 0);
  if (out[7] !== 0) {
    _vF.set(tx - px, ty - py, tz - pz).normalize();
    camera.up.applyAxisAngle(_vF, (out[7] * Math.PI) / 180);
  }
  camera.lookAt(_vT.set(tx, ty, tz));
  if (camera.isPerspectiveCamera) {
    camera.fov = out[6];
    camera.updateProjectionMatrix();
  }
  camera.updateMatrixWorld();
  return camera;
}

/* -----------------------------------------------------------------------------
 *  7. Post pipeline: scene target -> (DOF) -> (bloom) -> ACES + grade + vignette + grain
 *     and the transition mixer.
 * -------------------------------------------------------------------------- */
const FS_VERT = /* glsl */ `
precision highp float;
in vec3 position;
out vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const GLSL_VIEWZ = /* glsl */ `
uniform vec4 uCam; // near, far, isOrtho, _
float viewZ(float d) {
  if (uCam.z > 0.5) return mix(uCam.x, uCam.y, d);
  float z = d * 2.0 - 1.0;
  return 2.0 * uCam.x * uCam.y / (uCam.y + uCam.x - z * (uCam.y - uCam.x));
}
uniform vec3 uDof; // focus, range, falloff
float cocOf(float z) { return clamp((abs(z - uDof.x) - uDof.y) / uDof.z, 0.0, 1.0); }`;

const BLUR_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tMap; uniform vec2 uDir;
in vec2 vUv; out vec4 o;
void main() {
  vec4 c = texture(tMap, vUv) * 0.2270270270;
  c += (texture(tMap, vUv + uDir * 1.3846153846) + texture(tMap, vUv - uDir * 1.3846153846)) * 0.3162162162;
  c += (texture(tMap, vUv + uDir * 3.2307692308) + texture(tMap, vUv - uDir * 3.2307692308)) * 0.0702702703;
  o = c;
}`;

const COPY_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tMap;
in vec2 vUv; out vec4 o;
void main() { o = texture(tMap, vUv); }`;

const DOFDOWN_FRAG = /* glsl */ `
precision highp float;
precision highp sampler2D;
uniform sampler2D tScene; uniform sampler2D tDepth; uniform vec2 uTexel;
${GLSL_VIEWZ}
in vec2 vUv; out vec4 o;
void main() {
  vec4 acc = vec4(0.0);
  for (int i = 0; i < 4; i++) {
    vec2 uv = vUv + uTexel * vec2(i == 0 || i == 2 ? -0.5 : 0.5, i < 2 ? -0.5 : 0.5);
    vec3 c = min(texture(tScene, uv).rgb, vec3(24.0));
    c = mix(c, vec3(0.0), isnan(c));
    float k = cocOf(viewZ(texture(tDepth, uv).r));
    acc += vec4(c * k, k);
  }
  o = acc * 0.25; // colour premultiplied by its own blur amount: sharp pixels never leak into the blur
}`;

const NEARCOC_FRAG = /* glsl */ `
precision highp float;
precision highp sampler2D;
uniform sampler2D tDepth; uniform vec2 uTexel;
${GLSL_VIEWZ}
in vec2 vUv; out vec4 o;
void main() {
  float k = 0.0;
  for (int i = 0; i < 4; i++) {
    vec2 uv = vUv + uTexel * vec2(i == 0 || i == 2 ? -1.0 : 1.0, i < 2 ? -1.0 : 1.0);
    float z = viewZ(texture(tDepth, uv).r);
    k = max(k, z < uDof.x ? cocOf(z) : 0.0);
  }
  o = vec4(k, k, k, 1.0);
}`;

const BRIGHT_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tScene; uniform vec2 uTexel; uniform float uThreshold; uniform float uExposure; uniform vec3 uTint;
in vec2 vUv; out vec4 o;
void main() {
  vec3 c = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    vec3 s = texture(tScene, vUv + uTexel * vec2(i == 0 || i == 2 ? -1.0 : 1.0, i < 2 ? -1.0 : 1.0)).rgb;
    s = mix(s, vec3(0.0), isnan(s));
    c += clamp(s, 0.0, 48.0);
  }
  c *= 0.25 * uExposure * uTint;
  float l = max(c.r, max(c.g, c.b));
  o = vec4(c * (max(l - uThreshold, 0.0) / max(l, 1e-4)), 1.0);
}`;

const GRADE_FRAG = /* glsl */ `
precision highp float;
precision highp sampler2D;
uniform sampler2D tScene; uniform sampler2D tDepth; uniform sampler2D tDof; uniform sampler2D tNear;
uniform sampler2D tBloomA; uniform sampler2D tBloomB;
uniform float uDofOn; uniform float uBloom;
uniform float uExposure; uniform float uContrast; uniform float uSaturation; uniform float uVignette;
uniform float uGrain; uniform float uFrame; uniform float uFade;
uniform vec3 uTint; uniform vec3 uFadeColor;
#ifdef WARP
uniform vec4 uWarp;     // haze amplitude (UV), haze frequency (rad per UV), haze phase (rad), smear length (UV)
uniform vec2 uWarpBand; // y0, y1 (UV, 0 = bottom of the frame)
#endif
${GLSL_VIEWZ}
in vec2 vUv; out vec4 o;

vec3 RRTAndODTFit(vec3 v) {
  vec3 a = v * (v + 0.0245786) - 0.000090537;
  vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;
  return a / b;
}
vec3 aces(vec3 color) { // identical to THREE.ACESFilmicToneMapping (exposure 1)
  const mat3 ACESInputMat = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
  const mat3 ACESOutputMat = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
  color *= 1.0 / 0.6;
  color = ACESInputMat * color;
  color = RRTAndODTFit(color);
  color = ACESOutputMat * color;
  return clamp(color, 0.0, 1.0);
}
vec3 toSRGB(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
uint hash(uint x) { x ^= x >> 16; x *= 0x7feb352dU; x ^= x >> 15; x *= 0x846ca68bU; x ^= x >> 16; return x; }
float rnd(uvec2 p, uint f) { return float(hash(p.x + hash(p.y + hash(f))) >> 8) * (1.0 / 16777216.0); }

vec3 sceneAt(vec2 uv) { // linear scene colour, depth of field applied
  vec3 c = texture(tScene, uv).rgb;
  c = mix(c, vec3(0.0), isnan(c));
  c = clamp(c, 0.0, 64.0);
  if (uDofOn > 0.5) {
    float coc = cocOf(viewZ(texture(tDepth, uv).r));
    vec4 d = texture(tDof, uv);
    float f = max(coc, texture(tNear, uv).r);
    f = f * f * (3.0 - 2.0 * f);
    if (d.a > 0.002) c = mix(c, d.rgb / d.a, f);
  }
  return c;
}

void main() {
  vec2 uv = vUv;
#ifdef WARP
  if (uWarp.x != 0.0) { // heat haze: horizontal sine shift inside a soft vertical band
    float e = max(1e-4, 0.25 * (uWarpBand.y - uWarpBand.x));
    float m = smoothstep(uWarpBand.x, uWarpBand.x + e, vUv.y) * (1.0 - smoothstep(uWarpBand.y - e, uWarpBand.y, vUv.y));
    float a = vUv.y * uWarp.y + uWarp.z;
    uv.x += uWarp.x * m * (sin(a) + 0.35 * sin(a * 2.31 + vUv.x * 19.0 - uWarp.z * 0.63)) / 1.35;
  }
  vec3 c;
  if (uWarp.w > 0.0) { // whip smear: 5 taps along y, jittered per pixel so the taps read as blur, not as ghosts
    float j = rnd(uvec2(gl_FragCoord.xy) + uvec2(29u, 53u), uint(uFrame) + 31u) - 0.5;
    float f = 0.0; // depth-of-field amount, read once at the centre tap (keeps the smear at 5-10 fetches)
    if (uDofOn > 0.5) {
      f = max(cocOf(viewZ(texture(tDepth, uv).r)), texture(tNear, uv).r);
      f = f * f * (3.0 - 2.0 * f);
    }
    c = vec3(0.0);
    for (int i = 0; i < 5; i++) {
      vec2 p = uv + vec2(0.0, (float(i) - 2.0 + j) * 0.25 * uWarp.w);
      vec3 s = texture(tScene, p).rgb;
      s = clamp(mix(s, vec3(0.0), isnan(s)), 0.0, 64.0);
      if (f > 0.004) {
        vec4 d = texture(tDof, p);
        if (d.a > 0.002) s = mix(s, d.rgb / d.a, f);
      }
      c += s;
    }
    c *= 0.2;
  } else {
    c = sceneAt(uv);
  }
#else
  vec3 c = sceneAt(uv);
#endif
  c *= uTint * uExposure;
  if (uBloom > 0.0) c += uBloom * (texture(tBloomA, uv).rgb * 0.55 + texture(tBloomB, uv).rgb * 0.45);
  c = toSRGB(aces(c));
  c = (c - 0.5) * uContrast + 0.5;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, uSaturation);
  vec2 q = vUv - 0.5;
  c *= 1.0 - uVignette * smoothstep(0.12, 1.0, dot(q, q) * 2.0);
  c = mix(c, uFadeColor, uFade);
  c = clamp(c, 0.0, 1.0);
  uvec2 px = uvec2(gl_FragCoord.xy);
  uint fr = uint(uFrame);
  float n = rnd(px, fr) + rnd(px + uvec2(113u, 71u), fr + 7u) - 1.0; // triangular, -1..1
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  c += n * uGrain * mix(0.55, 1.0, 1.0 - abs(2.0 * lum - 1.0));
  o = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

const TRANSITION_TYPES = { dissolve: 0, flood: 1, iris: 2, wipe: 3, ink: 4 };
const TRANS_FRAG = /* glsl */ `
precision highp float;
precision highp sampler2D;
uniform sampler2D tA; uniform sampler2D tB; uniform sampler2D tNoise;
uniform int uType; uniform float uP; uniform float uSoft; uniform float uAngle; uniform float uSeed;
uniform float uNoise; uniform float uScale; uniform float uEdge; uniform float uAspect; uniform float uBand;
uniform vec2 uCenter; uniform vec3 uColor;
in vec2 vUv; out vec4 o;
void main() {
  vec3 a = texture(tA, vUv).rgb, b = texture(tB, vUv).rgb;
  vec3 c;
  vec2 q = vec2((vUv.x - 0.5) * uAspect, vUv.y - 0.5);          // aspect-corrected, frame height = 1
  vec2 cc = vec2((uCenter.x - 0.5) * uAspect, uCenter.y - 0.5);
  float maxR = length(abs(cc) + vec2(uAspect * 0.5, 0.5));       // distance to the farthest corner
  float nz = texture(tNoise, q * uScale * 0.25 + vec2(uSeed * 0.37, uSeed * 0.71)).r; // tileable fbm, 0..1
  vec2 dir = vec2(cos(uAngle), sin(uAngle));
  float ext = abs(dir.x) * uAspect * 0.5 + abs(dir.y) * 0.5;
  float s = (dot(q, dir) + ext) / (2.0 * ext) + (nz - 0.5) * uNoise;      // 0..1 along the sweep
  float lo = -uSoft - uNoise * 0.5, hi = 1.0 + uSoft + uNoise * 0.5;
  if (uType == 0) {                                                         // dissolve
    c = mix(a, b, uP);
  } else if (uType == 1) {                                                  // flood: a colour band, then B
    float f1 = mix(lo, hi + uBand, uP);
    float f2 = f1 - uBand;
    float m1 = 1.0 - smoothstep(f1 - uSoft, f1 + uSoft, s);
    float m2 = 1.0 - smoothstep(f2 - uSoft, f2 + uSoft, s);
    c = mix(mix(a, uColor, m1), b, m2);
  } else if (uType == 2) {                                                  // iris
    float d = length(q - cc) / maxR + (nz - 0.5) * uNoise;
    float r = mix(lo, hi, uP);
    float m = 1.0 - smoothstep(r - uSoft, r + uSoft, d);
    c = mix(a, b, m);
    c = mix(c, uColor, m * (1.0 - m) * 4.0 * uEdge);
  } else if (uType == 3) {                                                  // wipe
    float f = mix(lo, hi, uP);
    float m = 1.0 - smoothstep(f - uSoft, f + uSoft, s);
    c = mix(a, b, m);
    c = mix(c, uColor, m * (1.0 - m) * 4.0 * uEdge);
  } else {                                                                  // ink
    float field = mix(nz, length(q - cc) / maxR, 0.45);
    float th = mix(0.1 - uSoft, 0.92 + uSoft, uP);
    float m = 1.0 - smoothstep(th - uSoft, th + uSoft, field);
    m = max(m * smoothstep(0.0, 0.03, uP), smoothstep(0.97, 1.0, uP));
    c = mix(a, b, m);
    c = mix(c, uColor, m * (1.0 - m) * 4.0 * uEdge);
  }
  o = vec4(c, 1.0);
}`;

export const LOOK_DEFAULTS = Object.freeze({
  exposure: 1,
  contrast: 1,
  saturation: 1,
  tint: [1, 1, 1],
  vignette: 0.22,
  grain: 0.035,
  fade: 0,
  fadeColor: COLORS.black,
  bloom: Object.freeze({ strength: 0, threshold: 1 }),
  dof: null, // {focus, range, maxBlur, falloff?}
  warp: null, // {haze, hazeFreq, hazeSpeed, band:[y0,y1], smear}
});

function detectHalfFloatTarget(renderer) {
  const gl = renderer.getContext();
  if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) return false;
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 4, 4, 0, gl.RGBA, gl.HALF_FLOAT, null);
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.bindTexture(gl.TEXTURE_2D, null);
  gl.deleteFramebuffer(fb);
  gl.deleteTexture(tex);
  renderer.resetState();
  return ok;
}

function makePost(renderer, opts) {
  const hdrType = detectHalfFloatTarget(renderer) ? THREE.HalfFloatType : THREE.UnsignedByteType;
  let msaa = opts.msaa;

  const tri = new THREE.BufferGeometry();
  tri.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const fsMesh = new THREE.Mesh(tri, null);
  fsMesh.frustumCulled = false;
  const fsScene = new THREE.Scene();
  fsScene.add(fsMesh);
  const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const pass = (fragmentShader, uniforms) =>
    new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: FS_VERT, fragmentShader, uniforms,
      depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    });
  const camU = () => ({ uCam: { value: new THREE.Vector4(0.1, 100, 0, 0) }, uDof: { value: new THREE.Vector3(10, 2, 4) } });

  const mBlur = pass(BLUR_FRAG, { tMap: { value: null }, uDir: { value: new THREE.Vector2() } });
  const mCopy = pass(COPY_FRAG, { tMap: { value: null } });
  const mDofDown = pass(DOFDOWN_FRAG, { tScene: { value: null }, tDepth: { value: null }, uTexel: { value: new THREE.Vector2(1 / W, 1 / H) }, ...camU() });
  const mNear = pass(NEARCOC_FRAG, { tDepth: { value: null }, uTexel: { value: new THREE.Vector2(1 / W, 1 / H) }, ...camU() });
  const mBright = pass(BRIGHT_FRAG, {
    tScene: { value: null }, uTexel: { value: new THREE.Vector2(1 / W, 1 / H) }, uThreshold: { value: 1 },
    uExposure: { value: 1 }, uTint: { value: new THREE.Vector3(1, 1, 1) },
  });
  const gradeU = {
    tScene: { value: null }, tDepth: { value: null }, tDof: { value: null }, tNear: { value: null },
    tBloomA: { value: null }, tBloomB: { value: null },
    uDofOn: { value: 0 }, uBloom: { value: 0 }, uExposure: { value: 1 }, uContrast: { value: 1 }, uSaturation: { value: 1 },
    uVignette: { value: 0.22 }, uGrain: { value: 0.035 }, uFrame: { value: 0 }, uFade: { value: 0 },
    uTint: { value: new THREE.Vector3(1, 1, 1) }, uFadeColor: { value: new THREE.Vector3(0, 0, 0) },
    uWarp: { value: new THREE.Vector4(0, 0, 0, 0) }, uWarpBand: { value: new THREE.Vector2(-1, 2) }, ...camU(),
  };
  const mGrade = pass(GRADE_FRAG, gradeU);
  // same shader + look.warp (heat haze / vertical smear); a separate program so a look without warp pays nothing
  const mGradeWarp = pass(GRADE_FRAG, gradeU);
  mGradeWarp.defines = { WARP: 1 };
  // one tileable fbm tile (R32F, bilinear) feeds every organic transition edge: 1 fetch instead of a procedural fbm
  const nz = opts.tex.fbmHeight({ size: 512, scale: 4, octaves: 6, seed: 4242 });
  const noiseTex = new THREE.DataTexture(nz.data, nz.size, nz.size, THREE.RedFormat, THREE.FloatType);
  noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping;
  noiseTex.minFilter = noiseTex.magFilter = THREE.LinearFilter;
  noiseTex.needsUpdate = true;
  const mTrans = pass(TRANS_FRAG, {
    tA: { value: null }, tB: { value: null }, tNoise: { value: noiseTex }, uType: { value: 0 }, uP: { value: 0 },
    uSoft: { value: 0.05 }, uAngle: { value: 0 }, uSeed: { value: 1 }, uNoise: { value: 0 }, uScale: { value: 3 },
    uEdge: { value: 0 }, uBand: { value: 0.35 }, uAspect: { value: W / H }, uCenter: { value: new THREE.Vector2(0.5, 0.5) },
    uColor: { value: new THREE.Vector3(0, 0, 0) },
  });

  const rtOpts = (type) => ({
    type, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
    depthBuffer: false, stencilBuffer: false, generateMipmaps: false,
  });
  function makeSceneRT() {
    const rt = new THREE.WebGLRenderTarget(W, H, { ...rtOpts(hdrType), depthBuffer: true, samples: msaa });
    rt.depthTexture = new THREE.DepthTexture(W, H);
    rt.depthTexture.minFilter = rt.depthTexture.magFilter = THREE.NearestFilter;
    rt.resolveDepthBuffer = false; // switched on per frame only when DOF needs the depth
    return rt;
  }
  let sceneRT = [makeSceneRT(), null]; // the second one is created on the first transition
  const getSceneRT = (i) => sceneRT[i] || (sceneRT[i] = makeSceneRT());
  const h2 = [W / 2, H / 2], h4 = [W / 4, H / 4], h8 = [W / 8, H / 8];
  const lazy = (factory) => { let v = null; return () => v || (v = factory()); };
  const dofRT = lazy(() => [new THREE.WebGLRenderTarget(h2[0], h2[1], rtOpts(hdrType)), new THREE.WebGLRenderTarget(h2[0], h2[1], rtOpts(hdrType))]);
  const nearRT = lazy(() => [new THREE.WebGLRenderTarget(h4[0], h4[1], rtOpts(THREE.UnsignedByteType)), new THREE.WebGLRenderTarget(h4[0], h4[1], rtOpts(THREE.UnsignedByteType))]);
  const bloomRT = lazy(() => [
    new THREE.WebGLRenderTarget(h4[0], h4[1], rtOpts(hdrType)), new THREE.WebGLRenderTarget(h4[0], h4[1], rtOpts(hdrType)),
    new THREE.WebGLRenderTarget(h8[0], h8[1], rtOpts(hdrType)), new THREE.WebGLRenderTarget(h8[0], h8[1], rtOpts(hdrType)),
  ]);
  const ldrRT = lazy(() => [new THREE.WebGLRenderTarget(W, H, rtOpts(THREE.UnsignedByteType)), new THREE.WebGLRenderTarget(W, H, rtOpts(THREE.UnsignedByteType))]);
  const tinyRT = new THREE.WebGLRenderTarget(1, 1, rtOpts(THREE.UnsignedByteType));
  const px4 = new Uint8Array(4);

  function draw(material, target) {
    fsMesh.material = material;
    renderer.setRenderTarget(target);
    renderer.render(fsScene, fsCam);
  }
  function blur(src, tmp, dst, texelX, texelY, spacing) {
    mBlur.uniforms.tMap.value = src.texture;
    mBlur.uniforms.uDir.value.set(texelX * spacing, 0);
    draw(mBlur, tmp);
    mBlur.uniforms.tMap.value = tmp.texture;
    mBlur.uniforms.uDir.value.set(0, texelY * spacing);
    draw(mBlur, dst);
  }

  /** Render a scene instance into scene target `slot` (linear HDR). */
  function renderScene(inst, slot, needDepth) {
    const rt = getSceneRT(slot);
    rt.resolveDepthBuffer = !!needDepth;
    renderer.shadowMap.type = inst.shadows === "soft" ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    const prevAuto = renderer.autoClear;
    renderer.autoClear = true;
    renderer.setRenderTarget(rt);
    renderer.render(inst.scene, inst.camera);
    renderer.autoClear = prevAuto;
    return rt;
  }

  /** Grade scene target `slot` with `look` into `target` (null = canvas). `time` = global seconds (drives look.warp). */
  function grade(slot, camera, look, frame, target, time = frame / FPS) {
    const rt = getSceneRT(slot);
    const dofOn = !!(look.dof && look.dof.maxBlur > 0);
    const bloomOn = look.bloom && look.bloom.strength > 0;
    const u = mGrade.uniforms;
    const cam = [camera.near, camera.far, camera.isOrthographicCamera ? 1 : 0, 0];
    renderer.autoClear = false;
    if (dofOn) {
      const d = look.dof;
      const range = Math.max(1e-3, d.range ?? 2);
      const dof = [d.focus ?? 10, range, Math.max(1e-3, d.falloff ?? range * 2)];
      const [a, b] = dofRT(), [na, nb] = nearRT();
      for (const m of [mDofDown, mNear, mGrade]) { m.uniforms.uCam.value.fromArray(cam); m.uniforms.uDof.value.fromArray(dof); }
      mDofDown.uniforms.tScene.value = rt.texture;
      mDofDown.uniforms.tDepth.value = rt.depthTexture;
      draw(mDofDown, a);
      const sp = Math.max(0.5, (d.maxBlur ?? 10) / 2 / 3.23);
      blur(a, b, a, 1 / h2[0], 1 / h2[1], sp);
      mNear.uniforms.tDepth.value = rt.depthTexture;
      draw(mNear, na);
      blur(na, nb, na, 1 / h4[0], 1 / h4[1], Math.max(0.5, sp / 2));
      u.tDepth.value = rt.depthTexture;
      u.tDof.value = a.texture;
      u.tNear.value = na.texture;
    }
    u.uDofOn.value = dofOn ? 1 : 0;
    if (bloomOn) {
      const [q1, q2, e1, e2] = bloomRT();
      const bu = mBright.uniforms;
      bu.tScene.value = rt.texture;
      bu.uThreshold.value = look.bloom.threshold ?? 1;
      bu.uExposure.value = look.exposure;
      bu.uTint.value.fromArray(look.tint);
      draw(mBright, q1);
      blur(q1, q2, q1, 1 / h4[0], 1 / h4[1], 1);
      mCopy.uniforms.tMap.value = q1.texture;
      draw(mCopy, e1);
      blur(e1, e2, e1, 1 / h8[0], 1 / h8[1], 1.5);
      u.tBloomA.value = q1.texture;
      u.tBloomB.value = e1.texture;
    }
    u.uBloom.value = bloomOn ? look.bloom.strength : 0;
    u.tScene.value = rt.texture;
    u.uExposure.value = look.exposure;
    u.uContrast.value = look.contrast;
    u.uSaturation.value = look.saturation;
    u.uVignette.value = look.vignette;
    u.uGrain.value = look.grain;
    u.uFrame.value = frame;
    u.uFade.value = look.fade;
    u.uTint.value.fromArray(look.tint);
    u.uFadeColor.value.fromArray(srgb01(look.fadeColor));
    const w = look.warp;
    const warpOn = !!w && ((w.haze || 0) !== 0 || (w.smear || 0) > 0);
    if (warpOn) {
      u.uWarp.value.set(w.haze || 0, w.hazeFreq ?? 140, time * (w.hazeSpeed ?? 5), Math.max(0, w.smear || 0));
      if (Array.isArray(w.band)) u.uWarpBand.value.set(w.band[0], w.band[1]);
      else u.uWarpBand.value.set(-1, 2); // whole frame
    }
    draw(warpOn ? mGradeWarp : mGrade, target);
    renderer.autoClear = true;
  }

  /** Mix the two graded LDR targets on the canvas. */
  function transition(tr, p) {
    const [la, lb] = ldrRT();
    const u = mTrans.uniforms;
    u.tA.value = la.texture;
    u.tB.value = lb.texture;
    u.uType.value = TRANSITION_TYPES[tr.type] ?? 0;
    u.uP.value = p;
    u.uSoft.value = tr.softness;
    u.uAngle.value = (tr.angle * Math.PI) / 180;
    u.uSeed.value = tr.seed;
    u.uNoise.value = tr.noise;
    u.uScale.value = tr.scale;
    u.uEdge.value = tr.edge;
    u.uBand.value = tr.band;
    u.uCenter.value.set(tr.center[0], tr.center[1]);
    u.uColor.value.fromArray(srgb01(tr.color));
    renderer.autoClear = false;
    draw(mTrans, null);
    renderer.autoClear = true;
  }

  /** Force the GPU (software rasteriser) to finish everything drawn into scene target `slot`. */
  function finishSceneRT(slot) {
    mCopy.uniforms.tMap.value = getSceneRT(slot).texture;
    renderer.autoClear = false;
    draw(mCopy, tinyRT);
    renderer.autoClear = true;
    renderer.readRenderTargetPixels(tinyRT, 0, 0, 1, 1, px4);
  }
  function finishCanvas() {
    renderer.setRenderTarget(null);
    const gl = renderer.getContext();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px4);
    return px4;
  }
  /** Compile every post program once (boot), so no frame pays for it later. */
  function warm() {
    renderer.autoClear = false;
    for (const m of [mCopy, mBlur, mDofDown, mNear, mBright, mGrade, mGradeWarp, mTrans]) draw(m, tinyRT);
    renderer.autoClear = true;
    renderer.readRenderTargetPixels(tinyRT, 0, 0, 1, 1, px4);
    renderer.setRenderTarget(null);
  }
  function setMSAA(n) {
    msaa = n;
    for (const rt of sceneRT) if (rt) { rt.depthTexture.dispose(); rt.dispose(); }
    sceneRT = [makeSceneRT(), null];
  }

  return {
    renderScene, grade, transition, finishSceneRT, finishCanvas, setMSAA, warm, ldrRT, getSceneRT,
    get msaa() { return msaa; },
    hdr: hdrType === THREE.HalfFloatType,
  };
}

/* -----------------------------------------------------------------------------
 *  8. ctx: everything a scene author gets
 * -------------------------------------------------------------------------- */
function makeCtx(renderer) {
  const tex = makeTex(renderer);
  const mat = makeMat(tex);
  const pmrem = new THREE.PMREMGenerator(renderer);

  /**
   * sky({top, horizon, bottom, sunDir, sunColor, sunSize, sunGlow, sunIntensity, exponent}) -> Mesh (add it to the scene)
   * Colours are scene-linear multipliers (hex strings are fine). sunDir points TOWARD the sun. sunSize in radians.
   */
  function sky(opts = {}) {
    const p = {
      top: "#2B4C7E", horizon: "#F2B880", bottom: "#3A2416", sunDir: [0.4, 0.25, -0.88], sunColor: "#FFD9A0",
      sunSize: 0.035, sunGlow: 0.6, sunIntensity: 12, exponent: 0.55, ...opts,
    };
    for (const k of ["top", "horizon", "bottom", "sunColor"]) if (p[k] && p[k].isColor) p[k] = "#" + p[k].getHexString();
    if (p.sunDir.isVector3) p.sunDir = p.sunDir.toArray();
    const mesh = makeSkyMesh(p);
    mesh.userData.sky = p;
    return mesh;
  }

  /** envFromSky(skyMesh) -> PMREM texture of that sky (sun disc dimmed: the key light already carries it). Cached. */
  function envFromSky(skyMesh) {
    const p = skyMesh.userData.sky;
    return memo("env|" + JSON.stringify(p), () => {
      const s = new THREE.Scene();
      const m = makeSkyMesh({ ...p, env: true });
      s.add(m);
      const rt = pmrem.fromScene(s, 0, 0.1, 10);
      m.geometry.dispose();
      m.material.dispose();
      return rt.texture;
    });
  }

  /** roomEnv() -> PMREM of three's RoomEnvironment (soft studio box). Cached. */
  function roomEnv() {
    return memo("env|room", () => {
      const room = new RoomEnvironment();
      const t = pmrem.fromScene(room, 0.04).texture;
      room.dispose?.();
      return t;
    });
  }

  /**
   * lightRig(scene, {center, key:{color,intensity,dir,shadow,shadowSize,shadowBox,shadowFar,bias,normalBias},
   *                  rim:{color,intensity,dir}, fill:{color,intensity,dir}, hemi:{sky,ground,intensity}})
   *   -> {key, rim, fill, hemi}.  `dir` points FROM the subject TOWARD the light.
   */
  function lightRig(scene, cfg = {}) {
    const center = v3(cfg.center || [0, 0, 0]);
    const out = {};
    const dirLight = (c, def) => {
      const L = new THREE.DirectionalLight(toColor(c.color ?? def.color), c.intensity ?? def.intensity);
      const dist = c.distance ?? 40;
      L.position.copy(center).addScaledVector(v3(c.dir ?? def.dir).normalize(), dist);
      L.target.position.copy(center);
      scene.add(L, L.target);
      return L;
    };
    if (cfg.key !== false) {
      const k = cfg.key || {};
      const L = (out.key = dirLight(k, { color: "#FFD3A1", intensity: 3.2, dir: [0.55, 0.6, 0.45] }));
      if (k.shadow) {
        const box = k.shadowBox ?? 12, size = k.shadowSize ?? 2048;
        L.castShadow = true;
        L.shadow.mapSize.set(size, size);
        const sc = L.shadow.camera;
        sc.left = -box; sc.right = box; sc.top = box; sc.bottom = -box;
        sc.near = 1; sc.far = k.shadowFar ?? 90;
        sc.updateProjectionMatrix();
        L.shadow.bias = k.bias ?? -0.0006;
        L.shadow.normalBias = k.normalBias ?? 0.05;
      }
    }
    if (cfg.rim) out.rim = dirLight(cfg.rim, { color: "#8FB4FF", intensity: 1.6, dir: [-0.6, 0.35, -0.7] });
    if (cfg.fill) out.fill = dirLight(cfg.fill, { color: "#FFE2C4", intensity: 0.5, dir: [-0.5, 0.3, 0.8] });
    if (cfg.hemi !== false) {
      const h = cfg.hemi || {};
      out.hemi = new THREE.HemisphereLight(toColor(h.sky ?? "#BFD4FF"), toColor(h.ground ?? "#5A3420"), h.intensity ?? 0.5);
      scene.add(out.hemi);
    }
    return out;
  }

  /**
   * ground({size, segments, heightFn, material, receiveShadow}) -> Mesh in the XZ plane (y up).
   * size: number or [w, d]. heightFn(x, z) -> y. mesh.userData.heightAt(x, z) returns the same height.
   */
  function ground({ size = 60, segments = 96, heightFn = null, material = null, receiveShadow = true } = {}) {
    const [w, d] = Array.isArray(size) ? size : [size, size];
    const [sx, sz] = Array.isArray(segments) ? segments : [segments, segments];
    const g = new THREE.PlaneGeometry(w, d, sx, sz);
    g.rotateX(-Math.PI / 2);
    if (heightFn) {
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) pos.setY(i, heightFn(pos.getX(i), pos.getZ(i)));
      g.computeVertexNormals();
    }
    const mesh = new THREE.Mesh(g, material || mat.laterite());
    mesh.receiveShadow = receiveShadow;
    mesh.renderOrder = 100; // after grass / props: early-z skips the hidden ground pixels
    mesh.userData.heightAt = heightFn || (() => 0);
    mesh.name = "ground";
    return mesh;
  }

  /**
   * grass({count, area:[w,d], center:[x,z], heightRange:[min,max], width, colorBase, colorTip, wind, seed,
   *        exclude:(x,z)=>bool, heightFn:(x,z)=>y, clump, receiveShadow, segments, sortFrom}) -> InstancedMesh
   *   wind: {dir:[x,z], strength, speed, gust, lean}.  Call mesh.setTime(t) in update() — pure function of t.
   *   sortFrom:[x,z] = where the camera mostly stands: blades are stored nearest-first (less overdraw).
   */
  function grass(opts = {}) {
    const {
      count = 20000, area = [30, 30], center = [0, 0], heightRange = [0.35, 0.9], width = 0.05,
      colorBase = "#5B4A1E", colorTip = "#D9B45A", seed = 1, exclude = null, heightFn = null, clump = 0.6,
      receiveShadow = true, segments = 3, sortFrom = null,
    } = opts;
    const wind = { dir: [1, 0.3], strength: 0.18, speed: 1.4, gust: 0.35, lean: 0.25, ...(opts.wind || {}) };
    const r = rng(seed);
    // unit blade: base at y=0, tip at y=1, tapered, gently curved
    const g = new THREE.PlaneGeometry(1, 1, 1, segments);
    g.translate(0, 0.5, 0);
    const pos = g.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    const cb = toColor(colorBase), ct = toColor(colorTip);
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      pos.setX(i, pos.getX(i) * (1 - Math.pow(y, 1.6) * 0.92));
      pos.setZ(i, y * y * 0.12);
      const k = Math.pow(y, 0.8);
      cols[i * 3] = lerp(cb.r, ct.r, k);
      cols[i * 3 + 1] = lerp(cb.g, ct.g, k);
      cols[i * 3 + 2] = lerp(cb.b, ct.b, k);
    }
    g.setAttribute("color", new THREE.BufferAttribute(cols, 3));
    // soft "carpet" normals: mostly up so the field shades as one surface
    const nrm = g.attributes.normal;
    for (let i = 0; i < nrm.count; i++) nrm.setXYZ(i, 0, 0.94, 0.34);

    const uniforms = {
      uTime: { value: 0 },
      uWindDir: { value: new THREE.Vector2(wind.dir[0], wind.dir[1]).normalize() },
      uWind: { value: new THREE.Vector4(wind.strength, wind.speed, wind.gust, wind.lean) },
    };
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uTime; uniform vec2 uWindDir; uniform vec4 uWind;")
        .replace(
          "#include <project_vertex>",
          /* glsl */ `
          vec4 mvPosition = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            mvPosition = instanceMatrix * mvPosition;
            {
              vec2 gRoot = instanceMatrix[3].xz;
              float gH = length(instanceMatrix[1].xyz);
              float gk = position.y * position.y;
              float ph = dot(gRoot, uWindDir) * uWind.z - uTime * uWind.y;
              float gust = sin(ph) * 0.55 + sin(ph * 2.17 + gRoot.y * 0.61) * 0.28
                         + sin(uTime * uWind.y * 2.9 + gRoot.x * 1.9 + gRoot.y * 2.3) * 0.17;
              float bend = (uWind.w + gust) * uWind.x * gk * gH;
              mvPosition.xz += uWindDir * bend;
              mvPosition.y -= bend * bend * 0.6 / max(gH, 0.001);
            }
          #endif
          mvPosition = modelViewMatrix * mvPosition;
          gl_Position = projectionMatrix * mvPosition;`,
        );
      // double-sided blades keep their "up" normal on both faces
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <normal_fragment_begin>",
        "#include <normal_fragment_begin>\nnormal = normalize(vNormal);",
      );
    };
    material.customProgramCacheKey = () => "afrique-grass-1";

    const mesh = new THREE.InstancedMesh(g, material, count);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
    const col = new THREE.Color();
    // 1. scatter (seeded), 2. sort nearest-first from the expected camera so early-z kills the overdraw
    const blades = [];
    let guard = 0;
    while (blades.length < count && guard < count * 20) {
      guard++;
      const x = center[0] + (r() - 0.5) * area[0], z = center[1] + (r() - 0.5) * area[1];
      const rnd = [r(), r(), r(), r(), r(), r(), r(), r()]; // always consumed: exclude() never shifts the sequence
      if (exclude && exclude(x, z)) continue;
      blades.push({ x, z, rnd, d: sortFrom ? (x - sortFrom[0]) ** 2 + (z - sortFrom[1]) ** 2 : 0 });
    }
    if (sortFrom) blades.sort((a, b) => a.d - b.d);
    let n = 0;
    for (const { x, z, rnd } of blades) {
      const patch = noise.fbm2(x * 0.18 + seed * 3.1, z * 0.18 - seed * 1.7, 3) * 0.5 + 0.5;
      const hgt = lerp(heightRange[0], heightRange[1], clamp(rnd[0] * (1 - clump) + patch * clump));
      p.set(x, heightFn ? heightFn(x, z) : 0, z);
      e.set((rnd[1] - 0.5) * 0.35, rnd[2] * Math.PI * 2, (rnd[3] - 0.5) * 0.35, "YXZ");
      q.setFromEuler(e);
      s.set(width * (0.7 + rnd[4] * 0.6), hgt, hgt * 0.9);
      m4.compose(p, q, s);
      mesh.setMatrixAt(n, m4);
      const v = 0.72 + rnd[5] * 0.5 + (patch - 0.5) * 0.3;
      col.setRGB(v * (0.94 + rnd[6] * 0.12), v, v * (0.9 + rnd[7] * 0.16));
      mesh.setColorAt(n, col);
      n++;
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.receiveShadow = receiveShadow;
    mesh.castShadow = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = -10; // before the ground and the props it hides
    mesh.name = "grass";
    mesh.setTime = (t) => { uniforms.uTime.value = t; };
    mesh.userData.uniforms = uniforms;
    return mesh;
  }

  /**
   * dust({count, box:{min:[x,y,z], max:[x,y,z]}, size, color, speed, seed, opacity, drift:[x,y,z]}) -> Points
   * Soft additive motes that drift and wrap inside the box. Call points.setTime(t) in update().
   */
  function dust(opts = {}) {
    const {
      count = 400, box = { min: [-3, 0, -3], max: [3, 4, 3] }, size = 0.05, color = "#FFE2B0", speed = 0.12,
      seed = 1, opacity = 0.8, drift = [0.6, 0.25, 0.2],
    } = opts;
    const r = rng(seed);
    const mn = v3(box.min), mx = v3(box.max);
    const sizeV = mx.clone().sub(mn);
    const pos = new Float32Array(count * 3), seeds = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = r() * sizeV.x;
      pos[i * 3 + 1] = r() * sizeV.y;
      pos[i * 3 + 2] = r() * sizeV.z;
      seeds[i * 4] = r(); seeds[i * 4 + 1] = r(); seeds[i * 4 + 2] = r(); seeds[i * 4 + 3] = 0.4 + r() * 0.9;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 4));
    const uniforms = {
      uTime: { value: 0 }, uMin: { value: mn }, uSize: { value: sizeV }, uPx: { value: size },
      uColor: { value: toColor(color) }, uOpacity: { value: opacity },
      uVel: { value: new THREE.Vector3(drift[0], drift[1], drift[2]).multiplyScalar(speed) }, uH: { value: H },
    };
    const material = new THREE.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
      vertexShader: /* glsl */ `
        attribute vec4 aSeed;
        uniform float uTime; uniform vec3 uMin; uniform vec3 uSize; uniform vec3 uVel; uniform float uPx; uniform float uH;
        varying float vA;
        void main() {
          vec3 p = position + uVel * uTime * (0.5 + aSeed.w)
                 + sin(uTime * (0.3 + aSeed.xyz * 0.5) + aSeed.zxy * 6.2831) * 0.18;
          p = mod(p, uSize);
          vec3 e = min(p, uSize - p) / (uSize * 0.18);
          vA = clamp(min(e.x, min(e.y, e.z)), 0.0, 1.0) * (0.55 + 0.45 * sin(uTime * (0.7 + aSeed.x * 1.3) + aSeed.y * 6.2831));
          vec4 mv = modelViewMatrix * vec4(p + uMin, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(uPx * aSeed.w * projectionMatrix[1][1] * uH * 0.5 / max(-mv.z, 0.05), 1.0, 96.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; uniform float uOpacity; varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float a = smoothstep(1.0, 0.0, d);
          gl_FragColor = vec4(uColor * a * a * vA * uOpacity, 1.0);
        }`,
    });
    const points = new THREE.Points(g, material);
    points.frustumCulled = false;
    points.renderOrder = 10;
    points.name = "dust";
    points.setTime = (t) => { uniforms.uTime.value = t; };
    return points;
  }

  /**
   * silhouette(points | THREE.Shape, {depth, bevel, bevelSegments, curveSegments, smooth, holes, material}) -> Mesh
   * points: [[x,y], …] outline in the XY plane (closed automatically). smooth:true runs a spline through them.
   * holes: [[[x,y], …], …] cut-outs (only with a points outline; a THREE.Shape carries its own holes).
   * The slab is centred on z=0.
   */
  function silhouette(shape, { depth = 0.25, bevel = 0.03, bevelSegments = 2, curveSegments = 10, smooth = false, holes = null, material = null } = {}) {
    let sh = shape;
    if (Array.isArray(shape)) { // (THREE.Shape has no .isShape flag in r171 -> test the array form instead)
      const pts = shape.map((p) => new THREE.Vector2(p[0], p[1]));
      sh = new THREE.Shape();
      if (smooth) {
        sh.moveTo(pts[0].x, pts[0].y);
        sh.splineThru([...pts.slice(1), pts[0]]);
      } else {
        sh.setFromPoints(pts);
        sh.closePath();
      }
      for (const hole of holes || []) sh.holes.push(new THREE.Path(hole.map((p) => new THREE.Vector2(p[0], p[1]))));
    }
    const g = new THREE.ExtrudeGeometry(sh, {
      depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments, curveSegments, steps: 1,
    });
    g.translate(0, 0, -depth / 2);
    const mesh = new THREE.Mesh(g, material || mat.ebony());
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  return {
    THREE, renderer, W, H, fps: FPS, aspect: W / H, colors: COLORS,
    rng, noise, ease, at, fly, memo,
    tex, mat, sky, envFromSky, roomEnv, lightRig, ground, grass, dust, silhouette,
  };
}

/* -----------------------------------------------------------------------------
 *  9. Loud placeholder for a scene that failed to import / build / update
 * -------------------------------------------------------------------------- */
function makePlaceholder(ctx, id, err) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#2A0030");
  const groundMesh = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ color: "#FF00FF" }));
  groundMesh.rotation.x = -Math.PI / 2;
  scene.add(groundMesh);
  const msg = String((err && err.message) || err || "unknown error").slice(0, 160);
  const texture = ctx.tex.canvas((c, w, h) => {
    c.fillStyle = "#FFFFFF";
    c.textAlign = "center";
    c.font = "900 150px sans-serif";
    let size = 150;
    while (c.measureText(id).width > w - 80 && size > 40) { size -= 10; c.font = `900 ${size}px sans-serif`; }
    c.fillText(id, w / 2, 330);
    c.font = "700 64px sans-serif";
    c.fillText("SCENE EN ERREUR", w / 2, 150);
    c.font = "400 40px monospace";
    const words = msg.split(" ");
    let line = "", y = 470;
    for (const wd of words) {
      if (c.measureText(line + wd).width > w - 80) { c.fillText(line, w / 2, y); line = ""; y += 52; }
      line += wd + " ";
    }
    c.fillText(line, w / 2, y);
  }, 1024, 1024);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 4.3), new THREE.MeshBasicMaterial({ map: texture, transparent: true })); // fits the 9:16 frame
  label.position.set(0, 3.4, 0);
  scene.add(label);
  const camera = new THREE.PerspectiveCamera(40, W / H, 0.1, 200);
  camera.position.set(0, 2.6, 11);
  camera.lookAt(0, 3, 0);
  return { scene, camera, update() {}, look: () => ({ grain: 0, vignette: 0 }), isPlaceholder: true };
}

/* -----------------------------------------------------------------------------
 *  10. Director: manifest -> timeline -> seek -> frame
 * -------------------------------------------------------------------------- */
const TRANSITION_DEFAULTS = {
  dissolve: { duration: 0.8 },
  flood: { duration: 1.0, color: COLORS.gold, angle: 90, softness: 0.05, noise: 0.14, scale: 2.5, band: 0.35 },
  iris: { duration: 1.0, color: COLORS.black, softness: 0.06, noise: 0, scale: 3, edge: 0 },
  wipe: { duration: 0.9, color: COLORS.black, angle: 0, softness: 0.07, noise: 0.16, scale: 2.5, edge: 0 },
  ink: { duration: 1.2, color: COLORS.black, softness: 0.045, scale: 2.6, edge: 0.55, ease: "linear" },
};
function normTransition(tr) {
  if (!tr || !tr.type || tr.type === "cut") return null;
  if (!(tr.type in TRANSITION_TYPES)) {
    console.error(`[afrique] unknown transition type "${tr.type}" -> cut`);
    return null;
  }
  const t = { center: [0.5, 0.5], angle: 0, softness: 0.06, seed: 1, noise: 0, scale: 3, edge: 0, band: 0.35, color: COLORS.black, ease: "inOutSine", ...TRANSITION_DEFAULTS[tr.type], ...tr };
  t.easeFn = typeof t.ease === "function" ? t.ease : ease[t.ease] || ease.linear;
  return t.duration > 0 ? t : null;
}

function mergeLook(base, over) {
  if (!over) return base;
  const out = { ...base, ...over };
  out.bloom = { ...base.bloom, ...(over.bloom || {}) };
  if (over.dof === undefined) out.dof = base.dof;
  if (over.warp === undefined) out.warp = base.warp;
  return out;
}

/**
 * boot({canvas, manifest, duration, msaa}) -> Promise<api>  (resolves when the engine is ready and the scene at t=0 is built)
 */
export async function boot({ canvas, manifest = "./scenes/manifest.js", duration = null, msaa = 4 } = {}) {
  // three warns once that KHR_parallel_shader_compile is missing (always true in software GL): keep the
  // console clean so `hyperframes check` only reports real problems.
  if (!console.warn.__afrique) {
    const warn = console.warn;
    console.warn = function (...a) {
      if (typeof a[0] === "string" && a[0].includes("KHR_parallel_shader_compile")) return;
      return warn.apply(this, a);
    };
    console.warn.__afrique = true;
  }
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.setClearColor(0x000000, 1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap; // = the 4-tap kernel above; per scene: inst.shadows = "soft"
  renderer.toneMapping = THREE.NoToneMapping; // tone mapping happens once, in the composite pass
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const filmEnd = duration ?? (parseFloat(canvas.getAttribute("data-duration")) || Infinity);
  const ctx = makeCtx(renderer);
  const post = makePost(renderer, { msaa, tex: ctx.tex });
  post.warm();
  const api = { ctx, scenes: [], post, renderer, lookOverride: null, log: [] };
  window.__afrique = api;

  // ---- manifest -------------------------------------------------------------
  const manifestUrl = new URL(manifest, import.meta.url).href;
  let entries = [];
  try {
    entries = (await import(manifestUrl)).default || [];
  } catch (e) {
    console.error("[afrique] manifest failed to load:", e);
  }
  const loaded = await Promise.all(
    entries.map(async (entry) => {
      const over = typeof entry === "string" ? { src: entry } : { ...entry };
      const fileId = String(over.src || "scene").split("/").pop().replace(/\.js$/, "");
      try {
        const mod = await import(new URL(over.src, manifestUrl).href);
        const def = mod.default;
        if (!def || typeof def.build !== "function") throw new Error("module has no default export with build(ctx)");
        return { over, def, fileId, err: null };
      } catch (err) {
        console.error(`[afrique] scene "${over.id || fileId}" failed to import:`, err);
        return { over, def: null, fileId, err };
      }
    }),
  );
  const scenes = loaded.map(({ over, def, fileId, err }) => ({
    id: over.id ?? def?.id ?? fileId,
    src: over.src,
    start: over.start ?? def?.start,
    end: over.end ?? def?.end,
    transitionIn: normTransition(over.transitionIn ?? def?.transitionIn),
    params: over.params,
    def, err, inst: null, building: null, failed: !!err,
  }));
  scenes.forEach((s, i) => {
    // a scene with unknown timing (import failed) fills the hole between its neighbours
    if (!Number.isFinite(s.start)) s.start = i > 0 ? scenes[i - 1].end ?? 0 : 0;
    if (!Number.isFinite(s.end)) {
      const next = scenes.slice(i + 1).find((n) => Number.isFinite(n.start));
      s.end = next ? next.start : Number.isFinite(filmEnd) ? filmEnd : s.start + 5;
    }
  });
  scenes.sort((a, b) => a.start - b.start);
  scenes.forEach((s, i) => {
    const next = scenes[i + 1];
    if (next && Math.abs(next.start - s.end) > 1e-6)
      console.warn(`[afrique] "${s.id}" ends at ${s.end}s but "${next.id}" starts at ${next.start}s (the earlier scene keeps running until the next one starts)`);
  });
  api.scenes = scenes;

  // ---- lazy build with error isolation -----------------------------------------
  function swapToPlaceholder(s, err) {
    console.error(`[afrique] scene "${s.id}" FAILED -> magenta placeholder:`, err);
    s.failed = true;
    s.err = err;
    s.inst = makePlaceholder(ctx, s.id, err);
  }
  function ensureBuilt(s) {
    if (!s.building) {
      s.building = (async () => {
        const t0 = performance.now();
        // a scene already swapped for its placeholder (it threw in update) is only compiled again, never rebuilt
        if (!(s.inst && s.inst.isPlaceholder)) {
          try {
            if (!s.def) throw s.err || new Error("import failed");
            const inst = await s.def.build(ctx, s.params || {});
            if (!inst || !inst.scene || !inst.camera) throw new Error("build() must return {scene, camera, update}");
            if (typeof inst.update !== "function") inst.update = () => {};
            s.inst = inst;
          } catch (err) {
            swapToPlaceholder(s, err);
          }
        }
        // compile every program for the linear scene target, then one throwaway draw + readback
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            s.inst.update(0, 0, s.start);
            renderer.setRenderTarget(post.getSceneRT(0));
            renderer.shadowMap.type = s.inst.shadows === "soft" ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
            // SYNCHRONOUS compile on purpose: renderer.compileAsync() polls with setTimeout(10), and during a
            // HyperFrames render timers are frozen while a seek is pending -> a lazy build inside a seek
            // would never resolve (capture stalls). compile() + the throwaway draw below do the same work.
            renderer.compile(s.inst.scene, s.inst.camera);
            const look = lookOf(s, 0);
            post.renderScene(s.inst, 0, true);
            post.grade(0, s.inst.camera, { ...look, dof: look.dof || { focus: 10, range: 2, maxBlur: 8 }, bloom: { strength: 0.2, threshold: 1 } }, 0, post.ldrRT()[0]);
            post.finishSceneRT(0);
            break;
          } catch (err) {
            if (attempt === 0 && !s.inst.isPlaceholder) swapToPlaceholder(s, err);
            else { console.error("[afrique] placeholder failed too:", err); break; }
          }
        }
        renderer.setRenderTarget(null);
        lastKey = null;
        api.log.push({ id: s.id, buildMs: Math.round(performance.now() - t0) });
      })();
    }
    return s.building;
  }

  function lookOf(s, t) {
    let look = LOOK_DEFAULTS;
    if (typeof s.inst.look === "function") look = mergeLook(look, s.inst.look(t));
    if (api.lookOverride) look = mergeLook(look, api.lookOverride);
    return look;
  }

  /** Which scene(s) does global time T need? */
  function plan(T) {
    if (!scenes.length) return null;
    let i = 0;
    for (let k = 0; k < scenes.length; k++) if (scenes[k].start <= T + 1e-9) i = k;
    const b = scenes[i];
    const tr = b.transitionIn;
    if (i > 0 && tr && T < b.start + tr.duration - 1e-9) {
      return { a: scenes[i - 1], b, tr, p: tr.easeFn(clamp((T - b.start) / tr.duration)) };
    }
    return { a: null, b, tr: null, p: 1 };
  }

  function updateScene(s, T) {
    const t = T - s.start;
    const dur = s.end - s.start || 1;
    try {
      s.inst.update(t, t / dur, T);
      return lookOf(s, t);
    } catch (err) {
      if (s.inst.isPlaceholder) throw err;
      swapToPlaceholder(s, err);
      s.building = null; // recompile the placeholder on the next seek
      s.inst.update(t, t / dur, T);
      return lookOf(s, t);
    }
  }

  /** Synchronous draw of frame T. All needed scenes must already be built. */
  function drawFrame(T) {
    const pl = plan(T);
    if (!pl) return;
    const frame = Math.floor(T * FPS + 1e-4);
    if (pl.a) {
      const [la, lb] = post.ldrRT();
      const lookA = updateScene(pl.a, T);
      post.renderScene(pl.a.inst, 0, !!lookA.dof);
      post.grade(0, pl.a.inst.camera, lookA, frame, la, T);
      const lookB = updateScene(pl.b, T);
      post.renderScene(pl.b.inst, 1, !!lookB.dof);
      post.grade(1, pl.b.inst.camera, lookB, frame, lb, T);
      post.transition(pl.tr, pl.p);
    } else {
      const look = updateScene(pl.b, T);
      post.renderScene(pl.b.inst, 0, !!look.dof);
      post.grade(0, pl.b.inst.camera, look, frame, null, T);
    }
    post.finishCanvas();
  }

  let lastKey = null;
  async function renderAt(T) {
    if (!(T < filmEnd)) return; // the canvas clip is over (outro): nothing to draw
    const pl = plan(T);
    if (!pl) return;
    if (pl.a) await ensureBuilt(pl.a);
    await ensureBuilt(pl.b);
    if (pl.a && pl.a.building === null) await ensureBuilt(pl.a);
    if (pl.b.building === null) await ensureBuilt(pl.b);
    if (lastKey === T) return; // this exact frame is already on the canvas
    drawFrame(T);
    if ((pl.a && pl.a.building === null) || pl.b.building === null) {
      // a scene blew up inside update(): its placeholder was swapped in, compile it and redraw
      return renderAt(T);
    }
    lastKey = T;
  }

  // one seek at a time; if seeks pile up (live preview) only the latest is drawn
  let running = null, pending = null;
  function seek(T) {
    pending = T;
    if (!running) {
      running = (async () => {
        while (pending !== null) {
          const t = pending;
          pending = null;
          try {
            await renderAt(t);
          } catch (err) {
            console.error("[afrique] frame failed at T=" + t, err);
          }
        }
        running = null;
      })();
    }
    return running;
  }
  window.addEventListener("hf-seek", (e) => {
    const p = seek(e.detail.time);
    if (e.detail.waitUntil) e.detail.waitUntil(p);
  });

  /** bench(T, n=3, {parts}) -> {T, ms, scenes:[ids], transition, parts?} — pure GL time per frame, readback included. */
  async function bench(T, n = 3, { parts = false } = {}) {
    await seek(T);
    const pl = plan(T);
    const out = { T, ms: 0, scenes: pl ? [pl.a?.id, pl.b.id].filter(Boolean) : [], transition: pl && pl.tr ? pl.tr.type : null, msaa: post.msaa };
    if (!pl || !(T < filmEnd)) return out;
    drawFrame(T);
    let sum = 0, min = Infinity;
    for (let i = 0; i < n; i++) {
      const t0 = performance.now();
      drawFrame(T);
      const dt = performance.now() - t0;
      sum += dt;
      min = Math.min(min, dt);
    }
    out.ms = sum / n;
    out.min = min;
    if (parts) {
      out.parts = {};
      for (const [slot, s] of [[0, pl.a || pl.b], [1, pl.a ? pl.b : null]]) {
        if (!s) continue;
        const look = updateScene(s, T);
        const t1 = performance.now();
        for (let i = 0; i < n; i++) { post.renderScene(s.inst, slot, !!look.dof); post.finishSceneRT(slot); }
        out.parts[s.id] = (performance.now() - t1) / n;
      }
      out.parts.post = out.ms - Object.values(out.parts).reduce((a, b) => a + b, 0);
    }
    lastKey = null;
    drawFrame(T);
    lastKey = T;
    return out;
  }

  Object.assign(api, {
    renderAt: (T) => seek(T),
    bench,
    plan,
    setMSAA(n) { post.setMSAA(n); lastKey = null; },
    filmEnd,
    info: { hdr: post.hdr, glRenderer: (() => { const gl = renderer.getContext(); const d = gl.getExtension("WEBGL_debug_renderer_info"); return d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : "?"; })() },
  });

  // ---- ready: build what t=0 needs and put frame 0 on the canvas -----------------
  await seek(0);
  return api;
}
