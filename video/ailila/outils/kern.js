// pair kerning (em) for the words that are animated letter by letter
const { chromium } = require('playwright'); const fs = require('fs');
(async () => { const b = await chromium.launch(), p = await b.newPage(); const f = fs.readFileSync('une-goutte/assets/fonts/PlayfairDisplay-italic.woff2').toString('base64');
  await p.setContent(`<style>@font-face{font-family:PF;font-weight:400 600;src:url(data:font/woff2;base64,${f})}</style><canvas></canvas>`);
  const r = await p.evaluate(async (ws) => { await document.fonts.load('500 100px PF'); const c = document.querySelector('canvas').getContext('2d'); c.font = '500 100px PF'; const m = (s) => c.measureText(s).width, o = {};
    for (const w of ws) { const a = [...w]; o[w] = a.map((x, i) => i < a.length - 1 ? +((m(x + a[i + 1]) - m(x) - m(a[i + 1])) / 100).toFixed(4) : 0); } return o; }, ['Cheveux', 'Visage', 'Peau', 'L’or liquide']);
  fs.writeFileSync('ref/kern.json', JSON.stringify(r)); console.log(JSON.stringify(r)); await b.close(); })();
