/* s8-fruit · 64 – 70 s · LE FRUIT. Macro sur un rameau, l'arbre flou derrière : l'or gagne les fruits de l'arbre, un front
 * irrégulier bordé d'un liseré clair (64,8 – 67,2 s). Or mat, pas de chrome. À 69,5 s une feuille dorée se détache ;
 * raccord 70,0 s dans son sillage (filé vertical). */
import { world } from "./_arbre.js";
import { SEAM_LEAF } from "./s7-repousse.js";

/** Dorure à la feuille d'un MeshStandardMaterial, dans l'espace OBJET (aucune couture d'UV) : un front d'or irrégulier
 *  (bruit de valeur 3D, jamais de carrés) part de `origin` et gagne l'objet ; métal, rugosité ~0,3, reflets d'environnement,
 *  léger froissé de la feuille d'or, liseré clair sur le front. userData.setReveal(x) : x de -0,35 (rien) à 1,4 (tout). */
export function gilding(ctx, material, { origin = [0, 1, 0], span = 2.3, freq = 3.2 } = {}) {
  const { THREE } = ctx;
  const U = { uRev: { value: -1 }, uGl: { value: new THREE.Vector4(origin[0], origin[1], origin[2], 1 / span) }, uFq: { value: freq }, uGold: { value: new THREE.Color("#DDB758") } };
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vGP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvGP = position;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>
varying vec3 vGP; uniform float uRev; uniform vec4 uGl; uniform float uFq; uniform vec3 uGold;
float gHash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float gNoise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(gHash(i), gHash(i + vec3(1.0, 0.0, 0.0)), f.x), mix(gHash(i + vec3(0.0, 1.0, 0.0)), gHash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
             mix(mix(gHash(i + vec3(0.0, 0.0, 1.0)), gHash(i + vec3(1.0, 0.0, 1.0)), f.x), mix(gHash(i + vec3(0.0, 1.0, 1.0)), gHash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z); }
float gGild; float gRim; float gTone;`)
      .replace("#include <map_fragment>", `#include <map_fragment>
{
  vec3 q = vGP * uFq;
  float n = gNoise(q) * 0.6 + gNoise(q * 2.3 + 11.0) * 0.28 + gNoise(q * 6.1 + 5.0) * 0.12;
  float ord = distance(vGP, uGl.xyz) * uGl.w + (n - 0.5) * 0.62;
  gGild = 1.0 - smoothstep(uRev - 0.012, uRev, ord);
  gRim = gGild * smoothstep(uRev - 0.07, uRev - 0.012, ord);
  gTone = gNoise(q * 2.6 + 3.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, uGold * (0.9 + 0.16 * gTone), gGild);
}`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.25 + 0.1 * gTone, gGild);")
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 1.0, gGild);")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
{ vec3 q = vGP * uFq * 3.4; float h = gNoise(q) + 0.5 * gNoise(q * 2.3 + 7.0);   // le froissé de la feuille d'or
  normal = normalize(normal + vec3(dFdx(h), dFdy(h), 0.0) * (gGild * 0.07 / max(length(fwidth(q)), 1e-4))); }`)
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += uGold * (gGild * 0.05 + gRim * 0.55);");
  };
  material.customProgramCacheKey = () => "gilding-5";
  material.userData.setReveal = (x) => { U.uRev.value = x; };
  return material;
}

/** Tube effilé le long d'une courbe : rFn(u) = rayon, uv = (tour · ru, longueur · rv). */
function taperTube(THREE, curve, segs, radial, rFn, [ru, rv] = [1, 1]) {
  const fr = curve.computeFrenetFrames(segs, false), pos = [], nrm = [], uv = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs, c = curve.getPointAt(u), r = rFn(u), N = fr.normals[i], B = fr.binormals[i];
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2, cx = Math.cos(a), sx = Math.sin(a);
      const nx = N.x * cx + B.x * sx, ny = N.y * cx + B.y * sx, nz = N.z * cx + B.z * sx;
      pos.push(c.x + nx * r, c.y + ny * r, c.z + nz * r); nrm.push(nx, ny, nz); uv.push((j / radial) * ru, u * rv);
    }
  }
  for (let i = 0; i < segs; i++) for (let j = 0; j < radial; j++) { const a = i * (radial + 1) + j, b = a + radial + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** La mangue : ovoïde asymétrique (épaules larges, ventre d'un côté, bec près de l'apex, fossette du pédoncule), peau lisse.
 *  Repère : pédoncule en haut (+Y, point d'attache [0, 1.15, 0]), ventre vers +X. uv = (tour, 0 = pédoncule .. 1 = apex). */
const mangoPoint = (th, ph, out) => {
  const sx = Math.sin(ph) * Math.cos(th), y = Math.cos(ph), sz = Math.sin(ph) * Math.sin(th);
  const k = 1 + 0.14 * y - 0.06 * y * y, top = Math.max(y, 0);
  out[0] = sx * 0.8 * k + 0.11 * (1 - y * y) + 0.05 * Math.exp(-((y + 0.72) ** 2) / 0.02) * Math.max(sx, 0);
  out[1] = 1.22 * y - 0.07 * Math.exp(-(sx * sx + sz * sz) / 0.035) * (y > 0 ? 1 : 0) + 0.05 * sx * top;
  out[2] = sz * 0.7 * k;
  return out;
};
function mangoGeometry(ctx) {
  return ctx.memo("afrique-mango-geo-1", () => {
    const { THREE } = ctx, NU = 72, NV = 48, pos = [], nrm = [], uv = [], idx = [], P = [0, 0, 0], A = [0, 0, 0], B = [0, 0, 0], e = 1e-3;
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
      const th = (i / NU) * Math.PI * 2, ph = Math.min(Math.max((j / NV) * Math.PI, 0.004), Math.PI - 0.004);
      mangoPoint(th, ph, P); mangoPoint(th + e, ph, A); mangoPoint(th, ph + e, B);
      const ax = A[0] - P[0], ay = A[1] - P[1], az = A[2] - P[2], bx = B[0] - P[0], by = B[1] - P[1], bz = B[2] - P[2];
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
      const l = Math.hypot(nx, ny, nz) || 1;
      pos.push(P[0], P[1], P[2]); nrm.push(nx / l, ny / l, nz / l); uv.push(i / NU, j / NV);
    }
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i, b = a + NU + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  });
}
/** Peau de mangue : vert olive -> ambre (la joue tournée vers u = 0,25 rougit), fines lenticelles claires. Raccordée en u. */
function mangoSkin(ctx) {
  return ctx.tex.canvas((g, w, h) => {
    const img = g.createImageData(w, h), d = img.data, r = ctx.rng("afrique-mango-skin");
    const stops = [[0x46, 0x56, 0x24], [0x6c, 0x6c, 0x26], [0xb0, 0x86, 0x2e], [0xb6, 0x76, 0x2c]]; // vert, olive, ambre, joue rousse
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = x / w, v = y / h, a = u * Math.PI * 2;
      const nz = ctx.noise.fbm3(Math.cos(a) * 1.6, Math.sin(a) * 1.6, v * 3.2, 3);
      let k = 0.5 + 0.5 * Math.cos(a - Math.PI / 2);                         // la joue au soleil
      k = k * k * (0.35 + 0.65 * Math.min(1, Math.max(0, (0.95 - v) / 0.6))) * 2.5 + 0.25 * nz + 0.35 * (1 - v);
      k = Math.min(2.999, Math.max(0, k)) ; const i = Math.floor(k), f = k - i, c0 = stops[i], c1 = stops[Math.min(3, i + 1)], o = (y * w + x) * 4;
      const sh = 1 + 0.06 * ctx.noise.simplex3(Math.cos(a) * 7, Math.sin(a) * 7, v * 14);
      d[o] = (c0[0] + (c1[0] - c0[0]) * f) * sh; d[o + 1] = (c0[1] + (c1[1] - c0[1]) * f) * sh; d[o + 2] = (c0[2] + (c1[2] - c0[2]) * f) * sh; d[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    for (let i = 0; i < 2600; i++) { // lenticelles
      const v = 0.06 + 0.88 * r(), x = r() * w, rad = 0.7 + 1.3 * r() * r(), st = 1 / Math.max(0.3, Math.sin(v * Math.PI));
      g.fillStyle = `rgba(232,216,160,${0.16 + 0.3 * r()})`;
      for (const dx of [0, -w, w]) { g.beginPath(); g.ellipse(x + dx, v * h, rad * st, rad, 0, 0, Math.PI * 2); g.fill(); }
    }
  }, 1024, 512, { key: "afrique-mango-skin-2", srgb: true, anisotropy: 4 });
}

/** Feuille de manguier : lancéolée, pliée en gouttière sur sa nervure, bord ondulé, de l'épaisseur, dessous plus clair
 *  (couleur de sommet), pétiole. Repère : attache à l'origine, limbe vers +Z, face supérieure +Y. uv = (travers, long). */
function mangoLeafGeometry(ctx, L = 0.24) {
  return ctx.memo("afrique-mango-leaf-geo-2|" + L, () => {
    const { THREE } = ctx, R = 28, C = 5, pet = 0.1 * L, hw = 0.155 * L, pos = [], col = [], uv = [], idx = [];
    const wAt = (zb) => Math.max(0.02, Math.pow(zb, 0.62) * Math.pow(1 - zb, 0.95) / 0.5066);
    for (const side of [1, -1]) { // dessus, dessous
      const base = pos.length / 3;
      for (let i = 0; i <= R; i++) for (let j = -C; j <= C; j++) {
        const zb = i / R, f = j / C, af = Math.abs(f), w = hw * wAt(zb);
        const mid = -0.16 * L * zb * zb + 0.42 * w * Math.pow(af, 1.5) + 0.02 * L * Math.sin(zb * 21 + (f > 0 ? 0 : 1.7)) * af * af * wAt(zb) + 0.1 * f * w * zb;
        const th = 0.0011 * (1 - af * af * af) * Math.min(1, 6 * zb + 0.3) * Math.min(1, 5 * (1 - zb) + 0.1) + 0.00015;
        const rib = side < 0 ? 0.0019 * Math.exp(-(f * f) / 0.012) * (1 - 0.8 * zb) : -0.0005 * Math.exp(-(f * f) / 0.006);
        pos.push(f * w, mid + side * th * 0.5 - (side < 0 ? rib : -rib), pet + (L - pet) * zb);
        side > 0 ? col.push(1, 1, 1) : col.push(1.45, 1.38, 1.02);
        uv.push(0.5 + 0.5 * f, zb);
      }
      for (let i = 0; i < R; i++) for (let j = 0; j < 2 * C; j++) {
        const a = base + i * (2 * C + 1) + j, b = a + 2 * C + 1;
        side > 0 ? idx.push(a, b, a + 1, a + 1, b, b + 1) : idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
    const base = pos.length / 3, M = 6; // le pétiole
    for (let i = 0; i <= 4; i++) for (let j = 0; j < M; j++) {
      const u = i / 4, a = (j / M) * Math.PI * 2, r = 0.0021 - 0.0009 * u;
      pos.push(Math.cos(a) * r, Math.sin(a) * r - 0.0005 * u, (pet + 0.012 * L) * u); col.push(0.62, 0.66, 0.42); uv.push(0.5, 0.01);
    }
    for (let i = 0; i < 4; i++) for (let j = 0; j < M; j++) { const a = base + i * M + j, a1 = base + i * M + ((j + 1) % M); idx.push(a, a1, a + M, a1, a1 + M, a + M); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  });
}
function mangoLeafMap(ctx) {
  return ctx.tex.canvas((g, w, h) => {
    const r = ctx.rng("afrique-mango-leaf"), grd = g.createLinearGradient(0, h, 0, 0); // v = 0 (attache) en bas
    grd.addColorStop(0, "#4B5E2C"); grd.addColorStop(0.5, "#3B5429"); grd.addColorStop(1, "#33492A");
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${r() < 0.5 ? "30,44,24" : "92,108,52"},${0.05 + 0.07 * r()})`; g.beginPath(); g.ellipse(r() * w, r() * h, 8 + 30 * r(), 14 + 50 * r(), 0, 0, Math.PI * 2); g.fill(); }
    g.lineCap = "round";
    for (let i = 0; i < 22; i++) for (const s of [-1, 1]) { // nervures secondaires, arquées vers la pointe
      const y0 = h * (0.97 - 0.92 * (i + (s > 0 ? 0 : 0.5)) / 22);
      g.strokeStyle = "rgba(150,164,92,0.5)"; g.lineWidth = 2.6;
      g.beginPath(); g.moveTo(w / 2, y0); g.quadraticCurveTo(w / 2 + s * w * 0.3, y0 - h * 0.022, w / 2 + s * w * 0.5, y0 - h * 0.075); g.stroke();
      g.strokeStyle = "rgba(24,36,20,0.22)"; g.lineWidth = 2;
      g.beginPath(); g.moveTo(w / 2, y0 + 4); g.quadraticCurveTo(w / 2 + s * w * 0.3, y0 - h * 0.022 + 4, w / 2 + s * w * 0.5, y0 - h * 0.075 + 4); g.stroke();
    }
    for (const [lw, c] of [[20, "rgba(26,38,20,0.35)"], [10, "#93A45C"], [3.5, "#B9C47A"]]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, 0); g.stroke(); }
    for (const x of [0, w]) { const e = g.createLinearGradient(x, 0, x ? w - 26 : 26, 0); e.addColorStop(0, "rgba(120,128,60,0.55)"); e.addColorStop(1, "rgba(120,128,60,0)"); g.fillStyle = e; g.fillRect(x ? w - 26 : 0, 0, 26, h); }
  }, 256, 1024, { key: "afrique-mango-leaf-map-1", srgb: true, anisotropy: 4 });
}

/** Le feuillage de l'arbre, loin derrière le rameau : peint déjà flou (un vrai flou gaussien large, sans peigne ni blocs),
 *  sur un plan dressé devant le bois réel de l'arbre. Fenêtre : x -6,5..6,5 m, y 0..13 m (repère de l'arbre). */
function bokehCrown(ctx, T) {
  const { THREE } = ctx;
  const map = ctx.tex.canvas((g, w, h) => {
    const r = ctx.rng("afrique-bokeh-crown"), S = w / 13, X = (x) => (x + 6.5) * S, Y = (y) => h - y * S;
    const cr = T.bounds.crownAt(1), f = T.anchors.fork, cx = cr.center[0], cy = cr.center[1], rx = cr.radius[0], ry = cr.radius[1];
    const tmp = document.createElement("canvas"); tmp.width = w; tmp.height = h;
    const c = tmp.getContext("2d"), cols = ["#2C3624", "#36422A", "#44512F", "#566539", "#6C7A46", "#8C9460"];
    const cl = [], limb = (x0, y0, x1, y1, w0, w1) => { for (let i = 0; i < 24; i++) { const u = i / 24, v = (i + 1) / 24; c.lineWidth = (w0 + (w1 - w0) * u) * S; c.beginPath(); c.moveTo(X(x0 + (x1 - x0) * u), Y(y0 + (y1 - y0) * Math.pow(u, 0.8))); c.lineTo(X(x0 + (x1 - x0) * v), Y(y0 + (y1 - y0) * Math.pow(v, 0.8))); c.stroke(); } };
    c.strokeStyle = "#3B2718"; c.lineCap = "round";
    limb(0, -0.2, f[0], f[1], 0.56, 0.42); // le tronc, puis les charpentières
    for (let i = 0; i < 13; i++) { // des masses le long de charpentières plausibles, puis dans la coque de la cime
      const a = -1.45 + (2.9 * (i + 0.5)) / 13 + 0.12 * (r() - 0.5), ex = cx + Math.sin(a) * rx * (0.8 + 0.25 * r()), ey = cy + Math.cos(a) * ry * (0.75 + 0.3 * r()) - 0.3;
      if (i % 4 === 1) limb(f[0], f[1] - 0.1, ex, ey, 0.3, 0.05); else limb(f[0] + (ex - f[0]) * 0.3, f[1] + (ey - f[1]) * 0.38, ex, ey, 0.09, 0.02);
      for (let u = 0.38; u < 1.02; u += 0.11) cl.push([f[0] + (ex - f[0]) * u + 0.5 * (r() - 0.5), f[1] + (ey - f[1]) * Math.pow(u, 0.8) + 0.5 * (r() - 0.5), 0.35 + 0.4 * u]);
    }
    for (let i = 0; i < 46; i++) { const a = r() * Math.PI * 2, q = 0.45 + 0.55 * Math.sqrt(r()); cl.push([cx + Math.cos(a) * rx * q, cy + Math.sin(a) * ry * q, 0.5 + 0.3 * r()]); }
    cl.sort((p, q) => p[1] - q[1]);
    for (const [px, py, rad] of cl) {
      const lit = Math.min(1, Math.max(0, 0.42 + (py - cy) / (1.5 * ry) + 0.25 * (r() - 0.5))); // le bas de la cime, à l'ombre : plus sombre derrière le carton
      for (let j = 0; j < 44; j++) {
        const a = r() * Math.PI * 2, d = rad * Math.sqrt(-2 * Math.log(1 - 0.98 * r())) * 0.6, x = px + Math.cos(a) * d, y = py + Math.sin(a) * d * 0.8;
        c.fillStyle = cols[Math.min(5, Math.max(0, Math.floor(lit * 3.2 + r() * 2.6)))];
        c.save(); c.translate(X(x), Y(y)); c.rotate(Math.PI / 2 + (r() - 0.5) * 1.5);
        c.beginPath(); c.ellipse(0, 0, (0.12 + 0.06 * r()) * S, (0.04 + 0.02 * r()) * S, 0, 0, Math.PI * 2); c.fill(); c.restore();
      }
    }
    g.clearRect(0, 0, w, h);
    g.filter = "blur(4.5px)";
    g.drawImage(tmp, 0, 0);
    g.filter = "none";
  }, 1024, 1024, { key: "afrique-bokeh-crown-5", srgb: true });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(13, 13), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  m.position.set(0, 6.5, 0.8);
  m.renderOrder = 500; // après le bois et le sol, avant le ciel
  return m;
}

export default {
  id: "s8-fruit", start: 64, end: 70, transitionIn: { type: "cut" },

  async build(ctx) {
    const { THREE, ease, at } = ctx;
    const W = world(ctx, { flowers: false });
    const { scene, camera, T, baseY, rig } = W;
    T.setGrowth(1);
    T.group.children.forEach((o) => { o.visible = false; }); // l'arbre réel, trop fin pour le flou du moteur, cède la place à l'arbre peint flou
    T.group.add(bokehCrown(ctx, T));
    camera.near = 0.05; camera.far = 600;
    rig.fill.intensity = 1.6; rig.fill.color.set("#FFE2B8");
    rig.fill.position.set(3, baseY + 9, 30);
    scene.environmentIntensity = 0.95; // l'or à la feuille vit de ses reflets
    const V = (x, y, z) => new THREE.Vector3(x, y, z);

    /* le rameau : il entre par le haut à droite et ploie sous les fruits ; écorce, nœuds renflés à chaque départ */
    const O = V(0.5, baseY + 5.3, 15);
    const curve = new THREE.CatmullRomCurve3([V(0.66, 0.52, -0.08), V(0.42, 0.37, -0.04), V(0.2, 0.21, 0), V(0, 0.1, 0.01), V(-0.2, 0.06, 0), V(-0.4, 0.08, -0.03)].map((p) => p.add(O)));
    const FRUITS = [[0.5, 0.074, 0.055, 0.0, 0.5, 0.06], [0.74, 0.056, 0.045, -0.03, 2.3, -0.1], [0.3, 0.06, 0.05, -0.045, -0.9, 0.12]]; // u, taille, pédoncule, dz, tour, penché
    const LEAVES = [[0.1, 70, 0.85, -0.25], [0.2, 128, 0.95, 0.15], [0.3, 52, 0.8, -0.3], [0.4, 118, 0.9, -0.1], [0.66, 100, 0.8, 0.2], [0.8, 62, 0.75, -0.2], [0.88, 150, 0.85, 0.1], [0.99, 175, 0.9, -0.05], [0.95, 215, 0.7, -0.3]];
    const nodes = [...FRUITS.map((f) => f[0]), ...LEAVES.map((l) => l[0]), 0.56];
    const twigR = (u) => {
      let k = 0;
      for (const n of nodes) k = Math.max(k, Math.exp(-(((u - n) / 0.011) ** 2)));
      return (0.0118 - 0.0058 * u) * (1 + 0.3 * k + 0.05 * ctx.noise.simplex2(u * 40, 3));
    };
    const bark = ctx.mat.bark({ repeat: [1, 1], color: "#C2B29C" });
    bark.normalScale.multiplyScalar(0.6);
    scene.add(new THREE.Mesh(taperTube(THREE, curve, 160, 14, twigR, [1, 14]), bark));

    /* les mangues : chacune pend à un pédoncule court, effilé, doucement courbe, parti d'un nœud */
    const stemMat = new THREE.MeshStandardMaterial({ color: "#6A6238", roughness: 0.75 });
    const skin = mangoSkin(ctx), fruitGeo = mangoGeometry(ctx);
    const fruits = FRUITS.map(([u, r, sl, dz, turn, tilt], i) => {
      const mat = gilding(ctx, new THREE.MeshStandardMaterial({ map: skin, roughness: 0.46, metalness: 0 }), { origin: [0.55 - 0.5 * i, 0.9 - 0.5 * i, 0.5], span: 2.5, freq: 3.2 });
      const m = new THREE.Mesh(fruitGeo, mat);
      const top = curve.getPointAt(u), side = i % 2 ? -1 : 1;
      m.scale.setScalar(r);
      m.rotation.set(0.08, turn, tilt);
      const hang = V(0, 1.15 * r, 0).applyEuler(m.rotation);                  // de son centre à l'attache du pédoncule
      const b = top.clone().add(V(side * 0.014, -sl, dz));
      m.position.copy(b).sub(hang);
      const sc = new THREE.QuadraticBezierCurve3(top.clone().add(V(0, -twigR(u) * 0.5, 0)), top.clone().add(V(side * 0.02, -sl * 0.42, dz * 0.4)), b.clone().add(V(0, -0.004, 0)));
      scene.add(m, new THREE.Mesh(taperTube(THREE, sc, 16, 8, (v) => 0.0046 - 0.0022 * v + 0.0016 * Math.exp(-(((1 - v) / 0.12) ** 2)) + 0.0014 * Math.exp(-((v / 0.1) ** 2))), stemMat));
      return { m, mat, r };
    });
    const hero = fruits[0].m.position.clone();

    /* les feuilles : limbe le long de +Z local, face supérieure +Y local -> tournée vers l'objectif */
    const leafGeo = mangoLeafGeometry(ctx), leafMap = mangoLeafMap(ctx);
    const leafMaterial = () => new THREE.MeshStandardMaterial({ map: leafMap, vertexColors: true, roughness: 0.5, metalness: 0 });
    const place = (mesh, u, deg, scale, lean, roll = 0) => {
      const a = (deg * Math.PI) / 180;
      const z = V(Math.cos(a), Math.sin(a), lean).normalize(), y = V(0, 0, 1).addScaledVector(z, -z.z).normalize(), x = y.clone().cross(z);
      mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), roll));
      mesh.position.copy(curve.getPointAt(u));
      mesh.scale.setScalar(scale);
      scene.add(mesh);
      return mesh;
    };
    const plainLeaf = leafMaterial();
    LEAVES.forEach(([u, deg, sc, lean], i) => place(new THREE.Mesh(leafGeo, plainLeaf), u, deg, sc, lean, 0.5 * Math.sin(i * 2.4)));
    const leafMat = gilding(ctx, leafMaterial(), { origin: [0, 0, 0], span: 0.25, freq: 38 });
    const leaf = place(new THREE.Mesh(leafGeo, leafMat), 0.56, 78, 0.95, 0.12, -0.25);
    const leaf0 = leaf.position.clone(), leafQ = leaf.quaternion.clone(), qTmp = new THREE.Quaternion(), eTmp = new THREE.Euler();

    const camA = hero.clone().add(V(0.34, 0.06, 2.35)), camB = hero.clone().add(V(0.1, 0.07, 1.8));
    const tgt = V(0, 0, 0), pos = V(0, 0, 0);

    return {
      scene, camera,
      update(t) {
        T.setGrowth(1); T.setTime(t);
        const u = at(t, 0, 5.6, ease.inOutSine), fall = at(t, 5.45, 6.0, ease.inCubic);
        pos.lerpVectors(camA, camB, u);
        tgt.copy(hero).add(V(-0.03, -0.06 - 2.6 * fall, 0));
        camera.position.copy(pos);
        camera.fov = 20;
        camera.updateProjectionMatrix();
        camera.lookAt(tgt);
        fruits.forEach((f, i) => f.mat.userData.setReveal(-0.35 + 1.75 * at(t, 0.8 + 0.5 * i, 3.2 + 0.25 * i, ease.inOutSine)));
        // la feuille : se dore 3,6 -> 4,8 s, se détache à 5,5 s
        leafMat.userData.setReveal(-0.35 + 1.75 * at(t, 3.6, 4.8, ease.inOutSine));
        const d = Math.max(0, t - 5.5);
        leaf.position.copy(leaf0).add(V(0.05 * Math.sin(d * 9), -3.2 * d * d - 0.25 * d, 0.03 * Math.sin(d * 7)));
        eTmp.set(5 * d + 0.03 * Math.sin(t * 1.7), 3 * d, 2 * d + 0.03 * Math.sin(t * 2.3));
        leaf.quaternion.copy(leafQ).multiply(qTmp.setFromEuler(eTmp));
      },
      look(t) {
        const inF = 1 - at(t, 0, 0.3, ease.outCubic), fall = at(t, 5.45, 6.0, ease.inCubic);
        const focus = camera.position.distanceTo(hero);
        return {
          exposure: 0.95, contrast: 1.06, saturation: 1.08, vignette: 0.26, bloom: { strength: 0.45, threshold: 1.0 },
          dof: fall > 0.3 ? null : { focus, range: 0.3, maxBlur: 6.4 }, // 6,4 px : pas de 1 texel entre les prises du flou, plus de peigne
          warp: fall > 0 ? { haze: 0, smear: 0.1 * fall } : null,
          fade: inF, fadeColor: SEAM_LEAF,
        };
      },
    };
  },
};
