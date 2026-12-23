// Worker: login, página, API e links partilhados (sem browser).
import { describe, test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { ADMIN, FIXTURE, HOST, TREE, USER, injected, jwt, setup } from './helpers.mjs';

let ctx;
// Quem entra de novo só pode ver: nos testes, o USER e o carlos já receberam permissões.
beforeEach(async () => {
  ctx = await setup();
  ctx.DATA.setJson('acl', { [USER]: { editar: true, partilhar: true }, 'carlos@example.test': { partilhar: true } });
});
const as = (email, p, o) => ctx.fetchAs(email, p, o);
const page = async email => (await as(email, '/')).text();
const ver = () => ctx.DB.rows().at(-1)?.version ?? 0;
const share = async (ids, o = {}) => (await as(ADMIN, '/api/share', { method: 'POST', json: { ids, label: 'Ramo', ttl: 24, ...o } })).json();

describe('login (Cloudflare Access)', () => {
  test('sem token, token de outra aplicação, expirado ou adulterado: 403', async () => {
    const good = await jwt(ADMIN);
    const cases = {
      'sem token': null,
      'outra aplicação': await jwt(ADMIN, { aud: ['x'] }),
      'outro emissor': await jwt(ADMIN, { iss: 'https://evil.cloudflareaccess.com' }),
      'expirado': await jwt(ADMIN, { exp: Math.floor(Date.now() / 1000) - 10 }),
      'adulterado': good.slice(0, -4) + 'AAAA',
      'lixo': 'a.b.c',
    };
    for (const [name, t] of Object.entries(cases)) {
      const r = await ctx.worker.fetch(new Request(HOST + '/', { headers: t ? { 'cf-access-jwt-assertion': t } : {} }), ctx.env);
      assert.equal(r.status, 403, name);
      assert.ok(!(await r.text()).includes('const TREE'), name + ': mostrou a árvore');
    }
  });

  test('token no cookie CF_Authorization também serve', async () => {
    const r = await ctx.worker.fetch(new Request(HOST + '/', { headers: { cookie: 'a=1; CF_Authorization=' + (await jwt(USER)) } }), ctx.env);
    assert.equal(r.status, 200);
  });

  test('rotas desconhecidas pedem login antes de dar 404', async () => {
    assert.equal((await as(null, '/nada')).status, 403);
    assert.equal((await as(USER, '/nada')).status, 404);
  });

  test('robots.txt sem login', async () => {
    const r = await as(null, '/robots.txt');
    assert.equal(r.status, 200);
    assert.equal(await r.text(), 'User-agent: *\nDisallow: /');
  });

  test('cabeçalhos de segurança', async () => {
    const r = await as(USER, '/');
    assert.equal(r.headers.get('x-frame-options'), 'DENY');
    assert.equal(r.headers.get('cache-control'), 'no-store');
    assert.match(r.headers.get('x-robots-tag'), /noindex/);
  });
});

describe('página principal', () => {
  test('tem a árvore toda, a API ligada e quem está a ver', async () => {
    const h = await page(USER);
    assert.equal(injected(h, 'TREE').people.length, TREE.people.length);
    assert.equal(injected(h, 'API'), true);
    assert.equal(injected(h, 'WHO'), USER);
    assert.equal(injected(h, 'ME'), 'rui');
  });

  test('o email do login abre centrado na pessoa certa (sem distinguir maiúsculas)', async () => {
    assert.equal(injected(await page('Luis@Example.TEST'), 'ME'), 'luis');
    assert.equal(injected(await page('marta@example.test'), 'ME'), 'marta');
    assert.equal(injected(await page('ninguem@example.test'), 'ME'), '');
  });

  test('utilizador normal não vê moradas, emails, profissões nem o separador Acessos', async () => {
    const h = await page(USER);
    assert.equal(injected(h, 'CONTACT'), null);
    assert.ok(!h.includes('id="p-adm"'));
    for (const e of Object.keys(FIXTURE.pessoas)) if (e !== USER) assert.ok(!h.includes(e), 'fuga de ' + e);
    for (const m of Object.values(FIXTURE.moradas)) assert.ok(!h.includes(m), 'fuga de morada');
    for (const p of Object.values(FIXTURE.profissoes)) assert.ok(!h.includes(p), 'fuga de profissão');
  });

  test('o administrador vê tudo', async () => {
    const h = await page(ADMIN), c = injected(h, 'CONTACT'), pm = injected(h, 'PERM');
    assert.ok(h.includes('id="p-adm"'));
    assert.equal(pm.admin, true);
    assert.equal(c.rob.a, FIXTURE.moradas.rob);
    assert.equal(c.ana.pf, FIXTURE.profissoes.ana);
    assert.deepEqual(c.ana.e.sort(), ['admin@example.test', 'ana.outra@example.test']);
  });

  test('texto editado com $\' $& </script> e U+2028 não estraga a página', async () => {
    const note = "a $' b $& c $` </script><script>alert(1)</script> \u2028 /*API*/false";
    assert.equal((await as(ADMIN, '/api/edit', { method: 'POST', json: { v: 0, id: 'nuno', f: { note } } })).status, 200);
    const h = await page(USER);
    assert.equal(injected(h, 'TREE').people.find(p => p.id === 'nuno').note, note);
    assert.equal(injected(h, 'VER'), 1);
    assert.equal(injected(h, 'API'), true);
    assert.equal(h.split('</script>').length, 2, 'só pode haver um </script>');
  });
});

describe('editar', () => {
  const edit = (email, body, headers) => as(email, '/api/edit', { method: 'POST', json: { v: ver(), ...body }, headers });

  test('grava, regista no log e chega à página sem quem editou', async () => {
    assert.equal((await edit(USER, { id: 'nuno', f: { b: '1970-01-17', pl: '  Estremoz ' } })).status, 200);
    const e = ctx.DB.tree().people.find(p => p.id === 'nuno');
    assert.equal(e.b, '1970-01-17');
    assert.equal(e.pl, 'Estremoz');
    assert.equal(ctx.DB.rows()[0].who, USER);
    assert.equal(ctx.DATA.json('log')[0].by, USER);
    const h = await page(USER);
    const nuno = injected(h, 'TREE').people.find(p => p.id === 'nuno');
    assert.deepEqual([nuno.b, nuno.pl], ['1970-01-17', 'Estremoz']);
    assert.ok(!h.includes('_by'));
  });

  test('recusa pedidos de outro site (CSRF)', async () => {
    assert.equal((await edit(USER, { id: 'nuno', f: { b: '1970-01-17' } }, { origin: 'https://evil.com' })).status, 403);
    assert.equal((await edit(USER, { id: 'nuno', f: { b: '1970-01-17' } }, { origin: HOST })).status, 200);
  });

  test('valida pessoa, campos, tamanhos e datas', async () => {
    assert.equal((await edit(USER, { id: 'zzz', f: { b: '1970-01-01' } })).status, 400);
    assert.equal((await edit(USER, { id: 'nuno', f: { evil: 'x' } })).status, 400);
    assert.equal((await edit(USER, { id: 'nuno', f: { sh: 'x'.repeat(41) } })).status, 400);
    assert.equal((await edit(USER, { id: 'nuno', f: { b: '17/01/1970' } })).status, 400);
    assert.equal((await edit(USER, { id: 'nuno' })).status, 400);
    assert.equal((await as(USER, '/api/edit', { method: 'POST', body: '{', headers: { 'content-type': 'application/json' } })).status, 400);
    assert.equal((await as(USER, '/api/edit')).status, 404);
    assert.equal(ctx.DB.tree(), null);
  });

  test('profissões só com a permissão profissoes', async () => {
    assert.equal((await edit(USER, { id: 'ana', f: { pf: 'X' } })).status, 403);
    await as(ADMIN, '/api/admin', { method: 'POST', json: { email: USER, perm: 'profissoes', on: true } });
    assert.equal((await edit(USER, { id: 'gon', f: { pf: 'Arquiteto' } })).status, 200);
    assert.equal(injected(await page(USER), 'CONTACT').gon.pf, 'Arquiteto');
    // a profissão editada não vai em EDITS, por isso quem não tem a permissão não a vê
    const other = await page('carlos@example.test');
    assert.ok(!other.includes('Arquiteto'));
  });
});

describe('fotografias', () => {
  const jpg = new Uint8Array([255, 216, 255, 1, 2, 3]);
  const up = (email, id, body, type = 'image/jpeg') => as(email, '/api/foto/' + id, { method: 'POST', body, headers: { 'content-type': type } });

  test('carregar, ver e apagar', async () => {
    assert.equal((await up(USER, 'nuno', jpg)).status, 200);
    const r = await as(USER, '/foto/nuno');
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('content-type'), 'image/jpeg');
    assert.equal((await r.arrayBuffer()).byteLength, jpg.length);
    assert.equal(typeof ctx.DATA.json('edits').nuno.foto, 'number');
    assert.equal((await as(null, '/foto/nuno')).status, 403);
    assert.equal((await as(USER, '/api/foto/nuno', { method: 'DELETE' })).status, 200);
    assert.equal((await as(USER, '/foto/nuno')).status, 404);
  });

  test('recusa formato, tamanho, pessoa e método errados', async () => {
    assert.equal((await up(USER, 'nuno', jpg, 'image/gif')).status, 415);
    assert.equal((await up(USER, 'nuno', new Uint8Array(600001))).status, 413);
    assert.equal((await up(USER, 'nuno', new Uint8Array(0))).status, 413);
    assert.equal((await up(USER, 'zzz', jpg)).status, 404);
    assert.equal((await as(USER, '/api/foto/nuno', { method: 'PUT', body: jpg })).status, 405);
    assert.equal((await as(USER, '/foto/..%2Fedits')).status, 404);
  });
});

describe('links partilhados', () => {
  test('criar, listar, abrir e revogar', async () => {
    const ids = ['rob', 'lou', 'c1', 'c2', 'c3'];
    const { t, exp } = await share(ids, { label: 'Ramo do Roberto' });
    assert.match(t, /^[0-9a-f]{32}$/);
    assert.ok(Date.parse(exp) > Date.now());
    const list = await (await as(ADMIN, '/api/share')).json();
    assert.equal(list.length, 1);
    assert.equal(list[0].n, ids.length);
    assert.equal(ctx.DATA.store.get('share:' + t).o.expirationTtl, 24 * 3600);

    const r = await as(null, '/p/' + t);
    assert.equal(r.status, 200);
    const h = await r.text();
    assert.deepEqual(injected(h, 'TREE').people.map(p => p.id).sort(), [...ids].sort());
    assert.equal(injected(h, 'SHARE').label, 'Ramo do Roberto');
    assert.equal(injected(h, 'API'), false);

    assert.equal((await as(ADMIN, '/api/share/' + t, { method: 'DELETE' })).status, 200);
    assert.equal((await as(null, '/p/' + t)).status, 404);
  });

  test('a página partilhada não tem nada privado', async () => {
    await as(ADMIN, '/api/edit', { method: 'POST', json: { v: 0, id: 'lou', f: { note: 'Nota editada' } } });
    await as(ADMIN, '/api/edit', { method: 'POST', json: { v: 1, id: 'ana', f: { note: 'Nota de fora do ramo' } } });
    const { t } = await share(['rob', 'lou', 'c1']);
    const h = await (await as(null, '/p/' + t)).text();
    assert.ok(h.includes('Nota editada'));
    assert.ok(!h.includes('Nota de fora do ramo'));
    for (const s of ['@example.test', '_by', 'id="p-adm"', '<!--PRIV-->', ...Object.values(FIXTURE.moradas), ...Object.values(FIXTURE.profissoes)]) {
      assert.ok(!h.includes(s), 'fuga: ' + s);
    }
    const tree = injected(h, 'TREE');
    // Fora dos dados do link (onde as notas podem falar de outros), a página não tem nomes.
    const rest = h.replace(/const TREE=\{[\s\S]*?\};\n/, '');
    assert.notEqual(rest.length, h.length);
    for (const name of TREE.people.filter(p => !['rob', 'lou', 'c1'].includes(p.id)).map(p => p.n).filter(n => n && n.includes(' '))) {
      // Nomes de uma palavra também são nomes próprios que o app.js conhece.
      assert.ok(!rest.includes(name), 'nome de fora do ramo: ' + name);
    }
    for (const [a, b, kids] of tree.couples) for (const x of [a, b, ...kids]) if (x) assert.ok(['rob', 'lou', 'c1'].includes(x));
    assert.deepEqual(tree.cas, {});
    assert.match(h, /<select id="egoSel"><\/select>/);
  });

  test('fotografias: só as das pessoas do link', async () => {
    await as(ADMIN, '/api/foto/rob', { method: 'POST', body: new Uint8Array([1]), headers: { 'content-type': 'image/png' } });
    await as(ADMIN, '/api/foto/ana', { method: 'POST', body: new Uint8Array([1]), headers: { 'content-type': 'image/png' } });
    const { t } = await share(['rob']);
    assert.equal((await as(null, `/p/${t}/foto/rob`)).status, 200);
    assert.equal((await as(null, `/p/${t}/foto/ana`)).status, 404);
    assert.equal((await as(null, `/p/${t}/outra`)).status, 404);
  });

  test('links inválidos, expirados e métodos errados', async () => {
    assert.equal((await as(null, '/p/' + '0'.repeat(32))).status, 404);
    assert.equal((await as(null, '/p/zzz')).status, 404);
    assert.equal((await as(null, '/p')).status, 404);
    const { t } = await share(['rob']);
    assert.equal((await as(null, '/p/' + t, { method: 'POST' })).status, 405);
    const s = ctx.DATA.json('share:' + t);
    ctx.DATA.setJson('share:' + t, { ...s, exp: new Date(Date.now() - 1000).toISOString() });
    assert.equal((await as(null, '/p/' + t)).status, 410);
    assert.equal((await as(null, `/p/${t}/foto/rob`)).status, 410);
    assert.equal((await (await as(ADMIN, '/api/share')).json()).length, 0);
  });

  test('validade só 1, 8, 24 ou 168 horas', async () => {
    for (const ttl of [undefined, 0, 2, '24x', 9999]) {
      assert.equal((await as(ADMIN, '/api/share', { method: 'POST', json: { ids: ['rob'], ttl } })).status, 400, String(ttl));
    }
    for (const ttl of [1, 8, 24, 168, '8']) {
      assert.equal((await as(ADMIN, '/api/share', { method: 'POST', json: { ids: ['rob'], ttl } })).status, 200, String(ttl));
    }
  });

  test('pessoas inválidas', async () => {
    for (const ids of [[], ['zzz'], 'rob', Array(201).fill('rob')]) {
      assert.equal((await as(ADMIN, '/api/share', { method: 'POST', json: { ids, ttl: 24 } })).status, 400);
    }
  });

  test('só quem criou (ou o administrador) revoga', async () => {
    const r = await as(USER, '/api/share', { method: 'POST', json: { ids: ['rob'], ttl: 24 } });
    const { t } = await r.json();
    assert.equal((await as('carlos@example.test', '/api/share/' + t, { method: 'DELETE' })).status, 403);
    assert.equal((await as(USER, '/api/share/' + t, { method: 'DELETE' })).status, 200);
    const { t: t2 } = await (await as(USER, '/api/share', { method: 'POST', json: { ids: ['rob'], ttl: 24 } })).json();
    assert.equal((await as(ADMIN, '/api/share/' + t2, { method: 'DELETE' })).status, 200);
    assert.equal((await as(ADMIN, '/api/share/xyz', { method: 'DELETE' })).status, 400);
  });
});

describe('configurações (administrador)', () => {
  const set = (email, titulo) => as(email, '/api/config', { method: 'POST', json: { titulo } });
  test('só o administrador muda o título', async () => {
    assert.equal((await as(USER, '/api/config')).status, 403);
    assert.equal((await set(USER, 'X')).status, 403);
  });
  test('o título vai para a página de todos, escapado, e vazio volta ao de origem', async () => {
    const orig = (await page(USER)).match(/<title>([^<]*)<\/title>/)[1];
    assert.equal((await set(ADMIN, '  Família <b>Teste</b>  ')).status, 200);
    assert.deepEqual(await (await as(ADMIN, '/api/config')).json(), { titulo: 'Família <b>Teste</b>' });
    const h = await page(USER);
    assert.match(h, /<title>Família &lt;b&gt;Teste&lt;\/b&gt;<\/title>/);
    assert.match(h, /<h1[^>]*>Família &lt;b&gt;Teste&lt;\/b&gt;<\/h1>/);
    assert.equal((await set(ADMIN, 'x'.repeat(121))).status, 400);
    assert.equal((await as(ADMIN, '/api/config', { method: 'POST', json: { titulo: 3 } })).status, 400);
    assert.equal((await set(ADMIN, '')).status, 200);
    assert.equal((await page(USER)).match(/<title>([^<]*)<\/title>/)[1], orig);
  });
});

describe('acessos (administrador)', () => {
  const set = (email, body) => as(email, '/api/admin', { method: 'POST', json: body });

  test('só o administrador', async () => {
    assert.equal((await as(USER, '/api/admin')).status, 403);
    assert.equal((await set(USER, { email: USER, perm: 'moradas', on: true })).status, 403);
  });

  test('lista quem tem acesso', async () => {
    const l = await (await as(ADMIN, '/api/admin')).json();
    assert.deepEqual(l.map(x => x.email), [...new Set([...FIXTURE.comAcesso, 'carlos@example.test'])]);
    assert.equal(l[0].admin, true);
    assert.equal(l.find(x => x.email === USER).id, 'rui');
    assert.deepEqual(l.find(x => x.email === USER).p, { moradas: false, emails: false, editar: true, partilhar: true, profissoes: false, admin: false, fechar: [] });
  });

  test('dar e tirar permissões muda o que a pessoa vê e pode fazer', async () => {
    assert.equal((await set(ADMIN, { email: USER, perm: 'moradas', on: true })).status, 200);
    assert.equal((await set(ADMIN, { email: USER, perm: 'editar', on: false })).status, 200);
    assert.equal((await set(ADMIN, { email: USER, perm: 'partilhar', on: false })).status, 200);
    const c = injected(await page(USER), 'CONTACT');
    assert.equal(c.rob.a, FIXTURE.moradas.rob);
    assert.equal(c.rob.e, undefined);
    assert.equal((await as(USER, '/api/edit', { method: 'POST', json: { id: 'rui', f: { note: 'x' } } })).status, 403);
    assert.equal((await as(USER, '/api/foto/rui', { method: 'DELETE' })).status, 403);
    assert.equal((await as(USER, '/api/share')).status, 403);
    assert.equal(ctx.DATA.json('log').length, 3);
  });

  test('pedidos inválidos', async () => {
    assert.equal((await set(ADMIN, { email: USER, perm: 'admin', on: true })).status, 400);
    assert.equal((await set(ADMIN, { email: USER, perm: 'moradas', on: 'sim' })).status, 400);
    assert.equal((await set(ADMIN, { email: 'sem-arroba', perm: 'moradas', on: true })).status, 400);
    assert.equal((await set(ADMIN, { email: ADMIN, perm: 'emails', on: false })).status, 400);
    assert.equal((await as(ADMIN, '/api/admin', { method: 'DELETE' })).status, 405);
  });

  test('ramos fechados (fechar), também para o próprio administrador', async () => {
    assert.equal((await set(ADMIN, { email: 'Silvia@Example.test', perm: 'fechar', ids: ['bea', 'cla', 'bea'] })).status, 200);
    assert.deepEqual(injected(await page('silvia@example.test'), 'PERM').fechar, ['bea', 'cla']);
    assert.equal((await set(ADMIN, { email: ADMIN, perm: 'fechar', ids: ['bea'] })).status, 200);
    assert.deepEqual(injected(await page(ADMIN), 'PERM').fechar, ['bea']);
    assert.equal((await set(ADMIN, { email: USER, perm: 'fechar', ids: ['<x>'] })).status, 400);
    assert.equal((await set(ADMIN, { email: USER, perm: 'fechar', ids: 'bea' })).status, 400);
  });
});

describe('árvore no servidor', () => {
  const op = (email, body) => as(email, '/api/tree', { method: 'POST', json: { v: ver(), ...body } });
  const NEW = 'novo@example.test';

  test('quem entra pela primeira vez só vê, e passa a aparecer na lista do administrador', async () => {
    const h = await page(NEW);
    assert.deepEqual([injected(h, 'PERM').editar, injected(h, 'PERM').partilhar], [false, false]);
    assert.equal((await op(NEW, { op: 'child', id: 'ana', f: { n: 'X' } })).status, 403);
    assert.equal((await as(NEW, '/api/edit', { method: 'POST', json: { v: 0, id: 'ana', f: { note: 'x' } } })).status, 403);
    assert.equal((await as(NEW, '/api/share', { method: 'POST', json: { ids: ['ana'], ttl: 1 } })).status, 403);
    assert.equal((await as(NEW, '/api/tree')).status, 403);
    const l = await (await as(ADMIN, '/api/admin')).json();
    assert.ok(l.some(x => x.email === NEW));
    assert.equal(ctx.DB.tree(), null);
  });

  test('adicionar filho, parceiro e pai, e remover', async () => {
    let r = await (await op(USER, { op: 'child', id: 'nuno', f: { n: 'Filho Novo', g: 'm' } })).json();
    assert.match(r.sel, /^n[0-9a-f]{8}$/);
    assert.equal(r.v, 1);
    const kid = r.sel;
    r = await (await op(USER, { op: 'partner', id: kid, f: { n: 'Par Novo' } })).json();
    const mate = r.sel;
    assert.equal((await op(USER, { op: 'parent', id: mate, f: { n: 'Sogro Novo' } })).status, 200);
    assert.equal(injected(await page(USER), 'TREE').people.length, TREE.people.length + 3);
    await as(USER, '/api/foto/' + mate, { method: 'POST', body: new Uint8Array([1]), headers: { 'content-type': 'image/png' } });
    assert.equal((await op(USER, { op: 'remove', id: mate })).status, 200);
    assert.equal((await as(USER, '/foto/' + mate)).status, 404);
    assert.ok(!ctx.DB.tree().people.some(p => p.id === mate));
  });

  test('uma alteração feita sobre uma versão antiga é recusada', async () => {
    assert.equal((await op(USER, { op: 'child', id: 'nuno', f: { n: 'Um' } })).status, 200);
    assert.equal((await as(USER, '/api/tree', { method: 'POST', json: { v: 0, op: 'child', id: 'nuno', f: { n: 'Dois' } } })).status, 409);
    assert.equal((await as(USER, '/api/edit', { method: 'POST', json: { v: 0, id: 'nuno', f: { note: 'x' } } })).status, 409);
    assert.equal(ctx.DB.rows().length, 1);
  });

  test('duas gravações ao mesmo tempo: só uma passa', async () => {
    const two = await Promise.all(['Um', 'Dois'].map(n => as(USER, '/api/tree', { method: 'POST', json: { v: 0, op: 'child', id: 'nuno', f: { n } } })));
    assert.deepEqual(two.map(r => r.status).sort(), [200, 409]);
  });

  test('recusa dados errados e operações desconhecidas', async () => {
    for (const body of [{ op: 'child', id: 'zzz', f: { n: 'X' } }, { op: 'child', id: 'nuno', f: {} }, { op: 'child', id: 'nuno', f: { n: 'X', g: 'z' } },
      { op: 'child', id: 'nuno', f: { n: 'X', b: '1/1/2000' } }, { op: 'edit', id: 'nuno' }, { op: 'constructor', id: 'nuno' }]) {
      const r = await op(ADMIN, body);
      assert.equal(r.status, 400, JSON.stringify(body));
    }
    assert.equal(ctx.DB.tree(), null);
  });

  test('só o administrador limpa, importa, exporta e repõe o exemplo', async () => {
    for (const o of ['blank', 'example', 'import']) assert.equal((await op(USER, { op: o })).status, 403, o);
    assert.equal((await op(ADMIN, { op: 'blank' })).status, 200);
    assert.deepEqual(ctx.DB.tree().people.map(p => p.id), ['eu', 'par']);
    const out = await (await as(ADMIN, '/api/tree')).json();
    assert.equal((await op(ADMIN, { op: 'example' })).status, 200);
    assert.ok(ctx.DB.tree().people.length > 2);
    assert.equal((await op(ADMIN, { op: 'import', tree: out.tree })).status, 200);
    assert.equal(ctx.DB.tree().people.length, 2);
    for (const tree of [null, {}, { ...out.tree, couples: [['zzz', null, []]] }, { ...out.tree, people: [{ id: '<x>', r: 1, x: 1 }] }]) {
      assert.equal((await op(ADMIN, { op: 'import', tree })).status, 400);
    }
  });

  test('um link cuja primeira pessoa foi removida continua a mostrar as restantes', async () => {
    const { t } = await share(['c1', 'rob']);
    assert.equal((await op(USER, { op: 'remove', id: 'c1' })).status, 200);
    const h = await (await as(null, '/p/' + t)).text();
    assert.equal(injected(h, 'SHARE').root, 'rob');
    assert.deepEqual(injected(h, 'TREE').people.map(p => p.id), ['rob']);
  });

  test('com ADMIN_EMAIL, o administrador vem do segredo e privado.json é ignorado', async () => {
    ctx.env.ADMIN_EMAIL = 'Dono@Example.test';
    const h = await page('dono@example.test');
    assert.equal(injected(h, 'PERM').admin, true);
    assert.equal(injected(await page(ADMIN), 'PERM').admin, false);
    const l = await (await as('dono@example.test', '/api/admin')).json();
    assert.ok(l.every(x => x.id === null));
    for (const m of Object.values(FIXTURE.moradas)) assert.ok(!h.includes(m));
  });
});

test('registo de pesquisa: só quem edita, ligações só https, some com a pessoa', async () => {
  const post = (email, id, body) => as(email, '/api/research/' + id, { method: 'POST', json: body });
  const add = { t: 'ok', src: 'Digitarq', txt: 'Batismo', url: 'https://example.test/x' };
  assert.equal((await post('novo@example.test', 'c1', { add })).status, 403);
  assert.equal((await as('novo@example.test', '/api/research/c1')).status, 403);
  assert.equal((await post(USER, 'c1', { add: { ...add, url: 'javascript:alert(1)' } })).status, 400);
  assert.equal((await post(USER, 'zzz', { add })).status, 404);
  const { list } = await (await post(USER, 'c1', { add })).json();
  assert.equal(list.length, 1);
  assert.equal(list[0].by, undefined);
  assert.equal((await (await post(USER, 'c1', { del: list[0].k })).json()).list.length, 0);
  await post(USER, 'c1', { add });
  await as(USER, '/api/tree', { method: 'POST', json: { v: 0, op: 'remove', id: 'c1' } });
  assert.equal(ctx.DATA.json('pesq:c1'), null);
});

test('/sair e /entrar redirecionam', async () => {
  const r = await as(USER, '/sair');
  assert.equal(r.status, 302);
  assert.equal(r.headers.get('location'), HOST + '/cdn-cgi/access/logout');
  assert.equal((await as(USER, '/entrar')).headers.get('location'), HOST + '/');
});
