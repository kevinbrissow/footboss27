/**
 * Modelo de domínio do jogo. Tudo aqui é dado puro e serializável (JSON),
 * para que o mesmo estado possa ser salvo localmente ou sincronizado com um
 * servidor no modo online.
 */

export type Posicao = 'GOL' | 'LD' | 'ZAG' | 'LE' | 'VOL' | 'MC' | 'MEI' | 'PE' | 'PD' | 'ATA';
export type Setor = 'GOL' | 'DEF' | 'MEI' | 'ATA';
export type PeDominante = 'D' | 'E' | 'A';

export const SETOR_DA_POSICAO: Record<Posicao, Setor> = {
  GOL: 'GOL',
  LD: 'DEF',
  ZAG: 'DEF',
  LE: 'DEF',
  VOL: 'MEI',
  MC: 'MEI',
  MEI: 'MEI',
  PE: 'ATA',
  PD: 'ATA',
  ATA: 'ATA',
};

export interface Jogador {
  id: string;
  nome: string;
  clubeId: string;
  posicao: Posicao;
  /** Posições secundárias em que rende bem. */
  posicoesSecundarias: Posicao[];
  nascimento: number; // ano
  nacionalidade: string;
  pe: PeDominante;
  /** Força geral, 1–99. */
  forca: number;
  /** Teto de evolução, 1–99. */
  potencial: number;
  /** Astro internacional: reconhecido fora do país (estrela de outra cor). */
  astro?: boolean;
  numero: number;
  /** Valor de mercado em R$. */
  valor: number;
  /** Salário mensal em R$. */
  salario: number;
  contratoAte: number; // ano
  /** Condição física, 0–100: cai em campo e volta entre as rodadas. */
  energia: number;
  /** Rodadas restantes de lesão (0 = apto). */
  lesao: number;
  /** Rodadas restantes de suspensão (0 = apto). */
  suspensao: number;
  amarelos: number;
  /** Duas qualidades marcantes (ver caracteristicas.ts). */
  caracteristicas: import('./caracteristicas').Caracteristica[];
  /** Colocado na lista de transferências pelo técnico. */
  aVenda?: boolean;
  /** Disponível para empréstimo (o técnico aceita ouvir pedidos). */
  aEmprestimo?: boolean;
  /** Emprestado: volta ao clube de origem no fim da temporada `ate`. */
  emprestimo?: { origemId: string; ate: number };
  /** Números da temporada e da carreira. */
  estatisticas: { temporada: Estatisticas; carreira: Estatisticas };
  /** Quando chegou ao clube atual por transferência (ano * 100 + data): fica ao menos um ano. */
  chegouEm?: number;
  /** Datas que ainda vai perder por motivo pessoal (licença concedida pelo técnico). */
  ausencia?: number;
}

export interface Estatisticas {
  jogos: number;
  gols: number;
  assistencias: number;
  amarelos: number;
  vermelhos: number;
  /** Soma das notas (média = somaNotas / jogos). */
  somaNotas: number;
}

export const estatisticasZeradas = (): Estatisticas => ({
  jogos: 0,
  gols: 0,
  assistencias: 0,
  amarelos: 0,
  vermelhos: 0,
  somaNotas: 0,
});

export interface Clube {
  id: string;
  nome: string;
  sigla: string;
  cidade: string;
  estadio: string;
  capacidade: number;
  /** Reputação 1–100: influencia geração de elenco, torcida e finanças. */
  reputacao: number;
  cores: [string, string];
  /** Nome feminino ("a Chapecoense"), para concordância nas notícias. */
  feminino?: boolean;
  /** Caixa em R$. */
  caixa: number;
  /** Nome do técnico atual. */
  tecnico: string;
  /** Desde quando o técnico está no cargo (marco = ano * 100 + rodada). */
  tecnicoDesde: number;
  /** Clubes rivais: vencer ou perder o clássico pesa mais para a torcida. */
  rivais?: string[];
  /** Confiança da torcida no técnico, 0–100. */
  torcida: number;
  /** Confiança da diretoria no técnico, 0–100. */
  diretoria: number;
  /** Preço do ingresso definido pelo técnico (ausente = preço padrão). */
  precoIngresso?: number;
  /** Ampliação do estádio em andamento. */
  obra?: { lugares: number; restantes: number };
  /** Camisas da temporada (1ª, 2ª e 3ª). Ausente = geradas a partir das cores. */
  uniformes?: [Uniforme, Uniforme, Uniforme];
  /** Ano em que o técnico lançou as camisas (uma vez por temporada). */
  uniformesAno?: number;
  /** Cota de TV anual equivalente à Série A (a de cada divisão sai dela). */
  cotaTvBase?: number;
  /** Patrocínio anual (soma dos espaços) equivalente à Série A. */
  patrocinioBase?: number;
  /** Ofertas e contratos de patrocínio da temporada (clubes dos técnicos humanos). */
  patrocinios?: import('./patrocinio').Patrocinio[];
}

export type PadraoCamisa = 'lisa' | 'listras' | 'faixa' | 'metade' | 'aros' | 'gola';

/** Uma camisa: desenho e duas cores (base e detalhe). */
export interface Uniforme {
  padrao: PadraoCamisa;
  cor1: string;
  cor2: string;
}

export type MotivoDemissao = 'diretoria' | 'torcida';

/** Técnico comandado por uma pessoa (pode haver vários no mesmo jogo). */
export interface Tecnico {
  nome: string;
  /** Clube atual (ou o último, enquanto desempregado). */
  clubeId: string;
  /** Preenchido enquanto está desempregado escolhendo um novo clube. */
  demissao: Demissao | null;
}

/** O técnico do usuário foi demitido e está escolhendo um novo clube. */
export interface Demissao {
  clubeId: string;
  motivo: MotivoDemissao;
  ano: number;
  rodada: number;
  /** Clubes que ofereceram o cargo. */
  propostas: string[];
}

/** Clube como vem do banco de dados inicial: o técnico é sorteado ao começar o jogo. */
export type ClubeBase = Omit<Clube, 'tecnico' | 'tecnicoDesde' | 'torcida' | 'diretoria'> &
  Partial<Pick<Clube, 'tecnico' | 'torcida' | 'diretoria'>>;

export interface Campeonato {
  id: string;
  nome: string;
  /** 1 = elite. Usado para acesso/rebaixamento. */
  nivel: number;
  clubeIds: string[];
  /** Quantos sobem para o nível acima. */
  acessos: number;
  /** Quantos caem para o nível abaixo. */
  rebaixamentos: number;
  /** Turno único (todos contra todos uma vez). Padrão: turno e returno. */
  turnoUnico?: boolean;
  /**
   * Fase final depois dos pontos corridos:
   * - 'playoff' (Série B): os primeiros sobem direto e 3º x 6º e 4º x 5º decidem as outras vagas em ida e volta;
   * - 'grupos' (Série C): os 8 primeiros formam 2 grupos de 4 (ida e volta); os 2 melhores de cada grupo sobem
   *   e os líderes fazem a final.
   */
  faseFinal?: 'playoff' | 'grupos';
}

/** Jogo da fase final de um campeonato (playoff de acesso, grupos ou final). */
export interface FaseFinalJogo {
  tipo: 'playoff' | 'grupo' | 'final';
  /** Playoff/final: índice do confronto e jogo (1 = ida, 2 = volta). Grupo: índice do grupo (0 ou 1). */
  chave: number;
  jogo?: 1 | 2;
}

export type TipoEvento = 'gol' | 'amarelo' | 'vermelho' | 'lesao' | 'substituicao';

export interface EventoPartida {
  minuto: number;
  tipo: TipoEvento;
  clubeId: string;
  /** Autor do gol, cartão ou lesão; na substituição, quem entra. */
  jogadorId: string;
  /** Substituição: quem sai. Gol: quem deu a assistência. */
  outroJogadorId?: string;
  /** Minutos de acréscimo (ex.: 45+2 → minuto 45, acrescimo 2). */
  acrescimo?: number;
  /** Cartão vermelho: por que o jogador foi expulso. */
  motivo?: MotivoExpulsao;
}

export type MotivoExpulsao = 'segundo-amarelo' | 'falta-dura' | 'ultimo-homem' | 'mao' | 'reclamacao' | 'cotovelada' | 'agressao';

export interface Partida {
  id: string;
  campeonatoId: string;
  /** Data no calendário da temporada (rodadas do campeonato e datas da copa intercaladas). */
  rodada: number;
  /** Rodada dentro do próprio campeonato (pontos corridos). Ausente = igual a `rodada`. */
  rodadaCamp?: number;
  /** Jogo de copa: índice da fase e se é ida (1) ou volta (2). */
  copa?: { fase: number; jogo: 1 | 2 };
  /** Disputa de pênaltis (mandante, visitante), quando houve. */
  penaltis?: [number, number];
  /** Números do jogo: mandante e visitante. */
  stats?: [import('./partida').EstatisticasJogo, import('./partida').EstatisticasJogo];
  mandanteId: string;
  visitanteId: string;
  golsMandante: number | null;
  golsVisitante: number | null;
  publico: number | null;
  eventos: EventoPartida[];
  /** Nota (0–10) de cada jogador que entrou em campo. */
  notas?: Record<string, number>;
  /** Jogo da fase final (playoff, grupos, final): não conta na tabela dos pontos corridos. */
  fase?: FaseFinalJogo;
}

export type TipoNoticia =
  | 'premio'
  | 'goleada'
  | 'virada'
  | 'hat-trick'
  | 'lideranca'
  | 'sequencia'
  | 'lesao'
  | 'artilharia'
  | 'tecnico'
  | 'contratacao'
  | 'titulo'
  | 'copa'
  | 'temporada'
  | 'novo-tecnico'
  | 'uniforme'
  | 'patrocinio'
  | 'acesso'
  | 'rebaixamento'
  | 'negociacao'
  | 'janela'
  /** Vazamentos e boatos: obras, camisas, sondagens de mercado. */
  | 'bastidores'
  /** Escândalos fora de campo (balada, briga no treino). */
  | 'escandalo';

export interface Noticia {
  id: number;
  ano: number;
  /** Rodada em que aconteceu (rodadas além da última = fim de temporada). */
  rodada: number;
  tipo: TipoNoticia;
  titulo: string;
  texto: string;
  /** Clubes envolvidos (o primeiro é o protagonista). */
  clubeIds: string[];
  campeonatoId?: string;
}

export type Formacao = '4-4-2' | '4-3-3' | '3-5-2' | '4-2-3-1' | '5-3-2';

export type Estilo = 'defensivo' | 'equilibrado' | 'ofensivo';
/** Intensidade da marcação: mais pesada desarma mais, mas leva mais cartão e cansa mais. */
export type Marcacao = 'leve' | 'normal' | 'pesada' | 'muito-pesada';
/** Por onde o time concentra os ataques. */
export type FocoAtaque = 'meio' | 'equilibrado' | 'laterais';
/** Estado do gramado no jogo. */
export type Gramado = 'bom' | 'medio' | 'ruim';

export interface Escalacao {
  formacao: Formacao;
  /** Postura do time: mais ataque ou mais defesa (padrão: equilibrado). */
  estilo?: Estilo;
  /** 11 ids de jogadores. */
  titulares: string[];
  /** Banco de reservas (até MAX_RESERVAS): só eles podem entrar no jogo. Ausente = montado automaticamente. */
  reservas?: string[];
  /** Camisa usada no jogo: 0 = 1ª, 1 = 2ª, 2 = 3ª. */
  camisa?: number;
  /** Posição de cada vaga, quando o técnico muda a do esquema (ex.: um MC vira MEI). Ausente = a do esquema. */
  posicoes?: Posicao[];
  /** Capitão e cobradores (ids de titulares). Ausentes = escolhidos automaticamente. */
  capitao?: string;
  cobradorFalta?: string;
  cobradorEscanteio?: string;
  /** Antigo: o pênalti agora é escolhido na hora, durante o jogo. */
  cobradorPenalti?: string;
  marcacao?: Marcacao;
  foco?: FocoAtaque;
  /** Posicionamento livre: a vaga do campinho (VAGAS_LIVRES) de cada titular. Ausente = a do esquema. */
  vagas?: string[];
}

/** Banco de dados inicial: o que é carregado ao começar um jogo novo. */
export interface BancoDeDados {
  ano: number;
  clubes: ClubeBase[];
  jogadores: Jogador[];
  campeonatos: Campeonato[];
}

export interface EstadoJogo {
  versao: number;
  ano: number;
  /** Próximo id sequencial para jogadores criados durante o jogo (base). */
  seqId: number;
  /** Próxima rodada a ser jogada (1-based). */
  rodadaAtual: number;
  /** Estado do gerador aleatório: garante reprodutibilidade. */
  rng: number;
  /** Técnicos humanos (1 ou mais jogadores). */
  tecnicos: Tecnico[];
  clubes: Record<string, Clube>;
  jogadores: Record<string, Jogador>;
  campeonatos: Campeonato[];
  partidas: Partida[];
  escalacoes: Record<string, Escalacao>;
  /** Campeões das temporadas anteriores. */
  historico: { ano: number; campeonatoId: string; campeaoId: string }[];
  /** Resumo de cada temporada encerrada (artilharia, assistências, time do ano, Bola de Ouro). */
  temporadas?: import('./historia').ResumoTemporada[];
  /** Títulos já comemorados na tela ("ano:campeonatoId"). */
  celebracoes?: string[];
  /** Feed de notícias (mais antigas primeiro, limitado às mais recentes). */
  noticias: Noticia[];
  seqNoticia: number;
  /** Central de mensagens de cada técnico humano. */
  mensagens: Mensagem[];
  seqMensagem: number;
  /** Copa (mata-mata) da temporada atual. */
  copa?: Copa;
  /** Extrato financeiro dos clubes dos técnicos humanos (temporada atual e anterior). */
  lancamentos?: import('./financas').Lancamento[];
  /** Categorias de base dos clubes humanos (fora do elenco principal). */
  juniores?: Record<string, Jogador[]>;
  /** Ranking de técnicos (humanos e da IA), pelo nome. */
  rankingTecnicos?: Record<string, import('./ranking').RegistroTecnico>;
}

export interface ConfrontoCopa {
  /** Time de melhor campanha/reputação (decide em casa). */
  a: string;
  /** Adversário; null = classificado direto (sem adversário). */
  b: string | null;
  partidas: string[];
  vencedorId?: string;
}

export interface FaseCopa {
  nome: string;
  idaEVolta: boolean;
  datas: number[];
  confrontos: ConfrontoCopa[];
}

export interface Copa {
  id: string;
  nome: string;
  fases: FaseCopa[];
  campeaoId?: string;
}

export interface Mensagem {
  id: number;
  ano: number;
  rodada: number;
  /** Índice do técnico (em `tecnicos`) que recebe. */
  tecnico: number;
  assunto: string;
  texto: string;
  lida: boolean;
  /** Proposta de outro clube por um jogador do técnico. */
  oferta?: {
    jogadorId: string;
    clubeId: string;
    /** Compra: valor da transferência. Empréstimo: taxa paga pelo empréstimo. */
    valor: number;
    validaAte: number;
    /** Padrão: compra. */
    tipo?: 'compra' | 'emprestimo';
    /** Já houve contraproposta nesta negociação. */
    contra?: boolean;
    /** Proposta de outro técnico humano (índice em `tecnicos`): ele recebe a resposta. */
    deTecnico?: number;
    /** Compra entre humanos: salário e anos de contrato oferecidos ao jogador. */
    salario?: number;
    anos?: number;
  };
  respondida?: 'aceita' | 'recusada' | 'multado' | 'perdoado' | 'contraproposta' | string;
  /** Acontecimento fora de campo que pede uma decisão do técnico. */
  evento?: { tipo: import('./eventos').TipoAcontecimento; jogadorId: string; opcoes: { id: string; nome: string }[] };
  /** Expulsão grave: o técnico decide se multa o jogador. */
  multa?: { jogadorId: string; valor: number };
  /** Outro clube quer o técnico (ele está indo bem). */
  convite?: { clubeId: string; validaAte: number };
}
