/* Test manifest of the kit "tree.js" (not part of the film):
 *   node tools/bench.cjs 5 15 25 35 45 55 --manifest ./scenes/_test-tree.manifest.js --shot <dir> --n 2 --parts
 * Stills are taken at the 5th second of each set-up. */
export default [
  { src: "./_test-tree.js", id: "T1-arbre-055", start: 0, end: 10, params: { shot: "T1" } },
  { src: "./_test-tree.js", id: "T2-arbre-075", start: 10, end: 20, params: { shot: "T2" } },
  { src: "./_test-tree.js", id: "T3-arbre-100", start: 20, end: 30, params: { shot: "T3" } },
  { src: "./_test-tree.js", id: "T4-helice", start: 30, end: 40, params: { shot: "T4" } },
  { src: "./_test-tree.js", id: "T5-fleurs-rafale", start: 40, end: 50, params: { shot: "T5" } },
  { src: "./_test-tree.js", id: "T6-souche", start: 50, end: 60, params: { shot: "T6" } },
];
