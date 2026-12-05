/* s9-dedicace · 70 – 78 s · LA DÉDICACE. Au pied de l'arbre, parmi les fleurs, une plaque de bronze inclinée.
 * La feuille d'or tombe (70 – 71,6 s), se pose : l'or gagne les lettres (71,6 – 72,8 s).
 * Hommage à · David Diop · poète · 1927 – 1960 · Coups de pilon · Présence Africaine, 1956 (même libellé que le portail).
 * Le plan vit jusqu'au bout : lente avancée, deux rafales dans les fleurs, deux passages de lumière. Fondu au noir de marque 77,5 – 78 s. */
import { world } from "./_arbre.js";
import { leaf as heroLeaf } from "../kits/tree.js";
import { inscription, engrave, panelGeometry } from "../kits/engrave.js";
import { soil } from "../kits/soil.js";

export default {
  id: "s9-dedicace", start: 70, end: 78, transitionIn: { type: "cut" },

  async build(ctx) {
    const { THREE, ease, at } = ctx;
    const PZ = 7.2;
    const W = world(ctx, { gusts: [{ t0: 1.9, speed: 6, strength: 0.6, width: 3 }, { t0: 4.3, speed: 7, strength: 0.75, width: 3 }], petalCount: 260,
      keepOut: (x, z) => Math.abs(x) < 0.86 && z > PZ - 0.9 && z < PZ + 1.5 }); // aucune tige devant le texte de la plaque
    const { scene, camera, T, F, P, heightFn, baseY, rig } = W;
    T.setGrowth(1);
    camera.near = 0.1;
    rig.fill.intensity = 1.1; rig.fill.color.set("#FFE8C8");
    rig.fill.position.set(1, 8, PZ + 8);
    rig.key.castShadow = false; // pas d'ombres de feuillage étirées sur le sol autour de la plaque

    /* la plaque : 1,05 × 1,5 m, inclinée (normale à 50° au-dessus de l'horizon), sur un bloc de latérite */
    const PW = 1.05, PH = 1.5, PX = 1200, TILT = (-50 * Math.PI) / 180;
    const cw = PW * PX, ch = PH * PX, X = 118;
    const serif = (w, st = "") => `${st}${w} SIZEpx "Playfair Display"`;
    const insc = await inscription(ctx, {
      w: cw, h: ch, key: "dedicace-3", blur: 4,
      lines: [
        { text: "Hommage à", font: serif(600, "italic "), size: 104, x: X, y: 262 },
        { text: "David", font: serif(900), size: 318, x: X - 8, y: 626 },
        { text: "Diop", font: serif(900), size: 318, x: X - 8, y: 922 },
        { text: "poète · 1927 – 1960", font: serif(600), size: 100, fit: 960, x: X, y: 1112 },
        { text: "Coups de pilon", font: serif(500, "italic "), size: 104, x: X, y: 1372 },
        { text: "Présence Africaine, 1956", font: '600 SIZEpx "Inter"', size: 72, x: X, y: 1504, spacing: 3 }, // hauteur d'x >= 28 px à l'écran
      ],
      draw: (g, w, h) => {
        g.lineWidth = 6; g.strokeRect(46, 46, w - 92, h - 92);
        g.lineWidth = 5; g.beginPath(); g.moveTo(X, 320); g.lineTo(X + 300, 320); g.moveTo(X, 1216); g.lineTo(w - X, 1216); g.stroke();
      },
    });
    const ORIGIN = [0.8, 0.82]; // là où la feuille se pose (coin supérieur droit, loin des lettres)
    const plateMat = engrave(ctx, ctx.mat.bronze({ color: "#3E2B1A", roughness: 0.62, patina: 0.1, repeat: 1 }), insc, {
      fill: "#E3B34C", fillRough: 0.3, glow: 0.46, cut: "#3A2616", cutRough: 0.7, depth: 14, squares: [12, 17], jitter: 0.14, soft: 0.05, mode: 0, origin: ORIGIN, reveal: -1,
    });
    const group = new THREE.Group();
    const plate = new THREE.Mesh(panelGeometry(THREE, PW, PH, { uvPerMetre: 0.9 }), plateMat);
    plate.receiveShadow = true;
    // le cadre : une pierre sombre et unie (l'ancien cadre de latérite rouge, au bruit vermiculé, tirait l'œil hors du nom)
    const stone = soil(ctx, { stops: ["#231A14", "#30251C"], repeat: 2, normal: 0.25, seed: 9, scale: 22, warp: 0 });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(PW + 0.14, PH + 0.14, 0.1), stone);
    slab.position.z = -0.052; slab.castShadow = slab.receiveShadow = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(PW - 0.1, PH * 0.8, 0.5), stone); // l'appui, caché derrière la plaque
    back.position.set(0, 0.1, -0.35); back.castShadow = true;
    group.add(plate, slab, back);
    const c = new THREE.Vector3(0, heightFn(0, PZ) + 0.56, PZ);
    group.position.copy(c);
    group.rotation.x = TILT;
    scene.add(group);
    group.updateMatrixWorld(true);

    /* la feuille d'or */
    const Lf = heroLeaf(ctx);
    const gold = ctx.mat.gold({ roughness: 0.34, repeat: 1 });
    gold.side = THREE.DoubleSide; gold.emissive = new THREE.Color("#8A6420"); gold.emissiveIntensity = 0.35;
    const leaf = new THREE.Mesh(Lf.geometry, gold);
    leaf.scale.setScalar(1.5); leaf.castShadow = true;
    scene.add(leaf);
    const land = plate.localToWorld(new THREE.Vector3((ORIGIN[0] - 0.5) * PW, (ORIGIN[1] - 0.5) * PH, 0.012));
    const n = new THREE.Vector3(0, 0, 1).applyQuaternion(group.quaternion);
    const qRest = new THREE.Quaternion().setFromEuler(new THREE.Euler(TILT - Math.PI / 2, 0.5, 0, "YXZ"));
    const qTmp = new THREE.Quaternion(), eTmp = new THREE.Euler();

    /* la caméra : au-dessus, presque dans l'axe de la plaque ; fixe à partir de 1,6 s */
    const camDir = new THREE.Vector3(0, Math.sin((42 * Math.PI) / 180), Math.cos((42 * Math.PI) / 180));
    const camPos = c.clone().addScaledVector(camDir, 5.25);
    const aim = c.clone().add(new THREE.Vector3(0, 0.1, -0.1));
    const up = new THREE.Vector3(0, 1, 0).projectOnPlane(camDir).normalize();
    const tgt = new THREE.Vector3();

    return {
      scene, camera,
      update(t) {
        T.setGrowth(1); T.setTime(t); F.setTime(t); P.setTime(t);
        const settle = at(t, 0, 1.5, ease.outExpo);
        const push = at(t, 1.4, 7.9, ease.inOutSine); // le plan ne se fige jamais : lente avancée sur le nom
        camera.position.copy(camPos).addScaledVector(camDir, 0.5 * (1 - settle) - 0.42 * push);
        camera.fov = 24; camera.updateProjectionMatrix();
        tgt.copy(aim).addScaledVector(up, 2.4 * (1 - settle));
        camera.lookAt(tgt);
        // la feuille : descend en se balançant, se pose à 1,6 s et ne bouge plus
        const u = ease.clamp(t / 1.6), k = 1 - u;
        leaf.position.copy(land).addScaledVector(up, 3.1 * Math.pow(k, 1.25)).addScaledVector(n, 0.5 * k)
          .add(new THREE.Vector3(0.34 * Math.sin(u * 8.5) * k, 0, 0.1 * Math.sin(u * 6.1) * k));
        eTmp.set(4.5 * k * k, 3.2 * k, 5.2 * k * k);
        leaf.quaternion.copy(qRest).multiply(qTmp.setFromEuler(eTmp));
        plateMat.userData.setReveal(-0.05 + 1.75 * at(t, 1.6, 2.8, ease.inOutSine));
        const b = at(t, 3.2, 5.0, ease.inOutSine), b2 = at(t, 5.5, 7.4, ease.inOutSine); // deux passages de lumière
        if (t < 5.25) plateMat.userData.setBand(-0.4 + 1.9 * b, 1.6 * Math.sin(Math.PI * b), 0.18);
        else plateMat.userData.setBand(-0.4 + 1.9 * b2, 1.1 * Math.sin(Math.PI * b2), 0.24);
      },
      look(t) {
        const smear = 0.1 * (1 - at(t, 0, 0.42, ease.outCubic)), out = at(t, 7.5, 7.96, ease.inOutSine);
        return {
          exposure: 0.95, contrast: 1.06, saturation: 1.04, vignette: 0.3, grain: 0.035 * (1 - out), bloom: { strength: 0.4, threshold: 1.0 },
          dof: smear > 0.02 ? null : { focus: camera.position.distanceTo(c), range: 1.0, maxBlur: 7 },
          warp: smear > 0.002 ? { haze: 0, smear } : null,
          fade: out, fadeColor: "#0B0B0C",
        };
      },
    };
  },
};
