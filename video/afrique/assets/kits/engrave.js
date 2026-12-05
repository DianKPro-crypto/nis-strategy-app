/* =============================================================================
 *  AFRIQUE — kit "engrave.js" : INSCRIPTIONS CUT IN METAL OR STONE, FILLED WITH GOLD OR LIQUID
 *
 *  import { inscription, engrave, panelGeometry } from "../kits/engrave.js";
 *
 *  const insc = await inscription(ctx, { w: 2048, h: 1024, key: "titre",
 *      lines: [{ text: "Afrique", font: '900 400px "Playfair Display"', x: 80, y: 420, align: "left", spacing: 0 }] });
 *      -> { texture, w, h }   R = sharp letter mask, G = blurred mask (the slope of the cut), B = 0
 *         x, y in canvas pixels, y = alphabetic baseline. The fonts are awaited (document.fonts.load).
 *
 *  const mat = engrave(ctx, ctx.mat.bronze({ ... }), insc, { fill: "#E3B34C", fillMetal: 1, fillRough: 0.32, ... });
 *      Patches (onBeforeCompile) the MeshStandardMaterial you give: the letters are cut into it (normal from the
 *      blurred mask, inner shadow on the side the light comes from) and filled where `reveal` has passed.
 *      options  fill "#E3B34C" · fillMetal 1 · fillRough 0.32 · glow 0.0 (emissive floor of the fill, x fill colour)
 *               cut "#1B1410" (colour of the bare cut), cutRough 0.9, cutMetal 0
 *               depth 14 (strength of the carved normal) · shade [dx, dy] in mask UV (offset toward the light)
 *               squares [nx, ny] gilder's squares · jitter 0.12 · soft 0.03
 *               mode 0 = reveal spreads from `origin` (mask UV) square by square · 1 = a front coming DOWN (v 1 -> 0)
 *      mat.userData.setReveal(x)       0 = bare cut … >= 1.6 everything filled (mode 0: radius in mask UV, y scaled by h/w)
 *      mat.userData.setOrigin(u, v)    mode 0 origin
 *      mat.userData.setBand(pos, amp, width)   a band of light crossing the fill: pos in mask-UV x (-0.3 … 1.3), amp 0 = off
 *      mat.userData.setGlow(x)
 *
 *  panelGeometry(THREE, w, h, { uvPerMetre = 0.25, origin = [0, 0] })
 *      -> PlaneGeometry (w x h, centred) whose `uv` runs in world metres x uvPerMetre (so the base maps of several
 *         panels and of the wall behind them line up) and whose `aMaskUv` runs 0..1 over the panel (the inscription).
 * ========================================================================== */

export async function inscription(ctx, { w = 2048, h = 1024, lines = [], blur = 5, key = null, draw: extra = null } = {}) {
  const { THREE } = ctx;
  const k = key ? `insc|${key}` : null;
  const make = async () => {
    for (const l of lines) {
      try { await document.fonts.load(l.font.replace("SIZE", "100"), l.text); } catch (e) { /* the fallback face draws */ }
    }
    const draw = (cv) => {
      const g = cv.getContext("2d");
      g.fillStyle = "#000"; g.fillRect(0, 0, w, h);
      g.fillStyle = "#fff"; g.textBaseline = "alphabetic";
      for (const l of lines) {
        // "SIZE" in the font string + { size, fit }: the size is scaled so that the line is `fit` canvas pixels wide
        let size = l.size || 100;
        const f = (sz) => l.font.replace("SIZE", sz.toFixed(1));
        g.textAlign = l.align || "left";
        if ("letterSpacing" in g) g.letterSpacing = `${l.spacing || 0}px`;
        g.font = f(size);
        if (l.fit) { size *= l.fit / Math.max(1, g.measureText(l.text).width); g.font = f(size); }
        const mt = g.measureText(l.text); // { middle: true } centres the ink of the line on y
        g.fillText(l.text, l.x, l.middle ? l.y + (mt.actualBoundingBoxAscent - mt.actualBoundingBoxDescent) / 2 : l.y);
      }
      if (extra) { g.strokeStyle = "#fff"; extra(g, w, h); }
    };
    const sharp = document.createElement("canvas"); sharp.width = w; sharp.height = h; draw(sharp);
    const soft = document.createElement("canvas"); soft.width = w; soft.height = h;
    const gs = soft.getContext("2d");
    gs.filter = `blur(${blur}px)`; gs.drawImage(sharp, 0, 0); gs.filter = "none";
    const a = sharp.getContext("2d").getImageData(0, 0, w, h), b = gs.getImageData(0, 0, w, h);
    const out = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) {
      const src = (h - 1 - y) * w * 4, dst = y * w * 4; // flipY by hand (DataTexture)
      for (let x = 0; x < w; x++) {
        out[dst + x * 4] = a.data[src + x * 4];
        out[dst + x * 4 + 1] = b.data[src + x * 4];
        out[dst + x * 4 + 3] = 255;
      }
    }
    const texture = new THREE.DataTexture(out, w, h, THREE.RGBAFormat);
    texture.minFilter = THREE.LinearMipmapLinearFilter; texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = true; texture.anisotropy = 8; texture.needsUpdate = true;
    return { texture, w, h };
  };
  if (!k) return make();
  ctx.__insc = ctx.__insc || {};
  if (!ctx.__insc[k]) ctx.__insc[k] = make();
  return ctx.__insc[k];
}

export function panelGeometry(THREE, w, h, { uvPerMetre = 0.25, origin = [0, 0] } = {}) {
  const g = new THREE.PlaneGeometry(w, h, 1, 1);
  const p = g.attributes.position, uv = g.attributes.uv;
  const m = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    m[i * 2] = uv.getX(i); m[i * 2 + 1] = uv.getY(i);
    uv.setXY(i, (p.getX(i) + origin[0]) * uvPerMetre, (p.getY(i) + origin[1]) * uvPerMetre);
  }
  g.setAttribute("aMaskUv", new THREE.BufferAttribute(m, 2));
  return g;
}

export function engrave(ctx, material, insc, opts = {}) {
  const { THREE } = ctx;
  const o = { fill: "#E3B34C", fillMetal: 1, fillRough: 0.32, glow: 0, cut: "#1B1410", cutRough: 0.9, cutMetal: 0, depth: 14,
    shade: [-0.0016, 0.003], squares: [22, 11], jitter: 0.12, soft: 0.03, mode: 0, origin: [0.5, 0.5], reveal: 2, ...opts };
  const U = {
    uMask: { value: insc.texture }, uFill: { value: new THREE.Color(o.fill) }, uCut: { value: new THREE.Color(o.cut) },
    uFillPBR: { value: new THREE.Vector2(o.fillMetal, o.fillRough) }, uCutPBR: { value: new THREE.Vector2(o.cutMetal, o.cutRough) },
    uDepth: { value: o.depth }, uShade: { value: new THREE.Vector2(...o.shade) }, uSquares: { value: new THREE.Vector2(...o.squares) },
    uJit: { value: o.jitter }, uSoft: { value: o.soft }, uMode: { value: o.mode }, uOrigin: { value: new THREE.Vector2(...o.origin) },
    uReveal: { value: o.reveal }, uAsp: { value: insc.h / insc.w }, uGlow: { value: o.glow }, uBand: { value: new THREE.Vector3(-1, 0, 0.12) },
  };
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 aMaskUv;\nvarying vec2 vMaskUv;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvMaskUv = aMaskUv;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>
varying vec2 vMaskUv;
uniform sampler2D uMask; uniform vec3 uFill; uniform vec3 uCut; uniform vec2 uFillPBR; uniform vec2 uCutPBR;
uniform float uDepth; uniform vec2 uShade; uniform vec2 uSquares; uniform float uJit; uniform float uSoft; uniform float uMode;
uniform vec2 uOrigin; uniform float uReveal; uniform float uAsp; uniform float uGlow; uniform vec3 uBand;
float engHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 engPerturb(vec3 sp, vec3 sn, vec2 dH) {
  vec3 sx = normalize(dFdx(sp)); vec3 sy = normalize(dFdy(sp));
  vec3 r1 = cross(sy, sn); vec3 r2 = cross(sn, sx); float det = dot(sx, r1);
  return normalize(abs(det) * sn - sign(det) * (dH.x * r1 + dH.y * r2));
}
float engM; float engRev; float engLit;`)
      .replace("#include <map_fragment>", `#include <map_fragment>
{
  vec4 mk = texture2D(uMask, vMaskUv);
  engM = smoothstep(0.35, 0.65, mk.r);
  vec2 cell = floor(vMaskUv * uSquares);
  vec2 cc = (cell + 0.5) / uSquares;
  float ord = mix(distance(vec2(cc.x, cc.y * uAsp), vec2(uOrigin.x, uOrigin.y * uAsp)), 1.0 - vMaskUv.y, uMode) + (engHash(cell) - 0.5) * uJit;
  engRev = 1.0 - smoothstep(uReveal - uSoft, uReveal, ord);
  float inner = engM * (1.0 - smoothstep(0.35, 0.65, texture2D(uMask, vMaskUv + uShade).r));
  float lip = engM * (1.0 - smoothstep(0.35, 0.65, texture2D(uMask, vMaskUv - uShade).r));
  float tone = 0.94 + 0.12 * engHash(cell + 7.0);
  vec3 cutCol = uCut * (1.0 - 0.55 * inner);
  vec3 fillCol = uFill * tone * (1.0 - 0.45 * inner) * (1.0 + 0.25 * lip);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(cutCol, fillCol, engRev), engM);
  engLit = engM * engRev * tone;
}`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, mix(uCutPBR.y, uFillPBR.y, engRev), engM);`)
      .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>
metalnessFactor = mix(metalnessFactor, mix(uCutPBR.x, uFillPBR.x, engRev), engM);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
{
  vec2 dx = dFdx(vMaskUv), dy = dFdy(vMaskUv);
  float h0 = texture2D(uMask, vMaskUv).g;
  vec2 dH = vec2(texture2D(uMask, vMaskUv + dx).g - h0, texture2D(uMask, vMaskUv + dy).g - h0) * uDepth;
  normal = engPerturb(-vViewPosition, normal, dH);
}`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
{
  float band = uBand.y * exp(-pow((vMaskUv.x + (vMaskUv.y - 0.5) * 0.35 - uBand.x) / uBand.z, 2.0));
  totalEmissiveRadiance += uFill * engLit * (uGlow + band);
}`);
  };
  material.customProgramCacheKey = () => `engrave|${insc.w}x${insc.h}`;
  material.userData.setReveal = (x) => { U.uReveal.value = x; };
  material.userData.setOrigin = (u, v) => { U.uOrigin.value.set(u, v); };
  material.userData.setBand = (pos, amp = 0, width = 0.12) => { U.uBand.value.set(pos, amp, width); };
  material.userData.setGlow = (x) => { U.uGlow.value = x; };
  material.userData.engrave = U;
  material.needsUpdate = true;
  return material;
}
