import type { Partida } from './tipos';

/**
 * Gera um campeonato de pontos corridos em turno e returno (método do círculo).
 * - Funciona com número ímpar de clubes (uma folga por rodada).
 * - Alterna mando de campo para equilibrar jogos em casa/fora.
 * - O returno espelha o turno com o mando invertido.
 */
export function gerarCalendario(campeonatoId: string, clubeIds: readonly string[], idaEVolta = true): Partida[] {
  const FOLGA = '__folga__';
  const times = [...clubeIds];
  if (times.length < 2) return [];
  // Com número ímpar, a folga ocupa a posição fixa: mantém o mando equilibrado.
  if (times.length % 2 === 1) times.unshift(FOLGA);

  const n = times.length;
  const rodadasTurno = n - 1;
  const partidas: Partida[] = [];
  const rotacao = times.slice(1);
  const fixo = times[0]!;

  for (let r = 0; r < rodadasTurno; r++) {
    const atual = [fixo, ...rotacao];
    for (let i = 0; i < n / 2; i++) {
      let casa = atual[i]!;
      let fora = atual[n - 1 - i]!;
      // Tabela de Berger: o time fixo alterna a cada rodada; os demais pares alternam pela posição.
      // Resultado: diferença máxima de 1 jogo em casa e no máximo 2 jogos seguidos com o mesmo mando.
      if (i === 0 ? r % 2 === 1 : i % 2 === 1) [casa, fora] = [fora, casa];
      if (casa === FOLGA || fora === FOLGA) continue;
      partidas.push(novaPartida(campeonatoId, r + 1, casa, fora));
    }
    rotacao.unshift(rotacao.pop()!);
  }

  if (idaEVolta) {
    const turno = partidas.length;
    for (let k = 0; k < turno; k++) {
      const p = partidas[k]!;
      partidas.push(novaPartida(campeonatoId, p.rodada + rodadasTurno, p.visitanteId, p.mandanteId));
    }
  }
  return partidas;
}

function novaPartida(campeonatoId: string, rodada: number, mandanteId: string, visitanteId: string): Partida {
  return {
    id: `${campeonatoId}-${rodada}-${mandanteId}-${visitanteId}`,
    campeonatoId,
    rodada,
    mandanteId,
    visitanteId,
    golsMandante: null,
    golsVisitante: null,
    publico: null,
    eventos: [],
  };
}
