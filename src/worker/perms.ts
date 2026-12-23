import { DEFAULT_PERMS } from './config';
import type { Priv } from './config';
import type { Acl, Contact, Edits, Perms } from './types';

export function permsOf(acl: Acl, email: string | null | undefined, priv: Priv): Perms {
  const e = (email || '').toLowerCase();
  const fechar = acl[e] && Array.isArray(acl[e].fechar) ? acl[e].fechar! : [];
  if (e === priv.admin) return { moradas: true, emails: true, editar: true, partilhar: true, profissoes: true, admin: true, fechar };
  const { fechar: _f, ...stored } = acl[e] || {};
  return { ...DEFAULT_PERMS, ...stored, admin: false, fechar };
}

/** Id da pessoa na árvore a que corresponde este email ('' se nenhuma). */
export const personOf = (email: string | null | undefined, priv: Priv) => priv.pessoas[(email || '').toLowerCase()] || '';

/** Moradas, emails e profissões que esta pessoa pode ver. null se nenhum. */
export function contactsFor(pm: Perms, edits: Edits, priv: Priv): Record<string, Contact> | null {
  if (!pm.moradas && !pm.emails && !pm.profissoes) return null;
  const o: Record<string, Contact> = {};
  const at = (id: string) => (o[id] = o[id] || {});
  if (pm.profissoes) {
    const pf: Record<string, string> = { ...priv.profissoes };
    for (const id in edits) if (edits[id] && typeof edits[id].pf === 'string') pf[id] = edits[id].pf!;
    for (const id in pf) if (pf[id]) at(id).pf = pf[id];
  }
  if (pm.moradas) for (const id in priv.moradas) at(id).a = priv.moradas[id];
  if (pm.emails) for (const e in priv.pessoas) { const c = at(priv.pessoas[e]); c.e = (c.e || []).concat(e); }
  return o;
}
