import fs from 'node:fs';
import { legal } from '../legal.mjs';
fs.mkdirSync('www', { recursive: true });
fs.writeFileSync('www/index.html', legal(fs.readFileSync('../../index.html', 'utf8').replace(/<link rel="manifest"[^>]*>\n?/, '')));
console.log('www готово');
