/* =============================================================================
 *  SCENE MANIFEST — the ordered list of scene modules and THE place where the
 *  film's timing lives (start / end in global seconds, 24 fps). To retime the
 *  film on the recorded voice, change the numbers here and the matching
 *  data-start / data-duration of the text overlays in index.html.
 *
 *  A module that fails to import or build is replaced by a magenta placeholder
 *  carrying its id; the other scenes keep working.
 *  The canvas clip covers 0-78 s; the Dian K Pro outro covers 79.25-83.75 s (black hold 78-79.25).
 * ========================================================================== */
export default [
  { src: "./s1-seuil.js", id: "s1-seuil", start: 0, end: 4 }, // LE SEUIL
  { src: "./s2-allee.js", id: "s2-allee", start: 4, end: 14 }, // L'ALLÉE
  { src: "./s3-fleuve.js", id: "s3-fleuve", start: 14, end: 24 }, // LE FLEUVE
  { src: "./s4-mur.js", id: "s4-mur", start: 24, end: 34 }, // LE MUR
  { src: "./s5-dos.js", id: "s5-dos", start: 34, end: 44 }, // LE DOS
  { src: "./s6-arbre.js", id: "s6-arbre", start: 44, end: 58 }, // L'ARBRE
  { src: "./s7-repousse.js", id: "s7-repousse", start: 58, end: 64 }, // IL REPOUSSE
  { src: "./s8-fruit.js", id: "s8-fruit", start: 64, end: 70 }, // LE FRUIT
  { src: "./s9-dedicace.js", id: "s9-dedicace", start: 70, end: 78 }, // LA DÉDICACE
];
