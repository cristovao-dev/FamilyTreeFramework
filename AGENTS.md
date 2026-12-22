# AGENTS.md — regras para quem pesquisa e acrescenta pessoas à árvore

Este repositório guarda uma árvore genealógica. O formato dos dados está no
`README.md` (secção "Campos de cada pessoa"). Aqui ficam as regras de trabalho para
agentes de IA (Claude, Codex, Copilot…) e para pessoas que fazem pesquisa
genealógica e atualizam `src/data/tree.json`.

A árvore que vem com o repositório é um **exemplo fictício** (a família da Ana e do
Rui). Quando a pessoa que te pede ajuda começar a sua árvore, troca o exemplo pelos
dados dela (ver "Começar uma árvore nova" no README).

## Antes de começar

- Lê o `README.md` e a ficha atual das pessoas do ramo em que vais trabalhar
  (`note`, `look`, `src`). As pistas em `look` dizem o que ainda falta.
- Pode haver outras sessões a trabalhar noutros ramos ao mesmo tempo. Trabalha só
  no ramo que te pediram (por exemplo, só um dos lados, `s: "m"`) e atualiza o
  ramo local antes de cada push.
- `src/data/privado.json` tem dados pessoais (emails, moradas, profissões de
  vivos): nunca copies nada daí para `tree.json`, commits ou mensagens.
- Vê em que modo o site está publicado (README, "Publicar"): no **modo aberto**
  (GitHub Pages) tudo o que está em `tree.json` é público.

## Informação dada pela família

Muita informação chega de viva voz ("a avó chamava-se Rosa", "morreu a 9 de
maio de 2019, o funeral foi na terra dela"):

- Acrescenta-a logo, com o que a pessoa disse (datas em `b`/`d`, lugares em `pl`,
  funeral e sepultura em `ob`, irmãos em `sib`).
- Escreve na `note` "(informação da família, ainda sem registo)": não há link para
  pôr em `src`, e assim fica claro o que ainda tem de ser confirmado.
- Se a família corrigir alguma coisa (por exemplo, um irmão que afinal é mais novo),
  corrige em todas as fichas onde aparece e no plano de pesquisa.
- Depois de acrescentares, pergunta se quer que procures os registos (ver
  "Pessoas novas: perguntar se se pesquisa mais").

## Como pesquisar

1. **Parte sempre do que é certo** (registo civil recente, registo com os avós
   nomeados) e sobe uma geração de cada vez. Cada assento de nascimento, batismo,
   casamento ou óbito costuma dar os pais e, muitas vezes, os avós: usa-os para
   a geração seguinte.
2. **Vê a imagem do registo** sempre que puderes: os índices têm erros de leitura
   e de catalogação (freguesia ou data errada). Se o índice estiver errado,
   diz isso na descrição da fonte.
3. **Grafias variam** (Thereza/Teresa, Manoel/Manuel, Ignácio/Inácio, Luiz/Luís).
   Pesquisa todas e regista na `note` a grafia que aparece em cada registo.
4. **Homónimos:** quando houver duas pessoas com o mesmo nome, não as juntes sem
   prova (pais, cônjuge, lugar e datas a bater). Deixa a dúvida escrita em `look`
   e a ligação como "Ligação por confirmar" na `note`.
5. **O que não encontraste também se regista:** escreve em `look` a fonte, os anos e
   a freguesia que já viste sem resultado, para ninguém repetir a mesma busca.

## Fontes e como as usamos

Por ordem de preferência. O `docs/plano-pesquisa.md` tem a estratégia por fases.

### Registos (a base de tudo)

- **FamilySearch** (<https://www.familysearch.org/>, grátis, com conta): índices e imagens dos registos paroquiais e
  civis portugueses. Link `https://www.familysearch.org/ark:/61903/1:1:…` para o
  índice e `…/3:1:…` para a imagem.
  - Nos índices do registo civil, o assento do neto costuma ter os avós: é a forma
    mais rápida de subir uma geração. Nomes truncados (apelidos sem nome próprio)
    também contam — abre o registo e vê as outras pessoas citadas.
  - Nos índices de algumas coleções paroquiais o lugar vem errado (outra cidade ou
    distrito). Abre o registo, vê o número DGS em "Document Information" e
    procura-o no catálogo (`/search/catalog/results?q.filmNumber=00XXXXXXX`) para
    saber a freguesia certa.
  - Algumas imagens só abrem num centro FamilySearch: nesse caso usa o arquivo
    distrital (digitarq).
  - Os **processos de dispensa matrimonial** ("Processos Matrimoniais") trazem
    muitas vezes a árvore de parentesco desenhada: são ótimos para subir gerações.
  - A árvore partilhada (`/tree/person/details/ID`) pode já ter gerações acima:
    usa-a só como pista e confirma nos registos.
- **Digitarq** (<https://digitarq.arquivos.pt/>, grátis): livros paroquiais e civis dos
  arquivos distritais, digitalizados.
  - Várias paróquias têm uma série "Índice de Baptismos": cada ano tem os nomes por
    ordem alfabética, com os pais e o número do assento. É a forma mais rápida de
    achar um batismo; depois abre o livro desse ano e procura o número.
  - No visualizador, escolhe "Imagem" no filtro; se o número da página não mudar a
    imagem, carrega na seta seguinte.
  - Os batismos têm muitas vezes à margem o casamento e o óbito (averbamentos).
- **Arquivo da Universidade de Coimbra** (<https://pesquisa.auc.uc.pt/>): é o arquivo distrital de Coimbra, com
  catálogo próprio.
- **Civil Online** (`civilonline.mj.pt`, pago): certidões pedidas online. Nascimentos
  com menos de 100 anos só os pode pedir a família direta.
- Os registos de nascimento com menos de 100 anos não estão públicos: para essas
  pessoas, a informação vem dos registos dos irmãos mais velhos, dos pais, dos
  filhos (que nomeiam os avós) ou dos óbitos e casamentos já públicos.

### Profissões, vida e notícias

- **Arquivo Histórico Militar**: fichas do Corpo Expedicionário Português
  (1914–1918), com profissão, terra, pais e altura. Para homens nascidos entre
  cerca de 1885 e 1898.
- **Diário da República Eletrónico** (`dre.pt`): Diário do Governo e Diário da
  República, com pesquisa por texto (nomeações, louvores, licenças).
- **Hemeroteca Digital** (Lisboa) e **Biblioteca Nacional Digital**: jornais,
  revistas e anuários comerciais antigos (lojas e negócios por terra).
- **Necrologias** de agências funerárias e jornais (óbitos depois de cerca de 2005):
  dão a data de nascimento, a naturalidade, o cônjuge, o funeral e o cemitério.
  Pesquisa o nome completo entre aspas com a terra e o ano. Algumas agências têm
  uma verificação anti-robô nas listas: se não conseguires ler, diz isso e pede o
  link a quem te pediu.
- **Geneall, Geni, MyHeritage, Ancestry**: só como pista; confirma no registo.
- **Redes sociais** (só para nascidos a partir de 1950, ver abaixo).

### Mapas

- Quando acrescentares um lugar de nascimento (`pl`) que ainda não está em
  `src/data/lugares.json`, corre `node scripts/mapas.mjs` (atrás de um proxy:
  `NODE_USE_ENV_PROXY=1 node scripts/mapas.mjs`): procura as coordenadas e o
  concelho no OpenStreetMap e mostra o que achou. Confirma o concelho; se o lugar
  não for encontrado, acrescenta-o à mão em `lugares.json` (`lat`, `lon`,
  `concelho`, e `aprox` a dizer o que se usou). Lugares sem coordenadas não
  aparecem na tab "Mapas", mas não partem nada.

## O que acrescentar — toda a informação possível

Para cada pessoa nova ou atualizada, preenche tudo o que os registos derem:

- Nome completo como aparece (`n`), nome curto (`sh`), género (`g`).
- `b`/`d` (datas), `bh` (hora), `pl` (lugar de nascimento: lugar, freguesia, concelho),
  `bap`/`bapl`/`pad` (batismo e padrinhos), `res` (onde viveu), `ofi` (ofícios
  com o ano), `esc` (sabia ou não assinar), `ob` (circunstâncias do óbito).
- `sib` (irmãos) e `ofil` (filhos que não estão na árvore).
- Casamentos em `cas` (data) e `casn` (local, idades, testemunhas, dispensas).
- `alc` para **alcunhas** ("o Velho", "o Ferrador"…), sempre que um registo,
  notícia ou a família as mencione.
- `disp` para **casamentos com dispensa** (consanguinidade ou afinidade).
- **Curiosidades** na `note` ou `tip`: gémeos, viuvezes e segundos casamentos,
  ofícios invulgares, emigração (Brasil, França…), mortes em epidemias ou
  guerras, filhos expostos/ilegítimos tratados com respeito, mudanças de apelido,
  idades muito longas, ligações a figuras ou lugares conhecidos.
- `look`: o que falta e onde procurar a seguir (livro, freguesia, anos).
- `src`: **cada afirmação tem de ter fonte**, como par `[descrição, link https]`.
  Na descrição põe o tipo de registo, a pessoa, a freguesia e a data
  ("Batismo de Maria, filha de …, freguesia, 30/11/1726 — FamilySearch").
  A informação da família não tem link: fica escrita na `note`.
- Usa `[[id|texto]]` para ligar nomes nos textos quando a ligação automática
  não chega.

### Pessoas vivas, redes sociais e notícias

- **Redes sociais só para quem nasceu a partir de 1950** (`b` ≥ 1950, ou, sem data,
  quem pela geração seja claramente dessa altura ou mais novo).
- Só perfis públicos em que a identificação seja segura (nome, terra, família ou
  fotos a bater); em caso de dúvida, não ponhas. Vão em `soc` como
  `["Facebook", "https://…"]`.
- **Notícias:** notícias, entrevistas, obituários, prémios, teses ou referências
  publicadas sobre a pessoa vão em `src` com uma descrição ("Notícia: … — Jornal,
  2015"), e o que dizem numa curiosidade.
- Não ponhas em `tree.json` moradas, telefones, emails, números de identificação
  nem dados de saúde de pessoas vivas. Profissões de pessoas vivas vão para
  `privado.json` (`profissoes`), não para `ofi`.

### Pessoas novas: perguntar se se pesquisa mais

- **Sempre que acrescentares uma pessoa nova** (dada pela família ou encontrada num
  registo), pergunta no fim a quem te pediu se quer que pesquises mais sobre ela
  nas fontes acima. Diz em uma ou duas linhas o que cada fonte pode dar para essa
  pessoa (por exemplo: "nasceu há mais de 100 anos, o assento pode estar no
  FamilySearch ou no arquivo distrital"; "homem nascido por volta de 1890, pode
  ter ficha do Corpo Expedicionário"; "morreu em 2020, deve haver necrologia").
- Não comeces essa pesquisa sem resposta: acrescenta a pessoa, faz o commit e pergunta.
- Se a resposta for sim, segue o plano (registos primeiro, depois profissões e
  notícias) e regista em `look` o que procuraste e não encontraste.

## Posição na árvore

- `r` é a geração (5 = o casal central, 6 = filhos, 4 = pais, 3 = avós, 0 =
  tetravós; mais antigas com números negativos). Um filho fica sempre em `r` =
  `r` dos pais + 1.
- `x` é a coluna. Os pais de alguém ficam por cima dele, lado a lado, com no
  máximo uma coluna vazia entre os dois membros do casal (há um teste). Um lado da
  família fica à esquerda da coluna 4 (`s: "p"`) e o outro à direita (`s: "m"`);
  os filhos do casal central têm `s: "k"`.
- Evita sobrepor caixas da mesma linha (há um teste). Se não houver espaço para os
  pais de alguém, afasta para fora todo o ramo de cima desse lado.
- Os ids são curtos (`[a-z0-9_]`, até 16 caracteres) e únicos: confirma que o id
  novo não existe antes de o usar.
- `rel` diz a relação com o casal central ("Avô paterno", "Tia do Rui"…).
- Quando uma ligação é só provável, cria a pessoa na mesma, mas escreve "Ligação
  por confirmar" na `note` e o que falta em `look`.

## Commits e publicação

- **Faz um commit sempre que encontrares alguma coisa** (um registo, uma pessoa,
  um casamento, uma rede social, uma notícia). Commits pequenos, um achado por
  commit.
- Antes de cada commit corre `npm test` (pelo menos `node --test tests/data.test.mjs`).
  Não faças commit com testes a falhar.
- Mensagem a dizer o que foi encontrado, com o tipo de registo, o lugar e a data:
  - `Encontrado: batismo de Fulano, freguesia, 12/03/1901`
  - `Casamento de X e Y (cidade, 1925) e os pais de ambos`
  - `Óbito de Fulana, 9/05/2019 (dados da família)`
- Escreve o `tree.json` com a mesma formatação (JSON com 2 espaços,
  caracteres acentuados sem escapes, linha final), para os diffs ficarem limpos.
- Publicar: ver README. No modo aberto, o GitHub Actions publica no Pages a cada
  push para o `main`. No modo fechado, `npm run typecheck && npm test` e depois
  `npx wrangler deploy`; confirma com `npx wrangler deployments list`.
