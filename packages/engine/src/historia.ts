import { ehCraque, FORCA_ESTRELA } from './caracteristicas';
import { enviarMensagem } from './mercado';
import { publicar } from './noticias';
import type { EstadoJogo, Jogador, Partida, Posicao } from './tipos';

/** Um jogador numa lista da história (guardado por valor: ele pode se aposentar ou mudar de clube). */
export interface Destaque {
  jogadorId: string;
  nome: string;
  clubeId: string;
  posicao: Posicao;
  jogos: number;
  gols: number;
  assistencias: number;
  /** Média de notas (0–10). */
  nota: number;
}

export interface ResumoTemporada {
  ano: number;
  artilheiros: Destaque[];
  assistencias: Destaque[];
  timeDoAno: Destaque[];
  bolaDeOuro?: Destaque & { virouEstrela?: boolean };
}

/** Vagas do time ideal (4-3-3): posição natural de quem pode ocupar cada grupo. */
const GRUPOS: { posicoes: Posicao[]; vagas: number }[] = [
  { posicoes: ['GOL'], vagas: 1 },
  { posicoes: ['LD'], vagas: 1 },
  { posicoes: ['ZAG'], vagas: 2 },
  { posicoes: ['LE'], vagas: 1 },
  { posicoes: ['VOL', 'MC', 'MEI'], vagas: 3 },
  { posicoes: ['PE', 'PD', 'ATA'], vagas: 3 },
];

/** Melhor time por nota (4-3-3), a partir de candidatos já com nota. */
export function timeIdeal(candidatos: Destaque[]): Destaque[] {
  const ordenados = [...candidatos].sort((a, b) => b.nota - a.nota);
  return GRUPOS.flatMap((g) => ordenados.filter((d) => g.posicoes.includes(d.posicao)).slice(0, g.vagas));
}

const destaque = (j: Jogador, extra: Partial<Destaque> = {}): Destaque => {
  const t = j.estatisticas?.temporada;
  return {
    jogadorId: j.id,
    nome: j.nome,
    clubeId: j.clubeId,
    posicao: j.posicao,
    jogos: t?.jogos ?? 0,
    gols: t?.gols ?? 0,
    assistencias: t?.assistencias ?? 0,
    nota: t && t.jogos ? t.somaNotas / t.jogos : 0,
    ...extra,
  };
};

/** Jogos mínimos para entrar nas listas de nota: metade do máximo jogado por alguém (pelo menos 3). */
function minimoDeJogos(jogadores: Jogador[]) {
  const max = jogadores.reduce((m, j) => Math.max(m, j.estatisticas?.temporada.jogos ?? 0), 0);
  return Math.max(3, Math.ceil(max * 0.5));
}

/** Resumo da temporada em andamento (ou que acabou de terminar). */
export function resumoDaTemporada(estado: EstadoJogo): ResumoTemporada {
  const todos = Object.values(estado.jogadores).filter((j) => (j.estatisticas?.temporada.jogos ?? 0) > 0);
  const artilheiros = todos
    .filter((j) => j.estatisticas.temporada.gols > 0)
    .sort(
      (a, b) =>
        b.estatisticas.temporada.gols - a.estatisticas.temporada.gols ||
        a.estatisticas.temporada.jogos - b.estatisticas.temporada.jogos,
    )
    .slice(0, 20)
    .map((j) => destaque(j));
  const assistencias = todos
    .filter((j) => j.estatisticas.temporada.assistencias > 0)
    .sort(
      (a, b) =>
        b.estatisticas.temporada.assistencias - a.estatisticas.temporada.assistencias ||
        a.estatisticas.temporada.jogos - b.estatisticas.temporada.jogos,
    )
    .slice(0, 20)
    .map((j) => destaque(j));
  const minimo = minimoDeJogos(todos);
  const regulares = todos.filter((j) => j.estatisticas.temporada.jogos >= minimo).map((j) => destaque(j));
  const timeDoAno = timeIdeal(regulares);
  const bola = [...regulares].sort((a, b) => b.nota - a.nota || b.gols + b.assistencias - (a.gols + a.assistencias))[0];
  return { ano: estado.ano, artilheiros, assistencias, timeDoAno, ...(bola ? { bolaDeOuro: bola } : {}) };
}

/** Datas já jogadas (para escolher o time da rodada). */
export function datasJogadas(estado: EstadoJogo): number[] {
  const datas = new Set<number>();
  for (const p of estado.partidas) if (p.golsMandante !== null && p.notas) datas.add(p.rodada);
  return [...datas].sort((a, b) => a - b);
}

/** Melhor time de uma data, pelas notas dos jogos dela (de todas as divisões, ou de um campeonato). */
export function timeDaRodada(estado: EstadoJogo, data: number, campeonatoId?: string): Destaque[] {
  const candidatos: Destaque[] = [];
  const jogos = estado.partidas.filter(
    (p: Partida) => p.rodada === data && p.notas && (!campeonatoId || p.campeonatoId === campeonatoId),
  );
  for (const p of jogos) {
    for (const [id, nota] of Object.entries(p.notas!)) {
      const j = estado.jogadores[id];
      if (!j) continue;
      const gols = p.eventos.filter((e) => e.tipo === 'gol' && e.jogadorId === id).length;
      const assistencias = p.eventos.filter((e) => e.tipo === 'gol' && e.outroJogadorId === id).length;
      const clubeId = [p.mandanteId, p.visitanteId].includes(j.clubeId) ? j.clubeId : p.mandanteId;
      candidatos.push({ ...destaque(j), clubeId, jogos: 1, gols, assistencias, nota });
    }
  }
  return timeIdeal(candidatos);
}

/**
 * Fim de temporada: guarda o resumo e entrega a Bola de Ouro ao jogador de melhor nota.
 * Quem ainda não é estrela vira estrela (força 80).
 */
export function fecharHistoriaDaTemporada(estado: EstadoJogo) {
  const resumo = resumoDaTemporada(estado);
  const b = resumo.bolaDeOuro;
  if (b) {
    const j = estado.jogadores[b.jogadorId];
    if (j && !ehCraque(j)) {
      j.forca = FORCA_ESTRELA;
      j.potencial = Math.max(j.potencial, FORCA_ESTRELA);
      resumo.bolaDeOuro = { ...b, virouEstrela: true };
    }
    const clube = estado.clubes[b.clubeId];
    const texto = `${b.nome}${clube ? `, ${clube.feminino ? 'da' : 'do'} ${clube.nome},` : ''} é o vencedor da Bola de Ouro de ${estado.ano}, com média ${b.nota.toFixed(2)} em ${b.jogos} jogos, ${b.gols} gols e ${b.assistencias} assistências.${resumo.bolaDeOuro?.virouEstrela ? ' Com o prêmio, ele passa a ser tratado como estrela do futebol brasileiro.' : ''}`;
    publicar(estado, {
      tipo: 'premio',
      titulo: `${b.nome} ganha a Bola de Ouro de ${estado.ano}`,
      texto,
      clubeIds: clube ? [clube.id] : [],
    });
    estado.tecnicos.forEach((t, i) => {
      if (!t.demissao) enviarMensagem(estado, i, { assunto: `Bola de Ouro ${estado.ano}: ${b.nome}`, texto });
    });
  }
  (estado.temporadas ??= []).push(resumo);
}
