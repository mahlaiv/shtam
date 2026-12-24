import fs from 'node:fs';
fs.mkdirSync('www', { recursive: true });
fs.writeFileSync('www/index.html', fs.readFileSync('../../index.html', 'utf8').replace(/<link rel="manifest"[^>]*>\n?/, ''));
console.log('www готово');
