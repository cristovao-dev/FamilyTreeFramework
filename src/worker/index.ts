// Worker do site da árvore: login (Cloudflare Access), página, API e links partilhados.
import { Hono } from 'hono';
import type { MiddlewareHandler } from 'hono';
import { who } from './auth';
import { ADMIN, COM_ACESSO, DATE, FIELDS, FOTO_TYPES, ID, MAX_FOTO, ORIGIN, PESSOAS, TOKEN, TTL } from './config';
import { BASE_HEADERS, html, json, readJson, txt } from './http';
import { TITULO0, exists, renderMain, renderShared } from './page';
import { permsOf } from './perms';
import { appendLog, expired, getAcl, getConfig, getEdits, getShare, putAcl, putConfig, putEdits, randomToken } from './store';
import { PERMS } from './types';
import type { AppEnv, Perm } from './types';

const app = new Hono<AppEnv>();
const now = () => new Date().toISOString();
const segments = (path: string) => path.split('/').filter(Boolean);

const NO_ACCESS =
  '<!DOCTYPE html><html lang="pt-PT"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>Sem acesso</title></head>' +
  '<body style="font:16px system-ui;padding:40px"><p>Sem acesso. <a href="/">Entrar</a></p></body></html>';

async function photo(kv: KVNamespace, id: string) {
  const r = await kv.getWithMetadata<{ t?: string }>('foto:' + id, 'arrayBuffer');
  if (!r || !r.value) return txt('Não encontrado.', 404);
  return new Response(r.value, { headers: { ...BASE_HEADERS, 'content-type': r.metadata?.t || 'image/jpeg', 'cache-control': 'private, max-age=86400' } });
}

app.notFound(() => txt('Não encontrado.', 404));
app.onError(err => {
  console.error(err);
  return txt('Erro interno.', 500);
});

// ---- Sem login ----------------------------------------------------------

app.all('/robots.txt', () => txt('User-agent: *\nDisallow: /', 200));

// Links partilhados: /p/<token> e /p/<token>/foto/<id>
const sharedLink: MiddlewareHandler<AppEnv> = async c => {
  if (c.req.method !== 'GET') return txt('Método não permitido.', 405);
  const parts = segments(c.req.path), t = parts[1] || '';
  if (!TOKEN.test(t)) return txt('Link inválido.', 404);
  const s = await getShare(c.env.DATA, t);
  if (!s) return txt('Este link já não está disponível.', 404);
  if (expired(s)) return txt('Este link expirou.', 410);
  if (parts[2] === 'foto' && parts[3]) return s.ids.includes(parts[3]) ? photo(c.env.DATA, parts[3]) : txt('Não encontrado.', 404);
  if (parts.length > 2) return txt('Não encontrado.', 404);
  return html(renderShared(await getEdits(c.env.DATA), { t, label: s.label, ids: s.ids, exp: s.exp || null }, (await getConfig(c.env.DATA)).titulo));
};
app.all('/p', sharedLink);
app.all('/p/*', sharedLink);

// ---- Daqui para baixo é preciso login ------------------------------------

app.use('*', async (c, next) => {
  const email = await who(c.req.raw);
  if (!email) return html(NO_ACCESS, 403);
  if (c.req.method !== 'GET') {
    const o = c.req.header('origin');
    if (o && o !== ORIGIN) return txt('Origem inválida.', 403);
  }
  const acl = await getAcl(c.env.DATA);
  c.set('email', email);
  c.set('acl', acl);
  c.set('pm', permsOf(acl, email));
  await next();
});

app.get('/', async c => html(renderMain(await getEdits(c.env.DATA), c.var.email, c.var.pm, (await getConfig(c.env.DATA)).titulo)));

app.all('/sair', () => Response.redirect(ORIGIN + '/cdn-cgi/access/logout', 302));
app.all('/entrar', () => Response.redirect(ORIGIN + '/', 302));

app.get('/foto/:id', c => {
  const id = c.req.param('id');
  return ID.test(id) ? photo(c.env.DATA, id) : txt('Não encontrado.', 404);
});

// Acessos (só o administrador)
app.all('/api/admin', async c => {
  const { pm, acl, email } = c.var;
  if (!pm.admin) return txt('Sem permissão.', 403);
  if (c.req.method === 'GET') {
    const all = [...new Set([ADMIN, ...COM_ACESSO, ...Object.keys(acl)])];
    return json(all.map(e => ({ email: e, id: PESSOAS[e] || null, admin: e === ADMIN, p: permsOf(acl, e) })));
  }
  if (c.req.method !== 'POST') return txt('Método não permitido.', 405);
  const b = await readJson(c.req.raw);
  if (!b) return txt('Pedido inválido.', 400);
  const e = String(b.email || '').trim().toLowerCase();
  if (!/^[^@\s]{1,64}@[^@\s]{1,190}$/.test(e)) return txt('Email inválido.', 400);
  const cur = { ...(acl[e] || {}) };
  if (b.perm === 'fechar') {
    const ids = b.ids;
    if (!Array.isArray(ids) || ids.length > 100 || !ids.every(x => typeof x === 'string' && /^[a-z0-9_]{1,20}$/.test(x))) return txt('Lista inválida.', 400);
    cur.fechar = [...new Set(ids as string[])];
    await putAcl(c.env.DATA, { ...acl, [e]: cur });
    await appendLog(c.env.DATA, { acl: e, perm: 'fechar', ids: cur.fechar, by: email, at: now() });
    return json({ ok: true, p: permsOf({ ...acl, [e]: cur }, e) });
  }
  if (e === ADMIN) return txt('Email inválido.', 400);
  if (!PERMS.includes(b.perm as Perm) || typeof b.on !== 'boolean') return txt('Permissão inválida.', 400);
  cur[b.perm as Perm] = b.on;
  await putAcl(c.env.DATA, { ...acl, [e]: cur });
  await appendLog(c.env.DATA, { acl: e, perm: b.perm, on: b.on, by: email, at: now() });
  return json({ ok: true, p: permsOf({ ...acl, [e]: cur }, e) });
});

// Configurações do site (só o administrador): o título. Um título vazio volta ao de origem.
app.all('/api/config', async c => {
  if (!c.var.pm.admin) return txt('Sem permissão.', 403);
  if (c.req.method === 'GET') return json(await getConfig(c.env.DATA));
  if (c.req.method !== 'POST') return txt('Método não permitido.', 405);
  const b = await readJson(c.req.raw);
  if (!b || typeof b.titulo !== 'string') return txt('Pedido inválido.', 400);
  const titulo = b.titulo.replace(/\s+/g, ' ').trim();
  if (titulo.length > 120) return txt('Título demasiado comprido (máximo 120 caracteres).', 400);
  const cfg = { ...(await getConfig(c.env.DATA)) };
  if (titulo) cfg.titulo = titulo; else delete cfg.titulo;
  await putConfig(c.env.DATA, cfg);
  await appendLog(c.env.DATA, { config: 'titulo', titulo, by: c.var.email, at: new Date().toISOString() });
  return json({ ok: true, ...cfg, efetivo: cfg.titulo || TITULO0 });
});

// Permissões para o resto da API
app.use('/api/*', async (c, next) => {
  const parts = segments(c.req.path);
  if ((parts[1] === 'edit' || parts[1] === 'foto') && !c.var.pm.editar) return txt('Sem permissão para editar.', 403);
  if (parts[1] === 'share' && !c.var.pm.partilhar) return txt('Sem permissão para partilhar.', 403);
  await next();
});

app.post('/api/edit', async c => {
  const { pm, email } = c.var;
  const b = await readJson(c.req.raw);
  if (!b) return txt('Pedido inválido.', 400);
  const f = b.f as Record<string, unknown> | null;
  if (!exists(b.id) || typeof f !== 'object' || !f) return txt('Pessoa desconhecida.', 400);
  const edits = await getEdits(c.env.DATA), cur = { ...(edits[b.id] || {}) };
  for (const k of Object.keys(f)) {
    if (!(k in FIELDS)) return txt('Campo inválido: ' + k, 400);
    if (k === 'pf' && !pm.profissoes) return txt('Sem permissão para editar profissões.', 403);
    const v = String(f[k] == null ? '' : f[k]).trim();
    if (v.length > FIELDS[k]) return txt('Texto demasiado longo: ' + k, 400);
    if ((k === 'b' || k === 'd') && v && !DATE.test(v)) return txt('Data inválida.', 400);
    cur[k] = v;
  }
  cur._by = email;
  cur._at = now();
  edits[b.id] = cur;
  await putEdits(c.env.DATA, edits);
  await appendLog(c.env.DATA, { id: b.id, f, by: email, at: cur._at });
  return json({ ok: true });
});

app.all('/api/foto/:id', async c => {
  const id = c.req.param('id');
  if (!exists(id)) return txt('Não encontrado.', 404);
  const edits = await getEdits(c.env.DATA), cur = { ...(edits[id] || {}) };
  if (c.req.method === 'POST') {
    const ty = (c.req.header('content-type') || '').split(';')[0];
    if (!FOTO_TYPES.includes(ty)) return txt('Formato não suportado.', 415);
    const buf = await c.req.arrayBuffer();
    if (!buf.byteLength || buf.byteLength > MAX_FOTO) return txt('Fotografia demasiado grande.', 413);
    await c.env.DATA.put('foto:' + id, buf, { metadata: { t: ty } });
    cur.foto = Date.now();
  } else if (c.req.method === 'DELETE') {
    await c.env.DATA.delete('foto:' + id);
    cur.foto = null;
  } else return txt('Método não permitido.', 405);
  cur._by = c.var.email;
  cur._at = now();
  edits[id] = cur;
  await putEdits(c.env.DATA, edits);
  return json({ ok: true });
});

app.get('/api/share', async c => {
  const l = await c.env.DATA.list({ prefix: 'share:' }), out = [];
  for (const k of l.keys) {
    const s = await getShare(c.env.DATA, k.name.slice(6));
    if (s && !expired(s)) out.push({ t: k.name.slice(6), label: s.label, n: s.ids.length, by: s.by, at: s.at, exp: s.exp || null });
  }
  out.sort((a, b) => b.at.localeCompare(a.at));
  return json(out);
});

app.post('/api/share', async c => {
  const b = await readJson(c.req.raw);
  if (!b) return txt('Pedido inválido.', 400);
  const ids = b.ids;
  if (!Array.isArray(ids) || !ids.length || ids.length > 200 || !ids.every(exists)) return txt('Pessoas inválidas.', 400);
  const ttl = Number(b.ttl);
  if (!TTL.includes(ttl)) return txt('Validade inválida.', 400);
  const label = String(b.label || 'Ramo da família').trim().slice(0, 80), t = randomToken(), at = Date.now();
  const exp = new Date(at + ttl * 3600e3).toISOString();
  // O KV apaga a chave sozinho quando o tempo acaba; sharedLink também verifica exp.
  await c.env.DATA.put('share:' + t, JSON.stringify({ ids: [...new Set(ids as string[])], label, by: c.var.email, at: new Date(at).toISOString(), exp }), { expirationTtl: ttl * 3600 });
  return json({ t, exp });
});

app.delete('/api/share/:t', async c => {
  const t = c.req.param('t');
  if (!TOKEN.test(t)) return txt('Link inválido.', 400);
  const s = await getShare(c.env.DATA, t);
  if (s && !c.var.pm.admin && s.by !== c.var.email) return txt('Só quem criou o link o pode revogar.', 403);
  await c.env.DATA.delete('share:' + t);
  return json({ ok: true });
});

export default app;
