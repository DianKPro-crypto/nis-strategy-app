import { renderFilm, buildEvents, texts, DUR, setLogo } from './film.js';
const cv = document.getElementById('c'), g = cv.getContext('2d');
await Promise.all(['400 40px Newsreader', '600 40px Newsreader', '500 40px Caveat', '700 40px Caveat',
  '400 20px "IBM Plex Mono"', '500 20px "IBM Plex Mono"', '700 40px "Playfair Display"', '500 20px Inter'].map(f => document.fonts.load(f)));
const img = new Image(); img.src = 'assets/dk_pro_logo.png'; await img.decode(); setLogo(img);
window.DUR = DUR;
window.EV = buildEvents();
window.TEXTS = texts;
window.render = t => renderFilm(g, t);
window.READY = true;
