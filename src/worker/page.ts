// Monta a página que vai para o browser a partir de dist/page.html
// (gerado por scripts/build-page.mjs) e dos dados de src/data/tree.json.
import PAGE from '../../dist/page.html';
import { MARKER_RE } from './markers.js';
import type { MarkerKey } from './markers.js';
import { safe } from './http';
import { contactsFor, personOf } from './perms';
import type { Priv } from './config';
import type { Edits, Perms, Tree } from './types';

/** A pessoa existe na árvore. */
export const exists = (tree: Tree, id: unknown): id is string => typeof id === 'string' && tree.people.some(p => p.id === id);

/** Tira `_by`/`_at` (quem editou e quando) e as profissões, que só vão em CONTACT. */
export function publicEdits(edits: Edits): Edits {
  const o: Edits = {};
  for (const id in edits) {
    const e: Edits[string] = {};
    for (const k in edits[id]) if (k[0] !== '_' && k !== 'pf') e[k] = edits[id][k];
    o[id] = e;
  }
  return o;
}

/** Só as pessoas indicadas, e só as ligações (casais, irmãos, casamentos, atalhos) entre elas. */
export function filterTree(TREE: Tree, ids: Iterable<string>): Tree {
  const set = new Set(ids), keep = (x: string | null) => (x && set.has(x) ? x : null);
  return {
    config: TREE.config,
    people: TREE.people.filter(p => set.has(p.id)),
    couples: TREE.couples
      .map(([a, b, kids]) => [keep(a), keep(b), kids.filter(k => set.has(k))] as Tree['couples'][number])
      .filter(([a, b, kids]) => (a || b) && (kids.length || (a && b))),
    sibl: TREE.sibl.filter(([a, b]) => set.has(a) && set.has(b)),
    cas: Object.fromEntries(Object.entries(TREE.cas).filter(([k]) => k.split('|').every(x => set.has(x)))),
    casn: Object.fromEntries(Object.entries(TREE.casn ?? {}).filter(([k]) => k.split('|').every(x => set.has(x)))),
    jump: TREE.jump.filter(([id]) => set.has(id)),
  };
}

/** O título de origem, quando o administrador não escolheu outro. */
export const titulo0 = (tree: Tree): string => (tree.config?.titulo as string | undefined) || (PAGE.match(/<title>([^<]*)<\/title>/) || [])[1] || '';
const escHtml = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);
/** Troca o título da página (<title> e o <h1> do topo) pelo que o administrador escolheu. */
export function withTitle(page: string, titulo?: string) {
  if (!titulo) return page;
  const t = escHtml(titulo);
  return page.replace(/<title>[^<]*<\/title>/, () => '<title>' + t + '</title>').replace(/<h1([^>]*)>[^<]*<\/h1>/, (_m, a: string) => '<h1' + a + '>' + t + '</h1>');
}

/** Preenche todos os marcadores numa só passagem (o que se injeta nunca é relido). */
function fill(page: string, values: Record<MarkerKey, string>) {
  return page.replace(MARKER_RE, (_m, k: MarkerKey) => values[k]);
}
const strip = (page: string, block: 'ADM' | 'PRIV') => page.replace(new RegExp(`<!--${block}-->[\\s\\S]*?<!--/${block}-->`, 'g'), '');

/** Página de quem tem login. */
export function renderMain(TREE: Tree, ver: number, edits: Edits, who: string, pm: Perms, priv: Priv, titulo?: string) {
  const page = withTitle(pm.admin ? PAGE : strip(PAGE, 'ADM'), titulo);
  return fill(page, {
    TREE: safe(titulo ? { ...TREE, config: { ...TREE.config, titulo } } : TREE),
    API: 'true',
    VER: String(ver),
    SHARE: 'null',
    WHO: safe(who),
    ME: safe(personOf(who, priv)),
    EDITS: safe(publicEdits(edits)),
    PERM: safe(pm),
    CONTACT: safe(contactsFor(pm, edits, priv)),
  });
}

/** Página de um link partilhado: só as pessoas do link, sem nada privado. */
export function renderShared(TREE: Tree, edits: Edits, share: { t: string; label: string; ids: string[]; exp: string | null }, titulo?: string) {
  const mine: Edits = {};
  for (const id of share.ids) if (edits[id]) mine[id] = edits[id];
  const page = withTitle(strip(strip(PAGE, 'ADM'), 'PRIV'), titulo).replace(/<select id="egoSel">[\s\S]*?<\/select>/, '<select id="egoSel"></select>');
  return fill(page, {
    TREE: safe(titulo ? { ...filterTree(TREE, share.ids), config: { ...TREE.config, titulo } } : filterTree(TREE, share.ids)),
    API: 'false',
    VER: '0',
    SHARE: safe({ t: share.t, label: share.label, root: share.ids[0], exp: share.exp }),
    WHO: '""',
    ME: '""',
    EDITS: safe(publicEdits(mine)),
    PERM: 'null',
    CONTACT: 'null',
  });
}
