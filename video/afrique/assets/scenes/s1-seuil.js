/* s1-seuil · 0 – 4 s · LE PORTAIL. Le titre gravé et doré à la feuille sur le vantail de bronze ; dans les deux caissons,
 * le nom du poète, ses dates, le recueil et l'éditeur (la page de garde dit à qui l'on rend hommage).
 * Caméra fixe 0 – 2,2 s : une bande de soleil traverse les lettres. Puis on entre par l'ouverture (raccord 4,0 s sur le montant). */
import * as FIG from "../kits/figures.js";
import { inscription, engrave, panelGeometry } from "../kits/engrave.js";

export const SEAM_BRONZE = "#17110D";

export default {
  id: "s1-seuil", start: 0, end: 4, transitionIn: { type: "cut" },

  async build(ctx) {
    const { THREE, ease, at } = ctx;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(24, ctx.aspect, 0.1, 500);

    const sunDir = new THREE.Vector3(-0.78, 0.2, 0.6).normalize().toArray(); // soleil rasant, devant le mur, à gauche
    const sky = ctx.sky({ top: "#3F4E66", horizon: "#E9B98A", bottom: "#6B4A2E", sunDir, sunColor: "#FFC98A", sunSize: 0.03, sunGlow: 0.5, sunIntensity: 10, exponent: 0.5 });
    scene.add(sky);
    scene.environment = ctx.envFromSky(sky);
    scene.environmentIntensity = 0.6;
    scene.fog = new THREE.FogExp2("#D9A56B", 0.011);
    ctx.lightRig(scene, {
      center: [0, 3, 0],
      key: { color: "#FFC387", intensity: 3.4, dir: sunDir, shadow: true, shadowSize: 2048, shadowBox: 9, shadowFar: 90 },
      fill: { color: "#8FA3C4", intensity: 0.5, dir: [0.5, 0.4, 0.8] },
      hemi: { sky: "#7F8FA6", ground: "#7B3A22", intensity: 0.55 },
    });

    /* sol + herbe sèche */
    const heightFn = (x, z) => ctx.noise.fbm2(x * 0.05, z * 0.05, 3) * 0.25 * ease.smoothstep(3, 14, Math.abs(z));
    scene.add(ctx.ground({ size: 300, segments: 96, heightFn, material: ctx.mat.laterite({ repeat: 40 }) }));
    const grass = ctx.grass({
      count: 9000, area: [12, 12], center: [0, 7.5], heightRange: [0.45, 0.95], width: 0.05, colorBase: "#7A5A22", colorTip: "#C9A24E",
      wind: { dir: [1, 0.2], strength: 0.2, speed: 1.2, gust: 0.35, lean: 0.3 }, seed: 4, heightFn, sortFrom: [0, 18],
      exclude: (x, z) => z < 0.5 || (Math.abs(x - 1.75) < 0.75 && z < 13),
    });
    scene.add(grass);
    const grassBack = ctx.grass({
      count: 5000, area: [14, 34], center: [4, -19], heightRange: [0.5, 1.0], width: 0.06, colorBase: "#7A5A22", colorTip: "#C9A24E",
      wind: { dir: [1, 0.2], strength: 0.2, speed: 1.2, gust: 0.35, lean: 0.3 }, seed: 9, heightFn, sortFrom: [2, 0],
    });
    scene.add(grassBack);

    /* mur de latérite, ouverture x ∈ [-1.9, 2.5], hauteur 5.6 */
    const WALL = [[0, "#7A3E26"], [0.4, "#9A5132"], [0.75, "#B2643D"], [1, "#C98455"]];
    const wallMat = ctx.mat.laterite({ stops: WALL, repeat: [10, 5] });
    const box = (w, h, d, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; scene.add(b); return b; };
    box(12, 6.3, 1.3, -7.9, 3.15, -0.65, wallMat);
    box(12, 6.3, 1.3, 8.5, 3.15, -0.65, wallMat);
    box(4.4, 0.7, 1.3, 0.3, 5.95, -0.65, wallMat);
    box(28.6, 0.22, 1.6, 0.3, 6.41, -0.65, ctx.mat.laterite({ stops: WALL, repeat: [24, 1] })); // chaperon

    /* vantail gauche : le titre */
    const LW = 3.2, LH = 5.6, PX = 400;
    const insc = await inscription(ctx, {
      w: LW * PX, h: LH * PX, key: "titre-2", blur: 5,
      lines: [
        { text: "Afrique", font: '900 SIZEpx "Playfair Display"', size: 280, fit: 1050, x: 112, y: 520 },
        { text: "mon Afrique", font: 'italic 600 SIZEpx "Playfair Display"', size: 190, fit: 1050, x: 116, y: 800 },
        // les deux caissons : à qui est le poème (la page de garde le dit dès la première image)
        { text: "Hommage à", font: 'italic 500 SIZEpx "Playfair Display"', size: 84, x: 176, y: 1218 },
        { text: "David Diop", font: '900 SIZEpx "Playfair Display"', size: 160, fit: 900, x: 172, y: 1392 },
        { text: "poète · 1927 – 1960", font: '600 SIZEpx "Playfair Display"', size: 76, x: 176, y: 1508 },
        { text: "Coups de pilon", font: 'italic 600 SIZEpx "Playfair Display"', size: 120, fit: 800, x: 176, y: 1800 },
        { text: "Présence Africaine, 1956", font: '600 SIZEpx "Inter"', size: 58, x: 180, y: 1908, spacing: 2 },
      ],
      draw: (g, w, h) => { g.lineWidth = 7; g.strokeRect(56, 56, w - 112, h - 112); g.lineWidth = 5; g.beginPath(); g.moveTo(116, 930); g.lineTo(520, 930); g.stroke(); g.lineWidth = 4; g.strokeRect(116, 1080, w - 232, 500); g.strokeRect(116, 1640, w - 232, 470); },
    });
    const leafMat = engrave(ctx, ctx.mat.bronze({ color: "#4E3621", roughness: 0.6, patina: 0.1, repeat: 1 }), insc, {
      fill: "#E3B34C", fillRough: 0.3, glow: 0.42, cut: "#120C08", depth: 16, squares: [14, 24], jitter: 0.1, reveal: 4,
    });
    const leaf = new THREE.Mesh(panelGeometry(THREE, LW, LH, { uvPerMetre: 0.45 }), leafMat);
    leaf.position.set(-0.3, LH / 2, -0.08);
    leaf.receiveShadow = true;
    scene.add(leaf);
    box(LW, LH, 0.14, -0.3, LH / 2, -0.16, ctx.mat.bronze({ color: "#3A2817", roughness: 0.7, patina: 0.3, repeat: 1 }));
    /* vantail droit, ouvert vers l'intérieur */
    const right = new THREE.Group();
    right.position.set(2.5, 0, -0.1);
    const rl = new THREE.Mesh(new THREE.BoxGeometry(1.2, LH, 0.14), ctx.mat.bronze({ color: "#4A331E", roughness: 0.6, patina: 0.4, repeat: [1, 2] }));
    rl.position.set(-0.6, LH / 2, 0); rl.castShadow = true;
    right.add(rl); right.rotation.y = 1.33; scene.add(right);

    /* l'allée derrière : deux colosses lointains */
    const far = FIG.bronze(ctx, { patina: 0.2 });
    [[3.3, -16, 4.7, 0], [4.7, -31, 5.0, 2]].forEach(([x, z, h, pose], i) => {
      const w = FIG.warrior(ctx, { pose, height: h, lod: "far", material: far, seed: 3 + i });
      w.mesh.position.set(x, 1.1, z);
      const pl = FIG.plinth(ctx, { w: 2.6, h: 1.1, d: 2.2 }); pl.position.set(x, 0, z);
      scene.add(w.mesh, pl);
    });

    const keys = [
      { t: 0, pos: [0, 3.25, 18], target: [0, 3.42, 0], fov: 24 },
      { t: 2.2, pos: [0, 3.25, 17.6], target: [0.02, 3.42, 0], fov: 24, ease: "inOutSine" },
      { t: 4.0, pos: [1.82, 2.5, 1.2], target: [2.6, 3.4, -24], fov: 30, ease: "inCubic" },
    ];

    return {
      scene, camera,
      update(t) {
        ctx.fly(camera, keys, t, { drift: 0.012, seed: 2 });
        grass.setTime(t); grassBack.setTime(t);
        const u = at(t, 0.25, 2.05, ease.inOutSine);
        leafMat.userData.setBand(-0.35 + 1.75 * u, 2.4 * Math.sin(Math.PI * u), 0.16);
      },
      look(t) {
        const f = camera.position.distanceTo(leaf.position);
        return { exposure: 1.0, contrast: 1.06, saturation: 1.04, vignette: 0.26, bloom: { strength: 0.3, threshold: 1.0 },
          dof: t < 2.4 ? { focus: f, range: 7, maxBlur: 6 } : null, fade: at(t, 3.3, 3.8, ease.inOutSine), fadeColor: SEAM_BRONZE }; // avant que le titre ne sorte tronqué du cadre
      },
    };
  },
};
