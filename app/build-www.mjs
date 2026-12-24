// Бере гру з кореня репозиторію й готує www для застосунку
import fs from 'node:fs';
import { build } from 'esbuild';
import { legal } from './legal.mjs';
fs.mkdirSync('www', { recursive: true });
await build({ entryPoints: ['native/native.js'], bundle: true, minify: true, outfile: 'www/native.js', target: 'es2020' });
let h = fs.readFileSync('../index.html', 'utf8');
if (!h.includes('<head>')) throw new Error('нема <head>');
h = h.replace('<head>', () => '<head><script src="native.js"></script>').replace(/<link rel="manifest"[^>]*>\n?/, '');
h = legal(h);
fs.writeFileSync('www/index.html', h);
console.log('www готово', (h.length / 1048576).toFixed(1), 'МБ');
