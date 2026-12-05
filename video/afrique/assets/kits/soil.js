/* Sol / pierre calmes : un bruit fin, peu contrasté, qui ne « carrelle » pas quand il se répète.
 *   soil(ctx, { stops, repeat = 8, normal = 0.7, roughness = 0.95, seed = 77, scale = 9, warp = 0.1 }) -> MeshStandardMaterial (UV)
 * Les textures de base sont partagées (cache du moteur) ; chaque matériau a ses clones (son propre repeat). */
export function soil(ctx, { stops = ["#9C4A2A", "#C98A60"], repeat = 8, normal = 0.7, roughness = 0.95, seed = 77, scale = 9, warp = 0.1 } = {}) {
  const { THREE } = ctx;
  const h = ctx.tex.fbmHeight({ size: 512, scale, octaves: 6, seed, warp, gain: 0.55 });
  const maps = ctx.tex.fromHeight(h, { normalStrength: normal, roughness: [1, 0.86], ao: 0.2 });
  const own = (t) => {
    const c = t.clone();
    c.wrapS = c.wrapT = THREE.RepeatWrapping;
    Array.isArray(repeat) ? c.repeat.set(repeat[0], repeat[1]) : c.repeat.set(repeat, repeat);
    c.needsUpdate = true;
    return c;
  };
  return new THREE.MeshStandardMaterial({
    map: own(ctx.tex.colorize(h, stops, { jitter: 0.02, ao: 0.15 })), normalMap: own(maps.normalMap), roughness, metalness: 0,
  });
}
