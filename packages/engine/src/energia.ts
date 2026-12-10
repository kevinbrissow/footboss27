import type { Estilo, Jogador, Posicao } from './tipos';

/**
 * Energia (condição física) de 0 a 100.
 * Cai a cada minuto em campo — mais rápido nos veteranos — e volta parcialmente
 * entre uma rodada e outra (os jovens se recuperam mais depressa).
 */
export const ENERGIA_CHEIA = 100;
/** Abaixo disso o jogador está esgotado. */
export const ENERGIA_ESGOTADO = 25;
/** Ao cruzar este nível o narrador avisa que o jogador está cansado. */
export const ENERGIA_CANSADO = 40;

export const idadeDe = (j: Jogador, ano: number) => ano - j.nascimento;

/** Quanto de energia o jogador gasta por minuto em campo. */
export function gastoPorMinuto(j: Jogador, ano: number, posicao: Posicao, estilo: Estilo = 'equilibrado'): number {
  const idade = idadeDe(j, ano);
  const base = idade <= 21 ? 0.18 : idade <= 25 ? 0.22 : idade <= 29 ? 0.26 : idade <= 32 ? 0.31 : idade <= 34 ? 0.37 : 0.44;
  const pos = posicao === 'GOL' ? 0.3 : ['LD', 'LE', 'PE', 'PD', 'MC'].includes(posicao) ? 1.1 : 1;
  const ritmo = estilo === 'ofensivo' ? 1.12 : estilo === 'defensivo' ? 0.92 : 1;
  const folego = j.caracteristicas?.includes('resistencia') ? 0.75 : 1;
  return base * pos * ritmo * folego;
}

/** Ritmo de recuperação pela idade (quanto maior, mais rápido o jogador se recupera). */
export function recuperacaoPorRodada(j: Jogador, ano: number): number {
  const idade = idadeDe(j, ano);
  return idade <= 23 ? 40 : idade <= 29 ? 34 : idade <= 32 ? 30 : idade <= 34 ? 26 : 23;
}

/**
 * Energia depois de `dias` de descanso, partindo de `fim` (como saiu do último
 * jogo). Recupera uma fração do que falta a cada dia — rápido no começo,
 * devagar perto do 100 —, e os jovens se recuperam mais depressa. Uma semana
 * devolve quase tudo; domingo → quarta (3 dias) não: quem joga duas vezes na
 * semana chega um pouco cansado.
 */
export function energiaAposDescanso(j: Jogador, ano: number, fim: number, dias: number): number {
  const ritmo = 0.3 * (recuperacaoPorRodada(j, ano) / 34);
  const falta = ENERGIA_CHEIA - Math.max(0, Math.min(ENERGIA_CHEIA, fim));
  return Math.round(ENERGIA_CHEIA - falta * Math.exp(-ritmo * Math.max(0, dias)));
}

/** Quanto do rendimento sobra com essa energia (1 = sem perda). */
export function fatorEnergia(energia: number): number {
  if (energia >= 80) return 1;
  return 0.55 + (0.45 * Math.max(0, energia)) / 80;
}

/**
 * Peso da energia na hora de escalar: além de render menos, quem está
 * cansado corre mais risco, então só joga se a diferença técnica compensar.
 */
export function fatorEscolha(energia: number): number {
  return fatorEnergia(energia) * (energia >= 60 ? 1 : 0.55 + (0.45 * Math.max(0, energia)) / 60);
}

export type NivelEnergia = 'alta' | 'media' | 'baixa' | 'esgotado';
export function nivelEnergia(energia: number): NivelEnergia {
  return energia >= 75 ? 'alta' : energia >= 50 ? 'media' : energia >= ENERGIA_ESGOTADO ? 'baixa' : 'esgotado';
}
