/* Placeholder for a scene that is not built yet: a dusk sky, a red ground and the scene's name.
 * A real scene REPLACES its own file (assets/scenes/<id>.js) entirely and no longer imports this. */
export default function stub({ id, start, end, label }) {
  return {
    id, start, end,
    transitionIn: { type: "cut" },
    async build(ctx) {
      const { THREE } = ctx;
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(32, ctx.aspect, 0.1, 300);
      const sky = ctx.sky({ top: "#55657A", horizon: "#E9C58E", sunDir: [0.3, 0.2, -0.93] });
      scene.add(sky);
      scene.fog = new THREE.FogExp2("#D9A56B", 0.012);
      ctx.lightRig(scene, { key: { dir: [0.3, 0.4, 0.6], intensity: 2.5 } });
      scene.add(ctx.ground({ size: 120, segments: 8, material: ctx.mat.laterite({ repeat: 14 }) }));
      const word = await ctx.tex.textPlane(label || id, { fontFamily: "Inter", fontWeight: 700, sizePx: 120, height: 0.9 });
      word.mesh.material.color.setScalar(1.4);
      word.mesh.position.set(0, 3.2, 0);
      scene.add(word.mesh);
      const keys = [
        { t: 0, pos: [0, 2.4, 13], target: [0, 3, 0], fov: 32 },
        { t: Math.max(1, end - start), pos: [0.8, 2.6, 11.5], target: [0, 3, 0], fov: 32 },
      ];
      return {
        scene, camera,
        update(t) { ctx.fly(camera, keys, t); word.mesh.quaternion.copy(camera.quaternion); },
        look() { return { grain: 0.03, vignette: 0.2 }; },
      };
    },
  };
}
