import { forcaDoTime } from './escalacao';
import { FORMACOES } from './escalacao';
import type { Rng } from './rng';
import { SETOR_DA_POSICAO, type Clube, type Escalacao, type EventoPartida, type Jogador, type Posicao } from './tipos';

export interface ResultadoSimulacao {
  golsMandante: number;
  golsVisitante: number;
  publico: number;
  eventos: EventoPartida[];
}

const MEDIA_GOLS = 1.25;
const VANTAGEM_CASA = 1.12;
const DESVANTAGEM_FORA = 0.9;
const EXPOENTE = 2.2;

const PESO_GOL: Record<Posicao, number> = {
  ATA: 6,
  PE: 4,
  PD: 4,
  MEI: 3,
  MC: 1.5,
  VOL: 1,
  LD: 0.6,
  LE: 0.6,
  ZAG: 0.5,
  GOL: 0.01,
};

/**
 * Fator do mando de campo a partir da pressão da torcida (0 = estádio vazio, 1 = lotado e grande):
 * o mandante cresce e o visitante sente. Com a casa cheia é como era antes (×1,12 e ×0,90).
 */
export function fatorMando(pressao: number, mandante: boolean): number {
  const p = Math.max(0, Math.min(1, pressao));
  return mandante ? 1 + 0.2 * p : 1 - 0.17 * p;
}

/** Pressão da torcida: quanto do estádio está ocupado e quanta gente há (0–1). */
export function pressaoDaTorcida(publico: number, capacidade: number): number {
  const ocupacao = capacidade > 0 ? publico / capacidade : 0;
  return Math.max(0, Math.min(1, ocupacao * 0.6 + Math.min(1, publico / 45_000) * 0.4));
}

/** Gols esperados de um ataque contra uma defesa. `emCasa` pode ser o fator do mando já calculado. */
export function golsEsperados(ataque: number, defesa: number, emCasa: boolean | number): number {
  const razao = ataque / Math.max(defesa, 1);
  const mando = typeof emCasa === 'number' ? emCasa : emCasa ? VANTAGEM_CASA : DESVANTAGEM_FORA;
  const lambda = MEDIA_GOLS * Math.pow(razao, EXPOENTE) * mando;
  return Math.min(Math.max(lambda, 0.1), 5);
}

/**
 * Simula uma partida. Função pura dado o Rng: mesmo estado do Rng ⇒ mesmo resultado.
 */
export function simularPartida(
  rng: Rng,
  mandante: Clube,
  visitante: Clube,
  escMandante: Escalacao,
  escVisitante: Escalacao,
  jogadores: Record<string, Jogador>,
): ResultadoSimulacao {
  const fM = forcaDoTime(escMandante, jogadores);
  const fV = forcaDoTime(escVisitante, jogadores);

  const golsMandante = rng.poisson(golsEsperados(fM.ataque, fV.defesa, true));
  const golsVisitante = rng.poisson(golsEsperados(fV.ataque, fM.defesa, false));

  const eventos: EventoPartida[] = [
    ...gerarGols(rng, golsMandante, mandante.id, escMandante, jogadores),
    ...gerarGols(rng, golsVisitante, visitante.id, escVisitante, jogadores),
    ...gerarDisciplina(rng, mandante.id, escMandante),
    ...gerarDisciplina(rng, visitante.id, escVisitante),
  ].sort((a, b) => a.minuto - b.minuto);

  const ocupacao = Math.min(1, Math.max(0.15, 0.25 + mandante.reputacao / 140 + rng.normal(0, 0.08)));
  const publico = Math.round(mandante.capacidade * ocupacao);

  return { golsMandante, golsVisitante, publico, eventos };
}

function gerarGols(rng: Rng, qtd: number, clubeId: string, esc: Escalacao, jogadores: Record<string, Jogador>): EventoPartida[] {
  const posicoes = FORMACOES[esc.formacao];
  const candidatos = esc.titulares.map((id, i) => ({ id, pos: posicoes[i] ?? 'MC' }));
  const eventos: EventoPartida[] = [];
  for (let g = 0; g < qtd; g++) {
    const autor = rng.pickPeso(candidatos, (c) => {
      const forca = jogadores[c.id]?.forca ?? 50;
      return PESO_GOL[c.pos] * (forca / 60) ** 2;
    });
    eventos.push({ minuto: minuto(rng), tipo: 'gol', clubeId, jogadorId: autor.id });
  }
  return eventos;
}

function gerarDisciplina(rng: Rng, clubeId: string, esc: Escalacao): EventoPartida[] {
  const eventos: EventoPartida[] = [];
  const posicoes = FORMACOES[esc.formacao];
  const linha = esc.titulares.filter((_, i) => SETOR_DA_POSICAO[posicoes[i] ?? 'MC'] !== 'GOL');
  if (linha.length === 0) return eventos;

  const amarelos = rng.poisson(2);
  for (let k = 0; k < amarelos; k++) {
    eventos.push({ minuto: minuto(rng), tipo: 'amarelo', clubeId, jogadorId: rng.pick(linha) });
  }
  if (rng.chance(0.06)) {
    eventos.push({ minuto: minuto(rng), tipo: 'vermelho', clubeId, jogadorId: rng.pick(linha) });
  }
  if (rng.chance(0.1)) {
    eventos.push({ minuto: minuto(rng), tipo: 'lesao', clubeId, jogadorId: rng.pick(esc.titulares) });
  }
  return eventos;
}

function minuto(rng: Rng): number {
  // Pequena chance de acréscimos.
  return rng.chance(0.06) ? 90 + rng.int(1, 6) : rng.int(1, 90);
}
