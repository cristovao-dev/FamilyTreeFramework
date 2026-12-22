// Troca os dados da árvore entre a família de exemplo e uma árvore em branco.
//   npm run template:clear     -> árvore em branco (só o casal central)
//   npm run template:example   -> volta à família fictícia de exemplo
// Substitui src/data/tree.json e src/data/privado.json pelos modelos de
// src/data/templates/. Atenção: apaga o que lá estiver; faz commit antes.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = path.join(root, 'src/data');
const sets = { clear: 'blank', example: 'example' };
const cmd = process.argv[2];
if (!sets[cmd]) {
  console.error('uso: node scripts/template.mjs clear|example');
  process.exit(1);
}
for (const [dest, src] of [['tree.json', `${sets[cmd]}.tree.json`], ['privado.json', `${sets[cmd]}.privado.json`]]) {
  fs.copyFileSync(path.join(data, 'templates', src), path.join(data, dest));
}
console.log(`template: src/data/tree.json e privado.json = ${sets[cmd]}`);
