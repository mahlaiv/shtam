import fs from 'node:fs';
import { legal } from '../legal.mjs';
fs.mkdirSync('www', { recursive: true });
fs.writeFileSync('www/index.html', legal(fs.readFileSync('../../index.html', 'utf8').replace(/<link rel="manifest"[^>]*>\n?/, '')));
const c = JSON.parse(fs.readFileSync('../cloud.json', 'utf8'));
if (process.env.GOOGLE_DESKTOP_SECRET) c.googleDesktopClientSecret = process.env.GOOGLE_DESKTOP_SECRET;
fs.writeFileSync('cloud.json', JSON.stringify(c, null, 2));
console.log('www готово');
