// Worker do site da árvore: login (Cloudflare Access), página, API e links partilhados.
import { Hono } from 'hono';
import type { MiddlewareHandler } from 'hono';
import { who } from './auth';
import { LOPS } from '../shared/ops.js';
import { DATE, DEFAULTS, FIELDS, FOTO_TYPES, ID, MAX_FOTO, MAX_TREE, TOKEN, TTL, privOf } from './config';
import { BASE_HEADERS, html, json, readJson, txt } from './http';
import { exists, renderMain, renderShared, titulo0 } from './page';
import { permsOf } from './perms';
import { appendLog, expired, getAcl, getConfig, getEdits, getShare, putAcl, putConfig, putEdits, randomToken } from './store';
import { TEMPLATES, checkTree, getTree, saveTree } from './tree';
import { PERMS } from './types';
import type { AppEnv, Perm } from './types';

const app = new Hono<AppEnv>();
const now = () => new Date().toISOString();
const originOf = (env: AppEnv['Bindings']) => env.ORIGIN || DEFAULTS.ORIGIN;
const STALE = 'A árvore mudou entretanto. Recarrega a página e repete a alteração.';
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
  const { tree } = await getTree(c.env.DB);
  const ids = s.ids.filter(id => exists(tree, id));
  if (!ids.length) return txt('Este link já não está disponível.', 404);
  return html(renderShared(tree, await getEdits(c.env.DATA), { t, label: s.label, ids, exp: s.exp || null }, (await getConfig(c.env.DATA)).titulo));
};
app.all('/p', sharedLink);
app.all('/p/*', sharedLink);

// ---- Daqui para baixo é preciso login ------------------------------------

app.use('*', async (c, next) => {
  const email = await who(c.req.raw, c.env);
  if (!email) return html(NO_ACCESS, 403);
  if (c.req.method !== 'GET') {
    const o = c.req.header('origin');
    if (o && o !== originOf(c.env)) return txt('Origem inválida.', 403);
  }
  const acl = await getAcl(c.env.DATA);
  c.set('email', email);
  c.set('acl', acl);
  const priv = privOf(c.env);
  c.set('priv', priv);
  c.set('pm', permsOf(acl, email, priv));
  await next();
});

app.get('/', async c => {
  const { email, acl, pm, priv } = c.var, e = email.toLowerCase();
  // Regista quem entra pela primeira vez, para o administrador lhe poder dar permissões.
  if (!pm.admin && !acl[e] && e.includes('@')) await putAcl(c.env.DATA, { ...acl, [e]: {} });
  const { tree, v } = await getTree(c.env.DB);
  return html(renderMain(tree, v, await getEdits(c.env.DATA), email, pm, priv, (await getConfig(c.env.DATA)).titulo));
});

app.all('/sair', c => Response.redirect(originOf(c.env) + '/cdn-cgi/access/logout', 302));
app.all('/entrar', c => Response.redirect(originOf(c.env) + '/', 302));

app.get('/foto/:id', c => {
  const id = c.req.param('id');
  return ID.test(id) ? photo(c.env.DATA, id) : txt('Não encontrado.', 404);
});

// Acessos (só o administrador)
app.all('/api/admin', async c => {
  const { pm, acl, email, priv } = c.var;
  if (!pm.admin) return txt('Sem permissão.', 403);
  if (c.req.method === 'GET') {
    const all = [...new Set([priv.admin, ...priv.comAcesso, ...Object.keys(acl)])];
    return json(all.map(e => ({ email: e, id: priv.pessoas[e] || null, admin: e === priv.admin, p: permsOf(acl, e, priv) })));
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
    return json({ ok: true, p: permsOf({ ...acl, [e]: cur }, e, priv) });
  }
  if (e === priv.admin) return txt('Email inválido.', 400);
  if (!PERMS.includes(b.perm as Perm) || typeof b.on !== 'boolean') return txt('Permissão inválida.', 400);
  cur[b.perm as Perm] = b.on;
  await putAcl(c.env.DATA, { ...acl, [e]: cur });
  await appendLog(c.env.DATA, { acl: e, perm: b.perm, on: b.on, by: email, at: now() });
  return json({ ok: true, p: permsOf({ ...acl, [e]: cur }, e, priv) });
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
  return json({ ok: true, ...cfg, efetivo: cfg.titulo || titulo0((await getTree(c.env.DB)).tree) });
});

// Permissões para o resto da API
app.use('/api/*', async (c, next) => {
  const parts = segments(c.req.path);
  if ((parts[1] === 'edit' || parts[1] === 'foto' || parts[1] === 'tree' || parts[1] === 'research') && !c.var.pm.editar) return txt('Sem permissão para editar.', 403);
  if (parts[1] === 'share' && !c.var.pm.partilhar) return txt('Sem permissão para partilhar.', 403);
  await next();
});

app.post('/api/edit', async c => {
  const { pm, email } = c.var;
  const b = await readJson(c.req.raw);
  if (!b) return txt('Pedido inválido.', 400);
  const f = b.f as Record<string, unknown> | null;
  const { tree, v: ver } = await getTree(c.env.DB);
  if (!exists(tree, b.id) || typeof f !== 'object' || !f) return txt('Pessoa desconhecida.', 400);
  const pub: Record<string, string> = {};
  let pf: string | undefined;
  for (const k of Object.keys(f)) {
    if (!Object.hasOwn(FIELDS, k)) return txt('Campo inválido: ' + k, 400);
    if (k === 'pf' && !pm.profissoes) return txt('Sem permissão para editar profissões.', 403);
    const v = String(f[k] == null ? '' : f[k]).trim();
    if (v.length > FIELDS[k]) return txt('Texto demasiado longo: ' + k, 400);
    if ((k === 'b' || k === 'd') && v && !DATE.test(v)) return txt('Data inválida.', 400);
    if (k === 'g' && v && v !== 'm' && v !== 'f') return txt('Género inválido.', 400);
    if (k === 'pf') pf = v;
    else pub[k] = v;
  }
  if (b.v !== ver) return txt(STALE, 409);
  let next = ver;
  if (Object.keys(pub).length) {
    try { LOPS.edit(tree, b.id, pub); } catch (err) { return txt((err as Error).message, 400); }
    if (!(await saveTree(c.env.DB, ver, JSON.stringify(tree), email))) return txt(STALE, 409);
    next = ver + 1;
  }
  // A profissão é privada: fica fora da árvore, no KV, e só chega a quem a pode ver.
  if (pf !== undefined) {
    const edits = await getEdits(c.env.DATA);
    edits[b.id] = { ...(edits[b.id] || {}), pf, _by: email, _at: now() };
    await putEdits(c.env.DATA, edits);
  }
  await appendLog(c.env.DATA, { id: b.id, f, by: email, at: now() });
  return json({ ok: true, v: next });
});

// Árvore: o administrador exporta, importa e repõe; quem pode editar adiciona e remove pessoas.
const PEOPLE_OPS = ['child', 'partner', 'parent', 'remove'];

app.get('/api/tree', async c => (c.var.pm.admin ? json(await getTree(c.env.DB)) : txt('Sem permissão.', 403)));

app.post('/api/tree', async c => {
  const { pm, email } = c.var;
  if (Number(c.req.header('content-length') || 0) > MAX_TREE) return txt('Ficheiro demasiado grande.', 413);
  const b = await readJson(c.req.raw);
  if (!b) return txt('Pedido inválido.', 400);
  const op = String(b.op);
  const { tree, v: ver } = await getTree(c.env.DB);
  let next = tree, sel: string | undefined;
  if (PEOPLE_OPS.includes(op)) {
    if (!exists(tree, b.id)) return txt('Pessoa desconhecida.', 400);
    const f = (b.f || {}) as Record<string, unknown>, vals: Record<string, string> = {};
    for (const k of ['n', 'g', 'b']) {
      const v = String(f[k] == null ? '' : f[k]).trim();
      if (v.length > FIELDS[k]) return txt('Texto demasiado longo: ' + k, 400);
      vals[k] = v;
    }
    if (vals.b && !DATE.test(vals.b)) return txt('Data inválida.', 400);
    if (vals.g && vals.g !== 'm' && vals.g !== 'f') return txt('Género inválido.', 400);
    if (b.v !== ver) return txt(STALE, 409);
    try { sel = LOPS[op as 'child' | 'partner' | 'parent' | 'remove'](tree, b.id, vals) || undefined; } catch (err) { return txt((err as Error).message, 400); }
  } else {
    if (!pm.admin) return txt('Sem permissão.', 403);
    if (b.v !== ver) return txt(STALE, 409);
    if (op === 'blank' || op === 'example') next = TEMPLATES[op];
    else if (op === 'import') {
      const t = checkTree(b.tree);
      if (!t) return txt('O ficheiro não é uma árvore exportada daqui.', 400);
      next = t;
    } else return txt('Operação inválida.', 400);
  }
  const data = JSON.stringify(next);
  if (data.length > MAX_TREE) return txt('A árvore ficou demasiado grande.', 413);
  if (!(await saveTree(c.env.DB, ver, data, email))) return txt(STALE, 409);
  if (op === 'remove') {
    const id = String(b.id), edits = await getEdits(c.env.DATA);
    delete edits[id];
    await putEdits(c.env.DATA, edits);
    await c.env.DATA.delete('foto:' + id);
    await c.env.DATA.delete('pesq:' + id);
  }
  await appendLog(c.env.DATA, { op, id: PEOPLE_OPS.includes(op) ? b.id : undefined, sel, by: email, at: now() });
  return json({ ok: true, v: ver + 1, sel });
});

app.all('/api/foto/:id', async c => {
  const id = c.req.param('id');
  if (!exists((await getTree(c.env.DB)).tree, id)) return txt('Não encontrado.', 404);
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

// Registo de pesquisa de cada pessoa: onde já se procurou e o que se viu. Só para quem pode editar.
type Note = { k: string; t: string; src: string; txt: string; url: string; by: string; at: string };
app.all('/api/research/:id', async c => {
  const id = c.req.param('id');
  if (!exists((await getTree(c.env.DB)).tree, id)) return txt('Pessoa desconhecida.', 404);
  const key = 'pesq:' + id, list = (await c.env.DATA.get<Note[]>(key, 'json')) || [];
  const out = (l: Note[]) => json({ list: l.map(({ by: _by, ...n }) => n) });
  if (c.req.method === 'GET') return out(list);
  if (c.req.method !== 'POST') return txt('Método não permitido.', 405);
  const b = await readJson(c.req.raw);
  if (!b) return txt('Pedido inválido.', 400);
  let next: Note[];
  if (typeof b.del === 'string') next = list.filter(n => n.k !== b.del);
  else {
    const a = (b.add || {}) as Record<string, unknown>, s = (k: string) => String(a[k] == null ? '' : a[k]).trim();
    const n = { t: s('t'), src: s('src'), txt: s('txt'), url: s('url') };
    if (!['ok', 'no', 'todo'].includes(n.t) || !n.src || n.src.length > 60 || n.txt.length > 300 || n.url.length > 500 || (n.url && !n.url.startsWith('https://'))) return txt('Anotação inválida.', 400);
    if (list.length >= 100) return txt('Demasiadas anotações nesta pessoa.', 400);
    next = [{ k: randomToken().slice(0, 12), ...n, by: c.var.email, at: now().slice(0, 10) }, ...list];
  }
  await c.env.DATA.put(key, JSON.stringify(next));
  return out(next);
});

app.post('/api/share', async c => {
  const { tree } = await getTree(c.env.DB);
  const b = await readJson(c.req.raw);
  if (!b) return txt('Pedido inválido.', 400);
  const ids = b.ids;
  if (!Array.isArray(ids) || !ids.length || ids.length > 200 || !ids.every(id => exists(tree, id))) return txt('Pessoas inválidas.', 400);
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
