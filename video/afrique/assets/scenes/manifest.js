/* =============================================================================
 *  SCENE MANIFEST — the ordered list of scene modules. This is the ONLY file
 *  edited to register a scene.
 *
 *  An entry is either
 *    "./s3-fleuve.js"                         (the module's own id/start/end/transitionIn are used)
 *  or
 *    { src: "./s3-fleuve.js", start: 14, end: 24, transitionIn: {...}, id: "...", params: {...} }
 *      (any field given here OVERRIDES the module's; params is passed to build(ctx, params))
 *
 *  Paths are relative to this file. A module that fails to import or build is
 *  replaced by a magenta placeholder carrying its id; the other scenes keep working.
 *
 *  The canvas clip covers 0-78 s; the outro covers 78-82.5 s.
 * ========================================================================== */
export default [
  // --- DEMO (three takes of the template, to exercise the transitions). Replace with the real scenes. ---
  { src: "./_template.js", id: "demo-aube", start: 0, end: 26, params: { palette: "aube" } },
  {
    src: "./_template.js", id: "demo-midi", start: 26, end: 52, params: { palette: "midi", word: "Afrique" },
    transitionIn: { type: "ink", duration: 1.2, color: "#0B0B0C", center: [0.5, 0.42], seed: 4 },
  },
  {
    src: "./_template.js", id: "demo-crepuscule", start: 52, end: 78, params: { palette: "crepuscule" },
    transitionIn: { type: "flood", duration: 1.0, color: "#E3B34C", angle: 90 },
  },
];
