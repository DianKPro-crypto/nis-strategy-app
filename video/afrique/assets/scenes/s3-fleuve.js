/* s3-fleuve · 14 – 24 s · LA GRAND-MÈRE ET LE FLEUVE LOINTAIN, puis LE SANG DANS LES SILLONS.
 * A (14 – 18) : la statue de terre cuite chante au bord de l'eau, au crépuscule, loin, de l'autre côté du fleuve ; lent recul.
 *   Le vers est posé sur l'eau (15,0 – 17,7), jamais sur elle.
 * B (18 – 24) : un champ labouré ; sept coulées grenat, déjà en marche à l'ouverture du plan, descendent les sillons
 *   depuis l'horizon et passent sous l'objectif (raccord #141820). */
import * as FIG from "../kits/figures.js";
import { SEAM_GLITTER } from "./s2-allee.js";

const D = Math.PI / 180;
export const SEAM_NIGHT = "#141820";

export default {
  id: "s3-fleuve", start: 14, end: 24, transitionIn: { type: "cut" },

  async build(ctx) {
    const { THREE, ease, at } = ctx;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(24, ctx.aspect, 0.1, 900);
    const az = 14 * D, el = 5 * D;
    const sunDir = [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)];

    const sky = ctx.sky({ top: "#2F3A4C", horizon: "#DDA57C", bottom: "#3A4656", sunDir, sunColor: "#FFB877", sunSize: 0.03, sunGlow: 0.8, sunIntensity: 12, exponent: 0.5 });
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

    /* ---- A : la berge, l'eau, la grand-mère ---- */
    // presque une silhouette contre le couchant : terre cuite sombre et unie, le soleil ne fait qu'ourler le dos et le moussor
    const gmMat = FIG.terracotta(ctx, { color: "#8C4029", fire: "#6E3222", slip: "#9A4A31", dust: 0.3, env: 0.6 });
    const figCompile = gmMat.onBeforeCompile;
    gmMat.onBeforeCompile = (sh, r) => {
      figCompile(sh, r);
      // liseré : à l'angle rasant la terre accroche le couchant, surtout du côté du soleil (directionalLights[0] = la clé)
      sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        { float rimV = 1.0 - clamp( dot( normal, normalize( vViewPosition ) ), 0.0, 1.0 );
          float rimS = smoothstep( -0.35, 0.55, dot( normal, directionalLights[ 0 ].direction ) );
          totalEmissiveRadiance += vec3( 1.0, 0.5, 0.22 ) * ( pow( rimV, 3.0 ) * ( 0.12 + 0.88 * rimS ) * 0.9 ); }`);
    };
    gmMat.customProgramCacheKey = () => "s3-grand-mere-lisere";
    const fig = FIG.grandmother(ctx, { height: 4, material: gmMat });
    fig.mesh.rotation.y = -30 * D; // de trois quarts : on lit le dos qui s'arrondit et la tête penchée vers l'eau
    scene.add(fig.mesh);
    const edge = fig.anchors.feetWaterline[2] + 0.25;
    const heightFn = (x, z) => {
      const e = edge + ctx.noise.fbm2(x * 0.12, 3.1, 3) * 1.1;
      return -1.5 * ease.smoothstep(0, 3.2, z - e) + ctx.noise.fbm2(x * 0.3, z * 0.3, 3) * 0.06 + (ctx.noise.fbm2(x * 0.02 + 5, z * 0.02, 3) * 0.5 + 0.5) * 4 * ease.smoothstep(30, 90, -z);
    };
    const bank = ctx.ground({ size: 240, segments: 160, heightFn, material: ctx.mat.laterite({ repeat: 30 }) });
    const waterMat = ctx.mat.water({ color: "#3A4656", roughness: 0.1, repeat: 60, ripple: 0.3 });
    const water = new THREE.Mesh(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), waterMat);
    water.position.set(0, -0.4, 60);
    water.receiveShadow = true;
    const grassA = ctx.grass({
      count: 5000, area: [26, 9], center: [0, -3.2], heightRange: [0.4, 0.9], width: 0.05, colorBase: "#4A3A1C", colorTip: "#A8843E",
      wind: { dir: [1, 0.2], strength: 0.16, speed: 1.0, gust: 0.3, lean: 0.25 }, seed: 21, heightFn, sortFrom: [12, 22],
      exclude: (x, z) => Math.hypot(x, z) < 2.6,
    });
    const partA = new THREE.Group();
    partA.add(bank, water, grassA);
    scene.add(partA);

    /* ---- B : le champ labouré (à x = 300), cinq coulées ---- */
    const X0 = 300, PITCH = 1.15;
    const furrow = (x, z) => -0.17 * Math.cos(((x - X0) / PITCH) * 2 * Math.PI) + 0.035 * ctx.noise.fbm2(x * 0.7, z * 0.35, 3);
    const WET = [[0, "#2E140C"], [0.4, "#4E2213"], [0.75, "#6E321C"], [1, "#935033"]];
    const field = ctx.ground({ size: [70, 170], segments: [420, 120], heightFn: (x, z) => furrow(x + X0, z - 55), material: ctx.mat.laterite({ stops: WET, repeat: [22, 52], roughness: 0.9 }) });
    field.position.set(X0, 0, -55);
    /* une coulée : un ruban bombé dont la pointe arrondie est à l'origine locale et dont le corps part vers l'horizon (-z).
     * Le terrain le recoupe : la rive suit donc le relief du sillon. */
    const flowGeometry = (W, L) => {
      const NS = 160, NC = 8, pos = [], col = [], idx = [];
      for (let i = 0; i <= NS; i++) {
        const u = i / NS, d = L * u * u; // serré près de la pointe
        const w = W * Math.min(1, Math.sqrt(d / 1.6));
        for (let j = 0; j <= NC; j++) {
          const a = (j / NC) * 2 - 1;
          pos.push((a * w) / 2, 0.04 * (1 - a * a) * Math.min(1, 0.2 + d / 0.6), -d);
          // teinte : plus sombre aux rives et à la pointe, veinée dans la longueur
          const v = (0.5 + 0.5 * (1 - a * a)) * (0.82 + 0.3 * ctx.noise.fbm2(d * 0.35, a * 1.5 + 4, 3)) * (0.6 + 0.4 * Math.min(1, d / 1.2));
          col.push(v, v, v);
        }
      }
      for (let i = 0; i < NS; i++) for (let j = 0; j < NC; j++) {
        const p0 = i * (NC + 1) + j, p1 = p0 + NC + 1;
        idx.push(p0, p0 + 1, p1, p0 + 1, p1 + 1, p1);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
      g.setIndex(idx); g.computeVertexNormals();
      return g;
    };
    const blood = new THREE.MeshStandardMaterial({ color: "#3A0408", roughness: 0.3, metalness: 0, emissive: "#6A0612", emissiveIntensity: 0.4, envMapIntensity: 0.12, vertexColors: true });
    // le reflet du soleil reste un liseré chaud : il ne blanchit pas la coulée
    blood.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.rgb;").replace(
        "vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;",
        "vec3 totalSpecular = ( min( reflectedLight.directSpecular, vec3( 1.6 ) ) * 0.4 + reflectedLight.indirectSpecular ) * vec3( 1.0, 0.5, 0.36 );");
    };
    const flows = [];
    const flowGeo = flowGeometry(0.62, 125);
    [-3, -2, -1, 0, 1, 2, 3].forEach((k, i) => {
      const m = new THREE.Mesh(flowGeo, blood);
      m.position.set(X0 + k * PITCH, -0.112, -60);
      m.frustumCulled = false;
      // z de la pointe à t = 4,0 (le plan s'ouvre sur des coulées déjà en marche), vitesse en m/s
      flows.push({ m, z4: [-40, -25, -31, -27, -33, -23, -44][i], speed: [6.4, 5.7, 6.7, 6.1, 7.0, 5.5, 6.2][i] });
      scene.add(m);
    });
    const partB = new THREE.Group();
    partB.add(field);
    scene.add(partB);

    /* elle est loin, de l'autre côté de l'eau, dans le tiers haut du cadre : le fleuve occupe le bas et porte le vers */
    const keysA = [
      { t: 0, pos: [9.5, 1.5, 25], target: [0, 0.9, 1], fov: 24 },
      { t: 4.0, pos: [13.5, 1.9, 36], target: [0, 0.3, 1], fov: 24 },
    ];
    const keysB = [
      { t: 4.0, pos: [X0 + 0.1, 1.5, 12], target: [X0, 0.1, -34], fov: 36 },
      { t: 8.2, pos: [X0 + 0.3, 0.95, 7.5], target: [X0, -0.1, -16], fov: 40 },
      { t: 10, pos: [X0 + 0.32, 0.62, 6.4], target: [X0 + 0.1, -0.2, 1.5], fov: 44, ease: "inCubic" },
    ];

    return {
      scene, camera,
      update(t) {
        const B = t >= 4;
        partA.visible = !B; fig.mesh.visible = !B; partB.visible = B;
        ctx.fly(camera, B ? keysB : keysA, t, { drift: 0.02, seed: B ? 9 : 6 });
        waterMat.userData.setTime(t); grassA.setTime(t);
        for (const f of flows) {
          f.m.visible = B;
          f.m.position.z = f.z4 + (t - 4) * f.speed;
        }
      },
      look(t) {
        const inF = 1 - at(t, 0, 0.35, ease.outCubic), outF = at(t, 9.5, 9.96, ease.inCubic);
        if (t < 4) return { exposure: 1.0, contrast: 1.05, vignette: 0.26, bloom: { strength: 0.3 + 0.6 * inF, threshold: 1.1 }, fade: inF, fadeColor: SEAM_GLITTER,
          dof: { focus: camera.position.length(), range: 9, maxBlur: 6 } };
        return { exposure: 0.92, contrast: 1.08, saturation: 1.05, vignette: 0.3, bloom: { strength: 0.25, threshold: 1.1 }, fade: outF, fadeColor: SEAM_NIGHT };
      },
    };
  },
};
