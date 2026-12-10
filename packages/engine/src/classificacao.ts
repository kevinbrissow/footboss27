import type { Partida } from './tipos';

export interface LinhaClassificacao {
  clubeId: string;
  jogos: number;
  vitorias: number;
  empates: number;
  derrotas: number;
  golsPro: number;
  golsContra: number;
  saldo: number;
  pontos: number;
  /** Últimos resultados, do mais antigo ao mais recente. */
  ultimos: ('V' | 'E' | 'D')[];
}

/**
 * Tabela de pontos corridos com os critérios do Brasileirão:
 * pontos, vitórias, saldo de gols, gols pró e, por fim, ordem alfabética do id
 * (substitui o sorteio para manter determinismo).
 */
export function calcularClassificacao(clubeIds: readonly string[], partidas: readonly Partida[]): LinhaClassificacao[] {
  const linhas = new Map<string, LinhaClassificacao>(
    clubeIds.map((id) => [
      id,
      {
        clubeId: id,
        jogos: 0,
        vitorias: 0,
        empates: 0,
        derrotas: 0,
        golsPro: 0,
        golsContra: 0,
        saldo: 0,
        pontos: 0,
        ultimos: [],
      },
    ]),
  );

  const jogadas = partidas.filter((p) => p.golsMandante !== null && p.golsVisitante !== null).sort((a, b) => a.rodada - b.rodada);

  for (const p of jogadas) {
    const m = linhas.get(p.mandanteId);
    const v = linhas.get(p.visitanteId);
    if (!m || !v) continue;
    registrar(m, p.golsMandante!, p.golsVisitante!);
    registrar(v, p.golsVisitante!, p.golsMandante!);
  }

  return [...linhas.values()].sort(
    (a, b) =>
      b.pontos - a.pontos ||
      b.vitorias - a.vitorias ||
      b.saldo - a.saldo ||
      b.golsPro - a.golsPro ||
      a.clubeId.localeCompare(b.clubeId),
  );
}

function registrar(l: LinhaClassificacao, pro: number, contra: number) {
  l.jogos++;
  l.golsPro += pro;
  l.golsContra += contra;
  l.saldo = l.golsPro - l.golsContra;
  const r = pro > contra ? 'V' : pro === contra ? 'E' : 'D';
  if (r === 'V') {
    l.vitorias++;
    l.pontos += 3;
  } else if (r === 'E') {
    l.empates++;
    l.pontos += 1;
  } else {
    l.derrotas++;
  }
  l.ultimos.push(r);
  if (l.ultimos.length > 5) l.ultimos.shift();
}

export interface Artilheiro {
  jogadorId: string;
  clubeId: string;
  gols: number;
}

export function calcularArtilharia(partidas: readonly Partida[], limite = 10): Artilheiro[] {
  const gols = new Map<string, Artilheiro>();
  for (const p of partidas) {
    for (const e of p.eventos) {
      if (e.tipo !== 'gol') continue;
      const a = gols.get(e.jogadorId) ?? { jogadorId: e.jogadorId, clubeId: e.clubeId, gols: 0 };
      a.gols++;
      gols.set(e.jogadorId, a);
    }
  }
  return [...gols.values()].sort((a, b) => b.gols - a.gols || a.jogadorId.localeCompare(b.jogadorId)).slice(0, limite);
}
