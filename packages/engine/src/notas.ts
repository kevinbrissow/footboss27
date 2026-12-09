import type { PartidaAoVivo } from './partida';
import type { Rng } from './rng';
import { SETOR_DA_POSICAO, type EstadoJogo, type Posicao } from './tipos';
import { FORMACOES } from './escalacao';

/** Quem entrou em campo pelo lado: titulares e quem entrou nas substituições. */
export function quemJogou(pa: PartidaAoVivo, clubeId: string): string[] {
  const lado = pa.mandante.clubeId === clubeId ? pa.mandante : pa.visitante;
  const entraram = pa.eventos.filter((e) => e.tipo === 'substituicao' && e.clubeId === clubeId).map((e) => e.jogadorId);
  return [...new Set([...lado.escInicial.titulares.filter(Boolean), ...entraram])];
}

/**
 * Nota de 0 a 10 para cada jogador que entrou em campo: parte da força,
 * sobe com gols, assistências e vitória, cai com cartões, gols sofridos e derrota.
 */
export function calcularNotas(pa: PartidaAoVivo, estado: EstadoJogo, rng: Rng): Record<string, number> {
  const notas: Record<string, number> = {};
  for (const lado of [pa.mandante, pa.visitante]) {
    const adv = lado === pa.mandante ? pa.visitante : pa.mandante;
    const saldo = lado.gols - adv.gols;
    const posicaoDe = new Map<string, Posicao>();
    lado.escInicial.titulares.forEach((id, i) => id && posicaoDe.set(id, FORMACOES[lado.escInicial.formacao][i]!));
    for (const id of quemJogou(pa, lado.clubeId)) {
      const j = estado.jogadores[id];
      if (!j) continue;
      const setor = SETOR_DA_POSICAO[posicaoDe.get(id) ?? j.posicao];
      const meus = pa.eventos.filter((e) => e.clubeId === lado.clubeId);
      let n = 6 + (j.forca - 70) / 25 + rng.normal(0, 0.45);
      n += meus.filter((e) => e.tipo === 'gol' && e.jogadorId === id).length * 1.1;
      n += meus.filter((e) => e.tipo === 'gol' && e.outroJogadorId === id).length * 0.6;
      if (meus.some((e) => e.tipo === 'amarelo' && e.jogadorId === id)) n -= 0.3;
      if (meus.some((e) => e.tipo === 'vermelho' && e.jogadorId === id)) n -= 1.5;
      n += saldo > 0 ? 0.4 : saldo < 0 ? -0.35 : 0;
      if (setor === 'GOL') n += adv.gols === 0 ? 1 : -0.45 * adv.gols;
      else if (setor === 'DEF') n += adv.gols === 0 ? 0.5 : -0.2 * adv.gols;
      notas[id] = Math.round(Math.max(2, Math.min(10, n)) * 10) / 10;
    }
  }
  return notas;
}
