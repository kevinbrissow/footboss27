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

## Jogar online com amigos

Não precisa de servidor de jogo: quem cria a sala hospeda a partida no próprio navegador
e os amigos se conectam direto a ele (WebRTC, com o servidor público de sinalização do PeerJS).

1. Menu → **Jogar online com amigos** → digite seu nome → **Criar sala** (novo jogo ou um salvo).
2. Passe o código de 5 letras. Cada amigo abre o site, digita o nome e o código → **Entrar**.
3. Cada um escolhe o clube (ou, num jogo salvo, qual técnico é ele); o anfitrião clica **Começar**.
4. A rodada só começa quando todos confirmam a escalação. Na partida, cada um vê o próprio jogo em
   destaque e pode olhar os outros; intervalo, lesões, expulsões e alterações param o jogo para todos.
5. Propostas de compra ou empréstimo por jogadores de outro amigo chegam nas mensagens dele para aceitar ou recusar.

O anfitrião precisa deixar a aba aberta; o jogo fica salvo no slot dele. Quem cair pode voltar com o
mesmo código. Se alguém sumir, o anfitrião pode seguir sem esperar.

**Hospedagem (GitHub Pages):** o workflow `.github/workflows/pages.yml` publica o jogo a cada push na
`main`. No GitHub: Settings → Pages → Source: **GitHub Actions**. O link fica
`https://<usuario>.github.io/<repositorio>/`.

Para testar localmente sem internet: rode um servidor PeerJS (`npx peerjs --port 9000`) e abra
`http://localhost:5173/?peer=localhost:9000`.

**Como funciona:** toda ação que muda o jogo vira um comando (`apps/client/src/lib/comandos.ts`) que vai
ao anfitrião; ele numera e repassa a todos, e cada navegador aplica a mesma sequência com o mesmo
motor determinístico (`apps/client/src/online/rede.ts`). Quem entra recebe o jogo inteiro comprimido;
no fim de cada rodada um resumo (hash) confere se todos estão iguais e, se não, o anfitrião reenvia o jogo.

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
4. **Online**: já existe com salas entre amigos (anfitrião no navegador). Próximos passos: servidor
   dedicado (ligas que ficam no ar sem o anfitrião), contas e tempo limite por rodada.
