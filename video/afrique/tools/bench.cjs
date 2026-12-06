#!/usr/bin/env node
/* =============================================================================
 *  AFRIQUE — pure-GL frame cost bench (no HyperFrames capture overhead)
 *
 *    node tools/bench.cjs <t1> <t2> …            ms/frame of the whole engine pipeline at each global time
 *      --n 3                 draws averaged per time (each followed by a 1-pixel readback)
 *      --parts               also split the time into scene render(s) and post
 *      --look '<json>'       merge a look over every scene, e.g. '{"bloom":{"strength":0},"dof":null}'
 *      --msaa 0|4            override the MSAA sample count of the scene target
 *      --shot <dir>          also save the canvas at each time as <dir>/bench-<T>.png (3D only, no HTML overlays)
 *      --manifest <path>     scene list to load instead of scenes/manifest.js, relative to assets/ (e.g. ./scenes/_test-arbre.manifest.js)
 *      --json                machine-readable output
 *
 *  Budget: <= ~750 ms/frame on normal frames, <= ~1300 ms on transition frames (<= 1 s windows).
 *  It starts its own static server on the project folder and runs Playwright's Chromium with
 *  software WebGL (SwiftShader), like the HyperFrames renderer on this machine.
 * ========================================================================== */
const http = require("http");
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "..");
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg",
  ".mp3": "audio/mpeg", ".woff2": "font/woff2", ".svg": "image/svg+xml",
};

function parseArgs(argv) {
  const out = { times: [], n: 3, parts: false, look: null, msaa: null, shot: null, json: false, manifest: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--n") out.n = parseInt(argv[++i], 10);
    else if (a === "--parts") out.parts = true;
    else if (a === "--look") out.look = JSON.parse(argv[++i]);
    else if (a === "--msaa") out.msaa = parseInt(argv[++i], 10);
    else if (a === "--shot") out.shot = path.resolve(argv[++i]);
    else if (a === "--json") out.json = true;
    else if (a === "--manifest") out.manifest = argv[++i];
    else if (!Number.isNaN(parseFloat(a))) out.times.push(parseFloat(a));
    else throw new Error("unknown argument: " + a);
  }
  if (!out.times.length) throw new Error("usage: node tools/bench.cjs <t1> <t2> … [--n 3] [--parts] [--look json] [--msaa n] [--shot dir] [--json]");
  return out;
}

function serve() {
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const file = path.join(ROOT, rel === "/" ? "index.html" : rel);
    if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404); return res.end("not found"); }
      res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-store" });
      res.end(buf);
    });
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}

(async () => {
  const args = parseArgs(process.argv.slice(2));
  const server = await serve();
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  let code = 0;
  try {
    const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
    page.setDefaultTimeout(0);
    const errors = [];
    page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") errors.push(`[${m.type()}] ${m.text()}`); });
    page.on("pageerror", (e) => errors.push("[pageerror] " + e.message));
    // nothing leaves the machine: external requests (the GSAP CDN tag) are dropped, the engine does not need them
    await page.route((url) => !url.href.startsWith(origin), (route) => route.abort());
    const t0 = Date.now();
    await page.goto(origin + "/index.html" + (args.manifest ? "?manifest=" + encodeURIComponent(args.manifest) : ""), { waitUntil: "load" });
    await page.evaluate(() => window.__hf.buildReady["scene3d"]);
    const bootMs = Date.now() - t0;
    const info = await page.evaluate(() => ({ ...window.__afrique.info, msaa: window.__afrique.post.msaa, scenes: window.__afrique.scenes.map((s) => `${s.id} ${s.start}-${s.end}${s.failed ? " FAILED" : ""}`) }));
    if (args.msaa !== null) await page.evaluate((n) => window.__afrique.setMSAA(n), args.msaa);
    if (args.look) await page.evaluate((l) => { window.__afrique.lookOverride = l; }, args.look);
    const rows = [];
    for (const T of args.times) {
      const r = await page.evaluate(([t, n, parts]) => window.__afrique.bench(t, n, { parts }), [T, args.n, args.parts]);
      rows.push(r);
      if (args.shot) {
        fs.mkdirSync(args.shot, { recursive: true });
        const url = await page.evaluate(() => document.getElementById("gl").toDataURL("image/png"));
        fs.writeFileSync(path.join(args.shot, `bench-${T}.png`), Buffer.from(url.split(",")[1], "base64"));
      }
    }
    const builds = await page.evaluate(() => window.__afrique.log);
    if (args.json) {
      console.log(JSON.stringify({ info, bootMs, builds, rows, errors }, null, 1));
    } else {
      console.log(`GL: ${info.glRenderer}`);
      console.log(`target: ${info.hdr ? "RGBA16F" : "RGBA8"} · MSAA x${args.msaa ?? info.msaa} · boot ${bootMs} ms (engine + scene at t=0)`);
      console.log(`scenes: ${info.scenes.join(" | ")}`);
      console.log(`builds: ${builds.map((b) => `${b.id} ${b.buildMs} ms`).join(" | ")}`);
      if (args.look) console.log(`look override: ${JSON.stringify(args.look)}`);
      console.log("");
      console.log("   T (s)  ms/frame  (best)  scene(s)" + (args.parts ? "  [parts]" : ""));
      for (const r of rows) {
        const who = r.scenes.join(" -> ") + (r.transition ? `  (transition: ${r.transition})` : "");
        const parts = r.parts ? "  [" + Object.entries(r.parts).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(" · ") + "]" : "";
        const flag = r.ms > (r.transition ? 1300 : 750) ? "  OVER BUDGET" : "";
        console.log(`${r.T.toFixed(2).padStart(8)}  ${r.ms.toFixed(0).padStart(8)}  ${("(" + (r.min ?? 0).toFixed(0) + ")").padStart(6)}  ${who}${parts}${flag}`);
      }
      if (errors.length) {
        console.log("\nconsole:");
        for (const e of [...new Set(errors)].slice(0, 30)) console.log("  " + e);
      }
    }
  } catch (err) {
    console.error(err);
    code = 1;
  } finally {
    await browser.close();
    server.close();
  }
  process.exit(code);
})();
