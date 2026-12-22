// Coerência dos dados da árvore (src/data/tree.json) e do build da página.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, TREE, buildWorker } from './helpers.mjs';

const ids = new Set(TREE.people.map(p => p.id));
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const validDate = s => DATE.test(s) && !Number.isNaN(Date.parse(s));

test('cada pessoa tem id único e os campos obrigatórios', () => {
  assert.equal(ids.size, TREE.people.length, 'ids repetidos');
  for (const p of TREE.people) {
    assert.match(p.id, /^[a-z0-9_]{1,16}$/, `id inválido: ${p.id}`);
    assert.equal(typeof p.r, 'number', `${p.id}: r`);
    assert.equal(typeof p.x, 'number', `${p.id}: x`);
    assert.ok(['p', 'm', 'k'].includes(p.s), `${p.id}: s=${p.s}`);
    assert.equal(typeof p.rel, 'string', `${p.id}: rel`);
    if (p.n) assert.equal(typeof p.sh, 'string', `${p.id}: tem nome mas não tem sh`);
  }
});

test('datas no formato AAAA-MM-DD', () => {
  for (const p of TREE.people) for (const k of ['b', 'd']) if (p[k] !== undefined) assert.ok(validDate(p[k]), `${p.id}.${k} = ${p[k]}`);
  for (const [k, d] of Object.entries(TREE.cas)) assert.ok(validDate(d), `casamento ${k} = ${d}`);
});

test('campos dos registos (bap, bh, ofi, esc, casn) bem formados', () => {
  const TXT = ['bapl', 'pad', 'res', 'ob', 'ofil', 'sib'];
  for (const p of TREE.people) {
    if (p.bap !== undefined) assert.ok(validDate(p.bap), `${p.id}.bap = ${p.bap}`);
    if (p.bap && p.b) assert.ok(p.b <= p.bap, `${p.id}: batizado antes de nascer`);
    if (p.bh !== undefined) assert.match(p.bh, /^([01]\d|2[0-3]):[0-5]\d$/, `${p.id}.bh = ${p.bh}`);
    if (p.ofi !== undefined) assert.ok(Array.isArray(p.ofi) && p.ofi.every(o => typeof o === 'string' && o), `${p.id}.ofi`);
    if (p.esc !== undefined) assert.equal(typeof p.esc, 'boolean', `${p.id}.esc`);
    for (const k of TXT) if (p[k] !== undefined) assert.ok(typeof p[k] === 'string' && p[k], `${p.id}.${k}`);
  }
  for (const [k, v] of Object.entries(TREE.casn ?? {})) {
    assert.ok(k.split('|').every(x => ids.has(x)), `casn refere ${k}`);
    assert.ok(typeof v === 'string' && v, `casn ${k}`);
  }
});

test('ninguém morre antes de nascer', () => {
  for (const p of TREE.people) if (p.b && p.d) assert.ok(p.b <= p.d, `${p.id}: ${p.b} > ${p.d}`);
});

test('fontes (src) e redes sociais (soc) são pares [texto, link https]', () => {
  for (const p of TREE.people) for (const s of [...(p.src || []), ...(p.soc || []), ...(p.disp || [])]) {
    assert.ok(Array.isArray(s) && s.length === 2 && typeof s[0] === 'string', `${p.id}: src mal formado`);
    assert.match(s[1], /^https:\/\//, `${p.id}: link sem https`);
  }
});

test('casais, irmãos e casamentos só referem pessoas que existem', () => {
  for (const [a, b, kids] of TREE.couples) {
    for (const x of [a, b, ...kids]) if (x !== null) assert.ok(ids.has(x), `casal refere ${x}`);
    assert.ok(a !== null, 'casal sem primeiro elemento');
  }
  for (const [a, b] of TREE.sibl) assert.ok(ids.has(a) && ids.has(b), `irmãos ${a}/${b}`);
  for (const k of Object.keys(TREE.cas)) {
    const [a, b] = k.split('|');
    assert.ok(ids.has(a) && ids.has(b), `casamento ${k}`);
    assert.ok(TREE.couples.some(c => (c[0] === a && c[1] === b) || (c[0] === b && c[1] === a)), `casamento ${k} sem casal`);
  }
});

test('atalhos "Ir para" apontam para pessoas que existem', () => {
  for (const [id, label] of TREE.jump) {
    assert.ok(ids.has(id), `atalho ${id}`);
    assert.equal(typeof label, 'string');
  }
});

test('cada filho tem no máximo um par de pais', () => {
  const seen = new Map();
  for (const [a, b, kids] of TREE.couples) for (const k of kids) {
    assert.ok(!seen.has(k), `${k} aparece como filho de ${seen.get(k)} e de ${a}+${b}`);
    seen.set(k, a + '+' + b);
  }
});

test('filhos ficam numa linha abaixo dos pais', () => {
  const by = Object.fromEntries(TREE.people.map(p => [p.id, p]));
  for (const [a, b, kids] of TREE.couples) for (const k of kids) {
    const parent = by[a] || by[b];
    assert.equal(by[k].r, parent.r + 1, `${k} (linha ${by[k].r}) e ${a} (linha ${parent.r})`);
  }
});

test('ninguém fica sobreposto: na mesma linha, pelo menos uma coluna entre caixas', () => {
  const rows = new Map();
  for (const p of TREE.people) rows.set(p.r, [...(rows.get(p.r) || []), p]);
  for (const ps of rows.values()) {
    ps.sort((a, b) => a.x - b.x);
    for (let i = 1; i < ps.length; i++) assert.ok(ps[i].x - ps[i - 1].x >= 0.99, `${ps[i - 1].id} (x=${ps[i - 1].x}) e ${ps[i].id} (x=${ps[i].x}) sobrepostos na linha r=${ps[i].r}`);
  }
});

test('casais lado a lado: no máximo uma coluna vazia entre os dois', () => {
  // Uma coluna vazia é intencional (dá espaço aos filhos); mais do que isso é um buraco na árvore.
  const byId = Object.fromEntries(TREE.people.map((p) => [p.id, p]));
  for (const [a, b] of TREE.couples) {
    if (!b) continue;
    const A = byId[a], B = byId[b];
    assert.equal(A.r, B.r, `${a} e ${b} na mesma linha`);
    const [lo, hi] = [A.x, B.x].sort((x, y) => x - y);
    const between = TREE.people.filter((p) => p.r === A.r && p.x > lo && p.x < hi).length;
    const empty = hi - lo - 1 - between;
    assert.ok(empty <= 1.01, `${a} (x=${A.x}) e ${b} (x=${B.x}): ${empty} colunas vazias entre os dois`);
  }
});

test('links explícitos [[id|Nome]] nos textos apontam para pessoas que existem', () => {
  const ids = new Set(TREE.people.map((p) => p.id));
  const txt = (v) => (Array.isArray(v) ? v.flat().join(' ') : typeof v === 'string' ? v : '');
  for (const p of TREE.people) {
    for (const [k, v] of Object.entries(p)) {
      for (const m of txt(v).matchAll(/\[\[([^|\]]*)\|([^\]]*)\]\]/g)) {
        assert.ok(ids.has(m[1]), `${p.id}.${k}: [[${m[1]}|…]] não existe`);
        assert.ok(m[2].trim(), `${p.id}.${k}: [[${m[1]}|]] sem texto`);
      }
    }
  }
  for (const v of Object.values(TREE.casn || {})) {
    for (const m of String(v).matchAll(/\[\[([^|\]]*)\|/g)) assert.ok(ids.has(m[1]), `casn: [[${m[1]}|…]] não existe`);
  }
});

test('ids de privado.json existem na árvore', () => {
  const priv = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/privado.json'), 'utf8'));
  for (const id of Object.values(priv.pessoas)) assert.ok(ids.has(id), `pessoas → ${id}`);
  for (const id of Object.keys(priv.moradas)) assert.ok(ids.has(id), `moradas: ${id}`);
  for (const id of Object.keys(priv.profissoes)) assert.ok(ids.has(id), `profissoes: ${id}`);
  for (const e of priv.comAcesso) assert.equal(e, e.toLowerCase(), 'emails em minúsculas');
  for (const e of Object.keys(priv.pessoas)) assert.equal(e, e.toLowerCase(), 'emails em minúsculas');
});

test('o build gera a página com cada marcador uma vez e sem emails', async () => {
  await buildWorker();
  const page = fs.readFileSync(path.join(ROOT, 'dist/page.html'), 'utf8');
  for (const m of ['TREE', 'API', 'SHARE', 'WHO', 'ME', 'EDITS', 'PERM', 'CONTACT']) {
    assert.equal(page.split(`/*${m}*/`).length - 1, 1, `marcador ${m}`);
  }
  assert.doesNotMatch(page, /[\w.+-]+@[\w-]+\.(com|pt|es|test)\b/);
  assert.ok(!page.includes('<link rel="stylesheet" href="./style.css">'), 'CSS não foi embutido');
  assert.ok(!page.includes('<script src="./app.js">'), 'JS não foi embutido');
});

test('mapas: cada lugar tem coordenadas em Portugal e o concelho tem contorno', () => {
  const L = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/lugares.json'), 'utf8'));
  const M = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/mapas.json'), 'utf8'));
  assert.ok(M.portugal?.[0]?.length > 50, 'contorno de Portugal');
  for (const [k, l] of Object.entries(L)) {
    assert.ok(l.lat > 36.9 && l.lat < 42.2 && l.lon > -9.6 && l.lon < -6.1, `${k}: fora de Portugal continental`);
    assert.ok(M.concelhos[l.concelho]?.[0]?.length > 3, `${k}: concelho ${l.concelho} sem contorno em mapas.json`);
  }
});

