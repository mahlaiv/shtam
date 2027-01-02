// Бере гру з кореня репозиторію й готує www для застосунку
import fs from 'node:fs';
import { build } from 'esbuild';
import { legal } from './legal.mjs';
import { enabledOpt } from './opt.mjs';
fs.mkdirSync('www', { recursive: true });
await build({ entryPoints: ['native/native.js'], bundle: true, minify: true, outfile: 'www/native.js', target: 'es2020' });
let h = fs.readFileSync('../index.html', 'utf8');
if (!h.includes('<head>')) throw new Error('нема <head>');
h = h.replace('<head>', () => '<head><script src="native.js"></script>').replace(/<link rel="manifest"[^>]*>\n?/, '');
h = legal(h);
fs.writeFileSync('www/index.html', h);
// дані гри: частини, на які посилається сторінка
fs.rmSync('www/d', { recursive: true, force: true });
fs.mkdirSync('www/d', { recursive: true });
for (const [f] of JSON.parse(h.match(/window\.__pf=(\[.*?\])<\/script>/)[1])) fs.copyFileSync('../' + f, 'www/' + f);
// необов'язкові частини, увімкнені для гравців: щоб нові моделі й фізика працювали без мережі
for (const [, f] of enabledOpt(h)) fs.copyFileSync('../' + f, 'www/' + f);
const c = JSON.parse(fs.readFileSync('cloud.json', 'utf8'));
if (!/^\d+$/.test(c.playGamesProjectId)) throw new Error('playGamesProjectId має бути числом');
fs.writeFileSync('android/app/src/main/res/values/cloud.xml', `<?xml version="1.0" encoding="utf-8"?>\n<!-- заповнює build-www.mjs з app/cloud.json -->\n<resources>\n    <string name="game_services_project_id" translatable="false">${c.playGamesProjectId}</string>\n    <bool name="google_drive">${!!c.googleAndroid}</bool>\n</resources>\n`);
console.log('www готово', (h.length / 1048576).toFixed(1), 'МБ');
