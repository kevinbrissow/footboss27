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
  numero: number;
  /** Valor de mercado em R$. */
  valor: number;
  /** Salário mensal em R$. */
  salario: number;
  contratoAte: number; // ano
  /** Rodadas restantes de lesão (0 = apto). */
  lesao: number;
  /** Rodadas restantes de suspensão (0 = apto). */
  suspensao: number;
  amarelos: number;
}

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
  /** Caixa em R$. */
  caixa: number;
}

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
}

export type TipoEvento = 'gol' | 'amarelo' | 'vermelho' | 'lesao';

export interface EventoPartida {
  minuto: number;
  tipo: TipoEvento;
  clubeId: string;
  jogadorId: string;
}

export interface Partida {
  id: string;
  campeonatoId: string;
  rodada: number;
  mandanteId: string;
  visitanteId: string;
  golsMandante: number | null;
  golsVisitante: number | null;
  publico: number | null;
  eventos: EventoPartida[];
}

export type Formacao = '4-4-2' | '4-3-3' | '3-5-2' | '4-2-3-1' | '5-3-2';

export interface Escalacao {
  formacao: Formacao;
  /** 11 ids de jogadores. */
  titulares: string[];
}

/** Banco de dados inicial: o que é carregado ao começar um jogo novo. */
export interface BancoDeDados {
  ano: number;
  clubes: Clube[];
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
  clubeUsuarioId: string;
  nomeTecnico: string;
  clubes: Record<string, Clube>;
  jogadores: Record<string, Jogador>;
  campeonatos: Campeonato[];
  partidas: Partida[];
  escalacoes: Record<string, Escalacao>;
  /** Campeões das temporadas anteriores. */
  historico: { ano: number; campeonatoId: string; campeaoId: string }[];
}
