// A página no browser (Playwright), servida pelo Worker com dados fictícios.
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { ADMIN, FIXTURE, ROOT, TREE, USER, serve, setup } from './helpers.mjs';

let browser, ctx, server;
before(async () => {
  browser = await chromium.launch();
  ctx = await setup();
  // Quem entra de novo só pode ver: o USER já recebeu permissões.
  ctx.DATA.setJson('acl', { [USER]: { editar: true, partilhar: true } });
  server = await serve(ctx);
});
after(async () => { await server?.close(); await browser?.close(); });

/** Abre a página como `user`; p.errs junta os erros de JavaScript. */
async function open(user, url = '/', viewport = { width: 1600, height: 950 }, view = 'arvore') {
  server.user = user;
  const p = await browser.newPage({ viewport });
  p.errs = [];
  p.on('pageerror', e => p.errs.push(e.message));
  p.on('dialog', d => d.accept());
  await p.addInitScript(v => { if (!sessionStorage.getItem('t-view')) { sessionStorage.setItem('t-view', '1'); localStorage.setItem('arvore-vista3', v); } }, view);
  await p.goto(url.startsWith('/') ? server.url + url : url);
  await p.waitForSelector('#stage .p', { state: 'attached' });
  return p;
}
const done = async p => { assert.deepEqual(p.errs, [], 'erros de JavaScript'); await p.close(); };
const card = async (p, id) => { await p.click(`#stage .p[data-id=${id}]`, { force: true }); return p.locator('#info').innerText(); };
const field = (text, label) => (text.match(new RegExp(label + '\\n+(.*)')) || [])[1] || null;
const tabs = p => p.locator('[role=tab]').allInnerTexts();

describe('página aberta diretamente (dist/preview.html)', () => {
  let p;
  before(async () => { p = await open(null, pathToFileURL(path.join(ROOT, 'dist/preview.html')).href, { width: 1500, height: 1000 }); });
  after(async () => done(p));

  test('aniversários: "Só vivos" esconde quem já morreu e volta a mostrar', async () => {
    await p.click('#t-bd');
    const mortos = () => p.locator('#bdm li:not(.wd)').filter({ hasText: '† ' }).count();
    const antes = await mortos();
    assert.ok(antes > 0, 'há falecidos na lista dos meses');
    await p.check('#bdVivos');
    assert.equal(await mortos(), 0);
    for (const t of await p.locator('#bdm li.wd').allInnerTexts()) assert.ok(!t.includes('† '), t);
    await p.uncheck('#bdVivos');
    assert.equal(await mortos(), antes);
    await p.click('#t-arvore');
  });

  test('imprimir a árvore em A0, com o esquema de cores escolhido, e depois repor', async () => {
    await p.evaluate(() => { window.__print = window.print; window.print = () => { window.__printed = (window.__printed || 0) + 1; }; });
    const st = () => p.evaluate(() => [[...document.querySelectorAll('style')].some(s => /@page\{size:(1189mm 841mm|841mm 1189mm)/.test(s.textContent)), document.documentElement.classList.contains('prt-pb'), document.getElementById('clT').checked]);
    const antes = (await st())[2];
    for (const [cor, pb, lig] of [['lado', false, false], ['lig', false, true], ['pb', true, false]]) {
      await p.click('#t-ex');
      await p.selectOption('#prtCor', cor);
      await p.click('#prt');
      await p.waitForFunction(n => window.__printed === n, ['lado', 'lig', 'pb'].indexOf(cor) + 1);
      assert.deepEqual(await st(), [true, pb, lig], cor);
      await p.evaluate(() => dispatchEvent(new Event('afterprint')));
      assert.deepEqual(await st(), [false, false, antes], cor + ' depois de imprimir');
    }
    await p.evaluate(() => { window.print = window.__print; });
    await p.click('#t-arvore');
  });

  test('mostra toda a gente, sem caixas sobrepostas', async () => {
    assert.equal(await p.locator('#stage .p').count(), TREE.people.length);
    const overlaps = await p.evaluate(() => {
      const bs = [...document.querySelectorAll('#stage .p:not(.hid)')].map(b => ({ id: b.dataset.id, l: parseFloat(b.style.left), t: b.style.top }));
      const o = [];
      bs.forEach((a, i) => bs.slice(i + 1).forEach(c => { if (a.t === c.t && Math.abs(c.l - a.l) < 156) o.push(a.id + '/' + c.id); }));
      return o;
    });
    assert.deepEqual(overlaps, []);
  });

  test('sem login: sem edição, partilha nem separador Configurações', async () => {
    assert.ok(!(await tabs(p)).includes('Configurações'));
    const t = await card(p, 'car');
    assert.ok(!t.includes('Editar dados'));
    assert.ok(!t.includes('Partilhar este ramo'));
  });

  test('ficha com casamento e pais', async () => {
    const t = await card(p, 'car');
    assert.match(t, /Casamento\n+20\/07\/1985 com Sílvia Pacheco/);
    assert.match(t, /Pais\n+Manuel T\. Magalhães e Maria G\. Coelho/);
  });

  test('fechar um ramo encolhe a árvore e Expandir tudo repõe', async () => {
    const width = () => p.evaluate(() => parseFloat(document.getElementById('stage').style.width));
    const w0 = await width();
    await card(p, 'bea');
    await p.click('[data-col=bea]');
    assert.ok((await p.locator('#stage .p.hid').count()) > 0);
    assert.ok((await width()) <= w0);
    await p.click('#xall');
    assert.equal(await p.locator('#stage .p.hid').count(), 0);
    assert.equal(await width(), w0);
  });

  test('esconder ascendentes esconde pais e avós, mas não a pessoa nem o cônjuge', async () => {
    const t = await card(p, 'ana');
    assert.match(t, /Esconder ascendentes/);
    assert.match(t, /Esconder descendentes/);
    await p.click('[data-up=ana]');
    const st = await p.evaluate(() => {
      const hid = id => document.querySelector(`#stage .p[data-id="${id}"]`).classList.contains('hid');
      return { anc: ancOf('ana').map(hid), me: hid('ana'), sp: [hid('rui')] };
    });
    assert.ok(st.anc.length > 0 && st.anc.every(Boolean), 'ascendentes escondidos');
    assert.equal(st.me, false);
    assert.ok(st.sp.every(x => !x), 'cônjuge visível');
    assert.match(await p.locator('#info').innerText(), /Mostrar ascendentes/);
    await p.click('[data-up=ana]');
    assert.equal(await p.locator('#stage .p.hid').count(), 0);
  });

  test('esconder ascendentes esconde também os ramos ao lado que só se ligam por eles', async () => {
    let n = 0;
    for (const e of ['ana', 'rui']) {
      await card(p, e);
      await p.click(`[data-up=${e}]`);
      const A = new Set(await p.evaluate(x => ancOf(x), e));
      const hid = await p.evaluate(() => [...document.querySelectorAll('#stage .p.hid')].map(b => b.dataset.id));
      // Irmãos dos ascendentes ligados só por "sibl" (sem pais na árvore) ficam escondidos.
      for (const [a, b] of TREE.sibl) if (A.has(a) !== A.has(b)) { const o = A.has(a) ? b : a; if (o === e) continue; n++; assert.ok(hid.includes(o), o + ' escondido'); }
      await p.click(`[data-up=${e}]`);
    }
    assert.ok(n > 0, 'há irmãos de ascendentes ligados só por sibl');
    assert.equal(await p.locator('#stage .p.hid').count(), 0);
  });

  test('com ascendentes e descendentes escondidos fica só o quadrado com Expandir, que repõe os dois', async () => {
    await card(p, 'ana');
    await p.click('[data-up=ana]');
    await p.click('[data-col=ana]');
    const box = p.locator('#stage .p[data-id=ana]');
    assert.ok(await box.evaluate(b => b.classList.contains('col') && !b.classList.contains('hid')));
    assert.match(await box.innerText(), /Expandir/);
    await box.click({ force: true });
    assert.equal(await p.locator('#stage .p.hid').count(), 0);
    assert.match(await p.locator('#info').innerText(), /Esconder ascendentes/);
  });

  test('tab Mapas: mapa de Portugal com zonas e mapas das zonas com mais de 5 pessoas', async () => {
    await p.click('#t-map');
    const pins = await p.locator('#maps .map:first-of-type .pin').count();
    assert.ok(pins > 0, 'há zonas no mapa de Portugal');
    const zonas = await p.locator('#maps .map-z').count();
    assert.equal(zonas, await p.locator('#maps g.pin[data-zone]').count(), 'um mapa por zona com mais de 5 pessoas');
    assert.ok((await p.locator('#maps .map-z .pin').count()) >= zonas);
    await p.click('#t-arvore');
  });

  test('tab Mapas: filtro só com ascendentes e descendentes diretos de uma pessoa', async () => {
    await p.click('#t-map');
    const n = async () => p.evaluate(() => [...document.querySelectorAll('#maps .map:first-of-type g.pin text')].reduce((a, t) => a + Number(t.textContent), 0));
    const all = await n();
    await p.selectOption('#mapw', 'l');
    await p.selectOption('#mapp', 'man');
    const line = await n();
    assert.ok(line > 0 && line < all, `linha direta (${line}) menor que todas (${all})`);
    await p.selectOption('#mapw', '');
    assert.equal(await n(), all);
    await p.click('#t-arvore');
  });

  test('a pesquisa encontra e mostra uma pessoa escondida', async () => {
    await card(p, 'bea');
    await p.click('[data-col=bea]');
    await p.fill('#q', 'Duarte');
    await p.keyboard.press('Enter');
    await p.waitForTimeout(200);
    assert.equal(await p.locator('#stage .p.hid').count(), 0);
  });
});

describe('linha do tempo e referências na ficha', () => {
  test('carregar num nome abre a ficha ao lado, sem sair da linha do tempo', async () => {
    const p = await open(null, pathToFileURL(path.join(ROOT, 'dist/preview.html')).href, { width: 1400, height: 900 });
    await p.click('#t-tl');
    const btn = p.locator('#tl [data-go=hug]').first();
    await btn.scrollIntoViewIfNeeded();
    const y = await p.evaluate(() => scrollY);
    await btn.click();
    assert.ok(await p.locator('#p-tl').isVisible(), 'saiu da linha do tempo');
    assert.equal(await p.evaluate(() => scrollY), y, 'a página mexeu');
    assert.match(await p.locator('#tlinfo h2').innerText(), /Hugo Valente Pinto Lobo/);
    const card = await p.locator('#tlinfo').boundingBox(), name = await btn.boundingBox();
    assert.ok(card.x > name.x + name.width, 'a ficha devia estar à direita');
    // referência no texto: "Casado com a Marta"
    await p.click('#tlinfo [data-ref=marta]');
    assert.match(await p.locator('#tlinfo h2').innerText(), /Marta/);
    assert.ok(await p.locator('#p-tl').isVisible());
    await p.click('#tlinfo [data-go]');
    assert.ok(await p.locator('#p-arvore').isVisible(), '"Ver na árvore" devia abrir a árvore');
    assert.equal(await p.locator('#stage .p.sel').getAttribute('data-id'), 'marta');
    await done(p);
  });

  test('em ecrãs estreitos a ficha fica em cima, sem tapar o nome', async () => {
    const p = await open(null, pathToFileURL(path.join(ROOT, 'dist/preview.html')).href, { width: 390, height: 844 });
    await p.click('#t-tl');
    assert.ok(!(await p.locator('#tlinfo').isVisible()), 'sem ficha, não ocupa espaço');
    const btn = p.locator('#tl [data-go]').nth(30);
    await btn.scrollIntoViewIfNeeded();
    await btn.click();
    await p.waitForTimeout(100);
    const card = await p.locator('#tlinfo').boundingBox(), name = await btn.boundingBox();
    assert.ok(card.y >= 0 && card.y < 5, 'a ficha devia estar no topo');
    assert.ok(name.y >= card.y + card.height, 'a ficha tapa o nome');
    await p.click('#tlinfo [data-tlx]');
    assert.ok(!(await p.locator('#tlinfo').isVisible()));
    await done(p);
  });

  test('na árvore, nomes nas notas e nos pais/filhos abrem a ficha dessa pessoa', async () => {
    const p = await open(null, pathToFileURL(path.join(ROOT, 'dist/preview.html')).href, { width: 1400, height: 900 });
    await card(p, 'hug');
    await p.click('#info [data-ref=marta]');
    assert.match(await p.locator('#info h2').innerText(), /Marta/);
    await p.click('#info dd [data-ref=luis]');
    assert.match(await p.locator('#info h2').innerText(), /Luís/);
    // nome curto ambíguo não vira ligação: na Helena, "mãe do Tiago e da Inês" (o Tiago não é o marido)
    await card(p, 'hel');
    assert.equal(await p.locator('#info p [data-ref=tia]').count(), 0);
    await done(p);
  });
});

describe('com login', () => {
  test('cada pessoa abre centrada em si', async () => {
    for (const [email, id] of [['luis@example.test', 'luis'], ['marta@example.test', 'marta'], ['nuno@example.test', 'nuno']]) {
      const p = await open(email);
      assert.equal(await p.locator('#egoSel').inputValue(), id, email);
      await done(p);
    }
  });

  test('administrador: separador Configurações, moradas, emails e profissões', async () => {
    const p = await open(ADMIN);
    assert.ok((await tabs(p)).includes('Configurações'));
    const t = await card(p, 'ana');
    assert.equal(field(t, 'Morada'), FIXTURE.moradas.ana);
    assert.equal(field(t, 'Profissão'), FIXTURE.profissoes.ana);
    assert.ok(t.includes('admin@example.test'));
    await p.click('#info [data-ed]');
    assert.equal(await p.locator('#edf [name=pf]').count(), 1);
    await p.keyboard.press('Escape');
    await p.getByRole('tab', { name: 'Configurações' }).click();
    await p.waitForSelector('#adm tbody tr');
    assert.equal(await p.locator('#adm tbody tr').count(), new Set([...FIXTURE.comAcesso, ...Object.keys(ctx.DATA.json('acl'))]).size);
    // Título do site: muda já na página e fica guardado; vazio volta ao de origem
    const orig = await p.locator('header h1').innerText();
    await p.fill('#cfgTi', 'Família de Teste');
    await p.click('#cfgT button');
    await p.waitForFunction(() => document.getElementById('cfgTs').textContent === 'Guardado.');
    assert.equal(await p.locator('header h1').innerText(), 'Família de Teste');
    assert.equal(await p.title(), 'Família de Teste');
    await p.reload(); await p.waitForSelector('#stage .p');
    assert.equal(await p.locator('header h1').innerText(), 'Família de Teste');
    await p.getByRole('tab', { name: 'Configurações' }).click();
    await p.fill('#cfgTi', '');
    await p.click('#cfgT button');
    await p.waitForFunction(() => document.getElementById('cfgTs').textContent === 'Guardado.');
    assert.equal(await p.locator('header h1').innerText(), orig);
    await done(p);
  });

  test('utilizador normal: sem Configurações, moradas nem profissões', async () => {
    const p = await open(USER);
    assert.ok(!(await tabs(p)).includes('Configurações'));
    const t = await card(p, 'ana');
    assert.equal(field(t, 'Morada'), null);
    assert.equal(field(t, 'Profissão'), null);
    await p.click('#info [data-ed]');
    assert.equal(await p.locator('#edf [name=pf]').count(), 0);
    await done(p);
  });

  test('editar pela página', async () => {
    const p = await open(USER);
    await card(p, 'nuno');
    await p.click('#info [data-ed]');
    await p.fill('#edf [name=pl]', 'Estremoz');
    await p.click('#edf button[type=submit]');
    await p.waitForTimeout(300);
    assert.equal(ctx.DB.tree().people.find(x => x.id === 'nuno').pl, 'Estremoz');
    await p.reload();
    assert.equal(field(await card(p, 'nuno'), 'Local'), 'Estremoz');
    await done(p);
  });

  test('adicionar e remover uma pessoa pela página, para toda a família', async () => {
    const p = await open(USER), n = await p.locator('#stage .p').count();
    await card(p, 'nuno');
    await p.click('#info [data-le=child]');
    await p.fill('#lf [name=n]', 'Filho Pela Página');
    await p.selectOption('#lf [name=g]', 'm');
    await p.click('#lf button[type=submit]');
    await p.waitForFunction(x => document.querySelectorAll('#stage .p').length === x, n + 1);
    const kid = ctx.DB.tree().people.find(x => x.n === 'Filho Pela Página').id;
    await card(p, kid);
    await p.click('#info [data-le=del]');
    await p.waitForFunction(x => document.querySelectorAll('#stage .p').length === x, n);
    await done(p);
  });

  test('o administrador limpa a árvore e repõe o exemplo', async () => {
    const p = await open(ADMIN), n = await p.locator('#stage .p').count();
    await p.click('#t-adm');
    await p.click('#adBlank');
    await p.waitForFunction(() => document.querySelectorAll('#stage .p').length === 2);
    await p.click('#t-adm');
    await p.click('#adExample');
    await p.waitForFunction(() => document.querySelectorAll('#stage .p').length > 2);
    assert.ok(await p.locator('#stage .p').count() >= n - 1);
    await done(p);
  });

  test('partilhar um ramo: a página do link mostra só essas pessoas', async () => {
    const p = await open(USER);
    await card(p, 'ana');
    await p.click('#info [data-sh]');
    assert.deepEqual(await p.locator('#shf select[name=ttl] option').allInnerTexts(), ['1 hora', '8 horas', '24 horas', '7 dias']);
    const count = async () => Number((await p.locator('#shn').innerText()).match(/\d+/)[0]);
    const down = await count();
    await p.check('input[name=dir][value=cima]');
    assert.ok((await count()) > down);
    await p.check('input[name=dir][value=baixo]');
    assert.equal(await count(), down);
    await p.selectOption('#shf select[name=ttl]', '8');
    await p.click('#shf button[type=submit]');
    const link = await p.inputValue('#shu');
    assert.match(link, /\/p\/[0-9a-f]{32}$/);
    await done(p);

    const q = await open(null, link.replace(/^https?:\/\/[^/]+/, ''));
    assert.equal(await q.locator('#stage .p').count(), down);
    assert.ok(!(await tabs(q)).includes('Configurações'));
    await done(q);
  });

  test('ramos fechados pelo administrador começam fechados para essa pessoa', async () => {
    const p = await open(ADMIN);
    await p.click('#t-adm');
    await p.locator('[data-fe="silvia@example.test"]').click();
    await p.check('#fef input[value=bea]');
    await p.click('#fef button[type=submit]');
    await p.waitForTimeout(300);
    assert.match(await p.locator('[data-fe="silvia@example.test"]').innerText(), /Beatriz/);
    await done(p);

    const q = await open('silvia@example.test');
    assert.deepEqual(await q.locator('#stage .p.col').evaluateAll(l => l.map(b => b.dataset.id)), ['bea']);
    await q.locator('#stage .p[data-id=bea]').click();
    await q.reload();
    await q.waitForSelector('#stage .p');
    assert.equal(await q.locator('#stage .p.col').count(), 0, 'o que a pessoa abriu fica aberto na sessão');
    await done(q);
  });
});

describe('desenho novo: Foco, barra de pessoas e pesquisa', () => {
  const local = (viewport = { width: 1500, height: 950 }) => open(null, pathToFileURL(path.join(ROOT, 'dist/preview.html')).href, viewport, 'foco');
  const me = p => p.locator('#foco .fc-me');

  test('abre em Foco e um toque num familiar passa-o para o centro', async () => {
    const p = await local();
    assert.ok(await p.locator('#foco').isVisible());
    assert.ok(!(await p.locator('#stage').isVisible()));
    await p.click('#ppl [data-pp=car]');
    assert.equal(await me(p).getAttribute('data-foc'), 'car');
    await p.click('#foco .fup [data-foc=man]');
    assert.equal(await me(p).getAttribute('data-foc'), 'man');
    assert.match(await p.locator('#info h2').innerText(), /Manuel/);
    await done(p);
  });

  test('adicionar um filho pela vista Foco', async () => {
    const p = await local();
    await p.click('#ppl [data-pp=nuno]');
    await p.click('#foco .fdown [data-le=child]');
    await p.fill('#lf [name=n]', 'Criança Nova');
    await p.click('#lf button[type=submit]');
    await p.waitForFunction(() => document.querySelector('#foco .fc-me')?.textContent.includes('Criança Nova'));
    await done(p);
  });

  test('barra de pessoas: filtra por nome, sem acentos', async () => {
    const p = await local();
    await p.fill('#ppq', 'silvia');
    assert.equal(await p.locator('#ppl li').count(), 1);
    await done(p);
  });

  test('pesquisa: ligações preenchidas e anotações que ficam no browser', async () => {
    const p = await local();
    await p.click('#ppl [data-pp=man]');
    await p.click('#sPsq');
    const href = await p.locator('#psq .src').first().getAttribute('href');
    assert.match(href, /familysearch\.org\/search\/record\/results\?q\.givenName=Manuel/);
    assert.match(href, /birthLikeDate\.from=1926/);
    await p.fill('#plf [name=src]', 'Digitarq');
    await p.fill('#plf [name=txt]', '<img src=x onerror=alert(1)>');
    await p.click('#plf button[type=submit]');
    await p.waitForSelector('.plog li');
    assert.equal(await p.locator('.plog img').count(), 0);
    await p.reload();
    await p.waitForSelector('#ppl li');
    await p.click('#ppl [data-pp=man]');
    await p.waitForSelector('.plog li');
    await p.click('.plog [data-del]');
    await p.waitForFunction(() => !document.querySelector('.plog li'));
    await done(p);
  });

  test('modo fechado: a anotação fica no servidor', async () => {
    const p = await open(USER, '/', { width: 1500, height: 950 }, 'foco');
    await p.click('#ppl [data-pp=man]');
    await p.click('#sPsq');
    await p.fill('#plf [name=src]', 'FamilySearch');
    await p.click('#plf button[type=submit]');
    await p.waitForSelector('.plog li');
    assert.equal(ctx.DATA.json('pesq:man')[0].src, 'FamilySearch');
    await done(p);
  });

  test('no telemóvel: lista de pessoas em ecrã cheio e nada transborda de lado', async () => {
    const p = await local({ width: 390, height: 844 });
    assert.ok(!(await p.locator('#pp').isVisible()));
    await p.click('#ppopen');
    await p.click('#ppl [data-pp=car]');
    assert.ok(!(await p.locator('#pp').isVisible()));
    assert.equal(await me(p).getAttribute('data-foc'), 'car');
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await done(p);
  });
});
