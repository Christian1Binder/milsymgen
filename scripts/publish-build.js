import { copyFileSync } from 'node:fs';
copyFileSync('dist/src/index.html','index.html');
console.log('GitHub Pages: index.html aktualisiert.');
