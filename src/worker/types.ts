import type tree from '../data/tree.json';
import type { Priv } from './config';

export type Person = (typeof tree.people)[number] & { [k: string]: unknown };
export type Couple = [string | null, string | null, string[]];
export interface Tree {
  /** Título, casal central e nomes dos lados (ver README). */
  config?: (typeof tree)['config'];
  people: Person[];
  couples: Couple[];
  sibl: [string, string][];
  cas: Record<string, string>;
  /** Notas de cada casamento (local, idades, testemunhas), com a mesma chave que `cas`. */
  casn?: Record<string, string>;
  /** Atalhos da lista "Ir para": [id, texto]. */
  jump: [string, string][];
}

export const PERMS = ['moradas', 'emails', 'editar', 'partilhar', 'profissoes'] as const;
export type Perm = (typeof PERMS)[number];
export type Perms = Record<Perm, boolean> & { admin: boolean; fechar: string[] };
/** Permissões guardadas no KV (`acl`), por email. */
export type Acl = Record<string, Partial<Record<Perm, boolean>> & { fechar?: string[] }>;

/** Alterações feitas no site, por pessoa. `_by` e `_at` nunca chegam à página. */
export type Edit = Record<string, string | number | null | undefined> & { _by?: string; _at?: string; pf?: string };
export type Edits = Record<string, Edit>;

export interface Share { ids: string[]; label: string; by: string; at: string; exp?: string }
export interface Contact { a?: string; e?: string[]; pf?: string }

export interface Bindings {
  DATA: KVNamespace;
  /** Versões da árvore (ver migrations/). */
  DB: D1Database;
  ADMIN_EMAIL?: string;
  ORIGIN?: string;
  ACCESS_TEAM?: string;
  ACCESS_AUD?: string;
}
export interface Variables { email: string; acl: Acl; pm: Perms; priv: Priv }
export type AppEnv = { Bindings: Bindings; Variables: Variables };
