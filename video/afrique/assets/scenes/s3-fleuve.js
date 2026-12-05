/* s3-fleuve · 14 – 24 s · LA GRAND-MÈRE ET LE FLEUVE LOINTAIN, puis LE SANG DANS LES SILLONS.
 * A (14 – 18) : la statue de terre cuite chante au bord de l'eau, au crépuscule, loin, de l'autre côté du fleuve ; lent recul.
 *   Le vers est posé sur l'eau (15,0 – 17,7), jamais sur elle.
 * B (18 – 24) : un champ labouré ; sept filets de sang noir, déjà en marche à l'ouverture du plan, descendent au fond des
 *   sillons depuis l'horizon et passent sous l'objectif (raccord #141820). */
import * as FIG from "../kits/figures.js";
import { soil } from "../kits/soil.js";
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
    const rig = ctx.lightRig(scene, {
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

    /* ---- B : le champ labouré (à x = 300) ; le sang noir court AU FOND de sept sillons ----
     * Pas de maillage pour le liquide : il est peint par le matériau du sol, là où le fond du sillon passe sous le niveau
     * de la coulée (rive irrégulière, terre mouillée sur les deux berges, surface en creux, jamais un tube). */
    const X0 = 300, PITCH = 1.15, AMP = 0.13;
    // profil d'un billon : -1 au fond (plat) du sillon, +1 à la crête ; a = abscisse en pas de sillon (même formule dans le shader)
    const prof = (a) => -1 + 2 * Math.pow((1 - Math.cos(a * 2 * Math.PI)) / 2, 1.3);
    const furrow = (x, z) => AMP * prof((x - X0) / PITCH) + 0.03 * ctx.noise.fbm2(x * 0.3, z * 0.1, 2);
    // mottes : la texture de base est isotrope et presque unie (étirée ou contrastée, elle se lisait en poils couchés) ;
    // les mottes sont peintes par le shader, en mètres monde, à deux échelles, et s'effacent avec la distance
    const fieldMat = soil(ctx, { stops: [[0, "#8D5036"], [0.5, "#93573A"], [1, "#995D3E"]], repeat: [14, 12], normal: 0.0, roughness: 0.96, seed: 61, scale: 12, warp: 0 });
    fieldMat.normalScale.set(0.2, 0.2); // soleil à 5 degrés : le moindre relief de texture zèbre le sol
    const noiseTex = ctx.memo("s3-fleuve|bruit-1", () => {
      const n = 256, r = ctx.tex.fbmHeight({ size: n, scale: 6, octaves: 4, seed: 41 }).data, g = ctx.tex.fbmHeight({ size: n, scale: 3, octaves: 3, seed: 43 }).data;
      const px = new Uint8Array(n * n * 4);
      for (let i = 0; i < n * n; i++) { px[i * 4] = r[i] * 255; px[i * 4 + 1] = g[i] * 255; px[i * 4 + 3] = 255; }
      const t = new THREE.DataTexture(px, n, n, THREE.RGBAFormat);
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
      return t;
    });
    // z de la pointe à t = 4,0 (le plan s'ouvre sur des coulées déjà en marche), vitesse en m/s ; sillons -3 … +3
    const flows = [-42, -27, -33, -29, -35, -25, -46].map((z4, i) => ({ z4, speed: [6.4, 5.7, 6.7, 6.1, 7.0, 5.5, 6.2][i] }));
    const uField = { uFront: { value: flows.map(() => -999) }, uNoise: { value: noiseTex }, uTime: { value: 0 },
      uLiq: { value: new THREE.Vector3(0.1, 0.019, 0.016) }, uSheen: { value: new THREE.Vector3(0.09, 0.012, 0.01) } };
    fieldMat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uField);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vFP;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFP = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
        varying vec3 vFP; uniform float uFront[ 7 ]; uniform sampler2D uNoise; uniform float uTime; uniform vec3 uLiq; uniform vec3 uSheen;`)
        .replace("#include <map_fragment>", `#include <map_fragment>
        float fa = ( vFP.x - ${X0.toFixed(1)} ) / ${PITCH};
        float fk = floor( fa + 0.5 );
        vec2 nzF = texture2D( uNoise, vFP.xz * vec2( 0.31, 0.31 ) ).rg;                     // grain fin : la rive
        vec2 nzW = texture2D( uNoise, vFP.xz * vec2( 0.11, 0.035 ) + 0.37 ).rg;  // ondes larges : flaques et étranglements
        float nzE = texture2D( uNoise, vFP.xz * vec2( 0.3, 0.1 ) + 0.61 ).r;       // la rive : ondulations longues (pas de dents)
        float fA = fa - fk - 0.03 * sin( vFP.z * 0.5 + fk * 2.1 ) - 0.04 * ( nzW.g - 0.5 ); // le filet serpente au fond
        float fP = -1.0 + 2.0 * pow( ( 1.0 - cos( 6.28318 * fA ) ) * 0.5, 1.3 );
        // sec et clair en crête, humide et sombre au fond
        diffuseColor.rgb *= mix( vec3( 0.74, 0.66, 0.62 ), vec3( 1.12, 1.07, 1.0 ), smoothstep( -0.7, 0.8, fP + ( nzF.r - 0.5 ) * 0.3 ) );
        // marbrure douce de la terre (taches de 30 cm à 1 m, étirées en profondeur : la vue rasante les écrase) ; aucun grain fin,
        // qui se lisait en poils couchés : les mottes sont de vrais volumes posés sur les billons
        float cD = length( cameraPosition - vFP );
        float c2 = texture2D( uNoise, vFP.xz * vec2( 0.9, 0.22 ) + 0.21 ).g, c3 = texture2D( uNoise, vFP.xz * vec2( 0.23, 0.06 ) + 0.57 ).r;
        diffuseColor.rgb *= 1.0 + ( ( c2 - 0.5 ) * 0.22 + ( c3 - 0.5 ) * 0.2 ) * ( 1.0 - smoothstep( 20.0, 70.0, cD ) );
        float liq = 0.0, film = 0.0;
        int fi = int( fk ) + 3;
        if ( fi >= 0 && fi < 7 ) {
          float fd = uFront[ fi ] - vFP.z + ( nzW.g - 0.5 ) * 0.9;                      // distance derrière la pointe
          float fs = smoothstep( -3.5, 3.0, fd );
          float lv = mix( -1.3, -0.86 + 0.26 * ( nzW.r - 0.5 ), fs );             // sous le fond devant la pointe (aucune flaque détachée), puis le niveau monte : une langue, puis la coulée
          float fe = lv - ( fP + ( nzE - 0.5 ) * 0.24 * smoothstep( 0.0, 0.1, abs( fA ) ) * ( 1.0 - 0.75 * smoothstep( 14.0, 40.0, cD ) ) ); // > 0 : sous le niveau ; le bruit de rive est nul dans l'axe : aucune flaque détachée devant la pointe
          float fw = max( fwidth( fe ) * 1.2, 0.02 );
          liq = smoothstep( -fw, fw, fe );
          film = 1.0 - smoothstep( 0.0, 0.2, fe );                                // film mince près des rives, profond et plus noir au milieu
          // les deux berges : une frange imbibée, au bord net et irrégulier, puis une terre humide qui s'éclaircit en montant
          float fb = -fe + ( nzE - 0.5 ) * 0.4 + ( nzW.r - 0.5 ) * 0.2, fg = smoothstep( 0.3, 0.75, fs );
          float soak = fg * ( 1.0 - smoothstep( 0.3, 0.42, fb ) ), damp = fg * ( 1.0 - smoothstep( 0.3, 1.2, fb ) );
          diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.62, 0.56, 0.54 ), damp ) * mix( vec3( 1.0 ), vec3( 0.6, 0.34, 0.32 ), soak );
        }`)
        .replace("#include <opaque_fragment>", `if ( liq > 0.0 ) {
          // sang noir : un grenat presque noir, plus clair en film mince ; un reflet rouge seulement à l'angle rasant, aucun blanc
          vec3 fV = normalize( cameraPosition - vFP );
          float fFr = pow( 1.0 - clamp( fV.y, 0.0, 1.0 ), 7.0 );
          float fRun = texture2D( uNoise, vec2( vFP.x * 1.7, ( vFP.z - uTime * 6.0 ) * 0.12 ) ).r;  // des filets qui courent
          vec3 liqCol = uLiq * ( 0.82 + 0.43 * film ) * ( 0.96 + 0.08 * fRun ) + uSheen * fFr * ( 0.5 + fRun );
          outgoingLight = mix( outgoingLight, liqCol, liq );
        }
        #include <opaque_fragment>`);
    };
    fieldMat.customProgramCacheKey = () => "s3-champ-sang-noir-7";
    const field = ctx.ground({ size: [60 * PITCH, 170], segments: [720, 140], heightFn: (x, z) => furrow(x + X0, z - 55), material: fieldMat });
    field.position.set(X0, 0, -55);
    // les mottes : de vrais volumes (2 à 8 cm), sur les flancs et les crêtes, denses devant la caméra ; le soleil rasant leur
    // donne un côté clair, un côté sombre et une ombre portée : c'est ce qui fait lire de la terre et non du tissu
    const clods = ctx.memo("s3-fleuve|mottes-3", () => {
      let sd = 9173; const rnd = () => ((sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296);
      const N = 30000, g = new THREE.IcosahedronGeometry(1, 1), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
      const im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: "#B07050", roughness: 1, metalness: 0 }), N);
      let n = 0;
      while (n < N) {
        const z = 11.5 - 46 * Math.pow(rnd(), 1.5), x = X0 + (rnd() - 0.5) * (5 + (12 - z) * 0.75);
        const pr = prof((x - X0) / PITCH);
        if (pr < -0.55 && rnd() < 0.92) continue; // le fond des sillons reste libre : c'est le lit des coulées
        const r = 0.009 + 0.03 * Math.pow(rnd(), 3);
        e.set(rnd() * 6.28, rnd() * 6.28, rnd() * 6.28); q.setFromEuler(e);
        sc.set(r * (0.8 + 0.7 * rnd()), r * (0.62 + 0.33 * rnd()), r * (0.8 + 0.7 * rnd()));
        v.set(x, furrow(x, z) + sc.y * 0.1, z);
        im.setMatrixAt(n, m.compose(v, q, sc));
        const k = 0.9 + 0.2 * rnd(); im.setColorAt(n, col.setRGB(k, k * (0.96 + 0.06 * rnd()), k * 0.95));
        n++;
      }
      im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true;
      return im;
    });
    clods.castShadow = true; clods.receiveShadow = true; clods.frustumCulled = false;
    const partB = new THREE.Group();
    partB.add(field, clods);
    scene.add(partB);

    /* elle est loin, de l'autre côté de l'eau, dans le tiers haut du cadre : le fleuve occupe le bas et porte le vers */
    const keysA = [
      { t: 0, pos: [9.5, 1.5, 25], target: [0, 0.78, 1], fov: 24 },
      { t: 4.0, pos: [13.5, 1.9, 36], target: [0, 0.3, 1], fov: 24 },
    ];
    const keysB = [
      { t: 4.0, pos: [X0 + 0.38, 1.55, 12], target: [X0, 0.1, -34], fov: 36 },
      { t: 8.2, pos: [X0 + 0.42, 1.38, 8.2], target: [X0 + 0.03, -0.1, -20], fov: 38 },
      { t: 10, pos: [X0 + 0.44, 1.28, 7.4], target: [X0 + 0.08, -0.15, -7], fov: 40, ease: "inCubic" },
    ];

    return {
      scene, camera,
      update(t) {
        const B = t >= 4;
        partA.visible = !B; fig.mesh.visible = !B; partB.visible = B;
        rig.hemi.intensity = B ? 2.0 : 0.6; scene.environmentIntensity = B ? 1.0 : 0.6; // le champ : la terre reste rouge dans l'ombre des billons
        ctx.fly(camera, B ? keysB : keysA, t, { drift: 0.02, seed: B ? 9 : 6 });
        waterMat.userData.setTime(t); grassA.setTime(t);
        for (let i = 0; i < flows.length; i++) uField.uFront.value[i] = flows[i].z4 + (t - 4) * flows[i].speed;
        uField.uTime.value = t;
      },
      look(t) {
        const inF = 1 - at(t, 0, 0.35, ease.outCubic), outF = at(t, 9.5, 9.96, ease.inCubic);
        if (t < 4) return { exposure: 1.0, contrast: 1.05, vignette: 0.26, bloom: { strength: 0.3 + 0.6 * inF, threshold: 1.1 }, fade: inF, fadeColor: SEAM_GLITTER,
          dof: { focus: camera.position.length(), range: 9, maxBlur: 6 } };
        return { exposure: 0.92, contrast: 1.08, saturation: 1.05, vignette: 0.18, bloom: { strength: 0.25, threshold: 1.1 }, fade: outF, fadeColor: SEAM_NIGHT };
      },
    };
  },
};
