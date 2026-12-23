import privado from '../data/privado.json';
import type { Perms } from './types';

// Endereço do site e aplicação do Cloudflare Access: vêm de [vars] em wrangler.toml.
export const DEFAULTS = {
  ORIGIN: 'https://arvore.example.com',
  ACCESS_TEAM: 'https://a-tua-equipa.cloudflareaccess.com',
  ACCESS_AUD: 'aud-da-aplicacao-access',
};

export interface Priv {
  admin: string;
  comAcesso: string[];
  /** Email → id da pessoa na árvore (para abrir centrado nela). */
  pessoas: Record<string, string>;
  profissoes: Record<string, string>;
  moradas: Record<string, string>;
}
/**
 * Com o segredo ADMIN_EMAIL, o repositório não precisa de nenhum dado pessoal e privado.json é ignorado
 * (quem entra é decidido pelo Access). Sem ele, vale o privado.json.
 */
export function privOf(env: { ADMIN_EMAIL?: string }): Priv {
  const admin = (env.ADMIN_EMAIL || '').trim().toLowerCase();
  return admin ? { admin, comAcesso: [admin], pessoas: {}, profissoes: {}, moradas: {} } : privado;
}

export const DEFAULT_PERMS: Omit<Perms, 'admin' | 'fechar'> = { moradas: false, emails: false, editar: false, partilhar: false, profissoes: false };
/** Limite de caracteres de cada campo editável. */
export const FIELDS: Record<string, number> = { n: 120, sh: 40, b: 10, bd: 30, pl: 80, pf: 80, d: 10, note: 800, g: 1 };
/** Validades possíveis de um link partilhado, em horas. */
export const TTL = [1, 8, 24, 168];
export const MAX_TREE = 900000;
export const HISTORY = 200;
export const MAX_FOTO = 600000;
export const FOTO_TYPES = ['image/jpeg', 'image/webp', 'image/png'];

export const ID = /^[a-z0-9_]{1,16}$/;
export const DATE = /^\d{4}-\d{2}-\d{2}$/;
export const TOKEN = /^[0-9a-f]{32}$/;
