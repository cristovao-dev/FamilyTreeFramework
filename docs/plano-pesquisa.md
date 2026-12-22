# Plano de pesquisa com fontes gratuitas online

Objetivo: completar a árvore (datas, terras, pais, profissões, notícias) usando só
fontes gratuitas que se consultam online. Segue as regras do `AGENTS.md`: cada
afirmação com fonte, um achado por commit, e nada de dados pessoais de vivos no
`tree.json`.

## Fontes e para que servem

| Fonte | O que tem | Serve para |
|---|---|---|
| FamilySearch (índices, imagens e árvore) | Registos paroquiais e civis portugueses indexados; processos de dispensa; cartões de imigração do Brasil | Batismos, casamentos e óbitos até cerca de 1925; emigrantes |
| Digitarq (arquivos distritais) | Livros paroquiais e civis digitalizados, índices de batismos, passaportes | Ler os assentos e confirmar o que o índice diz |
| Arquivo da Universidade de Coimbra | Registos paroquiais e civis do distrito de Coimbra | Os ramos desse distrito |
| Arquivo Histórico Militar | Fichas do Corpo Expedicionário Português (1914–1918) | Homens nascidos entre cerca de 1885 e 1898: profissão, terra, pais, altura |
| Diário da República Eletrónico (dre.pt) | Diário do Governo e Diário da República | Nomeações, louvores, condecorações e licenças |
| Hemeroteca Digital e Biblioteca Nacional Digital | Jornais, revistas e anuários comerciais antigos | Notícias, necrologias, lojas e negócios |
| Necrologias de agências funerárias e jornais online | Avisos de óbito recentes | Óbitos depois de cerca de 2005: naturalidade, cônjuge, funeral |
| Geneall, Geni, árvores públicas | Árvores de outras pessoas | Só pistas, a confirmar nos registos |
| Redes sociais públicas | Perfis | Só para quem nasceu a partir de 1950 |

Limite importante: os nascimentos com menos de 100 anos não estão públicos. Para
essas pessoas, a informação vem dos registos dos irmãos mais velhos, dos pais, dos
filhos (que nomeiam os avós) ou dos óbitos e casamentos já públicos.

## Fase 1 — Os avós

Os nascimentos dos avós costumam já ter mais de 100 anos, e cada assento dá os
bisavós.

1. FamilySearch: pesquisar o nome completo e o ano de nascimento de cada avó e
   avô, no distrito onde nasceu (registo civil e paroquial). Tentar também com os
   nomes próprios dos pais, quando a família os sabe.
2. Se aparecer o índice, abrir o livro no arquivo distrital (ou a imagem no
   FamilySearch) e ler o assento: pais com apelidos, avós, lugar, averbamentos.
3. Com os nomes dos bisavós, procurar o casamento deles e os batismos de ambos.
4. Necrologias: para avós que morreram depois de cerca de 2005.

## Fase 2 — Bisavós e mais acima

1. Casamentos dos bisavós (dão os pais dos noivos e a naturalidade).
2. Batismos dos irmãos dos avós nascidos antes do limite dos 100 anos.
3. Processos de dispensa matrimonial, quando houver casamentos entre primos.
4. Homens nascidos entre cerca de 1885 e 1898: Arquivo Histórico Militar.

## Fase 3 — Profissões e notícias (todas as gerações)

1. Profissões: tirar de cada assento lido (os pais e as testemunhas têm o ofício)
   e pô-las em `ofi` com o ano. Para pessoas vivas, vão para `privado.json`.
2. Diário da República: nomes completos de quem trabalhou para o Estado ou câmaras.
3. Hemeroteca e Biblioteca Nacional Digital: nomes completos mais raros e negócios
   da família no Anuário Comercial.
4. Emigração: FamilySearch, "Brasil, Cartões de Imigração", e passaportes no digitarq.
5. Redes sociais e notícias recentes só para nascidos a partir de 1950, com
   identificação segura.

## Como registar

- Cada achado vai para o `tree.json` com a fonte em `src` (`[descrição, link https]`)
  e a dúvida, se houver, em `look`.
- Atualizar o `look` da pessoa: tirar o que ficou resolvido e escrever o passo seguinte.
- Quando uma fonte não tiver nada, escrever isso no `look` (fonte, anos e freguesia
  procurados), para ninguém repetir a mesma busca.
