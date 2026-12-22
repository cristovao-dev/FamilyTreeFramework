// Acesso ao KV (binding DATA).
import type { Acl, Edits, Share } from './types';

export const getAcl = async (kv: KVNamespace): Promise<Acl> => (await kv.get<Acl>('acl', 'json')) || {};
export const putAcl = (kv: KVNamespace, acl: Acl) => kv.put('acl', JSON.stringify(acl));
export const getEdits = async (kv: KVNamespace): Promise<Edits> => (await kv.get<Edits>('edits', 'json')) || {};
export const putEdits = (kv: KVNamespace, edits: Edits) => kv.put('edits', JSON.stringify(edits));
/** Configurações do site, mudadas pelo administrador (por agora, só o título). */
export type Config = { titulo?: string };
export const getConfig = async (kv: KVNamespace): Promise<Config> => (await kv.get<Config>('config', 'json')) || {};
export const putConfig = (kv: KVNamespace, cfg: Config) => kv.put('config', JSON.stringify(cfg));
export const getShare = (kv: KVNamespace, t: string) => kv.get<Share>('share:' + t, 'json');

/** Acrescenta uma entrada ao registo de alterações (fica com as últimas 500). */
export async function appendLog(kv: KVNamespace, entry: Record<string, unknown>) {
  const log = (await kv.get<Record<string, unknown>[]>('log', 'json')) || [];
  log.unshift(entry);
  await kv.put('log', JSON.stringify(log.slice(0, 500)));
}

export const expired = (s: Share | null) => !!(s && s.exp && Date.parse(s.exp) <= Date.now());

export function randomToken() {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return [...b].map(x => x.toString(16).padStart(2, '0')).join('');
}
