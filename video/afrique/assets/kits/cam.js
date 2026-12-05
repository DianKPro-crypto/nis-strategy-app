/* Caméra prévisible : interpolation linéaire entre des poses, chaque segment a sa courbe (celle de la clé d'arrivée).
 *   track(ctx, camera, keys, t, { drift, seed })   keys = [{ t, pos, target, fov, ease? }]  (ease : fonction ou nom de ctx.ease)
 * Pas de spline : aucune oscillation, la caméra passe exactement par chaque pose. Fonction pure de t. */
export function track(ctx, camera, keys, t, { drift = 0, seed = 1 } = {}) {
  const { ease, noise } = ctx;
  let i = 1;
  while (i < keys.length - 1 && t > keys[i].t) i++;
  const a = keys[i - 1], b = keys[Math.min(i, keys.length - 1)];
  let u = b.t > a.t ? ease.clamp((t - a.t) / (b.t - a.t)) : 1;
  const f = typeof b.ease === "function" ? b.ease : ease[b.ease] || ease.inOutSine;
  u = f(u);
  const L = (p, q, k) => p[k] + (q[k] - p[k]) * u;
  const n = (k) => (drift ? drift * noise.simplex2(t * 0.21 + k * 17.3, seed * 3.1 + k) : 0);
  camera.position.set(L(a.pos, b.pos, 0) + n(0), L(a.pos, b.pos, 1) + n(1), L(a.pos, b.pos, 2) + n(2));
  camera.fov = (a.fov ?? 35) + ((b.fov ?? a.fov ?? 35) - (a.fov ?? 35)) * u;
  camera.updateProjectionMatrix();
  camera.lookAt(L(a.target, b.target, 0), L(a.target, b.target, 1), L(a.target, b.target, 2));
  return u;
}
