import { momentoDaData } from './copa';
import type { EstadoJogo } from './tipos';

/**
 * Datas de verdade no calendário: as rodadas dos campeonatos caem no domingo,
 * os jogos da Copa do Brasil na quarta-feira seguinte, e algumas rodadas são
 * de meio de semana. Quem joga duas vezes na semana descansa menos e chega
 * mais cansado ao jogo seguinte.
 */

/** Rodadas dos campeonatos jogadas na quarta-feira (semanas sem copa). */
const RODADAS_MEIO_DE_SEMANA = [8, 12, 19, 26, 33, 37];

const DIA_MS = 86_400_000;

/** Primeiro domingo a partir de 12 de abril do ano (em dias desde 1970). */
function inicioDaTemporada(ano: number): number {
  const d = Date.UTC(ano, 3, 12) / DIA_MS;
  const semana = new Date(d * DIA_MS).getUTCDay();
  return d + ((7 - semana) % 7);
}

/** Dia (em dias desde 1970, UTC) de cada data da temporada até `ate`. */
function dias(estado: EstadoJogo, ate: number): number[] {
  const lista = [0, inicioDaTemporada(estado.ano)];
  for (let d = 2; d <= ate; d++) {
    const anterior = lista[d - 1]!;
    const domingo = new Date(anterior * DIA_MS).getUTCDay() === 0;
    const m = momentoDaData(estado, d);
    const meioDeSemana = m.tipo === 'copa' || RODADAS_MEIO_DE_SEMANA.includes(m.rodada);
    // Depois de um domingo, jogo de quarta é 3 dias depois; senão, o próximo domingo.
    lista.push(domingo && meioDeSemana ? anterior + 3 : anterior + (7 - new Date(anterior * DIA_MS).getUTCDay()));
  }
  return lista;
}

/** Dia (em dias desde 1970, UTC) em que acontece a data `data` da temporada. */
export function diaDaData(estado: EstadoJogo, data: number): number {
  return dias(estado, Math.max(1, data))[Math.max(1, data)]!;
}

/** Dias de descanso entre uma data e a seguinte. */
export function diasAteAProxima(estado: EstadoJogo, data: number): number {
  const l = dias(estado, data + 1);
  return l[data + 1]! - l[Math.max(1, data)]!;
}

const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

/** "qua 22/04" */
export function textoDoDia(dia: number): string {
  const d = new Date(dia * DIA_MS);
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${SEMANA[d.getUTCDay()]} ${dd}/${mm}`;
}

/** Data por extenso de uma data da temporada: "dom 12/04". */
export const textoDaData = (estado: EstadoJogo, data: number) => textoDoDia(diaDaData(estado, data));

/**
 * Dias de descanso do clube antes do jogo da data `data`: desde o último jogo
 * que ele fez nesta temporada (undefined se ainda não jogou).
 */
export function descansoAntesDe(estado: EstadoJogo, clubeId: string, data: number): number | undefined {
  let ultima = 0;
  for (const p of estado.partidas)
    if (p.rodada < data && p.rodada > ultima && (p.mandanteId === clubeId || p.visitanteId === clubeId)) ultima = p.rodada;
  if (!ultima) return undefined;
  const l = dias(estado, data);
  return l[data]! - l[ultima]!;
}
