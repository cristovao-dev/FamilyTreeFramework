// Valida o JWT que o Cloudflare Access põe em cada pedido.
import { DEFAULTS } from './config';

let certs: Record<string, CryptoKey> | null = null;
let certsAt = 0;

async function keys(team: string): Promise<Record<string, CryptoKey>> {
  if (certs && Date.now() - certsAt < 3600000) return certs;
  const r = await fetch(team + '/cdn-cgi/access/certs');
  const j = (await r.json()) as { keys: (JsonWebKey & { kid: string })[] };
  const out: Record<string, CryptoKey> = {};
  for (const k of j.keys) out[k.kid] = await crypto.subtle.importKey('jwk', k, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  certs = out;
  certsAt = Date.now();
  return out;
}

function b64u(s: string): Uint8Array {
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  s += '='.repeat((4 - (s.length % 4)) % 4);
  return Uint8Array.from(atob(s), c => c.charCodeAt(0));
}

/** Email de quem fez o pedido, ou null se o token faltar ou não for válido. */
export async function who(req: Request, env: { ACCESS_TEAM?: string; ACCESS_AUD?: string }): Promise<string | null> {
  const team = env.ACCESS_TEAM || DEFAULTS.ACCESS_TEAM, audience = env.ACCESS_AUD || DEFAULTS.ACCESS_AUD;
  let t = req.headers.get('cf-access-jwt-assertion');
  if (!t) {
    const m = (req.headers.get('cookie') || '').match(/(?:^|;\s*)CF_Authorization=([^;]+)/);
    t = m && m[1];
  }
  if (!t) return null;
  const p = t.split('.');
  if (p.length !== 3) return null;
  try {
    const dec = new TextDecoder();
    const hd = JSON.parse(dec.decode(b64u(p[0])));
    const pl = JSON.parse(dec.decode(b64u(p[1])));
    if (hd.alg !== 'RS256') return null;
    const k = (await keys(team))[hd.kid];
    if (!k) return null;
    if (!(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', k, b64u(p[2]), new TextEncoder().encode(p[0] + '.' + p[1])))) return null;
    const aud = Array.isArray(pl.aud) ? pl.aud : [pl.aud];
    if (!aud.includes(audience) || pl.iss !== team || !pl.exp || pl.exp * 1000 < Date.now()) return null;
    return (typeof pl.email === 'string' && pl.email) || 'desconhecido';
  } catch {
    return null;
  }
}
