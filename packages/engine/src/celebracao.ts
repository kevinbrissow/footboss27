import { titulosReais } from './titulos-reais';
import { calcularClassificacao } from './classificacao';
import { clubesHumanos } from './confianca';
import { COPA_ID, NOME_COPA } from './copa';
import type { EstadoJogo } from './tipos';

/** Um título conquistado que ainda não foi comemorado na tela. */
export interface Titulo {
  chave: string;
  ano: number;
  campeonatoId: string;
  nomeCampeonato: string;
  /** 1 = Série A, 2 = B, 3 = C, 0 = Copa do Brasil. */
  nivel: number;
  campeaoId: string;
  viceId?: string;
  /** O campeão é o clube de um técnico humano. */
  doUsuario: boolean;
  /** Campanha (liga: pontos; copa: jogos do campeão na competição). */
  campanha: {
    jogos: number;
    vitorias: number;
    empates: number;
    derrotas: number;
    golsPro: number;
    golsContra: number;
    pontos?: number;
  };
  /** Final da copa: placar agregado do ponto de vista do campeão. */
  final?: string;
  artilheiro?: { nome: string; gols: number };
  /** Quantas vezes o campeão já venceu esta competição no jogo (contando esta). */
  vezes: number;
  anosAnteriores: number[];
  /** Últimos campeões da competição (antes deste). */
  ultimos: { ano: number; clubeId: string }[];
}

function artilheiroDoTime(estado: EstadoJogo, campeonatoId: string, clubeId: string) {
  const gols = new Map<string, number>();
  for (const p of estado.partidas)
    if (p.campeonatoId === campeonatoId)
      for (const e of p.eventos ?? [])
        if (e.tipo === 'gol' && e.clubeId === clubeId) gols.set(e.jogadorId, (gols.get(e.jogadorId) ?? 0) + 1);
  const [id, n] = [...gols].sort((a, b) => b[1] - a[1])[0] ?? [];
  return id ? { nome: estado.jogadores[id]?.nome ?? '?', gols: n! } : undefined;
}

function campanhaDe(estado: EstadoJogo, campeonatoId: string, clubeId: string) {
  const c = { jogos: 0, vitorias: 0, empates: 0, derrotas: 0, golsPro: 0, golsContra: 0 };
  for (const p of estado.partidas) {
    if (p.campeonatoId !== campeonatoId || p.golsMandante === null) continue;
    const casa = p.mandanteId === clubeId;
    if (!casa && p.visitanteId !== clubeId) continue;
    const pro = casa ? p.golsMandante : p.golsVisitante!;
    const contra = casa ? p.golsVisitante! : p.golsMandante;
    c.jogos++;
    c.golsPro += pro;
    c.golsContra += contra;
    if (pro > contra) c.vitorias++;
    else if (pro < contra) c.derrotas++;
    else c.empates++;
  }
  return c;
}

function historiaDe(estado: EstadoJogo, campeonatoId: string, clubeId: string, ano: number) {
  const anteriores = [...titulosReais(estado), ...estado.historico].filter((h) => h.campeonatoId === campeonatoId && h.ano < ano);
  const anosAnteriores = anteriores.filter((h) => h.campeaoId === clubeId).map((h) => h.ano);
  return {
    vezes: anosAnteriores.length + 1,
    anosAnteriores,
    ultimos: anteriores
      .sort((a, b) => b.ano - a.ano)
      .slice(0, 6)
      .map((h) => ({ ano: h.ano, clubeId: h.campeaoId })),
  };
}

/**
 * Títulos decididos nesta temporada e ainda não comemorados: Série A e Copa do
 * Brasil sempre; Série B e C quando um técnico humano disputa a divisão.
 * Os do clube do usuário vêm primeiro.
 */
export function titulosParaCelebrar(estado: EstadoJogo): Titulo[] {
  const vistos = new Set(estado.celebracoes ?? []);
  const humanos = new Set(clubesHumanos(estado));
  const lista: Titulo[] = [];

  for (const camp of estado.campeonatos) {
    const jogos = estado.partidas.filter((p) => p.campeonatoId === camp.id);
    if (!jogos.length || jogos.some((p) => p.golsMandante === null)) continue;
    if (camp.nivel > 1 && !camp.clubeIds.some((id) => humanos.has(id))) continue;
    const chave = `${estado.ano}:${camp.id}`;
    if (vistos.has(chave)) continue;
    const tabela = calcularClassificacao(camp.clubeIds, jogos);
    const campeao = tabela[0]!;
    lista.push({
      chave,
      ano: estado.ano,
      campeonatoId: camp.id,
      nomeCampeonato: camp.nome,
      nivel: camp.nivel,
      campeaoId: campeao.clubeId,
      viceId: tabela[1]?.clubeId,
      doUsuario: humanos.has(campeao.clubeId),
      campanha: { ...campanhaDe(estado, camp.id, campeao.clubeId), pontos: campeao.pontos },
      artilheiro: artilheiroDoTime(estado, camp.id, campeao.clubeId),
      ...historiaDe(estado, camp.id, campeao.clubeId, estado.ano),
    });
  }

  const copa = estado.copa;
  const chaveCopa = `${estado.ano}:${COPA_ID}`;
  if (copa?.campeaoId && !vistos.has(chaveCopa)) {
    const ultima = copa.fases.at(-1)!.confrontos[0]!;
    const vice = ultima.a === copa.campeaoId ? (ultima.b ?? undefined) : ultima.a;
    let pro = 0;
    let contra = 0;
    let penaltis = '';
    for (const id of ultima.partidas) {
      const p = estado.partidas.find((x) => x.id === id);
      if (!p || p.golsMandante === null) continue;
      const casa = p.mandanteId === copa.campeaoId;
      pro += casa ? p.golsMandante : p.golsVisitante!;
      contra += casa ? p.golsVisitante! : p.golsMandante;
      if (p.penaltis) penaltis = ` (${Math.max(...p.penaltis)} x ${Math.min(...p.penaltis)} nos pênaltis)`;
    }
    lista.push({
      chave: chaveCopa,
      ano: estado.ano,
      campeonatoId: COPA_ID,
      nomeCampeonato: NOME_COPA,
      nivel: 0,
      campeaoId: copa.campeaoId,
      viceId: vice,
      doUsuario: humanos.has(copa.campeaoId),
      campanha: campanhaDe(estado, COPA_ID, copa.campeaoId),
      final: `${pro} x ${contra}${ultima.partidas.length > 1 ? ' no agregado' : ''}${penaltis}`,
      artilheiro: artilheiroDoTime(estado, COPA_ID, copa.campeaoId),
      // O histórico da copa já recebeu este ano quando a final acabou.
      ...historiaDe(estado, COPA_ID, copa.campeaoId, estado.ano),
    });
  }

  const ordem = (t: Titulo) => (t.doUsuario ? -10 : 0) + (t.nivel === 0 ? 1.5 : t.nivel);
  return lista.sort((a, b) => ordem(a) - ordem(b));
}

/** Marca títulos como já comemorados (a animação não aparece de novo). */
export function marcarCelebrados(anterior: EstadoJogo, chaves: string[]): EstadoJogo {
  const estado = structuredClone(anterior);
  estado.celebracoes = [...new Set([...(estado.celebracoes ?? []), ...chaves])].slice(-60);
  return estado;
}
