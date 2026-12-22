// Modo aberto: prepara dist/site/ para o GitHub Pages (ou qualquer alojamento estático).
// Usa dist/preview.html (gerado por build-page.mjs), que já leva os dados de
// src/data/tree.json e funciona só de leitura, sem login, edição nem partilha.
// src/data/privado.json nunca entra aqui.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'dist/site');
fs.mkdirSync(out, { recursive: true });
fs.copyFileSync(path.join(root, 'dist/preview.html'), path.join(out, 'index.html'));
fs.writeFileSync(path.join(out, '.nojekyll'), '');
// Quem quiser que os motores de busca não indexem a árvore pode manter isto.
fs.writeFileSync(path.join(out, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
console.log('build-pages: dist/site/index.html');
