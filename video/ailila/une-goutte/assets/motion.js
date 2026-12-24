/* Aïlila — "Une goutte, trois bienfaits", cut to the song "Huile d'Argan". Every frame is a pure function of t (seconds). */
(function () {
  const W = 1080, H = 1920, NAVY = "#0B1444", GOLD = "#EEC363", IVORY = "#FBF3E4", TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, u) => a + (b - a) * u;
  const E = {
    lin: (u) => u, io: (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2), out: (u) => 1 - Math.pow(1 - u, 3),
    expo: (u) => (u >= 1 ? 1 : 1 - Math.pow(2, -10 * u)), in: (u) => u * u * u, in2: (u) => u * u, sine: (u) => 0.5 - Math.cos(Math.PI * u) / 2,
    back: (u) => 1 + 2.2 * Math.pow(u - 1, 3) + 1.2 * Math.pow(u - 1, 2),
  };
  const P = (t, a, b, e = E.io) => e(clamp((t - a) / (b - a)));
  const sst = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
  const rng = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let q = Math.imul(s ^ (s >>> 15), 1 | s); q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q; return ((q ^ (q >>> 14)) >>> 0) / 4294967296; };
  const cv = (w = W, h = H) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  const IMG = {}, LN = {};
  const layer = cv(), L = layer.getContext("2d");

  /* ---------- strokes ---------- */
  function prep() {
    const r = rng(7);
    for (const n in window.LINES) {
      LN[n] = window.LINES[n].map((s) => {
        const p = s.p, cum = [0]; let mx = 0, my = 0;
        for (let i = 2; i < p.length; i += 2) cum.push(cum[cum.length - 1] + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]));
        for (let i = 0; i < p.length; i += 2) { mx += p[i]; my += p[i + 1]; }
        mx /= p.length / 2; my /= p.length / 2;
        return { p, cum, len: cum[cum.length - 1], w: clamp(s.w, 2.2, 7.5), mx, my, j: r() };
      });
    }
  }
  function strokes(c, n, o) {
    const { p = 1, color, disp, mul = 1, from = (s) => clamp(s.my / 1250), spread = 0.62 } = o;
    c.lineCap = "round"; c.lineJoin = "round";
    for (const s of LN[n]) {
      const d = clamp(from(s) * 0.85 + s.j * 0.15), u = E.io(clamp((p * (1 + spread) - d * spread)));
      if (u <= 0.002) continue;
      const end = s.len * u, q = s.p; c.beginPath();
      for (let i = 0, k = 0; i < q.length; i += 2, k++) {
        let x = q[i], y = q[i + 1];
        if (s.cum[k] > end) { const a = (end - s.cum[k - 1]) / (s.cum[k] - s.cum[k - 1] || 1); x = lerp(q[i - 2], x, a); y = lerp(q[i - 1], y, a); }
        if (disp) { const v = disp(x, y); x += v[0]; y += v[1]; }
        if (k) c.lineTo(x, y); else c.moveTo(x, y);
        if (s.cum[k] > end) break;
      }
      c.strokeStyle = typeof color === "function" ? color(s) : color; c.lineWidth = s.w * mul; c.stroke();
    }
  }

  /* ---------- decor ---------- */
  function star(c, x, y, R, rot) { // 8-point khatim of the logo
    const r = R * 0.765; c.beginPath();
    for (let i = 0; i < 16; i++) { const a = rot - Math.PI / 2 + (i * TAU) / 16, q = i % 2 ? r : R; c[i ? "lineTo" : "moveTo"](x + Math.cos(a) * q, y + Math.sin(a) * q); }
    c.closePath();
  }
  const TILE = 270, pat = {};
  function pattern(c, col, al, t) {
    if (!pat[col]) {
      const k = cv(W + TILE * 2, H + TILE * 2), x = k.getContext("2d"); x.strokeStyle = col; x.lineWidth = 2.4;
      for (let i = 0; i < 7; i++) for (let j = 0; j < 10; j++) {
        const X = i * TILE, Y = j * TILE; star(x, X, Y, TILE / 2, 0); x.stroke(); star(x, X, Y, TILE * 0.27, 0); x.stroke();
        x.save(); x.translate(X + TILE / 2, Y + TILE / 2); x.rotate(Math.PI / 4); x.strokeRect(-26, -26, 52, 52); x.restore();
      }
      pat[col] = k;
    }
    c.save(); c.globalAlpha = al; c.drawImage(pat[col], -((t * 9) % TILE), -((t * 6) % TILE)); c.restore();
  }
  function radial(c, x, y, r, st) { const g = c.createRadialGradient(x, y, 0, x, y, r); st.forEach((s) => g.addColorStop(s[0], s[1])); return g; }
  function navy(c, t, gx, gy, ga = 0.2) {
    c.fillStyle = NAVY; c.fillRect(0, 0, W, H);
    c.fillStyle = radial(c, gx, gy, 980, [[0, "rgba(64,84,190,.42)"], [0.55, "rgba(30,44,120,.2)"], [1, "rgba(11,20,68,0)"]]); c.fillRect(0, 0, W, H);
    pattern(c, GOLD, 0.11 + 0.15 * beat(t), t);
    c.fillStyle = radial(c, gx, gy, 560, [[0, `rgba(238,195,99,${ga})`], [1, "rgba(238,195,99,0)"]]); c.fillRect(0, 0, W, H);
  }
  const BUB = (() => { const r = rng(21), a = []; for (let i = 0; i < 11; i++) a.push([r() * W, r() * H, 40 + r() * 130, r() * TAU, 0.5 + r()]); return a; })();
  function gold(c, t, gx, gy) {
    c.fillStyle = GOLD; c.fillRect(0, 0, W, H);
    c.fillStyle = radial(c, gx, gy, 1150, [[0, "#FBE6B0"], [0.45, "#F2CE77"], [1, "#E6B24C"]]); c.fillRect(0, 0, W, H);
    pattern(c, "#A8701E", 0.13 + 0.17 * beat(t), t);
    for (const b of BUB) {
      const y = ((b[1] - t * 22 * b[4]) % (H + 400) + H + 400) % (H + 400) - 200, x = b[0] + Math.sin(t * 0.5 + b[3]) * 26;
      c.fillStyle = radial(c, x - b[2] * 0.3, y - b[2] * 0.35, b[2] * 1.35, [[0, "rgba(255,248,220,.5)"], [0.6, "rgba(255,232,170,.16)"], [1, "rgba(255,240,200,.05)"]]);
      const br = b[2] * (1 + 0.07 * kick(t)); c.beginPath(); c.arc(x, y, br, 0, TAU); c.fill(); c.strokeStyle = "rgba(255,250,228,.42)"; c.lineWidth = 2; c.stroke();
    }
  }
  function ivory(c, t) {
    c.fillStyle = IVORY; c.fillRect(0, 0, W, H);
    c.fillStyle = radial(c, 540, 700, 1200, [[0, "#FFFCF5"], [1, "#F4E5C8"]]); c.fillRect(0, 0, W, H); pattern(c, "#C08A33", 0.16 + 0.2 * beat(t), t);
  }
  const DUST = (() => { const r = rng(5), a = []; for (let i = 0; i < 46; i++) a.push([r() * W, r() * H, 3 + r() * 9, r() * TAU, 0.4 + r() * 0.9, r()]); return a; })();
  function dust(c, t, col, al = 1, quiet = []) { // quiet = [y0, y1] bands that hold type
    c.fillStyle = col;
    for (const d of DUST) {
      const y = ((d[1] - t * 26 * d[4]) % (H + 40) + H + 40) % (H + 40) - 20, x = d[0] + Math.sin(t * 0.7 + d[3]) * 18, a = Math.pow(Math.max(0, Math.sin(t * 1.5 * d[4] + d[3])), 2) * al, s = d[2];
      if (a < 0.03) continue; let k = 1; for (const b of quiet) k *= 1 - sst(b[0] - 60, b[0], y) * (1 - sst(b[1], b[1] + 60, y)); if (a * k < 0.03) continue; c.globalAlpha = a * k; c.beginPath();
      if (d[5] < 0.45) { c.moveTo(x, y - s * 1.7); c.quadraticCurveTo(x, y, x + s * 1.7, y); c.quadraticCurveTo(x, y, x, y + s * 1.7); c.quadraticCurveTo(x, y, x - s * 1.7, y); c.quadraticCurveTo(x, y, x, y - s * 1.7); }
      else c.arc(x, y, s * 0.35, 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
  }
  function drop(c, x, y, r, st = 1, glow = 0.5) {
    c.save(); c.translate(x, y);
    if (glow) { c.fillStyle = radial(c, 0, 0, r * 5, [[0, `rgba(255,214,120,${glow})`], [0.35, `rgba(238,180,80,${glow * 0.35})`], [1, "rgba(238,180,80,0)"]]); c.fillRect(-r * 5, -r * 5, r * 10, r * 10); }
    c.scale(1 / Math.sqrt(st), st);
    const path = () => { c.beginPath(); c.moveTo(0, -2.15 * r); c.bezierCurveTo(0.16 * r, -1.4 * r, r, -0.82 * r, r, 0); c.arc(0, 0, r, 0, Math.PI); c.bezierCurveTo(-r, -0.82 * r, -0.16 * r, -1.4 * r, 0, -2.15 * r); c.closePath(); };
    path(); const g = c.createRadialGradient(0.18 * r, 0.42 * r, r * 0.05, 0, -0.1 * r, 1.75 * r);
    [[0, "#FFF6CF"], [0.2, "#FFE08A"], [0.45, "#F1B544"], [0.68, "#C98322"], [0.88, "#93560F"], [1, "#6E3E0A"]].forEach((s) => g.addColorStop(s[0], s[1])); c.fillStyle = g; c.fill();
    c.save(); path(); c.clip();
    c.fillStyle = radial(c, 0.3 * r, 0.62 * r, 0.62 * r, [[0, "rgba(255,255,236,.95)"], [0.5, "rgba(255,236,170,.4)"], [1, "rgba(255,226,140,0)"]]); c.fillRect(-r, -r, 2 * r, 2.2 * r);
    c.strokeStyle = "rgba(255,240,196,.75)"; c.lineWidth = r * 0.09; c.beginPath(); c.arc(0, 0, r * 0.9, 0.25, 1.35); c.stroke(); c.restore();
    c.save(); c.translate(-0.42 * r, -0.42 * r); c.rotate(0.42); c.scale(0.3, 1); c.fillStyle = radial(c, 0, 0, 0.5 * r, [[0, "rgba(255,255,255,.98)"], [0.55, "rgba(255,255,255,.75)"], [1, "rgba(255,255,255,0)"]]); c.beginPath(); c.arc(0, 0, 0.5 * r, 0, TAU); c.fill(); c.restore();
    c.restore();
  }
  function lens(c, x, y, r, ring, fn) {
    if (r < 2) return; c.save(); c.shadowColor = "rgba(5,9,36,.45)"; c.shadowBlur = 40; c.shadowOffsetY = 14; c.fillStyle = "#16205c"; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.restore();
    c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip(); c.translate(x, y); c.scale(r / 190, r / 190); fn(c); c.restore();
    c.lineWidth = 9; c.strokeStyle = ring; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); c.lineWidth = 2.5; c.strokeStyle = "rgba(255,250,232,.85)"; c.beginPath(); c.arc(x, y, r - 9, 0, TAU); c.stroke();
    c.lineWidth = 6; c.lineCap = "round"; c.strokeStyle = "rgba(255,255,255,.6)"; c.beginPath(); c.arc(x, y, r - 24, -2.5, -1.95); c.stroke();
  }

  /* ---------- magnifier views (190 px radius space) ---------- */
  function fibre(c, q, t) { // cuticle scales settle as the oil film passes
    c.fillStyle = radial(c, 0, 0, 230, [[0, "#2B3A8C"], [1, "#0D1650"]]); c.fillRect(-200, -200, 400, 400); c.save(); c.rotate(0.3);
    const w = 74, sy = lerp(-290, 300, q), step = 38; c.lineJoin = "round";
    for (const s of [-1, 1]) { c.strokeStyle = "rgba(120,86,60,.45)"; c.lineWidth = 34; c.beginPath(); c.moveTo(s * 168, -300); c.lineTo(s * 158, 300); c.stroke(); }
    const g = c.createLinearGradient(-w, 0, w, 0); [[0, "#24120B"], [0.3, "#6E4024"], [0.52, "#8A5530"], [0.78, "#4A2A18"], [1, "#1E0F09"]].forEach((s) => g.addColorStop(s[0], s[1]));
    for (let i = 9; i >= -9; i--) {
      const y = i * step + ((t * 5) % step), k = sst(40, -40, y - sy), lift = 24 * (1 - k), wob = (1 - k) * Math.sin(i * 2.1) * 6;
      c.beginPath(); c.moveTo(-w, y - step); c.lineTo(-w - lift - wob, y + 12); c.quadraticCurveTo(0, y + 26 + 6 * (1 - k), w + lift - wob, y + 12); c.lineTo(w, y - step); c.closePath(); c.fillStyle = g; c.fill();
      c.strokeStyle = `rgba(255,214,150,${lerp(0.75, 0.2, k)})`; c.lineWidth = lerp(3.5, 1.6, k); c.beginPath(); c.moveTo(-w - lift - wob, y + 12); c.quadraticCurveTo(0, y + 26 + 6 * (1 - k), w + lift - wob, y + 12); c.stroke();
    }
    if (q > 0.01) {
      c.save(); c.beginPath(); c.rect(-140, -320, 280, sy + 320); c.clip();
      for (const s of [-1, 1]) { c.strokeStyle = "rgba(248,206,104,.92)"; c.lineWidth = 11; c.beginPath(); c.moveTo(s * (w + 6), -320); c.lineTo(s * (w + 6), 320); c.stroke(); }
      const h = c.createLinearGradient(-w, 0, w, 0); [[0, "rgba(248,200,96,.5)"], [0.3, "rgba(255,240,190,.72)"], [0.42, "rgba(255,226,150,.18)"], [1, "rgba(236,170,60,.42)"]].forEach((s) => h.addColorStop(s[0], s[1])); c.fillStyle = h; c.fillRect(-w, -320, w * 2, 640); c.restore();
      if (q < 0.99) { c.fillStyle = radial(c, 0, sy, 130, [[0, "rgba(255,238,176,.95)"], [0.4, "rgba(246,196,84,.5)"], [1, "rgba(246,196,84,0)"]]); c.fillRect(-140, sy - 130, 280, 260); }
    }
    c.restore();
  }
  const WAT = (() => { const r = rng(12), a = []; for (let i = 0; i < 22; i++) a.push([-175 + r() * 350, r(), 0.5 + r() * 0.5, 7 + r() * 7, r() * TAU]); return a; })();
  function hydra(c, q, t) { // the oil film slows the escape of water
    c.fillStyle = radial(c, 0, -120, 320, [[0, "#FFFDF6"], [1, "#F3DFB6"]]); c.fillRect(-200, -200, 400, 400);
    const top = (x) => -10 + Math.sin(x / 34) * 6 + Math.sin(x / 15 + 1) * 2, ex = lerp(-230, 230, q);
    c.beginPath(); c.moveTo(-200, 220); for (let x = -200; x <= 200; x += 8) c.lineTo(x, top(x)); c.lineTo(200, 220); c.closePath(); const g = c.createLinearGradient(0, -20, 0, 200); g.addColorStop(0, "#A96C47"); g.addColorStop(0.4, "#8E583A"); g.addColorStop(1, "#6E3F27"); c.fillStyle = g; c.fill();
    c.strokeStyle = "rgba(255,214,170,.32)"; c.lineWidth = 2.5; for (let j = 0; j < 4; j++) for (let i = -5; i <= 5; i++) { const x = i * 40 + (j % 2) * 20, y = 34 + j * 36; c.beginPath(); c.ellipse(x, y, 17, 12, 0, 0, TAU); c.stroke(); }
    for (const d of WAT) {
      const u = (t * 0.32 * d[2] + d[1]) % 1, held = d[0] < ex - 20; let y, a = 1, x = d[0] + Math.sin(t * 1.4 + d[4]) * 5;
      if (held) y = 34 + 26 * Math.sin(t * 1.7 * d[2] + d[4]) + d[1] * 80; else { y = lerp(150, -190, u); a = y < 0 ? clamp(1 + y / 170) : 1; }
      c.globalAlpha = a; c.fillStyle = radial(c, x - 3, y - 4, d[3] * 1.4, [[0, "#F2FBFF"], [0.4, "#8CCDF0"], [1, "#2F86C4"]]); c.beginPath(); c.moveTo(x, y - d[3] * 1.8); c.bezierCurveTo(x + d[3] * 0.3, y - d[3], x + d[3], y - d[3] * 0.6, x + d[3], y); c.arc(x, y, d[3], 0, Math.PI); c.bezierCurveTo(x - d[3], y - d[3] * 0.6, x - d[3] * 0.3, y - d[3], x, y - d[3] * 1.8); c.fill(); c.globalAlpha = 1;
    }
    if (q > 0.01) {
      c.beginPath(); c.moveTo(-200, top(-200) + 4); for (let x = -200; x <= Math.min(200, ex); x += 8) c.lineTo(x, top(x) + 4); for (let x = Math.min(200, ex); x >= -200; x -= 8) c.lineTo(x, top(x) - 24 * sst(0, 46, ex - x)); c.closePath();
      const h = c.createLinearGradient(0, -40, 0, 0); h.addColorStop(0, "#FFF0B8"); h.addColorStop(0.4, "#F6C75E"); h.addColorStop(1, "#D9962B"); c.fillStyle = h; c.fill();
    }
  }
  const CELLS = (() => {
    const r = rng(33), pts = []; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) pts.push([i * 56 + (j % 2) * 28 + (r() - 0.5) * 30, j * 50 + (r() - 0.5) * 28]);
    return pts.map((a, n) => { let poly = [[-300, -300], [300, -300], [300, 300], [-300, 300]];
      pts.forEach((b, m) => { if (m === n || !poly.length) return; const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, nx = b[0] - a[0], ny = b[1] - a[1], o = [];
        for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length], dp = (p[0] - mx) * nx + (p[1] - my) * ny, dq = (q[0] - mx) * nx + (q[1] - my) * ny; if (dp <= 0) o.push(p); if (dp * dq < 0) { const u = dp / (dp - dq); o.push([lerp(p[0], q[0], u), lerp(p[1], q[1], u)]); } } poly = o; });
      return { a, poly }; }).filter((q) => q.poly.length > 2 && Math.hypot(q.a[0], q.a[1]) < 260);
  })();
  function grain(c, q, t) { // dry, cracked relief becomes supple and satin
    c.fillStyle = "#E9D3B4"; c.fillRect(-200, -200, 400, 400); const ex = lerp(-260, 260, q);
    for (const k of CELLS) {
      const s = sst(50, -50, k.a[0] - ex), sc = lerp(0.8, 1.02, s); c.beginPath();
      k.poly.forEach((p, i) => { const x = k.a[0] + (p[0] - k.a[0]) * sc, y = k.a[1] + (p[1] - k.a[1]) * sc; c[i ? "lineTo" : "moveTo"](x, y); }); c.closePath();
      const m = (a, b) => Math.round(lerp(a, b, s)); c.fillStyle = `rgb(${m(168, 146)},${m(128, 90)},${m(100, 58)})`; c.fill(); c.lineJoin = "round"; c.lineWidth = 7; c.strokeStyle = c.fillStyle; c.stroke();
      c.strokeStyle = `rgba(110,62,36,${0.4 * s})`; c.lineWidth = 1.6; c.stroke();
    }
    if (q > 0.01) {
      c.save(); c.beginPath(); c.rect(-200, -200, ex + 200, 400); c.clip(); const sh = -120 + 60 * Math.sin(t * 0.9), g = c.createLinearGradient(sh - 150, -160, sh + 190, 160);
      [[0, "rgba(255,222,140,.1)"], [0.42, "rgba(255,236,176,.16)"], [0.5, "rgba(255,250,224,.72)"], [0.58, "rgba(255,236,176,.16)"], [1, "rgba(240,180,80,.2)"]].forEach((s) => g.addColorStop(s[0], s[1])); c.fillStyle = g; c.fillRect(-200, -200, 400, 400); c.restore();
      if (q < 0.99) { const h = c.createLinearGradient(ex - 60, 0, ex + 24, 0); h.addColorStop(0, "rgba(246,199,94,0)"); h.addColorStop(0.7, "rgba(255,226,140,.95)"); h.addColorStop(1, "rgba(246,199,94,0)"); c.fillStyle = h; c.fillRect(ex - 60, -200, 84, 400); }
    }
  }

  /* ---------- figure layer: fills + lines + travelling light, faded at the bottom ---------- */
  function figure(c, n, o) {
    L.setTransform(1, 0, 0, 1, 0, 0); L.globalCompositeOperation = "source-over"; L.globalAlpha = 1; L.clearRect(0, 0, W, H);
    L.save(); L.translate(o.x, o.y); L.scale(o.s, o.s); if (o.rot) { L.translate(500, 1000); L.rotate(o.rot); L.translate(-500, -1000); }
    if (o.fill > 0) { L.save(); L.globalAlpha = clamp(o.fill * 1.4); L.beginPath(); L.arc(o.cx, o.cy, 1250 * o.fill, 0, TAU); L.clip(); L.drawImage(IMG[n], 0, 0, 1000, 1250); L.restore(); }
    if (o.band != null && o.band > -0.2 && o.band < 1.2) {
      L.save(); L.globalCompositeOperation = "source-atop"; const [x0, y0, x1, y1] = o.axis, bx = lerp(x0, x1, o.band), by = lerp(y0, y1, o.band), d = Math.hypot(x1 - x0, y1 - y0), ux = ((x1 - x0) / d) * 150, uy = ((y1 - y0) / d) * 150, g = L.createLinearGradient(bx - ux, by - uy, bx + ux, by + uy);
      [[0, "rgba(255,214,120,0)"], [0.42, "rgba(255,220,136,.42)"], [0.5, "rgba(255,246,214,.7)"], [0.58, "rgba(255,220,136,.42)"], [1, "rgba(255,214,120,0)"]].forEach((s) => g.addColorStop(s[0], s[1])); L.fillStyle = g; L.fillRect(-200, -200, 1500, 1700); L.restore();
    }
    strokes(L, n, { p: o.lines, color: o.color, disp: o.disp, from: o.from, mul: o.mul }); if (o.extra) o.extra(L); L.restore();
    if (o.fade) { L.save(); L.globalCompositeOperation = "destination-out"; const g = L.createLinearGradient(0, o.fade[0], 0, o.fade[1]); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,1)"); L.fillStyle = g; L.fillRect(0, o.fade[0], W, H - o.fade[0]); L.restore(); }
    if (o.top) { L.save(); L.globalCompositeOperation = "destination-out"; const g = L.createLinearGradient(0, o.top[0], 0, o.top[1]); g.addColorStop(0, "rgba(0,0,0,1)"); g.addColorStop(1, "rgba(0,0,0,0)"); L.fillStyle = g; L.fillRect(0, 0, W, o.top[1]); L.restore(); }
    c.drawImage(layer, 0, 0);
  }

  /* ---------- the song: bar grid (114 bpm) + measured energy at 30 fps ---------- */
  const BT = window.BEAT, BAR = BT.bar, b = (n) => n * BAR;
  const at = (a, t) => { const i = clamp(t * 30, 0, a.length - 1), k = i | 0; return lerp(a[k], a[Math.min(k + 1, a.length - 1)], i - k); };
  const kick = (t) => at(BT.k, t), high = (t) => at(BT.h, t), body = (t) => at(BT.e, t);
  const spec = (t, i) => { const k = clamp(t * 30, 0, BT.s.length - 1) | 0; return BT.s[k][clamp(i | 0, 0, 19)]; };
  const beat = (t) => Math.exp(-4.2 * ((t / (BAR / 4)) % 1)) * (0.35 + 0.65 * body(t)), down = (t) => Math.exp(-3.2 * ((t / BAR) % 1) * 2);
  const T = { N: b(3), H: b(8) - 0.3, F: b(14) - 0.3, S: b(20) - 0.42, C: b(26) - 0.36, G: b(33) - 0.32 }; // wipes peak on the downbeat
  const sway = (t, a) => a * Math.sin((t * TAU) / (2 * BAR)) * (0.5 + 0.5 * body(t));

  /* ---------- scenes ---------- */
  const TIP = { x: 499, y: 796 };
  function sGarde(c, t) {
    const f0 = T.N - 0.831, up = P(t, f0, T.N, E.in2), pb = beat(t), r = lerp(40, 50, clamp(t / f0)) + 3 * pb, ty = -92 + TIP.y, y0 = ty + 2.08 * r, fall = clamp((t - f0) / 0.831);
    navy(c, t, 540, 800, 0.24 + 0.14 * pb); dust(c, t, "#FFE3A0", 0.75 + 0.5 * high(t), t < f0 + 0.4 ? [[940, 1560]] : []);
    c.save(); c.translate(540 - TIP.x, -92 - up * 1150);
    const sw = (x, y) => { const k = Math.hypot(x, y) / 900; return [Math.sin((t * TAU) / BAR + y / 300) * 5 * k * k, Math.sin((t * TAU) / (2 * BAR) + x / 260) * 5 * k * k]; };
    const hold = (x, y) => { const a = sw(x, y), k = sst(60, 260, Math.hypot(x - TIP.x, y - TIP.y)); return [a[0] * k, a[1] * k]; };
    c.drawImage(IMG.branch, 0, 0, 1000, 1250); strokes(c, "branch", { color: GOLD, disp: hold, mul: 0.95 }); c.restore();
    if (t < T.N + 0.05) drop(c, 540, fall > 0 ? lerp(y0, 1010, fall * fall) : y0, r + 12 * fall, 1 + 0.32 * fall * (1 - 0.3 * fall), 0.5 + 0.3 * pb);
  }
  function sNature(c, t) {
    const cy = 770, R = 238, th = 60; gold(c, t, 540, cy);
    const on = P(t, b(3) + 0.42, b(3) + 1.2, E.out), out = P(t, b(7.5), b(7.66), E.in2);
    const p = 0.575 * P(t, b(3.75), b(4.5), E.io) + 0.425 * P(t, b(4.5), b(5), E.io), pop = t > b(5) ? Math.exp(-5 * (t - b(5))) : 0;
    c.lineCap = "butt"; c.globalAlpha = on;
    c.fillStyle = "rgba(255,250,236,.6)"; c.beginPath(); c.arc(540, cy, R - th / 2 - 8, 0, TAU); c.fill();
    c.lineWidth = th; c.strokeStyle = "rgba(11,20,68,.16)"; c.beginPath(); c.arc(540, cy, R * lerp(0.8, 1, on), 0, TAU); c.stroke(); c.lineWidth = th + 16 * pop;
    const a0 = -Math.PI / 2, a = 0.8 * p * TAU, s1 = Math.min(a, 0.46 * TAU);
    c.strokeStyle = NAVY; c.beginPath(); c.arc(540, cy, R, a0, a0 + s1); c.stroke();
    if (a > 0.466 * TAU) { c.strokeStyle = "#98480F"; c.beginPath(); c.arc(540, cy, R, a0 + 0.465 * TAU, a0 + a); c.stroke(); }
    for (let i = 0; i < 60; i++) { const g = a0 + (i / 60) * TAU, k = i / 60 < 0.8 * p ? 1 : 0.4, l = 8 + 26 * spec(t, Math.abs(i - 30) * 0.66) * on; c.strokeStyle = `rgba(11,20,68,${0.75 * k})`; c.lineWidth = 5; c.beginPath(); c.moveTo(540 + Math.cos(g) * 286, cy + Math.sin(g) * 286); c.lineTo(540 + Math.cos(g) * (286 + l), cy + Math.sin(g) * (286 + l)); c.stroke(); }
    c.globalAlpha = 1;
    const m = P(t, b(5.4), b(6.1), E.io); if (m > 0) molecule(c, 540, 1250, m, 1 - out);
    const hole = P(t, T.H - 0.42, T.H, E.out) * (R - th / 2); if (hole > 1) { c.fillStyle = NAVY; c.beginPath(); c.arc(540, cy, hole, 0, TAU); c.fill(); }
  }
  function molecule(c, x, y, p, al) { // gamma-tocopherol, the main vitamin E of argan oil
    const r = 46, h = (r * Math.sqrt(3)) / 2; c.save(); c.globalAlpha = al; c.translate(x - 276, y); c.strokeStyle = NAVY; c.lineWidth = 6; c.lineCap = "round"; c.lineJoin = "round";
    const hex = (cx) => [[cx, -r], [cx + h, -r / 2], [cx + h, r / 2], [cx, r], [cx - h, r / 2], [cx - h, -r / 2]], A = hex(0), B = hex(2 * h), seg = [];
    for (let i = 0; i < 6; i++) seg.push([A[i], A[(i + 1) % 6]]); for (const i of [0, 1, 2, 3, 5]) if (i !== 4) seg.push([B[i], B[(i + 1) % 6]]);
    [[0, 1], [2, 3], [4, 5]].forEach(([i, j]) => { const f = 0.74; seg.push([[A[i][0] * f, A[i][1] * f], [A[j][0] * f, A[j][1] * f]]); });
    seg.push([A[5], [A[5][0] - 34, A[5][1] - 20]]); seg.push([A[4], [A[4][0] - 34, A[4][1] + 20]]); seg.push([A[3], [A[3][0], A[3][1] + 38]]);
    let q = B[2]; seg.push([q, [q[0] + 8, q[1] + 42]]);
    for (let i = 0; i < 13; i++) { const n = [q[0] + 42.5, q[1] + (i % 2 ? 24 : -24)]; seg.push([q, n]); if (i === 3 || i === 7 || i === 11) seg.push([n, [n[0], n[1] + 40]]); q = n; }
    const N = seg.length; seg.forEach((s, i) => { const u = clamp(p * (N + 5) - i, 0, 5) / 5; if (u <= 0) return; c.beginPath(); c.moveTo(s[0][0], s[0][1]); c.lineTo(lerp(s[0][0], s[1][0], u), lerp(s[0][1], s[1][1], u)); c.stroke(); });
    const la = clamp((p - 0.35) * 4); c.globalAlpha = al * la; c.font = '600 34px "Inter", sans-serif'; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#F2CE77"; c.beginPath(); c.arc(B[3][0], B[3][1], 20, 0, TAU); c.fill(); c.fillStyle = "#98480F"; c.fillText("O", B[3][0], B[3][1] + 2); c.fillText("HO", A[5][0] - 62, A[5][1] - 30); c.restore();
  }
  const wind = (t) => (x, y) => { // the hair moves on the tempo of the song
    const k = Math.max(sst(620, 860, x) * sst(300, 420, y), sst(690, 1010, y) * sst(470, 620, x)) * (0.75 + 0.55 * body(t)); if (!k) return [0, 0];
    return [k * 11 * Math.sin((t * TAU) / (2 * BAR) - y / 120), k * (19 * Math.sin((t * TAU) / BAR - x / 125) + 7 * Math.sin((t * TAU * 2) / BAR - x / 60))];
  };
  let runners = null;
  function sHair(c, t) {
    navy(c, t, 700, 860, 0.18 + 0.1 * beat(t)); dust(c, t, "#FFE3A0", 0.7 + 0.5 * high(t), [[230, 470], [1300, 1610]]);
    const z = P(t, b(9), b(9.5), E.io), s = lerp(1.07, 0.9, z), x = lerp(8, 70, z), y = lerp(300, 335, z), wd = wind(t), sweep = E.sine(clamp(((t - b(9.5)) / BAR / 2 % 1) * 1.6)) * (t > b(9.5) ? 1 : 0);
    const sx = lerp(300, 1250, sweep), grad = L.createLinearGradient(sx - 260, 200, sx + 60, 420); grad.addColorStop(0, GOLD); grad.addColorStop(0.5, "#FFFBEA"); grad.addColorStop(1, GOLD);
    figure(c, "hair", { x, y, s, rot: sway(t, 0.014), fill: P(t, b(8.5), b(9.15), E.io), cx: 440, cy: 450, lines: P(t, b(8) + 0.1, b(9), E.lin), color: sweep > 0 && sweep < 1 ? grad : GOLD, disp: wd, mul: 1.12, fade: [lerp(1270, 1165, z), lerp(1440, 1305, z)],
      band: P(t, b(9), b(9.7), E.sine) * 1.5 - 0.25, axis: [150, 300, 620, 760],
      extra: (l) => {
        if (!runners) runners = LN.hair.filter((q) => q.len > 260 && q.mx > 560 && q.my > 330).slice(0, 9);
        runners.forEach((q, i) => { const u = (t / (2 * BAR) + i * 0.137) % 1, on = clamp((t - b(9)) * 1.2) * Math.sin(u * Math.PI), d = u * q.len; if (on < 0.05) return; let k = 1; while (k < q.cum.length - 1 && q.cum[k] < d) k++; const f = (d - q.cum[k - 1]) / (q.cum[k] - q.cum[k - 1] || 1); let X = lerp(q.p[2 * k - 2], q.p[2 * k], f), Y = lerp(q.p[2 * k - 1], q.p[2 * k + 1], f); const v = wd(X, Y); drop(l, X + v[0], Y + v[1], (9 + 4 * beat(t)) * on, 1, 0.55); });
      } });
    const r = P(t, b(9.5), b(9.5) + 0.6, E.back) * (176 + 5 * beat(t)); lens(c, 846, 1072, r, GOLD, (k) => { fibre(k, P(t, b(10), b(11.5), E.sine), t); const w = P(t, T.F - 0.28, T.F, E.in2); if (w > 0) { k.fillStyle = IVORY; k.beginPath(); k.arc(0, 0, 200 * w, 0, TAU); k.fill(); } });
  }
  function sFace(c, t) {
    ivory(c, t); const z = P(t, b(15), b(15.5), E.io), s = lerp(1.0, 0.86, z), x = lerp(43, 113, z), y = lerp(352, 382, z), cx = x + 497 * s, cy = y + 420 * s, R = 300 * P(t, T.F + 0.42, T.F + 1.4, E.back) * lerp(1, 0.92, z) * (1 + 0.012 * beat(t));
    if (R > 2) {
      c.save(); c.translate(cx, cy); c.strokeStyle = "#D9A242"; c.lineCap = "round"; const ry = P(t, b(14.4), b(15), E.out);
      for (let i = 0; i < 48; i++) { // the rays are the equaliser of the song
        const a = (i / 48) * TAU + t * 0.05, l = (14 + 74 * spec(t, Math.abs(i - 24) * 0.8)) * ry; if (ry < 0.02 || (cy + Math.sin(a) * (R + 100) < 490 && Math.abs(Math.cos(a) * R) < 330)) continue;
        c.lineWidth = i % 2 ? 5 : 7; c.beginPath(); c.moveTo(Math.cos(a) * (R + 24), Math.sin(a) * (R + 24)); c.lineTo(Math.cos(a) * (R + 24 + l), Math.sin(a) * (R + 24 + l)); c.stroke(); }
      c.fillStyle = radial(c, -90, -120, R * 1.5, [[0, "#FBE3A4"], [0.5, "#F0C566"], [1, "#DDA23B"]]); c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill(); c.restore();
    }
    figure(c, "face", { x, y, s, rot: sway(t, 0.013), fill: P(t, b(14.45), b(15.1), E.io), cx: 480, cy: 450, lines: P(t, T.F + 0.05, b(14.95), E.lin), color: (q) => (q.hair ? "#C08E46" : NAVY), mul: 1, fade: [lerp(1290, 1165, z), lerp(1450, 1305, z)],
      band: t < b(17) ? P(t, b(15), b(15.8), E.sine) * 1.5 - 0.25 : P(t, b(18), b(18.8), E.sine) * 1.5 - 0.25, axis: [330, 200, 620, 760],
      extra: (l) => { const a = P(t, b(15.2), b(15.7), E.out) * (0.3 + 0.32 * beat(t)); if (a > 0.01) for (const q of [[372, 500], [548, 505]]) { l.fillStyle = radial(l, q[0], q[1], 80, [[0, `rgba(255,206,110,${a})`], [1, "rgba(255,206,110,0)"]]); l.fillRect(q[0] - 80, q[1] - 80, 160, 160); } } });
    const r = P(t, b(15.5), b(15.5) + 0.6, E.back) * (176 + 5 * beat(t)); lens(c, 852, 1076, r, "#C98F30", (k) => hydra(k, P(t, b(16), b(17.5), E.sine), t));
  }
  function sSkin(c, t) {
    gold(c, t, 540, 860); const hit = b(21), z = P(t, b(21.2), b(21.7), E.io), s = lerp(1.08, 0.95, z), x = lerp(-5, 42, z), y = lerp(215, 252, z), R = 392 * P(t, T.S + 0.65, T.S + 1.75, E.back) * lerp(1, 0.88, z), cy = y + 640 * s;
    if (R > 2) { c.fillStyle = radial(c, 540, cy - 120, R * 1.5, [[0, "#24338A"], [1, NAVY]]); c.beginPath(); c.arc(540, cy, R, 0, TAU); c.fill(); for (let i = 0; i < 3; i++) { const u = (t / BAR + i / 3) % 1; c.strokeStyle = `rgba(255,248,224,${0.7 * (1 - u)})`; c.lineWidth = 5 * (1 - u) + 1; c.beginPath(); c.arc(540, cy, R + 8 + 70 * u, 0, TAU); c.stroke(); } }
    const fx = 262, fy = 702;
    figure(c, "skin", { x, y, s, rot: sway(t, 0.007), fill: P(t, T.S + 0.6, T.S + 1.9, E.sine), cx: 480, cy: 620, top: [530, 660], lines: P(t, T.S + 0.35, T.S + 1.8, E.lin), from: (q) => clamp(q.mx / 1000), color: NAVY, mul: 1.05,
      band: t > hit ? (t < b(23) ? P(t, hit, hit + 1.7, E.sine) : P(t, b(24), b(24.8), E.sine)) * 1.4 - 0.1 : null, axis: [250, 640, 820, 960],
      extra: (l) => { const u = (t - hit) / 1.1; if (u > 0 && u < 1) for (let i = 0; i < 3; i++) { const v = clamp(u * 1.5 - i * 0.22); if (v <= 0 || v >= 1) continue; l.strokeStyle = `rgba(255,236,176,${1 - v})`; l.lineWidth = 7 * (1 - v) + 1; l.beginPath(); l.ellipse(fx, fy, 96 * v, 32 * v, 0.32, 0, TAU); l.stroke(); } } });
    if (t > hit - 0.72 && t < hit) { const u = (t - hit + 0.72) / 0.72; drop(c, x + fx * s, lerp(-120, y + fy * s - 20, u * u), 34, 1.25, 0.5); }
    const r = P(t, b(21.7), b(21.7) + 0.6, E.back) * (170 + 5 * beat(t)); lens(c, 232, 1140, r, NAVY, (k) => grain(k, P(t, b(22.25), b(23.75), E.sine), t));
  }
  function sFinal(c, t) {
    const pb = beat(t); navy(c, t, 540, 792, 0.3 + 0.16 * pb); const o = T.C, a = P(t, o + 0.65, o + 1.9, E.out), y = 792, rot = (t - o) * 0.03;
    c.save(); c.strokeStyle = GOLD; c.lineJoin = "miter";
    for (let i = 0; i < 2; i++) { const u = (t / (2 * BAR) + i / 2) % 1; c.globalAlpha = a * 0.5 * Math.sin(u * Math.PI); c.lineWidth = 3; star(c, 540, y, lerp(170, 352, u), rot); c.stroke(); }
    c.globalAlpha = a; c.lineWidth = 7 + 3 * pb; star(c, 540, y, 372 * lerp(0.86, 1, a), rot); c.stroke(); c.lineWidth = 2.6; star(c, 540, y, 348 * lerp(0.86, 1, a), rot); c.stroke(); c.restore();
    c.fillStyle = radial(c, 540, y, 340, [[0, `rgba(255,214,128,${(0.36 + 0.2 * pb) * a})`], [1, "rgba(238,195,99,0)"]]); c.fillRect(150, y - 400, 780, 800);
    dust(c, t, "#FFE3A0", 0.8 + 0.5 * high(t), [[190, 420], [1160, 1560]]); const k = P(t, o + 0.8, o + 1.95, E.out), h = 696 * (1 + 0.006 * pb), w = (h * IMG.flacon.width) / IMG.flacon.height;
    L.setTransform(1, 0, 0, 1, 0, 0); L.globalCompositeOperation = "source-over"; L.globalAlpha = 1; L.clearRect(0, 0, W, H); L.drawImage(IMG.flacon, 540 - w / 2, y + 348 - h + 70 * (1 - k), w, h);
    const sw = t > b(27) ? E.sine(clamp((((t - b(27)) / (2 * BAR)) % 1) * 2.4)) : 0;
    if (sw > 0 && sw < 1) { L.globalCompositeOperation = "source-atop"; const X = lerp(330, 760, sw), g = L.createLinearGradient(X - 80, y - 60, X + 80, y + 20); g.addColorStop(0, "rgba(255,240,200,0)"); g.addColorStop(0.5, "rgba(255,248,226,.5)"); g.addColorStop(1, "rgba(255,240,200,0)"); L.fillStyle = g; L.fillRect(0, 0, W, H); L.globalCompositeOperation = "source-over"; }
    c.globalAlpha = k; c.drawImage(layer, 0, 0); c.globalAlpha = 1;
  }

  /* ---------- transitions: each one starts on the first beat of a bar ---------- */
  const SPL = (() => { const r = rng(9), a = []; for (let i = 0; i < 18; i++) a.push([-Math.PI * (0.06 + 0.88 * r()), 1100 + r() * 1700, 12 + r() * 26]); return a; })();
  function render(c, t) {
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
    const within = (path, fn) => { c.save(); path(); c.clip(); fn(c, t); c.restore(); };
    if (t < T.N) sGarde(c, t);
    else if (t < T.N + 0.7) { // the drop of the song: the oil floods the frame
      sGarde(c, t); const u = t - T.N, R = 1500 * P(u, 0, 0.62, E.out);
      within(() => { c.beginPath(); for (let i = 0; i <= 240; i++) { const a = (i / 240) * TAU, r = R * (1 + (0.05 * Math.sin(a * 5 + 1) + 0.03 * Math.sin(a * 8 - u * 6)) * (1 - 0.7 * u)); c[i ? "lineTo" : "moveTo"](540 + Math.cos(a) * r, 1010 + Math.sin(a) * r); } }, sNature);
      for (const s of SPL) drop(c, 540 + Math.cos(s[0]) * s[1] * u, 1010 + Math.sin(s[0]) * s[1] * u + 2600 * u * u, s[2] * (1 - u * 0.7), 1, 0.25);
    } else if (t < T.H) sNature(c, t);
    else if (t < T.H + 0.72) { sNature(c, t); within(() => { c.beginPath(); c.arc(540, 770, lerp(208, 1400, P(t, T.H, T.H + 0.7, E.io)), 0, TAU); }, sHair); }
    else if (t < T.F) sHair(c, t);
    else if (t < T.F + 0.74) { sHair(c, t); within(() => { c.beginPath(); c.arc(846, 1072, lerp(170, 1560, P(t, T.F, T.F + 0.72, E.io)), 0, TAU); }, sFace); }
    else if (t < T.S) sFace(c, t);
    else if (t < T.S + 1.1) { // the oil rises like a tide
      sFace(c, t); const lv = lerp(2030, -130, P(t, T.S, T.S + 1.08, E.io)), wv = (x, k) => lv + k + 46 * Math.sin(x / 175 + t * 5.2) + 22 * Math.sin(x / 82 - t * 6.4);
      const edge = (k) => () => { c.beginPath(); c.moveTo(-10, H + 20); for (let x = -10; x <= W + 10; x += 12) c.lineTo(x, wv(x, k)); c.lineTo(W + 10, H + 20); c.closePath(); };
      c.fillStyle = "#FFEFC2"; edge(-34)(); c.fill(); within(edge(0), sSkin);
    } else if (t < T.C) sSkin(c, t);
    else if (t < T.C + 0.86) { sSkin(c, t); const u = P(t, T.C, T.C + 0.84, E.in2), R = 1840 * u, rot = lerp(-0.8, 0, u), Y = 792; c.fillStyle = "#FFF3CF"; star(c, 540, Y, R + 46 * Math.min(1, u * 9), rot); c.fill(); c.fillStyle = "#C98F30"; star(c, 540, Y, R + 14 * Math.min(1, u * 9), rot); c.fill(); within(() => star(c, 540, Y, R, rot), sFinal); }
    else if (t < T.G + 0.9) sFinal(c, t);
    else { c.fillStyle = NAVY; c.fillRect(0, 0, W, H); }
  }

  /* ---------- mount ---------- */
  const load = (k, src) => { const i = new Image(); i.src = src; return i.decode().then(() => { IMG[k] = i; }); };
  const ready = Promise.all([load("hair", "assets/img/fill_hair.png"), load("face", "assets/img/fill_face.png"), load("skin", "assets/img/fill_skin.png"), load("branch", "assets/img/fill_branch.png"), load("flacon", "assets/img/flacon.png"), document.fonts.load('600 34px "Inter"', "HO")]).then(() => {
    prep(); LN.face.forEach((s) => { s.hair = window.HAIRSET[Math.floor(clamp(s.my, 0, 1249) / 10)].charCodeAt(Math.floor(clamp(s.mx, 0, 999) / 10)) === 49; });
  });
  window.__hf = window.__hf || {}; window.__hf.buildReady = window.__hf.buildReady || {}; window.__hf.buildReady.ailila = ready;
  let ctx = null, cur = 0, ok = false;
  const paint = () => { if (ctx && ok) render(ctx, cur); };
  ready.then(() => { ok = true; paint(); });
  window.addEventListener("hf-seek", (e) => { cur = e.detail.time; if (ok) paint(); else if (e.detail.waitUntil) e.detail.waitUntil(ready.then(paint)); });
  window.AILILA = { mount(el) { ctx = el.getContext("2d", { alpha: false }); paint(); }, render, ready };
})();
