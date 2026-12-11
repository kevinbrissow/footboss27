import { SETOR_DA_POSICAO, type Jogador, type Posicao, type Setor } from './tipos';

/**
 * Características: duas qualidades marcantes de cada jogador. Elas mexem no
 * jogo: quem finaliza bem marca mais, quem passa bem dá mais assistências,
 * quem tem resistência cansa menos, goleiro bom em pênalti defende mais.
 */
export type Caracteristica =
  | 'reflexo'
  | 'colocacao'
  | 'penalti'
  | 'saida'
  | 'desarme'
  | 'marcacao'
  | 'cabeceio'
  | 'velocidade'
  | 'cruzamento'
  | 'passe'
  | 'armacao'
  | 'resistencia'
  | 'drible'
  | 'finalizacao';

export const CARACTERISTICAS: Record<Caracteristica, { nome: string; sigla: string }> = {
  reflexo: { nome: 'Reflexo', sigla: 'Ref' },
  colocacao: { nome: 'Colocação', sigla: 'Col' },
  penalti: { nome: 'Defesa de pênalti', sigla: 'Pên' },
  saida: { nome: 'Saída do gol', sigla: 'Sai' },
  desarme: { nome: 'Desarme', sigla: 'Des' },
  marcacao: { nome: 'Marcação', sigla: 'Mar' },
  cabeceio: { nome: 'Cabeceio', sigla: 'Cab' },
  velocidade: { nome: 'Velocidade', sigla: 'Vel' },
  cruzamento: { nome: 'Cruzamento', sigla: 'Cru' },
  passe: { nome: 'Passe', sigla: 'Pas' },
  armacao: { nome: 'Armação', sigla: 'Arm' },
  resistencia: { nome: 'Resistência', sigla: 'Res' },
  drible: { nome: 'Drible', sigla: 'Dri' },
  finalizacao: { nome: 'Finalização', sigla: 'Fin' },
};

/** Características possíveis por posição, com peso de sorteio. */
const POR_POSICAO: Record<Posicao, [Caracteristica, number][]> = {
  GOL: [
    ['reflexo', 3],
    ['colocacao', 3],
    ['penalti', 2],
    ['saida', 2],
  ],
  ZAG: [
    ['desarme', 3],
    ['marcacao', 3],
    ['cabeceio', 3],
    ['velocidade', 1],
    ['passe', 1],
  ],
  LD: [
    ['marcacao', 2],
    ['velocidade', 3],
    ['cruzamento', 3],
    ['desarme', 2],
    ['resistencia', 2],
  ],
  LE: [
    ['marcacao', 2],
    ['velocidade', 3],
    ['cruzamento', 3],
    ['desarme', 2],
    ['resistencia', 2],
  ],
  VOL: [
    ['desarme', 3],
    ['marcacao', 3],
    ['passe', 2],
    ['resistencia', 2],
    ['cabeceio', 1],
  ],
  MC: [
    ['passe', 3],
    ['armacao', 2],
    ['resistencia', 2],
    ['desarme', 1],
    ['finalizacao', 1],
    ['drible', 1],
  ],
  MEI: [
    ['armacao', 3],
    ['passe', 3],
    ['drible', 2],
    ['finalizacao', 2],
    ['velocidade', 1],
  ],
  PE: [
    ['velocidade', 3],
    ['drible', 3],
    ['cruzamento', 2],
    ['finalizacao', 2],
    ['passe', 1],
  ],
  PD: [
    ['velocidade', 3],
    ['drible', 3],
    ['cruzamento', 2],
    ['finalizacao', 2],
    ['passe', 1],
  ],
  ATA: [
    ['finalizacao', 4],
    ['cabeceio', 3],
    ['velocidade', 2],
    ['drible', 2],
    ['resistencia', 1],
  ],
};

/** Hash estável de texto (para características de quem ainda não tem). */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Sorteia duas características para a posição (determinístico pela semente). */
export function sortearCaracteristicas(posicao: Posicao, semente: number): Caracteristica[] {
  const opcoes = [...POR_POSICAO[posicao]];
  const escolhidas: Caracteristica[] = [];
  let s = semente || 1;
  while (escolhidas.length < 2 && opcoes.length) {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    const total = opcoes.reduce((t, [, p]) => t + p, 0);
    let r = (s / 2 ** 32) * total;
    const i = opcoes.findIndex(([, p]) => (r -= p) < 0);
    escolhidas.push(opcoes[i]![0]);
    opcoes.splice(i, 1);
  }
  return escolhidas;
}

export function caracteristicasPadrao(j: Pick<Jogador, 'id' | 'nome' | 'posicao'>): Caracteristica[] {
  return sortearCaracteristicas(j.posicao, hash(`${j.nome}|${j.id}`));
}

export const tem = (j: Jogador, c: Caracteristica) => j.caracteristicas?.includes(c) ?? false;

/** Bônus de rendimento no setor pela característica que combina com a função. */
const UTEIS: Record<Setor, Caracteristica[]> = {
  GOL: ['reflexo', 'colocacao', 'saida'],
  DEF: ['desarme', 'marcacao', 'cabeceio'],
  MEI: ['passe', 'armacao', 'desarme', 'marcacao'],
  ATA: ['finalizacao', 'drible', 'velocidade', 'cabeceio'],
};
export function bonusCaracteristicas(j: Jogador, posicao: Posicao): number {
  const uteis = UTEIS[SETOR_DA_POSICAO[posicao]];
  return (j.caracteristicas ?? []).filter((c) => uteis.includes(c)).length * 1.2;
}

/** Bons de desarme e de marcação em campo (defesa e meio): cada um tira um pouco das chances do adversário. */
export const ehMarcador = (j: Jogador) => tem(j, 'desarme') || tem(j, 'marcacao');

/** Peso extra para marcar gol (finalizadores, cabeceadores, dribladores). */
export function pesoGol(j: Jogador): number {
  return (
    pesoEstrela(j) *
    (tem(j, 'finalizacao') ? 1.6 : 1) *
    (tem(j, 'cabeceio') ? 1.25 : 1) *
    (tem(j, 'drible') ? 1.15 : 1) *
    (tem(j, 'velocidade') ? 1.1 : 1)
  );
}

/** Peso extra para dar assistência. */
export function pesoAssistencia(j: Jogador): number {
  return (
    pesoEstrela(j) *
    (tem(j, 'passe') ? 1.5 : 1) *
    (tem(j, 'armacao') ? 1.6 : 1) *
    (tem(j, 'cruzamento') ? 1.8 : 1) *
    (tem(j, 'drible') ? 1.1 : 1)
  );
}

/** Potencial de craque (80 ou mais): estrela dourada. */
/** Estrela: jogador de força 80 ou mais. Rende acima da força e decide jogos. */
export const FORCA_ESTRELA = 80;
export const ehCraque = (j: Jogador) => j.forca >= FORCA_ESTRELA;

/** Astro internacional (nome de seleção ou de grandes ligas): estrela de outra cor. */
export const ehAstro = (j: Jogador) => !!j.astro;

/**
 * Bônus de estrela no rendimento: estrela (força 80+) +2, superestrela
 * (astro internacional) +3,5. Soma ao rendimento do setor em forcaDoTime.
 */
export const bonusEstrela = (j: Jogador) => (ehAstro(j) ? 3.5 : ehCraque(j) ? 2 : 0);
/** Estrelas aparecem mais na hora decisiva: mais gols e assistências. */
export const pesoEstrela = (j: Jogador) => (ehAstro(j) ? 1.45 : ehCraque(j) ? 1.25 : 1);
