# FamilyTreeFramework

[![Site de exemplo](https://img.shields.io/badge/site-GitHub%20Pages-2F7A55)](https://cristovao-dev.github.io/FamilyTreeFramework/)
[![License: Sustainable Use 1.0](https://img.shields.io/badge/license-Sustainable%20Use%201.0-8B5CF6)](LICENSE)
[![Donate](https://img.shields.io/badge/donate-%E2%99%A5-EC4899)](https://www.pedrovicente.pt/donate)

Uma árvore genealógica interativa, numa só página, para fazeres **fork** e
preencheres com a tua família — à mão ou com a ajuda de um agente de IA (Claude
Code, Codex, Copilot…), que pesquisa nos arquivos, lê registos antigos e vai
acrescentando pessoas com as fontes.

[![Demonstração: a árvore, a ficha de uma pessoa, "Ver como", linha do tempo, mapas, aniversários e o trabalho com IA](docs/media/demo.gif)](docs/media/demo.mp4)

*Demonstração com a família fictícia de exemplo. [Ver o vídeo com som (MP4)](docs/media/demo.mp4). Feita com [/brag](https://github.com/latent-spaces/brag).*

O repositório vem com uma **árvore de exemplo** (a família fictícia da Ana e do
Rui). Todas as pessoas, datas e notas do exemplo são inventadas.

## O que faz

- **Árvore** dos dois lados da família, dos antepassados mais antigos aos filhos,
  com tios e primos. Parentescos calculados a partir de quem está a ver ("Ver como").
- **Fichas** com datas, lugares, batismo e padrinhos, ofícios, alcunhas, casamentos,
  irmãos, notas, fontes (com links para os registos) e "onde procurar a seguir".
- **Pesquisa** por nome, ramos que se fecham e abrem, link para cada vista.
- Vista **Foco**: uma pessoa ao centro, com pais, par, filhos e irmãos, e
  botões para acrescentar familiares. A árvore inteira e a lista continuam lá.
- **Barra de pessoas** com o que falta saber em cada uma.
- Painel **Pesquisa**: abre o FamilySearch, o Digitarq, jornais, necrologias e
  outras fontes já com o nome preenchido, e guarda um registo do que se viu (no
  modo aberto, só no browser; no modo fechado, no servidor, para quem pode editar).
- **Linha do tempo**, **Aniversários**, **Apelidos por ramo**, **Curiosidades**
  (nomes herdados dos avós, ofícios de antigamente, a vida mais longa…) e
  **Mapas** com os lugares de nascimento.
- **Continuar**: o que falta saber em cada pessoa, para orientar a pesquisa.
- **Exportar** um ramo para GEDCOM (FamilySearch, MyHeritage, Ancestry…) ou PDF.
- No modo fechado: **login**, edição no site, fotografias, links partilhados com
  validade, e permissões por pessoa (moradas, emails, profissões).

A página está em português (de Portugal), e as dicas de pesquisa são para registos
portugueses, mas o formato serve para qualquer família.

## Começar

1. **Cria o teu repositório a partir deste.**
   - Se a árvore vai ser **pública** (modo aberto), podes fazer *Fork*.
   - Se vai ter dados que não queres públicos, usa **Use this template → Create a
     new repository → Private** (um fork de um repositório público é sempre público).
2. Instala as dependências (precisa de Node 22):

   ```sh
   npm install
   npx playwright install chromium   # só para os testes com browser
   npm test
   ```

3. Abre a árvore sem servidor: `npm run build` e depois `dist/preview.html` no browser.

### Começar uma árvore nova

Tudo o que se vê está em `src/data/tree.json`:

- `config`: o título, a descrição, o nome do ficheiro exportado, as pessoas do
  menu "Ver como" (`egos`: as duas primeiras são o casal central) e os nomes dos
  dois lados (`lados`, `ramos`).
- `people`: as pessoas (campos mais abaixo). O casal central fica na linha `r: 5`,
  um à esquerda da coluna 4 (`s: "p"`) e o outro à direita (`s: "m"`).
- `couples`: `[pai, mãe, [filhos]]`; `cas` e `casn`: datas e notas dos casamentos;
  `jump`: atalhos do menu "Ir para".

Para limpar tudo e começar do casal central em branco, corre `npm run
template:clear` (substitui `tree.json` e `privado.json` pelos modelos de
`src/data/templates/`; faz commit antes). `npm run template:example` volta à
família de exemplo.

O mais fácil é pedir a um agente de IA (ver a secção seguinte): "Apaga a família
de exemplo e começa a minha árvore: eu sou a Joana Silva, nasci em 1990 em Braga,
os meus pais são…".

## Usar com IA

O ficheiro [`AGENTS.md`](AGENTS.md) tem as regras para agentes de IA: como
pesquisar, que fontes usar e por que ordem, como registar cada afirmação com a
fonte, o que nunca pôr na árvore (dados de pessoas vivas), como posicionar as
pessoas e como fazer commits pequenos, um achado de cada vez. O
[`docs/plano-pesquisa.md`](docs/plano-pesquisa.md) tem a estratégia por fases,
só com fontes gratuitas online.

Com o [Claude Code](https://claude.com/claude-code) (no terminal, no desktop ou na
web), abre o repositório e pede, por exemplo:

- "A minha avó chama-se Rosa Vaz Morais e nasceu a 2/05/1921.
  Acrescenta-a." — o agente acrescenta, marca como informação da família, faz o
  commit e pergunta se queres que procure os registos.
- "Procura o batismo do meu bisavô no FamilySearch e no digitarq."
- "Procura a necrologia da minha avó, que morreu em 2019."
- "Lê esta fotografia de um assento de 1880 e diz-me quem são os pais e os avós."
- "Faz merge e deploy."

Outros agentes (Codex, Copilot, Cursor…) também leem o `AGENTS.md`.

Dicas:

- Dá à IA o que a família sabe (nomes, datas, terras, alcunhas): é o ponto de
  partida mais seguro, e o agente regista-o como "informação da família".
- Pede sempre a fonte: cada afirmação vinda de um registo fica com o link em `src`.
- Em Portugal, só dá para pesquisar no FamilySearch online pessoas nascidas antes
  de 1910 (registos paroquiais). Para quem nasceu depois, a certidão tem de se
  pedir no registo civil (numa Conservatória ou no
  [Civil Online](https://civil.justica.gov.pt)).
- Para o agente pesquisar no [FamilySearch](https://www.familysearch.org/), no
  [digitarq](https://digitarq.arquivos.pt/) e no
  [Arquivo da Universidade de Coimbra](https://pesquisa.auc.uc.pt/), o mais fácil é
  dar-lhe acesso ao teu browser com um plugin, como o
  [Claude in Chrome](https://claude.com/claude-in-chrome): o FamilySearch precisa de sessão
  iniciada e estes sites costumam bloquear pedidos automáticos, por isso o agente
  usa o browser onde já entraste com a tua conta.
- Os testes (`npm test`) verificam os dados a cada alteração: datas, ligações,
  casais lado a lado, caixas sobrepostas, nenhum email na página.

## Publicar

Há dois modos. Escolhe um com a variável do repositório **`MODO`**
(*Settings → Secrets and variables → Actions → Variables*).

### Modo aberto: GitHub Pages (público, grátis)

A árvore fica num site público, só de leitura, sem login, edição nem partilha.
**Tudo o que está em `src/data/tree.json` fica público**: não ponhas datas de
nascimento nem outros dados de pessoas vivas que elas não queiram publicados.
`src/data/privado.json` nunca é publicado neste modo.

1. *Settings → Pages → Build and deployment → Source*: **GitHub Actions**.
2. *Settings → Secrets and variables → Actions → Variables*: cria `MODO` com o valor
   `aberto`.
3. Faz push para o `main` (ou corre o workflow **GitHub Pages** à mão). O site fica
   em `https://<o-teu-utilizador>.github.io/<repositório>/`.

O workflow [`.github/workflows/pages.yml`](.github/workflows/pages.yml) corre
`npm run build:pages`, que gera `dist/site/index.html` (a mesma página de
`dist/preview.html`, com os dados embutidos) e um `robots.txt` que pede aos
motores de busca para não indexarem. Serve em qualquer alojamento estático.

#### Entrada com código (opcional)

A página é publicada cifrada e um Worker pequeno ([`unlock/`](unlock/index.js))
só entrega a chave a quem escrever o código certo (no máximo 5 tentativas por
minuto).

1. Em [`unlock/wrangler.toml`](unlock/wrangler.toml), muda o domínio e `ORIGIN`.
2. `npx wrangler deploy --config unlock/wrangler.toml`
3. Segredos do Worker, cada um com `npx wrangler secret put <NOME> --config
   unlock/wrangler.toml`: `SITE_CODE`, `EDIT_CODE` e `PAGE_KEY` (32 bytes em
   base64: `openssl rand -base64 32`).
4. No GitHub: o mesmo `PAGE_KEY` como segredo e `UNLOCK_URL`
   (`https://<domínio-do-worker>/unlock`) como variável; volta a correr o
   workflow **GitHub Pages**.

Isto protege o site, não o repositório: se ele for público, o
`src/data/tree.json` continua legível no GitHub.

### Modo fechado: Cloudflare Workers com autenticação

A árvore fica num domínio teu, protegido pelo **Cloudflare Access** (só entram os
emails que autorizares). Tem edição no site (dados, adicionar e remover pessoas),
fotografias, links partilhados com validade e permissões por pessoa. A árvore
verdadeira fica no D1 da Cloudflare: o repositório só tem a de exemplo.

1. **Conta e domínio**: uma conta Cloudflare (o plano grátis chega) com um domínio
   teu.
2. **Base de dados e KV** (a árvore no D1; fotografias, permissões e links no KV):

   ```sh
   npx wrangler login
   npx wrangler d1 create familytree
   npx wrangler kv namespace create DATA
   ```

   Põe os dois `id` em `wrangler.toml` e cria a tabela:
   `npx wrangler d1 migrations apply DB --remote`.
3. **Cloudflare Access** (*Zero Trust → Access → Applications → Add → Self-hosted*):
   - Domínio: o da árvore (por exemplo `arvore.o-teu-dominio.pt`).
   - Política "Família": *Allow*, com os emails autorizados (entram com um código
     enviado por email).
   - Uma segunda aplicação para `arvore.o-teu-dominio.pt/p/*` com a política
     *Bypass* (são os links partilhados, que funcionam sem login).
   - Copia o *Application Audience (AUD) Tag* e o nome da equipa
     (`https://<equipa>.cloudflareaccess.com`).
4. **`wrangler.toml`**, em `[vars]`: `ORIGIN` (o endereço do site), `ACCESS_TEAM`
   e `ACCESS_AUD`.
5. **Administrador**: `npx wrangler secret put ADMIN_EMAIL`. Com este segredo, o
   `src/data/privado.json` é ignorado e não precisas de pôr emails no repositório.
   (Sem ele, vale o `privado.json`, com `admin`, `comAcesso`, `pessoas`, `moradas`
   e `profissoes`; nesse caso usa um repositório privado.)
6. **Domínio do Worker**: em *Workers & Pages → o teu Worker → Settings → Domains &
   Routes*, acrescenta o domínio (ou uma rota `arvore.o-teu-dominio.pt/*`).
7. **Publicar**:

   ```sh
   npm run typecheck && npm test
   npx wrangler deploy
   npx wrangler deployments list
   ```

   "No targets deployed" é normal quando o domínio está configurado no painel.

Quem entra pela primeira vez **só pode ver**. O administrador dá a cada pessoa a
permissão de editar ou de criar links em *Configurações → Acessos*, e em
*Configurações → Dados da árvore* exporta, importa, limpa ou repõe o exemplo.
Cada alteração guarda a versão anterior (ficam as últimas 200) e uma alteração
feita sobre uma versão antiga é recusada.

Para publicar automaticamente a cada push, cria a variável `MODO` = `fechado` e os
segredos `CLOUDFLARE_API_TOKEN` (permissão "Edit Cloudflare Workers") e
`CLOUDFLARE_ACCOUNT_ID`: o workflow [`deploy.yml`](.github/workflows/deploy.yml)
corre os testes e faz `wrangler deploy`.

Para dar acesso a um email novo: acrescenta-o à política do Access (sem
`ADMIN_EMAIL`, também a `comAcesso` e `pessoas` em `privado.json`). No site, o administrador tem o
separador **Acessos**, onde dá ou tira permissões e vê os links partilhados.

## Estrutura

| Caminho | O quê |
|---|---|
| `src/data/tree.json` | Os dados da árvore: `config`, `people`, `couples`, `sibl`, `cas`, `casn` e `jump`. **É aqui que se acrescentam pessoas.** Vai para o browser. |
| `src/data/privado.json` | Só no modo fechado: emails (`pessoas`, `comAcesso`, `admin`), `moradas` e `profissoes`. Fica no Worker: chega à página apenas o que as permissões de cada pessoa deixam. |
| `src/data/lugares.json`, `mapas.json` | Tab "Mapas": coordenadas e concelho de cada lugar de nascimento (`pl`), e os contornos de Portugal e dos concelhos. Gerados por `node scripts/mapas.mjs` (OpenStreetMap e Natural Earth), que só procura os lugares novos. |
| `src/page/` | A página (`index.html`, `style.css`, `app.js`). `scripts/build-page.mjs` junta-os em `dist/page.html` e `dist/preview.html`. |
| `src/worker/` | O Worker do modo fechado, em TypeScript, com [Hono](https://hono.dev): rotas, login do Cloudflare Access, permissões, KV. |
| `tests/` | Testes com `node:test` e Playwright: dados, Worker e browser. |
| `.github/workflows/` | `ci.yml` (testes), `pages.yml` (modo aberto), `deploy.yml` (modo fechado). |

### Campos de cada pessoa

Obrigatórios: `id`, `r` (geração: 5 = o casal central, 6 = os filhos, 0 = tetravós; as
gerações mais antigas usam números negativos, e a página acrescenta as linhas
sozinha), `x` (posição na linha), `s` (`p` um lado, `m` o outro lado, `k`
filhos do casal central) e `rel`. Com nome: `n` e `sh` (nome curto). `g` (`f`/`m`) indica o género;
sem `g`, conta como masculino. Sem nome, `ph` e `hint` mostram uma caixa por
preencher.

| Campo | O quê |
|---|---|
| `b`, `d` | Nascimento e falecimento (`AAAA-MM-DD`). `bd` para o aniversário sem ano; `ca`/`cy`/`cg` para um intervalo. |
| `alc` | Alcunha ("o Ferrador"). Aparece na ficha como "Conhecido por", na pesquisa, no GEDCOM e nas Curiosidades. |
| `pl` | Local de nascimento. |
| `bh` | Hora de nascimento (`HH:MM`), quando o registo a dá. |
| `bap`, `bapl` | Data (`AAAA-MM-DD`) e local do batismo. |
| `pad` | Padrinhos, como aparecem no registo (nome, estado, ofício, lugar). |
| `ofi` | Lista de ofícios segundo os registos, com o ano: `["jornaleiro (1860)", "proprietário (1881)"]`. É público; `pf` (profissão de pessoas vivas) continua em `privado.json`. |
| `res` | Lugar onde viveu. |
| `esc` | `true` se assinou um registo, `false` se o registo diz que não sabia escrever. |
| `ob` | Circunstâncias do óbito: hora, causa, sacramentos, testamento, sepultura. |
| `sib` | Irmãos (texto). |
| `ofil` | Filhos que não estão na árvore como caixas. |
| `note`, `tip` | Notas (apelidos e outras). |
| `look` | Lista de pistas para continuar a pesquisa ("Onde procurar"). |
| `src` | Fontes: lista de pares `[texto, link https]`. |
| `disp` | Casamentos com dispensa matrimonial (parentesco ou afinidade) que envolvem a pessoa ou os pais: lista de pares `[texto, link https]`, com o texto a começar pelo ano ("1847: …"). Aparecem na ficha em "Casamentos com dispensa" e juntos nas Curiosidades. |
| `soc` | Redes sociais: lista de pares `[rede, link https]`, como `["Facebook", "https://…"]`. Aparecem na ficha em "Redes sociais". |

`cas` e `casn` usam a chave `"id1|id2"`: `cas` tem a data do casamento e `casn`
um texto com o local, as idades e as testemunhas.

Nos textos (`note`, `tip`, `sib`, `ofil`, `pad`, `ob`, `look`, `casn`), os nomes de
pessoas da árvore viram links automaticamente. Um nome curto ("Maria") liga à
pessoa que cumpre a relação escrita antes dele ("avô da Maria", "filhos: Maria").
Quando isso não chega, escreve `[[id|texto]]`, por exemplo `[[hel|a avó materna]]`:
liga sempre a essa pessoa e mostra só o texto. Um id que não exista fica só texto
(um teste avisa). O GEDCOM e o PDF levam só o texto.

### Como a página é montada

`app.js` começa com `const TREE=/*TREE*/null` e tem outros marcadores
(`/*API*/false`, `/*SHARE*/null`, `/*WHO*/""`, `/*ME*/""`, `/*EDITS*/null`,
`/*PERM*/null`, `/*CONTACT*/null`, listados em `src/worker/markers.js`). O
Worker preenche-os todos numa só passagem. O build falha se algum faltar ou
aparecer repetido, ou se a página tiver um email.

Os blocos `<!--PRIV-->…<!--/PRIV-->` e `<!--ADM-->…<!--/ADM-->` são removidos
para quem não tem permissão e nas páginas partilhadas. Nos links partilhados
(`/p/<token>`) o Worker só envia as pessoas do link e as ligações entre elas.

Para ver a página sem Worker, corre `npm run build` e abre `dist/preview.html`
no browser: funciona em modo só de leitura, sem login, edição, partilha nem
moradas.

### Dados guardados na Cloudflare

A árvore e as versões anteriores ficam no D1 (tabela `tree`, ver `migrations/`).
No KV (`DATA`):

`edits` (profissões e fotografias), `foto:<id>`, `share:<token>`, `acl`
(permissões por email, incluindo `fechar` = ramos que começam fechados) e `log`.

## Desenvolver

```sh
npm install
npm test            # build + todos os testes (dados, Worker e browser)
npm run typecheck   # TypeScript
npm run dev         # modo fechado em http://localhost:8787 (wrangler dev)
npm run build       # dist/preview.html, para abrir no browser
npm run build:pages # dist/site/, para o modo aberto
```

## Licença

[Sustainable Use License](LICENSE) (fair-code): podes usar, alterar e partilhar o código
de graça, para uso pessoal, não comercial ou interno; não podes vendê-lo nem
oferecê-lo como serviço pago.
