/* Proof set-ups of assets/kits/figures.js. Bench at T = 1, 11, 21, 31, 41, 51:
 *   node tools/bench.cjs 1 11 21 31 41 51 --manifest ./scenes/_test-figures.manifest.js --shot <dir> --n 2 --parts
 */
export default [
  { src: "./_test-figures.js", id: "test-figures-G1", start: 0, end: 10, params: { setup: "G1" } },
  { src: "./_test-figures.js", id: "test-figures-G2", start: 10, end: 20, params: { setup: "G2" } },
  { src: "./_test-figures.js", id: "test-figures-G3", start: 20, end: 30, params: { setup: "G3" } },
  { src: "./_test-figures.js", id: "test-figures-G4", start: 30, end: 40, params: { setup: "G4" } },
  { src: "./_test-figures.js", id: "test-figures-G5", start: 40, end: 50, params: { setup: "G5" } },
  { src: "./_test-figures.js", id: "test-figures-G6", start: 50, end: 78, params: { setup: "G6" } },
];
