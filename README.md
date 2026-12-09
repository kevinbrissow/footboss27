# FootBoss

Manager de futebol brasileiro moderno, inspirado no Brasfoot, com foco em rodar
offline (navegador/desktop) e, em seguida, em **modo online**.

## Como rodar

```bash
npm install
npm run dev        # abre o jogo em http://localhost:5173
npm test           # testes do motor e dos dados
npm run build      # build de produção (apps/client/dist)
```

## Escudos

Coloque o escudo em `apps/client/src/assets/clubes/<id-do-clube>.webp` (ids em
`packages/data/src/clubes.ts`). Para padronizar uma imagem qualquer (remove fundo
liso, corta sobras e limita a 512×512):

```bash
tools/escudo.sh ~/Downloads/santa.png santa-cruz
CONTORNO=1 tools/escudo.sh escudo-escuro.png athletico-pr   # contorno branco para escudos escuros
```

Clube sem escudo aparece com um distintivo nas cores do clube e a sigla.

## Arquitetura

```
packages/
  engine/   Motor do jogo em TypeScript puro (sem React, sem banco, sem rede)
  data/     Base de clubes (Séries A, B e C) + geração do banco inicial
apps/
  client/   Interface React + Vite (navegador; depois empacotada no Electron)
```

**Por que assim:** o motor é o mesmo código no cliente e no servidor. O estado
do jogo (`EstadoJogo`) é JSON puro e todo o sorteio usa um gerador aleatório
com semente salvo no próprio estado, então a mesma rodada gera sempre o
mesmo resultado. No modo online, o servidor roda o mesmo motor e é a
fonte da verdade, e os clientes só enviam ações (escalação, transferências).

### Motor (`@footboss/engine`)

| Módulo | O que faz |
|---|---|
| `tipos.ts` | Modelo de domínio: `Clube`, `Jogador`, `Campeonato`, `Partida`, `EstadoJogo` |
| `rng.ts` | Gerador aleatório determinístico (mulberry32) com estado serializável |
| `calendario.ts` | Turno e returno pelo método do círculo, mando equilibrado (Berger), aceita nº ímpar de clubes |
| `escalacao.ts` | Formações, escalação automática, força do time por setor |
| `simulacao.ts` | Partida por distribuição de Poisson: gols, autores, cartões, lesões, público |
| `classificacao.ts` | Tabela com os critérios do Brasileirão e artilharia |
| `temporada.ts` | Novo jogo, jogar rodada, fim de temporada (acesso/rebaixamento, evolução, aposentadoria/base) |
| `salvar.ts` | Serialização versionada dos saves (com espaço para migrações) |

As funções de ação (`jogarRodada`, `encerrarTemporada`, `definirEscalacao`)
**não alteram** o estado recebido; elas devolvem um novo estado.

## O que mudou em relação à versão anterior (Electron + Prisma)

- **Dados não dependem mais de raspar o SofaScore** a cada "Iniciar". A versão
  anterior apagava o banco e fazia milhares de requisições (falha sem internet,
  pode ser bloqueada, e viola os termos de uso do site). Agora a base é local e
  editável. Elencos reais devem vir de um importador **offline** que gera JSON.
- **Sem Prisma/SQLite no runtime**: o caminho `file:./dev.db` não funcionaria no
  app empacotado, e o Prisma exige binários nativos por plataforma. Os saves agora são
  JSON (3 slots, como os botões 1/2/3 do menu original).
- **Bugs corrigidos do código antigo:**
  - Os handlers IPC não tinham `return`, então o front sempre recebia `undefined`.
  - `criarCalendario()` era executado no `import` do módulo, criando partidas ao abrir o app.
  - `preencherJogadoresZerados` aplicava o nível de cada time a *todos* os jogadores zerados do banco.
  - `global.d.ts` declarava `listarTecnico`, mas o preload expunha `listarTecnicos`.
  - Assets referenciados como `/src/assets/...` só funcionavam no servidor de dev.
  - O player de música estava duplicado em 3 telas.
- **Assets**: imagens convertidas para WebP (31 MB para 1 MB).
- **Músicas removidas**: as faixas de ABBA e Glass Animals são protegidas por direitos
  autorais e não podem ser distribuídas com o jogo. Use trilhas livres de royalties.

## Roteiro

1. **Desktop**: casca Electron (ou Tauri) carregando `apps/client/dist`, com saves em arquivo.
2. **Dados reais**: `tools/importar` → gera `packages/data/elencos-AAAA.json` (offline, uma vez por temporada).
3. **Gameplay**: transferências e propostas, contratos, finanças detalhadas, Copa do Brasil
   (mata-mata), estaduais, Libertadores, partida "ao vivo" minuto a minuto, moral e cansaço.
4. **Online** (`apps/server`): Node + WebSocket, ligas com amigos. Cada técnico controla um
   clube, a rodada roda quando todos dão "pronto" (ou por tempo limite), servidor autoritativo
   com o mesmo `@footboss/engine` e Postgres para contas e ligas.
