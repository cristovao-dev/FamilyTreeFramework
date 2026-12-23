// Junta src/page/{index.html,style.css,app.js} numa só página, em dist/page.html.
// É esse ficheiro que o Worker serve, depois de preencher os marcadores.
// Também escreve dist/preview.html, com os dados da árvore, para abrir
// diretamente no browser (modo só de leitura, sem login).
//
// O Wrangler corre este script antes de `wrangler dev` e `wrangler deploy`.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MARKERS } from '../src/worker/markers.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const fail = msg => { console.error('build-page: ' + msg); process.exit(1); };

function inline(html, tag, el, file) {
  const n = html.split(tag).length - 1;
  if (n !== 1) fail(`"${tag}" aparece ${n} vezes em src/page/index.html (devia ser 1)`);
  const content = read(file);
  if (content.toLowerCase().includes('</' + el)) fail(`${file} não pode conter "</${el}"`);
  // Função em vez de string: o conteúdo pode ter "$&" e afins.
  return html.replace(tag, () => `<${el}>\n${content}</${el}>`);
}

let page = read('src/page/index.html');
page = inline(page, '<link rel="stylesheet" href="./style.css">', 'style', 'src/page/style.css');
page = inline(page, '<script src="./app.js"></script>', 'script', 'src/page/app.js');

// As operações sobre a árvore são as mesmas do Worker: entram na página sem os `export`.
const OPS_TAG = '/*@OPS*/';
if (page.split(OPS_TAG).length !== 2) fail(`o marcador ${OPS_TAG} tem de aparecer uma vez`);
page = page.replace(OPS_TAG, () => read('src/shared/ops.js').replace('// @ts-nocheck', '').replace(/^export /gm, ''));

for (const m of MARKERS) {
  const n = page.split(m.text).length - 1;
  if (n !== 1) fail(`o marcador ${m.text} aparece ${n} vezes (devia ser 1)`);
}
for (const b of ['ADM', 'PRIV']) {
  const open = page.split(`<!--${b}-->`).length - 1, close = page.split(`<!--/${b}-->`).length - 1;
  if (open < 1 || open !== close) fail(`blocos <!--${b}--> desequilibrados (${open} aberturas, ${close} fechos)`);
}
if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(page.replace(/https?:\/\/\S+/g, ''))) fail('a página tem um email: os emails ficam só em src/data/privado.json');

const FOCO_TAG = '/*@FOCO*/';
if (page.split(FOCO_TAG).length !== 2) fail(`o marcador ${FOCO_TAG} tem de aparecer uma vez`);
page = page.replace(FOCO_TAG, () => read('src/page/foco.js'));

const tree = JSON.parse(read('src/data/tree.json'));
const safe = o => JSON.stringify(o).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

// Dados dos mapas (não são pessoais): vão já na página, em vez do marcador /*@MAPAS*/null.
const MAPAS_TAG = '/*@MAPAS*/null';
if (page.split(MAPAS_TAG).length !== 2) fail(`o marcador ${MAPAS_TAG} tem de aparecer uma vez`);
const mapas = JSON.parse(read('src/data/mapas.json'));
page = page.replace(MAPAS_TAG, () => safe({ lugares: JSON.parse(read('src/data/lugares.json')), ...mapas }));

// Árvore em branco para o botão "Limpar árvore" (modo aberto); a mesma de src/data/templates/.
const BLANK_TAG = '/*BLANK*/null';
if (page.split(BLANK_TAG).length !== 2) fail(`o marcador ${BLANK_TAG} tem de aparecer uma vez`);
page = page.replace(BLANK_TAG, () => safe(JSON.parse(read('src/data/templates/blank.tree.json'))));

fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist/page.html'), page);
fs.writeFileSync(path.join(root, 'dist/preview.html'), page.replace('/*TREE*/null', () => safe(tree)));
console.log(`build-page: dist/page.html (${(page.length / 1024).toFixed(0)} KB) e dist/preview.html`);
