// A árvore vive no D1: uma linha por versão, a mais recente é a atual.
// Antes da primeira alteração, a árvore é a de exemplo de src/data/tree.json (versão 0).
import seed from '../data/tree.json';
import blank from '../data/templates/blank.tree.json';
import example from '../data/templates/example.tree.json';
import { HISTORY, ID } from './config';
import type { Tree } from './types';

export const TEMPLATES = { blank, example } as unknown as Record<'blank' | 'example', Tree>;

export async function getTree(db: D1Database): Promise<{ tree: Tree; v: number }> {
  const r = await db.prepare('SELECT version, data FROM tree ORDER BY version DESC LIMIT 1').first<{ version: number; data: string }>();
  return r ? { tree: JSON.parse(r.data) as Tree, v: r.version } : { tree: structuredClone(seed) as unknown as Tree, v: 0 };
}

/** Grava a versão a seguir a `base`. false se outra pessoa gravou primeiro (a chave primária decide). */
export async function saveTree(db: D1Database, base: number, data: string, who: string): Promise<boolean> {
  try {
    await db.prepare('INSERT INTO tree (version, data, who, at) VALUES (?, ?, ?, ?)').bind(base + 1, data, who, new Date().toISOString()).run();
  } catch (err) {
    if (/UNIQUE|constraint/i.test(String(err))) return false;
    throw err;
  }
  await db.prepare('DELETE FROM tree WHERE version <= ?').bind(base + 1 - HISTORY).run();
  return true;
}

const obj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const strings = (x: unknown) => obj(x) && Object.values(x).every(v => typeof v === 'string');

/** Confirma que um ficheiro importado tem a forma de uma árvore. Devolve a árvore ou null. */
export function checkTree(x: unknown): Tree | null {
  if (!obj(x) || !obj(x.config) || !Array.isArray(x.people) || !x.people.length || x.people.length > 2000) return null;
  const ids = new Set<string>();
  for (const p of x.people) {
    if (!obj(p) || typeof p.id !== 'string' || !ID.test(p.id) || ids.has(p.id) || !Number.isFinite(p.r) || !Number.isFinite(p.x)) return null;
    ids.add(p.id);
  }
  const known = (i: unknown) => typeof i === 'string' && ids.has(i);
  const couples = x.couples, sibl = x.sibl ?? [], jump = x.jump ?? [], cas = x.cas, casn = x.casn ?? {};
  if (!Array.isArray(couples) || !couples.every(c => Array.isArray(c) && c.length === 3 && [c[0], c[1]].every(i => i === null || known(i)) && Array.isArray(c[2]) && c[2].every(known))) return null;
  if (!Array.isArray(sibl) || !sibl.every(s => Array.isArray(s) && s.length === 2 && s.every(known))) return null;
  if (!Array.isArray(jump) || !jump.every(j => Array.isArray(j) && j.length === 2 && j.every(i => typeof i === 'string'))) return null;
  if (!strings(cas) || !strings(casn)) return null;
  return { ...x, sibl, jump, cas, casn } as unknown as Tree;
}
