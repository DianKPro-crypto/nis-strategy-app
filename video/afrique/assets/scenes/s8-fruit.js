/* s8-fruit · 64 – 70 s · LE FRUIT. Macro sur un rameau, l'arbre flou derrière : les fruits de l'arbre prennent, carré après carré, la feuille d'or
 * (64,8 – 67,2 s) — sauf une plage restée verte et des stries grenat : « l'amère saveur ». Une goutte de sève ambrée
 * tombe à 66,8 s. À 69,5 s une feuille dorée se détache ; raccord 70,0 s dans son sillage (filé vertical). */
import { world } from "./_arbre.js";
import { leaf as heroLeaf } from "../kits/tree.js";
import { SEAM_LEAF } from "./s7-repousse.js";

/** Dorure « au carré » d'un MeshStandardMaterial (UV) : userData.setReveal(x), x = rayon dans l'espace UV depuis origin. */
export function gilding(ctx, material, { squares = [18, 12], origin = [0.3, 0.7], bitter = 1 } = {}) {
  const { THREE } = ctx;
  const U = { uRev: { value: -1 }, uSq: { value: new THREE.Vector2(...squares) }, uOr: { value: new THREE.Vector2(...origin) }, uBitter: { value: bitter },
    uGold: { value: new THREE.Color("#E3B34C") }, uGarnet: { value: new THREE.Color("#5A0E12") } };
  material.defines = { ...(material.defines || {}), USE_UV: "" };
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>
uniform float uRev; uniform vec2 uSq; uniform vec2 uOr; uniform float uBitter; uniform vec3 uGold; uniform vec3 uGarnet;
float gHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float gGild; float gStreak;`)
      .replace("#include <map_fragment>", `#include <map_fragment>
{
  vec2 cell = floor(vUv * uSq); vec2 cc = (cell + 0.5) / uSq;
  float ord = distance(cc, uOr) + (gHash(cell) - 0.5) * 0.22;
  gGild = 1.0 - smoothstep(uRev - 0.03, uRev, ord);
  float gPatch = smoothstep(0.17, 0.11, distance(vUv, vec2(0.36, 0.38)) + 0.03 * gHash(cell));
  gGild *= 1.0 - gPatch * uBitter;
  gStreak = uBitter * step(0.9, gHash(vec2(floor(vUv.x * 70.0), 3.0))) * smoothstep(0.85, 0.3, vUv.y) * step(0.3, gHash(vec2(floor(vUv.x * 70.0), floor(vUv.y * 9.0))));
  vec3 g = uGold * (0.92 + 0.16 * gHash(cell + 3.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(g, uGarnet, gStreak), gGild);
}`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, mix(0.3, 0.5, gStreak), gGild);")
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 1.0 - gStreak, gGild);")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += uGold * gGild * (1.0 - gStreak) * 0.16;");
  };
  material.customProgramCacheKey = () => "gilding";
  material.userData.setReveal = (x) => { U.uRev.value = x; };
  return material;
}

export default {
  id: "s8-fruit", start: 64, end: 70, transitionIn: { type: "cut" },

  async build(ctx) {
    const { THREE, ease, at } = ctx;
    const W = world(ctx, { flowers: false });
    const { scene, camera, T, baseY, rig } = W;
    T.setGrowth(1);
    camera.near = 0.05; camera.far = 600;
    rig.fill.intensity = 1.6; rig.fill.color.set("#FFE2B8");
    rig.fill.position.set(3, baseY + 9, 30);
    const V = (x, y, z) => new THREE.Vector3(x, y, z);

    /* le rameau : il entre par le haut à droite et ploie sous les fruits (la courbe du dos) */
    const O = V(0.5, baseY + 5.3, 15);
    const curve = new THREE.CatmullRomCurve3([V(0.66, 0.52, -0.08), V(0.42, 0.37, -0.04), V(0.2, 0.21, 0), V(0, 0.1, 0.01), V(-0.2, 0.06, 0), V(-0.4, 0.08, -0.03)].map((p) => p.add(O)));
    const wood = new THREE.MeshStandardMaterial({ color: "#2A1E16", roughness: 0.9 });
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 60, 0.0065, 8), wood));

    const fruitGeo = (() => {
      const g = new THREE.SphereGeometry(1, 56, 40);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const k = 1 + 0.16 * y + 0.05 * ctx.noise.simplex3(x * 2.2, y * 2.2, z * 2.2);
        p.setXYZ(i, x * k * (1 - 0.1 * y), y * 1.22, z * k * (1 - 0.1 * y));
      }
      g.computeVertexNormals();
      return g;
    })();
    const fruits = [[0.5, 0.078, 0.135, [0.3, 0.72], 0], [0.74, 0.058, 0.105, [0.6, 0.6], -0.03], [0.3, 0.064, 0.12, [0.5, 0.8], -0.045]].map(([u, r, drop, origin, dz], i) => {
      const mat = gilding(ctx, new THREE.MeshStandardMaterial({ color: "#5C6B24", roughness: 0.55, metalness: 0 }), { origin, bitter: i === 0 ? 1 : 0.6 });
      const m = new THREE.Mesh(fruitGeo, mat);
      const top = curve.getPoint(u);
      m.position.copy(top).add(V(0, -drop - r * 0.6, dz));
      m.scale.setScalar(r);
      m.rotation.set(0.1 * i, 0.6 + 1.3 * i, 0.08 - 0.1 * i);
      const b = m.position.clone().add(V(0, r * 1.18, 0));
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.004, top.distanceTo(b), 6), wood);
      stem.position.copy(top).add(b).multiplyScalar(0.5);
      stem.quaternion.setFromUnitVectors(V(0, 1, 0), top.clone().sub(b).normalize());
      scene.add(m, stem);
      return { m, mat, r };
    });
    const hero = fruits[0].m.position.clone();

    /* les feuilles : limbe le long de +Z local, face supérieure +Y local -> tournée vers l'objectif */
    const L = heroLeaf(ctx);
    const place = (mesh, u, deg, scale, lean) => {
      const a = (deg * Math.PI) / 180;
      const z = V(Math.cos(a), Math.sin(a), lean).normalize(), y = V(0, 0, 1).addScaledVector(z, -z.z).normalize(), x = y.clone().cross(z);
      mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
      mesh.position.copy(curve.getPoint(u));
      mesh.scale.setScalar(scale);
      scene.add(mesh);
      return mesh;
    };
    [[0.1, 70, 0.85, -0.25], [0.2, 128, 0.95, 0.15], [0.3, 52, 0.8, -0.3], [0.4, 118, 0.9, -0.1], [0.66, 100, 0.8, 0.2], [0.8, 62, 0.75, -0.2], [0.88, 150, 0.85, 0.1], [0.99, 175, 0.9, -0.05], [0.95, 215, 0.7, -0.3]]
      .forEach(([u, deg, sc, lean]) => place(new THREE.Mesh(L.geometry, L.material), u, deg, sc, lean));
    const leafMat = gilding(ctx, new THREE.MeshStandardMaterial({ color: "#4E7F35", roughness: 0.6, metalness: 0, side: THREE.DoubleSide }), { squares: [7, 14], origin: [0.5, 0.0], bitter: 0 });
    const leaf = place(new THREE.Mesh(L.geometry, leafMat), 0.56, 78, 0.95, 0.12);
    const leaf0 = leaf.position.clone(), leafQ = leaf.quaternion.clone(), qTmp = new THREE.Quaternion(), eTmp = new THREE.Euler();

    const drop = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshStandardMaterial({ color: "#E8A23A", roughness: 0.04, metalness: 0, emissive: "#C97A1E", emissiveIntensity: 0.9 }));
    scene.add(drop);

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
        fruits.forEach((f, i) => f.mat.userData.setReveal(-0.1 + 1.25 * at(t, 0.8 + 0.5 * i, 3.2 + 0.25 * i, ease.inOutSine)));
        // la goutte de sève : perle 2,1 -> 2,8 s sous le fruit, puis tombe
        const grow = at(t, 2.1, 2.8, ease.outCubic), tf = Math.max(0, t - 2.8);
        drop.visible = t > 2.1 && tf < 1.2;
        drop.scale.set(0.011 * grow, 0.011 * grow * (1 + 0.5 * grow + 1.6 * Math.min(1, tf * 3)), 0.011 * grow);
        drop.position.copy(hero).add(V(0.006, -fruits[0].r * 1.28 - 0.012 * grow - 4.9 * tf * tf, 0.012));
        // la feuille : se dore 3,6 -> 4,8 s, se détache à 5,5 s
        leafMat.userData.setReveal(-0.1 + 1.4 * at(t, 3.6, 4.8, ease.inOutSine));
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
          dof: fall > 0.3 ? null : { focus, range: 0.3, maxBlur: 10 },
          warp: fall > 0 ? { haze: 0, smear: 0.1 * fall } : null,
          fade: inF, fadeColor: SEAM_LEAF,
        };
      },
    };
  },
};
