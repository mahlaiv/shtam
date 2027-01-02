import fs from 'node:fs';
import { legal } from '../legal.mjs';
import { enabledOpt } from '../opt.mjs';
fs.mkdirSync('www', { recursive: true });
let h = legal(fs.readFileSync('../../index.html', 'utf8').replace(/<link rel="manifest"[^>]*>\n?/, ''));
// настільна версія відкривається з диска, де fetch недоступний: частини даних вкладаємо в сторінку
h = h.replace(/<script>window\.__pf=(\[.*?\])<\/script>/, (_, l) => JSON.parse(l).map(([f]) => `<script type="text/plain" class="gz">${fs.readFileSync('../../' + f).toString('base64')}</script>`).join('\n'));
// необов'язкові частини, увімкнені для гравців: гра спершу шукає їх у window.__ope
const ope = Object.fromEntries(enabledOpt(h).map(([n, f]) => [n, fs.readFileSync('../../' + f).toString('base64')]));
h = h.replace(/window\.__opf=\{.*?\}<\/script>/, m => m + `\n<script>window.__ope=${JSON.stringify(ope)}</script>`);
if (!h.includes('class="gz">')) throw new Error('нема даних гри');
fs.writeFileSync('www/index.html', h);
const c = JSON.parse(fs.readFileSync('../cloud.json', 'utf8'));
if (process.env.GOOGLE_DESKTOP_SECRET) c.googleDesktopClientSecret = process.env.GOOGLE_DESKTOP_SECRET;
fs.writeFileSync('cloud.json', JSON.stringify(c, null, 2));
console.log('www готово');
