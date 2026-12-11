import type { EstadoJogo, Partida } from './tipos';

/**
 * Ranking de técnicos: pontos por resultado (pesados pela divisão) e por
 * campanha no fim do ano (título, acesso, meta, rebaixamento). A cada temporada
 * os pontos antigos valem metade, então o ranking reflete a fase recente.
 * Ele decide com que confiança um técnico chega a um clube novo.
 */
export interface RegistroTecnico {
  nome: string;
  /** Clube atual ou o último em que trabalhou. */
  clubeId: string;
  pontos: number;
  jogos: number;
  vitorias: number;
  empates: number;
  derrotas: number;
  titulos: number;
}

/** Peso dos jogos por divisão: vencer na Série A vale mais. */
const PESO_DIVISAO: Record<number, number> = { 1: 1, 2: 0.75, 3: 0.55 };

export function registroDoTecnico(estado: EstadoJogo, nome: string, clubeId: string): RegistroTecnico {
  const ranking = (estado.rankingTecnicos ??= {});
  const r = (ranking[nome] ??= { nome, clubeId, pontos: 0, jogos: 0, vitorias: 0, empates: 0, derrotas: 0, titulos: 0 });
  r.clubeId = clubeId;
  return r;
}

/** Soma pontos ao técnico atual do clube. */
export function somarPontosTecnico(estado: EstadoJogo, clubeId: string, pontos: number) {
  const c = estado.clubes[clubeId];
  if (!c?.tecnico) return;
  const r = registroDoTecnico(estado, c.tecnico, clubeId);
  r.pontos = Math.round((r.pontos + pontos) * 10) / 10;
}

/** Resultado de cada jogo da data: vitória 3, empate 1 (vezes o peso da divisão). */
export function pontuarRodada(estado: EstadoJogo, jogadas: readonly Partida[]) {
  for (const p of jogadas) {
    if (p.golsMandante === null || p.golsVisitante === null) continue;
    const camp = estado.campeonatos.find((c) => c.id === p.campeonatoId);
    const peso = camp ? (PESO_DIVISAO[camp.nivel] ?? 0.5) : 1;
    const lados: [string, number, number][] = [
      [p.mandanteId, p.golsMandante, p.golsVisitante],
      [p.visitanteId, p.golsVisitante, p.golsMandante],
    ];
    for (const [clubeId, pro, contra] of lados) {
      const c = estado.clubes[clubeId];
      if (!c?.tecnico) continue;
      const r = registroDoTecnico(estado, c.tecnico, clubeId);
      r.jogos++;
      if (pro > contra) r.vitorias++;
      else if (pro === contra) r.empates++;
      else r.derrotas++;
      r.pontos = Math.round((r.pontos + (pro > contra ? 3 : pro === contra ? 1 : 0) * peso) * 10) / 10;
    }
  }
}

/** Nova temporada: pontos antigos valem metade; técnicos da IA sem clube saem do ranking. */
export function renovarRanking(estado: EstadoJogo) {
  const ranking = estado.rankingTecnicos;
  if (!ranking) return;
  const empregados = new Set(Object.values(estado.clubes).map((c) => c.tecnico));
  const humanos = new Set(estado.tecnicos.map((t) => t.nome));
  for (const [nome, r] of Object.entries(ranking)) {
    if (!empregados.has(nome) && !humanos.has(nome)) delete ranking[nome];
    else r.pontos = Math.round(r.pontos * 5) / 10;
  }
}

/** Ranking ordenado (melhor primeiro). */
export function rankingDeTecnicos(estado: EstadoJogo): RegistroTecnico[] {
  return Object.values(estado.rankingTecnicos ?? {}).sort((a, b) => b.pontos - a.pontos || a.nome.localeCompare(b.nome));
}

/** Posição relativa no ranking: 0 = o melhor, 1 = o pior (0,5 para quem não tem histórico). */
export function percentilNoRanking(estado: EstadoJogo, nome: string): number {
  const lista = rankingDeTecnicos(estado);
  const i = lista.findIndex((r) => r.nome === nome);
  if (i < 0 || lista.length < 2) return 0.5;
  return i / (lista.length - 1);
}

/**
 * Confiança (torcida e diretoria) com que o técnico chega a um clube novo:
 * a base do tipo de chegada, de 10 pontos acima (topo do ranking) a 10 abaixo (lanterna).
 */
export function confiancaDeChegada(estado: EstadoJogo, nome: string, base: number): number {
  return Math.max(0, Math.min(100, Math.round(base + (0.5 - percentilNoRanking(estado, nome)) * 20)));
}

/** Confiança de quem estreia no primeiro clube (começo do jogo ou entrando no online). */
export const CONFIANCA_ESTREIA = 80;
/** Chegada depois de uma demissão (antes do ajuste pelo ranking). */
export const CONFIANCA_APOS_DEMISSAO = 65;
/** Chegada por convite de um clube que foi buscar o técnico: torcida e diretoria em festa. */
export const CONFIANCA_CONVITE = 100;
