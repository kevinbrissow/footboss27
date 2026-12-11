import { movimentar } from './financas';
import { nomeDaFaseFinal } from './fasefinal';
import { tem } from './caracteristicas';
import { publicar } from './noticias';
import type { Rng } from './rng';
import type { ConfrontoCopa, Copa, EstadoJogo, FaseCopa, Jogador, Partida } from './tipos';

/**
 * Copa do Brasil: mata-mata com todos os clubes das Séries A, B e C.
 * As fases iniciais são em jogo único (na casa do time mais fraco); a partir
 * das oitavas, ida e volta, com o time mais forte decidindo em casa. Empate
 * no placar agregado vai para os pênaltis. Os jogos acontecem no meio de
 * semana, entre as rodadas dos campeonatos.
 */
export const COPA_ID = 'copa-do-brasil';
export const NOME_COPA = 'Copa do Brasil';

/** Rodadas dos campeonatos depois das quais há uma data da copa. */
const DEPOIS_DA_RODADA = [3, 6, 10, 13, 17, 20, 24, 27, 31, 34];

const FASES: { nome: string; idaEVolta: boolean }[] = [
  { nome: '1ª fase', idaEVolta: false },
  { nome: '2ª fase', idaEVolta: false },
  { nome: 'Oitavas de final', idaEVolta: true },
  { nome: 'Quartas de final', idaEVolta: true },
  { nome: 'Semifinal', idaEVolta: true },
  { nome: 'Final', idaEVolta: true },
];

/** Premiação por passar de fase (índice = fase vencida; a última é o título). */
const PREMIO = [1_200_000, 2_000_000, 3_500_000, 6_000_000, 12_000_000, 40_000_000];

/** Data no calendário da temporada de uma rodada do campeonato. */
export function dataDaRodada(rodada: number): number {
  return rodada + DEPOIS_DA_RODADA.filter((s) => s < rodada).length;
}

/** Data no calendário da k-ésima data da copa (0-based). */
export function dataDaCopa(k: number): number {
  return DEPOIS_DA_RODADA[k]! + k + 1;
}

export type MomentoDaTemporada = { tipo: 'liga'; rodada: number } | { tipo: 'copa'; fase: string; jogo?: 1 | 2 };

/** O que acontece numa data: rodada N dos campeonatos ou jogo da copa. */
export function momentoDaData(estado: EstadoJogo, data: number): MomentoDaTemporada {
  if (!estado.copa) return { tipo: 'liga', rodada: data };
  for (const f of estado.copa.fases) {
    const i = f.datas.indexOf(data);
    if (i >= 0) return { tipo: 'copa', fase: f.nome, jogo: f.idaEVolta ? ((i + 1) as 1 | 2) : undefined };
  }
  const k = DEPOIS_DA_RODADA.findIndex((_, i) => dataDaCopa(i) === data);
  if (k >= 0) return { tipo: 'copa', fase: faseDaData(k) };
  return { tipo: 'liga', rodada: data - DEPOIS_DA_RODADA.filter((_, i) => dataDaCopa(i) < data).length };
}

/** Texto curto para uma data: "12ª rodada" ou "Copa do Brasil · Oitavas (ida)". */
export function nomeDaData(estado: EstadoJogo, data: number): string {
  // Datas só da fase final (playoff ou final depois da última rodada).
  const doDia = estado.partidas.filter((p) => p.rodada === data);
  if (doDia.length && doDia.every((p) => p.fase)) return nomeDaFaseFinal(estado, doDia[0]!);
  const m = momentoDaData(estado, data);
  if (m.tipo === 'liga') return `${m.rodada}ª rodada`;
  return `${NOME_COPA} · ${m.fase}${m.jogo ? (m.jogo === 1 ? ' (ida)' : ' (volta)') : ''}`;
}

function faseDaData(k: number): string {
  let acumulado = 0;
  for (const f of FASES) {
    acumulado += f.idaEVolta ? 2 : 1;
    if (k < acumulado) return f.nome;
  }
  return FASES[FASES.length - 1]!.nome;
}

/** Rodada do campeonato equivalente a uma data (datas de copa contam como a rodada anterior). */
export function rodadaEquivalente(estado: EstadoJogo, data: number): number {
  if (!estado.copa) return data;
  return data - DEPOIS_DA_RODADA.filter((_, i) => dataDaCopa(i) <= data).length;
}

/** Nome do jogo: a data da temporada ou, na fase final, "Série B · Playoff de acesso (ida)". */
export function nomeDoJogo(estado: EstadoJogo, p: Partida): string {
  return p.fase ? nomeDaFaseFinal(estado, p) : nomeDaData(estado, p.rodada);
}

export const ehJogoDeCopa = (p: Partida) => p.campeonatoId === COPA_ID;

// ------------------------------------------------------------------ montagem

/** Sorteia a copa da temporada e cria os jogos da primeira fase. */
export function gerarCopa(estado: EstadoJogo, rng: Rng) {
  const ids = [...new Set(estado.campeonatos.flatMap((c) => c.clubeIds))];
  if (ids.length < 2) return;
  const forca = new Map(ids.map((id) => [id, (estado.clubes[id]?.reputacao ?? 0) + rng.normal(0, 3)]));
  const ordem = ids.sort((a, b) => forca.get(b)! - forca.get(a)!);
  let tamanho = 2;
  while (tamanho < ordem.length && tamanho < 64) tamanho *= 2;
  const participantes = ordem.slice(0, tamanho);
  const numFases = Math.log2(tamanho);
  const fases = FASES.slice(FASES.length - numFases);

  let k = 0;
  const copa: Copa = {
    id: COPA_ID,
    nome: NOME_COPA,
    fases: [],
  };
  const modelos: FaseCopa[] = fases.map((f) => {
    const datas = (f.idaEVolta ? [k, k + 1] : [k]).map(dataDaCopa);
    k += f.idaEVolta ? 2 : 1;
    return { ...f, datas, confrontos: [] };
  });
  // Cabeças de chave contra os mais fracos; a ordem dos confrontos é sorteada (define o chaveamento).
  const confrontos: ConfrontoCopa[] = [];
  for (let i = 0; i < tamanho / 2; i++) {
    confrontos.push({ a: participantes[i]!, b: participantes[tamanho - 1 - i] ?? null, partidas: [] });
  }
  modelos[0]!.confrontos = rng.embaralhar(confrontos);
  copa.fases = modelos;
  estado.copa = copa;
  criarJogos(estado, 0);
}

function criarJogos(estado: EstadoJogo, f: number) {
  const fase = estado.copa!.fases[f]!;
  for (const c of fase.confrontos) {
    if (!c.b) {
      c.vencedorId = c.a;
      continue;
    }
    const jogos: [string, string, 1 | 2, number][] = fase.idaEVolta
      ? [
          [c.b, c.a, 1, fase.datas[0]!],
          [c.a, c.b, 2, fase.datas[1]!],
        ]
      : [[c.b, c.a, 1, fase.datas[0]!]];
    for (const [mandanteId, visitanteId, jogo, data] of jogos) {
      const p: Partida = {
        id: `${COPA_ID}-${f}-${jogo}-${mandanteId}-${visitanteId}`,
        campeonatoId: COPA_ID,
        rodada: data,
        copa: { fase: f, jogo },
        mandanteId,
        visitanteId,
        golsMandante: null,
        golsVisitante: null,
        publico: null,
        eventos: [],
      };
      estado.partidas.push(p);
      c.partidas.push(p.id);
    }
  }
}

// ------------------------------------------------------------------ andamento

/** Gols de cada lado (a, b) no placar agregado, contando só jogos disputados. */
export function agregado(estado: EstadoJogo, c: ConfrontoCopa): [number, number] {
  let ga = 0;
  let gb = 0;
  for (const id of c.partidas) {
    const p = estado.partidas.find((x) => x.id === id);
    if (!p || p.golsMandante === null || p.golsVisitante === null) continue;
    ga += p.mandanteId === c.a ? p.golsMandante : p.golsVisitante;
    gb += p.mandanteId === c.a ? p.golsVisitante : p.golsMandante;
  }
  return [ga, gb];
}

export function confrontoDaPartida(estado: EstadoJogo, p: Partida): ConfrontoCopa | undefined {
  if (!p.copa) return undefined;
  return estado.copa?.fases[p.copa.fase]?.confrontos.find((c) => c.partidas.includes(p.id));
}

/**
 * Se este jogo decide o confronto (jogo único ou volta), devolve os gols que
 * mandante e visitante já trazem do jogo de ida. Senão, undefined.
 */
export function vantagemTrazida(estado: EstadoJogo, p: Partida): [number, number] | undefined {
  const c = confrontoDaPartida(estado, p);
  if (!c || c.partidas[c.partidas.length - 1] !== p.id) return undefined;
  const ida = c.partidas.length > 1 ? estado.partidas.find((x) => x.id === c.partidas[0]) : undefined;
  if (!ida || ida.golsMandante === null || ida.golsVisitante === null) return [0, 0];
  return ida.mandanteId === p.mandanteId ? [ida.golsMandante, ida.golsVisitante] : [ida.golsVisitante, ida.golsMandante];
}

/** Depois de cada data: decide confrontos, cria a próxima fase e coroa o campeão. */
export function avancarCopa(estado: EstadoJogo) {
  const copa = estado.copa;
  if (!copa || copa.campeaoId) return;
  const f = copa.fases.findIndex((fase) => fase.confrontos.length === 0) - 1;
  const atual = f >= 0 ? f : copa.fases.length - 1;
  const fase = copa.fases[atual]!;

  for (const c of fase.confrontos) {
    if (c.vencedorId || !c.b) continue;
    const jogos = c.partidas.map((id) => estado.partidas.find((p) => p.id === id)!);
    if (jogos.some((p) => p.golsMandante === null)) continue;
    const [ga, gb] = agregado(estado, c);
    const decisivo = jogos[jogos.length - 1]!;
    if (ga !== gb) c.vencedorId = ga > gb ? c.a : c.b;
    else if (decisivo.penaltis) {
      const [pm, pv] = decisivo.penaltis;
      c.vencedorId = pm > pv ? decisivo.mandanteId : decisivo.visitanteId;
    } else c.vencedorId = c.a; // não deveria acontecer: jogo decisivo sempre tem vencedor
    const perdedor = c.vencedorId === c.a ? c.b : c.a;
    const premio = PREMIO[atual + (FASES.length - copa.fases.length)] ?? 0;
    const clube = estado.clubes[c.vencedorId];
    if (clube) movimentar(estado, clube.id, 'premiacao', premio, `${copa.nome}: ${fase.nome}`);
    noticiaDoConfronto(estado, fase, atual === copa.fases.length - 1, c.vencedorId, perdedor, ga, gb, decisivo);
  }

  if (!fase.confrontos.every((c) => c.vencedorId)) return;
  if (atual === copa.fases.length - 1) {
    copa.campeaoId = fase.confrontos[0]!.vencedorId;
    estado.historico.push({ ano: estado.ano, campeonatoId: COPA_ID, campeaoId: copa.campeaoId! });
    return;
  }
  const proxima = copa.fases[atual + 1]!;
  if (proxima.confrontos.length) return;
  const vencedores = fase.confrontos.map((c) => c.vencedorId!);
  const rep = (id: string) => estado.clubes[id]?.reputacao ?? 0;
  for (let i = 0; i + 1 < vencedores.length; i += 2) {
    const [x, y] = [vencedores[i]!, vencedores[i + 1]!];
    proxima.confrontos.push(rep(x) >= rep(y) ? { a: x, b: y, partidas: [] } : { a: y, b: x, partidas: [] });
  }
  criarJogos(estado, atual + 1);
}

function noticiaDoConfronto(
  estado: EstadoJogo,
  fase: FaseCopa,
  final: boolean,
  vencedor: string,
  perdedor: string,
  ga: number,
  gb: number,
  decisivo: Partida,
) {
  const humano = estado.tecnicos.some((t) => !t.demissao && (t.clubeId === vencedor || t.clubeId === perdedor));
  if (!final && !humano) return;
  const nome = (id: string) => estado.clubes[id]?.nome ?? id;
  const placar = `${Math.max(ga, gb)} a ${Math.min(ga, gb)}`;
  const comoFoi = decisivo.penaltis
    ? `nos pênaltis (${Math.max(...decisivo.penaltis)} a ${Math.min(...decisivo.penaltis)}), depois de empate em ${ga} a ${gb}`
    : fase.idaEVolta
      ? `com ${placar} no placar agregado`
      : `por ${placar}`;
  if (final) {
    publicar(estado, {
      campeonatoId: COPA_ID,
      tipo: 'titulo',
      clubeIds: [vencedor, perdedor],
      titulo: `${nome(vencedor)} é campeão da ${NOME_COPA} ${estado.ano}!`,
      texto: `Na final, superou ${nome(perdedor)} ${comoFoi}. Prêmio de R$ ${(PREMIO[PREMIO.length - 1]! / 1e6).toFixed(0)} milhões.`,
    });
    return;
  }
  publicar(estado, {
    campeonatoId: COPA_ID,
    tipo: 'copa',
    clubeIds: [vencedor, perdedor],
    titulo: `${nome(vencedor)} elimina ${nome(perdedor)} na ${fase.nome.toLowerCase()} da ${NOME_COPA}`,
    texto: `Classificação ${comoFoi}.`,
  });
}

// ------------------------------------------------------------------ pênaltis

export interface Cobranca {
  clubeId: string;
  jogadorId: string;
  convertida: boolean;
}

/**
 * Disputa de pênaltis: cinco cobranças alternadas e, se continuar empatado,
 * cobranças alternadas até alguém errar. Batem primeiro os melhores
 * finalizadores; goleiro com defesa de pênalti pega mais.
 */
export function disputarPenaltis(
  rng: Rng,
  lados: [
    { clubeId: string; batedores: Jogador[]; goleiro?: Jogador },
    { clubeId: string; batedores: Jogador[]; goleiro?: Jogador },
  ],
): { placar: [number, number]; cobrancas: Cobranca[] } {
  const nota = (j: Jogador) => j.forca + (tem(j, 'finalizacao') ? 8 : 0) - (j.posicao === 'GOL' ? 30 : 0);
  const ordem = lados.map((l) => [...l.batedores].sort((x, y) => nota(y) - nota(x)));
  const chance = (batedor: Jogador, goleiro?: Jogador) => {
    let c = 0.74 + (batedor.forca - 70) / 400;
    if (tem(batedor, 'finalizacao')) c += 0.06;
    if (batedor.posicao === 'GOL') c -= 0.15;
    if (goleiro) c -= (goleiro.forca - 70) / 500 + (tem(goleiro, 'penalti') ? 0.09 : 0);
    return Math.min(0.92, Math.max(0.45, c));
  };
  const placar: [number, number] = [0, 0];
  const cobrancas: Cobranca[] = [];
  for (let rodada = 0; rodada < 40; rodada++) {
    for (const i of [0, 1] as const) {
      const lista = ordem[i]!;
      if (!lista.length) continue;
      const batedor = lista[rodada % lista.length]!;
      const convertida = rng.chance(chance(batedor, lados[1 - i]!.goleiro));
      if (convertida) placar[i]++;
      cobrancas.push({ clubeId: lados[i]!.clubeId, jogadorId: batedor.id, convertida });
      if (rodada < 5) {
        // Decidido antes das cinco cobranças: quem não alcança mais o outro.
        const restantes = (lado: 0 | 1) => 5 - rodada - (lado <= i ? 1 : 0);
        if (placar[0] + restantes(0) < placar[1] || placar[1] + restantes(1) < placar[0]) return { placar, cobrancas };
      }
    }
    if (rodada >= 4 && placar[0] !== placar[1]) break;
  }
  if (placar[0] === placar[1]) placar[rng.chance(0.5) ? 0 : 1]++; // segurança: nunca termina empatado
  return { placar, cobrancas };
}
