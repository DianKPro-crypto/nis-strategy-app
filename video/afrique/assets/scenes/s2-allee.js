/* s2-allee · 4 – 14 s · L'ALLÉE DES GUERRIERS. Huit colosses de bronze en contre-jour du soir.
 * L'allée large tient d'abord (lente avancée, 4 – 8 s), puis on vient au pied du premier colosse : de près il n'est plus
 * qu'une silhouette ourlée de lumière chaude, le soleil (doux, sans disque dur) affleure son épaule à 10,2 s ; la grue monte
 * droit, le colosse s'enfonce sous le cadre, le soleil reste seul avec un fer de lance ; on bascule alors vers le fleuve qui
 * scintille (raccord 14,0 s dans l'éclat #FFE2A8). Bronze sans vert-de-gris ; pas de bloom dès qu'une silhouette se découpe
 * sur le soleil ou sur l'éclat du fleuve (c'est lui qui bavait sur la tête). */
import * as FIG from "../kits/figures.js";
import { SEAM_BRONZE } from "./s1-seuil.js";
import { track } from "../kits/cam.js";

const D = Math.PI / 180;
export const SEAM_GLITTER = "#FFE2A8";

export default {
  id: "s2-allee", start: 4, end: 14, transitionIn: { type: "cut" },

  async build(ctx) {
    const { THREE, ease, at } = ctx;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(22, ctx.aspect, 0.1, 900);
    const PH = 1.1, az = -8 * D, el = 16 * D;
    const sunDir = [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)];

    const sky = ctx.sky({ top: "#55657A", horizon: "#E9C58E", bottom: "#6B4A2E", sunDir, sunColor: "#FFC98A", sunSize: 0.03, sunGlow: 0.75, sunIntensity: 14, exponent: 0.5 });
    scene.add(sky);
    scene.environment = ctx.envFromSky(sky);
    scene.environmentIntensity = 0.55;
    scene.fog = new THREE.FogExp2("#D9A56B", 0.0085);
    sky.material.uniforms.uSunIntensity.value = 0; // plus de disque dur et brûlé : le soleil est le halo ci-dessous

    /* le soleil : un cœur chaud au bord fondu et son auréole, peints sur le fond du ciel (les figures le masquent net) */
    const S = new THREE.Vector3(...sunDir), U = new THREE.Vector3(0, 1, 0).cross(S).normalize(), V = S.clone().cross(U);
    const sunGeo = new THREE.BufferGeometry();
    sunGeo.setAttribute("position", new THREE.Float32BufferAttribute([[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([a, b]) => S.clone().addScaledVector(U, a * 0.4).addScaledVector(V, b * 0.4).toArray()), 3));
    sunGeo.setIndex([0, 1, 2, 0, 2, 3]);
    const sun = new THREE.Mesh(sunGeo, new THREE.ShaderMaterial({
      uniforms: { uDir: { value: S }, uCol: { value: new THREE.Color("#FF781A") }, uK: { value: 0 } },
      vertexShader: "varying vec3 vDir; void main() { vDir = position; gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0)).xyww; }",
      fragmentShader: "uniform vec3 uDir; uniform vec3 uCol; uniform float uK; varying vec3 vDir; void main() { float a = acos(clamp(dot(normalize(vDir), uDir), -1.0, 1.0)); gl_FragColor = vec4(uCol * uK * (2.2 * (1.0 - smoothstep(0.008, 0.027, a)) + 0.8 * exp(-a * a / 0.0034)), 1.0); }",
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide,
    }));
    sun.frustumCulled = false; sun.renderOrder = 1001;
    scene.add(sun);

    const rig = ctx.lightRig(scene, {
      center: [0, 3, 6],
      key: { color: "#FFC98A", intensity: 3.3, dir: sunDir, shadow: true, shadowSize: 2048, shadowBox: 13, shadowFar: 110 },
      rim: { color: "#9DB4D6", intensity: 0.5, dir: [-0.7, 0.35, -0.62] }, // du côté du soleil : c'est lui qui ourle les silhouettes
      fill: { color: "#E9C58E", intensity: 0.32, dir: [0.2, 0.25, 1] },
      hemi: { sky: "#6E7F93", ground: "#7B3A22", intensity: 0.5 },
    });
    const rimCool = new THREE.Color("#9DB4D6"), rimWarm = new THREE.Color("#FFB877");

    const heightFn = (x, z) =>
      ctx.noise.fbm2(x * 0.05, z * 0.05, 3) * 0.35 * ease.smoothstep(5, 16, Math.abs(x))
      - 1.6 * ease.smoothstep(40, 54, -z) + 7 * ease.smoothstep(260, 380, -z) * (0.6 + 0.4 * ctx.noise.fbm2(x * 0.01, 3.3, 3));
    scene.add(ctx.ground({ size: 900, segments: 160, heightFn, material: ctx.mat.laterite({ repeat: 110 }) }));
    const waterMat = ctx.mat.water({ color: "#6A5A4A", roughness: 0.16, repeat: 90, ripple: 0.45 });
    const water = new THREE.Mesh(new THREE.PlaneGeometry(900, 520).rotateX(-Math.PI / 2), waterMat);
    water.position.set(0, -0.45, -300);
    scene.add(water);

    /* les huit colosses, deux rangs, tournés vers celui qui entre. Un seul bronze, sans vert-de-gris (il se lisait comme
     * une doublure verte entre les plis). Socles sculptés ici : celui du kit porte un trait de ciseau plus fin que sa
     * maille, qui ressort en tirets pâles. */
    const bronze = FIG.bronze(ctx, { patina: 0 }), stone = FIG.stone(ctx, {});
    const socle = (seed) => new THREE.Mesh(FIG.sculpt(ctx, {
      key: `allee-socle-1|${seed}`, parts: [{ type: "box", c: [0, PH / 2 - 0.1, 0], half: [1.35, PH / 2 + 0.1, 1.15], round: 0.035, blend: 0 }],
      seed, floor: -0.05, groundCavity: false, cell: 0.05625, maxTris: 9000,
      facets: { strength: 0.9, size: 0.3, stretch: [1, 1, 1], maxDev: 0.016, lumps: 0.005, lumpScale: 9, bias: 0.4 },
    }), stone);
    const spots = [
      [-3.6, 8, 4.7, 0, "hero", false], [3.7, 8, 5.0, 1, "hero", true],
      [-3.7, -2, 5.2, 2, "far", false], [3.6, -2, 4.4, 0, "far", true],
      [-3.6, -12, 4.5, 1, "far", false], [3.7, -12, 4.9, 2, "far", true],
      [-3.7, -22, 4.8, 0, "far", false], [3.6, -22, 4.2, 1, "far", true],
    ];
    spots.forEach(([x, z, h, pose, lod, mirror], i) => {
      const w = FIG.warrior(ctx, { pose, height: h, lod, mirror, seed: 1 + i, material: bronze });
      w.mesh.position.set(x, PH, z);
      const pl = socle(2 + i);
      pl.position.set(x, 0, z); pl.castShadow = pl.receiveShadow = true;
      scene.add(w.mesh, pl);
    });

    const grass = ctx.grass({
      count: 16000, area: [20, 64], center: [0, 16], heightRange: [0.55, 1.1], width: 0.055, colorBase: "#7A5A22", colorTip: "#C9A24E",
      wind: { dir: [1, 0.3], strength: 0.2, speed: 1.1, gust: 0.3, lean: 0.3 }, seed: 11, heightFn, sortFrom: [-1, 30],
      exclude: (x, z) => Math.abs(x) < 1.25 + 0.25 * ctx.noise.simplex2(z * 0.2, 1.7) || spots.some(([sx, sz]) => Math.abs(x - sx) < 1.7 && Math.abs(z - sz) < 1.5),
    });
    scene.add(grass);
    const dust = ctx.dust({ count: 260, box: { min: [-6, 0.3, -6], max: [6, 7, 30] }, size: 0.045, color: "#FFE2B0", speed: 0.1, seed: 5, opacity: 0.55 });
    scene.add(dust);

    const C = [-3.6 - 0.47, PH + 3.9, 8 - 0.05]; // crête de l'épaule du premier colosse
    const P = [C[0] - sunDir[0] * 12, C[1] - sunDir[1] * 12, C[2] - sunDir[2] * 12]; // d'ici, le soleil affleure l'épaule
    /* l'allée large tient : 20 % du chemin en 3,6 s (lente avancée), puis l'élan jusqu'au pied du colosse (arrivée à vitesse nulle) */
    const TP = 6.2, tc = 3.6 / TP, UC = 0.2;
    const hold = (u) => {
      if (u <= tc) return (UC * u) / tc;
      const v = (u - tc) / (1 - tc), m = (UC / tc) * (1 - tc);
      return UC * (2 * v * v * v - 3 * v * v + 1) + m * (v * v * v - 2 * v * v + v) + (3 * v * v - 2 * v * v * v);
    };
    /* piste A : l'allée, le pied du colosse (visée à gauche du buste : à 10,2 s le poing et la hampe sont sortis du cadre), puis
     * la grue monte droit sans changer de visée : le colosse sort par le bas. Piste B : le survol vers le fleuve. On fond A dans B. */
    const aim = [-4.12, PH + 3.75, 8], lift = [0, 5.2, -1];
    const keysA = [
      { t: 0, pos: [0.5, 1.45, 47], target: [0, 3.7, 0], fov: 22 },
      { t: TP, pos: P, target: aim, fov: 20, ease: hold },
      { t: 8.4, pos: P.map((v, i) => v + lift[i]), target: aim.map((v, i) => v + lift[i]), fov: 20, ease: "inOutSine" },
    ];
    const keysB = [
      { t: 7, pos: [-1.6, 7.6, 16.5], target: [-1.2, 4.6, -90], fov: 24 },
      { t: 10, pos: [-0.5, 8.4, 5], target: [-1.2, 4.6, -90], fov: 26, ease: (u) => u * u },
    ];
    const camB = camera.clone();
    const hero = new THREE.Vector3(-3.6, 4.5, 8);
    const near = (t) => at(t, 3.4, 4.8, ease.inOutSine);            // 0 = l'allée large, 1 = au pied du colosse : silhouettes
    const glare = (t) => at(t, 3.6, 5) * (1 - at(t, 8.1, 9.1));     // le soleil entre dans le cadre : on ferme le diaphragme

    return {
      scene, camera,
      update(t) {
        track(ctx, camera, keysA, t, { drift: 0.02, seed: 4 });
        const k = at(t, 7, 8.6, ease.inOutSine);
        if (k > 0) {
          track(ctx, camB, keysB, t, { drift: 0.02, seed: 4 });
          camera.position.lerp(camB.position, k); camera.quaternion.slerp(camB.quaternion, k);
          camera.fov = ease.lerp(camera.fov, camB.fov, k); camera.updateProjectionMatrix();
        }
        grass.setTime(t); dust.setTime(t); waterMat.userData.setTime(t);
        const s = near(t), g = glare(t);
        rig.fill.intensity = 0.32 * (1 - s);
        rig.rim.color.lerpColors(rimCool, rimWarm, s); rig.rim.intensity = ease.lerp(0.5, 3.5, s);
        bronze.userData.setEnv(ease.lerp(1, 0.3, s));
        dust.material.uniforms.uOpacity.value = 0.55 * (1 - s); // la poussière dorée est pour l'allée large : de près, un grain clair sur une silhouette fait tache
        sun.material.uniforms.uK.value = at(t, 3.4, 4.8); sky.material.uniforms.uSunGlow.value = 0.75 - 0.4 * g;
      },
      look(t) {
        const focus = camera.position.distanceTo(hero);
        const inF = 1 - at(t, 0, 0.3, ease.outCubic), outF = at(t, 9.55, 9.95, ease.inCubic);
        const blur = 7 * at(t, 4.4, 5.2) * (1 - at(t, 7.4, 8.1));
        return {
          exposure: 0.98 - 0.32 * glare(t), contrast: 1.06, vignette: 0.22,
          bloom: { strength: 0.4 * (1 - at(t, 3.6, 4.4)) + 0.6 * outF, threshold: 1.05 }, // nul tant qu'un colosse se découpe sur le soleil ou sur l'éclat du fleuve
          dof: blur > 0 ? { focus, range: focus * 0.5, maxBlur: blur } : null,
          fade: Math.max(inF, outF), fadeColor: outF > 0 ? SEAM_GLITTER : SEAM_BRONZE,
        };
      },
    };
  },
};
