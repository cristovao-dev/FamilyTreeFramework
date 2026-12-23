// Ferramentas comuns aos testes: Worker compilado com dados fictícios,
// KV em memória, tokens do Cloudflare Access assinados por uma chave de teste
// e um servidor HTTP local para os testes com browser.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import * as esbuild from 'esbuild';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const FIXTURE = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/fixtures/privado.json'), 'utf8'));
export const TREE = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/tree.json'), 'utf8'));
export const ADMIN = FIXTURE.admin;
export const USER = 'rui@example.test';
export const HOST = 'https://arvore.example.com';
const TEAM = 'https://a-tua-equipa.cloudflareaccess.com';
const AUD = 'aud-da-aplicacao-access';

// ---- Worker -------------------------------------------------------------

let built = null;
/** Gera dist/page.html e compila o Worker, trocando privado.json pelos dados fictícios. */
export function buildWorker() {
  if (built) return built;
  built = (async () => {
    await import(pathToFileURL(path.join(ROOT, 'scripts/build-page.mjs')).href + '?' + Date.now());
    const out = path.join(ROOT, 'tests/.tmp/worker.mjs');
    await esbuild.build({
      entryPoints: [path.join(ROOT, 'src/worker/index.ts')],
      bundle: true, format: 'esm', platform: 'neutral', mainFields: ['module', 'main'],
      loader: { '.html': 'text' }, outfile: out, logLevel: 'warning',
      plugins: [{
        name: 'fixture',
        setup(b) { b.onResolve({ filter: /privado\.json$/ }, () => ({ path: path.join(ROOT, 'tests/fixtures/privado.json') })); },
      }],
    });
    return (await import(pathToFileURL(out).href + '?' + Date.now())).default;
  })();
  return built;
}

// ---- KV em memória ------------------------------------------------------

export function memoryKV() {
  const store = new Map();
  const kv = {
    store,
    async get(k, t) { const v = store.get(k); if (v == null) return null; return t === 'json' ? JSON.parse(v.v) : v.v; },
    async put(k, v, o) { store.set(k, { v, m: o && o.metadata, o }); },
    async delete(k) { store.delete(k); },
    async list({ prefix }) { return { keys: [...store.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })) }; },
    async getWithMetadata(k) { const v = store.get(k); return v ? { value: v.v, metadata: v.m } : { value: null, metadata: null }; },
    json(k) { const v = store.get(k); return v ? JSON.parse(v.v) : null; },
    setJson(k, o) { store.set(k, { v: JSON.stringify(o) }); },
  };
  return kv;
}

// ---- D1 em memória (SQLite do Node, com o esquema de migrations/) --------

export function memoryD1() {
  const db = new DatabaseSync(':memory:');
  db.exec(fs.readFileSync(path.join(ROOT, 'migrations/0001_tree.sql'), 'utf8'));
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    async first() { return db.prepare(sql).get(...args) ?? null; },
    async run() { db.prepare(sql).run(...args); return { success: true }; },
  });
  return {
    prepare: sql => stmt(sql),
    /** A árvore atual, ou null se ainda não houve alterações. */
    tree() { const r = db.prepare('SELECT data FROM tree ORDER BY version DESC LIMIT 1').get(); return r ? JSON.parse(r.data) : null; },
    rows: () => db.prepare('SELECT version, who FROM tree ORDER BY version').all(),
  };
}

// ---- Cloudflare Access --------------------------------------------------

const kp = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const jwk = { ...(await crypto.subtle.exportKey('jwk', kp.publicKey)), kid: 'k1' };
const realFetch = globalThis.fetch;
globalThis.fetch = async (u, o) => String(u).startsWith(TEAM) ? new Response(JSON.stringify({ keys: [jwk] })) : realFetch(u, o);
export { realFetch };

const b64 = b => Buffer.from(b).toString('base64url');
/** Token assinado. `claims` substitui aud/iss/exp/email. */
export async function jwt(email, claims = {}) {
  const pl = { aud: [AUD], iss: TEAM, exp: Math.floor(Date.now() / 1000) + 3600, email, ...claims };
  const h = b64(JSON.stringify({ alg: 'RS256', kid: 'k1' })), p = b64(JSON.stringify(pl));
  const s = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', kp.privateKey, new TextEncoder().encode(h + '.' + p));
  return h + '.' + p + '.' + b64(s);
}

/** Contexto de teste: Worker + KV novo + atalho para pedidos. */
export async function setup() {
  const worker = await buildWorker();
  const DATA = memoryKV(), DB = memoryD1(), env = { DATA, DB };
  const fetchAs = async (email, p, o = {}) => {
    const headers = new Headers(o.headers || {});
    if (email) headers.set('cf-access-jwt-assertion', await jwt(email));
    if (o.json !== undefined) { headers.set('content-type', 'application/json'); o = { ...o, body: JSON.stringify(o.json) }; }
    return worker.fetch(new Request(HOST + p, { method: o.method, headers, body: o.body }), env);
  };
  return { worker, DATA, DB, env, fetchAs };
}

/** Servidor local que encaminha para o Worker, com login como `server.user`. */
export async function serve(ctx) {
  const server = { user: ADMIN };
  const srv = http.createServer(async (q, s) => {
    const ch = []; for await (const c of q) ch.push(c);
    const headers = { cookie: 'CF_Authorization=' + (await jwt(server.user)), origin: HOST };
    if (q.headers['content-type']) headers['content-type'] = q.headers['content-type'];
    const r = await ctx.worker.fetch(new Request(HOST + q.url, { method: q.method, headers, body: q.method === 'GET' || q.method === 'HEAD' ? undefined : Buffer.concat(ch) }), ctx.env);
    s.writeHead(r.status, { 'content-type': r.headers.get('content-type') || 'text/plain' });
    s.end(Buffer.from(await r.arrayBuffer()));
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  server.url = 'http://127.0.0.1:' + srv.address().port;
  server.close = () => new Promise(r => srv.close(r));
  return server;
}

/** Extrai o valor JSON injetado num marcador (ex.: "const TREE=") de uma página. */
export function injected(html, name) {
  const re = new RegExp('(?:const |,)' + name + '=');
  const m = re.exec(html); if (!m) throw new Error('sem ' + name);
  let i = m.index + m[0].length, depth = 0, str = false, esc = false;
  const start = i;
  for (; i < html.length; i++) {
    const c = html[i];
    if (str) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') str = false; continue; }
    if (c === '"') str = true;
    else if (c === '{' || c === '[') depth++;
    else if (c === '}' || c === ']') depth--;
    if (depth === 0 && (c === ',' || c === ';' || c === '|')) break;
  }
  return JSON.parse(html.slice(start, i));
}
